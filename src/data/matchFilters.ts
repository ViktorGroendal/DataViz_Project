import type { Match } from "../types/Match";
import type { MatchDetail, MatchIncident, MatchPlayer, PlayerStatKey } from "../types/MatchDetail";
import type { TeamCode } from "../types/Team";
import type { TeamPositionsMap } from "../types/TeamPosition";
import { derbyName } from "./derbies";

//Match and player-performance filters for the Overview.
//
//A filter is either a TAG (a yes/no property, added as one chip: "Comeback",
//"Scored the winning goal") or a NUMBER row (variable, operator, typed value:
//"Rating >= 8.0"). All rows combine with AND. A match passes when every match
//filter holds AND at least one single player in it meets every player filter
//(filter A met by one player and filter B by another does not count).
//
//Every value comes from the project data (matches.csv, incidents.csv,
//match_players.csv). Missing stays missing: a value that is not recorded
//never matches a filter on it. The only authored input is the derby list
//(./derbies.ts).

export type FilterScope = "match" | "player";
export type Operator = ">" | ">=" | "=" | "<=" | "<";
export const OPERATORS: Operator[] = [">", ">=", "=", "<=", "<"];

export interface TagFilter {
    id: string;
    scope: FilterScope;
    kind: "tag";
    key: string;
}

export interface NumberFilter {
    id: string;
    scope: FilterScope;
    kind: "number";
    key: string;
    op: Operator;
    //Exactly what the user typed (a comma is accepted as decimal mark).
    value: string;
}

export type FilterRow = TagFilter | NumberFilter;

//---------------------------------------------------------------- facts

export interface MatchFacts {
    match: Match;
    totalGoals: number;
    goalDifference: number;
    homeGoals: number;
    awayGoals: number;
    totalXg: number;
    homeXg: number;
    awayXg: number;
    totalShots: number;
    homePossession: number;
    yellowCards: number;
    redCards: number;
    //League position / points apart after gameweek g-1 (the same snapshot as
    //shared/matchStanding.ts and the position chart). Null in GW1.
    positionGap: number | null;
    pointsGap: number | null;
    homePositionBefore: number | null;
    awayPositionBefore: number | null;
    homePointsBefore: number | null;
    awayPointsBefore: number | null;
    //Null when the event data's goals don't add up to the final score, so
    //the running score (and with it these two) is not recorded.
    comeback: boolean | null;
    //Player id of the winning goal's scorer; null when there is no winning
    //goal by a player (a draw, or an own goal); undefined = not recorded.
    winningGoalPlayerId: string | null | undefined;
    //From the authored list in ./derbies.ts.
    derby: string | null;
}

export interface PerformanceFacts {
    matchIndex: number;
    teamCode: TeamCode;
    player: MatchPlayer;
    yellowCard: boolean;
    redCard: boolean;
    //Null when the match's winning goal is not recorded.
    winningGoal: boolean | null;
}

export interface FilterData {
    matches: MatchFacts[];
    //Everyone who played (stats row and minutes > 0), by match index.
    performances: Map<number, PerformanceFacts[]>;
}

const isRed = (incident: MatchIncident) =>
    incident.type === "card" && (incident.detail === "red" || incident.detail === "yellowRed");
const isYellow = (incident: MatchIncident) => incident.type === "card" && incident.detail === "yellow";

//Goals in the order they were scored. Two goals can be logged in the same
//minute with no added time (TOT 1-3 CRY: 1-2 and 1-3 both at 45'), so the
//running total breaks the tie - otherwise the winning goal could be pinned
//on the wrong player.
function goalsInOrder(incidents: MatchIncident[]): MatchIncident[] {
    return incidents
        .filter(incident => incident.type === "goal")
        .sort(
            (a, b) =>
                a.minute - b.minute ||
                (a.addedTime ?? 0) - (b.addedTime ?? 0) ||
                (a.homeScore ?? 0) + (a.awayScore ?? 0) - ((b.homeScore ?? 0) + (b.awayScore ?? 0))
        );
}

function runningScoreFacts(match: Match, incidents: MatchIncident[]) {
    const goals = goalsInOrder(incidents);
    const complete =
        goals.length === match.home.score + match.away.score &&
        goals.every(goal => goal.homeScore !== null && goal.awayScore !== null);
    if (!complete) {
        return { comeback: null, winningGoalPlayerId: undefined };
    }
    const result = Math.sign(match.home.score - match.away.score);
    let trailed = false;
    let previous = 0;
    let decisive: MatchIncident | null = null;
    for (const goal of goals) {
        const lead = Math.sign((goal.homeScore ?? 0) - (goal.awayScore ?? 0));
        if (result !== 0 && lead === -result) {
            trailed = true;
        }
        //The winner goes ahead; the last time this happens is the winning goal.
        if (result !== 0 && lead === result && previous !== result) {
            decisive = goal;
        }
        previous = lead;
    }
    const winningGoalPlayerId =
        decisive === null || decisive.detail === "ownGoal" ? null : decisive.playerId;
    return { comeback: result !== 0 && trailed, winningGoalPlayerId };
}

//teamCode -> points after each gameweek (index g = after gameweek g).
function pointsAfterGameweek(matches: Match[]): Map<TeamCode, number[]> {
    const perGameweek = new Map<TeamCode, number[]>();
    const add = (code: TeamCode, gameweek: number, points: number) => {
        const row = perGameweek.get(code) ?? new Array(39).fill(0);
        row[gameweek] += points;
        perGameweek.set(code, row);
    };
    for (const match of matches) {
        const diff = match.home.score - match.away.score;
        add(match.home.teamCode, match.gameweek, diff > 0 ? 3 : diff === 0 ? 1 : 0);
        add(match.away.teamCode, match.gameweek, diff < 0 ? 3 : diff === 0 ? 1 : 0);
    }
    const cumulative = new Map<TeamCode, number[]>();
    perGameweek.forEach((row, code) => {
        let total = 0;
        cumulative.set(
            code,
            row.map(points => (total += points))
        );
    });
    return cumulative;
}

export function buildFilterData(
    matches: Match[],
    details: Map<number, MatchDetail>,
    positions: TeamPositionsMap
): FilterData {
    const points = pointsAfterGameweek(matches);
    const positionAfter = (code: TeamCode, gameweek: number) =>
        gameweek < 1 ? null : positions.get(code)?.positions[gameweek - 1]?.position ?? null;

    const facts: MatchFacts[] = [];
    const performances = new Map<number, PerformanceFacts[]>();

    for (const match of matches) {
        const detail = details.get(match.index);
        const incidents = detail?.incidents ?? [];
        const { comeback, winningGoalPlayerId } = detail
            ? runningScoreFacts(match, incidents)
            : { comeback: null, winningGoalPlayerId: undefined };
        const before = match.gameweek - 1;
        const homePos = positionAfter(match.home.teamCode, before);
        const awayPos = positionAfter(match.away.teamCode, before);
        const homePts = before >= 1 ? points.get(match.home.teamCode)?.[before] : undefined;
        const awayPts = before >= 1 ? points.get(match.away.teamCode)?.[before] : undefined;

        facts.push({
            match,
            totalGoals: match.home.score + match.away.score,
            goalDifference: Math.abs(match.home.score - match.away.score),
            homeGoals: match.home.score,
            awayGoals: match.away.score,
            totalXg: match.home.xg + match.away.xg,
            homeXg: match.home.xg,
            awayXg: match.away.xg,
            totalShots: match.home.shots + match.away.shots,
            homePossession: match.home.possession,
            yellowCards: incidents.filter(isYellow).length,
            redCards: incidents.filter(isRed).length,
            positionGap: homePos !== null && awayPos !== null ? Math.abs(homePos - awayPos) : null,
            pointsGap: homePts !== undefined && awayPts !== undefined ? Math.abs(homePts - awayPts) : null,
            homePositionBefore: homePos,
            awayPositionBefore: awayPos,
            homePointsBefore: homePts ?? null,
            awayPointsBefore: awayPts ?? null,
            comeback,
            winningGoalPlayerId,
            derby: derbyName(match.home.shortName, match.away.shortName),
        });

        const played = (detail?.players ?? []).filter(
            player => player.stats !== null && (player.stats.minutes_played ?? 0) > 0
        );
        performances.set(
            match.index,
            played.map(player => ({
                matchIndex: match.index,
                teamCode: player.teamSide === "home" ? match.home.teamCode : match.away.teamCode,
                player,
                yellowCard: incidents.some(incident => isYellow(incident) && incident.playerId === player.playerId),
                redCard: incidents.some(incident => isRed(incident) && incident.playerId === player.playerId),
                winningGoal: winningGoalPlayerId === undefined ? null : winningGoalPlayerId === player.playerId,
            }))
        );
    }
    return { matches: facts, performances };
}

//---------------------------------------------------------------- catalogue

interface TagDef<T> {
    key: string;
    label: string;
    //Shown next to the tag in the menu (e.g. that a tag is authored).
    note?: string;
    test: (item: T) => boolean | null;
}

interface NumberDef<T> {
    key: string;
    label: string;
    //Comparisons happen at the precision the value is displayed with.
    decimals: number;
    value: (item: T) => number | null;
}

export const MATCH_TAGS: TagDef<MatchFacts>[] = [
    { key: "comeback", label: "Comeback", note: "the winner was behind", test: f => f.comeback },
    { key: "derby", label: "Derby", note: "our own list, not data", test: f => f.derby !== null },
    { key: "red_card", label: "Red card", note: "incl. second yellow", test: f => f.redCards > 0 },
];

export const MATCH_NUMBERS: NumberDef<MatchFacts>[] = [
    { key: "total_goals", label: "Total goals", decimals: 0, value: f => f.totalGoals },
    { key: "goal_difference", label: "Goal difference", decimals: 0, value: f => f.goalDifference },
    { key: "home_goals", label: "Home goals", decimals: 0, value: f => f.homeGoals },
    { key: "away_goals", label: "Away goals", decimals: 0, value: f => f.awayGoals },
    { key: "total_xg", label: "Total xG", decimals: 2, value: f => f.totalXg },
    { key: "home_xg", label: "Home xG", decimals: 2, value: f => f.homeXg },
    { key: "away_xg", label: "Away xG", decimals: 2, value: f => f.awayXg },
    { key: "total_shots", label: "Total shots", decimals: 0, value: f => f.totalShots },
    { key: "home_possession", label: "Home possession %", decimals: 0, value: f => f.homePossession },
    { key: "yellow_cards", label: "Yellow cards", decimals: 0, value: f => f.yellowCards },
    { key: "red_cards", label: "Red cards", decimals: 0, value: f => f.redCards },
    { key: "position_gap", label: "Position gap (after GW g−1)", decimals: 0, value: f => f.positionGap },
    { key: "points_gap", label: "Points gap (after GW g−1)", decimals: 0, value: f => f.pointsGap },
];

const stat = (key: PlayerStatKey) => (p: PerformanceFacts) => p.player.stats?.[key] ?? null;

export const PLAYER_TAGS: TagDef<PerformanceFacts>[] = [
    { key: "scored", label: "Scored", test: p => (p.player.stats?.goals === undefined ? null : p.player.stats.goals > 0) },
    { key: "assisted", label: "Assisted", test: p => (p.player.stats?.assists === undefined ? null : p.player.stats.assists > 0) },
    { key: "winning_goal", label: "Scored the winning goal", test: p => p.winningGoal },
    { key: "yellow_card", label: "Yellow card", test: p => p.yellowCard },
    { key: "red_card", label: "Red card", note: "incl. second yellow", test: p => p.redCard },
    { key: "started", label: "Started", test: p => p.player.isStarting },
    { key: "came_off_bench", label: "Came off the bench", test: p => !p.player.isStarting },
    { key: "pos_G", label: "Goalkeeper", test: p => p.player.position === "G" },
    { key: "pos_D", label: "Defender", test: p => p.player.position === "D" },
    { key: "pos_M", label: "Midfielder", test: p => p.player.position === "M" },
    { key: "pos_F", label: "Forward", test: p => p.player.position === "F" },
];

const STAT_LABELS: [PlayerStatKey, string, number][] = [
    ["minutes_played", "Minutes played", 0],
    ["goals", "Goals", 0],
    ["assists", "Assists", 0],
    ["total_shots", "Shots", 0],
    ["shots_on_target", "Shots on target", 0],
    ["xg", "xG", 2],
    ["xa", "xA", 2],
    ["xgot", "xGOT", 2],
    ["chances_created", "Chances created", 0],
    ["touches", "Touches", 0],
    ["touches_opposition_box", "Touches in opp. box", 0],
    ["accurate_passes", "Accurate passes", 0],
    ["total_passes", "Passes", 0],
    ["accurate_passes_percent", "Pass accuracy %", 0],
    ["final_third_passes", "Final-third passes", 0],
    ["accurate_crosses", "Accurate crosses", 0],
    ["accurate_long_balls", "Accurate long balls", 0],
    ["successful_dribbles", "Successful dribbles", 0],
    ["tackles_won", "Tackles won", 0],
    ["interceptions", "Interceptions", 0],
    ["recoveries", "Recoveries", 0],
    ["blocks", "Blocks", 0],
    ["clearances", "Clearances", 0],
    ["duels_won", "Duels won", 0],
    ["duels_lost", "Duels lost", 0],
    ["aerial_duels_won", "Aerial duels won", 0],
    ["was_fouled", "Was fouled", 0],
    ["fouls_committed", "Fouls committed", 0],
    ["dispossessed", "Dispossessed", 0],
    ["saves", "Saves", 0],
    ["goals_conceded", "Goals conceded", 0],
    ["xgot_faced", "xGOT faced", 2],
    ["goals_prevented", "Goals prevented", 2],
    ["defensive_contributions", "Defensive contributions", 0],
];

export const PLAYER_NUMBERS: NumberDef<PerformanceFacts>[] = [
    { key: "rating", label: "Rating", decimals: 1, value: p => p.player.rating },
    ...STAT_LABELS.map(([key, label, decimals]) => ({ key, label, decimals, value: stat(key) })),
];

export function tagDef(row: { scope: FilterScope; key: string }) {
    return (row.scope === "match" ? MATCH_TAGS : PLAYER_TAGS).find(def => def.key === row.key) as
        | TagDef<MatchFacts | PerformanceFacts>
        | undefined;
}

export function numberDef(row: { scope: FilterScope; key: string }) {
    return (row.scope === "match" ? MATCH_NUMBERS : PLAYER_NUMBERS).find(def => def.key === row.key) as
        | NumberDef<MatchFacts | PerformanceFacts>
        | undefined;
}

export function rowLabel(row: FilterRow): string {
    if (row.kind === "tag") {
        return tagDef(row)?.label ?? row.key;
    }
    return `${numberDef(row)?.label ?? row.key} ${row.op === ">=" ? "≥" : row.op === "<=" ? "≤" : row.op} ${row.value.trim()}`;
}

//---------------------------------------------------------------- evaluation

export function parseValue(text: string): number | null {
    const cleaned = text.trim().replace(",", ".");
    if (cleaned === "") {
        return null;
    }
    const value = Number(cleaned);
    return Number.isFinite(value) ? value : null;
}

const roundTo = (value: number, decimals: number) => {
    const factor = 10 ** decimals;
    return Math.round(value * factor) / factor;
};

function compare(a: number, op: Operator, b: number): boolean {
    switch (op) {
        case ">":
            return a > b;
        case ">=":
            return a >= b;
        case "=":
            return a === b;
        case "<=":
            return a <= b;
        case "<":
            return a < b;
    }
}

//Is this row usable? A number row with no / an unreadable value is ignored
//(and flagged in the panel) rather than silently matching nothing.
export function isValidRow(row: FilterRow): boolean {
    return row.kind === "tag" ? tagDef(row) !== undefined : numberDef(row) !== undefined && parseValue(row.value) !== null;
}

function holds(row: FilterRow, item: MatchFacts | PerformanceFacts): boolean {
    if (row.kind === "tag") {
        return tagDef(row)?.test(item) === true;
    }
    const def = numberDef(row);
    const target = parseValue(row.value);
    const value = def?.value(item);
    if (!def || target === null || value === null || value === undefined) {
        return false;
    }
    return compare(roundTo(value, def.decimals), row.op, roundTo(target, def.decimals));
}

export interface FilterResult {
    //False when no usable row exists: then every view draws as before.
    active: boolean;
    //Match index -> the club(s) whose cell passes: both clubs for match
    //filters only, otherwise the club(s) of the player(s) who met the player
    //filters.
    passing: Map<number, Set<TeamCode>>;
    //Match index -> the performances that met every player filter.
    players: Map<number, PerformanceFacts[]>;
    performanceCount: number;
    playerCount: number;
    hasPlayerFilters: boolean;
}

export function evaluateFilters(rows: FilterRow[], data: FilterData): FilterResult {
    const usable = rows.filter(isValidRow);
    const matchRows = usable.filter(row => row.scope === "match");
    const playerRows = usable.filter(row => row.scope === "player");
    const passing = new Map<number, Set<TeamCode>>();
    const players = new Map<number, PerformanceFacts[]>();
    const playerIds = new Set<string>();
    let performanceCount = 0;

    for (const facts of data.matches) {
        if (!matchRows.every(row => holds(row, facts))) {
            continue;
        }
        if (playerRows.length === 0) {
            passing.set(facts.match.index, new Set([facts.match.home.teamCode, facts.match.away.teamCode]));
            continue;
        }
        const met = (data.performances.get(facts.match.index) ?? []).filter(performance =>
            playerRows.every(row => holds(row, performance))
        );
        if (met.length > 0) {
            passing.set(facts.match.index, new Set(met.map(performance => performance.teamCode)));
            players.set(facts.match.index, met);
            performanceCount += met.length;
            met.forEach(performance => playerIds.add(performance.player.playerId));
        }
    }
    return {
        active: usable.length > 0,
        passing,
        players,
        performanceCount,
        playerCount: playerIds.size,
        hasPlayerFilters: playerRows.length > 0,
    };
}
