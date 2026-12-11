# Concentration （濃度）

A map has two ratios, not one.

**Scale** is the ratio of map length to ground length. It is a
physical quantity. It cannot lie: at zoom Z, one pixel is so many
metres, and no choice of ours changes that.

**Concentration** （濃度） is the ratio of the information drawn to
the information that could be drawn — here, concretely, **the
number of EqualTiles cells loaded for a screenful of map**. It is
not physical. It is an editorial choice: how strong to brew the
map.

The name follows the source. The bundle is baked from
**bvmap-koicha** — dwg7's denser rework of GSI's bvmap, koicha
being the thick tea. Koicha carries more per zoom than bvmap
(its nightsky style is the bvmap style with zoom values shifted
by −1). A dense source does not oblige a dense map: the house
serves a default strength, and the customer adjusts it.

## How it works here

Concentration is a real-valued **shift s** in [−2, 0], applied
to data and style together:

```
data:   order = round(Z − 2 + s),   clamped to orders 11–14
style:  zoom dependence evaluated at Z + s
```

`Z − 2` is the bake-side correspondence (Order = Z − 2, the
rule the bundle was baked with), so the data content level at
display zoom Z is koicha z = Z + s, rounded to a whole order.
The style side (`src/libre/shift-style.js`) moves every layer
minzoom/maxzoom and every zoom stop in interpolate/step (and
legacy stops) expressions by −s, which is exactly "evaluate
the style at Z + s". Sources are not touched, so the style
diff keeps loaded tiles.

- **Default (standard, 標準）: s = −1.** The house strength:
  a screenful loads roughly 1/2.4 as many cells as the
  unshifted rule (measured below), because the source is
  koicha.
- **Thin （うすい）: s = −2. Strong （濃い）: s = 0**, the
  unshifted rule.

The libre edition exposes s as a continuous slider in its
card （うすい / 標準 / 濃い marked at −2 / −1 / 0) and by
`?concentration=` (a real s in [−2, 0], or the preset names
weak/standard/strong). The ortho edition reads the bundle
natively and has no concentration control; its engine chooses
cells by screen size, which is a different arrangement of the
same choice.

### Why the style shifts too

A style layer appears where its minzoom says, and the data
carries a layer from the source zoom where the source ladder
introduces it. The difference — style minzoom minus data
minzoom — is the **headroom**. For 道路縁 (RdEdg) in
bvmap-koicha-nightsky the headroom is 0 (style 15, data 15);
in bvmap-nightsky it is 1 (style 17, data 16). Shifting only
the data by s spends headroom: with s = −1 and headroom 0,
the style asked for road edges at Z15 while the data (koicha
z14 content) had none — a gap no style edit can fill, because
the layer is absent from the tiles.

Shifting the style by the same s does not spend headroom at
all. At display zoom Z the style asks for exactly what it
would ask for at Z + s unshifted, and the data carries
content level Z + s. Expectation and content move in
lockstep, so the gap cannot open — for any s, not just the
presets. At standard s = −1 the road-edge layer's minzoom
becomes 16, so at Z15 the style does not ask; sliding s up
to 0 brings the minzoom down to 15 and the edges appear at
Z15, with the data (order 13, koicha z15) already carrying
them from s ≥ −0.5.

The one asymmetry left is rounding: orders are integers, so
the data side steps at half-integer s while the style side
is continuous. A layer's appearance can therefore lag its
shifted minzoom by at most half a zoom (the data arrives at
the next tile zoom; nothing wrong is drawn meanwhile), and
it can never lead it. Verified for RdEdg over the full
s × Z grid: no integer-zoom gap, fractional-zoom late
appearance at most 0.49 zoom, none at the three presets.

### Latitude correction

s is tuned at Sapporo (43.0686°N, the reference latitude φ0).
But a screenful is not the same ground everywhere: a Mercator
display magnifies the ground by sec φ, so at display zoom Z
the ground across a screenful is proportional to cos φ,
while a HEALPix cell's ground size is the same at every
latitude. Uncorrected, the same s therefore feels thinner
away from the equator — at Syowa Station (69°S) a screenful
covers about half the ground width it covers at Sapporo
(cos 69° / cos 43° ≈ 0.49), cells look about twice as wide
on screen, and roughly a quarter as many are loaded.

Concentration is defined by the screenful, so the shift
actually applied carries a latitude correction:

```
Δ(φ)  = log2(cos φ0 / cos φ),   φ = map-centre latitude
s_eff = s + Δ(φ)
data:   order = round(Z − 2 + s_eff),   clamped to orders 11–14
style:  zoom dependence evaluated at Z + s_eff
```

Δ is 0 at Sapporo by construction, about **+1.03 at Syowa
Station** (standard s = −1 there reads one order finer,
s_eff ≈ 0) and about **−0.45 at the equator**. Both sides
take s_eff, never s alone, so the simultaneous shift — and
the headroom argument above — is untouched; the correction
only re-anchors what "standard" means as the map moves.

One carve-out (2026-12-12): display-size properties — line
widths, text/icon sizes, circle radii — are evaluated at
Z + s, without Δ. Δ re-anchors how much content a screenful
carries; it is not a licence to draw every road wider.
Nightsky's road widths encode ground width, so at Syowa the
+1.03 alone doubled them on top of Mercator's sec φ
magnification, and the Syowa roads' missing vt_width /
vt_rnkwidth attributes additionally fell back to the
style's widest class (the libre edition now rewrites that
fallback to the 3–5.5 m class). Availability — layer
minzoom/maxzoom, zoom steps in filters — still takes
s_eff, so the lockstep is untouched, and at Sapporo Δ = 0
makes the carve-out a no-op. The
slider and `?concentration=` still speak in the reader's s;
the card shows the correction and s_eff where Δ amounts to
anything. Panning recomputes Δ continuously but applies it
sparingly: tiles reload only when round(s_eff) crosses a
half-integer, and the style is rebuilt only once s_eff has
drifted visibly (0.05) or the map comes to rest.

This is the display-side counterpart of the latitude tax
that motivates EqualTiles itself: the bundle's cost no
longer inflates with latitude, and now neither does the
reading of it. The ortho edition needs no correction — its
engine chooses cells by their screen size directly.

## Measured

Cells loaded for a 1440×900 viewport centred on Sapporo station,
counted as the distinct HEALPix cells covering the requested
Mercator tiles:

| display zoom | strong (s = 0) | standard (s = −1, default) | ratio | thin (s = −2) | ratio |
|---|---|---|---|---|---|
| Z13 | order 11, 15 cells | order 11, 15 | 1.00 | 15 | 1.00 |
| Z14 | order 12, 24 | order 11, 11 | 0.46 (1/2.18) | 11 | 0.46 |
| Z15 | order 13, 19 | order 12, 7 | 0.37 (1/2.71) | order 11, 3 | 0.16 |
| Z16 | order 14, 19 | order 13, 8 | 0.42 (1/2.38) | order 12, 5 | 0.26 |
| Z17 | order 14, 9 | order 14, 9 | 1.00 | order 13, 4 | 0.44 |
| Z18 | order 14, 4 | order 14, 4 | 1.00 | 4 | 1.00 |

Two honest notes. First, the achieved cell-count ratio at
standard (1/2.71 at Z15, 1/2.38 at Z16) is what one whole
order step buys; between the integer presets the slider
moves the style continuously, but loaded cell counts still
step at half-integer s, because orders are integers. Second,
at Z13 (below the ladder) and Z17/Z18 (above it) the bundle's
order range (11–14) clamps the rule, so concentration has no
effect on the data there — the bundle, not the control, is
the limit (the style still shifts, so appearance timing
follows s even where the data cannot). Order 11 (koicha z13)
was added on 2026-12-11 so that Z14 standard and the thin
side at Z15 sit on the ladder instead of clamping.

The point stands without the numbers: scale is given, concentration
is chosen. Naming the choice is what makes it adjustable.
