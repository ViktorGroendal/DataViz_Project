import * as d3 from "d3";

//Identity of the compared items (A-F) in the comparison window.
//
//Fixed item colours, not club colours: two benched performances are often
//from the same club, and club colour already means "selected club" in the
//Overview. The six hues are kept apart from every state colour in the app
//(win / draw / loss and the hover violet from shared/stateColours.ts, the
//match window's amber and the context grey): at least ΔE 20 in normal
//vision and in simulated deuteranopia, protanopia and tritanopia, and at
//least ΔE 22 from each other. Every item colour keeps at least 3:1
//contrast against the window surface in all four views; A and B also
//differ in lightness (2.4:1), so the main pair survives greyscale.
//
//Colour is never the only channel: each item also has its own SHAPE and its
//LETTER, so items stay apart in greyscale and when two hues look alike to a
//viewer (redundant 1-to-n mapping onto colour and shape, Reading02 p.9).
//
//Text stays in the ink colour; the item colour sits in the mark next to it
//(the house rule in styles/MainHub.css).

export type ItemShape = "circle" | "square" | "diamond" | "triangle" | "cross" | "star";

export interface CompareItem {
    letter: string;
    colour: string;
    shape: ItemShape;
}

export const COMPARE_ITEMS: CompareItem[] = [
    { letter: "A", colour: "#4d66cc", shape: "circle" },
    { letter: "B", colour: "#6d0d06", shape: "square" },
    { letter: "C", colour: "#2a043b", shape: "diamond" },
    { letter: "D", colour: "#a37e58", shape: "triangle" },
    { letter: "E", colour: "#af4c9b", shape: "cross" },
    { letter: "F", colour: "#510e2a", shape: "star" },
];

//Grey for the season context behind the compared items (3.4:1 on the
//surface, so the histograms stay visible, but clearly quieter than ink).
export const CONTEXT_GREY = "#8a8984";
export const CONTEXT_LIGHT = "#d6d5d0";
export const SURFACE = "#fcfcfb";

const SYMBOL = {
    circle: d3.symbolCircle,
    square: d3.symbolSquare,
    diamond: d3.symbolDiamond,
    triangle: d3.symbolTriangle,
    cross: d3.symbolCross,
    star: d3.symbolStar,
} as const;

//Rough area factors so the six shapes look about equally heavy at one size.
const AREA_FACTOR: Record<ItemShape, number> = {
    circle: 1,
    square: 0.85,
    diamond: 0.85,
    triangle: 1.05,
    cross: 0.95,
    star: 1.1,
};

export function symbolPath(shape: ItemShape, size: number): string {
    return d3.symbol(SYMBOL[shape], size * AREA_FACTOR[shape])() ?? "";
}

//Hover linking: the hovered item stays as it is, the others are dimmed
//(highlighting by de-emphasis, Lecture04 s47).
export function dimClass(hovered: string | null, letter: string): string | undefined {
    return hovered !== null && hovered !== letter ? "cmp-dim" : undefined;
}

//Thousands separators ("10,711"). One shared formatter: toLocaleString()
//builds a new one on every call, which adds up over hundreds of tooltips.
export const formatCount = new Intl.NumberFormat("en-GB").format;

//Line pattern per compared item (by position), shared by every chart that
//overlays the items' lines, so overlaid lines differ by more than colour.
export const DASHES = [undefined, "7 4", "2 3", "9 3 2 3", "4 2", "1 2"];
