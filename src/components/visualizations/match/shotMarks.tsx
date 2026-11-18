import type { MatchShot, ShotResult } from "../../../types/MatchDetail";
import { HOVER_ACCENT } from "../shared/stateColours";
import { SHOT_STYLE, ringRadius, xgRadius } from "./shotEncoding";

//One shot = one circle, in both shot views of the match window (where it
//crossed the goal line, and where it was taken from):
//- AREA is the shot's xG (area, not radius or diameter, so a 0.4 chance
//  looks twice the size of a 0.2 chance - Reading03 p.8; shared/xgArea.ts),
//  measured to the outer edge of the mark, outline included;
//- the OUTCOME is colour AND fill, so it never rests on colour alone:
//  goal = filled dark blue, saved = filled light yellow, off target =
//  open red ring, blocked = open dashed grey ring (where-taken view only,
//  as a blocked shot never reached the goal). ColorBrewer's colour-blind-
//  safe RdYlBu and Greys classes, as in the penalty chart
//  (shared/outcomeEncoding).

interface CircleProps {
    shot: MatchShot;
    x: number;
    y: number;
    //Hovered here or in the other view: a hover-accent ring.
    linked?: boolean;
    //Part of the hovered player's shots (match-window player highlight).
    highlighted?: boolean;
}

export function ShotCircle({ shot, x, y, linked = false, highlighted = false }: CircleProps) {
    const style = SHOT_STYLE[shot.result];
    const r = xgRadius(shot.xg);
    const open = style.fill === "none";
    const strokeWidth = open ? 1.8 : 0.8;
    return (
        <g>
            <circle
                cx={x}
                cy={y}
                r={ringRadius(shot.xg, strokeWidth)}
                fill={open ? "rgba(252,252,251,0.6)" : style.fill}
                fillOpacity={open ? 1 : 0.9}
                stroke={style.stroke}
                strokeWidth={strokeWidth}
                strokeDasharray={style.dash}
            />
            {(linked || highlighted) && (
                <circle cx={x} cy={y} r={r + 3.5} fill="none" stroke={HOVER_ACCENT} strokeWidth={linked ? 2.5 : 2} />
            )}
        </g>
    );
}

//Legend glyph for one outcome (fixed size).
export function ShotLegendGlyph({ result }: { result: ShotResult }) {
    const style = SHOT_STYLE[result];
    const open = style.fill === "none";
    return (
        <svg width={14} height={14} aria-hidden="true" className="shot-glyph">
            <circle
                cx={7}
                cy={7}
                r={5}
                fill={open ? "none" : style.fill}
                stroke={style.stroke}
                strokeWidth={open ? 1.8 : 0.8}
                strokeDasharray={style.dash}
            />
        </svg>
    );
}
