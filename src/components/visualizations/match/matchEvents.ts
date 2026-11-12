import type { MatchIncident, MatchPlayer, MatchShot } from "../../../types/MatchDetail";

//Event kinds drawn on the momentum chart (see MomentumChart.tsx).

export type EventKind = "goal" | "penalty" | "ownGoal" | "missedPenalty" | "yellow" | "secondYellow" | "red" | "sub";

//Share of the half-height each event's stem reaches: the more an event can
//change a match, the longer its stem.
export const STEM: Record<EventKind, number> = {
    goal: 1,
    penalty: 1,
    ownGoal: 1,
    missedPenalty: 0.82,
    red: 0.68,
    secondYellow: 0.68,
    yellow: 0.5,
    sub: 0.3,
};

export const EVENT_LABEL: Record<EventKind, string> = {
    goal: "Goal",
    penalty: "Penalty goal",
    ownGoal: "Own goal",
    missedPenalty: "Missed penalty",
    yellow: "Yellow card",
    secondYellow: "Second yellow",
    red: "Red card",
    sub: "Substitution",
};


//A shot's place on the match minute axis (stoppage time -> 45.5 / 90.5, the
//same buckets incidents use), shared by the momentum chart and the player
//timeline.
export function shotX(shot: MatchShot): number {
    if (shot.addedTime && shot.minute <= 45) {
        return 45.5;
    }
    if ((shot.addedTime && shot.minute >= 90) || shot.minute > 90) {
        return 90.5;
    }
    return shot.minute;
}

//Between the first-half stoppage bucket (45.5) and minute 46.
export const HALF_TIME_X = 45.75;

//When he was on the pitch, from the incident log (the source's start/end
//minute fields are not reliable).
export function onPitchSpan(player: MatchPlayer, incidents: MatchIncident[]) {
    const cameOn = incidents.find(i => i.type === "substitution" && i.playerId === player.playerId);
    const wentOff = incidents.find(
        i =>
            (i.type === "substitution" && i.otherPlayerId === player.playerId) ||
            (i.type === "card" && i.playerId === player.playerId && (i.detail === "red" || i.detail === "yellowRed"))
    );
    return {
        from: player.isStarting ? 0.5 : cameOn?.x ?? null,
        to: wentOff?.x ?? 91,
        cameOn: player.isStarting ? null : cameOn ?? null,
        wentOff: wentOff ?? null,
    };
}
