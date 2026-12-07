import * as d3 from "d3";
import type { Match, MatchSide } from "../../../types/Match";
import type { TeamCode } from "../../../types/Team";
import type { MatchIncident } from "../../../types/MatchDetail";
import { useElementSize } from "../shared/useElementSize";
import { ChartLegend, LegendGroup, LegendItem } from "../shared/ChartLegend";
import { BREWER } from "../shared/categoricalPalette";
import { dimClass, type CompareItem } from "./compareItems";
import { ItemMark } from "./ItemMark";
import { minuteText, type MatchClock } from "./matchClock";

//"How the score developed" for compared matches: one row per match, each a
//mirrored step chart of the goal difference over the match (small
//multiples on one shared minute axis and one shared goal scale, Lecture05
//s30). The team on top of a row leads above the middle line, the other
//team below it; each half carries that team's crest. Colour is the side on
//top, the same in every row: BrBG teal on top, BrBG brown below. By default
//the home side is on top (legend: Home / Away); a club that played in ALL
//compared matches can be put on top instead, so its leads always point up,
//it keeps the teal whether it played home or away (legend: the club /
//Opponent), and the rows compare directly. Goals are dots on the step,
//coloured by the scoring side; hover one for the scorer and the score.

export interface ScoreRow {
    item: CompareItem;
    match: Match;
    goals: MatchIncident[];
    //False when the event data's goals don't add up to the final score.
    complete: boolean;
}

interface Props {
    rows: ScoreRow[];
    clock: MatchClock;
    //The club on top of every row (null = the home side), and the clubs that
    //can be put there (they played in every compared match).
    topTeam: TeamCode | null;
    eligible: MatchSide[];
    onTopTeamChange: (team: TeamCode | null) => void;
    hovered: string | null;
    onHover: (letter: string | null) => void;
    onOpen: (matchIndex: number) => void;
}

const LABEL_W = 132;
const CREST = 16;
const RIGHT = 22;
const GAP = 16;
const HOME = BREWER.homeTeal;
const AWAY = BREWER.awayBrown;

const crest = (teamName: string) => `${import.meta.env.BASE_URL}svg-logos/clubs/${teamName}.svg`;

export function ScoreRows({ rows, clock, topTeam, eligible, onTopTeamChange, hovered, onHover, onOpen }: Props) {
    const [ref, { width }] = useElementSize<HTMLDivElement>();

    const plotLeft = LABEL_W + CREST + 8;
    const plotRight = Math.max(plotLeft + 200, width - RIGHT);
    const x = d3.scaleLinear().domain([0, clock.end]).range([plotLeft, plotRight]);

    const maxLead = Math.max(1, d3.max(rows, row => d3.max(row.goals, g => Math.abs((g.homeScore ?? 0) - (g.awayScore ?? 0))) ?? 0) ?? 1);
    const unit = Math.max(7, Math.min(14, 40 / maxLead));
    const half = Math.max(maxLead * unit, CREST + 2);
    const rowH = half * 2 + GAP;
    const height = rows.length * rowH + 22;
    //Colour follows the side on top: teal for the home side, or for the
    //chosen club in every row (home or away), brown for the other side.
    const topName = eligible.find(club => club.teamCode === topTeam)?.shortName ?? null;

    return (
        <div ref={ref} className="cmp-chart">
            {eligible.length > 0 && (
                <div className="cmp-toggle" role="group" aria-label="Team on top of each row">
                    <span className="comparison__muted">On top:</span>
                    <button type="button" aria-pressed={topTeam === null} className={topTeam === null ? "is-active" : undefined} onClick={() => onTopTeamChange(null)}>
                        Home side
                    </button>
                    {eligible.map(club => (
                        <button
                            key={club.teamCode}
                            type="button"
                            aria-pressed={topTeam === club.teamCode}
                            className={topTeam === club.teamCode ? "is-active" : undefined}
                            onClick={() => onTopTeamChange(club.teamCode)}
                        >
                            <img src={crest(club.teamName)} alt="" />
                            {club.shortName}
                        </button>
                    ))}
                </div>
            )}
            {width > 0 && (
                <svg width={width} height={height} role="img" aria-label="How the score developed in each compared match">
                    {rows.map((row, r) => {
                        const { match, item } = row;
                        const homeOnTop = topTeam === null || match.home.teamCode === topTeam;
                        const top = homeOnTop ? match.home : match.away;
                        const bottom = homeOnTop ? match.away : match.home;
                        const sign = homeOnTop ? 1 : -1;
                        const mid = r * rowH + half;
                        const yOf = (lead: number) => mid - lead * unit;

                        //Steps: [from, to, lead of the team on top].
                        const steps: [number, number, number][] = [];
                        let from = 0;
                        let lead = 0;
                        if (row.complete) {
                            for (const goal of row.goals) {
                                const at = clock.at(goal);
                                steps.push([from, at, lead]);
                                lead = sign * ((goal.homeScore ?? 0) - (goal.awayScore ?? 0));
                                from = at;
                            }
                        }
                        steps.push([from, clock.end, lead]);
                        const path = steps.map(([a, b, l], i) => `${i === 0 ? "M" : "L"}${x(a)},${yOf(l)}L${x(b)},${yOf(l)}`).join("");

                        return (
                            <g
                                key={item.letter}
                                className={dimClass(hovered, item.letter)}
                                onMouseEnter={() => onHover(item.letter)}
                                onMouseLeave={() => onHover(null)}
                            >
                                {/* Row label: the item's mark and the match; click to open it. */}
                                <g className="cmp-row-open" onClick={() => onOpen(match.index)}>
                                    <title>Open this match</title>
                                    <ItemMark item={item} x={6} y={mid} size={70} />
                                    <text className="cmp-row-title" x={16} y={mid} dy="0.35em">
                                        {`${match.home.shortName} ${match.home.score}–${match.away.score} ${match.away.shortName}`}
                                    </text>
                                </g>

                                {/* Whose half is whose. */}
                                <image href={crest(top.teamName)} x={plotLeft - CREST - 6} y={mid - half} width={CREST} height={CREST}>
                                    <title>{`${top.teamName} ahead above the line`}</title>
                                </image>
                                <image href={crest(bottom.teamName)} x={plotLeft - CREST - 6} y={mid + half - CREST} width={CREST} height={CREST}>
                                    <title>{`${bottom.teamName} ahead below the line`}</title>
                                </image>

                                <rect x={plotLeft} y={mid - half} width={plotRight - plotLeft} height={half * 2} fill="#f0efea" />
                                {clock.stoppage.map(([a, b]) => (
                                    <rect key={a} x={x(a)} y={mid - half} width={x(b) - x(a)} height={half * 2} fill="#e4e2da" />
                                ))}
                                {d3.range(1, maxLead + 1).flatMap(k => [k, -k]).map(k => (
                                    <line key={k} x1={plotLeft} x2={plotRight} y1={yOf(k)} y2={yOf(k)} stroke="#fcfcfb" strokeWidth={1} />
                                ))}

                                {/* The lead, in the colour of the side that has it. */}
                                {steps.map(([a, b, l], i) =>
                                    l === 0 ? null : (
                                        <rect
                                            key={i}
                                            x={x(a)}
                                            y={l > 0 ? yOf(l) : mid}
                                            width={Math.max(0, x(b) - x(a))}
                                            height={Math.abs(l) * unit}
                                            fill={l > 0 ? HOME : AWAY}
                                            shapeRendering="crispEdges"
                                        />
                                    )
                                )}
                                <line x1={plotLeft} x2={plotRight} y1={mid} y2={mid} stroke="#737373" strokeWidth={1} />
                                {row.complete && <path d={path} fill="none" stroke="#0b0b0b" strokeWidth={1.2} />}

                                {row.goals.map((goal, i) => {
                                    const after = row.complete ? sign * ((goal.homeScore ?? 0) - (goal.awayScore ?? 0)) : 0;
                                    return (
                                        <circle
                                            key={i}
                                            cx={x(clock.at(goal))}
                                            cy={yOf(after)}
                                            r={3.6}
                                            fill={(goal.teamSide === "home") === homeOnTop ? HOME : AWAY}
                                            stroke="#fcfcfb"
                                            strokeWidth={1.2}
                                        >
                                            <title>
                                                {`${minuteText(goal)} ${goal.playerName}${goal.detail === "ownGoal" ? " (og)" : goal.detail === "penalty" ? " (pen)" : ""}${
                                                    row.complete ? ` · ${goal.homeScore}–${goal.awayScore}` : ""
                                                }`}
                                            </title>
                                        </circle>
                                    );
                                })}
                                {!row.complete && (
                                    <text className="cmp-tick" x={plotLeft + 4} y={mid - 4}>
                                        running score incomplete in the data
                                    </text>
                                )}
                                {/* The goal scale (one white line per goal), labelled on every row. */}
                                <text className="cmp-tick" x={plotRight + 4} y={yOf(maxLead)} dy="0.35em">
                                    {`+${maxLead}`}
                                </text>
                                <text className="cmp-tick" x={plotRight + 4} y={mid} dy="0.35em">
                                    0
                                </text>
                                <text className="cmp-tick" x={plotRight + 4} y={yOf(-maxLead)} dy="0.35em">
                                    {`+${maxLead}`}
                                </text>
                            </g>
                        );
                    })}
                    <g className="cmp-axis">
                        {clock.ticks.map(tick => (
                            <text key={tick.label} x={x(tick.at)} y={rows.length * rowH + 12} textAnchor={tick.anchor ?? "middle"}>
                                {tick.label}
                            </text>
                        ))}
                    </g>
                </svg>
            )}
            <ChartLegend>
                <LegendGroup>
                    <LegendItem swatch={<i className="cmp-swatch" style={{ background: HOME }} />}>{topName ?? "Home"}</LegendItem>
                    <LegendItem swatch={<i className="cmp-swatch" style={{ background: AWAY }} />}>{topName ? "Opponent" : "Away"}</LegendItem>
                </LegendGroup>
                <LegendGroup>
                    <LegendItem
                        swatch={
                            <svg width={10} height={10} aria-hidden="true">
                                <circle cx={5} cy={5} r={3.6} fill="#52514e" />
                            </svg>
                        }
                    >
                        Goal
                    </LegendItem>
                </LegendGroup>
            </ChartLegend>
        </div>
    );
}
