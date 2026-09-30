import type { Match } from "../../../types/Match";
import type { TeamCode } from "../../../types/Team";
import type { TeamPositionsMap } from "../../../types/TeamPosition";

//A club's league position around one match, read from the SAME
//per-gameweek positions the position chart plots, so the numbers in a
//tooltip always match the points ringed on the lines:
//  before = position after gameweek g-1 ("going in")
//  after  = position after gameweek g   (includes this match's result)
//Deliberately not the exact table at kick-off time: that differs from the
//g-1 snapshot about a third of the time (earlier matches the same weekend
//shift the table), and a position that isn't on the plotted line would
//contradict the chart (Baldonado et al.'s Rule of Consistency).
//In a double gameweek, "after" includes both of that club's matches.
export interface SideStanding {
    teamCode: TeamCode;
    before: number | null; //null for GW1 - there is no table before it
    after: number | null;
}

export interface MatchStanding {
    gameweek: number;
    home: SideStanding;
    away: SideStanding;
}

function positionAfter(positions: TeamPositionsMap, teamCode: TeamCode, gameweek: number): number | null {
    if (gameweek < 1) {
        return null;
    }
    //positions[i] is always gameweek i+1 (one dense row per gameweek).
    return positions.get(teamCode)?.positions[gameweek - 1]?.position ?? null;
}

export function matchStanding(match: Match, positions: TeamPositionsMap): MatchStanding {
    const side = (teamCode: TeamCode): SideStanding => ({
        teamCode,
        before: positionAfter(positions, teamCode, match.gameweek - 1),
        after: positionAfter(positions, teamCode, match.gameweek),
    });

    return {
        gameweek: match.gameweek,
        home: side(match.home.teamCode),
        away: side(match.away.teamCode),
    };
}

export function ordinal(n: number): string {
    const tens = n % 100;
    if (tens >= 11 && tens <= 13) {
        return `${n}th`;
    }
    switch (n % 10) {
        case 1:
            return `${n}st`;
        case 2:
            return `${n}nd`;
        case 3:
            return `${n}rd`;
        default:
            return `${n}th`;
    }
}

//"3rd → 1st", or just "1st" in GW1.
export function formatStanding(side: SideStanding): string {
    if (side.after === null) {
        return "–";
    }
    return side.before === null ? ordinal(side.after) : `${ordinal(side.before)} → ${ordinal(side.after)}`;
}

//Says which snapshots the arrow goes between, e.g. "after GW9 → after GW10".
export function standingCaption(gameweek: number): string {
    return gameweek <= 1 ? "League position after GW1" : `League position: after GW${gameweek - 1} → after GW${gameweek}`;
}
