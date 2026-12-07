import * as d3 from "d3";
import { useElementSize } from "../shared/useElementSize";
import { ChartLegend, LegendItem } from "../shared/ChartLegend";

//"This match in his season": one row per stat, every one of his matches of
//the season as a small grey dot at its raw value (beeswarm / strip plot,
//Reading03 p.9 and p.32: dots with similar values are spread up and down
//so none hides another; that spread carries no value). This match is the
//big dot in his colour with a dark ring (size + ring, not colour alone, set
//it apart from the grey dots); his median is a solid line and his mean a
//dashed one, both in his colour. Every match is drawn: a row is as tall as
//its swarm needs, so no dot is hidden. Zero-based scales, raw match totals -
//no per-90 scaling - so a short substitute appearance sits low, as it
//should. A match without a value for a stat is left out of that row (never
//drawn as 0).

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
const RIGHT_W = 40;
const R = 3;
//Vertical distance between two levels of the swarm.
const STEP = R * 2 + 0.5;
const MIN_HALF = 14;

//Beeswarm placement: in x order, each dot takes the level nearest the
//baseline (0, +1, -1, +2, -2, ...) where it doesn't overlap a dot already
//placed. There is no limit on the levels, so no dot ever hides another.
function swarm(xs: number[], r: number): number[] {
    const order = xs.map((x, i) => ({ x, i })).sort((a, b) => a.x - b.x);
    const placed: { x: number; level: number }[] = [];
    const out = new Array<number>(xs.length).fill(0);
    for (const { x, i } of order) {
        const near = placed.filter(p => x - p.x < r * 2);
        let level = 0;
        for (let l = 1; near.some(p => p.level === level); l++) {
            level = l % 2 === 1 ? (l + 1) / 2 : -l / 2;
        }
        placed.push({ x, level });
        out[i] = level;
    }
    return out;
}

//Counts (whole numbers) take only a few values, so a swarm would pile them
//up into tall columns. Instead each value gets its own area - half-way to
//the next value on either side - and its matches are packed into a round
//cluster there (hexagonal packing, nearest the value first). When this
//match has the same value, the cluster leaves a hole in the middle for its
//big dot, so no grey dot hides under it. Returns each dot's position.
function clusters(values: number[], x: d3.ScaleLinear<number, number>, cy: number, current: number | null): { cx: number; cy: number }[] {
    const across = R * 2 + 0.6;
    const down = across * 0.866;
    const bandHalf = Math.max(R, Math.abs(x(1) - x(0)) / 2 - 1.5);
    const columns = Math.floor((bandHalf * 2) / across) + 1;
    const out = new Array<{ cx: number; cy: number }>(values.length);
    const byValue = d3.group(values.map((value, i) => ({ value, i })), d => d.value);
    for (const [value, members] of byValue) {
        const hole = current === value ? 7.5 + R + 0.5 : 0;
        const rows = Math.ceil(members.length / columns) + 4;
        const slots: { dx: number; dy: number; d: number }[] = [];
        for (let j = -rows; j <= rows; j++) {
            for (let i = -columns; i <= columns; i++) {
                const dx = i * across + (Math.abs(j) % 2 === 1 ? across / 2 : 0);
                const dy = j * down;
                const d = Math.hypot(dx, dy);
                if (Math.abs(dx) <= bandHalf && d >= hole) {
                    slots.push({ dx, dy, d });
                }
            }
        }
        slots.sort((a, b) => a.d - b.d || a.dy - b.dy || a.dx - b.dx);
        members.forEach((member, k) => {
            const slot = slots[k];
            out[member.i] = { cx: x(value) + slot.dx, cy: cy + slot.dy };
        });
    }
    return out;
}

const fmt = (v: number, decimals: number) => v.toFixed(decimals);

export function PlayerSeasonStrips({ rows, ink }: Props) {
    const [ref, { width }] = useElementSize<HTMLDivElement>();
    const plotLeft = LABEL_W;
    const plotRight = Math.max(plotLeft + 120, width - RIGHT_W);

    //Lay out every row first: its scale, its swarm and how tall it must be.
    const sized = rows.map(row => {
        const values = row.others.map(p => p.value);
        const max = Math.max(row.current ?? 0, d3.max(values) ?? 0);
        const x = d3
            .scaleLinear()
            .domain([Math.min(0, d3.min(values) ?? 0, row.current ?? 0), max > 0 ? max : 1])
            .nice(4)
            .range([plotLeft, plotRight]);
        //Counts: clusters per value; anything else (xG, xA): a beeswarm.
        const positions =
            row.decimals === 0
                ? clusters(values, x, 0, row.current)
                : swarm(values.map(v => x(v)), R).map((level, i) => ({ cx: x(values[i]), cy: -level * STEP }));
        const reach = d3.max(positions, p => Math.abs(p.cy)) ?? 0;
        const half = Math.max(MIN_HALF, reach + R + 4);
        return { row, x, positions, half };
    });
    //Each row starts where the rows above it end.
    const tops = sized.map((_, i) => 2 + d3.sum(sized.slice(0, i), entry => entry.half * 2));
    const layout = sized.map((entry, i) => ({ ...entry, top: tops[i], cy: tops[i] + entry.half }));
    const height = 2 + d3.sum(sized, entry => entry.half * 2) + 2;

    return (
        <div ref={ref} className="player-strips">
            {width > 0 && (
                <svg width={width} height={height} role="img" aria-label="This match against his other matches of the season, per stat">
                    {layout.map(({ row, x, positions, half, top: rowTop, cy }, r) => {
                        const values = row.others.map(p => p.value);
                        const median = d3.median(values);
                        const mean = d3.mean(values);
                        const [lo, hi] = x.domain();
                        const markHalf = Math.max(9, half - 4);
                        return (
                            <g key={row.label}>
                                {r > 0 && <line className="player-strips__rule" x1={0} x2={width} y1={rowTop} y2={rowTop} />}
                                <text className="player-strips__label" x={0} y={cy} dy="0.35em">
                                    {row.label}
                                </text>
                                <line className="player-strips__axis" x1={plotLeft} x2={plotRight} y1={cy} y2={cy} />
                                <text className="player-strips__tick" x={plotLeft - 8} y={cy} dy="0.35em" textAnchor="end">
                                    {fmt(lo, row.decimals)}
                                </text>
                                <text className="player-strips__tick" x={plotRight + 8} y={cy} dy="0.35em">
                                    {fmt(hi, row.decimals)}
                                </text>
                                {row.others.map((p, i) => (
                                    <circle key={i} cx={positions[i].cx} cy={cy + positions[i].cy} r={R} fill="#8a8984">
                                        <title>{`${p.label}: ${fmt(p.value, row.decimals)}`}</title>
                                    </circle>
                                ))}
                                {median !== undefined && (
                                    <line x1={x(median)} x2={x(median)} y1={cy - markHalf} y2={cy + markHalf} stroke={ink} strokeWidth={2.5}>
                                        <title>{`Median: ${fmt(median, row.decimals)}`}</title>
                                    </line>
                                )}
                                {mean !== undefined && (
                                    <line
                                        x1={x(mean)}
                                        x2={x(mean)}
                                        y1={cy - markHalf}
                                        y2={cy + markHalf}
                                        stroke={ink}
                                        strokeWidth={2.5}
                                        strokeDasharray="3 2"
                                    >
                                        <title>{`Mean: ${fmt(mean, row.decimals + 1)}`}</title>
                                    </line>
                                )}
                                {row.current !== null && <circle cx={x(row.current)} cy={cy} r={7.5} fill="#fcfcfb" />}
                                {row.current !== null && (
                                    <circle cx={x(row.current)} cy={cy} r={5.5} fill={ink} stroke="#0b0b0b" strokeWidth={1.5}>
                                        <title>{`This match: ${fmt(row.current, row.decimals)}`}</title>
                                    </circle>
                                )}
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
                    Match
                </LegendItem>
                <LegendItem
                    swatch={
                        <svg width={14} height={14} aria-hidden="true">
                            <circle cx={7} cy={7} r={5.5} fill={ink} stroke="#0b0b0b" strokeWidth={1.5} />
                        </svg>
                    }
                >
                    This match
                </LegendItem>
                <LegendItem
                    swatch={
                        <svg width={6} height={16} aria-hidden="true">
                            <line x1={3} x2={3} y1={1} y2={15} stroke={ink} strokeWidth={2.5} />
                        </svg>
                    }
                >
                    Median
                </LegendItem>
                <LegendItem
                    swatch={
                        <svg width={6} height={16} aria-hidden="true">
                            <line x1={3} x2={3} y1={1} y2={15} stroke={ink} strokeWidth={2.5} strokeDasharray="3 2" />
                        </svg>
                    }
                >
                    Mean
                </LegendItem>
            </ChartLegend>
        </div>
    );
}
