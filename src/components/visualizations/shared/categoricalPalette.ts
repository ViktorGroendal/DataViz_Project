// Colourblind-safe qualitative (categorical) colour schemes, from Paul
// Tol's colour-scheme notes (https://sronpersonalpages.nl/~pault/) -- the
// same source already used elsewhere in this project for the sequential
// goal-density scale (see colorscale_goal_density.md). Sequential scales
// and qualitative scales solve different problems: a sequential scale
// (inferno/magma) encodes an *ordered quantity* ("how much"), while these
// encode an *unordered category* ("which one") -- goal/save/miss has no
// inherent order, so it needs a qualitative scheme, not a slice of the
// sequential one.
//
// Per this course's own week2 reading notes (Mackinlay/Wattenberg
// effectiveness ranking, fig 3.3), hue and shape both rank near the top
// for *nominal* data specifically, which is exactly what an outcome
// category (goal/save/miss) is -- unlike a quantity, there's no "more or
// less" for hue to fail at conveying here.
//
// TOL_HIGH_CONTRAST is Tol's scheme for exactly this situation: at most 3
// categories, and "optimized for contrast" -- the 3 colours were chosen so
// they also differ in *lightness*, not just hue, so they stay
// distinguishable in greyscale/monochrome printing and for readers with
// colour vision deficiencies who can't rely on hue alone. That lightness
// difference matters because these same week2 notes rank lightness as
// effective across nominal, ordinal, *and* quantitative data -- it's the
// one channel that basically never fails -- so a scheme that leans on
// lightness as well as hue is doing double duty rather than betting
// everything on hue discrimination.
export const TOL_HIGH_CONTRAST = {
    blue: "#004488",
    yellow: "#DDAA33",
    red: "#BB5566",
} as const;

// Tol's larger 7-colour "Bright" qualitative scheme, for when more than 3
// categories are needed elsewhere in the dashboard (e.g. per-club colour
// coding). Not used by the goal/save/miss encoding -- kept here so any
// future categorical chart has a colourblind-safe option ready without
// reaching for d3's default (non-colourblind-safe) category10.
export const TOL_BRIGHT = {
    blue: "#4477AA",
    red: "#EE6677",
    green: "#228833",
    yellow: "#CCBB44",
    cyan: "#66CCEE",
    purple: "#AA3377",
    grey: "#BBBBBB",
} as const;
