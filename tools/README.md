# tools — baking an EqualTiles bundle

> **This recipe is a record.** `bake.mjs` cuts cells by geodetic latitude,
> which EqualTiles no longer allows. Do not publish its output. The current
> bundles are described in [../authalic.md](../authalic.md).

The production recipe, in this repository. Everything runs from
the repository root with the root `node_modules`
(`npm install`). To install only the bake tools, run `npm install --prefix tools`.
The tools use `@maplibre/mlt` to read source tiles, `clipper-lib` to
intersect polygons with cells, and `pmtiles` for independent verification.
The bake path does not use ortho-earth.

Run `node --test tools/test/cellassign.test.mjs` to check polygon cuts.

## Recipe

```sh
# 1. Bake: Mercator MLT tiles -> EqualTiles bundle directory
#    (face<N>.pmtiles per face, index.json, stats.json).
#    Source zoom is order + 2 (Order = Z - 2).
node tools/bake.mjs \
  --bbox 141.28925,43.02363,141.41235,43.11357 \
  --orders 11,12,13,14 \
  --out /tmp/bvmapet-bundle \
  --cache /tmp/bvmapet-cache

# 2. Verify: independent PMTiles read, target cells present
#    and decodable, tile-size limit, layer inventory, seam
#    accounting and vertex error from stats.json. For
#    island/coastal bundles add --bboxes ... --allow-empty
#    (sea cells are not baked).
node tools/verify.mjs --dir /tmp/bvmapet-bundle \
  --bbox 141.28925,43.02363,141.41235,43.11357

# 3. Deliver: archives publish to stars (depot.optgeo.org)
#    since 2026-12-11 — hand the bundle + manifest pair to the
#    stars side under a versioned name, then point index.json,
#    public/sw.js, and the libre ARCHIVE_URL at it
#    (see ../delivery.md and ../AGENTS.md). The old base64
#    split-bundle.mjs path is retired.

# 4. Rebuild the site so docs/ matches, then push.
npm run build
```

Inputs are parameters: `--bbox` (west,south,east,north) or
`--bboxes w,s,e,n;w,s,e,n;...` (union of boxes, for
island/coastal coverage), `--concurrency` (source fetch
parallelism, default 6 — keep it modest against stars),
`--orders`, `--source` (URL template with `{z}/{x}/{y}`,
default bvmap-koicha on stars.optgeo.org), `--cache` (source
tile cache; delete to refetch), and `--name` / `--description`
/ `--attribution` / `--source-desc` for the archive metadata
and catalog. The output is a bundle directory in the same form
the site serves: one PMTiles archive per HEALPix face, MVT
inside, face coordinates (y up), extent 4096, plus `index.json`
(the catalog) and `stats.json` (the bake record).

## How the bake works

1. **Cells.** Target cells are the HEALPix cells intersecting
   the box union at each order (`cellsInBbox` in
   `cellassign.mjs`, generated from the in-repo HEALPix math —
   no precomputed cell list). Cells with no features are not
   written (no empty tiles); the display side renders absent
   cells as sea, and the coverage boxes are recorded in
   `index.json`. (bake-geojson.mjs is the exception: it writes
   empty tiles.)
2. **Fetch.** Source tiles intersecting a target cell plus a
   one-tile ring (stitching partners), at zoom order + 2,
   pruned where an ancestor tile down to the coarsest job zoom
   is empty — sea areas cost a coarse fetch, not one fetch per
   fine tile. Empty responses (204/404) are cached as markers.
   The source extent is measured per job (koicha: 8192 at
   z13–z15, 4096 at z16).
3. **Core clip + stitch.** Each source tile carries features
   clipped to a buffer box around its core, so a
   boundary-crossing feature appears as overlapping copies in
   neighbouring tiles. Each copy is clipped to its tile's core
   (core fragments tile the plane without overlap), then
   fragments of the same layer and properties are stitched
   back together: polygons by cancelling shared seam edges on
   core boundaries (with exact integer area checks), lines by
   joining degree-2 boundary endpoints, points by
   deduplication. After stitching, seams remain only at
   HEALPix cell boundaries.
4. **Cell assignment.** Stitched features are cut at cell
   boundaries in face coordinates and quantized to the cell's
   extent grid (`cellassign.mjs`). Edges are densified in
   lon/lat first so no segment spans more than about a quarter
   cell. A feature whose first vertex is in one face but which
   crosses into another is clipped in the first face's extended
   coordinates and the out-of-face pieces are dropped — bundles
   so far sit inside one face; crossing a face boundary is a
   known limit.
5. **Encode + pack.** Per-cell layers are encoded as MVT 2.1
   (`mvt-encode.mjs`; polygon ClosePath leaves the delta cursor
   at the last LineTo point, the EqualTiles bundle convention
   the adapter's decoder reads) and packed into per-face
   PMTiles v3 archives (`pmtiles-writer.mjs`, gzip tiles, no
   leaf directories, no deduplication).

`stats.json` records, per order: target/baked/empty cells,
tile-size distribution, seam edges before/after stitching,
stitch failures and orphan holes, the layer inventory, and —
at the finest order — a sampled vertex error (distance from
baked building vertices back to the stitched source geometry).
`tools/verify.mjs` turns those into pass/fail checks.

## Files

- `bake.mjs` — the bake (fetch, core clip, stitch, assign,
  encode, pack). The stitching core is the Phase 2 production
  code, parameterised.
- `cellassign.mjs` — lon/lat geometry to per-cell
  face-coordinate geometry; cell enumeration for a bbox.
- `mvt-encode.mjs` — minimal MVT 2.1 encoder.
- `pmtiles-writer.mjs` — minimal PMTiles v3 writer.
- `bake-geojson.mjs` — bake a GeoJSON FeatureCollection
  (features carry `properties.layer`, optional
  `properties._orders` for multi-scale inputs) into the same
  bundle form. Used for the Syowa Station proof (syowa.md).
  Target cells with no features are written as valid empty
  tiles.
- `verify.mjs` — bundle verification (above).
- `split-bundle.mjs` — retired: base64 split + service-worker
  update from the pre-depot delivery (kept for the record).
- `repack-metadata.mjs` — rewrite an archive's metadata JSON
  (attribution / description / name) without touching tile
  data, e.g. to align the embedded attribution with a delivery
  manifest. Refuses metadata containing local file paths.

## Polygons that are never cut

`bake-geojson.mjs --whole-layers building` writes each polygon of the named
layers whole, in the cell that holds its representative point, as the
EqualTiles SPEC says for buildings. Its coordinates may lie outside
0..4096. `--whole-point` chooses the point: `vertex-mean` (default, the
SPEC rule for OpenStreetMap data) or `centroid` (area-weighted). Other
layers are cut as before. `tools/count_buildings.mjs DIR BBOX [ORDER]` counts
building features that touch a cell edge (cut) or pass it (whole).
