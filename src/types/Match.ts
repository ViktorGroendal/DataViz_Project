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
    //Gameweek as recorded by the data source. Rescheduled matches keep their
    //source gameweek, so this is NOT always the same as the round the match
    //sits next to in kickoff order.
    gameweek: number;
    kickoff: Date;
    home: MatchSide;
    away: MatchSide;
}
