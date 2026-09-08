import * as d3 from "d3";

// A perceptually-uniform, colourblind-safe sequential scale for "how much
// of something happened here" style quantities (goal density, shot
// density, etc). Inferno/magma read as "heat" and don't blend into a green
// pitch or rely on red-green contrast, unlike plain viridis or a diverging
// red-blue scale -- see project notes for the full reasoning. Shared so
// every heatmap in the app uses the same colour language.
export function infernoScale(maxValue: number) {
    return d3.scaleSequential(d3.interpolateInferno).domain([0, maxValue || 1]);
}
