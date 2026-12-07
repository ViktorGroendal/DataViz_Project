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
    //True when every value is a whole number.
    discrete: boolean;
    //The step the data is recorded in (1 for counts, 0.1 for ratings, 0.01
    //for xG) and how many decimals that is.
    resolution: number;
    decimals: number;
    binWidth: number;
    //True when a bin spans many recorded steps (e.g. xG, recorded to 4
    //decimals): its tooltip then names it "0.05 to under 0.10", with
    //labelDecimals decimals, instead of its first and last possible value.
    continuous: boolean;
    labelDecimals: number;
}

//The finest decimal step the values are recorded in (up to 4 decimals).
function resolutionOf(sorted: number[]): { resolution: number; decimals: number } {
    for (let decimals = 0; decimals <= 4; decimals++) {
        const scale = 10 ** decimals;
        if (sorted.every(v => Math.abs(v * scale - Math.round(v * scale)) < 1e-6)) {
            return { resolution: 1 / scale, decimals };
        }
    }
    return { resolution: 1e-4, decimals: 4 };
}

//Histogram bins by the square-root rule: about sqrt(n) bins over the range.
//Every bin must hold the same number of possible values, or the bars can't
//be compared (a bin holding 6.5-6.7 next to one holding only 6.8-6.9 would
//look taller just for being wider in the data). So the width is rounded UP
//to a whole number of the data's step, and the bin edges sit half a step
//either side of the values, aligned to multiples of the width: with
//ratings in steps of 0.1 and a width of 0.2, the bins are 6.4-6.5,
//6.6-6.7, 6.8-6.9 and so on, each holding exactly two possible ratings.
export function distribution(values: (number | null | undefined)[]): Distribution | null {
    const sorted = values.filter((v): v is number => v !== null && v !== undefined && Number.isFinite(v)).sort(d3.ascending);
    if (sorted.length === 0) {
        return null;
    }
    const min = sorted[0];
    const max = sorted[sorted.length - 1];
    const discrete = sorted.every(Number.isInteger);
    const { resolution, decimals } = resolutionOf(sorted);

    const count = Math.ceil(Math.sqrt(sorted.length));
    const raw = (max - min) / count;
    let steps = Math.max(1, Math.ceil(raw / resolution));
    //Finely recorded values: round the width up to a readable 1 / 2 / 2.5 / 5
    //times a power of ten (still a whole number of steps).
    const continuous = steps > 5;
    if (continuous) {
        const power = 10 ** Math.floor(Math.log10(raw));
        const nice = [1, 2, 2.5, 5, 10].map(f => f * power).find(w => w >= raw - 1e-12) ?? 10 * power;
        steps = Math.round(nice / resolution);
    }
    const width = steps * resolution;
    const start = Math.floor(min / width + 1e-9) * width - resolution / 2;
    const total = Math.floor((max - start) / width + 1e-9) + 1;
    const bins = d3.range(total).map(i => ({ x0: start + i * width, x1: start + (i + 1) * width, count: 0 }));
    for (const v of sorted) {
        bins[Math.min(total - 1, Math.floor((v - start) / width + 1e-9))].count++;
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
        resolution,
        decimals,
        binWidth: width,
        continuous,
        labelDecimals: resolutionOf([width]).decimals,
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
