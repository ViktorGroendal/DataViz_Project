import * as d3 from "d3";
import type { Match } from "../types/Match";

export class MatchAccessor {
    private readonly path = `${import.meta.env.BASE_URL}data/matches/matches.csv`;

    //All 380 matches, sorted by kickoff time (the CSV is already written in
    //that order by scripts/compute_match_list.py; sorted again here so the
    //waffle's layout never silently depends on file order).
    async getMatches(): Promise<Match[]> {
        const matches = await d3.csv(this.path, parseMatch);
        return matches.sort(
            (a, b) => a.kickoff.getTime() - b.kickoff.getTime() || a.index - b.index
        );
    }
}

function parseMatch(row: d3.DSVRowString<string>): Match {
    return {
        index: Number(row.match_index),
        gameweek: Number(row.gameweek),
        kickoff: new Date(row.kickoff_time),
        home: {
            teamCode: row.home_code,
            teamName: row.home_name,
            shortName: row.home_short,
            score: Number(row.home_score),
            xg: Number(row.home_xg),
            shots: Number(row.home_shots),
            possession: Number(row.home_possession),
        },
        away: {
            teamCode: row.away_code,
            teamName: row.away_name,
            shortName: row.away_short,
            score: Number(row.away_score),
            xg: Number(row.away_xg),
            shots: Number(row.away_shots),
            possession: Number(row.away_possession),
        },
    };
}
