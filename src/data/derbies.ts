//Derbies / rivalries are NOT part of the match data. This list is written
//by us (the group) so the filters can offer a "Derby" tag; the UI labels it
//as an authored tag, not data. Edit this file to change what counts.
//
//Pairs use the clubs' 3-letter short names from matches.csv.

export interface NamedDerby {
    name: string;
    clubs: [string, string];
}

export const NAMED_DERBIES: NamedDerby[] = [
    { name: "North London", clubs: ["ARS", "TOT"] },
    { name: "Manchester", clubs: ["MCI", "MUN"] },
    { name: "Merseyside", clubs: ["LIV", "EVE"] },
    { name: "Tyne–Wear", clubs: ["NEW", "SUN"] },
    { name: "M23", clubs: ["BHA", "CRY"] },
    { name: "West Midlands", clubs: ["AVL", "WOL"] },
    { name: "Roses", clubs: ["LEE", "MUN"] },
];

//Any two of these playing each other also counts as a (London) derby.
export const LONDON_CLUBS = ["ARS", "BRE", "CHE", "CRY", "FUL", "TOT", "WHU"];

export function derbyName(homeShort: string, awayShort: string): string | null {
    const named = NAMED_DERBIES.find(
        derby =>
            (derby.clubs[0] === homeShort && derby.clubs[1] === awayShort) ||
            (derby.clubs[1] === homeShort && derby.clubs[0] === awayShort)
    );
    if (named) {
        return named.name;
    }
    if (LONDON_CLUBS.includes(homeShort) && LONDON_CLUBS.includes(awayShort)) {
        return "London";
    }
    return null;
}
