import type { ReactNode } from "react";
import "./ChartLegend.css";

//The one legend style used under every chart: a light frame holding groups
//of swatch + label items, so a key reads as part of its chart rather than
//as free text. Each group can have a short title ("xG = circle area");
//groups are separated by a thin rule. A longer explanation, where one is
//needed, goes in the group's tooltip (`hint`), not on screen.

export function ChartLegend({ children, align = "start" }: { children: ReactNode; align?: "start" | "center" }) {
    return (
        <div className={`chart-legend chart-legend--${align}`} role="group" aria-label="Legend">
            {children}
        </div>
    );
}

export function LegendGroup({
    title,
    hint,
    stacked = false,
    children,
}: {
    title?: string;
    hint?: string;
    //Items one under another instead of in a row.
    stacked?: boolean;
    children: ReactNode;
}) {
    return (
        <div className={`chart-legend__group${stacked ? " chart-legend__group--stacked" : ""}`} title={hint}>
            {title && <span className="chart-legend__title">{title}</span>}
            {children}
        </div>
    );
}

export function LegendItem({ swatch, children }: { swatch?: ReactNode; children: ReactNode }) {
    return (
        <span className="chart-legend__item">
            {swatch}
            <span>{children}</span>
        </span>
    );
}
