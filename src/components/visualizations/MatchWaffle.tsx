import * as d3 from "d3";
import { HOVER_ACCENT } from "./shared/stateColours";
import { useMemo, useState } from "react";
import type { Match, MatchSide } from "../../types/Match";
import type { TeamCode } from "../../types/Team";
import type { TeamPositionsMap } from "../../types/TeamPosition";
import { formatStanding, matchStanding, standingCaption } from "./shared/matchStanding";
import type { FilterResult } from "../../data/matchFilters";
import { benchHandlers } from "./shared/benchGesture";
import "./MatchWaffle.css";

//Laid out horizontally so time reads left to right (Aug -> May), like the
//other Overview charts: 38 columns x 10 matches = the 380-match season.
//Cells are filled strictly in kickoff order, top to bottom and then column
//by column, so a column is "the next 10 matches played", which is USUALLY
//one gameweek but not always (postponed matches were moved to other
//gameweeks by the data source). Columns are therefore labelled by month,
//never by gameweek, and the gameweek-range greying below uses each match's
//own recorded gameweek instead of assuming column == gameweek.
const MATCHES_PER_COLUMN = 10;
const CELL = 16;
const GAP = 3;
const STEP = CELL + GAP;
const LABEL_HEIGHT = 16; //month labels above the grid
const PAD = 4;

//Same shared hover accent as PositionChart / --color-brush-hover. Static
//hex for the same reason as there: never a club colour, so "hovered" reads
//as a different state from "click-selected".


const OUT_OF_RANGE_OPACITY = 0.18;
const ECLIPSED_OPACITY = 0.4;

//Filter highlight, same encoding as the form chart (see FormGrid.tsx): a
//match that doesn't pass shrinks to a small square, one that passes keeps
//its full cell. One cell per match here, so the whole match is marked.
const FILTERED_OUT_SCALE = 0.46;

const formatKickoff = d3.timeFormat("%a %-d %b %Y, %H:%M");
const formatMonth = d3.timeFormat("%b");

interface Props {
    matches: Match[];
    teamColours: Map<TeamCode, string>;
    selectedTeams: Set<string>;
    hoveredTeam: string | null;
    //Linked match hover, shared with the form chart (match index).
    hoveredMatch: number | null;
    onHoverMatch: (matchIndex: number | null) => void;
    //Click on a cell: open that match's pop-up window.
    onOpenMatch: (matchIndex: number) => void;
    //Per-gameweek league positions, for the tooltip's "going in -> after".
    positions: TeamPositionsMap;
    gwRange: [number, number];
    //Result of the Overview filters; null / inactive = draw as usual.
    filter?: FilterResult | null;
    //The bench: benched matches get a folded corner; Cmd/Ctrl-click toggles.
    benchedMatches?: Set<number>;
    onToggleBench?: (matchIndex: number) => void;
}

export function MatchWaffle({
    matches,
    teamColours,
    selectedTeams,
    hoveredTeam,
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
    //Pointer position is local on purpose: the tooltip only shows in the
    //view the pointer is actually in. A match hovered in the form chart
    //just gets its ring here, no second tooltip.
    const [pointer, setPointer] = useState<{ x: number; y: number } | null>(null);

    const matchByIndex = useMemo(
        () => new Map(matches.map(match => [match.index, match])),
        [matches]
    );
    const tooltipMatch =
        hoveredMatch !== null && pointer ? matchByIndex.get(hoveredMatch) : undefined;

    const [rangeStart, rangeEnd] = gwRange;
    const columns = Math.ceil(matches.length / MATCHES_PER_COLUMN);
    const width = PAD + columns * STEP - GAP + PAD;
    const height = LABEL_HEIGHT + MATCHES_PER_COLUMN * STEP - GAP + PAD;

    //"Brushed" = part of the current highlight, whether committed (clicked
    //in the selector) or transient (hovered anywhere). Hovering a club while
    //others are selected therefore previews its head-to-heads with them.
    const brushed = new Set(selectedTeams);
    if (hoveredTeam !== null) {
        brushed.add(hoveredTeam);
    }

    //A month label above the first column whose first match falls in a new
    //month.
    const monthLabels: { column: number; label: string }[] = [];
    let previousMonth = "";
    for (let column = 0; column < columns; column++) {
        const first = matches[column * MATCHES_PER_COLUMN];
        const month = formatMonth(first.kickoff);
        if (month !== previousMonth) {
            monthLabels.push({ column, label: month });
            previousMonth = month;
        }
    }

    function colourOf(side: MatchSide) {
        return teamColours.get(side.teamCode) ?? "#999999";
    }

    return (
        <section className="match-waffle">
            <svg
                className="match-waffle__svg"
                viewBox={`0 0 ${width} ${height}`}
                preserveAspectRatio="xMidYMid meet"
                onMouseLeave={() => {
                    onHoverMatch(null);
                    setPointer(null);
                }}
            >
                {monthLabels.map(({ column, label }) => (
                    <text
                        key={`${column}-${label}`}
                        className="match-waffle__month"
                        x={PAD + column * STEP}
                        y={LABEL_HEIGHT - 5}
                        textAnchor="start"
                    >
                        {label}
                    </text>
                ))}

                {matches.map((match, i) => {
                    const x = PAD + Math.floor(i / MATCHES_PER_COLUMN) * STEP;
                    const y = LABEL_HEIGHT + (i % MATCHES_PER_COLUMN) * STEP;

                    const homeBrushed = brushed.has(match.home.teamCode);
                    const awayBrushed = brushed.has(match.away.teamCode);
                    const isHeadToHead = homeBrushed && awayBrushed;
                    const involvesHovered =
                        hoveredTeam !== null &&
                        (match.home.teamCode === hoveredTeam ||
                            match.away.teamCode === hoveredTeam);
                    const isInRange =
                        match.gameweek >= rangeStart && match.gameweek <= rangeEnd;
                    //Hovered here OR in the form chart - same ring either way.
                    const isCellHovered = hoveredMatch === match.index;
                    const shrink = filterOn && !filter?.passing.has(match.index);

                    //While a club is hovered, everything not involving it
                    //steps back (same "eclipse" behaviour as PositionChart).
                    const opacity = !isInRange
                        ? OUT_OF_RANGE_OPACITY
                        : hoveredTeam !== null && !involvesHovered
                        ? ECLIPSED_OPACITY
                        : 1;

                    return (
                        <g
                            key={match.index}
                            opacity={isCellHovered ? 1 : opacity}
                            onMouseEnter={event => {
                                onHoverMatch(match.index);
                                setPointer({ x: event.clientX, y: event.clientY });
                            }}
                            onMouseMove={event =>
                                setPointer({ x: event.clientX, y: event.clientY })
                            }
                            {...benchHandlers(
                                () => {
                                    setPointer(null);
                                    onOpenMatch(match.index);
                                },
                                () => onToggleBench?.(match.index)
                            )}
                            style={{ cursor: "pointer" }}
                        >
                            {shrink && <rect x={x} y={y} width={CELL} height={CELL} fill="transparent" />}
                            <g
                                transform={
                                    shrink
                                        ? `translate(${x + CELL / 2} ${y + CELL / 2}) scale(${FILTERED_OUT_SCALE}) translate(${-(x + CELL / 2)} ${-(y + CELL / 2)})`
                                        : undefined
                                }
                            >
                            {isHeadToHead ? (
                                <>
                                    {/* Home club top-left, away club
                                        bottom-right - both identities
                                        visible in the one cell. */}
                                    <polygon
                                        points={`${x},${y} ${x + CELL},${y} ${x},${y + CELL}`}
                                        fill={colourOf(match.home)}
                                    />
                                    <polygon
                                        points={`${x + CELL},${y} ${x + CELL},${y + CELL} ${x},${y + CELL}`}
                                        fill={colourOf(match.away)}
                                    />
                                    {/* Thin surface-coloured diagonal so
                                        the split still reads when both
                                        clubs have similar colours (e.g.
                                        Chelsea / Spurs navy). */}
                                    <line
                                        className="match-waffle__h2h-divider"
                                        x1={x + CELL}
                                        y1={y}
                                        x2={x}
                                        y2={y + CELL}
                                    />
                                    <rect
                                        className="match-waffle__h2h-ring"
                                        x={x}
                                        y={y}
                                        width={CELL}
                                        height={CELL}
                                        rx={2}
                                    />
                                </>
                            ) : homeBrushed || awayBrushed ? (
                                <rect
                                    x={x}
                                    y={y}
                                    width={CELL}
                                    height={CELL}
                                    rx={2}
                                    fill={colourOf(homeBrushed ? match.home : match.away)}
                                />
                            ) : (
                                <rect
                                    className="match-waffle__cell--neutral"
                                    x={x}
                                    y={y}
                                    width={CELL}
                                    height={CELL}
                                    rx={2}
                                />
                            )}
                            </g>

                            {involvesHovered && (
                                <rect
                                    x={x - 1}
                                    y={y - 1}
                                    width={CELL + 2}
                                    height={CELL + 2}
                                    rx={3}
                                    fill="none"
                                    stroke={HOVER_ACCENT}
                                    strokeWidth={2}
                                    pointerEvents="none"
                                />
                            )}

                            {isCellHovered && (
                                <rect
                                    className="match-waffle__cell-hover-ring"
                                    x={x - 1.5}
                                    y={y - 1.5}
                                    width={CELL + 3}
                                    height={CELL + 3}
                                    rx={3}
                                    pointerEvents="none"
                                />
                            )}
                        </g>
                    );
                })}

                {/* Benched matches: folded corner, on top of the cells'
                    range / hover opacity so it stays visible. */}
                {benchedMatches &&
                    matches.map((match, i) => {
                        if (!benchedMatches.has(match.index)) {
                            return null;
                        }
                        const x = PAD + Math.floor(i / MATCHES_PER_COLUMN) * STEP + CELL;
                        const y = LABEL_HEIGHT + (i % MATCHES_PER_COLUMN) * STEP;
                        return (
                            <path
                                key={`bench-${match.index}`}
                                className="match-waffle__bench-mark"
                                d={`M${x - 7},${y} H${x} V${y + 7} Z`}
                                pointerEvents="none"
                            />
                        );
                    })}
            </svg>

            {tooltipMatch && pointer && (
                <MatchTooltip
                    match={tooltipMatch}
                    positions={positions}
                    filter={filterOn ? filter : null}
                    x={pointer.x}
                    y={pointer.y}
                />
            )}
        </section>
    );
}

function MatchTooltip({
    match,
    positions,
    filter,
    x,
    y,
}: {
    match: Match;
    positions: TeamPositionsMap;
    filter: FilterResult | null;
    x: number;
    y: number;
}) {
    const passes = filter?.passing.has(match.index) === true;
    const filterPlayers = filter?.players.get(match.index) ?? [];
    const { home, away } = match;
    const standing = matchStanding(match, positions);

    //Flip to the left of the pointer when near the right edge of the window
    //- this panel sits at the far right of the Overview grid.
    const flip = x > window.innerWidth - 260;

    const statRows: [string, string, string][] = [
        ["xG", home.xg.toFixed(2), away.xg.toFixed(2)],
        ["Shots", `${home.shots}`, `${away.shots}`],
        ["Possession", `${home.possession}%`, `${away.possession}%`],
        ["Position", formatStanding(standing.home), formatStanding(standing.away)],
    ];

    return (
        <div
            className="match-waffle__tooltip"
            style={{
                left: flip ? undefined : x + 16,
                right: flip ? window.innerWidth - x + 16 : undefined,
                top: Math.min(y + 16, window.innerHeight - 170),
            }}
        >
            <div className="match-waffle__tooltip-meta">
                GW {match.gameweek} · {formatKickoff(match.kickoff)}
            </div>
            <div className="match-waffle__tooltip-score">
                <span className="match-waffle__tooltip-team">
                    <img src={`${import.meta.env.BASE_URL}svg-logos/clubs/${home.teamName}.svg`} alt="" />
                    {home.shortName}
                </span>
                <span className="match-waffle__tooltip-result">
                    {home.score} – {away.score}
                </span>
                <span className="match-waffle__tooltip-team">
                    {away.shortName}
                    <img src={`${import.meta.env.BASE_URL}svg-logos/clubs/${away.teamName}.svg`} alt="" />
                </span>
            </div>
            <div className="match-waffle__tooltip-names">
                {home.teamName} vs {away.teamName}
            </div>
            <table className="match-waffle__tooltip-stats">
                <tbody>
                    {statRows.map(([label, h, a]) => (
                        <tr key={label}>
                            <td>{h}</td>
                            <th>{label}</th>
                            <td>{a}</td>
                        </tr>
                    ))}
                </tbody>
            </table>
            <div className="match-waffle__tooltip-names">{standingCaption(match.gameweek)}</div>
            {filter && (
                <div className="match-waffle__tooltip-filter">
                    {passes ? "Passes the filter" : "Doesn't pass the filter"}
                    {passes &&
                        filterPlayers.length > 0 &&
                        `: ${filterPlayers
                            .map(performance => `${performance.player.name}${performance.player.rating !== null ? ` (${performance.player.rating.toFixed(1)})` : ""}`)
                            .join(", ")}`}
                </div>
            )}
        </div>
    );
}
