import { MIN_RADIUS_XG, XG_KEY, ringRadius, xgRadius } from "./xgArea";

//Legend for the shot-mark size: three reference circles, each labelled
//with its xG, drawn exactly like the marks (outer edge = xgRadius).
export function XgSizeKey() {
    return (
        <span className="xg-key">
            <span>xG = circle area</span>
            {XG_KEY.map(xg => (
                <span key={xg} className="xg-key__item">
                    <svg width={xgRadius(xg) * 2 + 2} height={xgRadius(XG_KEY[XG_KEY.length - 1]) * 2 + 2} aria-hidden="true">
                        <circle
                            cx={xgRadius(xg) + 1}
                            cy={xgRadius(XG_KEY[XG_KEY.length - 1]) + 1}
                            r={ringRadius(xg, 1)}
                            fill="none"
                            stroke="#52514e"
                            strokeWidth={1}
                        />
                    </svg>
                    {xg}
                </span>
            ))}
            <span className="xg-key__note">below {MIN_RADIUS_XG.toFixed(2)}: smallest size</span>
        </span>
    );
}
