import * as d3 from "d3";
import type { MomentumPoint } from "../../../types/MatchDetail";
import { useElementSize } from "../shared/useElementSize";
import { CONTEXT_GREY, dimClass, type CompareItem } from "./compareItems";
import { ItemMark } from "./ItemMark";
import type { MomentumMean } from "./seasonContext";

//Momentum of the compared matches, minute by minute (home side above the
//zero line, as stored). Two matches are SUPERPOSED on one axis, so they are
//compared directly; from three on the lines would tangle, so each match gets
//its own panel on identical scales (juxtaposition) - the trade-off between
//the two designs in Lecture05 s30.
//Under them, on the same minute axis, the season as context: ONE signed
//series, the per-minute mean over all 380 matches (above the line = home
//sides on top in that minute on average). Its values are a few points
//against the matches' tens, so it gets its own, labelled y scale in its own
//strip - drawn on the match axis it would be a flat line on zero.

export interface MomentumSeries {
    item: CompareItem;
    title: string;
    momentum: MomentumPoint[];
}

interface Props {
    series: MomentumSeries[];
    season: MomentumMean[];
    hovered: string | null;
    onHover: (letter: string | null) => void;
}

const LEFT = 52;
const RIGHT = 24;
const SUPER_H = 170;
const MULTI_H = 78;
const SEASON_H = 64;
const SEASON_GAP = 46;

export function MomentumCompare({ series, season, hovered, onHover }: Props) {
    const [ref, { width }] = useElementSize<HTMLDivElement>();
    const superposed = series.length === 2;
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

    const matchesH = superposed ? SUPER_H + 40 : series.length * (MULTI_H + 44);
    const height = matchesH + SEASON_GAP + SEASON_H + 20;

    //The season strip: own symmetric scale, rounded up to a whole number.
    const seasonTop = matchesH + SEASON_GAP;
    const seasonMax = Math.max(1, Math.ceil(d3.max(season, m => Math.abs(m.mean)) ?? 1));
    const sy = d3.scaleLinear().domain([-seasonMax, seasonMax]).range([seasonTop + SEASON_H, seasonTop]);
    const step = season.length > 1 ? x(season[1].minute) - x(season[0].minute) : 4;
    const seasonStrip = (
        <g>
            <text className="cmp-row-title" x={0} y={seasonTop - 20}>
                Season average · all {d3.max(season, m => m.n) ?? 0} matches
            </text>
            <text className="cmp-caption" x={0} y={seasonTop - 7}>
                Mean momentum per minute, home minus away · own scale
            </text>
            <path
                d={
                    d3
                        .area<MomentumMean>()
                        .x(m => x(m.minute))
                        .y0(sy(0))
                        .y1(m => sy(m.mean))(season) ?? undefined
                }
                fill={CONTEXT_GREY}
                fillOpacity={0.55}
                stroke={CONTEXT_GREY}
                strokeWidth={1}
            />
            <line className="cmp-zero" x1={x.range()[0]} x2={x.range()[1]} y1={sy(0)} y2={sy(0)} />
            {[seasonMax, -seasonMax].map(v => (
                <g key={v}>
                    <line className="cmp-grid" x1={x.range()[0]} x2={x.range()[1]} y1={sy(v)} y2={sy(v)} />
                    <text className="cmp-tick" x={LEFT - 6} y={sy(v) + 3.5} textAnchor="end">
                        {v > 0 ? `+${v} home` : `−${-v} away`}
                    </text>
                </g>
            ))}
            {season.map(m => (
                <rect key={m.minute} x={x(m.minute) - step / 2} width={step} y={seasonTop} height={SEASON_H} fill="transparent">
                    <title>{`Minute ${m.minute}: ${m.mean >= 0 ? "home" : "away"} sides on top by ${Math.abs(m.mean).toFixed(1)} on average (${m.n} matches)`}</title>
                </rect>
            ))}
            <g className="cmp-axis">
                {ticks.map(m => (
                    <text key={m} x={x(m)} y={seasonTop + SEASON_H + 13} textAnchor="middle">
                        {m}′
                    </text>
                ))}
            </g>
        </g>
    );
    return (
        <div ref={ref} className="cmp-chart">
            {width > 0 && (
                <svg width={width} height={height} role="img" aria-label="Momentum of the compared matches">
                    {superposed ? (
                        <>
                            <text className="cmp-caption" x={LEFT} y={12}>
                                {series[0].item.letter} solid · {series[1].item.letter} dashed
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
                    {season.length > 0 && seasonStrip}
                </svg>
            )}
        </div>
    );
}
