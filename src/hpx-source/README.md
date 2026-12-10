# hpx-source — EqualTiles → MapLibre protocol adapter

Serves Web-Mercator z/x/y vector tiles, reprojected on the fly from
an EqualTiles bundle (HEALPix cells in face coordinates, MVT inside,
one PMTiles archive per face), through MapLibre GL JS's
`addProtocol` seam. The bundle stays the single canonical product;
MapLibre receives a converted view. No fork of MapLibre, no second
data product, no tile server.

## Pipeline (per z/x/y request)

1. **Cover** — find the HEALPix cells intersecting the tile
   (`cover.js`: sampling + exact polygon tests against
   `hpxBoundary`).
2. **Fetch + decode** — read each cell from the face archive
   (`pmtiles`) and decode its face-coordinate MVT
   (`@ortho-earth/core/decode`).
3. **Convert** — every vertex from face coordinates to lon/lat
   (`convert.js`), with midpoint subdivision of edges whose true
   midpoint deviates from the straight interpolation by more than
   one cell quantum. The tolerance is fixed per order, so a
   converted cell is independent of the requesting tile.
4. **Project + clip + encode** — lon/lat into the Mercator tile
   frame, clip to the tile plus a 64-unit buffer, quantize, fix
   ring winding, encode with `vt-pbf` (`encode.js`).

Steps 2–3 run **once per cell** and are shared by all Mercator
tiles the cell covers (promise-valued LRU cache in `index.js`).
The benchmark this design is based on
(`adapter-bench/` in the Phase 0/1 workspace) measured the adapter
at 2–3× the CPU of a decode-only renderer per tile, and showed the
cell cache closes most of that gap in practice (z16 viewport
refresh: 759 ms uncached → 290 ms cached, vs 276 ms decode-only).
It also verified the transform vertex-for-vertex (130,579 sampled
vertices at distance 0) and found edge subdivision never fires on
this data (max midpoint deviation 0.0038 m vs ~0.097 m tolerance).

## Rules

- **Order rule**: `order = Z − 2` (the bake-side correspondence),
  clamped to `[minOrder, maxOrder]` of the bundle (12–14 here).
  Below the range, the coarsest cells are reprojected; above it,
  the finest cells are reprojected at the requested zoom
  (re-quantized, not stretched).
- **Faces**: one archive serves one face; cells of other faces are
  treated as absent. A multi-face bundle would instantiate one
  handler per face and dispatch by `cellOf(...).face`.
- **Cover guard**: a tile needing more than `maxCoverCells`
  (default 512) covering cells gets an empty tile. This bounds
  low-zoom work; pair it with a sensible source `minzoom`.

## Dependencies

- `pmtiles` (archive reading), `vt-pbf` (MVT encoding).
- `@ortho-earth/core/decode` for the face-coordinate MVT decoder.
- `healpix.js` in this folder re-exports the HEALPix math from the
  `@ortho-earth/core` dist build by path (its exports map does not
  expose those subpaths). Those two files are the adapter's only
  HEALPix dependency; for extraction, replace them with any
  NESTED implementation matching healpy (`lonLatToNest` =
  `healpy.ang2pix(nest=True, lonlat=True)`).

## Usage

```js
import maplibregl from "maplibre-gl";
import { registerHpxProtocol } from "./hpx-source/index.js";

const tiles = registerHpxProtocol(maplibregl, {
	archive: "https://example.org/bundle/face1.pmtiles",
	face: 1,
	minOrder: 12,
	maxOrder: 14,
});
// style source: { type: "vector", tiles: [tiles], minzoom: 11, maxzoom: 18 }
```
