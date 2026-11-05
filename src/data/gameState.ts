import type { MatchIncident } from "../types/MatchDetail";
import type { Side } from "../types/MatchDetail";

//"What did this goal / assist mean at the time?" - read from the running
//score in incidents.csv. Scores are written from the player's team's side
//(own goals first). An assist only gets a moment when incidents.csv names
//the assister; the rest are reported as "time not recorded".

export interface Moment {
    kind: "goal" | "assist";
    minute: string;
    //e.g. "equaliser", "winner", "go-ahead goal", "extended the lead", "pulled one back"
    meaning: string;
    before: string;
    after: string;
    penalty: boolean;
    //For assists: who scored.
    scorer?: string;
}

const minuteText = (incident: MatchIncident) =>
    incident.addedTime ? `${incident.minute}+${incident.addedTime}′` : `${incident.minute}′`;

//Goals in the order they were scored (ties in the same minute broken by the
//running total, as in matchFilters.ts).
export function goalsInOrder(incidents: MatchIncident[]): MatchIncident[] {
    return incidents
        .filter(incident => incident.type === "goal")
        .sort(
            (a, b) =>
                a.minute - b.minute ||
                (a.addedTime ?? 0) - (b.addedTime ?? 0) ||
                (a.homeScore ?? 0) + (a.awayScore ?? 0) - ((b.homeScore ?? 0) + (b.awayScore ?? 0))
        );
}

export function playerMoments(
    incidents: MatchIncident[],
    playerId: string,
    side: Side,
    winningGoal: MatchIncident | null
): Moment[] {
    const moments: Moment[] = [];
    for (const goal of goalsInOrder(incidents)) {
        const isGoal = goal.playerId === playerId && goal.detail !== "ownGoal";
        const isAssist = goal.otherPlayerId === playerId;
        if ((!isGoal && !isAssist) || goal.homeScore === null || goal.awayScore === null || goal.teamSide !== side) {
            continue;
        }
        const own = side === "home" ? goal.homeScore : goal.awayScore;
        const other = side === "home" ? goal.awayScore : goal.homeScore;
        const meaning = goalMeaning(goal, winningGoal) ?? "";
        moments.push({
            kind: isGoal ? "goal" : "assist",
            minute: minuteText(goal),
            meaning,
            before: `${own - 1}–${other}`,
            after: `${own}–${other}`,
            penalty: goal.detail === "penalty",
            scorer: isAssist ? goal.playerName : undefined,
        });
    }
    return moments;
}

//What a goal meant for the side it was credited to, from the running score
//after it; null when the running score is not recorded.
export function goalMeaning(goal: MatchIncident, winningGoal: MatchIncident | null): string | null {
    if (goal.homeScore === null || goal.awayScore === null) {
        return null;
    }
    const own = goal.teamSide === "home" ? goal.homeScore : goal.awayScore;
    const other = goal.teamSide === "home" ? goal.awayScore : goal.homeScore;
    const diffBefore = own - 1 - other;
    return goal === winningGoal
        ? "winner"
        : diffBefore < -1
        ? "pulled one back"
        : diffBefore === -1
        ? "equaliser"
        : diffBefore === 0
        ? "go-ahead goal"
        : "extended the lead";
}

//The goal after which the eventual winner led for the rest of the match
//(same rule as matchFilters.ts); null for a draw or incomplete event data.
export function winningGoalOf(incidents: MatchIncident[], homeScore: number, awayScore: number): MatchIncident | null {
    const goals = goalsInOrder(incidents);
    if (goals.length !== homeScore + awayScore) {
        return null;
    }
    const result = Math.sign(homeScore - awayScore);
    let previous = 0;
    let decisive: MatchIncident | null = null;
    for (const goal of goals) {
        const lead = Math.sign((goal.homeScore ?? 0) - (goal.awayScore ?? 0));
        if (result !== 0 && lead === result && previous !== result) {
            decisive = goal;
        }
        previous = lead;
    }
    return decisive;
}
