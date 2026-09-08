export type PenaltyOutcome = "goal" | "save" | "miss" | "post";

export interface Penalty {
    gameweek: number;
    teamCode: string;
    teamName: string;
    atHome: boolean;
    playerId: number;
    playerName: string;
    keeperId: number;
    keeperName: string;
    outcome: PenaltyOutcome;
    minute: number;
    addedTime: number;
    currentResult: string;
    finalResult: string;
    oppTeamCode: string;
    oppTeamName: string;
    goalMouthY: number;
    goalMouthZ: number;
}

export interface FullPenalties {
    rows: Penalty[];
}
