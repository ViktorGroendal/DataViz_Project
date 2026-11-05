import * as d3 from "d3";
import type { MatchShot } from "../../../types/MatchDetail";
import { GOAL_HEIGHT_M, GOAL_WIDTH_M } from "../shared/goalDimensions";
import { minuteText } from "../match/matchVisuals";
import { SURFACE, dimClass, type CompareItem } from "./compareItems";
import { ItemBadge } from "./ItemMark";
import { GRID_COLUMNS, GRID_ROWS, placeOnTarget } from "./seasonContext";

//Where the compared matches' on-target shots went, seen from the front of
//the goal they were aimed at (the same view as the match window's shot map
//and the penalty map). One small multiple per match and attacking team,
//identical scales. Filled = goal, open = saved, mark area ∝ xG. Behind the
//marks, in grey, where all on-target shots of the season went (darker =
//more), as context. Own goals are not shots and don't appear.

export interface GoalMouthMatch {
    item: CompareItem;
    title: string;
    home: { shortName: string; shots: MatchShot[] };
    away: { shortName: string; shots: MatchShot[] };
}

interface Props {
    matches: GoalMouthMatch[];
    grid: { counts: number[][]; n: number };
    hovered: string | null;
    onHover: (letter: string | null) => void;
}

const PANEL_W = 300;
const GOAL_W = PANEL_W - 24;
const GOAL_H = GOAL_W / (GOAL_WIDTH_M / GOAL_HEIGHT_M);
const r = d3.scaleSqrt().domain([0, 1]).range([0, 13]);

function Goal({ item, shots, label, grid }: { item: CompareItem; shots: MatchShot[]; label: string; grid: Props["grid"] }) {
    const left = 12;
    const top = 20;
    const x = d3.scaleLinear().domain([0, GOAL_WIDTH_M]).range([left, left + GOAL_W]);
    const z = d3.scaleLinear().domain([0, GOAL_HEIGHT_M]).range([top + GOAL_H, top]);
    const maxCount = d3.max(grid.counts.flat()) || 1;
    const shade = d3.interpolateRgb("#f4f3ef", "#b9b7b0");
    const placed = shots
        .map(shot => ({ shot, at: placeOnTarget(shot) }))
        .filter((entry): entry is { shot: MatchShot; at: NonNullable<ReturnType<typeof placeOnTarget>> } => entry.at !== null)
        .sort((a, b) => b.shot.xg - a.shot.xg);
    const goals = placed.filter(p => p.shot.result === "goal").length;
    const cellW = GOAL_WIDTH_M / GRID_COLUMNS;
    const cellH = GOAL_HEIGHT_M / GRID_ROWS;
    return (
        <g>
            <text className="cmp-stat" x={left} y={12}>
                {label}
            </text>
            {grid.counts.map((column, i) =>
                column.map((count, j) =>
                    count === 0 ? null : (
                        <rect
                            key={`${i}-${j}`}
                            x={x(i * cellW)}
                            width={x(cellW) - x(0)}
                            y={z((j + 1) * cellH)}
                            height={z(0) - z(cellH)}
                            fill={shade(count / maxCount)}
                        />
                    )
                )
            )}
            <path
                d={`M${x(0)},${z(0)}V${z(GOAL_HEIGHT_M)}H${x(GOAL_WIDTH_M)}V${z(0)}`}
                fill="none"
                stroke="#0b0b0b"
                strokeWidth={3}
            />
            <line className="cmp-zero" x1={x(0) - 10} x2={x(GOAL_WIDTH_M) + 10} y1={z(0)} y2={z(0)} />
            {placed.map(({ shot, at }, i) => {
                const goal = shot.result === "goal";
                return (
                    <circle
                        key={i}
                        cx={x(Math.min(GOAL_WIDTH_M, Math.max(0, at.xM)))}
                        cy={z(Math.min(GOAL_HEIGHT_M, Math.max(0, at.zM)))}
                        r={Math.max(3, r(shot.xg))}
                        fill={goal ? item.colour : SURFACE}
                        stroke={goal ? SURFACE : item.colour}
                        strokeWidth={goal ? 1 : 1.8}
                    >
                        <title>
                            {`${shot.playerName} ${minuteText(shot)} · ${goal ? "goal" : "saved"} · xG ${shot.xg.toFixed(2)}`}
                        </title>
                    </circle>
                );
            })}
            <text className="cmp-tick" x={left} y={top + GOAL_H + 16}>
                {placed.length} on target · {goals} scored · {placed.length - goals} saved
            </text>
        </g>
    );
}

export function GoalMouthCompare({ matches, grid, hovered, onHover }: Props) {
    const goalBlock = GOAL_H + 46;
    return (
        <div className="cmp-goals">
            {matches.map(match => (
                <div
                    key={match.item.letter}
                    className={`cmp-goal-panel ${dimClass(hovered, match.item.letter) ?? ""}`}
                    onMouseEnter={() => onHover(match.item.letter)}
                    onMouseLeave={() => onHover(null)}
                >
                    <div className="cmp-goal-title">
                        <ItemBadge item={match.item} /> {match.title}
                    </div>
                    <svg width={PANEL_W} height={goalBlock * 2} role="img" aria-label={`On-target shots in ${match.title}`}>
                        <Goal item={match.item} shots={match.home.shots} label={`${match.home.shortName} shots (home)`} grid={grid} />
                        <g transform={`translate(0, ${goalBlock})`}>
                            <Goal item={match.item} shots={match.away.shots} label={`${match.away.shortName} shots (away)`} grid={grid} />
                        </g>
                    </svg>
                </div>
            ))}
        </div>
    );
}
