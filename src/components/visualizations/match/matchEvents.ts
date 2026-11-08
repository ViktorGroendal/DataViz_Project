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

