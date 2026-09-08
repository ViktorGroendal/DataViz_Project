import * as d3 from "d3";
import { Axis } from "./Axis";

interface Props {
    colorScale: (value: number) => string;
    domain: [number, number];
    x: number;
    y: number;
    width: number;
    height: number;
    label?: string;
    // Unique per legend on the page -- used to namespace the SVG gradient
    // def so multiple legends don't clobber each other.
    id: string;
}

// A horizontal gradient colour-bar with its axis numbers below the bar,
// for any sequential-scale heatmap -- pairs with HeatmapGrid but doesn't
// depend on it, so it can legend any colour-by-quantity chart.
export function ColorLegend({
    colorScale,
    domain,
    x,
    y,
    width,
    height,
    label,
    id,
}: Props) {
    const [domainMin, domainMax] = domain;

    const stops = d3.range(0, 1.0001, 0.1).map(t => ({
        offset: `${t * 100}%`,
        color: colorScale(domainMin + t * (domainMax - domainMin)),
    }));

    const axisScale = d3
        .scaleLinear()
        .domain([domainMin, domainMax])
        .range([0, width]);

    const gradientId = `heatmap-legend-gradient-${id}`;

    return (
        <g transform={`translate(${x}, ${y})`}>
            <defs>
                <linearGradient id={gradientId} x1="0%" x2="100%" y1="0%" y2="0%">
                    {stops.map(stop => (
                        <stop key={stop.offset} offset={stop.offset} stopColor={stop.color} />
                    ))}
                </linearGradient>
            </defs>

            <rect width={width} height={height} fill={`url(#${gradientId})`} />

            <Axis
                scale={axisScale}
                orientation="bottom"
                transform={`translate(0, ${height})`}
                tickFormat={value => `${value}`}
            />

            {label && (
                <text x={width / 2} y={height + 34} textAnchor="middle" fontSize={12}>
                    {label}
                </text>
            )}
        </g>
    );
}
