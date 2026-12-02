import * as d3 from "d3";
import type { FullShotStats, ShotStats, BodyPart, ShotOutcome } from "../types/ShotStats";

export class ShotsAccessor {
    private readonly basePath = `${import.meta.env.BASE_URL}data/Goals And Shots By Gameweek`;

    // Note: ShotStats.csv is cumulative -- the GW{n} file contains every
    // shot taken from GW1 through GW n, not just that gameweek's shots.
    async getShotStatsByGw(
        gameweek: number
    ): Promise<FullShotStats> {
        const pathToFile = this.basePath + "/GW" + gameweek + "/ShotStats.csv";
        const rows = await d3.csv(pathToFile, parseShotStats);
        return {
            rows: rows
        };
    }
}

function parseShotStats(
    row: d3.DSVRowString<string>,
): ShotStats {
    return {
        startX: Number(row.start_x),
        startY: Number(row.start_y),
        bodyPart: row.body_part as BodyPart,
        goalMouthY: Number(row.goal_mouth_y),
        goalMouthZ: Number(row.goal_mouth_z),
        outcome: row.outcome as ShotOutcome,
    };
}
