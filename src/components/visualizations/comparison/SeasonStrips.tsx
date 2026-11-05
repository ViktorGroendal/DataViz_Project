import * as d3 from "d3";
import { useElementSize } from "../shared/useElementSize";
import { CONTEXT_GREY, dimClass, type CompareItem } from "./compareItems";
import { ItemMark } from "./ItemMark";
import { percentile, type Distribution } from "./seasonContext";

//Season strips: one row per stat. The whole season (the right peer group)
//is a grey histogram - context, de-emphasised (Lecture04 s47) - and every
//compared item sits at its own value in its own lane under the SAME axis,
//so items are compared by position on a common scale (Reading02 p.8-9;
//superposition on shared axes, Lecture05 s30). The value is always printed.
//
//Two views of the same rows:
//- raw (default): the stat's own units, no per-90 scaling;
//- percentile: mid-rank percentile within the peer group (0-100, quartile
//  lines). With exactly two items a third column encodes the difference
//  B − A directly (explicit encoding, Reading11 p.9-12).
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
    mode: "raw" | "percentile";
    //"outfield performances", "keeper performances", "matches"
    peerNoun: string;
    hovered: string | null;
    onHover: (letter: string | null) => void;
}

const LABEL_W = 196;
const VALUE_W = 62;
const DIFF_W = 200;
const HIST_H = 18;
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
    return season.discrete ? [domain[0] - 0.5, domain[1] + 0.5] : domain;
}

//Typographic minus for negative values (e.g. goals prevented).
const fmt = (value: number, decimals: number) => value.toFixed(decimals).replace(/^-/, "−");
//Percentiles are printed with one decimal (a mid-rank percentile is never
//exactly 0 or 100, so rounding to whole numbers would print "100th").
const pctText = (p: number) => p.toFixed(1);

export function SeasonStrips({ groups, items, mode, peerNoun, hovered, onHover }: Props) {
    const [ref, { width }] = useElementSize<HTMLDivElement>();
    const showDiff = mode === "percentile" && items.length === 2;
    const valuesLeft = Math.max(LABEL_W + 160, width - items.length * VALUE_W - (showDiff ? DIFF_W : 0) - 8);
    const plotLeft = LABEL_W + 26;
    const plotRight = valuesLeft - 34;
    const diffLeft = valuesLeft + items.length * VALUE_W + 12;
    const diffX = d3.scaleLinear().domain([-100, 100]).range([diffLeft, diffLeft + DIFF_W - 24]);
    const rowH = (mode === "raw" ? HIST_H + 6 : 8) + LANE * items.length + 16;
    const headH = 46;
    const height = headH + groups.reduce((sum, group) => sum + GROUP_H + group.rows.length * rowH, 0) + 26;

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
                    {mode === "percentile" && (
                        <g className="cmp-axis">
                            <text className="cmp-caption" x={plotLeft} y={12}>
                                Percentile among the season’s {peerNoun} with the stat recorded
                            </text>
                            {[0, 25, 50, 75, 100].map(v => (
                                <text key={v} x={plotLeft + ((plotRight - plotLeft) * v) / 100} y={30} textAnchor="middle">
                                    {v}
                                </text>
                            ))}
                        </g>
                    )}
                    {items.map((item, k) => (
                        <g key={item.letter} className={dimClass(hovered, item.letter)}>
                            <ItemMark item={item} x={valuesLeft + k * VALUE_W + 5} y={26} size={46} />
                            <text className="cmp-fact" x={valuesLeft + k * VALUE_W + 14} y={30}>
                                {item.letter}
                            </text>
                            {mode === "percentile" && (
                                <text className="cmp-tick" x={valuesLeft + k * VALUE_W} y={42}>
                                    value / pct
                                </text>
                            )}
                        </g>
                    ))}
                    {showDiff && (
                        <g>
                            <text className="cmp-caption" x={diffX(0)} y={12} textAnchor="middle">
                                Difference in percentile points
                            </text>
                            <text className="cmp-tick" x={diffX(-4)} y={30} textAnchor="end">
                                ◀ {items[0].letter} higher
                            </text>
                            <text className="cmp-tick" x={diffX(4)} y={30}>
                                {items[1].letter} higher ▶
                            </text>
                        </g>
                    )}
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
                                const x =
                                    mode === "raw"
                                        ? d3.scaleLinear().domain(rawDomain(row)).range([plotLeft, plotRight])
                                        : d3.scaleLinear().domain([0, 100]).range([plotLeft, plotRight]);
                                const laneTop = top + (mode === "raw" ? HIST_H + 6 : 8);
                                const hy = d3.scaleLinear().domain([0, d3.max(season.bins, b => b.count) ?? 1]).range([0, HIST_H]);
                                const pct = row.values.map(v => (v === null ? null : percentile(season, v)));
                                const [lo, hi] = mode === "raw" ? rawDomain(row) : [0, 100];
                                return (
                                    <g key={row.key}>
                                        <text className="cmp-stat" x={0} y={top + 13}>
                                            {row.label}
                                        </text>
                                        <text className="cmp-stat-sub" x={0} y={top + 27}>
                                            median {fmt(season.median, row.decimals)} · n {season.n.toLocaleString("en-GB")}
                                        </text>
                                        {mode === "raw" ? (
                                            <g>
                                                {season.bins.map((bin, i) =>
                                                    bin.count === 0 ? null : (
                                                        <rect
                                                            key={i}
                                                            x={x(Math.max(lo, bin.x0)) + 0.3}
                                                            width={Math.max(0.8, x(Math.min(hi, bin.x1)) - x(Math.max(lo, bin.x0)) - 0.6)}
                                                            y={top + HIST_H - Math.max(1, hy(bin.count))}
                                                            height={Math.max(1, hy(bin.count))}
                                                            fill={CONTEXT_GREY}
                                                        >
                                                            <title>
                                                                {season.discrete
                                                                    ? `${fmt(bin.x0 + 0.5, row.decimals)}: ${bin.count.toLocaleString("en-GB")} ${peerNoun}`
                                                                    : `${fmt(bin.x0, row.decimals)}–${fmt(bin.x1, row.decimals)}: ${bin.count.toLocaleString("en-GB")} ${peerNoun}`}
                                                            </title>
                                                        </rect>
                                                    )
                                                )}
                                                <line className="cmp-zero" x1={plotLeft} x2={plotRight} y1={top + HIST_H + 0.5} y2={top + HIST_H + 0.5} />
                                                <text className="cmp-tick" x={plotLeft - 6} y={top + HIST_H} textAnchor="end">
                                                    {fmt(season.discrete ? lo + 0.5 : lo, row.decimals)}
                                                </text>
                                                <text className="cmp-tick" x={plotRight + 6} y={top + HIST_H}>
                                                    {fmt(season.discrete ? hi - 0.5 : hi, row.decimals)}
                                                </text>
                                            </g>
                                        ) : (
                                            [25, 50, 75].map(v => (
                                                <line
                                                    key={v}
                                                    className={v === 50 ? "cmp-zero" : "cmp-grid"}
                                                    x1={x(v)}
                                                    x2={x(v)}
                                                    y1={laneTop - 4}
                                                    y2={laneTop + LANE * items.length}
                                                />
                                            ))
                                        )}
                                        {items.map((item, k) => {
                                            const value = row.values[k];
                                            const p = pct[k];
                                            const ly = laneTop + k * LANE + LANE / 2;
                                            const at = value === null ? null : mode === "raw" ? x(value) : x(p!);
                                            const title =
                                                value === null
                                                    ? `${item.letter}: ${row.label} not recorded`
                                                    : `${item.letter}: ${row.label} ${fmt(value, row.decimals)} · percentile ${pctText(p!)} among ${peerNoun}`;
                                            return (
                                                <g
                                                    key={item.letter}
                                                    className={dimClass(hovered, item.letter)}
                                                    onMouseEnter={() => onHover(item.letter)}
                                                    onMouseLeave={() => onHover(null)}
                                                >
                                                    <line className="cmp-lane" x1={plotLeft} x2={plotRight} y1={ly} y2={ly} />
                                                    {at !== null && mode === "raw" && (
                                                        <line
                                                            x1={at}
                                                            x2={at}
                                                            y1={top + 1}
                                                            y2={ly}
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
                                                    {mode === "percentile" && p !== null && (
                                                        <text className="cmp-tick" x={valuesLeft + k * VALUE_W} y={laneTop + 22}>
                                                            {pctText(p)}
                                                        </text>
                                                    )}
                                                </g>
                                            );
                                        })}
                                        {showDiff && renderDiff(pct[0], pct[1], laneTop)}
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
                    <text className="cmp-caption" x={0} y={height - 8}>
                        {mode === "raw"
                            ? `Grey columns: how many of the season’s ${peerNoun} had each value. Each mark sits at the item’s own value.`
                            : "Mid-rank percentile: share of the peer group below the value plus half the share equal to it. On counts, a single goal or assist moves an item by many points."}
                    </text>
                </svg>
            )}
        </div>
    );

    function renderDiff(a: number | null, b: number | null, top: number) {
        const pair = items;
        const cy = top + LANE;
        if (a === null || b === null) {
            return (
                <text className="cmp-missing" x={diffX(0) + 6} y={cy + 4}>
                    not recorded
                </text>
            );
        }
        //From the printed values, so the difference adds up to what is shown.
        const d = Math.round(b * 10) / 10 - Math.round(a * 10) / 10;
        const zero = <line className="cmp-zero" x1={diffX(0)} x2={diffX(0)} y1={cy - 10} y2={cy + 10} />;
        if (Math.abs(d) < 0.05) {
            return (
                <g>
                    {zero}
                    <text className="cmp-tick" x={diffX(0) + 6} y={cy + 4}>
                        equal
                    </text>
                </g>
            );
        }
        const winner = d > 0 ? pair[1] : pair[0];
        return (
            <g className={dimClass(hovered, winner.letter)}>
                {zero}
                <rect
                    x={Math.min(diffX(0), diffX(d))}
                    width={Math.max(1.5, Math.abs(diffX(d) - diffX(0)))}
                    y={cy - 6}
                    height={12}
                    fill={winner.colour}
                />
                <text className="cmp-value" x={d > 0 ? diffX(d) + 5 : diffX(d) - 5} y={cy + 4} textAnchor={d > 0 ? "start" : "end"}>
                    {d > 0 ? "+" : "−"}
                    {Math.abs(d).toFixed(1)} {winner.letter}
                </text>
            </g>
        );
    }
}
