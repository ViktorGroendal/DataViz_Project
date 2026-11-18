# Colours in the dashboard, and why they work with colour-vision deficiency

Run the check yourself from the project root (Node 22.6 or newer):

```
npm run check-colours
```

The script is `scripts/check_colours.ts`. It imports the app's own palette
(`src/components/visualizations/shared/categoricalPalette.ts`) and colour maths
(`src/components/visualizations/shared/matchColours.ts`), so it checks the
colours the app really draws, and prints every number in this file. It exits
with an error if any mark the user has to see drops below 3:1.

## The colours we may use

Apart from the club colours, every colour comes from
[ColorBrewer](https://colorbrewer2.org) (Lecture 2, s. 83 and s. 113), and
only from the schemes that colorbrewer2.org lists as *colorblind safe* at their
full size:

- **sequential** schemes with 9 classes (e.g. PuBu, Greys, Oranges),
- **diverging** schemes with 11 classes (BrBG, PiYG, PRGn, PuOr, RdBu, RdYlBu),
- the one **qualitative** scheme that is safe, Paired, with 4 classes.

Classes are numbered from 1 as on colorbrewer2.org: "RdBu 11, class 3" is
the third of RdBu's eleven colours, counted from the red end. The app reads
the colours from d3's copy of the ColorBrewer tables (`d3.schemeRdBu[11][2]`),
not typed in by hand.

## How we use them (and why)

The course gives us four rules for choosing a colour scale:

- match the scale to the kind of data: hue for nominal data, lightness for
  ordinal data (Tominski, Sec. 3.1.1, Fig. 3.3); sequential scales for ordered
  values, diverging scales for values on either side of a midpoint (Lecture 2,
  s. 75, s. 81);
- use equal perceptual steps (Lecture 2, s. 72), so a diverging scale is read
  *symmetrically*: two values equally far from the midpoint sit the same
  number of classes either side of it;
- fit the task: to *locate* the interesting values, colour them strongly and
  attenuate the rest in grey (Tominski, Sec. 2.2.2, Fig. 2.8b; Sec. 3.1.1);
- every mark must stay visible: contrast of at least 3:1 (Lecture 2, s. 71).

The fourth rule limits the first three. On our near-white background, only
the darker part of every scheme reaches 3:1, and the light midpoint of a
diverging scheme never does.

| What | Data | Scale | Classes | Why |
|---|---|---|---|---|
| Win / draw / loss | ordinal, around a neutral midpoint | RdBu (diverging) | win class 11, loss class 1, draw a neutral grey (Greys 9, class 6) | Win and loss sit five classes either side of RdBu's midpoint, so they are equally far from the draw. The midpoint itself (`#f7f7f7`) is invisible on our background, so the draw takes the lightest Greys class that keeps 3:1. As in Tominski's Fig. 2.8b, wins and losses stand out and the draw recedes. |
| Shot outcome | ordinal: goal > saved > miss | RdYlBu (diverging) | goal class 11, saved class 6 (the midpoint), miss class 1 | Goal and miss are five classes either side of the midpoint, and the save sits on it. The saved shot can use the light midpoint because every filled shot has a near-black outline. A blocked shot never reached the goal, so it is not on this scale: it is a dashed grey ring (Greys 9, class 6). |
| European places | ordinal: CL > EL > ECL | PuBu (sequential) | classes 8, 7, 6 | One class apart each, darker for the bigger competition (increasing luminance, Lecture 2, s. 75). Only classes 6–9 keep 3:1. Of the two runs of three neighbouring classes, 8–7–6 gives more even lightness steps (1.39 and 1.50) than 9–8–7 (1.67 and 1.39). |
| Relegation | the "bad" end | RdBu (diverging) | class 1 | The same red as a loss: red means bad everywhere in the dashboard. |
| Compared items A–F | nominal | Paired + dark classes of other schemes | A, B: Paired 4, classes 2 and 4; C–F: BrBG 11 class 1, PuRd 9 class 7, BuPu 9 class 8, Oranges 9 class 8 | Shape ranks above hue for nominal data (Tominski, Fig. 3.3), so every item has a shape and a letter first. ColorBrewer has no qualitative scheme that is colour-blind safe beyond 4 classes. Paired's classes 1 and 3 are far below 3:1 (1.63 and 1.48), so only A and B can be colour-blind safe by colour. C–F are dark classes from the safe list, picked to differ from A, B and each other. |
| Clubs | nominal, with known colours | the club's own colour | – | Semantic colours are recognised faster (Lecture 2, s. 109). The four clubs below 3:1 are darkened in their own hue (see example B). |
| Hover | interaction state, not data | own violet `#8a21fc` | – | No club or scale uses it. It always comes with a thicker outline or halo. |

### Clubs keep their colours, competitions don't

Club colours stay because clubs are nominal: their colour only has to say
*which* club, and fans know them. The table places are ordered, and an
encoding should express exactly the structure of the data (Lecture 2,
s. 9–29). So their colour shows the order, and the logo next to each stripe
names the competition. The competitions' own orange and green would show no
order. They would also fall below 3:1, and put green next to the red of
relegation.

## The three guarantees

**X. Source.** Every colour above, except the club colours and hover, is a
class of a scheme that colorbrewer2.org rates colour-blind safe. Compared
items C–F are the exception: they come from safe schemes, but mixing classes
of different schemes is not rated. That is why they rely on shape and letter.

**Y. Contrast.** Every mark in focus keeps at least 3:1 against its
background. That holds in normal vision and as seen with protanopia,
deuteranopia and tritanopia (same model as Chrome DevTools, see below).
Contrast depends on luminance only, so it also holds in greyscale.

**Z. Colour is never the only channel.**

| What | Second channel |
|---|---|
| Win / draw / loss | the letter W / D / L in the cell |
| Shot outcome | filled dot / filled dot / solid ring / dashed ring |
| Compared items A–F | letter, shape (circle, square, diamond, triangle, cross, star), dash pattern on lines |
| Selected clubs | line pattern, crest and three-letter code |
| Table places | competition logo and fixed position in the table |
| Hover | thicker outline / halo |

## Worked example A: contrast of the Conference League colour

The Conference League colour is PuBu 9, class 6: `#3690c0`. It is the
lightest data colour we use, so it is the closest call. The background is
`#fcfcfb`.

1. Convert each sRGB channel to 0–1: (54, 144, 192) / 255 = (0.21, 0.56, 0.75).
2. Linearise each channel `c`: `c / 12.92` if `c <= 0.04045`, otherwise
   `((c + 0.055) / 1.055) ^ 2.4`. This gives R = 0.0369, G = 0.2789, B = 0.5271.
3. Relative luminance (Lecture 2, s. 70): `L = 0.2126 R + 0.7152 G + 0.0722 B`
   = 0.2126·0.0369 + 0.7152·0.2789 + 0.0722·0.5271 = **0.2454**.
4. The same steps for the background give **0.9728**.
5. Contrast = (lighter + 0.05) / (darker + 0.05) = (0.9728 + 0.05) / (0.2454 + 0.05)
   = **3.46 : 1** ≥ 3.
6. With CVD, the colour is first transformed with the Machado matrix (in linear
   RGB), then steps 2–5 are repeated:

| View | `#3690c0` looks like | Contrast |
|---|---|---|
| normal | `#3690c0` | 3.46 |
| protanopia | `#798fc2` | 3.13 |
| deuteranopia | `#6682bf` | 3.71 |
| tritanopia | `#009ca0` | 3.25 |

The worst case is protanopia at 3.13, which is still ≥ 3:1.

## Worked example B: a club colour that is too light (Leeds)

Leeds' primary colour `#FFE003` has only 1.29:1 against the background. The
app (`lineColour` in `matchColours.ts`) keeps the hue and multiplies R, G and
B by 0.9 until the worst contrast over the four views reaches 3.05. The extra
0.05 leaves room for rounding to 8-bit hex.

| Step | Colour | Worst contrast |
|---|---|---|
| 0 | `#ffe003` | 1.24 |
| 1 | `#e6ca03` | 1.55 |
| 2 | `#cfb502` | 1.92 |
| 3 | `#baa302` | 2.37 |
| 4 | `#a79302` | 2.90 |
| 5 | `#978402` | **3.53** → used |

This happens once, when the data is loaded (`data/PositionAccessor.ts`, and
`matchSideColours` for the match window). So every view draws the same, safe
colour. Four clubs are affected:

| Club | Raw colour (contrast) | Drawn colour | Worst contrast |
|---|---|---|---|
| Aston Villa | `#94BEE5` (1.90) | `#6c8ba7` | 3.31 |
| Wolves | `#FDB913` (1.69) | `#a6790c` | 3.61 |
| Leeds | `#FFE003` (1.29) | `#978402` | 3.53 |
| Manchester City | `#6CADDF` (2.36) | `#578cb5` | 3.26 |

The other 16 clubs already keep ≥ 3:1 in all four views and are drawn
unchanged. Arsenal is the closest, at 3.52.

## Every colour against its background

"Worst" is the lowest of normal, protanopia, deuteranopia and tritanopia.
The normal value is also the greyscale value.

| Encoding | Colour | Source | Background | Normal | Worst |
|---|---|---|---|---|---|
| Win | `#053061` | RdBu 11, class 11 | surface | 12.77 | 11.85 |
| Draw | `#737373` | Greys 9, class 6 | surface | 4.62 | 4.62 |
| Loss | `#67001f` | RdBu 11, class 1 | surface | 12.81 | 11.57 |
| Shot: goal | `#313695` | RdYlBu 11, class 11 | pitch | 8.88 | 7.90 |
| Shot: saved (fill) | `#ffffbf` | RdYlBu 11, class 6 | pitch | 1.09 | 1.06 * |
| Shot: miss | `#a50026` | RdYlBu 11, class 1 | pitch | 7.07 | 5.98 |
| Shot: blocked | `#737373` | Greys 9, class 6 | pitch | 4.19 | 4.18 |
| Champions League | `#045a8d` | PuBu 9, class 8 | surface | 7.17 | 6.48 |
| Europa League | `#0570b0` | PuBu 9, class 7 | surface | 5.18 | 4.61 |
| Conference League | `#3690c0` | PuBu 9, class 6 | surface | 3.46 | 3.13 |
| Relegation | `#67001f` | RdBu 11, class 1 | surface | 12.81 | 11.57 |
| Item A | `#1f78b4` | Paired 4, class 2 | surface | 4.65 | 4.16 |
| Item B | `#33a02c` | Paired 4, class 4 | surface | 3.30 | 3.08 |
| Item C | `#543005` | BrBG 11, class 1 | surface | 11.35 | 10.84 |
| Item D | `#ce1256` | PuRd 9, class 7 | surface | 5.32 | 4.44 |
| Item E | `#810f7c` | BuPu 9, class 8 | surface | 8.92 | 8.17 |
| Item F | `#a63603` | Oranges 9, class 8 | surface | 6.49 | 5.66 |
| Hover | `#8a21fc` | own (no club uses it) | surface | 5.52 | 4.63 |

Surface = `#fcfcfb`, pitch = `#f2f1ec`.

\* The saved shot is the light midpoint inside a near-black outline
(`#0b0b0b`). The outline is what separates the mark from the pitch (17.40:1),
and it has 19.03:1 against the fill.

Greys have equal R, G and B, so no colour-vision deficiency changes them (see
the matrices check below: `#737373` comes out unchanged).

## Pairs within one scale

Can two categories of the same scale be told apart? The script prints the
lightness contrast between them and the CIE76 colour difference (ΔE in CIELAB).
"Worst" is again over the four views.

| Pair | Lightness (worst) | ΔE normal | ΔE worst | Note |
|---|---|---|---|---|
| Win / draw | 2.76 (2.57) | 44 | 31 | draw lighter and without hue |
| Win / loss | 1.00 (1.00) | 58 | 35 | equal lightness by design (symmetric diverging scale); told apart by hue, and by the letters W and L |
| Draw / loss | 2.77 (2.50) | 53 | 31 | |
| Goal / saved | 9.71 (8.35) | 116 | 72 | |
| Goal / miss | 1.26 (1.24) | 87 | 67 | symmetric, so close in lightness; also filled dot vs. ring |
| Saved / miss | 7.73 (6.43) | 94 | 60 | |
| Goal / blocked | 2.12 (1.89) | 64 | 28 | also filled dot vs. dashed ring |
| Miss / blocked | 1.69 (1.42) | 67 | 28 | also solid vs. dashed ring |
| Champions / Europa League | 1.39 (1.37) | 11 | 10 | neighbouring classes of one sequential scale; own logos and rows |
| Europa / Conference League | 1.50 (1.42) | 17 | 12 | as above |
| European places / relegation | ≥ 1.79 (1.51) | ≥ 68 | ≥ 43 | blue vs. red, top vs. bottom of the table |
| Items A / B | 1.41 (1.26) | 101 | 17 | the colour-blind-safe Paired pair |
| Items C–F vs. the rest | ≥ 1.15 | ≥ 40 | down to 15 (B / F) | **not** safe by colour; shape and letter carry them |

Two to three items is the common case: the momentum comparison superposes at
most three.

## Reproducing it in Chrome (no trust in our script needed)

Chrome DevTools → ⋮ → More tools → Rendering → *Emulate vision deficiencies*
(protanopia, deuteranopia, tritanopia, achromatopsia). We checked that Chrome
renders exactly the colours our script computes. We drew swatches, emulated
each deficiency through Chrome's DevTools protocol
(`Emulation.setEmulatedVisionDeficiency`) and read the pixels back:

| Colour | Protanopia: Chrome / script | Deuteranopia: Chrome / script | Tritanopia: Chrome / script |
|---|---|---|---|
| `#67001f` (loss) | `#24231f` / `#24231f` | `#3d371c` / `#3d371c` | `#72000f` / `#72000f` |
| `#ef0107` (Arsenal) | `#655900` / `#655900` | `#998700` / `#998700` | `#ff0010` / `#ff000f` |
| `#1f78b4` (item A) | `#5c7ab7` / `#5c7ab7` | `#476db3` / `#476db3` | `#00878e` / `#00878e` |
| `#737373` (draw) | `#737373` / `#737373` | `#737373` / `#737373` | `#737373` / `#737373` |

The largest difference is 1 in one 0–255 channel (rounding).

The screenshots below are the app itself, rendered with Chrome's emulation.
The Overview has Arsenal, Manchester City, Leeds and Wolves selected. The
match window is Manchester City 2–1 Arsenal.

![Overview under Chrome's vision-deficiency emulation](colours/overview_cvd.png)

![Match window under Chrome's vision-deficiency emulation](colours/match_cvd.png)

What to look for:
- Under protanopia and deuteranopia, Arsenal, Leeds and Wolves all turn
  olive or gold. They stay apart by line pattern and by the code at the end
  of each line (Z).
- In the form chart, wins and losses stay two clearly different dark colours
  in every view. Draws stay a lighter grey, also in greyscale (Y).

## Deliberate exceptions

- **Dimmed context.** Unselected clubs (grey lines, faded form cells), the
  out-of-range gameweeks and the reach-bar overlap are dimmed on purpose, so
  the selection stands out (highlighting and dimming, Lecture 4, s. 47). They
  are the context, not what the user is asked to read. Selecting a club or
  moving the range brings them back to full colour.
- **Yellow card** (`#ddaa33`, momentum chart). It is the referee's colour, so
  it is semantic. It is drawn with a near-black outline, like the saved shot.
- **Hover violet** is an interaction state, not a data scale. It always comes
  with a thicker outline or halo.
- **Season shading behind the goal mouths** (comparison window) is a light,
  near-neutral grey ramp (`#f4f3ef` to `#a9a7a0`). It has almost no hue, so
  colour-vision deficiency barely changes it. It is background context, and
  the exact count of every cell is in its hover. The compared shots on top of
  it sit on a surface-coloured halo, so they keep their contrast from the
  table above.
