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

Concentration is expressed through the relation between display
zoom Z and the HEALPix order read from the bundle:

```
order = Z − 2 + shift,   clamped to the bundle's orders 12–14
```

`Z − 2` is the bake-side correspondence (Order = Z − 2, the rule
the bundle was baked with). The shift is the concentration: the
adapter takes a target ratio of loaded cell counts against the
unshifted rule and converts it to a whole order step
(`concentrationShift()` in `src/hpx-source/`; steps round away
from 1, so a thinner ask lands at or below its target).

- **Default (standard, 標準）: concentration 1/1.8** — shift −1.
  The house strength: a screenful loads roughly 1/1.8 as many
  cells as the unshifted rule, because the source is koicha.
- **Thin （うすい）: 1/8** — shift −2.
- **Strong （濃い）: 1** — shift 0, the unshifted rule.

The libre edition exposes the three presets in its card and by
`?concentration=` (preset name or a number). The ortho edition
reads the bundle natively and has no concentration control; its
engine chooses cells by screen size, which is a different
arrangement of the same choice.

## Measured

Cells loaded for a 1440×900 viewport centred on Sapporo station,
counted as the distinct HEALPix cells covering the requested
Mercator tiles:

| display zoom | strong (shift 0) | standard (shift −1, default) | ratio | thin (shift −2) | ratio |
|---|---|---|---|---|---|
| Z13 | order 12, 46 cells | order 12, 46 | 1.00 | 46 | 1.00 |
| Z14 | order 12, 24 | order 12, 24 | 1.00 | 24 | 1.00 |
| Z15 | order 13, 19 | order 12, 7 | 0.37 (1/2.71) | 7 | 0.37 |
| Z16 | order 14, 19 | order 13, 8 | 0.42 (1/2.38) | order 12, 5 | 0.26 |
| Z17 | order 14, 9 | order 14, 9 | 1.00 | order 13, 4 | 0.44 |
| Z18 | order 14, 4 | order 14, 4 | 1.00 | 4 | 1.00 |

Two honest notes. First, the achieved ratio at Z15/Z16
(1/2.71, 1/2.38) is thinner than the 1/1.8 target: orders are
integers, there is no half step, and the shift −1 step is the
closest available to the target from below. Second, at Z13/Z14
and Z17/Z18 the bundle's order range (12–14) clamps the rule, so
concentration has no effect there — the bundle, not the control,
is the limit. A bundle baked over more orders would widen the
range where concentration acts.

The point stands without the numbers: scale is given, concentration
is chosen. Naming the choice is what makes it adjustable.
