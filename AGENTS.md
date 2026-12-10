# AGENTS.md — working in bvmapet

bvmapet re-assigns **bvmap-koicha** (dwg7's denser rework of GSI's
optimized vector tiles, served at stars.optgeo.org) to HEALPix
equal-area cells in EqualTiles form, and reads the one bundle two
ways. This file is the operational canon for agents working here.
Concept: [concentration.md](concentration.md) （濃度）. Adapter:
[src/hpx-source/README.md](src/hpx-source/README.md).

## Layout

- `docs/` — what GitHub Pages serves (main branch, `/docs`).
  Build output; do not hand-edit. `docs/index.html` entry page,
  `docs/ortho/`, `docs/libre/`, `docs/sw.js`, `docs/bundle/`.
- `index.html` (root), `ortho/index.html`, `libre/index.html` —
  page sources. `src/main.js` ortho edition, `src/libre/main.js`
  libre edition, `src/bvmap-style.js` / `src/libre/style.js`
  hand-written styles, `src/libre/nightsky.js` the
  bvmap-koicha-nightsky style repointed at the adapter.
- `src/hpx-source/` — the MapLibre protocol adapter (cover,
  convert, encode, concentration). Independent module; keep it
  extractable.
- `public/bundle/` — the bundle catalog (`index.json`) and the
  face archive as base64 parts. `public/sw.js` — the delivery
  service worker. The build copies both into `docs/`.
- `scripts/build.mjs` — `npm run build` builds both editions and
  assembles `docs/`.

## The bundle

One PMTiles archive per face (`face1.pmtiles`, face 1, orders
12–14), MVT inside, face coordinates (x = ix north-east,
y = iy north-west, **y up**), extent 4096. Sapporo 10 km × 10 km
around the station; outside the box there is no data.

Bake rules (production workspace is outside this repo; the bundle
arrives here as a finished archive):

- **Bake correspondence: Order = Z − 3** (koicha z15/16/16 →
  orders 12/13/14; order 14 holds the finest z16 content,
  vt_flag17 included, in smaller cells). The content level of a
  cell matches the display zoom it serves at standard
  concentration (order 12 serves Z15, and so on), which is also
  the ortho engine's style-zoom convention (order + 3). It was
  Z − 2 until 2026-12-10, when order 12 (then koicha z14) turned
  out to lack RdEdg and friends entirely, so road edges never
  drew at Z15 standard. Do not confuse the bake correspondence
  with reading-side ones (the adapter's unshifted rule
  order = Z − 2, the concentration shift, LOD choices), which
  each reader may choose differently. The cost of Z − 3 is
  coarser quantization at coarse orders (order 12 step 0.389 m
  against the source's 0.109 m) and larger coarse tiles.
- Source tiles carry geometry clipped to a buffer box
  ([−80, E+80]², E = source extent: 8192 at z14/z15, 4096 at
  z16). Before cell assignment, each copy is clipped to its
  tile's core and fragments split at source tile boundaries are
  **stitched** (shared seam-edge cancellation for polygons,
  endpoint joining for lines), so seams remain only at HEALPix
  cell boundaries. Do not bake unstitched fragments: the cracks
  show, especially in fill-extrusion.
- Every baked tile must stay **under 512 KB** raw; all target
  cells must be present (no empty cells). Verify with an
  independent PMTiles read, the ortho reader (index / tile /
  nearest overzoom), vertex-on-source-geometry sampling, and
  seam-edge accounting (remaining seam edges = fetch-range edge
  + rounding mismatches only).

## Delivery: base64 parts + service worker

The archive is a ~17 MB binary. This repository's push path (the
GitHub connector's `push_files`) carries UTF-8 text only, single
files up to ~5.27 MB, 16 MiB per call. So the archive is stored
as base64 text parts (`face1.pmtiles.b64-0..5`, manifest in
`face1.pmtiles.parts.json`) in both `public/bundle/` and
`docs/bundle/`, and `sw.js` (registered at the site root, scope
covering both editions) reassembles it, verifies SHA-256, caches
the bytes, and answers HTTP Range requests. If a real
`face1.pmtiles` is ever hosted next to the parts, the worker
probes for it and steps aside.

When replacing the bundle, update **all** of: the parts in
`public/bundle/`, `face1.pmtiles.parts.json`, `index.json`, and
in `public/sw.js` the `PARTS` list, `BYTES`, `SHA256`, and
`CACHE_NAME` (bump the version, or returning visitors keep the
old archive). Then rebuild so `docs/` matches.

## Build and push

```sh
npm install
npm run build   # both editions + docs/ assembly
```

Pushing is by snapshot (`github push-files` with a paths
manifest; see the connector's snapshot-push procedure). Practical
limits: ~5.27 MB per file, 16 MiB and 2,000 files per call, UTF-8
text only, no deletions. The bundle parts alone are ~23 MB in
`public/` and again in `docs/`, so a bundle replacement takes
several calls (one part per call: two parts totalling 5.4 MB
already drew an HTTP 413 on 2026-12-10, while a single 4.38 MB
part passes). Record each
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
`@ortho-earth/globe` engine, same arrangement as hfu/tet. Data
attribution is separate and must stay visible in both editions:
国土地理院最適化ベクトルタイルを加工した bvmap-koicha（dwg7）.
EqualTiles specification is CC BY 4.0. Nightsky glyphs and
sprite come from stars.optgeo.org; keep the style's own
attribution when repointing its source.

## Concentration （濃度）

The libre edition's control adjusts how many EqualTiles cells a
screenful loads — an editorial ratio, unlike scale. Default
1/1.8 (the house strength, because the source is koicha),
presets thin 1/8 / standard 1/1.8 / strong 1, `?concentration=`
overrides. Definition, analogy, and measured cell counts:
[concentration.md](concentration.md). Keep the name 濃度 /
concentration in code, UI, and docs.
