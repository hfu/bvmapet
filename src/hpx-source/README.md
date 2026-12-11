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
   (`decode.js`, in this folder).
3. **Convert** — every vertex from face coordinates to lon/lat
   (`convert.js`), with midpoint subdivision of edges whose true
   midpoint deviates from the straight interpolation by more than
   one cell quantum. The tolerance is fixed per order, so a
   converted cell is independent of the requesting tile.
4. **Project + clip + stitch + encode** — lon/lat into the
   Mercator tile frame, clip to the tile plus a 64-unit buffer,
   quantize, fix ring winding, stitch fragments whose join is
   unambiguous, and encode with `vt-pbf` (`encode.js`). Lines:
   shared endpoint, identical tags and id, no third fragment at
   the point — otherwise thick roads drawn fragment by fragment
   notch at every bend, since line joins only apply within one
   geometry part. Polygons: single-shell fragments with identical
   tags and id sharing an edge exactly (same endpoints, opposite
   direction, no third fragment on the edge) have the shared
   edges cancelled and their rings joined — otherwise the
   HEALPix cell boundary that split a building is drawn as a
   diagonal outline across it. Both stitches are exact-match
   only; holes, ambiguous junctions, and differing attributes
   are left as they arrived, and polygon merging preserves area
   exactly.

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

- **Order rule**: `order = round(Z − 2 + s)` (the bake-side
  correspondence, plus the concentration shift s), clamped
  to `[minOrder, maxOrder]` of the bundle (11–14 here).
  Below the range, the coarsest cells are reprojected; above it,
  the finest cells are reprojected at the requested zoom
  (re-quantized, not stretched).
- **Concentration （濃度）**: the number of EqualTiles cells
  loaded for a screenful of map — the density of the
  information drawn. Scale is a physical ratio (map length to
  ground length) and cannot lie; concentration is an editorial
  choice, made through the order rule. The handler's `shift`
  option is the concentration shift s, a real number (the
  libre edition's slider ranges over [−2, 0], default −1, the
  house strength); `setShift()` adjusts it live. Orders are
  integers, so the data side steps at half-integer s — tile
  re-requests are only needed when `round(s)` changes. The
  host is expected to shift the style's zoom dependence by
  the same s (evaluate at Z + s), so style expectation and
  data content level move in lockstep and layer-availability
  gaps cannot open; the libre edition does this in
  `../libre/shift-style.js`. The shift the handler holds is
  the effective shift: s is tuned at a reference latitude
  (Sapporo, 43.0686°), and a host that wants the felt
  concentration constant across latitudes adds
  `latitudeCorrection(φ) = log2(cos φ0 / cos φ)` for
  map-centre latitude φ to the reader's s — about +1.03 at
  Syowa Station (69°S), −0.45 at the equator — and shifts
  its style by the same sum. See the repository's
  `concentration.md` for the definition, the headroom
  arithmetic, the latitude correction, and measured cell
  counts. (Legacy: a
  `concentration` option / `setConcentration()` taking a
  target cell-count ratio still works and lands on a whole
  order shift via `concentrationShift()`.)
- **Faces**: one archive serves one face. The handler takes
  `archives: [{ face, archive }, …]` and dispatches cells by
  `cellOf(...).face`; cells of faces with no archive are treated
  as absent. `setArchives()` swaps the bundle live (clearing the
  cell cache) — the libre edition's region switch uses it. The
  legacy single-archive form (`archive` + `face`) still works.
- **Cover guard**: a tile needing more than `maxCoverCells`
  (default 512) covering cells gets an empty tile. This bounds
  low-zoom work; pair it with a sensible source `minzoom`.

## Dependencies

- `pmtiles` (archive reading), `vt-pbf` (MVT encoding). Nothing
  else: the HEALPix NESTED math (`healpix.js`, from the
  published HEALPix geometry) and the MVT decoder (`decode.js`,
  from the MVT 2.1 specification) are implemented in this
  folder. The adapter therefore does not depend on the
  ortho-earth engine at all — it is an independent second
  reader of the bundle, and the libre edition builds and runs
  with `@ortho-earth/*` absent (verified 2026-12-11). Output
  equivalence with the previous borrowed implementation was
  checked cell-by-cell over the production bundle (864 cells,
  701,389 features, byte-identical decodes) and over the full
  sphere for the cell math (neighbours and boundaries exact;
  `lonLatToNest` disagreements only on exact cell-boundary
  ties at order ≥ 14, 79 in 1.4M samples).

  License note: this repository as a whole stays GPL-3.0
  because the ortho edition bundles the GPL-3.0
  `@ortho-earth/globe` engine. The adapter folder itself no
  longer contains or requires GPL code, so extracting it under
  a different license is now a decision the owner can make,
  not a rewrite.

## Usage

```js
import maplibregl from "maplibre-gl";
import { registerHpxProtocol } from "./hpx-source/index.js";

const { url, handler } = registerHpxProtocol(maplibregl, {
	archive: "https://example.org/bundle/face1.pmtiles",
	face: 1,
	minOrder: 11,
	maxOrder: 14,
	shift: -1, // the default concentration shift （濃度 s)
});
// style source: { type: "vector", tiles: [url], minzoom: 11, maxzoom: 18 }
handler.setShift(0); // reader asked for it stronger （濃い）
```
