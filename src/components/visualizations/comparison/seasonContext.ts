import * as d3 from "d3";
import type { MatchDetail } from "../../../types/MatchDetail";
import { GOAL_WIDTH_M, goalYToMetres, goalZToMetres } from "../shared/goalDimensions";

//The season as context for the compared items: per-stat distributions
//(histogram + quartiles) and where on-target shots went. Everything is computed from the
//project data at run time; missing values are left out (never counted as 0).

export interface Distribution {
    n: number;
    min: number;
    max: number;
    q1: number;
    median: number;
    q3: number;
    //Sorted values.
    sorted: number[];
    bins: { x0: number; x1: number; count: number }[];
    //True when every value is a whole number: the bins are then whole-number
    //wide and centred on whole numbers (one bin per value when the range is
    //short), so no bin holds more possible values than its neighbour.
    discrete: boolean;
    binWidth: number;
}

const MAX_DISCRETE_RANGE = 40;
const CONTINUOUS_BINS = 40;

export function distribution(values: (number | null | undefined)[]): Distribution | null {
    const sorted = values.filter((v): v is number => v !== null && v !== undefined && Number.isFinite(v)).sort(d3.ascending);
    if (sorted.length === 0) {
        return null;
    }
    const min = sorted[0];
    const max = sorted[sorted.length - 1];
    const discrete = sorted.every(Number.isInteger);
    let bins: Distribution["bins"];
    let binWidth: number;
    if (discrete) {
        const width = max - min <= MAX_DISCRETE_RANGE ? 1 : Math.ceil((max - min + 1) / CONTINUOUS_BINS);
        binWidth = width;
        bins = d3.range(Math.ceil((max - min + 1) / width)).map(i => ({ x0: min - 0.5 + i * width, x1: min - 0.5 + (i + 1) * width, count: 0 }));
        for (const v of sorted) {
            bins[Math.floor((v - min) / width)].count++;
        }
    } else {
        const width = (max - min) / CONTINUOUS_BINS || 1;
        binWidth = width;
        bins = d3.range(CONTINUOUS_BINS).map(i => ({ x0: min + i * width, x1: min + (i + 1) * width, count: 0 }));
        for (const v of sorted) {
            bins[Math.min(CONTINUOUS_BINS - 1, Math.floor((v - min) / width))].count++;
        }
    }
    return {
        n: sorted.length,
        min,
        max,
        q1: d3.quantileSorted(sorted, 0.25) ?? min,
        median: d3.quantileSorted(sorted, 0.5) ?? min,
        q3: d3.quantileSorted(sorted, 0.75) ?? max,
        sorted,
        bins,
        discrete,
        binWidth,
    };
}

//---------------------------------------------------------------- momentum

//---------------------------------------------------------------- goal mouth

export const GRID_COLUMNS = 12;
export const GRID_ROWS = 6;

export interface PlacedShot {
    //Metres from the shooter's left post / above the ground (as ShotMap).
    xM: number;
    zM: number;
}

//On-target shots (goals and saves) inside the frame, in metres.
export function placeOnTarget(shot: { result: string; goalMouthY: number | null; goalMouthZ: number | null }): PlacedShot | null {
    if ((shot.result !== "goal" && shot.result !== "on_target") || shot.goalMouthY === null || shot.goalMouthZ === null) {
        return null;
    }
    return { xM: GOAL_WIDTH_M - goalYToMetres(shot.goalMouthY), zM: goalZToMetres(shot.goalMouthZ) };
}

//Counts of the season's on-target shots per goal-mouth cell [column][row],
//row 0 at the ground.
export function goalGrid(details: Map<number, MatchDetail>, heightM: number): { counts: number[][]; n: number } {
    const counts = d3.range(GRID_COLUMNS).map(() => new Array<number>(GRID_ROWS).fill(0));
    let n = 0;
    details.forEach(detail => {
        for (const shot of detail.shots) {
            const placed = placeOnTarget(shot);
            if (!placed) {
                continue;
            }
            const column = Math.floor((placed.xM / GOAL_WIDTH_M) * GRID_COLUMNS);
            const row = Math.floor((placed.zM / heightM) * GRID_ROWS);
            if (column < 0 || column >= GRID_COLUMNS || row < 0 || row >= GRID_ROWS) {
                continue;
            }
            counts[column][row]++;
            n++;
        }
    });
    return { counts, n };
}
