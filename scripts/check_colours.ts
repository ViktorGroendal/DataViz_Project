//Colour check for the dashboard: recomputes every number in docs/colours.md.
//
//Run from the project root (Node 22.6 or newer):
//    npm run check-colours
//
//It imports the app's own palette (src/.../categoricalPalette.ts) and colour
//maths (src/.../matchColours.ts), so it checks the colours the app really
//draws. Nothing here is tuned by hand:
//- contrast is the WCAG 2 formula (linked on Lecture02 s71);
//- colour-vision deficiency uses the Machado, Oliveira & Fernandes (2009)
//  matrices, the same ones Chrome uses for DevTools > Rendering > "Emulate
//  vision deficiencies", so every CVD number can be reproduced in the browser.
//Exits with code 1 if a mark the user must see drops below 3:1.

import fs from "node:fs";
import { BREWER } from "../src/components/visualizations/shared/categoricalPalette.ts";
import {
    DEUTERANOPIA,
    PROTANOPIA,
    TRITANOPIA,
    contrast,
    lab,
    lineColour,
    parse,
    simulate,
    type Rgb,
} from "../src/components/visualizations/shared/matchColours.ts";

const SURFACE = "#fcfcfb"; //app background (styles/MainHub.css --color-surface)
const PITCH = "#f2f1ec"; //pitch background (--color-surface-alt)
const HOVER = "#8a21fc"; //shared/stateColours.ts HOVER_ACCENT
const VIEWS: [string, number[][] | null][] = [
    ["normal", null],
    ["protanopia", PROTANOPIA],
    ["deuteranopia", DEUTERANOPIA],
    ["tritanopia", TRITANOPIA],
];

const rgb = (hex: string) => parse(hex)!;
const seen = (c: Rgb, m: number[][] | null) => (m ? simulate(c, m) : c);
const hexOf = (c: Rgb) => "#" + c.map(v => Math.round(v * 255).toString(16).padStart(2, "0")).join("");
const f2 = (n: number) => n.toFixed(2);
const pad = (s: string, n: number) => s.padEnd(n);

//Contrast of a colour against a background in every view (normal + 3 CVD).
function contrasts(hex: string, background: string): number[] {
    return VIEWS.map(([, m]) => contrast(seen(rgb(hex), m), seen(rgb(background), m)));
}

//CIE76 colour difference in CIELAB, in every view.
function deltaE(a: string, b: string): number[] {
    return VIEWS.map(([, m]) => {
        const [l1, a1, b1] = lab(seen(rgb(a), m));
        const [l2, a2, b2] = lab(seen(rgb(b), m));
        return Math.hypot(l1 - l2, a1 - a2, b1 - b2);
    });
}

//---------------------------------------------------------------------------
//1. Worked examples
//---------------------------------------------------------------------------

function workedContrast(name: string, hex: string, background: string) {
    console.log(`\n${name}: ${hex} against the surface ${background}`);
    const lin = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
    const lum = (h: string) => {
        const [r, g, b] = rgb(h);
        const [R, G, B] = [r, g, b].map(lin);
        console.log(
            `  ${h}: sRGB (${[r, g, b].map(v => Math.round(v * 255)).join(", ")}) / 255 = (${[r, g, b].map(f2).join(", ")})`
        );
        console.log(`    linearised: R=${R.toFixed(4)} G=${G.toFixed(4)} B=${B.toFixed(4)}`);
        const L = 0.2126 * R + 0.7152 * G + 0.0722 * B;
        console.log(
            `    L = 0.2126*${R.toFixed(4)} + 0.7152*${G.toFixed(4)} + 0.0722*${B.toFixed(4)} = ${L.toFixed(4)}`
        );
        return L;
    };
    const a = lum(hex);
    const b = lum(background);
    const [hi, lo] = [a, b].sort((x, y) => y - x);
    console.log(`  contrast = (${hi.toFixed(4)} + 0.05) / (${lo.toFixed(4)} + 0.05) = ${f2((hi + 0.05) / (lo + 0.05))} : 1`);
    const views = contrasts(hex, background);
    console.log(
        "  as seen with colour-vision deficiency (same matrices as Chrome DevTools):"
    );
    VIEWS.slice(1).forEach(([v, m], i) => {
        console.log(`    ${pad(v, 13)} ${hex} looks like ${hexOf(simulate(rgb(hex), m!))}, contrast ${f2(views[i + 1])}`);
    });
}

console.log("=== 1. Worked examples ===");
workedContrast("Example A, the Conference League colour (PuBu 9, class 6)", BREWER.conferenceLeague, SURFACE);

console.log(`\nExample B, Leeds' club colour #FFE003 is too light, so it is darkened in its own hue`);
{
    let c = rgb("#FFE003");
    const worst = (x: Rgb) => Math.min(...VIEWS.map(([, m]) => contrast(seen(x, m), seen(rgb(SURFACE), m))));
    for (let i = 0; i < 20; i++) {
        console.log(`  step ${i}: ${hexOf(c)}  worst contrast over the four views ${f2(worst(c))}`);
        if (worst(c) >= 3.05) {
            break;
        }
        c = c.map(v => v * 0.9) as Rgb;
    }
    console.log(`  the app uses ${lineColour("#FFE003", SURFACE)} (lineColour in shared/matchColours.ts)`);
}

//---------------------------------------------------------------------------
//2. Every colour against its background
//---------------------------------------------------------------------------

interface Entry {
    scale: string;
    name: string;
    hex: string;
    source: string;
    background: string;
    //false: not required to reach 3:1 on its own (reason printed).
    required: boolean;
    note?: string;
}

const ENTRIES: Entry[] = [
    { scale: "Results", name: "Win", hex: BREWER.winBlue, source: "RdBu 11, class 11", background: SURFACE, required: true },
    { scale: "Results", name: "Draw", hex: BREWER.neutralGrey, source: "Greys 9, class 6", background: SURFACE, required: true },
    { scale: "Results", name: "Loss", hex: BREWER.lossRed, source: "RdBu 11, class 1", background: SURFACE, required: true },
    { scale: "Shots", name: "Goal", hex: BREWER.goalBlue, source: "RdYlBu 11, class 11", background: PITCH, required: true },
    {
        scale: "Shots",
        name: "Saved",
        hex: BREWER.savedYellow,
        source: "RdYlBu 11, class 6",
        background: PITCH,
        required: false,
        note: "fill only; the mark is outlined in #0b0b0b",
    },
    { scale: "Shots", name: "Off target", hex: BREWER.missRed, source: "RdYlBu 11, class 1", background: PITCH, required: true },
    { scale: "Shots", name: "Blocked", hex: BREWER.neutralGrey, source: "Greys 9, class 6", background: PITCH, required: true },
    { scale: "Zones", name: "Champions L.", hex: BREWER.championsLeague, source: "PuBu 9, class 8", background: SURFACE, required: true },
    { scale: "Zones", name: "Europa L.", hex: BREWER.europaLeague, source: "PuBu 9, class 7", background: SURFACE, required: true },
    { scale: "Zones", name: "Conference L.", hex: BREWER.conferenceLeague, source: "PuBu 9, class 6", background: SURFACE, required: true },
    { scale: "Zones", name: "Relegation", hex: BREWER.relegation, source: "RdBu 11, class 1", background: SURFACE, required: true },
    ...BREWER.items.map((hex, i) => ({
        scale: "Compared items",
        name: "ABCDEF"[i],
        hex,
        source: ["Paired 4, class 2", "Paired 4, class 4", "BrBG 11, class 1", "PuRd 9, class 7", "BuPu 9, class 8", "Oranges 9, class 8"][i],
        background: SURFACE,
        required: true,
    })),
    { scale: "Interaction", name: "Hover", hex: HOVER, source: "own (no club uses it)", background: SURFACE, required: true },
    { scale: "Interaction", name: "Mark outline", hex: "#0b0b0b", source: "ink", background: PITCH, required: true },
];

let failures = 0;
console.log("\n=== 2. Contrast against the background (>= 3:1 required) ===");
console.log(
    `${pad("scale", 15)}${pad("colour", 14)}${pad("hex", 9)}${pad("source", 22)}${pad("bg", 9)}normal  protan  deutan  tritan  result`
);
for (const e of ENTRIES) {
    const c = contrasts(e.hex, e.background);
    const ok = Math.min(...c) >= 3;
    if (e.required && !ok) {
        failures++;
    }
    console.log(
        `${pad(e.scale, 15)}${pad(e.name, 14)}${pad(e.hex, 9)}${pad(e.source, 22)}${pad(e.background, 9)}` +
            c.map(v => pad(f2(v), 8)).join("") +
            (ok ? "ok" : e.required ? "FAIL" : `exempt: ${e.note}`)
    );
}
console.log("(Greyscale: contrast is computed from luminance only, so the 'normal' column is also the greyscale value.)");

//---------------------------------------------------------------------------
//3. Pairs within one scale: do the categories stay apart?
//---------------------------------------------------------------------------

console.log("\n=== 3. Pairs within a scale: lightness contrast and CIE76 dE (worst of the four views) ===");
for (const scale of ["Results", "Shots", "Zones", "Compared items"]) {
    const list = ENTRIES.filter(e => e.scale === scale);
    console.log(`\n${scale}`);
    for (let i = 0; i < list.length; i++) {
        for (let j = i + 1; j < list.length; j++) {
            const a = list[i];
            const b = list[j];
            const light = contrasts(a.hex, b.hex);
            const de = deltaE(a.hex, b.hex);
            console.log(
                `  ${pad(a.name + " / " + b.name, 30)} lightness ${f2(light[0])} (worst ${f2(Math.min(...light))})` +
                    `   dE normal ${de[0].toFixed(0).padStart(3)}, worst ${Math.min(...de).toFixed(0).padStart(3)}`
            );
        }
    }
}

//---------------------------------------------------------------------------
//4. Club colours: raw value from the data, and what the app draws
//---------------------------------------------------------------------------

console.log("\n=== 4. Club colours (data/colours/club_colours.csv) ===");
const csv = fs.readFileSync(new URL("../public/data/colours/club_colours.csv", import.meta.url), "utf8");
for (const line of csv.trim().split("\n").slice(1)) {
    const [, name, primary] = line.split(",");
    const used = lineColour(primary, SURFACE);
    const c = contrasts(used, SURFACE);
    const ok = Math.min(...c) >= 3;
    if (!ok) {
        failures++;
    }
    console.log(
        `  ${pad(name, 26)} raw ${primary} (${f2(contrast(rgb(primary), rgb(SURFACE)))})  drawn ${used}  ` +
            `worst ${f2(Math.min(...c))}  ${primary.toLowerCase() === used ? "unchanged" : "darkened"}  ${ok ? "ok" : "FAIL"}`
    );
}

console.log(`\n${failures === 0 ? "All required marks keep at least 3:1 in all four views." : `${failures} FAILURES`}`);
process.exit(failures === 0 ? 0 : 1);
