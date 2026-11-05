import { benchHandlers } from "../shared/benchGesture";
import { useState } from "react";
import type { MatchShot, ShotResult } from "../../../types/MatchDetail";
import { GOAL_HEIGHT_M, GOAL_WIDTH_M, goalYToMetres, goalZToMetres } from "../shared/goalDimensions";
import { GoalFrame } from "../shared/GoalFrame";
import { ShapeMark } from "../shared/ShapeMark";
import { OUTCOME_COLOR, OUTCOME_SHAPE } from "../shared/outcomeEncoding";
import { clusterByProximity, type ProximityCluster } from "../shared/clusterPoints";
import { VoronoiHoverOverlay } from "../shared/VoronoiHoverOverlay";
import { BODY_PART, HOVER_ACCENT, SHOT_CATEGORY, SHOT_LABEL, SITUATION, minuteText } from "./matchVisuals";

//One team's shots, shown where they crossed (or would have crossed) the goal
//line - the goal seen from the shooter's point of view, like the penalty
//scatterplot (same GoalFrame, same goal dimensions, same colour + shape
//outcome encoding, same clustered Voronoi hover).
//
//- Goal = blue circle, saved (on target) = yellow triangle, off target
//  (wide / over / post) = red square (Tol's colour-blind-safe scheme,
//  redundant with shape - see shared/outcomeEncoding.ts).
//- Blocked shots never reached the goal (their goal-mouth point in the data
//  is a placeholder), so they are counted but not drawn.
//- The view is a FIXED area around the frame (3.5 m either side of the
//  posts, 3.66 m over the bar), not fitted to each match, so every goal in
//  the window is drawn at the same scale. Most misses miss by a lot - over a
//  third land further out than that - so rather than squeezing the scale,
//  those are pinned to the dashed edge of the view (and the tooltip gives
//  the real distance), the same way the penalty chart handles its outlier.
//- Unlike the penalty chart as it currently stands, left and right are as
//  the SHOOTER sees them: the source's goal-mouth y grows towards the
//  shooter's left (see scripts/compute_match_details.py), so it is mirrored.

const PAD_SIDE_M = 3.5;
const PAD_TOP_M = 3.66;
const PAD_BOTTOM_M = 0.3;
const X_DOMAIN_M: [number, number] = [-PAD_SIDE_M, GOAL_WIDTH_M + PAD_SIDE_M];
const Z_DOMAIN_M: [number, number] = [-PAD_BOTTOM_M, GOAL_HEIGHT_M + PAD_TOP_M];

const BASE_FILL_OPACITY = 0.8;
const EMPHASIS_SCALE = 1.5;
const CLUSTER_TOLERANCE_PX = 10;
const FADED_OPACITY = 0.15;

interface PlacedShot {
    shot: MatchShot;
    //Metres from the shooter's LEFT post / above the ground, before clamping.
    xM: number;
    zM: number;
    pinned: boolean;
}

function place(shot: MatchShot): PlacedShot | null {
    if (shot.result === "blocked" || shot.goalMouthY === null || shot.goalMouthZ === null) {
        return null;
    }
    //goalYToMetres measures from the post at the low end of the source's y
    //scale, which is the shooter's RIGHT post - mirror it.
    const xM = GOAL_WIDTH_M - goalYToMetres(shot.goalMouthY);
    const zM = goalZToMetres(shot.goalMouthZ);
    const pinned = xM < X_DOMAIN_M[0] || xM > X_DOMAIN_M[1] || zM > Z_DOMAIN_M[1];
    return { shot, xM, zM, pinned };
}

//"2.1 m wide of the left post, 1.3 m over the bar" for shots outside the frame.
function missDistance(placed: PlacedShot): string | null {
    const parts: string[] = [];
    if (placed.xM < 0) {
        parts.push(`${(-placed.xM).toFixed(1)} m wide of the left post`);
    } else if (placed.xM > GOAL_WIDTH_M) {
        parts.push(`${(placed.xM - GOAL_WIDTH_M).toFixed(1)} m wide of the right post`);
    }
    if (placed.zM > GOAL_HEIGHT_M) {
        parts.push(`${(placed.zM - GOAL_HEIGHT_M).toFixed(1)} m over the bar`);
    }
    return parts.length > 0 ? parts.join(", ") : null;
}

//Legend glyph for one result, as a tiny inline SVG.
export function ShotGlyph({ result, size = 11 }: { result: ShotResult; size?: number }) {
    const category = SHOT_CATEGORY[result];
    const box = size + 4;
    return (
        <svg width={box} height={box} className="shot-glyph" aria-hidden="true">
            {category ? (
                <ShapeMark
                    shape={OUTCOME_SHAPE[category]}
                    color={OUTCOME_COLOR[category]}
                    x={box / 2}
                    y={box / 2}
                    height={size}
                    fillOpacity={BASE_FILL_OPACITY}
                />
            ) : (
                <circle cx={box / 2} cy={box / 2} r={size / 2} className="shot-map__blocked" />
            )}
        </svg>
    );
}

interface Props {
    shots: MatchShot[];
    width: number;
    //Player highlighted in the match window (hover anywhere), if any.
    highlightedPlayerId: string | null;
    onHoverPlayer?: (playerId: string | null) => void;
    onSelectPlayer?: (playerId: string) => void;
    //Cmd/Ctrl-click: put the shooter's performance on the bench.
    onBenchPlayer?: (playerId: string) => void;
    markHeight?: number;
}

export function ShotMap({ shots, width, highlightedPlayerId, onHoverPlayer, onSelectPlayer, onBenchPlayer, markHeight = 11 }: Props) {
    const [hovered, setHovered] = useState<{
        cluster: ProximityCluster<PlacedShot>;
        clientX: number;
        clientY: number;
    } | null>(null);

    const scale = width / (X_DOMAIN_M[1] - X_DOMAIN_M[0]);
    const height = (Z_DOMAIN_M[1] - Z_DOMAIN_M[0]) * scale;
    const xPx = (m: number) => (Math.min(X_DOMAIN_M[1], Math.max(X_DOMAIN_M[0], m)) - X_DOMAIN_M[0]) * scale;
    const zPx = (m: number) => (Z_DOMAIN_M[1] - Math.min(Z_DOMAIN_M[1], Math.max(Z_DOMAIN_M[0], m))) * scale;

    const placed = shots.map(place).filter((p): p is PlacedShot => p !== null);
    //Goals on top, then saves, then misses; within that, later shots on top.
    const order: Record<string, number> = { off_target: 0, on_target: 1, goal: 2 };
    const ordered = [...placed].sort((a, b) => order[a.shot.result] - order[b.shot.result]);

    const clusters = clusterByProximity(
        ordered.map(p => ({ x: xPx(p.xM), y: zPx(p.zM), data: p })),
        CLUSTER_TOLERANCE_PX
    );

    const frame = { x: xPx(0), y: zPx(GOAL_HEIGHT_M), width: GOAL_WIDTH_M * scale, height: GOAL_HEIGHT_M * scale };
    const postWidth = Math.max(2, 0.12 * scale);

    function playerOf(cluster: ProximityCluster<PlacedShot>): string | null {
        const ids = new Set(cluster.items.map(item => item.data.shot.playerId));
        return ids.size === 1 ? [...ids][0] : null;
    }

    function hover(cluster: ProximityCluster<PlacedShot> | null, event: React.MouseEvent | null) {
        setHovered(cluster && event ? { cluster, clientX: event.clientX, clientY: event.clientY } : null);
        onHoverPlayer?.(cluster ? playerOf(cluster) : null);
    }

    const renderMark = (p: PlacedShot, x: number, y: number, emphasis = false) => {
        const category = SHOT_CATEGORY[p.shot.result]!;
        const isHighlighted = highlightedPlayerId !== null && p.shot.playerId === highlightedPlayerId;
        return (
            <ShapeMark
                shape={OUTCOME_SHAPE[category]}
                color={OUTCOME_COLOR[category]}
                x={x}
                y={y}
                height={emphasis ? markHeight * EMPHASIS_SCALE : markHeight}
                fillOpacity={emphasis ? 1 : BASE_FILL_OPACITY}
                stroke={isHighlighted ? HOVER_ACCENT : undefined}
                strokeWidth={isHighlighted ? 2.5 : emphasis ? 2 : 1}
            />
        );
    };

    const tooltipItems = hovered
        ? [...hovered.cluster.items].sort((a, b) => a.data.shot.minute - b.data.shot.minute)
        : [];

    return (
        <div className="shot-map">
            <svg width={width} height={height} className="shot-map__svg">
                {/* Edge of the view: shots further out are pinned onto it */}
                <rect x={0.5} y={0.5} width={width - 1} height={height - 1} className="shot-map__edge" />
                <g className="shot-map__frame">
                    <GoalFrame {...frame} strokeWidth={postWidth} />
                </g>

                {clusters.flatMap(cluster =>
                    cluster.items.map((item, i) => {
                        const faded = highlightedPlayerId !== null && item.data.shot.playerId !== highlightedPlayerId;
                        return (
                            <g
                                key={`${cluster.x}-${cluster.y}-${i}`}
                                className={`shot-map__shot${faded ? "" : " is-visible"}${
                                    item.data.shot.playerId === highlightedPlayerId ? " is-highlighted" : ""
                                }`}
                                opacity={faded ? FADED_OPACITY : 1}
                            >
                                {renderMark(item.data, item.x, item.y)}
                            </g>
                        );
                    })
                )}

                <g
                    className={onSelectPlayer ? "shot-map__hit is-clickable" : "shot-map__hit"}
                    {...benchHandlers(
                        () => {
                            const playerId = hovered ? playerOf(hovered.cluster) : null;
                            if (playerId && onSelectPlayer) {
                                setHovered(null);
                                onSelectPlayer(playerId);
                            }
                        },
                        () => {
                            const playerId = hovered ? playerOf(hovered.cluster) : null;
                            if (playerId) {
                                onBenchPlayer?.(playerId);
                            }
                        }
                    )}
                >
                    <VoronoiHoverOverlay
                        points={clusters.map(cluster => ({ x: cluster.x, y: cluster.y, data: cluster }))}
                        width={width}
                        height={height}
                        onHover={(point, event) => hover(point ? point.data : null, event)}
                    />
                </g>

                {hovered && (
                    <g pointerEvents="none" className="shot-map__shot">
                        {hovered.cluster.items.map((item, i) => (
                            <g key={i}>{renderMark(item.data, item.x, item.y, true)}</g>
                        ))}
                    </g>
                )}
            </svg>

            {hovered && (
                <div
                    className="match-tooltip"
                    style={{
                        left: hovered.clientX > window.innerWidth - 260 ? undefined : hovered.clientX + 14,
                        right: hovered.clientX > window.innerWidth - 260 ? window.innerWidth - hovered.clientX + 14 : undefined,
                        top: hovered.clientY + 14,
                    }}
                >
                    {tooltipItems.length > 1 && <div className="match-tooltip__meta">{tooltipItems.length} shots here</div>}
                    {tooltipItems.map((item, i) => {
                        const { shot } = item.data;
                        const distance = missDistance(item.data);
                        return (
                            <div key={i} className={i > 0 ? "match-tooltip__block" : undefined}>
                                <div className="match-tooltip__title">
                                    {minuteText(shot)} {shot.playerName}
                                </div>
                                <div>
                                    {SHOT_LABEL[shot.result]}
                                    {shot.outcome === "post" ? " (hit the woodwork)" : ""} ·{" "}
                                    {BODY_PART[shot.bodyPart] ?? shot.bodyPart} · {SITUATION[shot.situation] ?? shot.situation}
                                </div>
                                <div className="match-tooltip__line">
                                    xG {shot.xg.toFixed(2)}
                                    {shot.xgot !== null ? ` · xGOT ${shot.xgot.toFixed(2)}` : ""}
                                    {distance ? ` · ${distance}` : ""}
                                    {item.data.pinned ? " (off the view)" : ""}
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}
        </div>
    );
}
