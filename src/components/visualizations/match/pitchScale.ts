//Pitch geometry shared by the shot maps and the lineups.
//
//Pitches are drawn to scale (105 x 68 m) and vertical, with the team always
//attacking UPWARDS - every pitch in the match window has the same
//orientation, so pitches placed side by side can be compared directly
//(juxtaposition with aligned axes, Gleicher et al. 2011). Markings are thin
//and neutral: the pitch is context, the data marks carry the ink.
//
//Data coordinates (see types/MatchDetail.ts), per team:
//  depth  0 (own goal line) .. 100 (goal being attacked), % of length
//  across 0 (right flank) .. 100 (left flank), as seen by that team
//Attacking upwards, the team's right flank is on the RIGHT of the screen.

export const PITCH_LENGTH = 105;
export const PITCH_WIDTH = 68;

export interface PitchScale {
    width: number;
    height: number;
    //Data -> screen.
    x: (across: number) => number;
    y: (depth: number) => number;
    //Metres -> pixels.
    metres: (m: number) => number;
    //Depth (%) shown at the bottom edge: 0 for a full pitch, 50 for a half.
    fromDepth: number;
}

export function pitchScale(width: number, half: boolean): PitchScale {
    const fromDepth = half ? 50 : 0;
    const metres = (m: number) => (m / PITCH_WIDTH) * width;
    const height = metres((PITCH_LENGTH * (100 - fromDepth)) / 100);
    return {
        width,
        height,
        metres,
        fromDepth,
        x: across => width * (1 - Math.min(100, Math.max(0, across)) / 100),
        y: depth => height * (1 - (Math.max(fromDepth, Math.min(100, depth)) - fromDepth) / (100 - fromDepth)),
    };
}
