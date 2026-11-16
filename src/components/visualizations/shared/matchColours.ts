//Colours for the two sides of one match (match pop-up window).
//
//In the match charts the SIDE is encoded by position (home above the zero
//line, away below), which is the strongest channel (Mackinlay's ranking,
//Lecture 2); colour only reinforces it and ties it to the club. Two red
//clubs (e.g. Arsenal v Brentford) would otherwise be indistinguishable, so
//the away side falls back to its secondary colour, then to neutral grey,
//when its colour is too close to the home side's - also under simulated
//red-green colour-vision deficiency (Lecture 2, colour-blind-safe
//colours) - or has too little contrast with the window background.

const MIN_DELTA_E = 20;
const MIN_CONTRAST = 1.5;
const FALLBACK = "#8a8a8a";

export type Rgb = [number, number, number];

export function parse(hex: string | undefined): Rgb | null {
    const match = /^#?([0-9a-f]{6})$/i.exec((hex ?? "").trim());
    if (!match) {
        return null;
    }
    const value = parseInt(match[1], 16);
    return [((value >> 16) & 255) / 255, ((value >> 8) & 255) / 255, (value & 255) / 255];
}

const toLinear = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const toGamma = (c: number) => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055);

//Machado, Oliveira & Fernandes (2009), full severity, in linear RGB. These
//are the same matrices Chrome uses for DevTools > Rendering > "Emulate
//vision deficiencies" (checked pixel for pixel, see docs/colours.md).
export const DEUTERANOPIA = [
    [0.367322, 0.860646, -0.227968],
    [0.280085, 0.672501, 0.047413],
    [-0.01182, 0.04294, 0.968881],
];
export const PROTANOPIA = [
    [0.152286, 1.052583, -0.204868],
    [0.114503, 0.786281, 0.099216],
    [-0.003882, -0.048116, 1.051998],
];

export const TRITANOPIA = [
    [1.255528, -0.076749, -0.178779],
    [-0.078411, 0.930809, 0.147602],
    [0.004733, 0.691367, 0.3039],
];

export function simulate(rgb: Rgb, m: number[][]): Rgb {
    const l = rgb.map(toLinear);
    return m.map(r => toGamma(Math.min(1, Math.max(0, r[0] * l[0] + r[1] * l[1] + r[2] * l[2])))) as Rgb;
}

export function lab(rgb: Rgb): Rgb {
    const [r, g, b] = rgb.map(toLinear);
    const f = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
    const x = f((0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95047);
    const y = f(0.2126 * r + 0.7152 * g + 0.0722 * b);
    const z = f((0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.08883);
    return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
}

function distance(a: Rgb, b: Rgb): number {
    const d = (p: Rgb, q: Rgb) => {
        const [l1, a1, b1] = lab(p);
        const [l2, a2, b2] = lab(q);
        return Math.hypot(l1 - l2, a1 - a2, b1 - b2);
    };
    return Math.min(
        d(a, b),
        d(simulate(a, DEUTERANOPIA), simulate(b, DEUTERANOPIA)),
        d(simulate(a, PROTANOPIA), simulate(b, PROTANOPIA))
    );
}

export function contrast(a: Rgb, b: Rgb): number {
    const lum = (c: Rgb) => {
        const [r, g, bl] = c.map(toLinear);
        return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
    };
    const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
    return (hi + 0.05) / (lo + 0.05);
}

export interface SidePalette {
    primary: string;
    secondary?: string;
}

export function matchSideColours(
    home: SidePalette,
    away: SidePalette,
    background: string
): { home: string; away: string } {
    const bg = parse(background) ?? [1, 1, 1];
    const readable = (hex: string | undefined) => {
        const rgb = parse(hex);
        return rgb !== null && contrast(rgb, bg) >= MIN_CONTRAST;
    };

    const homeColour = [home.primary, home.secondary].find(readable) ?? FALLBACK;
    const homeRgb = parse(homeColour)!;

    const awayColour =
        [away.primary, away.secondary].find(hex => readable(hex) && distance(parse(hex)!, homeRgb) >= MIN_DELTA_E) ??
        FALLBACK;

    //Every mark (lines AND areas) keeps 3:1 against the background.
    return { home: lineColour(homeColour, background), away: lineColour(awayColour, background) };
}

//A club colour made safe for thin lines (e.g. the lineup star glyphs): the
//colour itself when it keeps 3:1 contrast with the background in normal
//vision and under simulated deuteranopia, protanopia and tritanopia (which
//also covers greyscale, as contrast is luminance), otherwise the same hue
//mixed towards black until it does. Areas keep the original club colour.
export function lineColour(hex: string, background: string): string {
    const bg = parse(background) ?? [1, 1, 1];
    const worst = (c: Rgb) =>
        Math.min(contrast(c, bg), ...[DEUTERANOPIA, PROTANOPIA, TRITANOPIA].map(m => contrast(simulate(c, m), simulate(bg, m))));
    let rgb = parse(hex) ?? parse(FALLBACK)!;
    //3.05: headroom for rounding to 8-bit hex.
    for (let i = 0; i < 20 && worst(rgb) < 3.05; i++) {
        rgb = rgb.map(c => c * 0.9) as Rgb;
    }
    const to = (c: number) => Math.round(c * 255).toString(16).padStart(2, "0");
    return `#${rgb.map(to).join("")}`;
}
