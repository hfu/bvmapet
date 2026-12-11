# bvmapet — bvmap in EqualTiles

**bvmap-koicha** — dwg7's denser rework of GSI's optimized vector
tiles (bvmap), served at stars.optgeo.org — re-assigned to
**HEALPix** equal-area cells (EqualTiles form). The bundles are
read by two different engines. No tile server, no API key.

## Regions

The site's region catalog is `src/regions.js` — name, bundle
URL(s) on depot, face, order range, initial views (a region may
hold several named areas), and attribution per region. Both
editions switch regions in the card and by `?region=` (areas by
`?area=`); no region is hard-coded in edition code.

- **Hokkaido 北海道** — face 1 (the north polar cap face), orders
  11–14, holding koicha z13/z14/z15/z16, baked with
  **Order = Z − 2**, face coordinates (x = ix north-east, y = iy
  north-west, y up), MVT inside. One bundle, three areas:
  Sapporo 札幌 (the original 10 km × 10 km box around Sapporo
  station, 43.0686°N, 141.3508°E), Soya 宗谷（稚内・利尻・礼文）
  and Etorofu 択捉島 — the initial version of a region meant to
  cover all Hokkaido
  ([hokkaido-bundle-plan-2026-12-11.md](hokkaido-bundle-plan-2026-12-11.md)).
  Features split at source tile boundaries are stitched before
  cell assignment, so seams remain only at HEALPix cell
  boundaries. Empty (sea) cells are not baked; the styles render
  absent cells as sea (background = water colour, AdmArea fill =
  land), so out-of-coverage ground is sea too. It replaced the
  sapporo region on 2026-12-11; the old bundle stays on depot,
  unreferenced.
- **Syowa Station 昭和基地** — face 8, orders 11–14, GSI
  Antarctic topographic vector data mapped to the bvmap schema
  ([syowa.md](syowa.md)). "Syowa" is the official English
  spelling (National Institute of Polar Research; also written
  "Showa" in Hepburn-style English); the region id and bundle
  name keep the published `syowa`.

## The two editions

- **ortho edition** — <https://hfu.github.io/bvmapet/ortho/>
  The bundles read natively by the
  [`@ortho-earth/globe`](https://www.npmjs.com/package/@ortho-earth/globe)
  engine (version 2.5.1, pinned), which draws the HEALPix cells as
  they are, on a globe. Style in `src/bvmap-style.js`, written for
  the source layer names (background, water, roads split by
  `vt_rdctg`, railways, buildings stood up at a uniform 10 m).
  Overzoom: past order 14 the engine falls back to the parent
  cell, so the map does not disappear when zoomed in.
- **libre edition** — <https://hfu.github.io/bvmapet/libre/>
  [MapLibre GL JS](https://maplibre.org/) uses
  [maplibre-gl-equaltiles](https://github.com/yuiseki/maplibre-gl-equaltiles)
  to reproject the bundles into Web Mercator. The site supplies the region
  and concentration settings, including the simultaneous style shift.
  The hand-written bvmapet style and dwg7's **bvmap-koicha-nightsky**
  are both available, with Japanese glyphs and sprites for nightsky
  served by stars.optgeo.org.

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

Since 2026-12-11 the archives are hosted on **stars**, the
owner's Raspberry Pi, at depot.optgeo.org:
`equaltiles-hokkaido-face1.pmtiles` (86,873,668 B) and
`equaltiles-syowa-face8.pmtiles` (1,626,978 B, the Syowa Station
bundle of [syowa.md](syowa.md)), each with a
`<name>.manifest.json` beside it. Depot answers HTTP Range with
CORS, so both readers fetch only the cells they draw.

Both editions read site-local indexes. Ortho reads
`docs/bundle/index.json`; libre reads a separate index for each
region under `docs/bundle/`. The site-scoped `sw.js` forwards
archive Range requests to depot. Before 2026-12-11 the
archive travelled as base64 text parts reassembled by that
worker, because this repository's push path carries UTF-8 text
only; the parts remain in the repository, unreferenced, because
the push path cannot delete files. Decision record:
[delivery.md](delivery.md).

## Build

Sources: `index.html` at the root is the entry page; `ortho/` and
`libre/` hold the two editions' pages; shared code is in `src/`
(the adapter is `src/hpx-source/`, with its own README).
Agents working here: see [AGENTS.md](AGENTS.md).

The local migration candidate uses the adjacent
`maplibre-gl-equaltiles` checkout on `bvmapet/site-preview-latest` at
`357ce2e`. Its build includes the runtime order offset and stitching
changes. Build that package before installing bvmapet.

```sh
npm --prefix ../maplibre-gl-equaltiles ci
npm --prefix ../maplibre-gl-equaltiles run build
npm ci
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
