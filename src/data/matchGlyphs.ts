
import * as d3 from "d3";
import type { MatchDetail, MatchPlayer, PlayerStatKey } from "../types/MatchDetail";

//The numbers behind the lineup star glyphs: a FIXED SEASON SCALE per stat.
//A spoke is the player's raw value in this match divided by a reference
//value for that stat - the 99th percentile of all the season's performances
//in the same group (outfield players; keepers among keepers) - so:
//- the scale is linear from zero: 2.0 xG is ten times the spoke of 0.2 xG
//  (season percentiles squeezed every decent value up near 100, because half
//  of all performances have 0 xG);
//- every player in every match is drawn on the same scale: players in one
//  match compare directly, and a glyph means the same in any match;
//- the reference is the 99th percentile, not the maximum (one 3.67 xG game
//  would make every other spoke tiny). The 1 % of values above it are
//  drawn at full length with a bar across the tip.
//Raw match totals, no per-90 scaling. A value the data doesn't have stays
//missing (null), never 0. A negative value (goals prevented) has no spoke.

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

const isKeeper = (player: MatchPlayer) => player.position === "G";
export const axesOf = (player: MatchPlayer): GlyphAxis[] => (isKeeper(player) ? KEEPER_AXES : OUTFIELD_AXES);

const valueOf = (player: MatchPlayer, key: PlayerStatKey): number | null => {
    const value = player.stats?.[key];
    return value === undefined || value === null || !Number.isFinite(value) ? null : value;
};

export const REFERENCE_QUANTILE = 0.99;

export interface GlyphScale {
    //Reference value per axis (same order as the axes), per group.
    outfield: number[];
    keeper: number[];
}

//The season's reference values, from every performance with minutes played.
export function buildGlyphScale(details: Map<number, MatchDetail>): GlyphScale {
    const values = { outfield: OUTFIELD_AXES.map((): number[] => []), keeper: KEEPER_AXES.map((): number[] => []) };
    details.forEach(detail => {
        for (const player of detail.players) {
            if (!player.stats || !(player.stats.minutes_played ?? 0)) {
                continue;
            }
            const group = isKeeper(player) ? "keeper" : "outfield";
            axesOf(player).forEach((axis, i) => {
                const value = valueOf(player, axis.key);
                if (value !== null) {
                    values[group][i].push(value);
                }
            });
        }
    });
    const reference = (list: number[]) => d3.quantile(list, REFERENCE_QUANTILE) ?? 0;
    return { outfield: values.outfield.map(reference), keeper: values.keeper.map(reference) };
}

//Spoke lengths in % of the reference (can exceed 100: drawn at full length
//with a bar across the tip); null = not recorded.
export function glyphValues(player: MatchPlayer, scale: GlyphScale): (number | null)[] {
    const reference = isKeeper(player) ? scale.keeper : scale.outfield;
    return axesOf(player).map((axis, i) => {
        const value = valueOf(player, axis.key);
        if (value === null) {
            return null;
        }
        return reference[i] > 0 ? (Math.max(0, value) / reference[i]) * 100 : 0;
    });
}
