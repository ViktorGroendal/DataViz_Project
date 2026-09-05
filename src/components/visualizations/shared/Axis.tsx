import * as d3 from "d3";
import { useEffect, useRef } from "react";

type Orientation = "top" | "right" | "bottom" | "left";

interface AxisProps<T extends d3.AxisDomain> {
    scale: d3.AxisScale<T>;
    orientation: Orientation;
    transform?: string;
    tickValues?: Iterable<T>;
    tickFormat?: (value: T, index: number) => string;
}

export function Axis<T extends d3.AxisDomain>({
    scale,
    orientation,
    transform,
    tickValues,
    tickFormat,
}: AxisProps<T>) {
    const ref = useRef<SVGGElement>(null);

    useEffect(() => {
        if (!ref.current) {
            return;
        }

        let axis: d3.Axis<T>;

        switch (orientation) {
            case "top":
                axis = d3.axisTop(scale);
                break;

            case "right":
                axis = d3.axisRight(scale);
                break;

            case "bottom":
                axis = d3.axisBottom(scale);
                break;

            case "left":
                axis = d3.axisLeft(scale);
                break;
        }

        if (tickValues) {
            axis.tickValues(tickValues);
        }

        if (tickFormat) {
            axis.tickFormat(tickFormat);
        }

        d3.select(ref.current).call(axis);
    }, [scale, orientation, tickValues, tickFormat]);

    return <g ref={ref} transform={transform} />;
}