import { BREWER } from "./categoricalPalette";
import type { MarkShape } from "./ShapeMark";

export type ShotOutcomeCategory = "goal" | "save" | "miss";

// Redundant colour + shape encoding for the three shot-outcome categories:
// colour and shape independently identify the same category, so a reader
// who can't tell the colours apart (colourblindness, greyscale print) can
// still read the shape, and a reader who can't tell the shapes apart at a
// glance can still read the colour. This is the same "redundant encoding
// reinforces the message" idea from this course's week1 reading notes,
// applied to accessibility instead of emphasis.
//
// Colours are three classes of ColorBrewer's colour-blind-safe diverging
// RdYlBu scheme (see categoricalPalette.ts), read as an ordinal outcome:
// blue for a goal, the yellow midpoint for a save, red for a miss, goal and
// miss five classes either side of the midpoint -- deliberately not the
// intuitive red-for-miss/green-for-goal instinct, because red-green is
// exactly the pair that's hardest to tell apart for the most common form of
// colour blindness (deuteranopia/protanopia).
export const OUTCOME_COLOR: Record<ShotOutcomeCategory, string> = {
    goal: BREWER.goalBlue,
    save: BREWER.savedYellow,
    miss: BREWER.missRed,
};

// Shapes as suggested for the three outcomes: a filled circle for a goal,
// a triangle for a save, a square for a miss.
export const OUTCOME_SHAPE: Record<ShotOutcomeCategory, MarkShape> = {
    goal: "circle",
    save: "triangle",
    miss: "square",
};

export const OUTCOME_LABEL: Record<ShotOutcomeCategory, string> = {
    goal: "Goal",
    save: "Save",
    miss: "Miss",
};

// Reduces any raw shot/penalty outcome string to one of the three encoded
// categories above. Anything that isn't a clean "goal" or "save" (a post,
// a block, an own goal, ...) reads as a miss -- there's no separate
// post/block glyph, and "didn't go in, wasn't stopped by the keeper" is
// what a miss mark communicates regardless of exactly how.
export function outcomeCategory(outcome: string): ShotOutcomeCategory {
    if (outcome === "goal") {
        return "goal";
    }

    if (outcome === "save") {
        return "save";
    }

    return "miss";
}
