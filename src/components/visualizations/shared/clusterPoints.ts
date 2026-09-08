export interface ClusterPoint<T> {
    x: number;
    y: number;
    data: T;
}

export interface ProximityCluster<T> {
    // Anchor position -- the first member's position, used to site this
    // cluster in a Voronoi diagram (see VoronoiHoverOverlay) and to place
    // a tooltip. Not a centroid: with a small tolerance the members are
    // all close enough that the difference isn't visually meaningful, and
    // an anchor that never moves as members are added is simpler to
    // reason about than a running average.
    x: number;
    y: number;
    items: ClusterPoint<T>[];
}

// Greedily groups points that land within `tolerance` pixels of each
// other into clusters -- points join the first existing cluster they're
// close enough to (by distance to that cluster's anchor), in input order,
// or start a new one. This is what lets a hover meant for "the three
// overlapping marks here" resolve to all three instead of whichever one
// happens to be drawn on top or nearest the cursor.
//
// This is a simple single-link grouping, not a globally optimal
// clustering: a gradual chain of slightly-offset points could all merge
// into one cluster even though its two ends are further apart than
// `tolerance`. Acceptable for a scatter of a few dozen points, where that
// failure mode essentially never comes up -- worth knowing if this gets
// reused for a much larger/denser dataset, where a proper spatial
// clustering algorithm would be worth the extra complexity.
export function clusterByProximity<T>(
    points: ClusterPoint<T>[],
    tolerance: number
): ProximityCluster<T>[] {
    const clusters: ProximityCluster<T>[] = [];

    for (const point of points) {
        const existing = clusters.find(
            cluster => Math.hypot(cluster.x - point.x, cluster.y - point.y) <= tolerance
        );

        if (existing) {
            existing.items.push(point);
        } else {
            clusters.push({ x: point.x, y: point.y, items: [point] });
        }
    }

    return clusters;
}
