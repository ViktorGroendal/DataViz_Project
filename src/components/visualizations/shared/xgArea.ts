//Shot marks: the circle's AREA is the shot's xG, not its radius or diameter
//(Reading03 p.8: size the area, not the radius - otherwise a 0.4 chance
//would look four times the size of a 0.2 chance instead of twice). So the
//radius grows with the square root of xG. Used by every shot view (match
//window and comparison), so one xG has one size everywhere (Lecture04 s44).
//
//The radius is the OUTER edge of the mark, outline included: an outlined
//circle is drawn with its stroke inside that edge (ringRadius), so a thick
//ring doesn't make a chance look bigger than a filled dot of the same xG.
//Chances below about xG 0.012 (2.4% of the season's shots) would be smaller
//than 4 px across and are drawn at the minimum size (stated in every
//legend); everything above is area-true (lie factor 1, TA9 s1, s4).

export const XG_RADIUS_MAX = 18; //outer radius at xG 1
export const MIN_RADIUS = 2;
export const MIN_RADIUS_XG = (MIN_RADIUS / XG_RADIUS_MAX) ** 2;

export function xgRadius(xg: number): number {
    return Math.max(MIN_RADIUS, Math.sqrt(Math.max(0, xg)) * XG_RADIUS_MAX);
}

//Centre-line radius for a circle drawn with this stroke width, so its outer
//edge sits at xgRadius(xg).
export function ringRadius(xg: number, strokeWidth: number): number {
    return Math.max(0.5, xgRadius(xg) - strokeWidth / 2);
}

//Reference sizes for legends.
export const XG_KEY = [0.05, 0.2, 0.5];
