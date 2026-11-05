//The bench: matches and player performances the user puts aside while
//exploring (Sedig & Parsons' storing / retrieving action pattern - "put
//aside for later use, or bring stored items back into usage", Reading04
//Table 4.2). Only ids are stored; every number shown for a benched item is
//read from the data when it is drawn, so the bench can never show a value
//the data does not have.

export interface BenchedPerformance {
    matchIndex: number;
    playerId: string;
}

export interface Bench {
    matches: number[];
    performances: BenchedPerformance[];
}

export const EMPTY_BENCH: Bench = { matches: [], performances: [] };

//At most this many items side by side in the comparison window (A-F).
export const MAX_COMPARE = 6;

const BENCH_KEY = "pl-explorer.bench.v1";

export function loadBench(): Bench {
    try {
        const raw = window.localStorage.getItem(BENCH_KEY);
        if (!raw) {
            return EMPTY_BENCH;
        }
        const parsed = JSON.parse(raw) as Partial<Bench>;
        return {
            matches: Array.isArray(parsed.matches) ? parsed.matches.filter(Number.isInteger) : [],
            performances: Array.isArray(parsed.performances)
                ? parsed.performances.filter(
                      item => Number.isInteger(item?.matchIndex) && typeof item?.playerId === "string"
                  )
                : [],
        };
    } catch {
        //Blocked / corrupt storage: start with an empty bench.
        return EMPTY_BENCH;
    }
}

export function storeBench(bench: Bench) {
    try {
        window.localStorage.setItem(BENCH_KEY, JSON.stringify(bench));
    } catch {
        //Storage full or blocked: the bench just won't survive a reload.
    }
}

export function hasMatch(bench: Bench, matchIndex: number): boolean {
    return bench.matches.includes(matchIndex);
}

export function hasPerformance(bench: Bench, matchIndex: number, playerId: string): boolean {
    return bench.performances.some(item => item.matchIndex === matchIndex && item.playerId === playerId);
}

//Benching something that is already on the bench takes it off again.
export function toggleMatch(bench: Bench, matchIndex: number): Bench {
    return hasMatch(bench, matchIndex)
        ? { ...bench, matches: bench.matches.filter(index => index !== matchIndex) }
        : { ...bench, matches: [...bench.matches, matchIndex] };
}

export function togglePerformance(bench: Bench, matchIndex: number, playerId: string): Bench {
    return hasPerformance(bench, matchIndex, playerId)
        ? {
              ...bench,
              performances: bench.performances.filter(
                  item => !(item.matchIndex === matchIndex && item.playerId === playerId)
              ),
          }
        : { ...bench, performances: [...bench.performances, { matchIndex, playerId }] };
}
