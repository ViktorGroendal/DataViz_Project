//Per-match detail for the match pop-up window (see
//scripts/compute_match_details.py for how the files are built).
//
//Pitch coordinates (shots and average positions), per team, attacking
//towards depth = 100:
//  depth:  0 = own goal line ... 100 = the goal being attacked (% of length)
//  across: 0 = right flank ... 100 = left flank (as seen by that team)

export type Side = "home" | "away";

export interface MomentumPoint {
    //1-90, plus 45.5 / 90.5 for the first- / second-half stoppage-time buckets.
    minute: number;
    //Positive = home side on top, negative = away side.
    value: number;
}

export type IncidentType = "goal" | "card" | "substitution";

export interface MatchIncident {
    type: IncidentType;
    minute: number;
    addedTime: number | null;
    //Position on the momentum chart's minute axis (stoppage time -> 45.5 / 90.5).
    x: number;
    //For goals: the side credited with the goal (also for own goals).
    teamSide: Side;
    //Scorer / booked player / player coming ON.
    playerId: string | null;
    playerName: string;
    //Goals: the assist. Substitutions: the player going OFF.
    otherPlayerId: string | null;
    otherPlayerName: string | null;
    //Goals: regular / penalty / ownGoal. Cards: yellow / yellowRed / red.
    detail: string | null;
    //Running score after a goal (null for other incidents).
    homeScore: number | null;
    awayScore: number | null;
}

export type ShotResult = "goal" | "on_target" | "off_target" | "blocked";

export interface MatchShot {
    teamSide: Side;
    playerId: string;
    playerName: string;
    minute: number;
    addedTime: number | null;
    result: ShotResult;
    //Raw outcome from the source: goal / save / miss / post / block.
    outcome: string;
    situation: string;
    bodyPart: string;
    xg: number;
    xgot: number | null;
    depth: number;
    across: number;
    //Where the shot crossed (or would have crossed) the goal line, in the
    //source's goal-mouth units (see shared/goalDimensions.ts). goalMouthY
    //grows towards the shooter's LEFT. Not meaningful for blocked shots.
    goalMouthY: number | null;
    goalMouthZ: number | null;
}

//Numeric match stats per player (names as in the source's playermatchstats).
export type PlayerStatKey =
    | "minutes_played"
    | "goals"
    | "assists"
    | "total_shots"
    | "shots_on_target"
    | "xg"
    | "xa"
    | "xgot"
    | "chances_created"
    | "touches"
    | "touches_opposition_box"
    | "accurate_passes"
    | "total_passes"
    | "accurate_passes_percent"
    | "final_third_passes"
    | "accurate_crosses"
    | "accurate_long_balls"
    | "successful_dribbles"
    | "tackles_won"
    | "interceptions"
    | "recoveries"
    | "blocks"
    | "clearances"
    | "duels_won"
    | "duels_lost"
    | "aerial_duels_won"
    | "was_fouled"
    | "fouls_committed"
    | "dispossessed"
    | "saves"
    | "goals_conceded"
    | "xgot_faced"
    | "goals_prevented"
    | "defensive_contributions";

export interface MatchPlayer {
    teamSide: Side;
    teamCode: string;
    playerId: string;
    name: string;
    jersey: number | null;
    //G / D / M / F
    position: string;
    isStarting: boolean;
    formation: string;
    //Formation slot (starters only): line 0 = goalkeeper, then defence ->
    //attack; slot 0 = right flank of that line.
    line: number | null;
    slot: number | null;
    lineSize: number | null;
    //Average position (null if the player didn't play).
    avgDepth: number | null;
    avgAcross: number | null;
    rating: number | null;
    //Minute the player came on / went off (from the stats source).
    startMin: number | null;
    finishMin: number | null;
    //Null when the player has no stats row (unused substitute).
    stats: Partial<Record<PlayerStatKey, number>> | null;
}

export interface PlayerSeason {
    playerId: string;
    firstName: string;
    secondName: string;
    webName: string;
    //Goalkeeper / Defender / Midfielder / Forward
    positionName: string;
    appearances: number;
    starts: number;
    totals: Partial<Record<PlayerStatKey, number>>;
}

export interface MatchDetail {
    momentum: MomentumPoint[];
    incidents: MatchIncident[];
    shots: MatchShot[];
    players: MatchPlayer[];
}
