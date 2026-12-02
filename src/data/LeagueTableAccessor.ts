import * as d3 from "d3";
import type { LeagueTable, LeagueTableRow } from "../types/LeagueTable";

export class LeagueTableAccessor {
    private readonly basePath = `${import.meta.env.BASE_URL}data/Table By Gameweek`;


    async getLeagueTableByGw(
        gameweek: number
    ): Promise<LeagueTable> {
        const pathToTable = this.basePath + "/Table_GW" + gameweek + ".csv";
        const rows = await d3.csv(pathToTable, parseLeagueTableRow);
        return {
            startGw: 0,
            endGw: gameweek,
            rows: rows
        }
    }

    async getLeagueTableInterval(
        startGw: number,
        endGw: number
    ): Promise<LeagueTable> {
        const endTable = await this.getLeagueTableByGw(endGw);
        
        if(startGw === 0) {
            return endTable;
        }

        const startTable = await this.getLeagueTableByGw(startGw-1);
        const resultTable = this.combineLeagueTables(startTable, endTable);

        return resultTable;

    }

    combineLeagueTables(startTable: LeagueTable, endTable: LeagueTable): LeagueTable {
        const startRows = startTable.rows;
        const endRows = endTable.rows;

        const resultRows: LeagueTableRow[] = [];

        for (const startRow of startRows) {
            const endRow = endRows.find(
                row => row.teamCode === startRow.teamCode
            )!;

            console.log(startRow)

            const goals_for = endRow.goalsFor - startRow.goalsFor;
            const goals_against = endRow.goalsAgainst - startRow.goalsAgainst;

            resultRows.push(
                {
                    teamCode: startRow.teamCode,
                    teamName: startRow.teamName,
                    shortName: startRow.shortName,
                    points: endRow.points - startRow.points,
                    wins: endRow.wins - startRow.wins,
                    draws: endRow.draws - startRow.draws,
                    losses: endRow.losses - startRow.losses,
                    goalDifference: goals_for - goals_against,
                    goalsFor: goals_for,
                    goalsAgainst: goals_against,
                    matchesPlayed: endRow.matchesPlayed - startRow.matchesPlayed
                }
            )
        }

        const sortedRows = [...resultRows].sort((a, b) =>
            b.points - a.points ||
            b.goalDifference - a.goalDifference ||
            b.goalsFor - a.goalsFor
        );

        return {
            startGw: startTable.endGw + 1,
            endGw: endTable.endGw,
            rows: sortedRows
        };
    }
}

function parseLeagueTableRow(
    row: d3.DSVRowString<string>,
): LeagueTableRow {
    return {
        teamCode: row.team_code,
        teamName: row.team_name,
        shortName: row.short_name,
        points: Number(row.points),
        wins: Number(row.wins),
        draws: Number(row.draws),
        losses: Number(row.losses),
        goalDifference: Number(row.goal_difference),
        goalsFor: Number(row.goals_for),
        goalsAgainst: Number(row.goals_against),
        matchesPlayed: Number(row.matches_played)
    };
}