export interface LeagueTable {
    startGw: number;
    endGw: number;
    rows: LeagueTableRow[];
}

export interface LeagueTableRow {
    teamCode: string;
    teamName: string;
    shortName: string;
    
    points: number;
    wins: number;
    draws: number;
    losses: number;

    goalDifference: number;
    goalsFor: number;
    goalsAgainst: number;

    matchesPlayed: number;
}