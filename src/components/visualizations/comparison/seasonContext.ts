import * as d3 from "d3";
import type { MatchDetail } from "../../../types/MatchDetail";
import { GOAL_WIDTH_M, goalYToMetres, goalZToMetres } from "../shared/goalDimensions";

//The season as context for the compared items: per-stat distributions
//(histogram + quartiles), mid-rank percentiles, the per-minute momentum
//band and where on-target shots went. Everything is computed from the
//project data at run time; missing values are left out (never counted as 0).

export interface Distribution {
    n: number;
    min: number;
    max: number;
    q1: number;
    median: number;
    q3: number;
    //Sorted values, for percentiles.
    sorted: number[];
    bins: { x0: number; x1: number; count: number }[];
    //True when the values are whole numbers over a short range: one bin per value.
    discrete: boolean;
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
    const discrete = sorted.every(Number.isInteger) && max - min <= MAX_DISCRETE_RANGE;
    let bins: Distribution["bins"];
    if (discrete) {
        bins = d3.range(min, max + 1).map(v => ({ x0: v - 0.5, x1: v + 0.5, count: 0 }));
        for (const v of sorted) {
            bins[v - min].count++;
        }
    } else {
        const width = (max - min) / CONTINUOUS_BINS || 1;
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
    };
}

//Mid-rank percentile: share of the peer group below the value plus half the
//share equal to it (so a tie with half the season sits at 50, not 0 or 100).
export function percentile(dist: Distribution, value: number): number {
    const below = d3.bisectLeft(dist.sorted, value);
    const notAbove = d3.bisectRight(dist.sorted, value);
    return ((below + (notAbove - below) / 2) / dist.n) * 100;
}

//---------------------------------------------------------------- momentum

export interface MomentumBand {
    minute: number;
    q1: number;
    median: number;
    q3: number;
}

export function momentumBand(details: Map<number, MatchDetail>): MomentumBand[] {
    const byMinute = new Map<number, number[]>();
    details.forEach(detail => {
        for (const point of detail.momentum) {
            const list = byMinute.get(point.minute) ?? [];
            list.push(point.value);
            byMinute.set(point.minute, list);
        }
    });
    return [...byMinute.entries()]
        .sort((a, b) => a[0] - b[0])
        .map(([minute, values]) => {
            const sorted = values.sort(d3.ascending);
            return {
                minute,
                q1: d3.quantileSorted(sorted, 0.25) ?? 0,
                median: d3.quantileSorted(sorted, 0.5) ?? 0,
                q3: d3.quantileSorted(sorted, 0.75) ?? 0,
            };
        });
}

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
