import * as d3 from "d3";
import { useElementSize } from "../shared/useElementSize";
import { ChartLegend, LegendItem } from "../shared/ChartLegend";

//"This match in his season": one row per stat, every one of his matches of
//the season as a small grey dot at its raw value (beeswarm / strip plot,
//Reading03 p.9 and p.32: dots with similar values are spread up and down
//so none hides another; that spread carries no value). This match is the
//big dot in his colour with a dark ring (size + ring, not colour alone, set
//it apart from the grey dots), the thin dark tick is his median. Zero-based
//scales, raw match totals - no per-90 scaling - so a short substitute
//appearance sits low, as it should. A match without a value for a stat is
//left out of that row (never drawn as 0); the row says how many are shown.

export interface SeasonPoint {
    value: number;
    //Tooltip text, e.g. "GW12 vs ARS (A)".
    label: string;
}

export interface SeasonRow {
    label: string;
    decimals: number;
    //This match (null = not recorded).
    current: number | null;
    //His other matches of the season with this stat recorded.
    others: SeasonPoint[];
}

interface Props {
    rows: SeasonRow[];
    ink: string;
}

const LABEL_W = 168;
const VALUE_W = 150;
const ROW_H = 42;
const R = 3;

//Beeswarm placement: in x order, each dot takes the level nearest the
//baseline (0, +1, -1, +2, -2, ...) where it doesn't overlap a dot already
//placed; beyond the last level it overlaps rather than leaving the row.
function swarm(xs: number[], r: number, maxLevel: number): number[] {
    const order = xs.map((x, i) => ({ x, i })).sort((a, b) => a.x - b.x);
    const placed: { x: number; level: number }[] = [];
    const out = new Array<number>(xs.length).fill(0);
    const levels = [0, ...d3.range(1, maxLevel + 1).flatMap(l => [l, -l])];
    for (const { x, i } of order) {
        const near = placed.filter(p => x - p.x < r * 2);
        const level = levels.find(l => !near.some(p => p.level === l)) ?? 0;
        placed.push({ x, level });
        out[i] = level;
    }
    return out;
}

const fmt = (v: number, decimals: number) => v.toFixed(decimals);

export function PlayerSeasonStrips({ rows, ink }: Props) {
    const [ref, { width }] = useElementSize<HTMLDivElement>();
    const plotLeft = LABEL_W;
    const plotRight = Math.max(plotLeft + 120, width - VALUE_W - 34);
    const height = rows.length * ROW_H + 4;

    return (
        <div ref={ref} className="player-strips">
            {width > 0 && (
                <svg width={width} height={height} role="img" aria-label="This match against his other matches of the season, per stat">
                    {rows.map((row, r) => {
                        const cy = r * ROW_H + ROW_H / 2 + 2;
                        const values = row.others.map(p => p.value);
                        const max = Math.max(row.current ?? 0, d3.max(values) ?? 0);
                        const x = d3
                            .scaleLinear()
                            .domain([Math.min(0, d3.min(values) ?? 0, row.current ?? 0), max > 0 ? max : 1])
                            .nice(4)
                            .range([plotLeft, plotRight]);
                        const levels = swarm(values.map(v => x(v)), R, 2);
                        const median = d3.median(values);
                        const [lo, hi] = x.domain();
                        return (
                            <g key={row.label}>
                                {r > 0 && <line className="player-strips__rule" x1={0} x2={width} y1={r * ROW_H + 2} y2={r * ROW_H + 2} />}
                                <text className="player-strips__label" x={0} y={cy} dy="0.35em">
                                    {row.label}
                                </text>
                                <line className="player-strips__axis" x1={plotLeft} x2={plotRight} y1={cy} y2={cy} />
                                <text className="player-strips__tick" x={plotLeft - 8} y={cy} dy="0.35em" textAnchor="end">
                                    {fmt(lo, row.decimals)}
                                </text>
                                <text className="player-strips__tick" x={plotRight + 11} y={cy} dy="0.35em">
                                    {fmt(hi, row.decimals)}
                                </text>
                                {row.others.map((p, i) => (
                                    <circle key={i} cx={x(p.value)} cy={cy - levels[i] * (R * 2 + 0.5)} r={R} fill="#8a8984">
                                        <title>{`${p.label}: ${fmt(p.value, row.decimals)}`}</title>
                                    </circle>
                                ))}
                                {median !== undefined && (
                                    <line x1={x(median)} x2={x(median)} y1={cy - 9} y2={cy + 9} stroke="#0b0b0b" strokeWidth={1.5}>
                                        <title>{`His median: ${fmt(median, row.decimals)}`}</title>
                                    </line>
                                )}
                                {row.current !== null && (
                                    <circle cx={x(row.current)} cy={cy} r={7.5} fill="#fcfcfb" />
                                )}
                                {row.current !== null && (
                                    <circle cx={x(row.current)} cy={cy} r={5.5} fill={ink} stroke="#0b0b0b" strokeWidth={1.5}>
                                        <title>{`This match: ${fmt(row.current, row.decimals)}`}</title>
                                    </circle>
                                )}
                                <text className="player-strips__value" x={plotRight + 40} y={cy - 5}>
                                    <tspan fontWeight={700}>{row.current === null ? "–" : fmt(row.current, row.decimals)}</tspan>
                                    <tspan className="player-strips__muted">
                                        {median !== undefined ? ` · median ${fmt(median, row.decimals)}` : ""}
                                    </tspan>
                                </text>
                                <text className="player-strips__muted" x={plotRight + 40} y={cy + 10}>
                                    {row.others.length} other match{row.others.length === 1 ? "" : "es"}
                                </text>
                            </g>
                        );
                    })}
                </svg>
            )}
            <ChartLegend>
                <LegendItem
                    swatch={
                        <svg width={8} height={8} aria-hidden="true">
                            <circle cx={4} cy={4} r={R} fill="#8a8984" />
                        </svg>
                    }
                >
                    one of his other matches
                </LegendItem>
                <LegendItem
                    swatch={
                        <svg width={14} height={14} aria-hidden="true">
                            <circle cx={7} cy={7} r={5.5} fill={ink} stroke="#0b0b0b" strokeWidth={1.5} />
                        </svg>
                    }
                >
                    this match
                </LegendItem>
                <LegendItem
                    swatch={
                        <svg width={6} height={16} aria-hidden="true">
                            <line x1={3} x2={3} y1={1} y2={15} stroke="#0b0b0b" strokeWidth={1.5} />
                        </svg>
                    }
                >
                    his median
                </LegendItem>
            </ChartLegend>
        </div>
    );
}
