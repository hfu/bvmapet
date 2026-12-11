# AGENTS.md — working in bvmapet

bvmapet re-assigns GSI vector data (bvmap-koicha, dwg7's denser
rework of GSI's optimized vector tiles, served at
stars.optgeo.org; and the Antarctic topographic vector data for
Syowa Station) to HEALPix equal-area cells in EqualTiles form,
and reads the bundles two ways, with region switching in both
editions. This file is the operational canon for agents working here.
Concept: [concentration.md](concentration.md) （濃度）. Adapter:
[src/hpx-source/README.md](src/hpx-source/README.md).

## Layout

- `docs/` — what GitHub Pages serves (main branch, `/docs`).
  Build output; do not hand-edit. `docs/index.html` entry page,
  `docs/ortho/`, `docs/libre/`, `docs/sw.js`, `docs/bundle/`.
- `index.html` (root), `ortho/index.html`, `libre/index.html` —
  page sources. The control card shared by both editions is
  `src/card.css` + `src/card.js` (glass panel, segmented
  controls, minimisable to a pill, state in localStorage; the
  card follows the map style — dark glass over nightsky — not
  the OS). `src/main.js` ortho edition, `src/libre/main.js`
  libre edition, `src/bvmap-style.js` / `src/libre/style.js`
  hand-written styles, `src/libre/nightsky.js` the
  bvmap-koicha-nightsky style repointed at the adapter.
- `src/regions.js` — the region catalog, the site's single
  source of truth for regions (name, bundle URL(s), face, order
  range, areas/initial views, attribution). Both editions import
  it; never hard-code a region in edition code. A region may
  hold several bundles (faces) and several areas (the planned
  hokkaido region: one bundle, Sapporo/Soya/Etorofu areas,
  which replaced the sapporo region 2026-12-11).
  `?region=` / `?area=` are initial-view shortcuts, removed
  from the URL once the view is decided (the hash carries it
  from then on; the switcher never writes them); the
  switcher UI is built from
  the catalog. `scripts/build.mjs` fails the build if the
  catalog and `public/bundle/index.json` (the ortho engine's
  catalog contract) disagree on face/file/URL.
- `src/hpx-source/` — the MapLibre protocol adapter (cover,
  convert, encode, concentration shift). Independent module;
  keep it extractable. Since 2026-12-11 its HEALPix math
  (`healpix.js`) and MVT decoder (`decode.js`) are implemented
  in-repo; it must not regain an `@ortho-earth/*` dependency
  (the libre edition is the independent second reader). `src/libre/shift-style.js` shifts a
  style's zoom dependence by the same concentration shift.
- `public/bundle/` — the bundle catalog (`index.json`) for the
  ortho engine, plus the unreferenced base64 parts from the
  pre-depot delivery (see Delivery). `public/sw.js` — the
  delivery service worker (depot proxy for the ortho edition).
  The build copies both into `docs/`.
- `scripts/build.mjs` — `npm run build` builds both editions and
  assembles `docs/`.
- `tools/` — the bake recipe (`tools/README.md`): `bake.mjs`
  (fetch, core clip, stitch, cell assignment, MVT encode,
  PMTiles pack), `verify.mjs`, `split-bundle.mjs`. No
  ortho-earth dependency in the bake path.

## The bundle

One PMTiles archive per face, orders 11–14, MVT inside, face
coordinates (x = ix north-east, y = iy north-west, **y up**),
extent 4096. Published on depot (see Delivery):
`equaltiles-hokkaido-face1.pmtiles` (Hokkaido initial version:
Sapporo 10 km × 10 km around the station, Soya, Etorofu;
[hokkaido-bundle-plan-2026-12-11.md](hokkaido-bundle-plan-2026-12-11.md);
it replaced the sapporo bundle 2026-12-11, which stays on depot
unreferenced) and
`equaltiles-syowa-face8.pmtiles` (Syowa Station, [syowa.md](syowa.md)).

Bake rules (production is `tools/bake.mjs`; see
[tools/README.md](tools/README.md) for the recipe):

- **Bake correspondence: Order = Z − 2** (koicha z13/14/15/16 →
  orders 11/12/13/14). This is a ground-quantity correspondence
  (quantization step and simplification tolerance). Do not
  confuse it with reading-side correspondences (the ortho
  engine's LOD, style zooms, or the concentration shift), which
  each reader may choose differently.
- Source tiles carry geometry clipped to a buffer box
  ([−80, E+80]², E = source extent: 8192 at z13/z14/z15, 4096 at
  z16). Before cell assignment, each copy is clipped to its
  tile's core and fragments split at source tile boundaries are
  **stitched** (shared seam-edge cancellation for polygons,
  endpoint joining for lines), so seams remain only at HEALPix
  cell boundaries. Do not bake unstitched fragments: the cracks
  show, especially in fill-extrusion.
- Every baked tile must stay **under 512 KB** raw. Coverage is
  a union of boxes (`--bboxes`); **empty cells are not baked**
  (2026-12-11 decision, for the island/coastal hokkaido
  bundle): the rule is that every land/coast cell in the
  coverage is present, and the display side renders absent
  cells as sea (style water colour must match the background
  in both editions, with no seam against land water polygons).
  Coverage boxes are recorded in the bundle `index.json` and
  the manifest, since the archive alone cannot distinguish
  in-coverage sea from out-of-coverage. (The Syowa bundle is
  the exception: it writes empty tiles.) Source fetching is
  pruned: tiles intersecting target cells plus a one-tile
  ring, minus descendants of empty ancestor tiles. Verify
  with an independent PMTiles read (`tools/verify.mjs
  --bboxes … --allow-empty`), the ortho reader (index / tile /
  nearest overzoom), vertex-on-source-geometry sampling, and
  seam-edge accounting (remaining seam edges = fetch-range
  edge + rounding mismatches only).

## Delivery: stars (depot.optgeo.org) since 2026-12-11

The archives are hosted on stars, the owner's Raspberry Pi:
`https://depot.optgeo.org/equaltiles-hokkaido-face1.pmtiles`
(86,873,668 B) and `…/equaltiles-syowa-face8.pmtiles`
(1,626,978 B), each with a `<name>.manifest.json` beside it
(SHA-256, bytes, order range, attribution). Depot answers Range
206 with CORS `*`. Decision record and update rules:
[delivery.md](delivery.md).

- The **libre edition** reads the depot URLs directly (from
  `src/regions.js`; the adapter swaps archives on region
  switch). No service worker.
- The **ortho edition** cannot: the engine's catalog contract
  (`createHpxVtSource`) fetches `<base>/index.json` then
  `<base>/<file>` with a bare filename, so an absolute depot URL
  cannot be expressed. The catalog therefore stays on the site
  (`public/bundle/index.json`, faces 1 and 8), and `sw.js`
  (site-root scope) proxies the archive requests it names to
  depot, passing the Range header through. That proxy is the
  worker's only job; retire it if the engine ever accepts
  absolute archive URLs.
- **Update rule**: never replace an archive under the same name
  (depot allows up to 4 h of cache; mixed old/new Ranges would
  corrupt reads). Publish changed content under a versioned
  name, `equaltiles-<region>-face<N>-<sha256 first 8>.pmtiles`,
  then point `src/regions.js`, `index.json`, and `public/sw.js`
  at it and rebuild. Publishing itself is done on
  the owner's Mac / stars side from a bundle + manifest pair;
  this repository only references the result.
- The base64 parts (`face1.pmtiles.b64-0..4` in `public/bundle/`
  and `docs/bundle/`, manifest `face1.pmtiles.parts.json`) are
  the pre-depot delivery. Nothing reads them; they remain only
  because the push path cannot delete files.

## Build and push

```sh
npm install
npm run build   # both editions + docs/ assembly
```

Pushing is by snapshot (`github push-files` with a paths
manifest; see the connector's snapshot-push procedure). Practical
limits: ~5.27 MB per file, 16 MiB and 2,000 files per call, UTF-8
text only, no deletions. (Bundle replacement no longer goes
through this path — archives publish to depot; see Delivery.)
Record each
confirmed commit in the adjacent sync record
(`../bvmapet.muse-github-snapshot-sync.json`), never inside the
repo. Merges are the owner's; agents push to main only as
instructed for this prototype repo, in small reviewable commits
with the verification evidence in the message or the report.

Known wart: `docs/` still holds ~180 unreferenced chunks from an
earlier layout. The push path cannot delete them; leave them
unless a cleanup route is agreed.

## License and attribution

GPL-3.0 (see LICENSE) — the site bundles the GPL-3.0
`@ortho-earth/globe` engine (ortho edition), same arrangement
as hfu/tet. The libre edition and `src/hpx-source/` contain no
ortho-earth code since 2026-12-11; the repository license
stays GPL-3.0 because of the ortho edition. Data
attribution is separate, per region in `src/regions.js`, and must
stay visible in both editions (Hokkaido:
国土地理院最適化ベクトルタイルを加工した bvmap-koicha（dwg7）;
Syowa Station: 国土地理院 南極地形図ベクトルデータ — "Syowa" is
the official spelling, also written "Showa").
EqualTiles specification is CC BY 4.0. Nightsky glyphs and
sprite come from stars.optgeo.org; keep the style's own
attribution when repointing its source.

## Concentration （濃度）

The libre edition's slider adjusts how many EqualTiles cells
a screenful loads — an editorial ratio, unlike scale. It is
a real-valued shift s in [−2, 0] (default −1 標準， presets
うすい −2 / 濃い 0, `?concentration=` overrides), tuned at
Sapporo's latitude and corrected for the map-centre latitude
φ before use: the effective shift is
`s_eff = s + log2(cos φ0 / cos φ)` with φ0 = 43.0686°
(`latitudeCorrection()` in `src/hpx-source/index.js`; Δ ≈
+1.03 at Syowa Station, −0.45 at the equator), so the felt
concentration stays constant as the map moves. s_eff is
applied to data and style together: the adapter serves
`order = round(Z − 2 + s_eff)` and the style's zoom
dependence is evaluated at Z + s_eff
(`src/libre/shift-style.js`) — except display-size
properties (line widths, text/icon sizes), which take the
reader's s alone so Δ does not inflate drawn widths — so
style expectation and data
content level stay in lockstep and layer-availability gaps
(e.g. RdEdg at standard) cannot open. Panning recomputes Δ
but reloads tiles only when round(s_eff) crosses a
half-integer. Definition, analogy, headroom arithmetic,
latitude correction, and measured cell counts:
[concentration.md](concentration.md). Keep the
name 濃度 / concentration in code, UI, and docs.
