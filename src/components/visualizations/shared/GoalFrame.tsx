interface Props {
    x: number;
    y: number;
    width: number;
    height: number;
    strokeWidth?: number;
    stroke?: string;
}

// Draws the goal frame (two posts + crossbar, plus a faint ground line) as
// an outline over the box [x, y, width, height]. Reusable as the backdrop
// for any goal-mouth visualisation -- a heatmap grid, a scatter of shot
// locations, etc -- not just this heatmap.
export function GoalFrame({
    x,
    y,
    width,
    height,
    strokeWidth = 4,
    stroke = "#cacaca",
}: Props) {
    return (
        <g pointerEvents="none">
            <line
                x1={x}
                x2={x + width}
                y1={y + height}
                y2={y + height}
                stroke={stroke}
                strokeWidth={strokeWidth / 2}
                strokeDasharray="6 4"
                opacity={0.5}
            />

            <path
                d={`
                    M ${x} ${y + height}
                    L ${x} ${y}
                    L ${x + width} ${y}
                    L ${x + width} ${y + height}
                `}
                fill="none"
                stroke={stroke}
                strokeWidth={strokeWidth}
                strokeLinejoin="round"
            />
        </g>
    );
}
