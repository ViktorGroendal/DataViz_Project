import type { MatchShot, ShotResult } from "../../../types/MatchDetail";
import { TOL_HIGH_CONTRAST } from "../shared/categoricalPalette";

//Encoding of one shot (see shotMarks.tsx for the reasoning).

export const XG_RADIUS_MAX = 13; //radius at xG 1
export const MIN_RADIUS = 2.5;

export function xgRadius(xg: number): number {
    return Math.max(MIN_RADIUS, Math.sqrt(Math.max(0, xg)) * XG_RADIUS_MAX);
}

interface Style {
    fill: string;
    stroke: string;
    dash?: string;
}

export const SHOT_STYLE: Record<ShotResult, Style> = {
    goal: { fill: TOL_HIGH_CONTRAST.blue, stroke: "#0b0b0b" },
    on_target: { fill: TOL_HIGH_CONTRAST.yellow, stroke: "#0b0b0b" },
    off_target: { fill: "none", stroke: TOL_HIGH_CONTRAST.red },
    blocked: { fill: "none", stroke: "#6b6a66", dash: "2 1.5" },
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
