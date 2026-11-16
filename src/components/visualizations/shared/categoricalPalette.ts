import * as d3 from "d3";

//ColorBrewer colours used by the app's own (non-club) encodings
//(colorbrewer2.org, Lecture02 s83, s113). They are read from d3's copies of
//the ColorBrewer schemes, so every data colour traces back to a published
//scheme and class instead of to our own tuning.
//
//Only schemes that ColorBrewer itself marks "colorblind safe" are used:
//- RdBu and RdYlBu (diverging): safe at every number of classes.
//- PuBu (sequential): safe at every number of classes.
//- Greys (sequential): achromatic, so colour-vision deficiency can't change it.
//- Dark2 (qualitative): safe up to 3 classes only. ColorBrewer has no
//  colour-blind-safe qualitative scheme with more than 4 classes, which is
//  why the compared items D-F rely on their letter and shape (compareItems.ts).
//
//We pick the darker classes of each scheme so every mark keeps at least
//3:1 contrast against the light surface (Lecture02 s71); the computed
//ratios are listed in the report's colour appendix.

const RD_BU = d3.schemeRdBu[11];
const RD_YL_BU = d3.schemeRdYlBu[11];
const GREYS = d3.schemeGreys[9];
const PU_BU = d3.schemePuBu[9];
const DARK2 = d3.schemeDark2;

export const BREWER = {
    //RdBu (11 classes): class 11 (#053061), classes 2 and 3 (#b2182b, #d6604d).
    rdbuBlue: RD_BU[10],
    rdbuRed2: RD_BU[1],
    rdbuRed: RD_BU[2],
    //PuBu (9 classes, sequential): classes 9, 7, 6 (#023858, #0570b0, #3690c0).
    pubu9: PU_BU[8],
    pubu7: PU_BU[6],
    pubu6: PU_BU[5],
    //RdYlBu (11 classes): class 11 (#313695), class 4 (#fdae61), class 2 (#d73027).
    rdylbuBlue: RD_YL_BU[10],
    rdylbuOrange: RD_YL_BU[3],
    rdylbuRed: RD_YL_BU[1],
    //Greys (9 classes): class 6 (#737373) and class 7 (#525252).
    grey6: GREYS[5],
    grey7: GREYS[6],
    //Dark2 (8 classes) without the two classes below 3:1 (#66a61e, #e6ab02).
    //The first three are the colour-blind-safe set.
    dark2: [DARK2[0], DARK2[1], DARK2[2], DARK2[3], DARK2[6], DARK2[7]],
} as const;
