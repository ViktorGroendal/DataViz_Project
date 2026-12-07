import * as d3 from "d3";
import type { FullGoalStats, GoalStats, Situation } from "../types/GoalStats";
import type { BodyPart } from "../types/ShotStats";

export class GoalAccessor {
    private readonly basePath = `${import.meta.env.BASE_URL}data/Goals And Shots By Gameweek`;

    // Note: GoalStats.csv is cumulative -- the GW{n} file contains every
    // goal scored from GW1 through GW n, not just that gameweek's goals.
    async getGoalStatsByGw(
        gameweek: number
    ): Promise<FullGoalStats> {
        const pathToFile = this.basePath + "/GW" + gameweek + "/GoalStats.csv";
        const rows = await d3.csv(pathToFile, parseGoalStats);
        return {
            rows: rows
        };
    }
}

function parseGoalStats(
    row: d3.DSVRowString<string>,
): GoalStats {
    return {
        startX: Number(row.start_x),
        startY: Number(row.start_y),
        bodyPart: row.body_part as BodyPart,
        situation: row.situation as Situation,
        goalMouthY: Number(row.goal_mouth_y),
        goalMouthZ: Number(row.goal_mouth_z),
    };
}
