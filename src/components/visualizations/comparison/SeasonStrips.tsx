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
//order, bars touching (no gap, so the shape of the distribution reads as
//one), height from a zero baseline and proportional to the count; whole-
//number stats get one bin per value, centred on it, with the axis ticks
//under the bin centres. Every
//compared item sits at its own value in its own lane under the SAME axis,
//so items are compared by position on a common scale (Reading02 p.8-9;
//superposition on shared axes, Lecture05 s30), in the stat's own units (no
//per-90 scaling). The value is always printed.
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
}

const LABEL_W = 196;
const VALUE_W = 62;
const HIST_H = 26;
const AXIS_H = 12;
const LANE = 10;
const GROUP_H = 28;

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
    //Whole-number data: the axis runs from bin edge to bin edge, so every bin
    //is drawn at its full (equal) width.
    return season.discrete ? [domain[0] - 0.5, Math.max(domain[1] + 0.5, season.bins[season.bins.length - 1].x1)] : domain;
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
//the marks, so the 40 bins (and their tooltips) aren't rebuilt each time.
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
                        {season.discrete
                            ? `${season.binWidth === 1 ? fmt(bin.x0 + 0.5, 0) : `${fmt(bin.x0 + 0.5, 0)}–${fmt(bin.x1 - 0.5, 0)}`}: ${formatCount(bin.count)} ${peerNoun}`
                            : `${fmt(bin.x0, decimals)}–${fmt(bin.x1, decimals)}: ${formatCount(bin.count)} ${peerNoun}`}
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

export function SeasonStrips({ groups, items, peerNoun, hovered, onHover }: Props) {
    const [ref, { width }] = useElementSize<HTMLDivElement>();
    const valuesLeft = Math.max(LABEL_W + 160, width - items.length * VALUE_W - 8);
    const plotLeft = LABEL_W + 26;
    const plotRight = valuesLeft - 34;
    const rowH = HIST_H + AXIS_H + 4 + LANE * items.length + 16;
    const headH = 46;
    const height = headH + groups.reduce((sum, group) => sum + GROUP_H + group.rows.length * rowH, 0) + 4;

    //Top of every group and row, laid out once before drawing.
    const layout = groups.reduce<{ top: number; groups: { top: number; rowTops: number[] }[] }>(
        (acc, group) => {
            const top = acc.top;
            const rowTops = group.rows.map((_, i) => top + GROUP_H + i * rowH);
            return { top: top + GROUP_H + group.rows.length * rowH, groups: [...acc.groups, { top, rowTops }] };
        },
        { top: headH, groups: [] }
    );
    return (
        <div ref={ref} className="cmp-chart">
            {width > 0 && (
                <svg width={width} height={height} role="img" aria-label={`Compared items against all ${peerNoun} of the season`}>
                    {items.map((item, k) => (
                        <g key={item.letter} className={dimClass(hovered, item.letter)}>
                            <ItemMark item={item} x={valuesLeft + k * VALUE_W + 5} y={26} size={46} />
                            <text className="cmp-fact" x={valuesLeft + k * VALUE_W + 14} y={30}>
                                {item.letter}
                            </text>
                        </g>
                    ))}
                    {groups.map((group, g) => {
                        const groupTop = layout.groups[g].top;
                        const rendered = group.rows.map((row, i) => renderRow(row, layout.groups[g].rowTops[i]));
                        function renderRow(row: StripRow, top: number) {
                                const season = row.season;
                                if (!season) {
                                    return (
                                        <text key={row.key} className="cmp-muted-svg" x={0} y={top + 14}>
                                            {row.label}: not recorded this season
                                        </text>
                                    );
                                }
                                const x = d3.scaleLinear().domain(rawDomain(row)).range([plotLeft, plotRight]);
                                const laneTop = top + HIST_H + AXIS_H + 4;
                                const [lo, hi] = rawDomain(row);
                                return (
                                    <g key={row.key}>
                                        <text className="cmp-stat" x={0} y={top + 13}>
                                            {row.label}
                                        </text>
                                        <text className="cmp-stat-sub" x={0} y={top + 27}>
                                            median {fmt(season.median, row.decimals)} · n {formatCount(season.n)}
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
                                                value === null
                                                    ? `${item.letter}: ${row.label} not recorded`
                                                    : `${item.letter}: ${row.label} ${fmt(value, row.decimals)}`;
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
                                                        <text className="cmp-missing" x={plotLeft + 4} y={ly + 3.5}>
                                                            not recorded
                                                        </text>
                                                    )}
                                                    <text className={value === null ? "cmp-missing" : "cmp-value"} x={valuesLeft + k * VALUE_W} y={laneTop + 9}>
                                                        <title>{title}</title>
                                                        {value === null ? "–" : fmt(value, row.decimals)}
                                                    </text>
                                                </g>
                                            );
                                        })}
                                    </g>
                                );
                        }
                        return (
                            <g key={group.name}>
                                <text className="cmp-group" x={0} y={groupTop + 16}>
                                    {group.name}
                                </text>
                                <line className="cmp-rule" x1={0} x2={width} y1={groupTop + 22} y2={groupTop + 22} />
                                {rendered}
                            </g>
                        );
                    })}
                </svg>
            )}
            <ChartLegend>
                <LegendItem
                    swatch={
                        <svg width={18} height={12} aria-hidden="true">
                            <path d="M0,12V5H6V1H12V7H18V12Z" fill={CONTEXT_GREY} />
                        </svg>
                    }
                >
                    the season’s {peerNoun} per bin
                </LegendItem>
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
            </ChartLegend>
        </div>
    );
}
