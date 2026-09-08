import { useState } from "react";
import type { FullGoalStats } from "../../types/GoalStats";
import {
    GOAL_Y_DOMAIN,
    GOAL_Z_DOMAIN,
    GOAL_WIDTH_M,
    GOAL_HEIGHT_M,
    GOAL_ASPECT_RATIO,
} from "./shared/goalDimensions";
import { binPointsToGrid } from "./shared/binPointsToGrid";
import { infernoScale } from "./shared/colorScales";
import { GoalFrame } from "./shared/GoalFrame";
import { HeatmapGrid, type HeatmapCell } from "./shared/HeatmapGrid";
import { ColorLegend } from "./shared/ColorLegend";
import { HorizontalDimension, VerticalDimension } from "./shared/DimensionLine";

interface Props {
    stats: FullGoalStats;
    cols: number;
    rows: number;
}

// Vertical space reserved above the frame, top to bottom: a little
// breathing room, the width label ("7.32 m", sitting above its dimension
// line -- same side as the height label sits relative to its own line),
// the dimension line itself, then the gap down to the frame.
const TOP_PADDING = 4;
const WIDTH_LABEL_HEIGHT = 16;
const LABEL_TO_WIDTH_DIM_GAP = 10;
const WIDTH_DIM_TO_FRAME_GAP = 12;

// Vertical space reserved below the frame: gap to the legend, the legend
// bar itself, its axis numbers underneath, and its caption.
const FRAME_TO_LEGEND_GAP = 20;
const LEGEND_BAR_HEIGHT = 12;
const LEGEND_AXIS_HEIGHT = 18;
const LEGEND_LABEL_HEIGHT = 20;

// Bins goal_mouth_y/goal_mouth_z into a cols x rows grid over the goal
// frame and colours each cell by how many goals landed there. Hovering a
// cell shows exactly how many goals it holds, and the frame is annotated
// with the real 7.32m x 2.44m goal dimensions so the drawing's scale is
// self-evident rather than something you have to take on faith.
export function GoalHeatmap({ stats, cols, rows }: Props) {
    const [hoveredCell, setHoveredCell] = useState<HeatmapCell | null>(null);
    const [pointerPosition, setPointerPosition] =
        useState<{ x: number; y: number } | null>(null);

    const width = 700;

    const margin = {
        top:
            TOP_PADDING +
            WIDTH_LABEL_HEIGHT +
            LABEL_TO_WIDTH_DIM_GAP +
            WIDTH_DIM_TO_FRAME_GAP,
        right: 20,
        left: 64,
        bottom:
            FRAME_TO_LEGEND_GAP +
            LEGEND_BAR_HEIGHT +
            LEGEND_AXIS_HEIGHT +
            LEGEND_LABEL_HEIGHT,
    };

    const frameX = margin.left;
    const frameY = margin.top;
    const frameWidth = width - margin.left - margin.right;
    // Height is derived from width via the goal's true aspect ratio, not
    // chosen independently, so the drawn goal is always exactly 3:1.
    const frameHeight = frameWidth / GOAL_ASPECT_RATIO;

    const height = margin.top + frameHeight + margin.bottom;

    const points = stats.rows.map(goal => ({
        x: goal.goalMouthY,
        y: goal.goalMouthZ,
    }));

    const grid = binPointsToGrid(
        points,
        GOAL_Y_DOMAIN,
        GOAL_Z_DOMAIN,
        cols,
        rows
    );

    const colorScale = infernoScale(grid.max);

    // The width dimension line sits below its label and above the frame.
    const widthDimY = TOP_PADDING + WIDTH_LABEL_HEIGHT + LABEL_TO_WIDTH_DIM_GAP;
    const legendY = frameY + frameHeight + FRAME_TO_LEGEND_GAP;

    function handleCellHover(
        cell: HeatmapCell | null,
        event: React.MouseEvent<SVGRectElement> | null
    ) {
        setHoveredCell(cell);
        setPointerPosition(event ? { x: event.clientX, y: event.clientY } : null);
    }

    return (
        <>
            <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
                <HorizontalDimension
                    x1={frameX}
                    x2={frameX + frameWidth}
                    y={widthDimY}
                    label={`${GOAL_WIDTH_M} m`}
                    gap={LABEL_TO_WIDTH_DIM_GAP}
                />

                <HeatmapGrid
                    counts={grid.counts}
                    colorScale={colorScale}
                    x={frameX}
                    y={frameY}
                    width={frameWidth}
                    height={frameHeight}
                    originY="bottom"
                    cellOpacity={0.9}
                    cellStroke="#ffffff"
                    highlightedCell={hoveredCell}
                    onCellHover={handleCellHover}
                />

                <GoalFrame
                    x={frameX}
                    y={frameY}
                    width={frameWidth}
                    height={frameHeight}
                />

                <VerticalDimension
                    x={frameX - 14}
                    y1={frameY}
                    y2={frameY + frameHeight}
                    label={`${GOAL_HEIGHT_M} m`}
                />

                <ColorLegend
                    id="goal-heatmap"
                    colorScale={colorScale}
                    domain={[0, grid.max || 1]}
                    x={frameX}
                    y={legendY}
                    width={160}
                    height={LEGEND_BAR_HEIGHT}
                    label="Goals"
                />
            </svg>

            {hoveredCell && pointerPosition && (
                <div
                    style={{
                        position: "fixed",
                        left: pointerPosition.x + 14,
                        top: pointerPosition.y + 14,
                        background: "#1f1f1f",
                        color: "#fff",
                        borderRadius: 6,
                        padding: "6px 10px",
                        fontSize: 12,
                        lineHeight: 1.4,
                        pointerEvents: "none",
                        zIndex: 20,
                        boxShadow: "0 2px 8px rgba(0, 0, 0, 0.35)",
                    }}
                >
                    <div style={{ fontWeight: 600 }}>
                        {hoveredCell.value} {hoveredCell.value === 1 ? "goal" : "goals"}
                    </div>
                </div>
            )}
        </>
    );
}
