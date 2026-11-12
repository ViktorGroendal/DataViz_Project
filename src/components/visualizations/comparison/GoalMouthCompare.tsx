import * as d3 from "d3";
import { memo } from "react";
import type { MatchShot } from "../../../types/MatchDetail";
import { GOAL_HEIGHT_M, GOAL_WIDTH_M } from "../shared/goalDimensions";
import { ringRadius } from "../shared/xgArea";
import { XgSizeKey } from "../shared/XgSizeKey";
import { minuteText } from "../match/matchVisuals";
import { SURFACE, dimClass, type CompareItem, formatCount } from "./compareItems";
import { ItemBadge } from "./ItemMark";
import { ChartLegend, LegendGroup, LegendItem } from "../shared/ChartLegend";
import { GRID_COLUMNS, GRID_ROWS, placeOnTarget } from "./seasonContext";

//Where the compared items' on-target shots went, seen from the front of
//the goal they were aimed at (the same view as the match window's shot map
//and the penalty map). One small multiple per goal - per attacking team for
//a match, per player for a performance - on identical scales. Filled =
//goal, open = saved; the circle's AREA is the shot's xG (shared/xgArea.ts).
//Behind the marks, in grey, where all on-target shots of the season went:
//a sequential grey scale, darker = more shots in that cell, with a legend
//and the count on hover. Own goals are not shots and don't appear.

export interface GoalMouthPanel {
    item: CompareItem;
    title: string;
    goals: { label: string; shots: MatchShot[] }[];
}

interface Grid {
    counts: number[][];
    n: number;
}

interface Props {
    panels: GoalMouthPanel[];
    grid: Grid;
    hovered: string | null;
    onHover: (letter: string | null) => void;
}

const PANEL_W = 300;
const GOAL_W = PANEL_W - 24;
const GOAL_H = GOAL_W / (GOAL_WIDTH_M / GOAL_HEIGHT_M);
const LIGHT = "#f4f3ef";
const DARK = "#a9a7a0";
const shade = d3.interpolateRgb(LIGHT, DARK);

const LEFT = 12;
const TOP = 20;
const goalX = d3.scaleLinear().domain([0, GOAL_WIDTH_M]).range([LEFT, LEFT + GOAL_W]);
const goalZ = d3.scaleLinear().domain([0, GOAL_HEIGHT_M]).range([TOP + GOAL_H, TOP]);

//The season grid behind one goal (72 cells with their counts on hover).
//Memoised on the grid, which is computed once per window, so hovering the
//compared items doesn't rebuild it.
const SeasonCells = memo(function SeasonCells({ grid }: { grid: Grid }) {
    const maxCount = d3.max(grid.counts.flat()) || 1;
    const cellW = GOAL_WIDTH_M / GRID_COLUMNS;
    const cellH = GOAL_HEIGHT_M / GRID_ROWS;
    return (
        <g>
            {grid.counts.map((column, i) =>
                column.map((count, j) => (
                    <rect
                        key={`${i}-${j}`}
                        className="cmp-goal-cell"
                        x={goalX(i * cellW)}
                        width={goalX(cellW) - goalX(0)}
                        y={goalZ((j + 1) * cellH)}
                        height={goalZ(0) - goalZ(cellH)}
                        fill={count === 0 ? "transparent" : shade(count / maxCount)}
                    >
                        <title>
                            {`Season: ${formatCount(count)} of ${formatCount(grid.n)} on-target shots went in this cell (${(
                                (count / grid.n) *
                                100
                            ).toFixed(1)} %)`}
                        </title>
                    </rect>
                ))
            )}
        </g>
    );
});

function Goal({ item, shots, label, grid }: { item: CompareItem; shots: MatchShot[]; label: string; grid: Grid }) {
    const left = LEFT;
    const top = TOP;
    const x = goalX;
    const z = goalZ;
    const placed = shots
        .map(shot => ({ shot, at: placeOnTarget(shot) }))
        .filter((entry): entry is { shot: MatchShot; at: NonNullable<ReturnType<typeof placeOnTarget>> } => entry.at !== null)
        .sort((a, b) => b.shot.xg - a.shot.xg);
    const goals = placed.filter(p => p.shot.result === "goal").length;
    return (
        <g>
            <text className="cmp-stat" x={left} y={12}>
                {label}
            </text>
            <SeasonCells grid={grid} />
            <path
                d={`M${x(0)},${z(0)}V${z(GOAL_HEIGHT_M)}H${x(GOAL_WIDTH_M)}V${z(0)}`}
                fill="none"
                stroke="#0b0b0b"
                strokeWidth={3}
                pointerEvents="none"
            />
            <line className="cmp-zero" x1={x(0) - 10} x2={x(GOAL_WIDTH_M) + 10} y1={z(0)} y2={z(0)} />
            {placed.map(({ shot, at }, i) => {
                const goal = shot.result === "goal";
                const cx = x(Math.min(GOAL_WIDTH_M, Math.max(0, at.xM)));
                const cy = z(Math.min(GOAL_HEIGHT_M, Math.max(0, at.zM)));
                //Outer edge = the xG area. A light halo (1.2 px, inside that
                //edge) keeps every mark at 3:1 against the darkest grey cells.
                return (
                    <g key={i}>
                        <title>
                            {`${shot.playerName} ${minuteText(shot)} · ${goal ? "goal" : "saved"} · xG ${shot.xg.toFixed(2)}`}
                        </title>
                        <circle cx={cx} cy={cy} r={ringRadius(shot.xg, 0)} fill={SURFACE} />
                        <circle
                            cx={cx}
                            cy={cy}
                            r={goal ? Math.max(0.8, ringRadius(shot.xg, 2.4)) : ringRadius(shot.xg, 2.4 + 1.8)}
                            fill={goal ? item.colour : SURFACE}
                            stroke={goal ? "none" : item.colour}
                            strokeWidth={1.8}
                        />
                    </g>
                );
            })}
            <text className="cmp-tick" x={left} y={top + GOAL_H + 16}>
                {shots.length === 0
                    ? "no shots"
                    : `${shots.length} shot${shots.length === 1 ? "" : "s"} · ${placed.length} on target · ${goals} scored · ${placed.length - goals} saved`}
            </text>
        </g>
    );
}

//Legend: the marks (in neutral ink - each panel uses its item's colour),
//the xG size key and the season grey scale with its count range.
function Legend({ grid }: { grid: Grid }) {
    const maxCount = d3.max(grid.counts.flat()) || 1;
    const rampW = 90;
    return (
        <ChartLegend>
            <LegendGroup>
                <LegendItem
                    swatch={
                        <svg width={14} height={14} aria-hidden="true">
                            <circle cx={7} cy={7} r={5.5} fill="#52514e" stroke={SURFACE} />
                        </svg>
                    }
                >
                    Goal
                </LegendItem>
                <LegendItem
                    swatch={
                        <svg width={14} height={14} aria-hidden="true">
                            <circle cx={7} cy={7} r={5.1} fill={SURFACE} stroke="#52514e" strokeWidth={1.8} />
                        </svg>
                    }
                >
                    Saved
                </LegendItem>
            </LegendGroup>
            <XgSizeKey />
            <LegendGroup title={`Season’s ${formatCount(grid.n)} on-target shots per cell`}>
                <LegendItem
                    swatch={
                        <svg width={12} height={10} aria-hidden="true">
                            <rect x={0.5} y={0.5} width={11} height={9} fill={SURFACE} stroke="#b4b2a9" strokeWidth={0.5} />
                        </svg>
                    }
                >
                    0
                </LegendItem>
                <LegendItem
                    swatch={
                        <svg width={rampW} height={10} aria-hidden="true">
                            <defs>
                                <linearGradient id="cmp-goal-ramp">
                                    <stop offset="0" stopColor={LIGHT} />
                                    <stop offset="1" stopColor={DARK} />
                                </linearGradient>
                            </defs>
                            <rect x={0.5} y={0.5} width={rampW - 1} height={9} fill="url(#cmp-goal-ramp)" stroke="#b4b2a9" strokeWidth={0.5} />
                        </svg>
                    }
                >
                    1 – {maxCount}
                </LegendItem>
            </LegendGroup>
        </ChartLegend>
    );
}

export function GoalMouthCompare({ panels, grid, hovered, onHover }: Props) {
    const goalBlock = GOAL_H + 46;
    return (
        <>
            <div className="cmp-goals">
                {panels.map(panel => (
                    <div
                        key={panel.item.letter}
                        className={`cmp-goal-panel ${dimClass(hovered, panel.item.letter) ?? ""}`}
                        onMouseEnter={() => onHover(panel.item.letter)}
                        onMouseLeave={() => onHover(null)}
                    >
                        <div className="cmp-goal-title">
                            <ItemBadge item={panel.item} /> {panel.title}
                        </div>
                        <svg width={PANEL_W} height={goalBlock * panel.goals.length} role="img" aria-label={`On-target shots, ${panel.title}`}>
                            {panel.goals.map((goal, k) => (
                                <g key={goal.label} transform={`translate(0, ${goalBlock * k})`}>
                                    <Goal item={panel.item} shots={goal.shots} label={goal.label} grid={grid} />
                                </g>
                            ))}
                        </svg>
                    </div>
                ))}
            </div>
            <Legend grid={grid} />
        </>
    );
}
