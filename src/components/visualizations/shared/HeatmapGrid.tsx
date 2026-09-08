export interface HeatmapCell {
    row: number;
    col: number;
    value: number;
}

interface Props {
    // counts[row][col], ascending cartesian order (row 0 = lowest value on
    // the y-domain that was binned).
    counts: number[][];
    colorScale: (value: number) => string;
    x: number;
    y: number;
    width: number;
    height: number;
    // Which end of the data rows renders at the top of the box. "bottom"
    // (default) puts row 0 at the visual bottom, i.e. a normal cartesian
    // y-axis (use this for a quantity like goal height, where "up" should
    // mean a bigger value). "top" puts row 0 at the visual top instead,
    // i.e. reads like a table (use this for something like a club x
    // matchweek grid, which has no "up = more" meaning).
    originY?: "top" | "bottom";
    cellOpacity?: number;
    cellStroke?: string;
    formatValue?: (value: number) => string;
    // The currently-hovered cell (by data row/col, not visual position),
    // if the caller wants it outlined.
    highlightedCell?: { row: number; col: number } | null;
    // Fires on hover/move over a cell with its data row/col/value, and
    // with null when the pointer leaves. The caller owns what a tooltip
    // looks like -- this component only reports which cell and where the
    // pointer is (via the event), so it stays reusable for any heatmap.
    onCellHover?: (
        cell: HeatmapCell | null,
        event: React.MouseEvent<SVGRectElement> | null
    ) => void;
}

// Generic grid-of-coloured-cells renderer: bins/values in, coloured <rect>s
// out. Deliberately knows nothing about goals or pitches -- it's the same
// building block a pitch-density grid map, or any other quantitative
// heatmap, can reuse.
export function HeatmapGrid({
    counts,
    colorScale,
    x,
    y,
    width,
    height,
    originY = "bottom",
    cellOpacity = 1,
    cellStroke = "none",
    formatValue,
    highlightedCell = null,
    onCellHover,
}: Props) {
    const rows = counts.length;
    const cols = rows > 0 ? counts[0].length : 0;

    if (rows === 0 || cols === 0) {
        return null;
    }

    const cellWidth = width / cols;
    const cellHeight = height / rows;

    return (
        <g>
            {counts.map((rowValues, rowIndex) => {
                const visualRow =
                    originY === "bottom" ? rows - 1 - rowIndex : rowIndex;

                return rowValues.map((value, colIndex) => {
                    const cellX = x + colIndex * cellWidth;
                    const cellY = y + visualRow * cellHeight;

                    const isHighlighted =
                        highlightedCell?.row === rowIndex &&
                        highlightedCell?.col === colIndex;

                    return (
                        <g key={`${rowIndex}-${colIndex}`}>
                            <rect
                                x={cellX}
                                y={cellY}
                                width={cellWidth}
                                height={cellHeight}
                                fill={colorScale(value)}
                                fillOpacity={cellOpacity}
                                stroke={isHighlighted ? "#ffffff" : cellStroke}
                                strokeWidth={isHighlighted ? 2 : 0.5}
                                onMouseEnter={event =>
                                    onCellHover?.(
                                        { row: rowIndex, col: colIndex, value },
                                        event
                                    )
                                }
                                onMouseMove={event =>
                                    onCellHover?.(
                                        { row: rowIndex, col: colIndex, value },
                                        event
                                    )
                                }
                                onMouseLeave={() => onCellHover?.(null, null)}
                            />

                            {formatValue && (
                                <text
                                    x={cellX + cellWidth / 2}
                                    y={cellY + cellHeight / 2}
                                    textAnchor="middle"
                                    dominantBaseline="middle"
                                    fontSize={Math.min(cellWidth, cellHeight) * 0.28}
                                    pointerEvents="none"
                                >
                                    {formatValue(value)}
                                </text>
                            )}
                        </g>
                    );
                });
            })}
        </g>
    );
}
