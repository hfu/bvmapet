# AGENTS.md — working in bvmapet

bvmapet re-assigns GSI vector data (bvmap, GSI's optimized
vector tiles; and the Antarctic topographic vector data for
Syowa Station) to HEALPix equal-area cells in EqualTiles form
(authalic latitude),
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
  from then on). The libre edition keeps `?region=` for a
  non-default dataset so its scale URL reopens the same map.
  It accepts the old zoom hashes and writes `#S…` through
  ScaleHash. The switcher UI is built from
  the catalog.
- `src/libre/equaltiles.js` configures `maplibre-gl-equaltiles`.
  The editorial shift and latitude correction are in `src/concentration.js`;
  `src/libre/shift-style.js` applies the same shift to the style.
  `src/hpx-source/` is the reference reader.
- `public/bundle/` — catalogs for pages cached before the
  authalic bundles (they point at the geodetic bundles on stars),
  plus the unreferenced base64 parts from the pre-depot delivery.
  Current pages do not read them. `public/sw.js` — the
  retirement script for the legacy delivery service worker.
  The build copies both into `docs/`.
- `scripts/build.mjs` — `npm run build` builds both editions and
  assembles `docs/`.
- `tools/` — helpers for the bundles ([authalic.md](authalic.md)),
  and the old geodetic recipe (`tools/README.md`).

## The bundle

One folder per region: `index.json` and one PMTiles archive per
face, MLT inside, extent 4096, WGS84, `lat: "authalic"`.
Hokkaido is face 1, orders 2–14; Syowa Station is face 8, orders
11–14 ([syowa.md](syowa.md)). How they are made and what was
checked: [authalic.md](authalic.md). `equat check`
([hfu/equat](https://github.com/hfu/equat)) must pass before a
bundle is published.

**Do not publish output of `tools/bake.mjs`**: it cuts cells by
geodetic latitude, which EqualTiles does not allow. Its recipe in
[tools/README.md](tools/README.md) is kept as a record.

## Delivery

Both editions read the bundle folders under `BUNDLE_LOCATION` in
`src/regions.js` with HTTP range requests
(`VITE_BUNDLE_URL` overrides it at build time). Never overwrite a
published bundle; publish under a new dated folder and change
`src/regions.js`. See [delivery.md](delivery.md).

## Build and push

```sh
npm install
npm run build   # both editions + docs/ assembly
```

Pushing is by snapshot (`github push-files` with a paths
manifest; see the connector's snapshot-push procedure). Practical
limits: ~5.27 MB per file, 16 MiB and 2,000 files per call, UTF-8
text only, no deletions. (Bundle replacement no longer goes
through this path — archives are configured on stars; see Delivery.)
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
国土地理院最適化ベクトルタイルを加工した bvmap（dwg7）;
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
(`latitudeCorrection()` in `src/concentration.js`; Δ ≈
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
