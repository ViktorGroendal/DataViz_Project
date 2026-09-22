import * as d3 from "d3";
import { useState } from "react";
import type { Match, MatchSide } from "../../types/Match";
import type { TeamCode } from "../../types/Team";
import "./MatchWaffle.css";

//10 matches per row x 38 rows = the 380-match season. Cells are filled
//strictly in kickoff order, so a row is "the next 10 matches played", which
//is USUALLY one gameweek but not always (postponed matches were moved to
//other gameweeks by the data source). Rows are therefore labelled by month,
//never by gameweek, and the gameweek-range greying below uses each match's
//own recorded gameweek instead of assuming row == gameweek.
const COLUMNS = 10;
const CELL = 16;
const GAP = 3;
const STEP = CELL + GAP;
const LABEL_WIDTH = 30;
const PAD = 4;

//Same shared hover accent as PositionChart / --color-brush-hover. Static
//hex for the same reason as there: never a club colour, so "hovered" reads
//as a different state from "click-selected".
const HOVER_ACCENT = "#eda100";

const OUT_OF_RANGE_OPACITY = 0.18;
const ECLIPSED_OPACITY = 0.4;

const formatKickoff = d3.timeFormat("%a %-d %b %Y, %H:%M");
const formatMonth = d3.timeFormat("%b");

interface Props {
    matches: Match[];
    teamColours: Map<TeamCode, string>;
    selectedTeams: Set<string>;
    hoveredTeam: string | null;
    gwRange: [number, number];
}

export function MatchWaffle({
    matches,
    teamColours,
    selectedTeams,
    hoveredTeam,
    gwRange,
}: Props) {
    const [hoveredMatch, setHoveredMatch] = useState<Match | null>(null);
    const [pointer, setPointer] = useState<{ x: number; y: number } | null>(null);

    const [rangeStart, rangeEnd] = gwRange;
    const rows = Math.ceil(matches.length / COLUMNS);
    const width = LABEL_WIDTH + COLUMNS * STEP - GAP + PAD;
    const height = rows * STEP - GAP + PAD * 2;

    //"Brushed" = part of the current highlight, whether committed (clicked
    //in the selector) or transient (hovered anywhere). Hovering a club while
    //others are selected therefore previews its head-to-heads with them.
    const brushed = new Set(selectedTeams);
    if (hoveredTeam !== null) {
        brushed.add(hoveredTeam);
    }

    //A month label on the first row whose first match falls in a new month.
    const monthLabels: { row: number; label: string }[] = [];
    let previousMonth = "";
    for (let row = 0; row < rows; row++) {
        const first = matches[row * COLUMNS];
        const month = formatMonth(first.kickoff);
        if (month !== previousMonth) {
            monthLabels.push({ row, label: month });
            previousMonth = month;
        }
    }

    function colourOf(side: MatchSide) {
        return teamColours.get(side.teamCode) ?? "#999999";
    }

    return (
        <section className="match-waffle">
            <h2 className="match-waffle__heading">Every match, in kickoff order</h2>
            <p className="match-waffle__caption">
                One square per match, 10 per row.
                <span className="match-waffle__legend-h2h" aria-hidden="true" />
                Split = head-to-head between highlighted clubs.
            </p>

            <svg
                className="match-waffle__svg"
                viewBox={`0 0 ${width} ${height}`}
                preserveAspectRatio="xMidYMid meet"
                onMouseLeave={() => {
                    setHoveredMatch(null);
                    setPointer(null);
                }}
            >
                {monthLabels.map(({ row, label }) => (
                    <text
                        key={`${row}-${label}`}
                        className="match-waffle__month"
                        x={LABEL_WIDTH - 6}
                        y={PAD + row * STEP + CELL / 2}
                        textAnchor="end"
                        dominantBaseline="central"
                    >
                        {label}
                    </text>
                ))}

                {matches.map((match, i) => {
                    const x = LABEL_WIDTH + (i % COLUMNS) * STEP;
                    const y = PAD + Math.floor(i / COLUMNS) * STEP;

                    const homeBrushed = brushed.has(match.home.teamCode);
                    const awayBrushed = brushed.has(match.away.teamCode);
                    const isHeadToHead = homeBrushed && awayBrushed;
                    const involvesHovered =
                        hoveredTeam !== null &&
                        (match.home.teamCode === hoveredTeam ||
                            match.away.teamCode === hoveredTeam);
                    const isInRange =
                        match.gameweek >= rangeStart && match.gameweek <= rangeEnd;
                    const isCellHovered = hoveredMatch?.index === match.index;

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
                                setHoveredMatch(match);
                                setPointer({ x: event.clientX, y: event.clientY });
                            }}
                            onMouseMove={event =>
                                setPointer({ x: event.clientX, y: event.clientY })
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
            </svg>

            {hoveredMatch && pointer && (
                <MatchTooltip match={hoveredMatch} x={pointer.x} y={pointer.y} />
            )}
        </section>
    );
}

function MatchTooltip({ match, x, y }: { match: Match; x: number; y: number }) {
    const { home, away } = match;

    //Flip to the left of the pointer when near the right edge of the window
    //- this panel sits at the far right of the Overview grid.
    const flip = x > window.innerWidth - 260;

    const statRows: [string, string, string][] = [
        ["xG", home.xg.toFixed(2), away.xg.toFixed(2)],
        ["Shots", `${home.shots}`, `${away.shots}`],
        ["Possession", `${home.possession}%`, `${away.possession}%`],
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
                    <img src={`/svg-logos/clubs/${home.teamName}.svg`} alt="" />
                    {home.shortName}
                </span>
                <span className="match-waffle__tooltip-result">
                    {home.score} – {away.score}
                </span>
                <span className="match-waffle__tooltip-team">
                    {away.shortName}
                    <img src={`/svg-logos/clubs/${away.teamName}.svg`} alt="" />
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
        </div>
    );
}
