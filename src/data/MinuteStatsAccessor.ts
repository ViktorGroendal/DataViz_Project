import * as d3 from "d3";
import type { FullMinuteStats, MinuteStats } from "../types/MinuteStats";

//TODO: Add data to public folder + create visualization and use the data accessor.

export class MinuteStatsAccessor {
    private readonly basePath = `${import.meta.env.BASE_URL}data/Goals And Shots By Gameweek`;


    async getMinuteStatsByGw(
        gameweek: number
    ): Promise<FullMinuteStats> {
        const pathToFile = this.basePath + "/GW" + gameweek + "/GoalsByMinute.csv";
        const stats = await d3.csv(pathToFile, parseMinuteStats);
        return {
            rows: stats
        }
    }

    async getMinuteStatsInterval(
        startGw: number,
        endGw: number
    ): Promise<FullMinuteStats> {
        const endMinuteStats = await this.getMinuteStatsByGw(endGw);
        
        if(startGw === 0) {
            return endMinuteStats;
        }
        const startMinuteStats = await this.getMinuteStatsByGw(startGw-1);
        
        const resultMinuteStats = this.combineMinuteStats(startMinuteStats, endMinuteStats);

        return resultMinuteStats;

    }

    combineMinuteStats(startMinuteStats: FullMinuteStats, endMinuteStats: FullMinuteStats): FullMinuteStats {
        const startRows = startMinuteStats.rows;
        const endRows = endMinuteStats.rows;

        const resultRows: MinuteStats[] = [];

        for (const startRow of startRows) {
            const endRow = endRows.find(
                row => row.minute === startRow.minute && row.addedTime === startRow.addedTime
            )!;

            const goals = endRow.goals - startRow.goals;
            const shots = endRow.shots - startRow.shots;
            const xG = endRow.xG - startRow.xG;

            resultRows.push(
                {
                    minute: endRow.minute,
                    addedTime: endRow.addedTime,
                    goals: goals,
                    shots: shots,
                    xG: xG
                }
            )
        }

        const sortedRows = [...resultRows].sort((a, b) =>
            a.minute - b.minute || 
            a.addedTime - b.addedTime
        );

        return {
            rows: sortedRows
        };
    }
}

function parseMinuteStats(
    row: d3.DSVRowString<string>,
): MinuteStats {
    return {
        minute: Number(row.minute),
        addedTime: Number(row.added_time),
        goals: Number(row.goals),
        shots: Number(row.shots),
        xG: Number(row.xG),
    };
}