//Line style per selected club, so a selected club is never told apart by
//its colour alone: club colours are not chosen for us, several are close
//(reds, sky blues, claret) and some collapse under colour-vision
//deficiency. The first selected club gets a solid line, the next ones
//dashes / dots, in the order they were selected: a redundant 1-to-n
//mapping of the club onto colour AND line pattern (Reading02 p.9).
//
//The same pattern is drawn in the club chip in the header, which is the
//legend for it.

const PATTERNS = ["", "7 3", "2 2.5", "10 3 2 3", "4 3", "1 3.5", "13 4", "6 2 2 2 2 2"];

export function dashFor(order: number): string | undefined {
    const pattern = PATTERNS[order % PATTERNS.length];
    return pattern === "" ? undefined : pattern;
}

//Selection order (a Set keeps insertion order) -> team code -> pattern index.
export function selectionOrder(selected: Set<string>): Map<string, number> {
    return new Map([...selected].map((code, i) => [code, i]));
}
