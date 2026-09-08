// Standard analytics-provider goal-frame coordinates, on the same 0-100
// pitch scale as start_x/start_y: goal_mouth_y runs across the goal's
// width (45.2 = left post, 54.8 = right post), goal_mouth_z runs up the
// goal's height from the ground (0) to the crossbar (~38). Shared so any
// goal-based visualisation (heatmap, shot map, ...) binning or drawing a
// goal frame agrees on the same boundaries.
//
// NB: goal_mouth_y and goal_mouth_z are NOT on the same real-world scale
// as each other -- y is normalised against the full pitch width, z is the
// provider's own separate goal-height scale -- so their domain spans
// (9.6 vs 38) can't be compared directly to work out the goal's true
// shape. For that, use the real-world dimensions below instead.
export const GOAL_Y_DOMAIN: [number, number] = [45.2, 54.8];
export const GOAL_Z_DOMAIN: [number, number] = [0, 38];

// Real-world FIFA goal dimensions (metres), used only to keep a drawn goal
// frame in its true ~3:1 aspect ratio -- independent of grid resolution,
// which is free to make cells non-square.
export const GOAL_WIDTH_M = 7.32;
export const GOAL_HEIGHT_M = 2.44;
export const GOAL_ASPECT_RATIO = GOAL_WIDTH_M / GOAL_HEIGHT_M;

// Converts a raw goal_mouth_y/z value into metres from the left post /
// metres above the ground, by linearly mapping the known GOAL_*_DOMAIN
// onto the known GOAL_*_M size. The conversion is exact for values inside
// the frame (that's what it's calibrated against) and a linear
// extrapolation for values outside it (a shot that missed wide or high) --
// reasonable for a normalised provider coordinate, but not guaranteed
// accurate far outside the frame, since it assumes the scale stays linear
// out there. Callers plotting shots that can miss (not just goals) should
// treat extreme results with suspicion rather than trust them blindly.
export function goalYToMetres(y: number): number {
    const [yMin, yMax] = GOAL_Y_DOMAIN;
    return ((y - yMin) / (yMax - yMin)) * GOAL_WIDTH_M;
}

export function goalZToMetres(z: number): number {
    const [zMin, zMax] = GOAL_Z_DOMAIN;
    return ((z - zMin) / (zMax - zMin)) * GOAL_HEIGHT_M;
}
