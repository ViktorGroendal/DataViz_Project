import * as d3 from "d3";

//ColorBrewer colours used by the dashboard's own (non-club) encodings
//(colorbrewer2.org, Lecture02 s83, s113). They are read from d3's copies of
//the ColorBrewer schemes, so every data colour traces back to a published
//scheme and class instead of to our own tuning.
//
//Every scheme used here is one that colorbrewer2.org lists as colour-blind
//safe at its full size: sequential schemes with 9 classes, diverging schemes
//with 11 classes, and the qualitative Paired with 4 classes. Classes are
//numbered from 1 as on colorbrewer2.org (index = class - 1).
//
//Diverging scales are used symmetrically: the two ends of an ordinal
//good / bad scale sit the same number of classes either side of the
//neutral midpoint (class 6 of 11), as the scale is built to be read
//(Lecture02 s72, s81). Every mark in focus keeps at least 3:1 against the
//light surface (Lecture02 s71); the numbers are recomputed by
//scripts/check_colours.ts and explained in docs/colours.md.

const RD_BU = d3.schemeRdBu[11];
const RD_YL_BU = d3.schemeRdYlBu[11];
const GREYS = d3.schemeGreys[9];
const PU_BU = d3.schemePuBu[9];
const PAIRED = d3.schemePaired;
const BR_BG = d3.schemeBrBG[11];
const PU_RD = d3.schemePuRd[9];
const BU_PU = d3.schemeBuPu[9];
const ORANGES = d3.schemeOranges[9];

export const BREWER = {
    //Results (win / draw / loss): RdBu 11, classes 11 and 1, five classes
    //either side of the midpoint. The midpoint itself (#f7f7f7) is
    //invisible on our surface, so the draw takes the lightest Greys class
    //that still keeps 3:1 (class 6) as its neutral stand-in.
    winBlue: RD_BU[10], //#053061
    lossRed: RD_BU[0], //#67001f
    neutralGrey: GREYS[5], //#737373
    //Shot outcomes: RdYlBu 11, classes 11, 6 and 1: goal and miss five
    //classes either side of the midpoint, the save on the midpoint itself
    //(the filled marks have a near-black outline, so it stays visible).
    goalBlue: RD_YL_BU[10], //#313695
    savedYellow: RD_YL_BU[5], //#ffffbf
    missRed: RD_YL_BU[0], //#a50026
    //European places: PuBu 9, classes 8, 7, 6, one class apart, darker for
    //the bigger competition (sequential, increasing luminance, Lecture02 s75).
    //Relegation: the "bad" end of RdBu, the same red as a loss.
    championsLeague: PU_BU[7], //#045a8d
    europaLeague: PU_BU[6], //#0570b0
    conferenceLeague: PU_BU[5], //#3690c0
    relegation: RD_BU[0], //#67001f
    //Home / away in the match comparison's score rows: BrBG 11, classes 10
    //and 2, four classes either side of the midpoint. Not judgement colours
    //(a home lead isn't "good"), so neither RdBu nor RdYlBu; BrBG's classes
    //3 and 9 fall below 3:1 under deuteranopia / protanopia.
    homeTeal: BR_BG[9], //#01665e
    awayBrown: BR_BG[1], //#8c510a
    //The momentum horizon graphs' three bands: BrBG classes 9 / 10 / 11 for
    //home and 3 / 2 / 1 for away, symmetric about the midpoint. Class 3 is
    //2.99:1 under deuteranopia, so the first band gets an outline in class
    //2 / 10 (as the light "saved" shot has a dark outline).
    homeTealLight: BR_BG[8], //#35978f
    awayBrownLight: BR_BG[2], //#bf812d
    homeTealDark: BR_BG[10], //#003c30
    awayBrownDark: BR_BG[0], //#543005
    //Compared items: A and B are the two classes of the colour-blind-safe
    //Paired (4 classes) that keep 3:1 (classes 2 and 4; classes 1 and 3 are
    //far too light). ColorBrewer has no qualitative scheme that is colour-
    //blind safe beyond 4 classes, so C-F are dark classes of other
    //ColorBrewer schemes, picked to differ from A, B and each other; they
    //rely on the items' shapes and letters as well.
    items: [
        PAIRED[1], //#1f78b4  Paired class 2
        PAIRED[3], //#33a02c  Paired class 4
        BR_BG[0], //#543005  BrBG 11, class 1
        PU_RD[6], //#ce1256  PuRd 9, class 7
        BU_PU[7], //#810f7c  BuPu 9, class 8
        ORANGES[7], //#a63603  Oranges 9, class 8
    ],
} as const;
