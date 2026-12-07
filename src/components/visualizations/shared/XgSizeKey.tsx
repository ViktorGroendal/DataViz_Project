import { LegendGroup } from "./ChartLegend";
import { MIN_RADIUS_XG, XG_KEY, ringRadius, xgRadius } from "./xgArea";

//Legend group for the shot-mark size: the reference circles nested and
//standing on one baseline, the largest xG labelled at the top right and the
//smallest at the bottom right, so the growth of the circle AREA reads
//directly while the key stays only one circle tall. Each circle is drawn
//exactly like a mark (outer edge = xgRadius). Goes inside a ChartLegend.
const LABEL_W = 30;

export function XgSizeKey() {
    const smallest = XG_KEY[0];
    const largest = XG_KEY[XG_KEY.length - 1];
    const big = xgRadius(largest);
    const circles = Math.ceil(big * 2 + 2);
    const height = circles;
    const bottom = height - 1;
    return (
        <LegendGroup title="xG" hint={`Shots below ${MIN_RADIUS_XG.toFixed(3)} xG are drawn at the smallest size`}>
            <svg width={circles + LABEL_W} height={height} role="img" aria-label={`Circle sizes for xG ${XG_KEY.join(", ")}`}>
                {[...XG_KEY].reverse().map(xg => (
                    <circle key={xg} cx={circles / 2} cy={bottom - xgRadius(xg)} r={ringRadius(xg, 1)} fill="none" stroke="#52514e" strokeWidth={1}>
                        <title>{`xG ${xg}`}</title>
                    </circle>
                ))}
                <text x={circles + 4} y={9} fontSize={11} fill="#52514e">
                    {largest}
                </text>
                <text x={circles + 4} y={bottom} fontSize={11} fill="#52514e">
                    {smallest}
                </text>
            </svg>
        </LegendGroup>
    );
}
