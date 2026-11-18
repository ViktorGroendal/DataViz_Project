import type { MatchShot, ShotResult } from "../../../types/MatchDetail";
import { BREWER } from "../shared/categoricalPalette";

//Encoding of one shot (see shotMarks.tsx for the reasoning). Colours are
//ColorBrewer RdYlBu and Greys classes (shared/categoricalPalette.ts).

export { XG_RADIUS_MAX, MIN_RADIUS, xgRadius, ringRadius } from "../shared/xgArea";

interface Style {
    fill: string;
    stroke: string;
    dash?: string;
}

export const SHOT_STYLE: Record<ShotResult, Style> = {
    goal: { fill: BREWER.goalBlue, stroke: "#0b0b0b" },
    on_target: { fill: BREWER.savedYellow, stroke: "#0b0b0b" },
    off_target: { fill: "none", stroke: BREWER.missRed },
    blocked: { fill: "none", stroke: BREWER.neutralGrey, dash: "2 1.5" },
};

export const SHOT_LEGEND: { result: ShotResult; label: string }[] = [
    { result: "goal", label: "Goal" },
    { result: "on_target", label: "Saved" },
    { result: "off_target", label: "Off target" },
    { result: "blocked", label: "Blocked" },
];

//The shot types the user can pick out in both views at once.
export interface ShotType {
    key: string;
    label: string;
    test: (shot: MatchShot) => boolean;
}

export const SHOT_TYPES: ShotType[] = [
    { key: "right-foot", label: "Right foot", test: shot => shot.bodyPart === "right-foot" && shot.situation !== "penalty" },
    { key: "left-foot", label: "Left foot", test: shot => shot.bodyPart === "left-foot" && shot.situation !== "penalty" },
    { key: "head", label: "Header", test: shot => shot.bodyPart === "head" },
    { key: "free-kick", label: "Direct free kick", test: shot => shot.situation === "free-kick" },
    { key: "penalty", label: "Penalty", test: shot => shot.situation === "penalty" },
];

//A brushed area of the half pitch, in pixels (both teams' pitches share one scale).
export interface Region {
    x0: number;
    y0: number;
    x1: number;
    y1: number;
}

export const rectOf = (r: Region) => ({
    x: Math.min(r.x0, r.x1),
    y: Math.min(r.y0, r.y1),
    width: Math.abs(r.x1 - r.x0),
    height: Math.abs(r.y1 - r.y0),
});
