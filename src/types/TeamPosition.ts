import type { Team, TeamCode } from "./Team";

export interface TeamPosition {
    gameweek: number;
    position: number;
}

export interface TeamPositions extends Team {
    positions: TeamPosition[];
}

export type TeamPositionsMap = Map<TeamCode, TeamPositions>;