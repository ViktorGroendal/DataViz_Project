export interface Point2D {
    x: number;
    y: number;
}

export interface PointGrid {
    rows: number;
    cols: number;
    // counts[row][col] -- row 0 sits at yDomain's minimum, col 0 at
    // xDomain's minimum, i.e. plain ascending cartesian order. It's up to
    // the renderer (see HeatmapGrid's originY) to decide which edge of the
    // screen row 0 belongs to.
    counts: number[][];
    max: number;
}

// Bins a set of 2D points into a rows x cols grid across [xDomain, yDomain].
// Generic over what the points represent -- goal-mouth placement, pitch
// location, or any other 2D density -- so it can be reused across
// visualisations, not just one chart.
export function binPointsToGrid(
    points: Point2D[],
    xDomain: [number, number],
    yDomain: [number, number],
    cols: number,
    rows: number
): PointGrid {
    const counts: number[][] = Array.from({ length: rows }, () =>
        new Array(cols).fill(0)
    );

    const [xMin, xMax] = xDomain;
    const [yMin, yMax] = yDomain;

    for (const point of points) {
        if (
            point.x < xMin ||
            point.x > xMax ||
            point.y < yMin ||
            point.y > yMax
        ) {
            continue;
        }

        const col = Math.min(
            cols - 1,
            Math.floor(((point.x - xMin) / (xMax - xMin)) * cols)
        );

        const row = Math.min(
            rows - 1,
            Math.floor(((point.y - yMin) / (yMax - yMin)) * rows)
        );

        counts[row][col] += 1;
    }

    let max = 0;
    for (const rowValues of counts) {
        for (const value of rowValues) {
            max = Math.max(max, value);
        }
    }

    return { rows, cols, counts, max };
}
