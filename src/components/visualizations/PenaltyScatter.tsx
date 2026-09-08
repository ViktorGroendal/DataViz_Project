import { useState } from "react";
import type { FullPenalties, Penalty } from "../../types/Penalty";
import {
    GOAL_WIDTH_M,
    GOAL_HEIGHT_M,
    goalYToMetres,
    goalZToMetres,
} from "./shared/goalDimensions";
import { fitContain, clamp } from "./shared/layoutUtils";
import {
    OUTCOME_COLOR,
    OUTCOME_SHAPE,
    OUTCOME_LABEL,
    outcomeCategory,
    type ShotOutcomeCategory,
} from "./shared/outcomeEncoding";
import { GoalFrame } from "./shared/GoalFrame";
import { MarkScatterPlot, type ScatterPoint } from "./shared/MarkScatterPlot";
import { ShapeMark } from "./shared/ShapeMark";
import { Legend } from "./shared/Legend";
import { clusterByProximity, type ProximityCluster } from "./shared/clusterPoints";
import { VoronoiHoverOverlay } from "./shared/VoronoiHoverOverlay";

interface Props {
    penalties: FullPenalties;
}

// Fixed visible extent around the goal frame, in metres: how far past each
// post/the crossbar the plot still shows before pinning a point to the
// edge. Fixed rather than fit to the actual data's extremes on purpose --
// see the outlier note below.
const PAD_Y_M = 2.2; // either side of the posts
const PAD_Z_TOP_M = GOAL_HEIGHT_M; // above the crossbar
const PAD_Z_BOTTOM_M = 0.3; // below the ground line, just for mark clearance

const Y_DOMAIN_M: [number, number] = [-PAD_Y_M, GOAL_WIDTH_M + PAD_Y_M];
const Z_DOMAIN_M: [number, number] = [-PAD_Z_BOTTOM_M, GOAL_HEIGHT_M + PAD_Z_TOP_M];

const LEGEND_CATEGORIES: ShotOutcomeCategory[] = ["goal", "save", "miss"];
const MARK_HEIGHT = 11;
// Fill opacity for the ordinary (non-hovered) marks -- semi-transparent so
// that where several penalties land at/near the same spot, the overlap
// itself reads as a visibly darker/denser patch rather than fully hiding
// everything but the topmost mark. See ShapeMark's fillOpacity doc.
const BASE_FILL_OPACITY = 0.8;
// Marks within this many pixels of each other are treated as "the same
// spot" for hover purposes -- close enough that picking one out from the
// others by cursor position alone isn't realistic at this mark size.
const CLUSTER_TOLERANCE_PX = 10;
// How large (and how much more opaque/thicker-outlined) a hovered mark's
// emphasised redraw is, relative to its normal size -- this is the
// "bring to front" step: rather than reordering the underlying marks,
// an emphasised copy of the hovered cluster is drawn last, on top of
// everything else.
const EMPHASIS_SCALE = 1.5;

// Every penalty of the season, plotted at its goal-mouth location and
// marked by outcome using a colour+shape glyph (see outcomeEncoding.ts)
// instead of an SVG icon -- colourblind-safe and legible in greyscale.
// Reuses the same GoalFrame as the goal-density heatmap so both charts
// agree on what a goal looks like.
//
// With 92 penalties packed into one goal frame, many land close enough
// together to overlap -- hovering resolves this via a Voronoi diagram
// (VoronoiHoverOverlay) over proximity-clustered points (clusterPoints.ts)
// rather than each mark's own tiny hitbox: hovering near a cluster
// highlights and lists every penalty in it, not just whichever one
// happens to be drawn on top.
//
// Unlike the heatmap, a miss can land anywhere -- including well outside
// the frame -- so the visible area is padded beyond the posts/crossbar by
// a fixed amount (not fit to this dataset's actual extremes) and any
// point further out than that is pinned to the nearest edge rather than
// shown at its literal position. That's deliberate: this dataset has one
// penalty (GW2, miss, goal_mouth_z=81.9) whose linearly-extrapolated
// height would be ~5.3m -- more than double the next-highest value
// (39.9 -> ~2.6m) -- which looks like a data issue rather than a real
// "over the stand" miss. Worth checking at the source; pinning it to the
// edge here avoids letting one questionable row shrink every other point
// on the chart.
export function PenaltyScatter({ penalties }: Props) {
    const [hoveredCluster, setHoveredCluster] = useState<ProximityCluster<Penalty> | null>(null);
    const [pointerPosition, setPointerPosition] = useState<{ x: number; y: number } | null>(null);

    const width = 700;

    const margin = { top: 20, right: 20, left: 20 };
    const legendGap = 20;
    const legendRowHeight = 20;
    const availableHeight = 400;

    const height = margin.top + availableHeight + legendGap + legendRowHeight;
    const availableWidth = width - margin.left - margin.right;

    const fit = fitContain(
        { width: Y_DOMAIN_M[1] - Y_DOMAIN_M[0], height: Z_DOMAIN_M[1] - Z_DOMAIN_M[0] },
        { width: availableWidth, height: availableHeight }
    );

    function yPx(yMetres: number): number {
        return margin.left + fit.offsetX + (yMetres - Y_DOMAIN_M[0]) * fit.scale;
    }

    function zPx(zMetres: number): number {
        return margin.top + fit.offsetY + (Z_DOMAIN_M[1] - zMetres) * fit.scale;
    }

    const frameLeftPx = yPx(0);
    const frameRightPx = yPx(GOAL_WIDTH_M);
    const frameTopPx = zPx(GOAL_HEIGHT_M);
    const frameBottomPx = zPx(0);

    const points: ScatterPoint<Penalty>[] = penalties.rows.map(penalty => {
        const yMetres = clamp(
            goalYToMetres(penalty.goalMouthY),
            Y_DOMAIN_M[0],
            Y_DOMAIN_M[1]
        );
        const zMetres = clamp(
            goalZToMetres(penalty.goalMouthZ),
            Z_DOMAIN_M[0],
            Z_DOMAIN_M[1]
        );

        return { x: yMetres, y: zMetres, data: penalty };
    });

    // Same points, in pixel space, for clustering/hover -- kept separate
    // from the data-space `points` MarkScatterPlot renders from, since
    // hover proximity has to be judged in the same units the marks are
    // actually drawn in.
    const pixelPoints = points.map(point => ({
        x: yPx(point.x),
        y: zPx(point.y),
        data: point.data as Penalty,
    }));

    const clusters = clusterByProximity(pixelPoints, CLUSTER_TOLERANCE_PX);

    function handleHover(
        cluster: (typeof clusters)[number] | null,
        event: React.MouseEvent | null
    ) {
        setHoveredCluster(cluster);
        setPointerPosition(event ? { x: event.clientX, y: event.clientY } : null);
    }

    const legendItems = LEGEND_CATEGORIES.map(category => ({
        label: OUTCOME_LABEL[category],
        renderSwatch: (swatchSize: number) => (
            <ShapeMark
                shape={OUTCOME_SHAPE[category]}
                color={OUTCOME_COLOR[category]}
                x={0}
                y={0}
                height={Math.min(MARK_HEIGHT, swatchSize)}
            />
        ),
    }));

    const sortedHoveredItems = hoveredCluster
        ? [...hoveredCluster.items].sort((a, b) => a.data.minute - b.data.minute)
        : [];

    return (
        <>
            <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
                <GoalFrame
                    x={frameLeftPx}
                    y={frameTopPx}
                    width={frameRightPx - frameLeftPx}
                    height={frameBottomPx - frameTopPx}
                />

                <MarkScatterPlot
                    points={points}
                    xScale={yPx}
                    yScale={zPx}
                    renderMark={(point, x, y) => {
                        const category = outcomeCategory((point.data as Penalty).outcome);
                        return (
                            <ShapeMark
                                shape={OUTCOME_SHAPE[category]}
                                color={OUTCOME_COLOR[category]}
                                x={x}
                                y={y}
                                height={MARK_HEIGHT}
                                fillOpacity={BASE_FILL_OPACITY}
                            />
                        );
                    }}
                />

                <VoronoiHoverOverlay
                    points={clusters.map(cluster => ({ x: cluster.x, y: cluster.y, data: cluster }))}
                    width={width}
                    height={height}
                    onHover={(point, event) => handleHover(point ? point.data : null, event)}
                />

                {hoveredCluster && (
                    <g pointerEvents="none">
                        {hoveredCluster.items.map((item, index) => {
                            const category = outcomeCategory(item.data.outcome);
                            return (
                                <ShapeMark
                                    key={index}
                                    shape={OUTCOME_SHAPE[category]}
                                    color={OUTCOME_COLOR[category]}
                                    x={item.x}
                                    y={item.y}
                                    height={MARK_HEIGHT * EMPHASIS_SCALE}
                                    fillOpacity={1}
                                    strokeWidth={2}
                                />
                            );
                        })}
                    </g>
                )}

                <Legend
                    items={legendItems}
                    x={margin.left}
                    y={margin.top + availableHeight + legendGap}
                />
            </svg>

            {hoveredCluster && pointerPosition && (
                <div
                    style={{
                        position: "fixed",
                        left: pointerPosition.x + 14,
                        top: pointerPosition.y + 14,
                        background: "#1f1f1f",
                        color: "#fff",
                        borderRadius: 6,
                        padding: "6px 10px",
                        fontSize: 12,
                        lineHeight: 1.5,
                        pointerEvents: "none",
                        zIndex: 20,
                        boxShadow: "0 2px 8px rgba(0, 0, 0, 0.35)",
                    }}
                >
                    <div style={{ fontWeight: 600 }}>
                        {hoveredCluster.items.length}{" "}
                        {hoveredCluster.items.length === 1 ? "penalty" : "penalties"} here
                    </div>

                    {sortedHoveredItems.map((item, index) => {
                        const penalty = item.data;
                        const minuteLabel =
                            penalty.addedTime > 0
                                ? `${penalty.minute}+${penalty.addedTime}'`
                                : `${penalty.minute}'`;

                        return (
                            <div key={index}>
                                GW{penalty.gameweek} &middot; {minuteLabel} &mdash; {penalty.playerName} (
                                {penalty.teamName}) &mdash;{" "}
                                {OUTCOME_LABEL[outcomeCategory(penalty.outcome)]}
                            </div>
                        );
                    })}
                </div>
            )}
        </>
    );
}
