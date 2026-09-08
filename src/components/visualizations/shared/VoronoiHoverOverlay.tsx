import { useMemo } from "react";
import * as d3 from "d3";
import type { ClusterPoint } from "./clusterPoints";

interface Props<T> {
    points: ClusterPoint<T>[];
    width: number;
    height: number;
    // How close (in px) the pointer has to be to the nearest point to
    // count as hovering it. delaunay.find() always returns *some* nearest
    // point, even one on the far side of an empty chart, so without this
    // cap the last-hovered point would stay "hovered" anywhere the cursor
    // goes.
    maxDistance?: number;
    onHover: (point: ClusterPoint<T> | null, event: React.MouseEvent<SVGRectElement> | null) => void;
}

// An invisible full-area hit target that resolves the pointer to the
// nearest data point via a Delaunay/Voronoi diagram, instead of relying
// on each mark's own (tiny) hitbox. This is the standard fix for hovering
// small or densely-packed point marks: at an ~11px mark height, requiring
// the cursor to land exactly on a mark's own SVG path makes hovering
// unreliable, especially where marks overlap -- a Voronoi diagram instead
// assigns every pixel of the chart to whichever point is closest, so
// hovering "near" a mark is enough. Knows nothing about goals or
// penalties -- generic over whatever point set and payload it's given --
// so any other scatter-style chart with small/dense marks can reuse it.
//
// Assumes the containing <svg> isn't CSS-scaled (its width/height
// attributes match its viewBox 1:1), so the pointer's position relative
// to this rect's bounding box can be used directly as SVG user-space
// coordinates -- true for this chart's fixed-width layout, but would need
// revisiting if the chart became responsive.
export function VoronoiHoverOverlay<T>({
    points,
    width,
    height,
    maxDistance = 16,
    onHover,
}: Props<T>) {
    const delaunay = useMemo(() => d3.Delaunay.from(points, p => p.x, p => p.y), [points]);

    function handleMove(event: React.MouseEvent<SVGRectElement>) {
        if (points.length === 0) {
            onHover(null, null);
            return;
        }

        const rect = event.currentTarget.getBoundingClientRect();
        const x = event.clientX - rect.left;
        const y = event.clientY - rect.top;

        const point = points[delaunay.find(x, y)];
        const distance = Math.hypot(point.x - x, point.y - y);

        onHover(distance <= maxDistance ? point : null, event);
    }

    return (
        // fill="transparent" rather than "none" on purpose: an SVG
        // element only counts as a pointer-event target where it's
        // "painted" -- fill="none" opts a shape out of hit-testing
        // entirely, while a fully-transparent colour still counts as
        // painted, so this stays invisible AND clickable/hoverable.
        <rect
            x={0}
            y={0}
            width={width}
            height={height}
            fill="transparent"
            onMouseMove={handleMove}
            onMouseLeave={() => onHover(null, null)}
        />
    );
}
