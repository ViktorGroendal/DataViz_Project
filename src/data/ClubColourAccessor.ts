import * as d3 from "d3";
import type { ClubColourMap, ClubColours } from "../types/ClubColours";

export class ClubColourAccessor {
    private readonly colourPath = `${import.meta.env.BASE_URL}data/colours/club_colours.csv`;

    async getPositionsMap(): Promise<ClubColourMap> {
        const clubColours = await d3.csv(this.colourPath, parseClubColours)
        
        return new Map(
            clubColours.map(club => [club.teamCode, club])
        );
    }
}

function parseClubColours(row: d3.DSVRowString<string>,): ClubColours {
    return {
        teamCode: row.team_code,
        teamName: row.team_name,
        primaryColour: row.primary_colour,
        secondaryColour: row.secondary_colour,
        accentColour: row.accent_colour,
    }
}