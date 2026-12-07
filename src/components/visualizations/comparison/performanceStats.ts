import * as d3 from "d3";
import type { FilterData, PerformanceFacts } from "../../../data/matchFilters";
import type { PlayerStatKey } from "../../../types/MatchDetail";

//Season context for the performance comparison: each compared performance
//is set against the season's performances of HIS OWN position (a striker's
//goals against strikers, not against centre-backs), and against his own
//other matches. Missing values are left out, never counted as 0.

export type StatKey = PlayerStatKey | "rating";

export interface StatDef {
    key: StatKey;
    label: string;
    decimals: number;
}

const stat = (key: StatKey, label: string, decimals = 0): StatDef => ({ key, label, decimals });

export const OUTFIELD_GROUPS: [string, StatDef[]][] = [
    ["Summary", [stat("rating", "Rating", 1), stat("minutes_played", "Minutes played")]],
    [
        "Attacking",
        [
            stat("goals", "Goals"),
            stat("assists", "Assists"),
            stat("total_shots", "Shots"),
            stat("shots_on_target", "Shots on target"),
            stat("xg", "xG", 2),
            stat("xa", "xA", 2),
            stat("chances_created", "Chances created"),
            stat("touches_opposition_box", "Touches in opp. box"),
        ],
    ],
    [
        "On the ball",
        [
            stat("touches", "Touches"),
            stat("accurate_passes", "Accurate passes"),
            stat("accurate_passes_percent", "Pass accuracy %"),
            stat("successful_dribbles", "Successful dribbles"),
        ],
    ],
    [
        "Defending",
        [
            stat("tackles_won", "Tackles won"),
            stat("interceptions", "Interceptions"),
            stat("recoveries", "Recoveries"),
            stat("duels_won", "Duels won"),
            stat("aerial_duels_won", "Aerial duels won"),
            stat("defensive_contributions", "Defensive contributions"),
        ],
    ],
];

export const KEEPER_GROUPS: [string, StatDef[]][] = [
    ["Summary", [stat("rating", "Rating", 1), stat("minutes_played", "Minutes played")]],
    [
        "Shot-stopping",
        [stat("saves", "Saves"), stat("goals_conceded", "Goals conceded"), stat("xgot_faced", "xGOT faced", 2), stat("goals_prevented", "Goals prevented", 2)],
    ],
    [
        "On the ball",
        [stat("accurate_passes", "Accurate passes"), stat("accurate_long_balls", "Accurate long balls"), stat("touches", "Touches"), stat("recoveries", "Recoveries")],
    ],
];

export function statValue(performance: PerformanceFacts, key: StatKey): number | null {
    if (key === "rating") {
        return performance.player.rating;
    }
    return performance.player.stats?.[key] ?? null;
}

export const POSITION_PLURAL: Record<string, string> = { G: "goalkeepers", D: "defenders", M: "midfielders", F: "forwards" };

export const fmt = (value: number, decimals: number) => value.toFixed(decimals).replace(/^-/, "−");

//---------------------------------------------------------------- caches (per data set)

interface Index {
    byPosition: Map<string, PerformanceFacts[]>;
    byPlayer: Map<string, PerformanceFacts[]>;
    //"M|xg" -> the season's sorted values.
    sorted: Map<string, number[]>;
}

const indexes = new WeakMap<FilterData, Index>();

function indexOf(data: FilterData): Index {
    let index = indexes.get(data);
    if (!index) {
        const all = [...data.performances.values()].flat();
        index = {
            byPosition: d3.group(all, p => p.player.position),
            byPlayer: d3.group(all, p => p.player.playerId),
            sorted: new Map(),
        };
        indexes.set(data, index);
    }
    return index;
}

//The season's values of one stat for one position, ascending.
export function seasonValues(data: FilterData, position: string, key: StatKey): number[] {
    const index = indexOf(data);
    const id = `${position}|${key}`;
    let sorted = index.sorted.get(id);
    if (!sorted) {
        sorted = (index.byPosition.get(position) ?? [])
            .map(p => statValue(p, key))
            .filter((v): v is number => v !== null)
            .sort(d3.ascending);
        index.sorted.set(id, sorted);
    }
    return sorted;
}

//Share of his position's performances with a LOWER value (0 for the lowest
//value, so a 0 among mostly 0s stays 0 instead of a misleading midpoint).
export function shareBelow(sorted: number[], value: number): number {
    return sorted.length ? d3.bisectLeft(sorted, value) / sorted.length : 0;
}

//Bullet-chart bands: his position's median, 75th, 90th and 99th percentile
//and the season's highest value, so the bands run all the way to the top.
export const BAND_QUANTILES = [0.5, 0.75, 0.9, 0.99, 1];

export function bandEdges(sorted: number[]): number[] {
    return BAND_QUANTILES.map(q => d3.quantileSorted(sorted, q) ?? 0);
}

//His own season: the mean over his OTHER matches (this one left out).
export function seasonAverage(data: FilterData, playerId: string, exceptMatch: number, key: StatKey): { mean: number | null; n: number } {
    const values = (indexOf(data).byPlayer.get(playerId) ?? [])
        .filter(p => p.matchIndex !== exceptMatch)
        .map(p => statValue(p, key))
        .filter((v): v is number => v !== null);
    return { mean: values.length ? d3.mean(values)! : null, n: values.length };
}
