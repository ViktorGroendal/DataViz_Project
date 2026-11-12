import { LegendGroup, LegendItem } from "./ChartLegend";
import { MIN_RADIUS_XG, XG_KEY, ringRadius, xgRadius } from "./xgArea";

//Legend group for the shot-mark size: three reference circles, each
//labelled with its xG, drawn exactly like the marks (outer edge =
//xgRadius). Goes inside a ChartLegend.
export function XgSizeKey() {
    const big = xgRadius(XG_KEY[XG_KEY.length - 1]);
    return (
        <LegendGroup title="xG = circle area" hint={`Shots below ${MIN_RADIUS_XG.toFixed(2)} xG are drawn at the smallest size`}>
            {XG_KEY.map(xg => (
                <LegendItem
                    key={xg}
                    swatch={
                        <svg width={xgRadius(xg) * 2 + 2} height={big * 2 + 2} aria-hidden="true">
                            <circle cx={xgRadius(xg) + 1} cy={big + 1} r={ringRadius(xg, 1)} fill="none" stroke="#52514e" strokeWidth={1} />
                        </svg>
                    }
                >
                    {xg}
                </LegendItem>
            ))}
        </LegendGroup>
    );
}
