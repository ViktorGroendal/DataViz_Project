import { ChartLegend, LegendItem } from "../shared/ChartLegend";
import { CONTEXT_LIGHT, dimClass, symbolPath, type CompareItem } from "./compareItems";
import { ItemMark } from "./ItemMark";
import { fmt, type StatDef } from "./performanceStats";

//Profile: a matrix chart (Reading03), one row per stat and one column per
//compared performance. The mark's AREA is the share of his position's
//performances he is above (Reading03 p.8: size the area), inside a light
//outline of the full size (100 %), so every stat reads on the same 0-100
//scale and the whole profile is seen at once. The exact value and share are
//in the tooltip; the percentage is printed next to the mark.

export interface ProfileColumn {
    item: CompareItem;
    name: string;
    //"midfielders"
    peers: string;
    values: (number | null)[];
    shares: (number | null)[];
}

interface Props {
    groups: [string, StatDef[]][];
    columns: ProfileColumn[];
    hovered: string | null;
    onHover: (letter: string | null) => void;
}

const LABEL_W = 190;
const COL_W = 120;
const ROW_H = 26;
const HEAD_H = 40;
const GROUP_GAP = 10;
//Mark area at 100 % (px²).
const FULL = 400;

export function ProfileMatrix({ groups, columns, hovered, onHover }: Props) {
    const stats = groups.flatMap(([, defs]) => defs);
    const groupOf = groups.flatMap(([, defs], g) => defs.map(() => g));
    const rowY = (i: number) => HEAD_H + i * ROW_H + groupOf[i] * GROUP_GAP + ROW_H / 2;
    const width = LABEL_W + columns.length * COL_W;
    const height = rowY(stats.length - 1) + ROW_H / 2 + 4;
    return (
        <div className="cmp-chart">
            <ChartLegend>
                <LegendItem
                    swatch={
                        <svg width={26} height={20} aria-hidden="true">
                            <path d={symbolPath("circle", FULL)} transform="translate(13,10)" fill="none" stroke={CONTEXT_LIGHT} strokeWidth={1.2} />
                            <path d={symbolPath("circle", FULL * 0.4)} transform="translate(13,10)" fill="#52514e" />
                        </svg>
                    }
                >
                    Area = % of his position below him
                </LegendItem>
            </ChartLegend>
            <svg width={width} height={height} role="img" aria-label="Each compared performance's stats as a share of his position">
                {columns.map((column, c) => {
                    const cx = LABEL_W + c * COL_W + COL_W / 2 - 14;
                    return (
                        <g
                            key={column.item.letter}
                            className={dimClass(hovered, column.item.letter)}
                            onMouseEnter={() => onHover(column.item.letter)}
                            onMouseLeave={() => onHover(null)}
                        >
                            <ItemMark item={column.item} x={cx - 4 - column.name.length * 3.2} y={12} size={60} />
                            <text className="cmp-row-title" x={cx + 4 - column.name.length * 3.2} y={12} dy="0.35em">
                                {column.name}
                            </text>
                            <text className="cmp-tick" x={cx} y={29} textAnchor="middle">
                                vs {column.peers}
                            </text>
                            {stats.map((def, i) => {
                                const share = column.shares[i];
                                const value = column.values[i];
                                const y = rowY(i);
                                const title =
                                    value === null || share === null
                                        ? `${column.name}: ${def.label} not recorded`
                                        : `${column.name}: ${def.label} ${fmt(value, def.decimals)} · above ${Math.round(share * 100)}% of ${column.peers}`;
                                return (
                                    <g key={def.key}>
                                        <title>{title}</title>
                                        <path d={symbolPath(column.item.shape, FULL)} transform={`translate(${cx},${y})`} fill="#fcfcfb" stroke={CONTEXT_LIGHT} strokeWidth={1.2} />
                                        {share !== null && share > 0 && (
                                            <path d={symbolPath(column.item.shape, FULL * share)} transform={`translate(${cx},${y})`} fill={column.item.colour} />
                                        )}
                                        <text className="cmp-tick" x={cx + 17} y={y} dy="0.35em">
                                            {share === null ? "–" : `${Math.round(share * 100)}%`}
                                        </text>
                                    </g>
                                );
                            })}
                        </g>
                    );
                })}
                {stats.map((def, i) => (
                    <text key={def.key} className="cmp-stat" x={0} y={rowY(i)} dy="0.35em">
                        {def.label}
                    </text>
                ))}
                {groups.slice(1).map(([name], g) => {
                    const first = groups.slice(0, g + 1).reduce((n, [, defs]) => n + defs.length, 0);
                    const y = rowY(first) - ROW_H / 2 - GROUP_GAP / 2;
                    return <line key={name} className="cmp-rule" x1={0} x2={width} y1={y} y2={y} />;
                })}
            </svg>
        </div>
    );
}
