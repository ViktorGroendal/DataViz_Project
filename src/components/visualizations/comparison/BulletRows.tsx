import * as d3 from "d3";
import { useElementSize } from "../shared/useElementSize";
import { ChartLegend, LegendItem } from "../shared/ChartLegend";
import { dimClass, SURFACE, type CompareItem } from "./compareItems";
import { ItemMark } from "./ItemMark";
import { fmt, type StatDef } from "./performanceStats";

//Against his position: a bullet chart per stat, one bullet per compared
//performance on a SHARED scale, so the performances are compared by length.
//Behind each bar, grey bands of HIS position's season (median, 75th, 90th,
//99th percentile and the highest value; ColorBrewer Greys), so the bar reads as typical or
//rare for his role; the black tick is his own average over his other
//matches, so it also reads as a good or bad day for him. Bars start at 0;
//every scale starts at 0 (the full axis, Lecture03 s63), rating included.
//His position's letter (D / M / F / G) stands next to his mark.

export interface BulletPlayer {
    item: CompareItem;
    name: string;
    //D / M / F / G.
    position: string;
    //"K. Schade · BRE 3–0 SUN", for the legend.
    title: string;
    peers: string;
    values: (number | null)[];
    //Per stat: band edges [median, 75th, 90th, 99th, highest].
    bands: number[][];
    averages: { mean: number | null; n: number }[];
}

interface Props {
    groups: [string, StatDef[]][];
    players: BulletPlayer[];
    hovered: string | null;
    onHover: (letter: string | null) => void;
}

//ColorBrewer Greys 9, classes 2-6: below the median ... 99th percentile to the highest.
const BAND_FILL = ["#f0f0f0", "#d9d9d9", "#bdbdbd", "#969696", "#737373"];
const BAND_LABEL = ["50th", "75th", "90th", "99th"];
const LABEL_W = 190;
const VALUE_W = 56;
const SUB_H = 14;
const SUB_GAP = 4;
const AXIS_H = 16;
const STAT_GAP = 10;

function domainOf(def: StatDef, index: number, players: BulletPlayer[]): [number, number] {
    if (def.key === "accurate_passes_percent") {
        return [0, 100];
    }
    const seen = players.flatMap(p => [p.values[index], p.averages[index].mean, ...p.bands[index]]).filter((v): v is number => v !== null);
    if (def.key === "rating") {
        return [0, 10];
    }
    return [Math.min(0, ...seen), Math.max(...seen, 1)];
}

export function BulletRows({ groups, players, hovered, onHover }: Props) {
    const [ref, { width }] = useElementSize<HTMLDivElement>();
    const plotLeft = LABEL_W + 14;
    const plotRight = Math.max(plotLeft + 160, width - VALUE_W);
    const blockH = players.length * (SUB_H + SUB_GAP) + AXIS_H + STAT_GAP;
    //Index of each group's first stat in the flat per-stat arrays.
    const firstOf = groups.map((_, g) => d3.sum(groups.slice(0, g), ([, defs]) => defs.length));
    return (
        <div ref={ref} className="cmp-chart">
            <ChartLegend>
                {players.map(p => (
                    <LegendItem
                        key={p.item.letter}
                        swatch={
                            <svg width={12} height={12} aria-hidden="true">
                                <ItemMark item={p.item} x={6} y={6} size={70} />
                            </svg>
                        }
                    >
                        {p.title}
                    </LegendItem>
                ))}
                <LegendItem
                    swatch={
                        <svg width={80} height={12} aria-hidden="true">
                            {BAND_FILL.map((fill, i) => (
                                <rect key={fill} x={i * 16} width={16} height={12} fill={fill} />
                            ))}
                        </svg>
                    }
                >
                    Percentiles 50 · 75 · 90 · 99 · max
                </LegendItem>
                <LegendItem
                    swatch={
                        <svg width={8} height={14} aria-hidden="true">
                            <rect x={3} width={2.5} height={14} fill="#0b0b0b" />
                        </svg>
                    }
                >
                    Season average
                </LegendItem>
            </ChartLegend>
            {width > 0 &&
                groups.map(([name, defs], g) => (
                    <div key={name} className="cmp-strip-group">
                        <div className="cmp-strip-group__name">{name}</div>
                        <svg width={width} height={defs.length * blockH} role="img" aria-label={`${name}: each compared performance against his position`}>
                            {defs.map((def, s) => {
                                const k = firstOf[g] + s;
                                const top = s * blockH;
                                const [lo, hi] = domainOf(def, k, players);
                                const x = d3.scaleLinear().domain([lo, hi]).range([plotLeft, plotRight]).clamp(true);
                                const axisY = top + players.length * (SUB_H + SUB_GAP);
                                return (
                                    <g key={def.key}>
                                        <text className="cmp-stat" x={0} y={top + (players.length * (SUB_H + SUB_GAP)) / 2} dy="0.35em">
                                            {def.label}
                                        </text>
                                        {players.map((p, i) => {
                                            const y = top + i * (SUB_H + SUB_GAP);
                                            const value = p.values[k];
                                            const avg = p.averages[k];
                                            const edges = [lo, ...p.bands[k]];
                                            const title =
                                                value === null
                                                    ? `${p.name}: ${def.label} not recorded`
                                                    : `${p.name}: ${def.label} ${fmt(value, def.decimals)}${
                                                          avg.mean !== null ? ` · season average ${fmt(avg.mean, def.decimals + 1)} (${avg.n} other matches)` : ""
                                                      }`;
                                            return (
                                                <g
                                                    key={p.item.letter}
                                                    className={dimClass(hovered, p.item.letter)}
                                                    onMouseEnter={() => onHover(p.item.letter)}
                                                    onMouseLeave={() => onHover(null)}
                                                >
                                                    <title>{title}</title>
                                                    {BAND_FILL.map((fill, b) => (
                                                        <rect
                                                            key={fill}
                                                            x={x(edges[b])}
                                                            width={Math.max(0, x(edges[b + 1]) - x(edges[b]))}
                                                            y={y}
                                                            height={SUB_H}
                                                            fill={fill}
                                                        >
                                                            <title>{`${p.peers}: ${b === 0 ? "below the median" : b === BAND_FILL.length - 1 ? "99th percentile to the highest" : `${BAND_LABEL[b - 1]}–${BAND_LABEL[b]} percentile`} (${fmt(edges[b], def.decimals)}–${fmt(edges[b + 1], def.decimals)})`}</title>
                                                        </rect>
                                                    ))}
                                                    <ItemMark item={p.item} x={plotLeft - 9} y={y + SUB_H / 2} size={46} />
                                                    <text className="cmp-tick" x={plotLeft - 17} y={y + SUB_H / 2} dy="0.35em" textAnchor="end">
                                                        ({p.position})
                                                    </text>
                                                    {value !== null && (
                                                        //Outlined in the surface colour, so it stays apart from the grey bands.
                                                        <rect
                                                            x={x(lo)}
                                                            width={Math.max(0, x(value) - x(lo))}
                                                            y={y + SUB_H * 0.28}
                                                            height={SUB_H * 0.44}
                                                            fill={p.item.colour}
                                                            stroke={SURFACE}
                                                            strokeWidth={1}
                                                        />
                                                    )}
                                                    {avg.mean !== null && <rect x={x(avg.mean) - 1.25} y={y - 1} width={2.5} height={SUB_H + 2} fill="#0b0b0b" />}
                                                    <text className={value === null ? "cmp-missing" : "cmp-value"} x={plotRight + 8} y={y + SUB_H / 2} dy="0.35em">
                                                        {value === null ? "not recorded" : fmt(value, def.decimals)}
                                                    </text>
                                                </g>
                                            );
                                        })}
                                        <line className="cmp-zero" x1={plotLeft} x2={plotRight} y1={axisY} y2={axisY} />
                                        {x.ticks(def.key === "rating" ? 5 : 4)
                                            .filter(t => (def.decimals === 0 && def.key !== "rating" ? Number.isInteger(t) : true))
                                            .map(t => (
                                                <text key={t} className="cmp-tick" x={x(t)} y={axisY + 11} textAnchor="middle">
                                                    {fmt(t, def.key === "rating" ? 0 : t % 1 === 0 ? 0 : def.decimals)}
                                                </text>
                                            ))}
                                    </g>
                                );
                            })}
                        </svg>
                    </div>
                ))}
        </div>
    );
}
