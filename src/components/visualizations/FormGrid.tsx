import * as d3 from "d3";
import { useMemo, useState } from "react";
import type { LeagueTable } from "../../types/LeagueTable";
import type { Match, MatchSide } from "../../types/Match";
import type { TeamCode } from "../../types/Team";
import { useElementSize } from "./shared/useElementSize";
import { GW_GUTTER_LEFT, GW_MAX, GW_MIN, gameweekLayout } from "./shared/gameweekLayout";
import type { TeamPositionsMap } from "../../types/TeamPosition";
import { formatStanding, matchStanding, standingCaption } from "./shared/matchStanding";
import type { FilterResult } from "../../data/matchFilters";
import { benchHandlers } from "./shared/benchGesture";
import "./FormGrid.css";

//Form chart: one row per club, one column per gameweek, each cell the
//club's result that gameweek (W/D/L).
//
//Encoding (see course notes, week 2 + lecture 2): W/D/L is ORDINAL data
//(order, no distance), so it gets a diverging scale - navy (win) / grey
//(draw) / orange (loss) - whose ends also differ in lightness, rather than
//three unrelated hues. No red-green pair (colour-vision deficiency); every
//colour keeps >= 3:1 on the surface in normal vision and the three CVD
//simulations (shared/stateColours.ts). Letters
//are added as a redundant encoding on brushed rows and on passing cells
//when the cells are big enough (letters everywhere would be clutter).
//
//Filter highlight (FilterPanel): a match that passes keeps its full cell
//with a dark outline; one that doesn't shrinks to a small square in its
//own result colour. Size is the one channel still free here - hue is the
//result (and club identity elsewhere), violet is hover, the ink ring is
//"the hovered match", the gameweek range is a dashed frame and selected
//clubs are listed first in bold - so the filter neither recolours nor
//fades anything and all states combine (Baldonado et al.'s Rule of Consistency, Lecture 4 p. 46). It
//highlights and dims rather than filters (Lecture 4 p. 47): failing
//matches stay visible as context, the data of interest is shown in full
//and the rest reduced (focus+context, Tominski & Schumann, Reading02
//§3.1.2). For player filters only the cell of the club whose player met
//them stays full, so the passing side is visible too.
//
//Gameweeks are the data source's recorded gameweek, so postponed matches
//leave a BLANK gameweek (dashed cell) and a DOUBLE gameweek (cell split
//diagonally, first match top-left - same idea as the waffle's head-to-head
//cells).

const MIN_GAMEWEEK = GW_MIN;
const MAX_GAMEWEEK = GW_MAX;

//Row labels (selection marker + crest + 3-letter code) live in the shared
//left gutter, so the columns line up with PositionChart above.
const LABEL_WIDTH = GW_GUTTER_LEFT;
const AXIS_HEIGHT = 16;
const PAD_TOP = 2;
const GAP = 2;

//Same state conventions as the waffle / position chart.
//Outside the range nothing fades any more: the range is a dashed frame.
const OUT_OF_RANGE_OPACITY = 1;
//Selected clubs are listed first in bold; the others stay readable.
const UNSELECTED_OPACITY = 1;
const ECLIPSED_OPACITY = 0.4;

const LETTER_MIN_WIDTH = 13;
const LETTER_MIN_HEIGHT = 10;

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
    //Kept for callers; the rows no longer show club colour (bold = selected).
    teamColours?: Map<TeamCode, string>;
    selectedTeams: Set<string>;
    onSelectionChange: (next: Set<string>) => void;
    hoveredTeam: string | null;
    onHoverTeam: (teamCode: string | null) => void;
    //Linked match hover, shared with the waffle (match index). A match is
    //two cells here - the home club's row and the away club's row.
    hoveredMatch: number | null;
    onHoverMatch: (matchIndex: number | null) => void;
    //Click on a match cell: open that match's pop-up window (the row label
    //still selects the club).
    onOpenMatch: (matchIndex: number) => void;
    //Per-gameweek league positions, for the tooltip's "going in -> after".
    positions: TeamPositionsMap;
    gwRange: [number, number];
    //Result of the Overview filters; null / inactive = draw as usual.
    filter?: FilterResult | null;
    //The bench (OverviewTab): benched matches get a folded corner, and
    //Cmd/Ctrl-click on a cell puts its match on / takes it off the bench.
    benchedMatches?: Set<number>;
    onToggleBench?: (matchIndex: number) => void;
}

//Shrunk cell: side of the small square, as a share of the cell.
const FILTERED_OUT_SCALE = 0.55;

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
    selectedTeams,
    onSelectionChange,
    hoveredTeam,
    onHoverTeam,
    hoveredMatch,
    onHoverMatch,
    onOpenMatch,
    positions,
    gwRange,
    filter = null,
    benchedMatches,
    onToggleBench,
}: Props) {
    const filterOn = filter?.active === true;
    const passes = (matchIndex: number, teamCode: TeamCode) =>
        !filterOn || filter?.passing.get(matchIndex)?.has(teamCode) === true;
    const [containerRef, { width, height }] = useElementSize<HTMLDivElement>();
    const [hoveredCell, setHoveredCell] = useState<{ teamCode: TeamCode; gameweek: number } | null>(null);
    const [pointer, setPointer] = useState<{ x: number; y: number } | null>(null);

    const form = useMemo(() => buildForm(matches), [matches]);

    const matchByIndex = useMemo(
        () => new Map(matches.map(match => [match.index, match])),
        [matches]
    );
    const focusedMatch = hoveredMatch !== null ? matchByIndex.get(hoveredMatch) : undefined;

    function isInFocusedMatch(teamCode: TeamCode): boolean {
        return (
            focusedMatch !== undefined &&
            (focusedMatch.home.teamCode === teamCode || focusedMatch.away.teamCode === teamCode)
        );
    }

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

    //Same gameweek columns as PositionChart (shared/gameweekLayout.ts): a
    //cell is centred on the x where the position chart plots that gameweek.
    const layout = gameweekLayout(width);
    const columnWidth = layout.step;
    const rowHeight = (height - PAD_TOP - AXIS_HEIGHT) / Math.max(rows.length, 1);
    //Square cells (as in the design); a passing match with a filter on gets
    //the full column width, so it stands out by size and holds its letter.
    const fullWidth = Math.max(1, columnWidth - GAP);
    const cellHeight = Math.max(1, rowHeight - GAP);
    const cellWidth = Math.min(fullWidth, cellHeight);
    const showLettersAtThisSize = fullWidth >= LETTER_MIN_WIDTH && cellHeight >= LETTER_MIN_HEIGHT;
    const smallSide = Math.max(2, Math.min(cellWidth, cellHeight) * FILTERED_OUT_SCALE);

    const xOf = (gameweek: number) => layout.center(gameweek) - cellWidth / 2;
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
        //Both clubs of the hovered match stay at full strength, so the
        //opponent's row (where the match's second cell sits) doesn't fade.
        if (teamCode === hoveredTeam || isInFocusedMatch(teamCode)) {
            return 1;
        }
        if (selectedTeams.size > 0 && !selectedTeams.has(teamCode)) {
            return UNSELECTED_OPACITY;
        }
        if (hoveredTeam !== null || focusedMatch !== undefined) {
            return ECLIPSED_OPACITY;
        }
        return 1;
    }

    //Double gameweek: the triangle under the pointer (the hovered match).
    function clickTarget(entries: FormEntry[]): number | undefined {
        return entries.length === 1
            ? entries[0].match.index
            : entries.find(entry => entry.match.index === hoveredMatch)?.match.index;
    }

    const tooltipEntries = hoveredCell
        ? form.get(hoveredCell.teamCode)?.get(hoveredCell.gameweek) ?? []
        : [];
    const tooltipClub = hoveredCell ? clubs.get(hoveredCell.teamCode) : undefined;

    const axisTicks = [1, 5, 10, 15, 20, 25, 30, 35, 38];

    //Column to highlight: the hovered cell's gameweek, or - when the match
    //is hovered in the waffle - the gameweek that match belongs to.
    const highlightGameweek = hoveredCell?.gameweek ?? focusedMatch?.gameweek ?? null;

    return (
        <section
            className="form-grid"
            onMouseLeave={() => {
                setHoveredCell(null);
                setPointer(null);
                onHoverTeam(null);
                onHoverMatch(null);
            }}
        >
            <div className="form-grid__legend">
                <span className="form-grid__title">Form</span>
                <span><i className="form-grid__swatch form-grid__swatch--W" />Win</span>
                <span><i className="form-grid__swatch form-grid__swatch--D" />Draw</span>
                <span><i className="form-grid__swatch form-grid__swatch--L" />Loss</span>
                <span><i className="form-grid__swatch form-grid__swatch--blank" />No match</span>
                <span><i className="form-grid__swatch form-grid__swatch--double" />Two matches</span>
                {benchedMatches && benchedMatches.size > 0 && (
                    <span><i className="form-grid__swatch form-grid__swatch--bench" />On the bench</span>
                )}
                {(rangeStart > MIN_GAMEWEEK || rangeEnd < MAX_GAMEWEEK) && (
                    <span><i className="form-grid__swatch form-grid__swatch--range" />Gameweek range</span>
                )}
                {filterOn && (
                    <>
                        <span><i className="form-grid__swatch form-grid__swatch--D form-grid__swatch--outlined" />Passes the filter</span>
                        <span><i className="form-grid__swatch form-grid__swatch--small" />Doesn't</span>
                    </>
                )}
            </div>

            <div ref={containerRef} className="form-grid__plot">
                {ready && (
                    <svg width={width} height={height} className="form-grid__svg">
                        {/* Hovered gameweek column */}
                        {highlightGameweek !== null && (
                            <rect
                                className="form-grid__column-highlight"
                                x={xOf(highlightGameweek) - 1}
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
                            const showLetters = showLettersAtThisSize && (isSelected || isHovered || filterOn);
                            const byGameweek = form.get(club.teamCode);

                            return (
                                <g key={club.teamCode} opacity={rowOpacity(club.teamCode)}>
                                    {isHovered && (
                                        <rect
                                            className="form-grid__row-hover"
                                            x={1}
                                            y={y - 1}
                                            width={layout.right + 1}
                                            height={cellHeight + 2}
                                            rx={3}
                                        />
                                    )}

                                    {/* Row label: click to select, same as the ladder */}
                                    <g
                                        className="form-grid__label"
                                        onClick={() => toggleTeam(club.teamCode)}
                                        onMouseEnter={() => {
                                            onHoverTeam(club.teamCode);
                                            onHoverMatch(null);
                                        }}
                                    >
                                        <rect x={0} y={y} width={LABEL_WIDTH - 4} height={cellHeight} fill="transparent" />
                                        <text
                                            className={`form-grid__code${isSelected || isHovered ? " form-grid__code--strong" : ""}`}
                                            x={6}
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
                                                    //A double gameweek sets its match per
                                                    //triangle (below) instead.
                                                    if (entries.length === 0) {
                                                        onHoverMatch(null);
                                                    } else if (entries.length === 1) {
                                                        onHoverMatch(entries[0].match.index);
                                                    }
                                                }}
                                                onMouseMove={event => setPointer({ x: event.clientX, y: event.clientY })}
                                                {...benchHandlers(
                                                    () => {
                                                        const target = clickTarget(entries);
                                                        if (target !== undefined) {
                                                            setHoveredCell(null);
                                                            setPointer(null);
                                                            onOpenMatch(target);
                                                        }
                                                    },
                                                    () => {
                                                        const target = clickTarget(entries);
                                                        if (target !== undefined) {
                                                            onToggleBench?.(target);
                                                        }
                                                    }
                                                )}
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
                                                ) : entries.length === 1 && !passes(entries[0].match.index, club.teamCode) ? (
                                                    <>
                                                        {/* Full-size hit area, small visible square */}
                                                        <rect x={x} y={y} width={cellWidth} height={cellHeight} fill="transparent" />
                                                        <rect
                                                            className={`form-grid__result--${entries[0].result}`}
                                                            x={x + (cellWidth - smallSide) / 2}
                                                            y={y + (cellHeight - smallSide) / 2}
                                                            width={smallSide}
                                                            height={smallSide}
                                                            rx={1}
                                                        />
                                                    </>
                                                ) : entries.length === 1 ? (
                                                    <>
                                                        <rect
                                                            className={`form-grid__result--${entries[0].result}`}
                                                            x={filterOn ? x + cellWidth / 2 - fullWidth / 2 : x}
                                                            y={y}
                                                            width={filterOn ? fullWidth : cellWidth}
                                                            height={cellHeight}
                                                            rx={2}
                                                        />
                                                        {filterOn && (
                                                            <rect
                                                                className="form-grid__passes"
                                                                x={x + cellWidth / 2 - fullWidth / 2 - 0.8}
                                                                y={y - 0.8}
                                                                width={fullWidth + 1.6}
                                                                height={cellHeight + 1.6}
                                                                rx={2.5}
                                                            />
                                                        )}
                                                        {showLetters && (filterOn || cellWidth >= LETTER_MIN_WIDTH) && (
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
                                                        {entries.slice(0, 2).map((entry, position) => {
                                                            const shrink = !passes(entry.match.index, club.teamCode);
                                                            const cx = x + cellWidth / 2;
                                                            const cy = y + cellHeight / 2;
                                                            return (
                                                                <g key={entry.match.index} onMouseEnter={() => onHoverMatch(entry.match.index)}>
                                                                    {shrink && (
                                                                        <polygon
                                                                            points={trianglePoints(position, x, y, cellWidth, cellHeight)}
                                                                            fill="transparent"
                                                                        />
                                                                    )}
                                                                    <polygon
                                                                        className={`form-grid__result--${entry.result}`}
                                                                        points={trianglePoints(position, x, y, cellWidth, cellHeight)}
                                                                        transform={
                                                                            shrink
                                                                                ? `translate(${cx} ${cy}) scale(${FILTERED_OUT_SCALE}) translate(${-cx} ${-cy})`
                                                                                : undefined
                                                                        }
                                                                    />
                                                                </g>
                                                            );
                                                        })}
                                                        <line
                                                            className="form-grid__split"
                                                            x1={x + cellWidth}
                                                            y1={y}
                                                            x2={x}
                                                            y2={y + cellHeight}
                                                        />
                                                    </>
                                                )}
                                            </g>
                                        );
                                    })}
                                </g>
                            );
                        })}

                        {/* Gameweek range: dashed frame around its columns. */}
                        {(rangeStart > MIN_GAMEWEEK || rangeEnd < MAX_GAMEWEEK) && (
                            <rect
                                className="form-grid__range-frame"
                                x={xOf(rangeStart) - GAP / 2 - 1}
                                y={PAD_TOP - 2}
                                width={xOf(rangeEnd) - xOf(rangeStart) + cellWidth + GAP + 2}
                                height={rows.length * rowHeight - GAP + 4}
                                rx={3}
                            />
                        )}

                        {/* Linked match ring, drawn on top of every row
                            (outside the rows' own opacity) so both copies of
                            the hovered match - home row and away row - stand
                            out even in a faded or out-of-range column. Same
                            style as the waffle's hovered-cell ring. */}
                        {focusedMatch && (
                            <g pointerEvents="none">
                                {rows.map((club, index) => {
                                    if (!isInFocusedMatch(club.teamCode)) {
                                        return null;
                                    }
                                    const entries = form.get(club.teamCode)?.get(focusedMatch.gameweek) ?? [];
                                    const position = entries.findIndex(
                                        entry => entry.match.index === focusedMatch.index
                                    );
                                    if (position < 0) {
                                        return null;
                                    }
                                    const x = xOf(focusedMatch.gameweek);
                                    const y = yOf(index);

                                    return entries.length === 1 ? (
                                        <rect
                                            key={club.teamCode}
                                            className="form-grid__match-ring"
                                            x={x - 1.5}
                                            y={y - 1.5}
                                            width={cellWidth + 3}
                                            height={cellHeight + 3}
                                            rx={3}
                                        />
                                    ) : (
                                        //Double gameweek: ring just this match's triangle.
                                        <polygon
                                            key={club.teamCode}
                                            className="form-grid__match-ring"
                                            points={trianglePoints(position, x, y, cellWidth, cellHeight)}
                                        />
                                    );
                                })}
                            </g>
                        )}

                        {/* Benched matches: a folded corner on both clubs'
                            cells, on top of every row (outside the rows'
                            opacity) so it stays findable. Shape, not colour. */}
                        {benchedMatches && benchedMatches.size > 0 && (
                            <g pointerEvents="none">
                                {rows.map((club, index) =>
                                    d3.range(MIN_GAMEWEEK, MAX_GAMEWEEK + 1).map(gameweek => {
                                        const entries = form.get(club.teamCode)?.get(gameweek) ?? [];
                                        if (!entries.some(entry => benchedMatches.has(entry.match.index))) {
                                            return null;
                                        }
                                        const corner = Math.max(4, Math.min(7, cellHeight * 0.5));
                                        const x = xOf(gameweek) + cellWidth;
                                        const y = yOf(index);
                                        return (
                                            <path
                                                key={`${club.teamCode}-${gameweek}`}
                                                className="form-grid__bench-mark"
                                                d={`M${x - corner},${y} H${x} V${y + corner} Z`}
                                            />
                                        );
                                    })
                                )}
                            </g>
                        )}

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
                    positions={positions}
                    filter={filterOn ? filter : null}
                    x={pointer.x}
                    y={pointer.y}
                />
            )}
        </section>
    );
}

//Double-gameweek cell halves: 0 = first match (top-left), 1 = second
//(bottom-right), split along the anti-diagonal.
function trianglePoints(position: number, x: number, y: number, w: number, h: number): string {
    return position === 0
        ? `${x},${y} ${x + w},${y} ${x},${y + h}`
        : `${x + w},${y} ${x + w},${y + h} ${x},${y + h}`;
}

function FormTooltip({
    club,
    gameweek,
    entries,
    positions,
    filter,
    x,
    y,
}: {
    club: Club;
    gameweek: number;
    entries: FormEntry[];
    positions: TeamPositionsMap;
    filter: FilterResult | null;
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
                        <StandingLine entry={entry} positions={positions} />
                        {filter && <FilterLine filter={filter} matchIndex={entry.match.index} teamCode={club.teamCode} />}
                    </span>
                </div>
            ))}
            {entries.length > 0 && (
                <div className="form-grid__tooltip-meta">{standingCaption(gameweek)}</div>
            )}
        </div>
    );
}

//"ARS 3rd → 1st · BUR 18th → 19th" - this club first, then the opponent.
function StandingLine({ entry, positions }: { entry: FormEntry; positions: TeamPositionsMap }) {
    const standing = matchStanding(entry.match, positions);
    const own = entry.isHome ? standing.home : standing.away;
    const other = entry.isHome ? standing.away : standing.home;

    return (
        <span className="form-grid__tooltip-date">
            {entry.team.shortName} {formatStanding(own)} · {entry.opponent.shortName} {formatStanding(other)}
        </span>
    );
}

//Why this cell passes (or not): the players who met the player filters.
function FilterLine({ filter, matchIndex, teamCode }: { filter: FilterResult; matchIndex: number; teamCode: TeamCode }) {
    const passes = filter.passing.get(matchIndex)?.has(teamCode) === true;
    if (!passes) {
        return <span className="form-grid__tooltip-date">Doesn't pass the filter</span>;
    }
    const players = (filter.players.get(matchIndex) ?? []).filter(performance => performance.teamCode === teamCode);
    return (
        <span className="form-grid__tooltip-filter">
            Passes the filter
            {players.length > 0 &&
                `: ${players
                    .map(performance => `${performance.player.name}${performance.player.rating !== null ? ` (${performance.player.rating.toFixed(1)})` : ""}`)
                    .join(", ")}`}
        </span>
    );
}
