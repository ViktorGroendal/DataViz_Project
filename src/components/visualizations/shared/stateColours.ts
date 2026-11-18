import { BREWER } from "./categoricalPalette";

//The app's state colours, in one place (light mode only).
//
//- Results (form chart, mini-league): an ordinal W / D / L scale on
//  ColorBrewer's colour-blind-safe diverging RdBu (shared/categoricalPalette.ts):
//  win and loss five classes either side of the neutral midpoint, and a
//  neutral grey for the draw. Win and loss share their lightness (as a
//  diverging scale is built), the draw is lighter, so the draw recedes and
//  wins and losses stand out; each keeps >= 3:1 against the surface.
//- Hover (brushing & linking): one violet that no club uses, so "under the
//  pointer" never reads as a result or a club. It is an interaction state,
//  not a data scale, and always comes with a thicker outline / halo.
//  Mirrors --color-brush-hover in styles/MainHub.css.
//
//Colour is never the only channel: results also get their letter where a
//cell is large enough, hover also gets a thicker outline / halo.
//Mirrored in FormGrid.css and OverviewTab.css (.ov-swatch--W/D/L).

export const RESULT_COLOUR = {
    W: BREWER.winBlue,
    D: BREWER.neutralGrey,
    L: BREWER.lossRed,
} as const;

//Ink for a letter drawn on each result colour (>= 4.5:1).
export const RESULT_INK = {
    W: "#ffffff",
    D: "#ffffff",
    L: "#ffffff",
} as const;

export const HOVER_ACCENT = "#8a21fc";
