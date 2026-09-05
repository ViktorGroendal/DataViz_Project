import type { TeamCode } from "./Team";

export interface ClubColours {
    teamCode: TeamCode;
    teamName: string;
    primaryColour: string;
    secondaryColour: string;
    accentColour: string;
}

export type ClubColourMap = Map<TeamCode, ClubColours>;