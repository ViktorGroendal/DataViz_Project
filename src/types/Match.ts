import type { TeamCode } from "./Team";

export interface MatchSide {
    teamCode: TeamCode;
    teamName: string;
    shortName: string;
    score: number;
    xg: number;
    shots: number;
    possession: number;
}

export interface Match {
    //Position in the season's chronological (kickoff-time) order, 0-379.
    index: number;
    //Gameweek as recorded by the data source. The source moves a postponed
    //match into the gameweek it was actually PLAYED in (e.g. MCI-CRY,
    //originally GW31, is recorded as GW36), which is why a few clubs have a
    //blank gameweek and a double gameweek. Within a gameweek, kickoff order
    //can still differ slightly from this number (midweek catch-up games).
    gameweek: number;
    kickoff: Date;
    home: MatchSide;
    away: MatchSide;
}
