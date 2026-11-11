import { benchHandlers } from "../shared/benchGesture";
import * as d3 from "d3";
import { useState } from "react";
import type { MatchIncident, MatchShot, MomentumPoint } from "../../../types/MatchDetail";
import { useElementSize } from "../shared/useElementSize";
import { HOVER_ACCENT, SHOT_LABEL, inkOn } from "./matchVisuals";
import { EVENT_LABEL, STEM, type EventKind } from "./matchEvents";

//Match momentum, minute by minute: which side was on top.
//
//Encoding: the SIDE is position - home above the zero line, away below
//(position is the most effective channel, Mackinlay / Lecture 2) - and the
//club colour only reinforces it (see shared/matchColours.ts). The amount of
//pressure is the distance from the zero line. Stoppage time is one bucket
//per half (45+ and 90+), as in the source data.
//
//Event layer (details on demand - "overview first, zoom and filter, then
//details-on-demand", Lecture04 s6): every event that can swing momentum is
//a lollipop from the zero line into its team's side - a stem plus an icon
//per event type (goal, penalty goal, own goal, missed penalty, yellow,
//second yellow, red card, substitution). The stem length ranks the events
//(goals reach the edge, substitutions stay short), so a glance shows when
//something happened and what kind of thing it was. WHO did it is not
//printed on the chart: it is in the tooltip when the icon is hovered.
//Events of the same kind and side that would overlap (e.g. three
//substitutions at half-time) are aggregated into ONE lollipop with a count
//("×3"); the tooltip lists them all. Stems are drawn under every icon.
//VAR reviews and disallowed goals are not in our event data, so they can't
//be shown.

const HEIGHT_PLOT = 210;
const PAD = 14; //room above / below the plot for the outermost icons
const MARGIN = { left: 84, right: 18, axis: 22 };
const HALF_TIME_X = 45.75; //between the 45+ bucket and minute 46
//Same-kind, same-side events closer than this (px) become one lollipop.
const GROUP_PX = 16;

interface Props {
    momentum: MomentumPoint[];
    incidents: MatchIncident[];
    //For missed penalties (penalty shots that weren't scored).
    shots?: MatchShot[];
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

interface ChartEvent {
    kind: EventKind;
    x: number;
    side: "home" | "away";
    playerId: string | null;
    incident?: MatchIncident;
    shot?: MatchShot;
}

interface EventGroup {
    kind: EventKind;
    side: "home" | "away";
    //Pixel position: the mean of the members'.
    px: number;
    events: ChartEvent[];
}

//Chains same-kind, same-side events whose icons would overlap.
function groupEvents(events: ChartEvent[], toPx: (minute: number) => number): EventGroup[] {
    const groups: EventGroup[] = [];
    const sorted = events.slice().sort((a, b) => a.kind.localeCompare(b.kind) || a.side.localeCompare(b.side) || a.x - b.x);
    for (const event of sorted) {
        const last = groups[groups.length - 1];
        const lastEvent = last?.events[last.events.length - 1];
        if (last && last.kind === event.kind && last.side === event.side && toPx(event.x) - toPx(lastEvent.x) < GROUP_PX) {
            last.events.push(event);
        } else {
            groups.push({ kind: event.kind, side: event.side, px: 0, events: [event] });
        }
    }
    for (const group of groups) {
        group.px = d3.mean(group.events, event => toPx(event.x)) ?? 0;
    }
    return groups;
}

//A shot's place on the momentum axis (stoppage time -> 45.5 / 90.5).
function shotX(shot: MatchShot): number {
    if (shot.addedTime && shot.minute <= 45) {
        return 45.5;
    }
    if ((shot.addedTime && shot.minute >= 90) || shot.minute > 90) {
        return 90.5;
    }
    return shot.minute;
}

function eventsOf(incidents: MatchIncident[], shots: MatchShot[]): ChartEvent[] {
    const events: ChartEvent[] = incidents.map(incident => {
        const kind: EventKind =
            incident.type === "goal"
                ? incident.detail === "penalty"
                    ? "penalty"
                    : incident.detail === "ownGoal"
                    ? "ownGoal"
                    : "goal"
                : incident.type === "card"
                ? incident.detail === "yellow"
                    ? "yellow"
                    : incident.detail === "yellowRed"
                    ? "secondYellow"
                    : "red"
                : "sub";
        return { kind, x: incident.x, side: incident.teamSide, playerId: incident.playerId, incident };
    });
    for (const shot of shots) {
        if (shot.situation === "penalty" && shot.result !== "goal") {
            events.push({ kind: "missedPenalty", x: shotX(shot), side: shot.teamSide, playerId: shot.playerId, shot });
        }
    }
    return events;
}

//Icon for one event kind, centred on (0, 0).
export function EventIcon({ kind, colour }: { kind: EventKind; colour: string }) {
    switch (kind) {
        case "goal":
            return <circle r={5.5} fill={colour} stroke="#0b0b0b" strokeWidth={1} />;
        case "penalty":
            return (
                <g>
                    <circle r={6.5} fill={colour} stroke="#0b0b0b" strokeWidth={1} />
                    <text dy="0.35em" textAnchor="middle" fontSize={8} fontWeight={700} fill={inkOn(colour)}>
                        P
                    </text>
                </g>
            );
        case "ownGoal":
            return (
                <g>
                    <circle r={5.5} fill="#fcfcfb" stroke={colour} strokeWidth={2} />
                    <line x1={-3.5} y1={3.5} x2={3.5} y2={-3.5} stroke="#0b0b0b" strokeWidth={1.2} />
                </g>
            );
        case "missedPenalty":
            return (
                <g>
                    <circle r={5.5} fill="#fcfcfb" stroke="#0b0b0b" strokeWidth={1.2} strokeDasharray="2 1.5" />
                    <path d="M-2.5,-2.5L2.5,2.5M2.5,-2.5L-2.5,2.5" stroke="#0b0b0b" strokeWidth={1.2} />
                </g>
            );
        case "yellow":
            return <rect x={-3.5} y={-5} width={7} height={10} rx={1} fill="#ddaa33" stroke="#0b0b0b" strokeWidth={0.7} />;
        case "secondYellow":
            return (
                <g>
                    <rect x={-5.5} y={-6} width={7} height={10} rx={1} fill="#ddaa33" stroke="#0b0b0b" strokeWidth={0.7} />
                    <rect x={-1.5} y={-4} width={7} height={10} rx={1} fill="#d03b3b" stroke="#0b0b0b" strokeWidth={0.7} />
                </g>
            );
        case "red":
            return <rect x={-3.5} y={-5} width={7} height={10} rx={1} fill="#d03b3b" stroke="#0b0b0b" strokeWidth={0.7} />;
        case "sub":
            return <path d="M-4,-1 L-1.5,-5 L1,-1 Z M-1,1 L1.5,5 L4,1 Z" fill="#52514e" />;
    }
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
    shots = [],
    home,
    away,
    highlightedPlayerId = null,
    onHoverPlayer,
    onSelectPlayer,
    onBenchPlayer,
}: Props) {
    const [ref, { width }] = useElementSize<HTMLDivElement>();
    const [hover, setHover] = useState<{ minute: number; clientX: number; clientY: number } | null>(null);

    const events = eventsOf(incidents, shots);
    const [hoveredEvent, setHoveredEvent] = useState<{ group: EventGroup; clientX: number; clientY: number } | null>(null);

    const x = d3
        .scaleLinear()
        .domain([0.5, 91])
        .range([MARGIN.left, Math.max(MARGIN.left + 50, width - MARGIN.right)]);

    const plotTop = PAD + 6;
    const plotBottom = plotTop + HEIGHT_PLOT;
    const height = plotBottom + PAD + MARGIN.axis;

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
                    <text x={x(HALF_TIME_X)} y={plotBottom + PAD + 14} textAnchor="middle" className="momentum-chart__tick">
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
                            y={plotBottom + PAD + 14}
                            textAnchor="middle"
                            className="momentum-chart__tick"
                        >
                            {tick === 1 ? "0'" : `${tick}'`}
                        </text>
                    ))}

                    {/* Minute hover surface, under the event icons. */}
                    <rect
                        x={x(0.5)}
                        y={plotTop}
                        width={x(91) - x(0.5)}
                        height={plotBottom - plotTop}
                        fill="transparent"
                        onMouseMove={onMove}
                        onMouseLeave={() => setHover(null)}
                    />

                    {/* Events as lollipops: stem from the zero line into the
                        team's side, icon at the end; overlapping same-kind
                        events are one lollipop with a count. All stems first,
                        so no stem crosses an icon. */}
                    {(() => {
                        const half = (plotBottom - plotTop) / 2;
                        const groups = groupEvents(events, minute => x(minute)).sort((a, b) => STEM[a.kind] - STEM[b.kind]);
                        const placed = groups.map(group => {
                            const direction = group.side === "home" ? -1 : 1;
                            const playerIds = group.events.flatMap(event => [event.playerId, event.incident?.otherPlayerId ?? null]);
                            return {
                                group,
                                ey: y(0) + direction * STEM[group.kind] * half,
                                direction,
                                faded: highlightedPlayerId !== null && !playerIds.includes(highlightedPlayerId),
                                single: group.events.length === 1 ? group.events[0] : null,
                            };
                        });
                        return (
                            <g>
                                {placed.map(({ group, ey, faded }, i) => (
                                    <line
                                        key={`s${i}`}
                                        x1={group.px}
                                        x2={group.px}
                                        y1={y(0)}
                                        y2={ey}
                                        className="momentum-chart__stem"
                                        opacity={faded ? 0.2 : 1}
                                    />
                                ))}
                                {placed.map(({ group, ey, faded, single }, i) => {
                                    const colour = group.side === "home" ? home.colour : away.colour;
                                    const playerId = single?.playerId ?? null;
                                    return (
                                        <g
                                            key={i}
                                            className={playerId ? "momentum-chart__event is-clickable" : "momentum-chart__event"}
                                            opacity={faded ? 0.2 : 1}
                                            onMouseEnter={mouse => {
                                                setHoveredEvent({ group, clientX: mouse.clientX, clientY: mouse.clientY });
                                                if (playerId) {
                                                    onHoverPlayer?.(playerId);
                                                }
                                            }}
                                            onMouseLeave={() => {
                                                setHoveredEvent(null);
                                                onHoverPlayer?.(null);
                                            }}
                                            {...benchHandlers(
                                                () => playerId && onSelectPlayer?.(playerId),
                                                () => playerId && onBenchPlayer?.(playerId)
                                            )}
                                        >
                                            <g transform={`translate(${group.px},${ey})`}>
                                                <circle r={9} fill="transparent" />
                                                <EventIcon kind={group.kind} colour={colour} />
                                                {group.events.length > 1 && (
                                                    <text x={8} dy="0.35em" className="momentum-chart__count">
                                                        ×{group.events.length}
                                                    </text>
                                                )}
                                            </g>
                                        </g>
                                    );
                                })}
                            </g>
                        );
                    })()}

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

                </svg>
            )}

            {width > 0 && momentum.length === 0 && <p className="momentum-chart__empty">No momentum data for this match.</p>}

            {hoveredEvent && (
                <div
                    className="momentum-chart__tooltip"
                    style={{
                        left: hoveredEvent.clientX > window.innerWidth - 240 ? undefined : hoveredEvent.clientX + 14,
                        right: hoveredEvent.clientX > window.innerWidth - 240 ? window.innerWidth - hoveredEvent.clientX + 14 : undefined,
                        top: hoveredEvent.clientY + 14,
                    }}
                >
                    <div className="momentum-chart__tooltip-meta">
                        {EVENT_LABEL[hoveredEvent.group.kind]}
                        {hoveredEvent.group.events.length > 1 ? ` ×${hoveredEvent.group.events.length}` : ""}
                    </div>
                    {hoveredEvent.group.events.map((event, i) => (
                        <div key={i} className="momentum-chart__tooltip-line">
                            {event.incident
                                ? describeIncident(event.incident, home.shortName, away.shortName)
                                : event.shot
                                ? `${minuteLabel(event.shot)} Missed penalty ${event.side === "home" ? home.shortName : away.shortName}: ${
                                      event.shot.playerName
                                  } (${SHOT_LABEL[event.shot.result].toLowerCase()})`
                                : ""}
                        </div>
                    ))}
                </div>
            )}

            {!hoveredEvent && hover && hoverPoint && (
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
