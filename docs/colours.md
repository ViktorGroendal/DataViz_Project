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

## The short version: three independent reasons

**X. Where the colours come from.** Every data colour we chose ourselves is a
class of a [ColorBrewer](https://colorbrewer2.org) scheme (Lecture 2, s. 83 and
s. 113) that ColorBrewer itself rates *colorblind safe*: RdBu, RdYlBu, PuBu,
Greys, and Dark2 for up to three classes. This rating is ColorBrewer's, not
ours. Anyone can check it by ticking "colorblind safe" on colorbrewer2.org.
The colours are read from d3's copy of the ColorBrewer tables
(`d3.schemeRdBu[11][2]` and so on), not typed in by hand.

**Y. Measured contrast.** Every mark keeps a contrast of at least 3:1 against
its background (Lecture 2, s. 71). That holds in normal vision and as seen with
protanopia, deuteranopia and tritanopia. Contrast depends on luminance only,
so the same numbers also hold in greyscale. The colour-vision-deficiency (CVD)
numbers use the Machado, Oliveira & Fernandes (2009) model. Chrome uses the
same model in DevTools, so the numbers can be reproduced in the browser (see
"Reproducing it in Chrome" below).

**Z. Colour is never the only channel.** Everything that is coloured is also
encoded in a second way. If two colours do look alike to someone, nothing is
lost:

| What | Colour | Second channel |
|---|---|---|
| Win / draw / loss | RdBu blue, grey, RdBu red | the letter W / D / L in the cell |
| Shot outcome | RdYlBu blue, orange, red; grey | filled dot / filled dot / solid ring / dashed ring |
| Compared items A–F | Dark2 | the letter A–F and a shape (circle, square, diamond, triangle, cross, star); dash patterns on lines |
| Selected clubs | club colour | line pattern (solid, dashed, dotted …), crest and three-letter code |
| Table zones | PuBu blues, RdBu red | competition logo and fixed position in the table |
| Hover | violet | thicker outline / halo |

## Worked example 1: the loss colour

The loss colour is RdBu (11 classes), class 3: `#d6604d`. The background is
`#fcfcfb`.

1. Convert each sRGB channel to 0–1: (214, 96, 77) / 255 = (0.84, 0.38, 0.30).
2. Linearise each channel `c`: `c / 12.92` if `c <= 0.04045`, otherwise
   `((c + 0.055) / 1.055) ^ 2.4`. This gives R = 0.6724, G = 0.1170, B = 0.0742.
3. Relative luminance: `L = 0.2126 R + 0.7152 G + 0.0722 B`
   = 0.2126·0.6724 + 0.7152·0.1170 + 0.0722·0.0742 = **0.2320**.
4. The same steps for the background give **0.9728**.
5. Contrast = (lighter + 0.05) / (darker + 0.05) = (0.9728 + 0.05) / (0.2320 + 0.05)
   = **3.63 : 1** ≥ 3.
6. With CVD, the colour is first transformed with the Machado matrix (in linear
   RGB), then steps 2–5 are repeated:

| View | `#d6604d` looks like | Contrast |
|---|---|---|
| normal | `#d6604d` | 3.63 |
| protanopia | `#7e754b` | 4.53 |
| deuteranopia | `#9c8e4a` | 3.21 |
| tritanopia | `#ea495c` | 3.65 |

The worst case is deuteranopia at 3.21, which is still ≥ 3:1.

## Worked example 2: a club colour that is too light (Leeds)

Club colours are semantic: the users know them, so we don't replace them. But
Leeds' primary colour `#FFE003` has only 1.29:1 against the background. The app
(`lineColour` in `matchColours.ts`) keeps the hue and multiplies R, G and B by
0.9 until the worst contrast over the four views reaches 3.05. The extra 0.05
leaves room for rounding to 8-bit hex.

| Step | Colour | Worst contrast |
|---|---|---|
| 0 | `#ffe003` | 1.24 |
| 1 | `#e6ca03` | 1.55 |
| 2 | `#cfb502` | 1.92 |
| 3 | `#baa302` | 2.37 |
| 4 | `#a79302` | 2.90 |
| 5 | `#978402` | **3.53** → used |

This happens once, when the data is loaded (`data/PositionAccessor.ts`, and
`matchSideColours` for the match window). So the Overview, the match window
and the player window all draw the same, safe colour. Four clubs are affected:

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

| Encoding | Colour | ColorBrewer source | Background | Normal | Worst |
|---|---|---|---|---|---|
| Win | `#053061` | RdBu 11, class 11 | surface | 12.77 | 11.85 |
| Draw | `#525252` | Greys 9, class 7 | surface | 7.61 | 7.61 |
| Loss | `#d6604d` | RdBu 11, class 3 | surface | 3.63 | 3.21 |
| Shot: goal | `#313695` | RdYlBu 11, class 11 | pitch | 8.88 | 7.90 |
| Shot: saved (fill) | `#fdae61` | RdYlBu 11, class 4 | pitch | 1.63 | 1.52 * |
| Shot: off target | `#d73027` | RdYlBu 11, class 2 | pitch | 4.28 | 3.58 |
| Shot: blocked | `#525252` | Greys 9, class 7 | pitch | 6.91 | 6.89 |
| Zone: Champions League | `#023858` | PuBu 9, class 9 | surface | 11.97 | 11.22 |
| Zone: Europa League | `#0570b0` | PuBu 9, class 7 | surface | 5.18 | 4.61 |
| Zone: Conference League | `#3690c0` | PuBu 9, class 6 | surface | 3.46 | 3.13 |
| Zone: relegation | `#b2182b` | RdBu 11, class 2 | surface | 6.69 | 5.65 |
| Item A | `#1b9e77` | Dark2, class 1 | surface | 3.30 | 3.03 |
| Item B | `#d95f02` | Dark2, class 2 | surface | 3.66 | 3.21 |
| Item C | `#7570b3` | Dark2, class 3 | surface | 4.33 | 4.20 |
| Item D | `#e7298a` | Dark2, class 4 | surface | 4.03 | 3.40 |
| Item E | `#a6761d` | Dark2, class 7 | surface | 3.91 | 3.69 |
| Item F | `#666666` | Dark2, class 8 | surface | 5.59 | 5.59 |
| Hover | `#8a21fc` | own (no club uses it) | surface | 5.52 | 4.63 |

Surface = `#fcfcfb`, pitch = `#f2f1ec`.

\* The saved shot is a light fill inside a near-black outline (`#0b0b0b`). The
outline is what separates the mark from the pitch (17.40:1), and it has
10.69:1 against the fill.

Dark2 classes 5 and 6 (`#66a61e`, `#e6ab02`) are left out because they fall
below 3:1. Greys have equal R, G and B, so no colour-vision deficiency changes
them (see the matrices check below: `#525252` and `#737373` come out
unchanged).

## Pairs within one scale

Can two categories of the same scale be told apart? The script prints the
lightness contrast between them and the CIE76 colour difference (ΔE in CIELAB).
"Worst" is again over the four views.

| Pair | Lightness (worst) | ΔE normal | ΔE worst | Why it is still fine |
|---|---|---|---|---|
| Win / draw | 1.68 (1.56) | 37 | 21 | different hue and lightness; also the letters |
| Win / loss | 3.52 (2.64) | 84 | 62 | ends of RdBu |
| Draw / loss | 2.10 (1.68) | 60 | 28 | grey vs. red; also the letters |
| Goal / saved | 5.45 (4.31) | 115 | 74 | |
| Goal / off target | 2.08 (1.30) | 106 | 84 | also filled vs. ring |
| Goal / blocked | 1.28 (1.15) | 61 | 22 | filled dot vs. dashed ring |
| Saved / off target | 2.63 (2.26) | 51 | 27 | also filled vs. ring |
| Off target / blocked | 1.62 (1.14) | 79 | 33 | solid vs. dashed ring |
| Europa / Conference League | 1.50 (1.42) | 17 | 12 | darker vs. lighter blue of one sequential scale; separate logos and rows |
| Champions / Europa League | 2.31 (2.23) | 29 | 27 | |
| Europa League / relegation | 1.29 (1.01) | 95 | 59 | blue vs. red; top vs. bottom of the table |
| Items A / B / C | ≥ 1.11 | ≥ 77 | ≥ 33 | the three colour-blind-safe Dark2 classes |
| Items D–F vs. the rest | ≥ 1.01 | ≥ 35 | down to 2 (B / E) | **not** safe by colour; see below |

ColorBrewer's colour-blind-safe limits are 9 classes for sequential schemes,
11 for diverging schemes and 4 for qualitative schemes, so no palette could
make six items safe by colour alone. The only qualitative scheme that is safe
at 4 classes is Paired (`#a6cee3`, `#1f78b4`, `#b2df8a`, `#33a02c`). We don't
use it, because two of its four colours are pale (1.63 and 1.48 against the
surface, far below 3:1). Paired is also built as light/dark pairs of one hue,
which suits paired categories, not six separate items. Dark2 is safe at 3
classes and keeps all of them above 3:1, so it gives the most items that are
both colour-blind safe and visible. Two to three items is
the common case: the momentum comparison superposes at most three. Items D–F
are always told apart by their letter and shape, and lines also by their dash
pattern. The numbers above (e.g. B / E with ΔE 2 under deuteranopia) show why
that second channel is needed.

## Reproducing it in Chrome (no trust in our script needed)

Chrome DevTools → ⋮ → More tools → Rendering → *Emulate vision deficiencies*
(protanopia, deuteranopia, tritanopia, achromatopsia). We checked that Chrome
renders exactly the colours our script computes. We drew swatches, emulated
each deficiency through Chrome's DevTools protocol
(`Emulation.setEmulatedVisionDeficiency`) and read the pixels back:

| Colour | Protanopia: Chrome / script | Deuteranopia: Chrome / script | Tritanopia: Chrome / script |
|---|---|---|---|
| `#d6604d` (loss) | `#7e754b` / `#7e754b` | `#9c8e4a` / `#9c8e4a` | `#ea495c` / `#ea495c` |
| `#ef0107` (Arsenal) | `#655900` / `#655900` | `#998700` / `#998700` | `#ff0010` / `#ff000f` |
| `#1b9e77` (item A) | `#9a9275` / `#9a9275` | `#8b877a` / `#8b877a` | `#009f93` / `#009f93` |
| `#525252` (draw) | `#525252` / `#525252` | `#525252` / `#525252` | `#525252` / `#525252` |

The largest difference is 1 in one 0–255 channel (rounding).

The screenshots below are the app itself, rendered with Chrome's emulation.
The Overview has Arsenal, Manchester City, Leeds and Wolves selected, with
West Ham hovered. The match window is Manchester City 2–1 Arsenal.

![Overview under Chrome's vision-deficiency emulation](colours/overview_cvd.png)

![Match window under Chrome's vision-deficiency emulation](colours/match_cvd.png)

What to look for:
- Under protanopia and deuteranopia, Arsenal, Leeds and Wolves all turn
  olive or gold. They stay apart by line pattern and by the code at the end
  of each line (Z).
- The W / D / L cells stay three different tones, and in greyscale three
  different lightnesses (Y).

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
