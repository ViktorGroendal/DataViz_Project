import type { MatchShot, ShotResult } from "../../../types/MatchDetail";
import type { ShotOutcomeCategory } from "../shared/outcomeEncoding";

//Shared encodings and helpers for the match window.

//The Overview's hover accent (--color-brush-hover in styles/MainHub.css):
//"currently under the pointer". Used here for the hovered player, so a
//transient highlight looks the same at every level of the drill-down.
export { HOVER_ACCENT } from "../shared/stateColours";

//--- shot outcome encoding: the penalty scatterplot's goal / save / miss
//categories (shared/outcomeEncoding.ts) - off target includes the woodwork.
//Blocked shots never reached the goal, so they have no category (counted,
//not drawn).
export const SHOT_RESULTS: ShotResult[] = ["goal", "on_target", "off_target", "blocked"];

export const SHOT_LABEL: Record<ShotResult, string> = {
    goal: "Goal",
    on_target: "Saved",
    off_target: "Off target",
    blocked: "Blocked",
};

export const SHOT_CATEGORY: Record<ShotResult, ShotOutcomeCategory | null> = {
    goal: "goal",
    on_target: "save",
    off_target: "miss",
    blocked: null,
};

export const SITUATION: Record<string, string> = {
    assisted: "Open play (assisted)",
    regular: "Open play",
    "fast-break": "Counter-attack",
    corner: "From a corner",
    "set-piece": "Set piece",
    "throw-in-set-piece": "From a throw-in",
    "free-kick": "Direct free kick",
    penalty: "Penalty",
};

export const BODY_PART: Record<string, string> = {
    "right-foot": "right foot",
    "left-foot": "left foot",
    head: "header",
    other: "other",
};

export function minuteText(event: { minute: number; addedTime: number | null }): string {
    return event.addedTime ? `${event.minute}+${event.addedTime}'` : `${event.minute}'`;
}

export interface ShotSummary {
    shots: number;
    goal: number;
    on_target: number;
    off_target: number;
    blocked: number;
    xg: number;
}

export function summariseShots(shots: MatchShot[]): ShotSummary {
    const summary: ShotSummary = { shots: shots.length, goal: 0, on_target: 0, off_target: 0, blocked: 0, xg: 0 };
    for (const shot of shots) {
        summary[shot.result] += 1;
        summary.xg += shot.xg;
    }
    return summary;
}

//Black or white text, whichever reads better on `hex` (relative luminance).
export function inkOn(hex: string): string {
    const match = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
    if (!match) {
        return "#ffffff";
    }
    const value = parseInt(match[1], 16);
    const channel = (c: number) => {
        const s = c / 255;
        return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
    };
    const luminance =
        0.2126 * channel((value >> 16) & 255) + 0.7152 * channel((value >> 8) & 255) + 0.0722 * channel(value & 255);
    return luminance > 0.4 ? "#111111" : "#ffffff";
}

//"M. Cash" -> "Cash", "Gabriel Magalhães" -> "Magalhães", "Pau" -> "Pau".
export function shortName(name: string): string {
    const parts = name.trim().split(/\s+/);
    return parts.length > 1 ? parts.slice(1).join(" ") : name;
}
