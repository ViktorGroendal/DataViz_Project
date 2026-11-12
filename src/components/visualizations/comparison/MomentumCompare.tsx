import * as d3 from "d3";
import type { MomentumPoint } from "../../../types/MatchDetail";
import { useElementSize } from "../shared/useElementSize";
import { DASHES, dimClass, type CompareItem } from "./compareItems";
import { ItemBadge, ItemMark } from "./ItemMark";
import { ChartLegend } from "../shared/ChartLegend";

//Momentum of the compared matches, minute by minute (home side above the
//zero line, as stored). Up to three matches are SUPERPOSED on one axis, so
//they are compared directly, like the score lines above: each keeps its
//colour and gets its own line pattern (the same patterns as the score
//chart), and hovering a match (line or legend) dims the others. These lines
//are jagged and cross zero constantly, so from four on they would tangle:
//each match then gets its own panel on identical scales (juxtaposition) -
//the trade-off between the two designs in Lecture05 s30.

export interface MomentumSeries {
    item: CompareItem;
    title: string;
    momentum: MomentumPoint[];
}

interface Props {
    series: MomentumSeries[];
    hovered: string | null;
    onHover: (letter: string | null) => void;
}

const LEFT = 52;
const RIGHT = 24;
const SUPER_H = 170;
//Most matches drawn on one plot.
const MAX_SUPERPOSED = 3;
const MULTI_H = 78;

export function MomentumCompare({ series, hovered, onHover }: Props) {
    const [ref, { width }] = useElementSize<HTMLDivElement>();
    const superposed = series.length <= MAX_SUPERPOSED;
    const superH = series.length === 3 ? SUPER_H + 30 : SUPER_H;
    const extent = d3.max(series.flatMap(s => s.momentum.map(p => Math.abs(p.value)))) || 1;
    const x = d3.scaleLinear().domain([1, 90.5]).range([LEFT, Math.max(LEFT + 100, width - RIGHT)]);
    const ticks = [1, 15, 30, 45, 60, 75, 90];

    const panel = (top: number, h: number, list: MomentumSeries[], key: string) => {
        const y = d3.scaleLinear().domain([-extent, extent]).range([top + h, top]);
        return (
            <g key={key}>
                <line className="cmp-zero" x1={x.range()[0]} x2={x.range()[1]} y1={y(0)} y2={y(0)} />
                <text className="cmp-tick" x={LEFT - 6} y={top + 9} textAnchor="end">
                    home
                </text>
                <text className="cmp-tick" x={LEFT - 6} y={top + h - 2} textAnchor="end">
                    away
                </text>
                {list.map((s, k) => {
                    const last = s.momentum[s.momentum.length - 1];
                    return (
                        <g
                            key={s.item.letter}
                            className={dimClass(hovered, s.item.letter)}
                            onMouseEnter={() => onHover(s.item.letter)}
                            onMouseLeave={() => onHover(null)}
                        >
                            <path
                                d={
                                    d3
                                        .line<MomentumPoint>()
                                        .x(p => x(p.minute))
                                        .y(p => y(p.value))(s.momentum) ?? undefined
                                }
                                fill="none"
                                stroke={s.item.colour}
                                strokeWidth={1.8}
                                strokeDasharray={list.length > 1 ? DASHES[k] : undefined}
                            />
                            <path
                                d={d3.line<MomentumPoint>().x(p => x(p.minute)).y(p => y(p.value))(s.momentum) ?? undefined}
                                fill="none"
                                stroke="transparent"
                                strokeWidth={10}
                            />
                            {last && <ItemMark item={s.item} x={x(last.minute) + 10} y={y(last.value)} size={46} />}
                            {s.momentum.length === 0 && (
                                <text className="cmp-muted-svg" x={LEFT + 6} y={y(0) - 6}>
                                    Momentum not recorded
                                </text>
                            )}
                        </g>
                    );
                })}
                <g className="cmp-axis">
                    {ticks.map(m => (
                        <text key={m} x={x(m)} y={top + h + 13} textAnchor="middle">
                            {m}′
                        </text>
                    ))}
                </g>
            </g>
        );
    };

    const height = superposed ? superH + 40 : series.length * (MULTI_H + 44);
    return (
        <div ref={ref} className="cmp-chart">
            {width > 0 && (
                <svg width={width} height={height} role="img" aria-label="Momentum of the compared matches">
                    {superposed ? (
                        <>
                            {panel(24, superH, series, "super")}
                        </>
                    ) : (
                        series.map((s, k) => {
                            const top = k * (MULTI_H + 44) + 22;
                            return (
                                <g key={s.item.letter}>
                                    <ItemMark item={s.item} x={6} y={top - 10} size={54} />
                                    <text className="cmp-row-title" x={16} y={top - 6}>
                                        {s.item.letter} {s.title}
                                    </text>
                                    {panel(top, MULTI_H, [s], s.item.letter)}
                                </g>
                            );
                        })
                    )}
                </svg>
            )}
            {superposed && (
                <ChartLegend>
                    {series.map((s, k) => (
                        <span
                            key={s.item.letter}
                            className={`chart-legend__item ${dimClass(hovered, s.item.letter) ?? ""}`}
                            onMouseEnter={() => onHover(s.item.letter)}
                            onMouseLeave={() => onHover(null)}
                        >
                            <svg width={30} height={12} aria-hidden="true">
                                <line x1={1} x2={29} y1={6} y2={6} stroke={s.item.colour} strokeWidth={2} strokeDasharray={DASHES[k]} />
                            </svg>
                            <ItemBadge item={s.item} /> <span className="cmp-legend-title">{s.title}</span>
                        </span>
                    ))}
                </ChartLegend>
            )}
        </div>
    );
}
