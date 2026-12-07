import * as d3 from "d3";
import type {
    MatchDetail,
    MatchIncident,
    MatchPlayer,
    MatchShot,
    MomentumPoint,
    PlayerSeason,
    PlayerStatKey,
    Side,
} from "../types/MatchDetail";

//Loads the per-match detail files once (on the first match that is opened),
//then serves one match at a time by its match index.

const ROOT = `${import.meta.env.BASE_URL}data/matches`;

const STAT_KEYS: PlayerStatKey[] = [
    "minutes_played",
    "goals",
    "assists",
    "total_shots",
    "shots_on_target",
    "xg",
    "xa",
    "xgot",
    "chances_created",
    "touches",
    "touches_opposition_box",
    "accurate_passes",
    "total_passes",
    "accurate_passes_percent",
    "final_third_passes",
    "accurate_crosses",
    "accurate_long_balls",
    "successful_dribbles",
    "tackles_won",
    "interceptions",
    "recoveries",
    "blocks",
    "clearances",
    "duels_won",
    "duels_lost",
    "aerial_duels_won",
    "was_fouled",
    "fouls_committed",
    "dispossessed",
    "saves",
    "goals_conceded",
    "xgot_faced",
    "goals_prevented",
    "defensive_contributions",
];

function num(raw: string | undefined): number | null {
    if (raw === undefined || raw === "") {
        return null;
    }
    const value = Number(raw);
    return Number.isFinite(value) ? value : null;
}

//Ids are sometimes written as floats ("53.0") - normalise to "53".
function id(raw: string | undefined): string | null {
    const value = num(raw);
    return value === null ? null : String(Math.round(value));
}

function side(raw: string | undefined): Side {
    return raw === "away" ? "away" : "home";
}

function stats(row: d3.DSVRowString<string>): Partial<Record<PlayerStatKey, number>> {
    const out: Partial<Record<PlayerStatKey, number>> = {};
    for (const key of STAT_KEYS) {
        const value = num(row[key]);
        if (value !== null) {
            out[key] = value;
        }
    }
    //A pass accuracy is undefined without passes; the CSV writes 0 % there, which would read as a real value.
    //Missing data stays missing (Lecture06 s20, s26), so the percentage is dropped when no pass was made.
    if (!(out.total_passes !== undefined && out.total_passes > 0)) {
        delete out.accurate_passes_percent;
    }
    return out;
}

let matchCache: Promise<Map<number, MatchDetail>> | null = null;
let seasonCache: Promise<Map<string, PlayerSeason>> | null = null;

async function loadMatches(): Promise<Map<number, MatchDetail>> {
    const [momentum, incidents, shots, players] = await Promise.all([
        d3.csv(`${ROOT}/momentum.csv`, row => ({
            index: Number(row.match_index),
            value: { minute: Number(row.minute), value: Number(row.value) } as MomentumPoint,
        })),
        d3.csv(`${ROOT}/incidents.csv`, row => ({
            index: Number(row.match_index),
            value: {
                type: row.type as MatchIncident["type"],
                minute: Number(row.minute),
                addedTime: num(row.added_time),
                x: Number(row.x),
                teamSide: side(row.team_side),
                playerId: id(row.player_id),
                playerName: row.player_name ?? "",
                otherPlayerId: id(row.other_player_id),
                otherPlayerName: row.other_player_name || null,
                detail: row.detail || null,
                homeScore: num(row.home_score),
                awayScore: num(row.away_score),
            } as MatchIncident,
        })),
        d3.csv(`${ROOT}/shots.csv`, row => ({
            index: Number(row.match_index),
            value: {
                teamSide: side(row.team_side),
                playerId: id(row.player_id) ?? "",
                playerName: row.player_name ?? "",
                minute: Number(row.minute),
                addedTime: num(row.added_time),
                result: row.result as MatchShot["result"],
                outcome: row.outcome ?? "",
                situation: row.situation ?? "",
                bodyPart: row.body_part ?? "",
                xg: num(row.xg) ?? 0,
                xgot: num(row.xgot),
                depth: Number(row.depth),
                across: Number(row.across),
                goalMouthY: num(row.goal_mouth_y),
                goalMouthZ: num(row.goal_mouth_z),
            } as MatchShot,
        })),
        d3.csv(`${ROOT}/match_players.csv`, row => {
            const hasStats = row.minutes_played !== undefined && row.minutes_played !== "";
            return {
                index: Number(row.match_index),
                value: {
                    teamSide: side(row.team_side),
                    teamCode: id(row.team_code) ?? "",
                    playerId: id(row.player_id) ?? "",
                    name: row.player_name ?? "",
                    jersey: num(row.jersey_number),
                    position: row.position ?? "",
                    isStarting: row.is_starting === "True",
                    formation: row.formation ?? "",
                    line: num(row.line),
                    slot: num(row.slot),
                    lineSize: num(row.line_size),
                    avgDepth: num(row.avg_depth),
                    avgAcross: num(row.avg_across),
                    rating: num(row.rating),
                    startMin: num(row.start_min),
                    finishMin: num(row.finish_min),
                    stats: hasStats ? stats(row) : null,
                } as MatchPlayer,
            };
        }),
    ]);

    const byMatch = new Map<number, MatchDetail>();
    const get = (index: number) => {
        let detail = byMatch.get(index);
        if (!detail) {
            detail = { momentum: [], incidents: [], shots: [], players: [] };
            byMatch.set(index, detail);
        }
        return detail;
    };
    momentum.forEach(({ index, value }) => get(index).momentum.push(value));
    incidents.forEach(({ index, value }) => get(index).incidents.push(value));
    shots.forEach(({ index, value }) => get(index).shots.push(value));
    players.forEach(({ index, value }) => get(index).players.push(value));
    byMatch.forEach(repairStoppageTime);
    return byMatch;
}

//The source's incident log often leaves out the added time of a goal in
//stoppage time (e.g. NEW-MUN GW29: Gordon's penalty and Casemiro's header
//are logged at "45'" with no added time), while its shot log has it (45+6,
//45+9). A goal logged at 45' or 90' without added time takes the added time
//of the scorer's goal shot in that minute, when there is exactly one; it
//then sits in the stoppage-time bucket of the momentum axis like any other
//stoppage-time incident. Cards and substitutions have no such second
//source and stay as logged.
function repairStoppageTime(detail: MatchDetail) {
    let changed = false;
    for (const incident of detail.incidents) {
        if (
            incident.type !== "goal" ||
            incident.detail === "ownGoal" ||
            incident.addedTime !== null ||
            (incident.minute !== 45 && incident.minute !== 90)
        ) {
            continue;
        }
        const shots = detail.shots.filter(
            shot => shot.result === "goal" && shot.playerId === incident.playerId && shot.minute === incident.minute
        );
        const added = shots.length === 1 ? shots[0].addedTime : null;
        if (added !== null && added > 0) {
            incident.addedTime = added;
            incident.x = incident.minute + 0.5;
            changed = true;
        }
    }
    if (changed) {
        //Keep the log in time order (ties keep their logged order).
        detail.incidents = detail.incidents
            .map((incident, order) => ({ incident, order }))
            .sort((a, b) => a.incident.x - b.incident.x || (a.incident.addedTime ?? 0) - (b.incident.addedTime ?? 0) || a.order - b.order)
            .map(({ incident }) => incident);
    }
}

async function loadSeason(): Promise<Map<string, PlayerSeason>> {
    const rows = await d3.csv(`${ROOT}/player_season.csv`, row => ({
        playerId: id(row.player_id) ?? "",
        firstName: row.first_name ?? "",
        secondName: row.second_name ?? "",
        webName: row.web_name ?? "",
        positionName: row.position_name ?? "",
        appearances: num(row.appearances) ?? 0,
        starts: num(row.starts) ?? 0,
        totals: stats(row),
    }));
    return new Map(rows.map(row => [row.playerId, row as PlayerSeason]));
}

export class MatchDetailAccessor {
    async getMatchDetail(matchIndex: number): Promise<MatchDetail> {
        matchCache ??= loadMatches();
        const all = await matchCache;
        return all.get(matchIndex) ?? { momentum: [], incidents: [], shots: [], players: [] };
    }

    //Every match's detail at once (same cache), for the Overview filters.
    async getAllMatchDetails(): Promise<Map<number, MatchDetail>> {
        matchCache ??= loadMatches();
        return matchCache;
    }

    async getPlayerSeason(playerId: string): Promise<PlayerSeason | null> {
        seasonCache ??= loadSeason();
        const all = await seasonCache;
        return all.get(playerId) ?? null;
    }
}
