import type { BodyPart } from "./ShotStats";

export type Situation =
    | "regular"
    | "assisted"
    | "fast-break"
    | "set-piece"
    | "free-kick"
    | "corner"
    | "penalty"
    | "throw-in-set-piece";

export interface GoalStats {
    startX: number;
    startY: number;
    bodyPart: BodyPart;
    situation: Situation;
    goalMouthY: number;
    goalMouthZ: number;
}

export interface FullGoalStats {
    rows: GoalStats[];
}
