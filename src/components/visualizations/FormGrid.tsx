import * as d3 from "d3";
import { useMemo, useState } from "react";
import type { LeagueTable } from "../../types/LeagueTable";
import type { Match, MatchSide } from "../../types/Match";
import type { TeamCode } from "../../types/Team";
import { useElementSize } from "./shared/useElementSize";
import "./FormGrid.css";

//Form chart: one row per club, one column per gameweek, each cell the
//club's result that gameweek (W/D/L).
//
//Encoding (see course notes, week 2 + lecture 2): W/D/L is ORDINAL data
//(order, no distance), so it gets a diverging scale - blue (win) / neutral
//grey (draw) / red (loss) - whose ends also differ in lightness, rather than
//three unrelated hues. No red-green pair (colour-vision deficiency); the
//palette was checked with a CVD validator in light and dark mode. Letters
//are added as a redundant encoding on brushed rows when the cells are big
//enough (focus+context - letters everywhere would be clutter).
//
//Gameweeks are the data source's recorded gameweek, so postponed matches
//leave a BLANK gameweek (dashed cell) and a DOUBLE gameweek (cell split
//diagonally, first match top-left - same idea as the waffle's head-to-head
//cells).

const MIN_GAMEWEEK = 1;
const MAX_GAMEWEEK = 38;

const LABEL_WIDTH = 56; //selection marker + crest + 3-letter code
const AXIS_HEIGHT = 16;
const PAD_TOP = 2;
const PAD_RIGHT = 2;
const GAP = 2;

//Same state conventions as the waffle / position chart.
const OUT_OF_RANGE_OPACITY = 0.18;
const UNSELECTED_OPACITY = 0.25;
const ECLIPSED_OPACITY = 0.4;

const LETTER_MIN_WIDTH = 13;
const LETTER_MIN_HEIGHT = 11;

const formatKickoff = d3.timeFormat("%a %-d %b");

type Result = "W" | "D" | "L";

const RESULT_WORD: Record<Result, string> = { W: "Win", D: "Draw", L: "Loss" };

interface FormEntry {
    match: Match;
    result: Result;
    isHome: boolean;
    goalsFor: number;
    goalsAgainst: number;
    team: MatchSide;
    opponent: MatchSide;
}

interface Club {
    teamCode: TeamCode;
    teamName: string;
    shortName: string;
}

interface Props {
    matches: Match[];
    //Row order follows the points ladder (points inside the selected range),
    //so a club sits at the same rank in both views. Falls back to
    //alphabetical until the table has loaded.
    table: LeagueTable | null;
    teamColours: Map<TeamCode, string>;
    selectedTeams: Set<string>;
    onSelectionChange: (next: Set<string>) => void;
    hoveredTeam: string | null;
    onHoverTeam: (teamCode: string | null) => void;
    gwRange: [number, number];
}

function resultFor(goalsFor: number, goalsAgainst: number): Result {
    return goalsFor > goalsAgainst ? "W" : goalsFor === goalsAgainst ? "D" : "L";
}

//teamCode -> gameweek -> that club's match(es) in that gameweek, in kickoff
//order (a double gameweek has two entries).
function buildForm(matches: Match[]): Map<TeamCode, Map<number, FormEntry[]>> {
    const form = new Map<TeamCode, Map<number, FormEntry[]>>();

    function add(team: MatchSide, opponent: MatchSide, match: Match, isHome: boolean) {
        let byGameweek = form.get(team.teamCode);
        if (!byGameweek) {
            byGameweek = new Map();
            form.set(team.teamCode, byGameweek);
        }
        const entries = byGameweek.get(match.gameweek) ?? [];
        entries.push({
            match,
            result: resultFor(team.score, opponent.score),
            isHome,
            goalsFor: team.score,
            goalsAgainst: opponent.score,
            team,
            opponent,
        });
        byGameweek.set(match.gameweek, entries);
    }

    const byKickoff = [...matches].sort((a, b) => a.kickoff.getTime() - b.kickoff.getTime());
    for (const match of byKickoff) {
        add(match.home, match.away, match, true);
        add(match.away, match.home, match, false);
    }
    return form;
}

export function FormGrid({
    matches,
    table,
    teamColours,
    selectedTeams,
    onSelectionChange,
    hoveredTeam,
    onHoverTeam,
    gwRange,
}: Props) {
    const [containerRef, { width, height }] = useElementSize<HTMLDivElement>();
    const [hoveredCell, setHoveredCell] = useState<{ teamCode: TeamCode; gameweek: number } | null>(null);
    const [pointer, setPointer] = useState<{ x: number; y: number } | null>(null);

    const form = useMemo(() => buildForm(matches), [matches]);

    //All clubs, keyed by code, with the names the crest files use.
    const clubs = useMemo(() => {
        const byCode = new Map<TeamCode, Club>();
        for (const match of matches) {
            for (const side of [match.home, match.away]) {
                byCode.set(side.teamCode, {
                    teamCode: side.teamCode,
                    teamName: side.teamName,
                    shortName: side.shortName,
                });
            }
        }
        return byCode;
    }, [matches]);

    const rows: Club[] = useMemo(() => {
        const fromTable = table?.rows
            .map(row => clubs.get(row.teamCode))
            .filter((club): club is Club => club !== undefined);
        if (fromTable && fromTable.length === clubs.size) {
            return fromTable;
        }
        return [...clubs.values()].sort((a, b) => a.shortName.localeCompare(b.shortName));
    }, [table, clubs]);

    const [rangeStart, rangeEnd] = gwRange;
    const ready = width > 0 && height > 0 && rows.length > 0;

    const columnWidth = (width - LABEL_WIDTH - PAD_RIGHT) / (MAX_GAMEWEEK - MIN_GAMEWEEK + 1);
    const rowHeight = (height - PAD_TOP - AXIS_HEIGHT) / Math.max(rows.length, 1);
    const cellWidth = Math.max(1, columnWidth - GAP);
    const cellHeight = Math.max(1, rowHeight - GAP);
    const crestSize = Math.min(14, cellHeight);
    const showLettersAtThisSize = cellWidth >= LETTER_MIN_WIDTH && cellHeight >= LETTER_MIN_HEIGHT;

    const xOf = (gameweek: number) => LABEL_WIDTH + (gameweek - MIN_GAMEWEEK) * columnWidth;
    const yOf = (index: number) => PAD_TOP + index * rowHeight;

    function toggleTeam(teamCode: TeamCode) {
        const next = new Set(selectedTeams);
        if (next.has(teamCode)) {
            next.delete(teamCode);
        } else {
            next.add(teamCode);
        }
        onSelectionChange(next);
    }

    function rowOpacity(teamCode: TeamCode): number {
        if (teamCode === hoveredTeam) {
            return 1;
        }
        if (selectedTeams.size > 0 && !selectedTeams.has(teamCode)) {
            return UNSELECTED_OPACITY;
        }
        if (hoveredTeam !== null) {
            return ECLIPSED_OPACITY;
        }
        return 1;
    }

    const tooltipEntries = hoveredCell
        ? form.get(hoveredCell.teamCode)?.get(hoveredCell.gameweek) ?? []
        : [];
    const tooltipClub = hoveredCell ? clubs.get(hoveredCell.teamCode) : undefined;

    const axisTicks = [1, 5, 10, 15, 20, 25, 30, 35, 38];

    return (
        <section
            className="form-grid"
            onMouseLeave={() => {
                setHoveredCell(null);
                setPointer(null);
                onHoverTeam(null);
            }}
        >
            <div className="form-grid__legend">
                <span className="form-grid__title">Form</span>
                <span><i className="form-grid__swatch form-grid__swatch--W" />Win</span>
                <span><i className="form-grid__swatch form-grid__swatch--D" />Draw</span>
                <span><i className="form-grid__swatch form-grid__swatch--L" />Loss</span>
                <span><i className="form-grid__swatch form-grid__swatch--blank" />No match</span>
                <span><i className="form-grid__swatch form-grid__swatch--double" />Two matches</span>
            </div>

            <div ref={containerRef} className="form-grid__plot">
                {ready && (
                    <svg width={width} height={height} className="form-grid__svg">
                        {/* Hovered gameweek column */}
                        {hoveredCell && (
                            <rect
                                className="form-grid__column-highlight"
                                x={xOf(hoveredCell.gameweek) - 1}
                                y={PAD_TOP - 1}
                                width={cellWidth + 2}
                                height={rows.length * rowHeight - GAP + 2}
                                rx={3}
                            />
                        )}

                        {rows.map((club, index) => {
                            const y = yOf(index);
                            const isSelected = selectedTeams.has(club.teamCode);
                            const isHovered = hoveredTeam === club.teamCode;
                            const showLetters = showLettersAtThisSize && (isSelected || isHovered);
                            const byGameweek = form.get(club.teamCode);

                            return (
                                <g key={club.teamCode} opacity={rowOpacity(club.teamCode)}>
                                    {isHovered && (
                                        <rect
                                            className="form-grid__row-hover"
                                            x={1}
                                            y={y - 1}
                                            width={width - PAD_RIGHT - 1}
                                            height={cellHeight + 2}
                                            rx={3}
                                        />
                                    )}

                                    {/* Row label: click to select, same as the ladder */}
                                    <g
                                        className="form-grid__label"
                                        onClick={() => toggleTeam(club.teamCode)}
                                        onMouseEnter={() => onHoverTeam(club.teamCode)}
                                    >
                                        <rect x={0} y={y} width={LABEL_WIDTH - 4} height={cellHeight} fill="transparent" />
                                        {isSelected && (
                                            <rect
                                                x={2}
                                                y={y}
                                                width={3}
                                                height={cellHeight}
                                                rx={1}
                                                fill={teamColours.get(club.teamCode) ?? "#999"}
                                            />
                                        )}
                                        <image
                                            href={`/svg-logos/clubs/${club.teamName}.svg`}
                                            x={9}
                                            y={y + (cellHeight - crestSize) / 2}
                                            width={crestSize}
                                            height={crestSize}
                                        />
                                        <text
                                            className={`form-grid__code${isSelected || isHovered ? " form-grid__code--strong" : ""}`}
                                            x={9 + crestSize + 4}
                                            y={y + cellHeight / 2}
                                            dominantBaseline="central"
                                        >
                                            {club.shortName}
                                        </text>
                                    </g>

                                    {d3.range(MIN_GAMEWEEK, MAX_GAMEWEEK + 1).map(gameweek => {
                                        const x = xOf(gameweek);
                                        const entries = byGameweek?.get(gameweek) ?? [];
                                        const inRange = gameweek >= rangeStart && gameweek <= rangeEnd;

                                        return (
                                            <g
                                                key={gameweek}
                                                className="form-grid__cell"
                                                opacity={inRange ? 1 : OUT_OF_RANGE_OPACITY}
                                                onMouseEnter={event => {
                                                    setHoveredCell({ teamCode: club.teamCode, gameweek });
                                                    setPointer({ x: event.clientX, y: event.clientY });
                                                    onHoverTeam(club.teamCode);
                                                }}
                                                onMouseMove={event => setPointer({ x: event.clientX, y: event.clientY })}
                                                onClick={() => toggleTeam(club.teamCode)}
                                            >
                                                {entries.length === 0 ? (
                                                    <rect
                                                        className="form-grid__blank"
                                                        x={x + 0.5}
                                                        y={y + 0.5}
                                                        width={Math.max(0, cellWidth - 1)}
                                                        height={Math.max(0, cellHeight - 1)}
                                                        rx={2}
                                                    />
                                                ) : entries.length === 1 ? (
                                                    <>
                                                        <rect
                                                            className={`form-grid__result--${entries[0].result}`}
                                                            x={x}
                                                            y={y}
                                                            width={cellWidth}
                                                            height={cellHeight}
                                                            rx={2}
                                                        />
                                                        {showLetters && (
                                                            <text
                                                                className={`form-grid__letter form-grid__letter--${entries[0].result}`}
                                                                x={x + cellWidth / 2}
                                                                y={y + cellHeight / 2}
                                                                textAnchor="middle"
                                                                dominantBaseline="central"
                                                            >
                                                                {entries[0].result}
                                                            </text>
                                                        )}
                                                    </>
                                                ) : (
                                                    <>
                                                        <polygon
                                                            className={`form-grid__result--${entries[0].result}`}
                                                            points={`${x},${y} ${x + cellWidth},${y} ${x},${y + cellHeight}`}
                                                        />
                                                        <polygon
                                                            className={`form-grid__result--${entries[1].result}`}
                                                            points={`${x + cellWidth},${y} ${x + cellWidth},${y + cellHeight} ${x},${y + cellHeight}`}
                                                        />
                                                        <line
                                                            className="form-grid__split"
                                                            x1={x + cellWidth}
                                                            y1={y}
                                                            x2={x}
                                                            y2={y + cellHeight}
                                                        />
                                                        {/* Transparent hit area over the whole cell */}
                                                        <rect x={x} y={y} width={cellWidth} height={cellHeight} fill="transparent" />
                                                    </>
                                                )}
                                            </g>
                                        );
                                    })}
                                </g>
                            );
                        })}

                        {/* Gameweek axis */}
                        <g transform={`translate(0, ${PAD_TOP + rows.length * rowHeight})`}>
                            {axisTicks.map(gameweek => (
                                <text
                                    key={gameweek}
                                    className={`form-grid__tick${
                                        gameweek >= rangeStart && gameweek <= rangeEnd ? "" : " form-grid__tick--muted"
                                    }`}
                                    x={xOf(gameweek) + cellWidth / 2}
                                    y={AXIS_HEIGHT - 4}
                                    textAnchor="middle"
                                >
                                    {gameweek}
                                </text>
                            ))}
                            <text className="form-grid__tick" x={LABEL_WIDTH - 6} y={AXIS_HEIGHT - 4} textAnchor="end">
                                GW
                            </text>
                        </g>
                    </svg>
                )}
            </div>

            {hoveredCell && pointer && tooltipClub && (
                <FormTooltip
                    club={tooltipClub}
                    gameweek={hoveredCell.gameweek}
                    entries={tooltipEntries}
                    x={pointer.x}
                    y={pointer.y}
                />
            )}
        </section>
    );
}

function FormTooltip({
    club,
    gameweek,
    entries,
    x,
    y,
}: {
    club: Club;
    gameweek: number;
    entries: FormEntry[];
    x: number;
    y: number;
}) {
    //Flip to the left of the pointer near the right edge of the window.
    const flip = x > window.innerWidth - 260;

    return (
        <div
            className="form-grid__tooltip"
            style={{
                left: flip ? undefined : x + 16,
                right: flip ? window.innerWidth - x + 16 : undefined,
                top: Math.min(y + 16, window.innerHeight - 40 - entries.length * 44),
            }}
        >
            <div className="form-grid__tooltip-meta">
                GW {gameweek} · {club.teamName}
            </div>
            {entries.length === 0 && (
                <div className="form-grid__tooltip-none">No match this gameweek (postponed / rescheduled)</div>
            )}
            {entries.map(entry => (
                <div key={entry.match.index} className="form-grid__tooltip-match">
                    <span className={`form-grid__tooltip-badge form-grid__result--${entry.result}`}>
                        {entry.result}
                    </span>
                    <span className="form-grid__tooltip-line">
                        <span className="form-grid__tooltip-score">
                            {entry.goalsFor}–{entry.goalsAgainst}
                        </span>{" "}
                        {entry.isHome ? "vs" : "at"}{" "}
                        <img src={`/svg-logos/clubs/${entry.opponent.teamName}.svg`} alt="" />
                        {entry.opponent.shortName}
                        <span className="form-grid__tooltip-date">
                            {RESULT_WORD[entry.result]} · {formatKickoff(entry.match.kickoff)}
                        </span>
                    </span>
                </div>
            ))}
        </div>
    );
}
