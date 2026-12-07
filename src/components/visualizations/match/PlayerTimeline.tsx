import * as d3 from "d3";
import type { MatchIncident, MatchPlayer, MatchShot, MomentumPoint } from "../../../types/MatchDetail";
import { useElementSize } from "../shared/useElementSize";
import { minuteText } from "./matchVisuals";
import { EVENT_LABEL, HALF_TIME_X, onPitchSpan, shotX, type EventKind } from "./matchEvents";
import { ChartLegend, LegendItem } from "../shared/ChartLegend";
import { EventIcon } from "./MomentumChart";

//"His match, minute by minute": rows on ONE minute axis - the same axis as
//the match window's momentum chart (0-90 with the 45+ and 90+ stoppage
//buckets), so the two read together.
//- Team momentum: the match momentum from HIS side (above the line = his
//  team on top, marked with his club's crest; below = the opponent's crest),
//  grey context.
//- On the pitch: his time on the pitch as a bar (Gantt chart, Reading03
//  p.31), from kick-off or the minute he came on to full time, the minute he
//  went off or was sent off; the minute he came on / went off sits above the
//  bar's end.
//- His events: goals, assists, cards and missed penalties with the momentum
//  chart's icons (instance chart, Reading03 p.32), with the full key below.
//Hover any mark for the details.

interface Props {
    player: MatchPlayer;
    incidents: MatchIncident[];
    //The shots to show: his own, or (keeper) the shots he faced.
    shots: MatchShot[];
    facing?: boolean;
    momentum: MomentumPoint[];
    //Ink for his marks (already contrast-safe).
    ink: string;
    //His club colour, for the momentum area.
    colour: string;
    //Club names, for the crests on the momentum row.
    teamName: string;
    opponentName: string;
}

const LABEL_W = 112;
const RIGHT = 18;
const ROW = { momentum: 46, pitch: 22, events: 30 };
//Every kind of mark the events row can show, for the legend.
const EVENT_KEY: (EventKind | "assist")[] = ["goal", "penalty", "ownGoal", "assist", "missedPenalty", "yellow", "secondYellow", "red"];

interface Mark {
    x: number;
    kind: EventKind | "assist";
    title: string;
}

export function PlayerTimeline({ player, incidents, shots, facing = false, momentum, ink, colour, teamName, opponentName }: Props) {
    const [ref, { width }] = useElementSize<HTMLDivElement>();
    const x = d3
        .scaleLinear()
        .domain([0.5, 91])
        .range([LABEL_W, Math.max(LABEL_W + 100, width - RIGHT)]);
    const span = onPitchSpan(player, incidents);
    const sign = player.teamSide === "home" ? 1 : -1;
    const extent = Math.max(20, d3.max(momentum, p => Math.abs(p.value)) ?? 20);

    const top = { momentum: 4 };
    const momentumMid = top.momentum + ROW.momentum / 2;
    //Room above the bar for the on / off minute.
    const pitchY = top.momentum + ROW.momentum + 14 + ROW.pitch / 2;
    const eventsY = pitchY + ROW.pitch / 2 + ROW.events / 2;
    const axisY = eventsY + ROW.events / 2 + 14;
    const height = axisY + 6;
    const y = d3.scaleLinear().domain([-extent, extent]).range([momentumMid + ROW.momentum / 2, momentumMid - ROW.momentum / 2]);

    const own = momentum.map(p => ({ minute: p.minute, value: p.value * sign }));
    const area = (keep: (v: number) => number) =>
        d3
            .area<{ minute: number; value: number }>()
            .x(p => x(p.minute))
            .y0(y(0))
            .y1(p => y(keep(p.value)))
            .curve(d3.curveMonotoneX)(own) ?? undefined;

    const myShots = [...shots].sort((a, b) => b.xg - a.xg);
    const marks: Mark[] = [];
    for (const incident of incidents) {
        if (incident.type === "goal" && incident.playerId === player.playerId) {
            const kind: EventKind = incident.detail === "penalty" ? "penalty" : incident.detail === "ownGoal" ? "ownGoal" : "goal";
            marks.push({ x: incident.x, kind, title: `${minuteText(incident)} ${kind === "ownGoal" ? "Own goal" : "Goal"} · ${incident.homeScore}–${incident.awayScore}` });
        } else if (incident.type === "goal" && incident.otherPlayerId === player.playerId) {
            marks.push({ x: incident.x, kind: "assist", title: `${minuteText(incident)} Assist for ${incident.playerName} · ${incident.homeScore}–${incident.awayScore}` });
        } else if (incident.type === "card" && incident.playerId === player.playerId) {
            const kind: EventKind = incident.detail === "yellow" ? "yellow" : incident.detail === "yellowRed" ? "secondYellow" : "red";
            marks.push({ x: incident.x, kind, title: `${minuteText(incident)} ${kind === "yellow" ? "Yellow card" : kind === "red" ? "Red card" : "Second yellow"}` });
        }
    }
    for (const shot of facing ? [] : myShots) {
        if (shot.situation === "penalty" && shot.result !== "goal") {
            marks.push({ x: shotX(shot), kind: "missedPenalty", title: `${minuteText(shot)} Missed penalty${shot.result === "on_target" ? " (saved)" : ""}` });
        }
    }
    //Marks in the same minute sit side by side.
    const placed = marks
        .sort((a, b) => a.x - b.x)
        .map((mark, i, all) => ({ ...mark, dx: all.slice(0, i).filter(other => Math.abs(x(other.x) - x(mark.x)) < 12).length * 13 }));

    const assistIcon = (
        <>
            <circle r={6} fill="#fcfcfb" stroke="#0b0b0b" strokeWidth={1.5} />
            <text textAnchor="middle" dy="0.35em" fontSize={8} fontWeight={700} fill="#0b0b0b">
                A
            </text>
        </>
    );

    const ticks = [1, 15, 30, HALF_TIME_X, 60, 75, 90];
    const rowLabel = (text: string, cy: number) => (
        <text className="player-timeline__label" x={0} y={cy} dy="0.35em">
            {text}
        </text>
    );

    return (
        <div ref={ref} className="player-timeline">
            {width > 0 && (
                <svg width={width} height={height} role="img" aria-label={`${player.name}'s match, minute by minute`}>
                    {/* Half-time divider through every row */}
                    <line x1={x(HALF_TIME_X)} x2={x(HALF_TIME_X)} y1={top.momentum} y2={eventsY + ROW.events / 2} className="player-timeline__ht" />

                    {rowLabel("Team momentum", momentumMid)}
                    <path d={area(v => Math.max(0, v))} fill={colour} fillOpacity={0.45} />
                    <path d={area(v => Math.min(0, v))} fill="#8a8984" fillOpacity={0.45} />
                    <line x1={x.range()[0]} x2={x.range()[1]} y1={y(0)} y2={y(0)} stroke="#52514e" strokeWidth={0.8} />
                    {/* Whose side is whose: his club's crest above the line, the opponent's below. */}
                    <image href={`${import.meta.env.BASE_URL}svg-logos/clubs/${teamName}.svg`} x={x.range()[1] - 14} y={momentumMid - ROW.momentum / 2} width={14} height={14}>
                        <title>{`${teamName} on top`}</title>
                    </image>
                    <image href={`${import.meta.env.BASE_URL}svg-logos/clubs/${opponentName}.svg`} x={x.range()[1] - 14} y={momentumMid + ROW.momentum / 2 - 14} width={14} height={14}>
                        <title>{`${opponentName} on top`}</title>
                    </image>

                    {rowLabel("On the pitch", pitchY)}
                    <line x1={x.range()[0]} x2={x.range()[1]} y1={pitchY} y2={pitchY} className="player-timeline__track" />
                    {span.from !== null && (
                        <rect x={x(span.from)} width={Math.max(2, x(span.to) - x(span.from))} y={pitchY - 4} height={8} fill={ink} rx={2}>
                            <title>
                                {`${span.cameOn ? `Came on ${minuteText(span.cameOn)}` : "Started"} · ${
                                    span.wentOff ? `${span.wentOff.type === "card" ? "sent off" : "went off"} ${minuteText(span.wentOff)}` : "played to the end"
                                }`}
                            </title>
                        </rect>
                    )}
                    {/* The minute he came on / went off, above the bar's end. */}
                    {span.cameOn && (
                        <text className="player-timeline__tick" x={x(span.from!)} y={pitchY - 8} textAnchor={x(span.from!) < x.range()[0] + 16 ? "start" : "middle"}>
                            {minuteText(span.cameOn)}
                        </text>
                    )}
                    {span.wentOff && (
                        <text className="player-timeline__tick" x={x(span.to)} y={pitchY - 8} textAnchor={x(span.to) > x.range()[1] - 16 ? "end" : "middle"}>
                            {minuteText(span.wentOff)}
                        </text>
                    )}

                    {rowLabel("His events", eventsY)}
                    <line x1={x.range()[0]} x2={x.range()[1]} y1={eventsY} y2={eventsY} className="player-timeline__track" />
                    {placed.length === 0 && (
                        <text className="player-timeline__tick" x={x.range()[0] + 4} y={eventsY - 6}>
                            no goals, assists or cards
                        </text>
                    )}
                    {placed.map((mark, i) => (
                        <g key={i} transform={`translate(${x(mark.x) + mark.dx},${eventsY})`}>
                            <title>{mark.title}</title>
                            {mark.kind === "assist" ? (
                                assistIcon
                            ) : (
                                <EventIcon kind={mark.kind} colour={ink} />
                            )}
                        </g>
                    ))}

                    <g className="player-timeline__axis">
                        {ticks.map(t => (
                            <text key={t} x={x(t)} y={axisY} textAnchor="middle">
                                {t === HALF_TIME_X ? "HT" : t === 1 ? "0′" : `${t}′`}
                            </text>
                        ))}
                    </g>
                </svg>
            )}
            <ChartLegend>
                {EVENT_KEY.map(kind => (
                    <LegendItem
                        key={kind}
                        swatch={
                            <svg width={16} height={16} aria-hidden="true">
                                <g transform="translate(8,8)">{kind === "assist" ? assistIcon : <EventIcon kind={kind} colour={ink} />}</g>
                            </svg>
                        }
                    >
                        {kind === "assist" ? "Assist" : EVENT_LABEL[kind]}
                    </LegendItem>
                ))}
            </ChartLegend>
        </div>
    );
}
