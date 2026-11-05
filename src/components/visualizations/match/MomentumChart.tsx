import { benchHandlers } from "../shared/benchGesture";
import * as d3 from "d3";
import { useState } from "react";
import type { MatchIncident, MomentumPoint } from "../../../types/MatchDetail";
import { useElementSize } from "../shared/useElementSize";
import { HOVER_ACCENT } from "./matchVisuals";

//Match momentum, minute by minute: which side was on top.
//
//Encoding: the SIDE is position - home above the zero line, away below
//(position is the most effective channel, Mackinlay / Lecture 2) - and the
//club colour only reinforces it (see shared/matchColours.ts). The amount of
//pressure is the distance from the zero line. Stoppage time is one bucket
//per half (45+ and 90+), as in the source data.
//
//Annotation layer: goals are marked where they happened, on the scoring
//side, with scorer, minute and the running score, so the chart tells the
//story of the match without a separate legend (direct labelling). Red
//cards get a card marker. Everything else (yellow cards, substitutions) is
//details-on-demand in the hover tooltip, to keep the overview uncluttered.

const HEIGHT_PLOT = 190;
const ROW = 15; //height of one row of goal labels
const MARGIN = { left: 84, right: 18, axis: 22 };
const CHAR_WIDTH = 6.1; //approx. width of one label character at 11px
const HALF_TIME_X = 45.75; //between the 45+ bucket and minute 46

interface Props {
    momentum: MomentumPoint[];
    incidents: MatchIncident[];
    home: { shortName: string; teamName: string; colour: string };
    away: { shortName: string; teamName: string; colour: string };
    //Player highlighted in the match window: their involvements (goals,
    //assists, cards, substitutions) get hover-accent markers, other goals fade.
    highlightedPlayerId?: string | null;
    onHoverPlayer?: (playerId: string | null) => void;
    onSelectPlayer?: (playerId: string) => void;
    //Cmd/Ctrl-click a goal: put the scorer's performance on the bench.
    onBenchPlayer?: (playerId: string) => void;
}

function involvementLabel(incident: MatchIncident, playerId: string): string {
    const at = minuteLabel(incident);
    if (incident.type === "goal") {
        return incident.playerId === playerId ? `Goal ${at}` : `Assist ${at}`;
    }
    if (incident.type === "card") {
        return `${incident.detail === "yellow" ? "Yellow" : incident.detail === "yellowRed" ? "2nd yellow" : "Red"} ${at}`;
    }
    return incident.playerId === playerId ? `On ${at}` : `Off ${at}`;
}

function minuteLabel(incident: Pick<MatchIncident, "minute" | "addedTime">): string {
    return incident.addedTime ? `${incident.minute}+${incident.addedTime}'` : `${incident.minute}'`;
}

function bucketLabel(minute: number): string {
    return minute === 45.5 ? "45+'" : minute === 90.5 ? "90+'" : `${minute}'`;
}

function goalLabel(goal: MatchIncident): string {
    const suffix = goal.detail === "penalty" ? " (pen)" : goal.detail === "ownGoal" ? " (og)" : "";
    const score = goal.homeScore !== null && goal.awayScore !== null ? ` · ${goal.homeScore}–${goal.awayScore}` : "";
    return `${goal.playerName}${suffix} ${minuteLabel(goal)}${score}`;
}

interface PlacedLabel {
    goal: MatchIncident;
    text: string;
    row: number;
    //Labels near the right edge end at the marker instead of starting there.
    anchorEnd: boolean;
}

//Greedy placement: each label goes in the first row where it doesn't
//overlap the previous label in that row.
function placeLabels(goals: MatchIncident[], x: (value: number) => number, right: number): PlacedLabel[] {
    const rowEnds: number[] = [];
    return goals.map(goal => {
        const text = goalLabel(goal);
        const width = text.length * CHAR_WIDTH;
        const anchorEnd = x(goal.x) - 4 + width > right;
        const start = anchorEnd ? x(goal.x) + 4 - width : x(goal.x) - 4;
        let row = rowEnds.findIndex(end => start > end + 6);
        if (row === -1) {
            row = rowEnds.length;
            rowEnds.push(-Infinity);
        }
        rowEnds[row] = start + width;
        return { goal, text, row, anchorEnd };
    });
}

//Splits a signed series into its positive and negative parts, adding the
//exact zero crossings so neither area bleeds across the zero line.
function withZeroCrossings(points: MomentumPoint[]): MomentumPoint[] {
    const out: MomentumPoint[] = [];
    points.forEach((point, i) => {
        const previous = points[i - 1];
        if (previous && Math.sign(previous.value) * Math.sign(point.value) < 0) {
            const t = previous.value / (previous.value - point.value);
            out.push({ minute: previous.minute + t * (point.minute - previous.minute), value: 0 });
        }
        out.push(point);
    });
    return out;
}

export function MomentumChart({
    momentum,
    incidents,
    home,
    away,
    highlightedPlayerId = null,
    onHoverPlayer,
    onSelectPlayer,
    onBenchPlayer,
}: Props) {
    const [ref, { width }] = useElementSize<HTMLDivElement>();
    const [hover, setHover] = useState<{ minute: number; clientX: number; clientY: number } | null>(null);

    const goals = incidents.filter(incident => incident.type === "goal");
    const redCards = incidents.filter(
        incident => incident.type === "card" && (incident.detail === "red" || incident.detail === "yellowRed")
    );

    const x = d3
        .scaleLinear()
        .domain([0.5, 91])
        .range([MARGIN.left, Math.max(MARGIN.left + 50, width - MARGIN.right)]);

    const right = x.range()[1];
    const homeLabels = placeLabels(goals.filter(goal => goal.teamSide === "home"), x, right);
    const awayLabels = placeLabels(goals.filter(goal => goal.teamSide === "away"), x, right);
    const homeRows = Math.max(1, ...homeLabels.map(label => label.row + 1));
    const awayRows = Math.max(1, ...awayLabels.map(label => label.row + 1));

    const plotTop = 10 + homeRows * ROW;
    const plotBottom = plotTop + HEIGHT_PLOT;
    const height = plotBottom + 8 + awayRows * ROW + MARGIN.axis;

    const extent = Math.max(20, d3.max(momentum, point => Math.abs(point.value)) ?? 20);
    const y = d3.scaleLinear().domain([-extent, extent]).range([plotBottom, plotTop]);

    const series = withZeroCrossings(momentum);
    const area = (keep: (value: number) => number) =>
        d3
            .area<MomentumPoint>()
            .x(point => x(point.minute))
            .y0(y(0))
            .y1(point => y(keep(point.value)))(series) ?? "";

    //45' is left out: the "HT" label sits there.
    const ticks = [1, 15, 30, 60, 75, 90];

    function onMove(event: React.MouseEvent<SVGRectElement>) {
        const svg = event.currentTarget.ownerSVGElement;
        if (!svg || momentum.length === 0) {
            return;
        }
        const localX = event.clientX - svg.getBoundingClientRect().left;
        const minute = x.invert(localX);
        const nearest = momentum.reduce((best, point) =>
            Math.abs(point.minute - minute) < Math.abs(best.minute - minute) ? point : best
        );
        setHover({ minute: nearest.minute, clientX: event.clientX, clientY: event.clientY });
    }

    const involves = (incident: MatchIncident) =>
        highlightedPlayerId !== null &&
        (incident.playerId === highlightedPlayerId || incident.otherPlayerId === highlightedPlayerId);
    const involvements = highlightedPlayerId ? incidents.filter(involves) : [];

    const hoverPoint = hover ? momentum.find(point => point.minute === hover.minute) : undefined;
    const hoverIncidents = hover ? incidents.filter(incident => incident.x === hover.minute) : [];

    return (
        <div ref={ref} className="momentum-chart">
            {width > 0 && momentum.length > 0 && (
                <svg width={width} height={height} className="momentum-chart__svg">
                    {/* Side labels (direct labelling instead of a legend) */}
                    {[
                        { side: home, y: (plotTop + y(0)) / 2 },
                        { side: away, y: (y(0) + plotBottom) / 2 },
                    ].map(({ side, y: labelY }) => (
                        <g key={side.shortName} transform={`translate(${MARGIN.left - 10}, ${labelY})`}>
                            <image href={`/svg-logos/clubs/${side.teamName}.svg`} x={-64} y={-9} width={18} height={18} />
                            <text x={-2} dy="0.32em" textAnchor="end" className="momentum-chart__side">
                                {side.shortName}
                            </text>
                        </g>
                    ))}

                    {/* Half-time */}
                    <line
                        x1={x(HALF_TIME_X)}
                        x2={x(HALF_TIME_X)}
                        y1={plotTop}
                        y2={plotBottom}
                        className="momentum-chart__halftime"
                    />
                    <text x={x(HALF_TIME_X)} y={plotBottom + 8 + awayRows * ROW + 14} textAnchor="middle" className="momentum-chart__tick">
                        HT
                    </text>

                    <path d={area(value => Math.max(0, value))} fill={home.colour} className="momentum-chart__area" />
                    <path d={area(value => Math.min(0, value))} fill={away.colour} className="momentum-chart__area" />
                    <line x1={x(0.5)} x2={x(91)} y1={y(0)} y2={y(0)} className="momentum-chart__zero" />

                    {/* Minute axis */}
                    {ticks.map(tick => (
                        <text
                            key={tick}
                            x={x(tick)}
                            y={plotBottom + 8 + awayRows * ROW + 14}
                            textAnchor="middle"
                            className="momentum-chart__tick"
                        >
                            {tick === 1 ? "0'" : `${tick}'`}
                        </text>
                    ))}

                    {/* Goals: guide from the zero line to the scoring side's
                        edge, a ball marker, and a direct label beyond it. */}
                    {[...homeLabels.map(l => ({ ...l, side: "home" as const })), ...awayLabels.map(l => ({ ...l, side: "away" as const }))].map(
                        ({ goal, text, row, anchorEnd, side }) => {
                            const gx = x(goal.x);
                            const edge = side === "home" ? plotTop : plotBottom;
                            const labelY = side === "home" ? plotTop - 6 - row * ROW : plotBottom + 14 + row * ROW;
                            const colour = side === "home" ? home.colour : away.colour;
                            const faded = highlightedPlayerId !== null && !involves(goal);
                            return (
                                <g
                                    key={`${goal.x}-${goal.playerName}-${goal.homeScore}-${goal.awayScore}`}
                                    className={goal.playerId ? "momentum-chart__goal is-clickable" : "momentum-chart__goal"}
                                    opacity={faded ? 0.2 : 1}
                                    onMouseEnter={() => goal.playerId && onHoverPlayer?.(goal.playerId)}
                                    onMouseLeave={() => onHoverPlayer?.(null)}
                                    {...benchHandlers(
                                        () => goal.playerId && onSelectPlayer?.(goal.playerId),
                                        () => goal.playerId && onBenchPlayer?.(goal.playerId)
                                    )}
                                >
                                    <line x1={gx} x2={gx} y1={y(0)} y2={edge} className="momentum-chart__goal-line" />
                                    <circle cx={gx} cy={edge} r={5} fill={colour} className="momentum-chart__goal-dot" />
                                    <text
                                        x={anchorEnd ? gx + 4 : gx - 4}
                                        y={labelY}
                                        textAnchor={anchorEnd ? "end" : "start"}
                                        className="momentum-chart__goal-label"
                                    >
                                        {text}
                                    </text>
                                </g>
                            );
                        }
                    )}

                    {/* Red cards, on the side of the player's team */}
                    {redCards.map(card => {
                        const cx = x(card.x);
                        const edge = card.teamSide === "home" ? plotTop + 3 : plotBottom - 13;
                        return (
                            <rect
                                key={`red-${card.x}-${card.playerName}`}
                                x={cx - 3.5}
                                y={edge}
                                width={7}
                                height={10}
                                rx={1}
                                className="momentum-chart__red-card"
                            />
                        );
                    })}

                    {/* Highlighted player's involvements */}
                    {highlightedPlayerId &&
                        involvements.map((incident, i) => {
                            const ix = x(incident.x);
                            const anchorEnd = ix > x(80);
                            return (
                                <g key={`inv-${i}`} pointerEvents="none">
                                    <line
                                        x1={ix}
                                        x2={ix}
                                        y1={plotTop}
                                        y2={plotBottom}
                                        stroke={HOVER_ACCENT}
                                        strokeWidth={2}
                                        strokeDasharray="4 2"
                                    />
                                    <text
                                        x={anchorEnd ? ix - 4 : ix + 4}
                                        y={plotTop + 12 + (i % 3) * 13}
                                        textAnchor={anchorEnd ? "end" : "start"}
                                        className="momentum-chart__involvement"
                                    >
                                        {involvementLabel(incident, highlightedPlayerId)}
                                    </text>
                                </g>
                            );
                        })}

                    {hover && (
                        <line x1={x(hover.minute)} x2={x(hover.minute)} y1={plotTop} y2={plotBottom} className="momentum-chart__guide" />
                    )}

                    <rect
                        x={x(0.5)}
                        y={plotTop}
                        width={x(91) - x(0.5)}
                        height={plotBottom - plotTop}
                        fill="transparent"
                        onMouseMove={onMove}
                        onMouseLeave={() => setHover(null)}
                    />
                </svg>
            )}

            {width > 0 && momentum.length === 0 && <p className="momentum-chart__empty">No momentum data for this match.</p>}

            {hover && hoverPoint && (
                <div
                    className="momentum-chart__tooltip"
                    style={{
                        left: hover.clientX > window.innerWidth - 240 ? undefined : hover.clientX + 14,
                        right: hover.clientX > window.innerWidth - 240 ? window.innerWidth - hover.clientX + 14 : undefined,
                        top: hover.clientY + 14,
                    }}
                >
                    <div className="momentum-chart__tooltip-meta">{bucketLabel(hover.minute)}</div>
                    <div className="momentum-chart__tooltip-title">
                        {hoverPoint.value > 0 ? `${home.shortName} on top` : hoverPoint.value < 0 ? `${away.shortName} on top` : "Even"}
                    </div>
                    {hoverIncidents.map((incident, i) => (
                        <div key={i} className="momentum-chart__tooltip-line">
                            {describeIncident(incident, home.shortName, away.shortName)}
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}

function describeIncident(incident: MatchIncident, homeCode: string, awayCode: string): string {
    const team = incident.teamSide === "home" ? homeCode : awayCode;
    const at = minuteLabel(incident);
    if (incident.type === "goal") {
        const kind = incident.detail === "penalty" ? " (pen)" : incident.detail === "ownGoal" ? " (own goal)" : "";
        const assist = incident.otherPlayerName ? `, assist ${incident.otherPlayerName}` : "";
        return `${at} Goal ${team}: ${incident.playerName}${kind}${assist}`;
    }
    if (incident.type === "card") {
        const card = incident.detail === "yellow" ? "Yellow card" : incident.detail === "yellowRed" ? "Second yellow" : "Red card";
        return `${at} ${card} ${team}: ${incident.playerName}`;
    }
    return `${at} Sub ${team}: ${incident.playerName} on${incident.otherPlayerName ? `, ${incident.otherPlayerName} off` : ""}`;
}
