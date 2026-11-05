import * as d3 from "d3";

//Identity of the compared items (A-F) in the comparison window.
//
//Fixed item colours, not club colours: two benched performances are often
//from the same club, and club colour already means "selected club" in the
//Overview. The six hues are kept apart from every state colour in the app
//(win / draw / loss, the hover accent, the tab hues and the context grey).
//Every item colour keeps at least 3:1 contrast against the window surface
//in normal vision and in simulated deuteranopia, protanopia and tritanopia.
//
//Colour is never the only channel: each item also has its own SHAPE and its
//LETTER, so items stay apart in greyscale and when two hues look alike to a
//viewer (Lecture02: hue alone is only effective for a handful of nominal
//categories; redundant encoding with shape).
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
    { letter: "A", colour: "#332288", shape: "circle" },
    { letter: "B", colour: "#aa4499", shape: "square" },
    { letter: "C", colour: "#381703", shape: "diamond" },
    { letter: "D", colour: "#5a4d0d", shape: "triangle" },
    { letter: "E", colour: "#7a1f3d", shape: "cross" },
    { letter: "F", colour: "#2a1540", shape: "star" },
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
