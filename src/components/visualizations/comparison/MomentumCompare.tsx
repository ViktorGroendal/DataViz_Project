import * as d3 from "d3";
import type { Match } from "../../../types/Match";
import type { MomentumPoint } from "../../../types/MatchDetail";
import { useElementSize } from "../shared/useElementSize";
import { ChartLegend, LegendItem } from "../shared/ChartLegend";
import { BREWER } from "../shared/categoricalPalette";
import { dimClass, type CompareItem } from "./compareItems";
import { ItemMark } from "./ItemMark";

//Momentum of the compared matches as stacked horizon graphs, one row per
//match (Lecture09 s27): the momentum is cut into three bands of equal
//height, the away side's part (below zero) is mirrored up, and the bands
//are layered in one slim row, all rising from the same baseline, darker for
//the stronger band. Colour is the side, the same in every row: home teal,
//away brown (BrBG classes 9 / 10 / 11 and 3 / 2 / 1) - or, with a club put
//on top in the score rows, that club teal and its opponent brown, home or
//away. Every row shares one
//scale, so the same shade means the same momentum in every match.

export interface MomentumSeries {
    item: CompareItem;
    title: string;
    match: Match;
    momentum: MomentumPoint[];
}

interface Props {
    series: MomentumSeries[];
    //The club on top in the score rows (null = the home side), and its short name.
    topTeam: string | null;
    topName: string | null;
    hovered: string | null;
    onHover: (letter: string | null) => void;
}

//Same columns as the score rows, so the two sections line up.
const LEFT = 132 + 16 + 8;
const RIGHT = 22;
const ROW_H = 28;
const GAP = 10;
const BANDS = 3;
const HOME = [BREWER.homeTealLight, BREWER.homeTeal, BREWER.homeTealDark];
const AWAY = [BREWER.awayBrownLight, BREWER.awayBrown, BREWER.awayBrownDark];

export function MomentumCompare({ series, topTeam, topName, hovered, onHover }: Props) {
    const [ref, { width }] = useElementSize<HTMLDivElement>();
    const extent = d3.max(series.flatMap(s => s.momentum.map(p => Math.abs(p.value)))) || 1;
    const band = extent / BANDS;
    const x = d3.scaleLinear().domain([1, 90.5]).range([LEFT, Math.max(LEFT + 100, width - RIGHT)]);
    const ticks = [1, 15, 30, 45, 60, 75, 90];
    const rowH = ROW_H + GAP;
    const height = series.length * rowH + 16;

    return (
        <div ref={ref} className="cmp-chart">
            {width > 0 && (
                <svg width={width} height={height} role="img" aria-label="Momentum of each compared match as horizon graphs">
                    {series.map((s, r) => {
                        const { item } = s;
                        //The side drawn teal: home, or the chosen club wherever it played.
                        const tealSide: 1 | -1 = topTeam !== null && s.match.away.teamCode === topTeam ? -1 : 1;
                        const base = r * rowH + ROW_H;
                        //Band k of one side (home = 1, away = -1): the part of that side's momentum
                        //between k and k+1 band heights, drawn up from the baseline.
                        const bandHeight = (p: MomentumPoint, side: 1 | -1, k: number) =>
                            (Math.min(band, Math.max(0, side * p.value - k * band)) / band) * ROW_H;
                        const area = (side: 1 | -1, k: number) =>
                            d3
                                .area<MomentumPoint>()
                                .x(p => x(p.minute))
                                .y0(base)
                                .y1(p => base - bandHeight(p, side, k))
                                .curve(d3.curveMonotoneX)(s.momentum) ?? undefined;
                        //Top edge of the first band, only where that side has momentum.
                        const edge = (side: 1 | -1) =>
                            d3
                                .line<MomentumPoint>()
                                .defined(p => side * p.value > 0)
                                .x(p => x(p.minute))
                                .y(p => base - bandHeight(p, side, 0))
                                .curve(d3.curveMonotoneX)(s.momentum) ?? undefined;
                        return (
                            <g
                                key={item.letter}
                                className={dimClass(hovered, item.letter)}
                                onMouseEnter={() => onHover(item.letter)}
                                onMouseLeave={() => onHover(null)}
                            >
                                <ItemMark item={item} x={6} y={base - ROW_H / 2} size={70} />
                                <text className="cmp-row-title" x={16} y={base - ROW_H / 2} dy="0.35em">
                                    {s.title}
                                </text>
                                <rect x={x.range()[0]} y={base - ROW_H} width={x.range()[1] - x.range()[0]} height={ROW_H} fill="#f0efea" />
                                {d3.range(BANDS).map(k => (
                                    <g key={k}>
                                        <path d={area(tealSide, k)} fill={HOME[k]} />
                                        <path d={area(-tealSide as 1 | -1, k)} fill={AWAY[k]} />
                                    </g>
                                ))}
                                {/* The lightest band's edge, outlined in the next class for contrast. */}
                                <path d={edge(tealSide)} fill="none" stroke={HOME[1]} strokeWidth={0.8} />
                                <path d={edge(-tealSide as 1 | -1)} fill="none" stroke={AWAY[1]} strokeWidth={0.8} />
                            </g>
                        );
                    })}
                    <g className="cmp-axis">
                        {ticks.map(t => (
                            <text key={t} x={x(t)} y={series.length * rowH + 6} textAnchor="middle">
                                {t}′
                            </text>
                        ))}
                    </g>
                </svg>
            )}
            <ChartLegend>
                {(
                    [
                        [topName ?? "Home", HOME],
                        [topName ? "Opponent" : "Away", AWAY],
                    ] as const
                ).map(([label, colours]) => (
                    <LegendItem
                        key={label}
                        swatch={
                            <span className="cmp-ramp">
                                {colours.map(colour => (
                                    <i key={colour} style={{ background: colour }} />
                                ))}
                            </span>
                        }
                    >
                        {label}
                    </LegendItem>
                ))}
            </ChartLegend>
        </div>
    );
}
