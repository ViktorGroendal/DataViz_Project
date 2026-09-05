import * as d3 from "d3";

interface HorizontalGridProps {
    scale: d3.ScaleLinear<number, number>;
    values: number[];
    x1: number;
    x2: number;
}

export function HorizontalGrid({
    scale,
    values,
    x1,
    x2,
}: HorizontalGridProps) {
    return (
        <g>
            {values.map(value => (
                <line
                    key={value}
                    x1={x1}
                    x2={x2}
                    y1={scale(value)}
                    y2={scale(value)}
                    stroke="#ddd"
                    strokeWidth={0.2}
                />
            ))}
        </g>
    );
}