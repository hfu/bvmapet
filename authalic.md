# EqualTiles A bundles (authalic latitude), 2026-12-26

EqualTiles SPEC e67760c requires `lat: "authalic"`. The bundles served by
Martin until now were cut by geodetic latitude (checked against source
coordinates: Hokkaido within 0.08 m, Syowa to the source rectangle).

Published on Source Cooperative on 2026-12-26, under
<https://data.source.coop/smartmaps/foil4gr1/bvmapet/authalic-2026-12-25/>.
`src/regions.js` points there. (The first upload of the Hokkaido face file
failed with HTTP 520 on one part; a retry with fewer parallel parts worked.)

## Bundles

| folder | orders | tiles | bytes (face file) | face file SHA-256 |
|---|---|---:|---:|---|
| `hokkaido/` | 2–14 | 1,194,715 | 5,413,977,235 | `2050dc94eed5e57213f09864c5ea3a495157c2a8ac2130e3ffacf2a062b56253` |
| `syowa/` | 11–14 | 70 | 1,180,303 | `4c798c2b89a61b68d78725f0f70da828aee79219df53ec0a43cfb1fa71c0e7d6` |

Both are WGS84, MLT, extent 4096.

## How they were made

- Hokkaido 2–10: rebuilt to lon/lat from the geodetic bundle
  (`tools/g-bundle-to-geojson.mjs`, keeps its coastal fill) and baked with
  cosmotiler (`--geojson-passthrough`, branch `codex/geojson-passthrough` of
  hfu's fork, plus `tools/cosmotiler-zero-area-ring.patch`).
- Hokkaido 11–14: `equat bake --z-offset 3 --max-z 16 --chunk-tiles 2000
  --chunk-bytes 32` (hfu/equat 69ad2b8) from GSI `optimal_bvmap-v1.pmtiles` of
  2026-11-26. Orders 13 and 14 read a z16 copy without the features
  bvmap-koicha leaves out (`tools/filter-bvmap-z16.py`).
- Joined with `tools/merge-bundle.mjs --parents tools/hokkaido-parents.json`,
  orders `low high@11-12 o13 o14`.
- Syowa: rebuilt from the geodetic bundle, baked with cosmotiler. `kind` removed
  from its `index.json`, and `layers` set to the list of the old catalog.
- Build files on slate: `/Volumes/pmtiles-store/bvmapet-work/`.

## Differences from the geodetic bundle

- Hokkaido 11–14 also covers the part of northern Honshu inside the 11 parent
  cells (seen at Aomori and Hachinohe). The old bundle had Hokkaido only.
- The source is the 2026-11-26 bvmap, read directly instead of
  bvmap-koicha-hokkaido.
- ortho reopens the globe when the region changes (one bundle per region).

## Checked

- `equat check` on both bundles; `equat bake-verify` on each `equat bake` output.
- Local build in headless Chromium beside the public site: libre at Sapporo
  (z7, z14, z16), Soya, Etorofu, Syowa (near and zoomed out), nightsky; ortho at
  Sapporo, Syowa, low zoom, nightsky; the scale comparison page.
- The published files: size, range requests at four places of the Hokkaido
  face file, CORS preflight, SHA-256 of all four files.
- The built `docs/`, served locally, reading the published bundles: libre at
  Sapporo, Syowa, Soya, low zoom; ortho at Sapporo, Syowa, Etorofu. The only
  console error is the AW3D30 index of ortho, which the public site also shows.
- The public site after the merge (db22a46, 2026-12-26): all 562 files under
  `docs/` as served equal the repository. In headless Chromium: both editions at
  Sapporo, Soya, Etorofu and Syowa; libre nightsky at Sapporo and Syowa. The
  only console error is the AW3D30 index of ortho.
- The scale comparison page: only its GSI map (`map.html`) was looked at then.
  Later the same day its EqualTiles panels showed an error, on the public site
  too: `tiles.equaltiles.org`, which that page reads, answered HTTP 429. It does
  not read the bvmapet bundles. Not rechecked after that.

Afterwards the old catalogs (`bundle/`, with the base64 parts of the first
geodetic bundle) and the files of earlier builds were removed, so nothing on the
site names a file on stars that is going to be deleted. A page that was opened
before the switch loses its map once those files are gone; reloading fixes it.
The removal of the files on stars is handled there.

## Not checked

- Safari, Firefox, phones.
- Tilted views, panning across cell and face edges, load time.
- Layer-by-layer or feature-count comparison with the old bundle.
- `equat check` looks into a sample of the tiles, not all of them.
