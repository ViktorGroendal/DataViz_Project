import * as d3 from "d3";

//Shared horizontal layout for every Overview chart that runs along the
//gameweek axis (PositionChart and FormGrid, stacked in the same column).
//Both charts span the full panel width and build their x positions from
//this one function, so a given gameweek sits at the SAME x pixel in both -
//only the y-axis differs between them (juxtaposed views with aligned axes,
//cf. Gleicher et al. 2011; position on a common scale, Cleveland & McGill).
//
//Gameweeks are laid out as 38 equal columns ("bands"). FormGrid fills each
//column with a cell; PositionChart plots its point at the column's centre,
//so a line point sits exactly above the matching form cell.

export const GW_MIN = 1;
export const GW_MAX = 38;

//Left gutter: FormGrid's row labels (selection marker + crest + 3-letter
//code) and PositionChart's y-axis ticks, its "top six" / "relegation"
//labels and its "Position" title.
export const GW_GUTTER_LEFT = 76;
//Right gutter: room for PositionChart's direct labels ("ARS") at the end
//of each selected club's line.
export const GW_GUTTER_RIGHT = 40;

export interface GameweekLayout {
    //Width of one gameweek column.
    step: number;
    //Gameweek -> x of its column centre. Linear, so it also works with the
    //shared Axis component and with .invert() for pointer snapping.
    center: d3.ScaleLinear<number, number>;
    //x extent of the 38 columns.
    left: number;
    right: number;
}

export function gameweekLayout(width: number): GameweekLayout {
    const left = GW_GUTTER_LEFT;
    const right = Math.max(left, width - GW_GUTTER_RIGHT);
    const step = (right - left) / (GW_MAX - GW_MIN + 1);

    const center = d3
        .scaleLinear()
        .domain([GW_MIN, GW_MAX])
        .range([left + step / 2, right - step / 2]);

    return { step, center, left, right };
}
