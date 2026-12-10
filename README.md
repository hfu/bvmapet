# bvmapet — bvmap in EqualTiles

**bvmap-koicha** — dwg7's denser rework of GSI's optimized vector
tiles (bvmap), served at stars.optgeo.org — re-assigned to
**HEALPix** equal-area cells (EqualTiles form). One bundle, read
by two different engines. No tile server, no API key.

The bundle: face 1 (the north polar cap face), orders 11–14,
holding koicha z13/z14/z15/z16 over a 10 km × 10 km box around
Sapporo station (43.0686°N, 141.3508°E), baked with
**Order = Z − 2**, face coordinates (x = ix north-east, y = iy
north-west, y up), MVT inside. Features split at source tile
boundaries are stitched before cell assignment, so seams remain
only at HEALPix cell boundaries. Outside the box there is no
data — the backdrop is a plain land colour.

## The two editions

- **ortho edition** — <https://hfu.github.io/bvmapet/ortho/>
  The bundle read natively by the
  [`@ortho-earth/globe`](https://www.npmjs.com/package/@ortho-earth/globe)
  engine (version 2.5.1, pinned), which draws the HEALPix cells as
  they are, on a globe. Style in `src/bvmap-style.js`, written for
  the source layer names (background, water, roads split by
  `vt_rdctg`, railways, buildings stood up at a uniform 10 m).
  Overzoom: past order 14 the engine falls back to the parent
  cell, so the map does not disappear when zoomed in.
- **libre edition** — <https://hfu.github.io/bvmapet/libre/>
  The same bundle read by [MapLibre GL JS](https://maplibre.org/),
  through the **hpx-source protocol adapter** (`src/hpx-source/`):
  a MapLibre `addProtocol` handler that reprojects the HEALPix
  cells into Web-Mercator z/x/y vector tiles on the fly
  (order = round(Z − 2 + s) for the concentration shift s,
  clamped to 11–14, with the style shifted by the same s;
  decoded + converted cells are cached per cell). The
  adapter's HEALPix math and MVT decoder are implemented in
  this repository, so the libre edition is an independent
  second reader with no ortho-earth dependency. Two styles:
  the hand-written style in `src/libre/style.js`, and dwg7's
  **bvmap-koicha-nightsky** fetched from stars.optgeo.org with
  its source repointed at the adapter — its glyph endpoint
  serves the CJK ranges, so the Japanese place-name labels
  (Anno) render under that style.

## Concentration （濃度）

Scale is a physical ratio and cannot lie. Concentration — the
number of EqualTiles cells loaded for a screenful, the density
of the information drawn — is an editorial choice. The source
is koicha, the thick tea, so the house default pours thinner:
a concentration shift **s = −1** （標準） against the unshifted
order rule, adjustable continuously in the libre edition's
card (slider, うすい −2 to 濃い 0) and by `?concentration=`.
The style shifts together with the data, so what the style
asks for always matches the content level served. Definition,
analogy, and measured cell counts:
[concentration.md](concentration.md).

The site root <https://hfu.github.io/bvmapet/> is a minimal entry
page linking to both editions.

## Evaluation

[evaluation.md](evaluation.md) (Japanese) assesses the prototype
with measured numbers: the latitude tax (sec²φ) and where the gain
does and does not appear, positional quality and seam handling,
reader cost, the concentration concept, the Syowa Station case
(69°S), and the remaining limits.

## How the bundle travels

`docs/bundle/` holds the bundle catalog (`index.json`) and the face
archive, shared by both editions. The archive `face1.pmtiles` is a
~14 MB binary, and this repository's push path (the GitHub connector's
`push_files`) carries UTF-8 text only, so the archive is stored as
base64 text parts (`face1.pmtiles.b64-0..4`, manifest in
`face1.pmtiles.parts.json`). At runtime, `sw.js` (a service worker
registered at the site root, so its scope covers both editions)
reassembles the parts, checks the SHA-256, caches the bytes, and
answers the readers' HTTP Range requests. If a real `face1.pmtiles`
is ever hosted next to the parts, the worker detects it and steps
aside.

## Build

Sources: `index.html` at the root is the entry page; `ortho/` and
`libre/` hold the two editions' pages; shared code is in `src/`
(the adapter is `src/hpx-source/`, with its own README).
Agents working here: see [AGENTS.md](AGENTS.md).

```sh
npm install
npm run build   # builds both editions and assembles docs/
npm run dev     # ortho edition, local development server
npm run dev:libre
```

The build output in `docs/` is what GitHub Pages serves (main branch,
`/docs`): `docs/index.html` (entry), `docs/ortho/`, `docs/libre/`,
`docs/sw.js`, `docs/bundle/`.

## License

GPL-3.0 — see [LICENSE](LICENSE). The site bundles the GPL-3.0
`@ortho-earth/globe` engine, so the whole is licensed the same way,
the same arrangement as [hfu/tet](https://github.com/hfu/tet).
(The data and specification attributions below are unaffected.)

## Data and attribution

- Basemap data: 国土地理院最適化ベクトルタイルを加工した
  bvmap-koicha（dwg7）, <https://stars.optgeo.org/bvmap-koicha> —
  shown in the pages' attribution. Not an official GSI product.
- EqualTiles specification: CC BY 4.0,
  <https://github.com/kenjiyoshidahome2026-bit/equaltiles>
- Engine: `@ortho-earth/globe` / `@ortho-earth/core` 2.5.1, GPL-3.0.
- Predecessor experiment: [hfu/tet](https://github.com/hfu/tet), which
  reads Kenji Yoshida's public EqualTiles bundles.
