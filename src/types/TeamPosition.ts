export type TeamCode = string;

export interface TeamPosition {
    gameweek: number;
    position: number;
}

export interface TeamPositions {
    teamCode: TeamCode;
    teamName: string;
    primaryColour: string;
    positions: TeamPosition[];
}

export type TeamPositionsMap = Map<TeamCode, TeamPositions>;