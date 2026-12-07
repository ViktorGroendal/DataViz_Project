import type { Match, MatchSide } from "../../../types/Match";

//Clubs that played in every one of these matches: only such a club can be
//put on top of every row in the score and momentum rows.
export function eligibleTeams(matches: Match[]): MatchSide[] {
    if (matches.length === 0) {
        return [];
    }
    return matches
        .map(match => [match.home, match.away])
        .reduce((common, sides) => common.filter(club => sides.some(side => side.teamCode === club.teamCode)));
}
