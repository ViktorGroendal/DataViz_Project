export type BodyPart = "left-foot" | "right-foot" | "head" | "other";

export type ShotOutcome = "goal" | "miss" | "block" | "save" | "post" | "ownGoal";

export interface ShotStats {
    startX: number;
    startY: number;
    bodyPart: BodyPart;
    goalMouthY: number;
    goalMouthZ: number;
    outcome: ShotOutcome;
}

export interface FullShotStats {
    rows: ShotStats[];
}
