import * as d3 from "d3";
import type { MatchDetail, MatchPlayer, PlayerStatKey } from "../types/MatchDetail";

//Season context for one match performance: for each glyph axis, the
//mid-rank percentile of the player's value among every performance of the
//season in the same peer group (outfield players among all outfield
//performances, goalkeepers among goalkeepers only). Raw match values, no
//per-90 scaling. A value the data doesn't have stays missing (null), never 0.

export interface GlyphAxis {
    key: PlayerStatKey;
    label: string;
}

export const OUTFIELD_AXES: GlyphAxis[] = [
    { key: "xg", label: "xG" },
    { key: "xa", label: "xA" },
    { key: "touches", label: "Touches" },
    { key: "accurate_passes", label: "Accurate passes" },
    { key: "duels_won", label: "Duels won" },
    { key: "defensive_contributions", label: "Def. contributions" },
];

export const KEEPER_AXES: GlyphAxis[] = [
    { key: "saves", label: "Saves" },
    { key: "goals_prevented", label: "Goals prevented" },
    { key: "xgot_faced", label: "xGOT faced" },
    { key: "accurate_passes", label: "Accurate passes" },
    { key: "accurate_long_balls", label: "Long balls" },
    { key: "recoveries", label: "Recoveries" },
];

type Group = "outfield" | "keeper";

export interface PercentileTable {
    //group -> stat -> sorted values of every performance in that group.
    sorted: Record<Group, Map<PlayerStatKey, number[]>>;
}

export const groupOf = (player: MatchPlayer): Group => (player.position === "G" ? "keeper" : "outfield");
export const axesOf = (player: MatchPlayer): GlyphAxis[] => (groupOf(player) === "keeper" ? KEEPER_AXES : OUTFIELD_AXES);

export function buildPercentileTable(details: Map<number, MatchDetail>): PercentileTable {
    const values: Record<Group, Map<PlayerStatKey, number[]>> = { outfield: new Map(), keeper: new Map() };
    details.forEach(detail => {
        for (const player of detail.players) {
            if (!player.stats || !(player.stats.minutes_played ?? 0)) {
                continue;
            }
            const group = groupOf(player);
            for (const axis of group === "keeper" ? KEEPER_AXES : OUTFIELD_AXES) {
                const value = player.stats[axis.key];
                if (value === undefined || !Number.isFinite(value)) {
                    continue;
                }
                const list = values[group].get(axis.key) ?? [];
                list.push(value);
                values[group].set(axis.key, list);
            }
        }
    });
    for (const group of ["outfield", "keeper"] as Group[]) {
        values[group].forEach(list => list.sort(d3.ascending));
    }
    return { sorted: values };
}

//Mid-rank percentile (share below + half the ties), 0-100; null = missing.
export function glyphValues(player: MatchPlayer, table: PercentileTable): (number | null)[] {
    const group = groupOf(player);
    return axesOf(player).map(axis => {
        const value = player.stats?.[axis.key];
        const sorted = table.sorted[group].get(axis.key);
        if (value === undefined || value === null || !sorted || sorted.length === 0) {
            return null;
        }
        const below = d3.bisectLeft(sorted, value);
        const notAbove = d3.bisectRight(sorted, value);
        return ((below + (notAbove - below) / 2) / sorted.length) * 100;
    });
}
