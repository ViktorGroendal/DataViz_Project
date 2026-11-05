//The app's state colours, in one place (light mode only).
//
//- Results (form chart, mini-league): an ordinal W / D / L scale with ends
//  that differ in hue AND lightness - dark navy, mid grey, orange - so no
//  red-green pair and the two ends stay apart in greyscale (Lecture02 s73,
//  s81). Every result colour keeps >= 3:1 against the surface in normal
//  vision and simulated deuteranopia, protanopia and tritanopia.
//- Hover (brushing & linking): one violet that no club uses, kept apart
//  from the result colours (min ΔE 28 in all four views), so "under the
//  pointer" never reads as a result or a club. Mirrors --color-brush-hover
//  in styles/MainHub.css.
//
//Colour is never the only channel: results also get their letter where a
//cell is large enough, hover also gets a thicker outline / halo.

export const RESULT_COLOUR = {
    W: "#08347e",
    D: "#5d5d5d",
    L: "#cd7126",
} as const;

//Ink for a letter drawn on each result colour (>= 4.5:1).
export const RESULT_INK = {
    W: "#ffffff",
    D: "#ffffff",
    L: "#0b0b0b",
} as const;

export const HOVER_ACCENT = "#8a21fc";
