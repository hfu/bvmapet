# bvmapet — bvmap in EqualTiles

**bvmap** — GSI's optimized vector tiles — re-assigned to
**HEALPix** equal-area cells (EqualTiles form, authalic latitude).
The bundles are read by two different engines straight from static
files. No tile server, no API key. How the bundles are made:
[authalic.md](authalic.md).

## Regions

The site's region catalog is `src/regions.js` — name, bundle
location, face, order range, initial views (a region may
hold several named areas), and attribution per region. Both
editions switch regions in the card and by `?region=` (areas by
`?area=`); no region is hard-coded in edition code.

- **Hokkaido 北海道** — face 1 (the north polar cap face), orders
  2–14, with **Order = bvmap zoom − 3** at orders 11–14, MLT inside.
  One bundle, three areas: Sapporo 札幌, Soya 宗谷（稚内・利尻・礼文）
  and Etorofu 択捉島. Orders 11–14 also reach the part of northern
  Honshu inside the same parent cells.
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
  [maplibre-gl-equaltiles](https://github.com/dwg7/maplibre-gl-equaltiles)
  to reproject the bundles into Web Mercator. The site supplies the region
  and concentration settings, including the simultaneous style shift.
  The hand-written bvmapet style and dwg7's **bvmap-koicha-nightsky**
  are both available, with Japanese glyphs and sprites for nightsky
  served by stars.optgeo.org (the tiles themselves are not).
  The libre edition writes camera links as scale denominators, for example
  `#S25000/43.0621/141.3544`. Existing `#map=zoom/lat/lng` and
  `#zoom/lat/lng` links apply the saved zoom and then rewrite the URL.
  Libre keeps the non-default region in the URL so a shared view
  reopens with the same dataset.

## Scale comparison

[Compare Nemuro and Ishigaki at 1:25,000](https://hfu.github.io/bvmapet/scale-comparison/). Each map reports the levels of the tiles it actually reads. Both rows use the same data, GSI's optimized vector tiles: as z/x/y tiles from GSI, and as an EqualTiles bundle of all Japan made by [mix](https://github.com/dwg7/mix) (one `.equat` file on Source Cooperative, read with the reader in `vendor/equat-reader/`). The EqualTiles demonstration chooses Norder from the center ground distance measured by ScaleHash.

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

Each region is one EqualTiles bundle folder (`index.json` and one
PMTiles file per face) on Source Cooperative, under
<https://data.source.coop/smartmaps/foil4gr1/bvmapet/authalic-2026-12-25/>.
Both editions read it with HTTP range requests.
[Delivery and update procedure](delivery.md).

## Build

Sources: `index.html` at the root is the entry page; `ortho/` and
`libre/` hold the two editions' pages; shared code is in `src/`
(the adapter is `src/hpx-source/`, with its own README).
Agents working here: see [AGENTS.md](AGENTS.md).

The libre build fetches and builds the upstream EqualTiles source at the
commit pinned in `scripts/equaltiles-dependency.mjs`. It reuses the result
under `node_modules/.cache`. A clean build needs Git and network access.

```sh
npm ci
npm run build   # builds both editions and assembles docs/
npm run dev     # ortho edition, local development server
npm run dev:libre
```

The build output in `docs/` is what GitHub Pages serves (main branch,
`/docs`): `docs/index.html` (entry), `docs/ortho/`, `docs/libre/`,
`docs/sw.js`.

## License

GPL-3.0 — see [LICENSE](LICENSE). The site bundles the GPL-3.0
`@ortho-earth/globe` engine, so the whole is licensed the same way,
the same arrangement as [hfu/tet](https://github.com/hfu/tet).
(The data and specification attributions below are unaffected.)

## Data and attribution

- Basemap data: 国土地理院最適化ベクトルタイルを加工した
  bvmap（dwg7）— shown in the pages' attribution. Not an official
  GSI product. Orders 13 and 14 follow the feature selection of
  [bvmap-koicha](https://github.com/dwg7/bvmap-koicha).
- EqualTiles specification: CC BY 4.0,
  <https://github.com/kenjiyoshidahome2026-bit/equaltiles>
- Engine: `@ortho-earth/globe` / `@ortho-earth/core` 2.5.1, GPL-3.0.
- Predecessor experiment: [hfu/tet](https://github.com/hfu/tet), which
  reads Kenji Yoshida's public EqualTiles bundles.
