import * as d3 from "d3";

export type MarkShape = "circle" | "triangle" | "square";

const SYMBOL_TYPE = {
    circle: d3.symbolCircle,
    triangle: d3.symbolTriangle,
    square: d3.symbolSquare,
} as const;

// d3.symbol sizes every shape by AREA (the `size` argument), not by
// height/width -- so the same `size` value gives a circle, a triangle and
// a square each a different pixel height, because their area-to-height
// relationships differ by geometry. That's fine when the goal is "equal
// visual weight", but here the marks sit on a real spatial axis (height
// above the ground in the goal), so a mark whose own bounding box is
// taller or shorter than another's can subtly bias where its "position"
// reads as sitting, even though both are centred on the same data point.
// Solving for the `size` (area) that produces a given target HEIGHT for
// each shape, derived from d3-shape's own draw() geometry, keeps every
// mark the same height regardless of which shape it is:
//   circle:   height = 2*sqrt(size/pi)      => size = pi * height^2 / 4
//   square:   height = sqrt(size)           => size = height^2
//   triangle: height = sqrt(sqrt(3) * size) => size = height^2 / sqrt(3)
function symbolAreaForHeight(shape: MarkShape, height: number): number {
    switch (shape) {
        case "circle":
            return (Math.PI * height * height) / 4;
        case "square":
            return height * height;
        case "triangle":
            return (height * height) / Math.sqrt(3);
    }
}

interface Props {
    shape: MarkShape;
    color: string;
    x: number;
    y: number;
    // Target pixel HEIGHT of the mark (not an area/radius) -- every shape
    // is solved to come out this tall, so a row of mixed shapes lines up
    // consistently. See symbolAreaForHeight above for why height rather
    // than d3's own area-based sizing.
    height?: number;
    // Fill-only opacity (the stroke stays fully opaque regardless) -- per
    // this course's own week3 reading notes, semi-transparent fill plus a
    // solid outline is what "helps convey value frequency" / "avoid total
    // occlusion" when several marks land at or near the same position:
    // overlapping fills visibly darken/blend where they stack, while the
    // outline keeps each mark's silhouette readable on its own.
    fillOpacity?: number;
    stroke?: string;
    strokeWidth?: number;
    onMouseEnter?: (event: React.MouseEvent<SVGPathElement>) => void;
    onMouseMove?: (event: React.MouseEvent<SVGPathElement>) => void;
    onMouseLeave?: () => void;
}

// A single colour-filled, shape-coded mark (circle / triangle / square) --
// the shape half of a redundant colour+shape categorical encoding. Knows
// nothing about goals or penalties, just draws whichever d3 symbol it's
// told at whatever position/colour it's told, so it's reusable for any
// chart that wants a colourblind-safe category glyph instead of an SVG
// icon or a plain dot.
//
// A thin dark stroke outlines every mark regardless of fill colour -- per
// this course's own week3 reading notes ("adding outlines to each point
// mark helps discern individual units"), and it's what keeps each shape's
// silhouette identifiable even in greyscale/monochrome printing, where
// colour alone means nothing.
export function ShapeMark({
    shape,
    color,
    x,
    y,
    height = 12,
    fillOpacity = 1,
    stroke = "#1a1a1a",
    strokeWidth = 1,
    onMouseEnter,
    onMouseMove,
    onMouseLeave,
}: Props) {
    const path = d3.symbol(SYMBOL_TYPE[shape], symbolAreaForHeight(shape, height))();

    return (
        <path
            d={path ?? undefined}
            transform={`translate(${x}, ${y})`}
            fill={color}
            fillOpacity={fillOpacity}
            stroke={stroke}
            strokeWidth={strokeWidth}
            onMouseEnter={onMouseEnter}
            onMouseMove={onMouseMove}
            onMouseLeave={onMouseLeave}
        />
    );
}
