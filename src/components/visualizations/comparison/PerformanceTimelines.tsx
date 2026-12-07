import * as d3 from "d3";
import type { MatchIncident, MatchPlayer, MatchShot } from "../../../types/MatchDetail";
import { useElementSize } from "../shared/useElementSize";
import { ChartLegend, LegendItem } from "../shared/ChartLegend";
import { XgSizeKey } from "../shared/XgSizeKey";
import { dimClass, type CompareItem } from "./compareItems";
import { ItemMark } from "./ItemMark";
import { minuteText, SHOT_LABEL } from "../match/matchVisuals";
import { HALF_TIME_X, onPitchSpan, shotX, type EventKind } from "../match/matchEvents";
import { EventIcon } from "../match/MomentumChart";
import { ShotCircle, ShotLegendGlyph } from "../match/shotMarks";
import { SHOT_LEGEND } from "../match/shotEncoding";

//Over the match: one row per compared performance on ONE minute axis
//(0-90 with the 45+ / 90+ stoppage buckets, as in the match window), so the
//performances are compared minute by minute (Gantt chart, Lecture09 s14):
//- the bar is his time on the pitch, in his item colour; the minute he came
//  on / went off sits above its end;
//- his shots sit on the bar at their minute, drawn exactly as in the match
//  window (area = xG, outcome = colour + fill);
//- assists and cards sit above the bar.

export interface TimelineRow {
    item: CompareItem;
    title: string;
    player: MatchPlayer;
    incidents: MatchIncident[];
    shots: MatchShot[];
}

interface Props {
    rows: TimelineRow[];
    hovered: string | null;
    onHover: (letter: string | null) => void;
}

const LEFT = 200;
const RIGHT = 14;
const ROW_H = 60;
const AXIS_H = 18;

type MarkKind = Exclude<EventKind, "goal" | "penalty" | "missedPenalty" | "sub"> | "assist";

const MARK_LABEL: Record<MarkKind, string> = {
    assist: "Assist",
    ownGoal: "Own goal",
    yellow: "Yellow card",
    secondYellow: "Second yellow",
    red: "Red card",
};

function marksOf(row: TimelineRow) {
    const id = row.player.playerId;
    const marks: { x: number; kind: MarkKind; title: string }[] = [];
    for (const incident of row.incidents) {
        if (incident.type === "goal" && incident.playerId === id && incident.detail === "ownGoal") {
            marks.push({ x: incident.x, kind: "ownGoal", title: `${minuteText(incident)} Own goal` });
        } else if (incident.type === "goal" && incident.otherPlayerId === id) {
            marks.push({ x: incident.x, kind: "assist", title: `${minuteText(incident)} Assist for ${incident.playerName}` });
        } else if (incident.type === "card" && incident.playerId === id) {
            const kind: MarkKind = incident.detail === "yellow" ? "yellow" : incident.detail === "yellowRed" ? "secondYellow" : "red";
            marks.push({ x: incident.x, kind, title: `${minuteText(incident)} ${MARK_LABEL[kind]}` });
        }
    }
    return marks;
}

function AssistIcon() {
    return (
        <>
            <circle r={6} fill="#fcfcfb" stroke="#0b0b0b" strokeWidth={1.5} />
            <text textAnchor="middle" dy="0.35em" fontSize={8} fontWeight={700} fill="#0b0b0b">
                A
            </text>
        </>
    );
}

const markIcon = (kind: MarkKind) => (kind === "assist" ? <AssistIcon /> : <EventIcon kind={kind} colour="#0b0b0b" />);

export function PerformanceTimelines({ rows, hovered, onHover }: Props) {
    const [ref, { width }] = useElementSize<HTMLDivElement>();
    const x = d3
        .scaleLinear()
        .domain([0.5, 91])
        .range([LEFT, Math.max(LEFT + 120, width - RIGHT)]);
    const height = rows.length * ROW_H + AXIS_H;
    const allMarks = rows.map(marksOf);
    const kinds = (Object.keys(MARK_LABEL) as MarkKind[]).filter(kind => allMarks.some(marks => marks.some(m => m.kind === kind)));
    const results = SHOT_LEGEND.filter(entry => rows.some(row => row.shots.some(shot => shot.result === entry.result)));

    return (
        <div ref={ref} className="cmp-chart">
            <ChartLegend>
                {results.map(entry => (
                    <LegendItem key={entry.result} swatch={<ShotLegendGlyph result={entry.result} />}>
                        {entry.label}
                    </LegendItem>
                ))}
                {kinds.map(kind => (
                    <LegendItem
                        key={kind}
                        swatch={
                            <svg width={16} height={16} aria-hidden="true">
                                <g transform="translate(8,8)">{markIcon(kind)}</g>
                            </svg>
                        }
                    >
                        {MARK_LABEL[kind]}
                    </LegendItem>
                ))}
                {results.length > 0 && <XgSizeKey />}
            </ChartLegend>
            {width > 0 && (
                <svg width={width} height={height} role="img" aria-label="Each compared performance over the match, minute by minute">
                    <line className="cmp-grid" x1={x(HALF_TIME_X)} x2={x(HALF_TIME_X)} y1={0} y2={rows.length * ROW_H} />
                    {rows.map((row, i) => {
                        const mid = i * ROW_H + ROW_H / 2 + 6;
                        const span = onPitchSpan(row.player, row.incidents);
                        const marks = allMarks[i];
                        return (
                            <g
                                key={row.item.letter}
                                className={dimClass(hovered, row.item.letter)}
                                onMouseEnter={() => onHover(row.item.letter)}
                                onMouseLeave={() => onHover(null)}
                            >
                                <ItemMark item={row.item} x={6} y={mid} size={70} />
                                <text className="cmp-row-title" x={16} y={mid} dy="0.35em">
                                    {row.title}
                                </text>
                                <line className="cmp-lane" x1={x.range()[0]} x2={x.range()[1]} y1={mid} y2={mid} />
                                {span.from !== null && (
                                    <rect
                                        x={x(span.from)}
                                        width={Math.max(2, x(span.to) - x(span.from))}
                                        y={mid - 4}
                                        height={8}
                                        rx={2}
                                        fill={row.item.colour}
                                        fillOpacity={0.45}
                                    >
                                        <title>
                                            {`${span.cameOn ? `Came on ${minuteText(span.cameOn)}` : "Started"} · ${
                                                span.wentOff ? `${span.wentOff.type === "card" ? "sent off" : "went off"} ${minuteText(span.wentOff)}` : "played to the end"
                                            }`}
                                        </title>
                                    </rect>
                                )}
                                {span.cameOn && (
                                    <text className="cmp-tick" x={x(span.from!)} y={mid + 16} textAnchor="middle">
                                        {minuteText(span.cameOn)}
                                    </text>
                                )}
                                {span.wentOff && (
                                    <text className="cmp-tick" x={x(span.to)} y={mid + 16} textAnchor="middle">
                                        {minuteText(span.wentOff)}
                                    </text>
                                )}
                                {[...row.shots]
                                    .sort((a, b) => b.xg - a.xg)
                                    .map((shot, k) => (
                                        <g key={k}>
                                            <title>{`${minuteText(shot)} ${SHOT_LABEL[shot.result]} · xG ${shot.xg.toFixed(2)}`}</title>
                                            <ShotCircle shot={shot} x={x(shotX(shot))} y={mid} />
                                        </g>
                                    ))}
                                {marks.map((mark, k) => (
                                    <g key={`m${k}`} transform={`translate(${x(mark.x) + marks.slice(0, k).filter(o => Math.abs(x(o.x) - x(mark.x)) < 12).length * 13},${mid - 21})`}>
                                        <title>{mark.title}</title>
                                        {markIcon(mark.kind)}
                                    </g>
                                ))}
                            </g>
                        );
                    })}
                    <g className="cmp-axis">
                        {[1, 15, 30, HALF_TIME_X, 60, 75, 90].map(t => (
                            <text key={t} x={x(t)} y={rows.length * ROW_H + 13} textAnchor="middle">
                                {t === HALF_TIME_X ? "HT" : t === 1 ? "0′" : `${t}′`}
                            </text>
                        ))}
                    </g>
                </svg>
            )}
        </div>
    );
}
