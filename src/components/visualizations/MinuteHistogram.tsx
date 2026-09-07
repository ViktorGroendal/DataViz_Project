import * as d3 from "d3";
import { binMinutes, type BinType } from "../../types/MinuteBin";
import type { FullMinuteStats } from "../../types/MinuteStats";

interface Props {
    stats: FullMinuteStats;
    binSize: number;
    binType: BinType;
}

export function MinuteHistogram({
    stats,
    binSize,
    binType,
}: Props) {
    const width = 1200;
    const height = 500;

    const margin = {
        top: 30,
        right: 30,
        bottom: 60,
        left: 60,
    };

    const bins = binMinutes(stats, binSize, binType);

    const xScale = d3
        .scaleBand()
        .domain(bins.map((bin) => bin.label))
        .range([margin.left, width - margin.right])
        .padding(0.08);

    const maxAmount =
        d3.max(bins, (bin) => bin.amount) ?? 0;

    const yScale = d3
        .scaleLinear()
        .domain([0, maxAmount])
        .nice()
        .range([
            height - margin.bottom,
            margin.top,
        ]);

    return (
        <svg
            width={width}
            height={height}
            viewBox={`0 0 ${width} ${height}`}
        >
            {yScale.ticks(5).map(tick => (
                <g key={tick}>
                    <line
                        x1={margin.left}
                        x2={width - margin.right}
                        y1={yScale(tick)}
                        y2={yScale(tick)}
                        stroke="currentColor"
                        opacity={0.1}
                    />

                    <text
                        x={margin.left - 10}
                        y={yScale(tick)}
                        textAnchor="end"
                        dominantBaseline="middle"
                        fontSize={12}
                    >
                        {tick}
                    </text>
                </g>
            ))}
            {bins.map((bin) => {
                const x = xScale(bin.label);

                if (x === undefined) {
                    return null;
                }

                return (
                    <rect
                        key={bin.label}
                        x={x}
                        y={yScale(bin.amount)}
                        width={xScale.bandwidth()}
                        height={
                            height -
                            margin.bottom -
                            yScale(bin.amount)
                        }
                    />
                );
            })}
            {bins.map(bin => {
                const x = xScale(bin.label);

                if (x === undefined) {
                    return null;
                }

                return (
                    <text
                        key={bin.label}
                        x={x + xScale.bandwidth() / 2}
                        y={height - margin.bottom + 22}
                        textAnchor="middle"
                        fontSize={12}
                    >
                        {bin.label}
                    </text>
                );
            })}
            <text
                x={width / 2}
                y={height - 10}
                textAnchor="middle"
                fontSize={13}
            >
                Match minute
            </text>

            <text
                transform={`translate(18, ${height / 2}) rotate(-90)`}
                textAnchor="middle"
                fontSize={13}
            >
                {binType === "Goal"
                    ? "Goals"
                    : binType === "Shot"
                    ? "Shots"
                    : "xG"}
            </text>
        </svg>
    ); 
}