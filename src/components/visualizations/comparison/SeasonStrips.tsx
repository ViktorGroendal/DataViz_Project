import * as d3 from "d3";
import { memo } from "react";
import { useElementSize } from "../shared/useElementSize";
import { CONTEXT_GREY, dimClass, type CompareItem, formatCount } from "./compareItems";
import { ItemMark } from "./ItemMark";
import { ChartLegend, LegendItem } from "../shared/ChartLegend";
import type { Distribution } from "./seasonContext";

//Season strips: one row per stat. The whole season (the right peer group)
//is a grey histogram - context, de-emphasised (Lecture04 s47). Histogram
//rules (Reading03 p.10; Lecture03 s68-70): equal-width bins in ascending
//order, about sqrt(n) of them, each holding the same number of possible
//values (seasonContext.distribution), bars touching (no gap, so the shape of
//the distribution reads as one), height from a zero baseline and
//proportional to the count. Bar shape (Lecture03 s63): bars at least 10:1,
//so a bar is at most a tenth of the histogram's height wide, and each row's
//plot is only as wide as its bins need (plotWidth). Every
//compared item sits at its own value in its own lane under the SAME axis,
//so items are compared by position on a common scale (Reading02 p.8-9;
//superposition on shared axes, Lecture05 s30), in the stat's own units (no
//per-90 scaling). Each stat is its own small chart, as wide as its bins
//need; the charts wrap, so narrow ones sit side by side.
//A missing value is written "not recorded" and gets no mark (Lecture06 s20).

export interface StripRow {
    key: string;
    label: string;
    decimals: number;
    values: (number | null)[];
    season: Distribution | null;
}

export interface StripGroup {
    name: string;
    rows: StripRow[];
}

interface Props {
    groups: StripGroup[];
    items: CompareItem[];
    //"outfield performances", "keeper performances", "matches"
    peerNoun: string;
    hovered: string | null;
    onHover: (letter: string | null) => void;
    //What each item is (e.g. "WOL 0–4 MCI"): named in the legend and tooltips.
    titles?: string[];
}

//Room either side of a plot for the end tick labels; the narrowest stat.
const SIDE = 14;
const MIN_CELL_W = 130;
//Rough width of a stat name (12px, semibold), so a cell is never narrower than its name.
const labelWidth = (label: string) => label.length * 7.4 + 4;
const LABEL_H = 22;
const HIST_H = 150;
//Bars at least 10:1 (height of the tallest bar : bar width).
const BAR_ASPECT = 10;
const AXIS_H = 12;
const LANE = 10;

function rawDomain(row: StripRow): [number, number] {
    const season = row.season!;
    let domain: [number, number];
    if (row.key === "rating") {
        domain = [season.min, season.max];
    } else if (row.key === "accurate_passes_percent") {
        domain = [0, 100];
    } else {
        domain = [Math.min(0, season.min), season.max];
    }
    //The axis runs from bin edge to bin edge, so every bin is drawn at its
    //full (equal) width.
    const half = season.resolution / 2;
    return [Math.min(domain[0] - half, season.bins[0].x0), Math.max(domain[1] + half, season.bins[season.bins.length - 1].x1)];
}

//A row's plot width: every bin HIST_H / BAR_ASPECT wide, or narrower when
//the bins don't fit the available width (still at least 10:1).
function plotWidth(season: Distribution, lo: number, hi: number, available: number): number {
    return Math.min(available, ((hi - lo) / season.binWidth) * (HIST_H / BAR_ASPECT));
}

//Axis ticks: whole numbers at bin centres for one-bin-per-value stats,
//round values otherwise; always inside the drawn range.
function axisTicks(season: Distribution, lo: number, hi: number): number[] {
    const scale = d3.scaleLinear().domain([lo, hi]);
    const ticks = scale.ticks(season.discrete ? Math.min(10, Math.round(hi - lo)) : 6);
    return (season.discrete ? ticks.filter(Number.isInteger) : ticks).filter(v => v >= lo && v <= hi);
}

//Typographic minus for negative values (e.g. goals prevented).
const fmt = (value: number, decimals: number) => value.toFixed(decimals).replace(/^-/, "−");

//The season histogram of one row. Memoised: hovering an item only changes
//the marks, so the bins (and their tooltips) aren't rebuilt each time.
const Histogram = memo(function Histogram({
    season,
    lo,
    hi,
    plotLeft,
    plotRight,
    top,
    decimals,
    peerNoun,
}: {
    season: Distribution;
    lo: number;
    hi: number;
    plotLeft: number;
    plotRight: number;
    top: number;
    decimals: number;
    peerNoun: string;
}) {
    const x = d3.scaleLinear().domain([lo, hi]).range([plotLeft, plotRight]);
    const hy = d3.scaleLinear().domain([0, d3.max(season.bins, b => b.count) ?? 1]).range([0, HIST_H]);
    return (
        <g>
            {/* The bars as one outline: touching, never a hairline gap between them. */}
            <path
                d={
                    season.bins
                        .map(bin => {
                            const x0 = x(Math.max(lo, bin.x0));
                            const x1 = x(Math.min(hi, bin.x1));
                            const y0 = top + HIST_H - hy(bin.count);
                            return `M${x0},${top + HIST_H}V${y0}H${x1}V${top + HIST_H}Z`;
                        })
                        .join("")
                }
                fill={CONTEXT_GREY}
                shapeRendering="crispEdges"
            />
            {season.bins.map((bin, i) => (
                <rect
                    key={i}
                    x={x(Math.max(lo, bin.x0))}
                    width={x(Math.min(hi, bin.x1)) - x(Math.max(lo, bin.x0))}
                    y={top}
                    height={HIST_H}
                    fill="transparent"
                >
                    <title>
                        {/* The values the bin holds: its first and last possible value. */}
                        {`${
                            season.continuous
                                ? `${fmt(bin.x0 + season.resolution / 2, season.labelDecimals)} to under ${fmt(bin.x1 + season.resolution / 2, season.labelDecimals)}`
                                : season.binWidth <= season.resolution + 1e-9
                                ? fmt(bin.x0 + season.resolution / 2, season.decimals)
                                : `${fmt(bin.x0 + season.resolution / 2, season.decimals)}–${fmt(bin.x1 - season.resolution / 2, season.decimals)}`
                        }: ${formatCount(bin.count)} ${peerNoun}`}
                    </title>
                </rect>
            ))}
            <line className="cmp-zero" x1={plotLeft} x2={plotRight} y1={top + HIST_H + 0.5} y2={top + HIST_H + 0.5} />
            {axisTicks(season, lo, hi).map(v => (
                <g key={v}>
                    <line className="cmp-zero" x1={x(v)} x2={x(v)} y1={top + HIST_H} y2={top + HIST_H + 3} />
                    <text className="cmp-tick" x={x(v)} y={top + HIST_H + AXIS_H} textAnchor="middle">
                        {fmt(v, season.discrete ? 0 : decimals)}
                    </text>
                </g>
            ))}
        </g>
    );
});

export function SeasonStrips({ groups, items, peerNoun, hovered, onHover, titles }: Props) {
    const [ref, { width }] = useElementSize<HTMLDivElement>();
    const nameOf = (k: number) => (titles ? titles[k] : items[k].letter);
    return (
        <div ref={ref} className="cmp-chart">
            {/* Above the stats: they can run long, and the legend names the items. */}
            <ChartLegend>
                {titles ? (
                    //One entry per item, naming it.
                    items.map((item, k) => (
                        <LegendItem
                            key={item.letter}
                            swatch={
                                <svg width={12} height={12} aria-hidden="true">
                                    <ItemMark item={item} x={6} y={6} size={46} />
                                </svg>
                            }
                        >
                            {nameOf(k)}
                        </LegendItem>
                    ))
                ) : (
                    <LegendItem
                        swatch={
                            <svg width={items.length * 14} height={12} aria-hidden="true">
                                {items.map((item, k) => (
                                    <ItemMark key={item.letter} item={item} x={6 + k * 14} y={6} size={46} />
                                ))}
                            </svg>
                        }
                    >
                        each compared {peerNoun === "matches" ? "match" : "performance"}
                    </LegendItem>
                )}
            </ChartLegend>
            {/* The groups sit side by side too, wrapping only when they don't fit. */}
            <div className="cmp-strip-groups">
                {width > 0 &&
                    groups.map(group => (
                        <div key={group.name} className="cmp-strip-group">
                            <div className="cmp-strip-group__name">{group.name}</div>
                            {/* Each stat is as wide as its bins need, so narrow ones sit side by side. */}
                            <div className="cmp-strip-cells">
                                {group.rows.map(row => (
                                    <StatCell
                                        key={row.key}
                                        row={row}
                                        items={items}
                                        available={width}
                                        peerNoun={peerNoun}
                                        hovered={hovered}
                                        onHover={onHover}
                                        nameOf={nameOf}
                                    />
                                ))}
                            </div>
                        </div>
                    ))}
            </div>
        </div>
    );
}

//One stat: its name, the season histogram, and a lane per compared item.
function StatCell({
    row,
    items,
    available,
    peerNoun,
    hovered,
    onHover,
    nameOf,
}: {
    row: StripRow;
    items: CompareItem[];
    available: number;
    peerNoun: string;
    hovered: string | null;
    onHover: (letter: string | null) => void;
    nameOf: (k: number) => string;
}) {
    const season = row.season;
    if (!season) {
        return (
            <svg width={MIN_CELL_W} height={LABEL_H + 16} role="img" aria-label={`${row.label}: not recorded this season`}>
                <text className="cmp-stat" x={0} y={13}>
                    {row.label}
                </text>
                <text className="cmp-muted-svg" x={0} y={LABEL_H + 12}>
                    not recorded this season
                </text>
            </svg>
        );
    }
    const [lo, hi] = rawDomain(row);
    const plotLeft = SIDE;
    const plotRight = plotLeft + plotWidth(season, lo, hi, available - 2 * SIDE);
    const cellW = Math.max(labelWidth(row.label), plotRight + SIDE);
    const top = LABEL_H;
    const x = d3.scaleLinear().domain([lo, hi]).range([plotLeft, plotRight]);
    const laneTop = top + HIST_H + AXIS_H + 4;
    const height = laneTop + LANE * items.length + 2;
    return (
        <svg width={cellW} height={height} role="img" aria-label={`${row.label}: compared items against all ${peerNoun} of the season`}>
            <text className="cmp-stat" x={0} y={13}>
                {row.label}
            </text>
            <Histogram
                season={season}
                lo={lo}
                hi={hi}
                plotLeft={plotLeft}
                plotRight={plotRight}
                top={top}
                decimals={row.decimals}
                peerNoun={peerNoun}
            />
            {items.map((item, k) => {
                const value = row.values[k];
                const ly = laneTop + k * LANE + LANE / 2;
                const at = value === null ? null : x(value);
                const title =
                    value === null ? `${nameOf(k)}: ${row.label} not recorded` : `${nameOf(k)}: ${row.label} ${fmt(value, row.decimals)}`;
                return (
                    <g
                        key={item.letter}
                        className={dimClass(hovered, item.letter)}
                        onMouseEnter={() => onHover(item.letter)}
                        onMouseLeave={() => onHover(null)}
                    >
                        <line className="cmp-lane" x1={plotLeft} x2={plotRight} y1={ly} y2={ly} />
                        {at !== null && (
                            //Connector to the histogram, broken around the axis labels.
                            <path
                                d={`M${at},${top + 1}V${top + HIST_H}M${at},${laneTop - 2}V${ly}`}
                                stroke={item.colour}
                                strokeWidth={0.9}
                                strokeDasharray="1.5 1.5"
                            />
                        )}
                        {at !== null ? (
                            <ItemMark item={item} x={at} y={ly} size={46} title={title} />
                        ) : (
                            <text className="cmp-missing" x={plotLeft} y={ly + 3.5}>
                                not recorded
                            </text>
                        )}
                    </g>
                );
            })}
        </svg>
    );
}
