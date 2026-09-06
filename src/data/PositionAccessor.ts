import * as d3 from "d3";
import type { TeamPositions, TeamPositionsMap, TeamPosition } from "../types/TeamPosition";
import { ClubColourAccessor } from "./ClubColourAccessor";
import type { ClubColourMap } from "../types/ClubColours";

export class PositionAccessor {
    private readonly basePath = "/data/Position By Gameweek/positions.csv";
    private readonly clubColourMapPromise: Promise<ClubColourMap> = new ClubColourAccessor().getPositionsMap();

    async getPositionsMap(): Promise<TeamPositionsMap> {
        const clubColourMap = await this.clubColourMapPromise

        const teamPositions = await d3.csv(
            this.basePath, 
            row => parseTeamPositions(row, clubColourMap));
        
        return new Map(
            teamPositions.map(teamPos => [teamPos.teamCode, teamPos])
        )
    }
}

function parseTeamPositions(row: d3.DSVRowString<string>, clubColourMap: ClubColourMap): TeamPositions {
    const positions: TeamPosition[] = []
    for(let i = 1; i <= 38; i++) {
        const raw = row[`pos_gw${i}`];
        const position = {
            gameweek: i,
            position: Number(raw),
        };

        positions.push(position);
    }

    console.log(row.team_code);

    return {
        teamCode: row.team_code,
        teamName: row.team_name,
        primaryColour: clubColourMap.get(row.team_code)!.primaryColour,
        positions: positions,
    }
    
}