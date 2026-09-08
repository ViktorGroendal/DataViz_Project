interface CommonProps {
    label: string;
    tickLength?: number;
    stroke?: string;
    fontSize?: number;
    gap?: number;
}

interface HorizontalProps extends CommonProps {
    x1: number;
    x2: number;
    y: number;
}

// A "|<--- 7.32 m --->|" style dimension line along a horizontal span, for
// confirming a chart is drawn to a real-world scale. The label sits above
// the line (on the side away from whatever's being measured), matching
// VerticalDimension's label placement. Generic/reusable for anything with
// a real physical size worth calling out (a goal, a pitch, ...), not just
// this heatmap.
export function HorizontalDimension({
    x1,
    x2,
    y,
    label,
    tickLength = 8,
    stroke = "#666",
    fontSize = 11,
    gap = 10,
}: HorizontalProps) {
    const midX = (x1 + x2) / 2;

    return (
        <g stroke={stroke} strokeWidth={1} fill="none">
            <line x1={x1} y1={y} x2={x2} y2={y} />
            <line x1={x1} y1={y - tickLength / 2} x2={x1} y2={y + tickLength / 2} />
            <line x1={x2} y1={y - tickLength / 2} x2={x2} y2={y + tickLength / 2} />

            <text
                x={midX}
                y={y - gap}
                fill={stroke}
                stroke="none"
                fontSize={fontSize}
                textAnchor="middle"
            >
                {label}
            </text>
        </g>
    );
}

interface VerticalProps extends CommonProps {
    y1: number;
    y2: number;
    x: number;
}

// Same idea, running along a vertical span, with the label rotated
// alongside it and placed on the outer side of the line.
export function VerticalDimension({
    y1,
    y2,
    x,
    label,
    tickLength = 8,
    stroke = "#666",
    fontSize = 11,
    gap = 10,
}: VerticalProps) {
    const midY = (y1 + y2) / 2;
    const labelX = x - gap;

    return (
        <g stroke={stroke} strokeWidth={1} fill="none">
            <line x1={x} y1={y1} x2={x} y2={y2} />
            <line x1={x - tickLength / 2} y1={y1} x2={x + tickLength / 2} y2={y1} />
            <line x1={x - tickLength / 2} y1={y2} x2={x + tickLength / 2} y2={y2} />

            <text
                x={labelX}
                y={midY}
                fill={stroke}
                stroke="none"
                fontSize={fontSize}
                textAnchor="middle"
                dominantBaseline="middle"
                transform={`rotate(-90, ${labelX}, ${midY})`}
            >
                {label}
            </text>
        </g>
    );
}
