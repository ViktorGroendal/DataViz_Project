import * as d3 from "d3";
import type { MomentumPoint } from "../../../types/MatchDetail";
import { useElementSize } from "../shared/useElementSize";
import { CONTEXT_LIGHT, dimClass, type CompareItem } from "./compareItems";
import { ItemMark } from "./ItemMark";
import type { MomentumBand } from "./seasonContext";

//Momentum of the compared matches, minute by minute (home side above the
//zero line, as stored). Two matches are SUPERPOSED on one axis, so they are
//compared directly; from three on the lines would tangle, so each match gets
//its own panel on identical scales (juxtaposition) - the trade-off between
//the two designs in Lecture05 s30. Behind every line, in light grey, the
//season's middle half for that minute (25th-75th percentile over all 380
//matches) as context.

export interface MomentumSeries {
    item: CompareItem;
    title: string;
    momentum: MomentumPoint[];
}

interface Props {
    series: MomentumSeries[];
    band: MomentumBand[];
    hovered: string | null;
    onHover: (letter: string | null) => void;
}

const LEFT = 52;
const RIGHT = 24;
const SUPER_H = 170;
const MULTI_H = 78;

export function MomentumCompare({ series, band, hovered, onHover }: Props) {
    const [ref, { width }] = useElementSize<HTMLDivElement>();
    const superposed = series.length === 2;
    const extent =
        d3.max([...series.flatMap(s => s.momentum.map(p => Math.abs(p.value))), ...band.flatMap(b => [Math.abs(b.q1), Math.abs(b.q3)])]) ||
        1;
    const x = d3.scaleLinear().domain([1, 90.5]).range([LEFT, Math.max(LEFT + 100, width - RIGHT)]);
    const ticks = [1, 15, 30, 45, 60, 75, 90];

    const panel = (top: number, h: number, list: MomentumSeries[], key: string) => {
        const y = d3.scaleLinear().domain([-extent, extent]).range([top + h, top]);
        return (
            <g key={key}>
                <path
                    d={
                        d3
                            .area<MomentumBand>()
                            .x(b => x(b.minute))
                            .y0(b => y(b.q1))
                            .y1(b => y(b.q3))(band) ?? undefined
                    }
                    fill={CONTEXT_LIGHT}
                />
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
                                strokeDasharray={k === 1 ? "5 3" : undefined}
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

    const height = superposed ? SUPER_H + 40 : series.length * (MULTI_H + 44);
    return (
        <div ref={ref} className="cmp-chart">
            {width > 0 && (
                <svg width={width} height={height} role="img" aria-label="Momentum of the compared matches">
                    {superposed ? (
                        <>
                            <text className="cmp-caption" x={LEFT} y={12}>
                                {series[0].item.letter} solid · {series[1].item.letter} dashed · grey band = the season’s middle half per minute
                            </text>
                            {panel(24, SUPER_H, series, "super")}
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
        </div>
    );
}
