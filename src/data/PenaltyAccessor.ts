import * as d3 from "d3";
import type { FullPenalties, Penalty, PenaltyOutcome } from "../types/Penalty";

export class PenaltyAccessor {
    private readonly path = `${import.meta.env.BASE_URL}data/penalties/penalties.csv`;

    async getAllPenalties(): Promise<FullPenalties> {
        const rows = await d3.csv(this.path, parsePenalty);
        return { rows };
    }
}

function parsePenalty(row: d3.DSVRowString<string>): Penalty {
    return {
        gameweek: Number(row.gameweek),
        // team_code/opp_team_code are formatted inconsistently in the
        // source csv (e.g. "36" vs "54.0") -- round-tripping through
        // Number() normalises both to the same plain-integer string, so
        // this stays joinable against club_colours.csv's team_code.
        teamCode: String(Number(row.team_code)),
        teamName: row.team_name,
        atHome: row.at_home === "True",
        playerId: Number(row.player_id),
        playerName: row.player_name,
        keeperId: Number(row.keeper_id),
        keeperName: row.keeper_name,
        outcome: row.outcome as PenaltyOutcome,
        minute: Number(row.minute),
        addedTime: Number(row.added_time),
        currentResult: row.current_result,
        finalResult: row.final_result,
        oppTeamCode: String(Number(row.opp_team_code)),
        oppTeamName: row.opp_team_name,
        goalMouthY: Number(row.goal_mouth_y),
        goalMouthZ: Number(row.goal_mouth_z),
    };
}
