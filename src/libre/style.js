// bvmap-koicha (dwg7's rework of GSI optimal_bvmap) layers
// in EqualTiles form — a
// MapLibre style for the libre edition, written for the same GSI
// layer names and with the same intent as the ortho edition's
// src/bvmap-style.js (water, contours, administrative boundaries,
// buildings, roads split by vt_rdctg, railways).
//
// Zoom bookkeeping: the ortho style's zooms are the engine's style
// zooms (order + 3). The adapter serves order = Z - 2, so an ortho
// stop at style zoom 15/16/17 (orders 12/13/14) is a stop at map
// zoom 14/15/16 here. The widths below are the ortho values carried
// to those zooms.
//
// Buildings: the ortho schema stands BldA up with a uniform default
// height of 10 m (the data has no height attribute). The MapLibre
// counterpart is a fill-extrusion layer with a fixed height of 10.
//
// Place-name labels (Anno, vt_text) are not drawn: a symbol layer
// needs a glyph source with CJK coverage, which is a separate
// arrangement (the public MapLibre demo font server was checked and
// its CJK ranges are empty). The adapter does carry Anno points
// through into the tiles, so labels can be added once glyphs are
// sorted out. PwrTrnsmL, RdCompt, SpcfArea, StrctArea, StrctLine,
// TpgphLine and WRltLine are unstyled here too, as in the
// ortho edition, and are therefore not drawn.

const zw = (...stops) => ["interpolate", ["linear"], ["zoom"], ...stops.flat()];

export function buildLibreStyle(tilesUrl, attribution) {
	return {
		version: 8,
		name: "bvmapet libre",
		sources: {
			bvmapet: {
				type: "vector",
				tiles: [tilesUrl],
				minzoom: 12,
				maxzoom: 18,
				attribution,
			},
		},
		layers: [
			// Background is the sea: empty (unbaked) cells and
			// out-of-coverage ground render as water, the same
			// colour as the WA fill below, so the two meet with
			// no seam. Land is the AdmArea fill on top of it
			// (2026-12-11, with the hokkaido bundle's sea cells).
			{
				id: "background",
				type: "background",
				paint: { "background-color": "#86b6e6" },
			},
			{
				id: "bv-land",
				type: "fill",
				source: "bvmapet",
				"source-layer": "AdmArea",
				filter: ["==", ["geometry-type"], "Polygon"],
				paint: { "fill-color": "#e9ede3" },
			},
			// Terrain areas are land too. In the Syowa bundle
			// AdmArea is only the ice/snow area (vt_code 1104)
			// and the exposed rock the station stands on is
			// TpgphArea (7402) — measured 2026-12-12, the
			// station tile is ~24% AdmArea and ~79% TpgphArea,
			// so without this fill the station rendered as
			// sea. A warm rock tint keeps rock and ice apart.
			{
				id: "bv-terrain",
				type: "fill",
				source: "bvmapet",
				"source-layer": "TpgphArea",
				filter: ["==", ["geometry-type"], "Polygon"],
				paint: { "fill-color": "#e3ddcb" },
			},
			// Water areas (lakes, wide rivers, sea).
			{
				id: "bv-water",
				type: "fill",
				source: "bvmapet",
				"source-layer": "WA",
				filter: ["==", ["geometry-type"], "Polygon"],
				paint: { "fill-color": "#86b6e6" },
			},
			// Water lines.
			{
				id: "bv-river",
				type: "line",
				source: "bvmapet",
				"source-layer": "RvrCL",
				paint: { "line-color": "#5f8fc4", "line-width": zw([14, 0.8], [16, 1.8]) },
			},
			{
				id: "bv-water-structure",
				type: "line",
				source: "bvmapet",
				"source-layer": "WStrL",
				paint: { "line-color": "#5f8fc4", "line-width": zw([14, 0.6], [16, 1.2]) },
			},
			{
				id: "bv-shore",
				type: "line",
				source: "bvmapet",
				"source-layer": "WL",
				paint: { "line-color": "#5f8fc4", "line-width": zw([14, 0.6], [16, 1.0]) },
			},
			// Contours (thin, quiet).
			{
				id: "bv-contour",
				type: "line",
				source: "bvmapet",
				"source-layer": "Cntr",
				paint: { "line-color": "#cbb59a", "line-width": 0.6 },
			},
			// Administrative boundaries.
			{
				id: "bv-adm-boundary",
				type: "line",
				source: "bvmapet",
				"source-layer": "AdmBdry",
				paint: {
					"line-color": "#9a9a92",
					"line-width": 1.0,
					"line-dasharray": [4, 3],
				},
			},
			// Buildings, stood up at the schema's uniform 10 m.
			{
				id: "bv-buildings",
				type: "fill-extrusion",
				source: "bvmapet",
				"source-layer": "BldA",
				paint: {
					"fill-extrusion-color": "#c2ab90",
					"fill-extrusion-height": 10,
					"fill-extrusion-base": 0,
				},
			},
			// Road edges (koicha data minzoom 15, i.e. order 13+;
			// minzoom matches the data ladder so the concentration
			// style shift moves appearance with content).
			{
				id: "bv-road-edges",
				type: "line",
				source: "bvmapet",
				"source-layer": "RdEdg",
				minzoom: 15,
				paint: { "line-color": "#b9b9b2", "line-width": 0.7 },
			},
			// Roads, minor first so the classified roads draw over them.
			{
				id: "bv-roads-minor",
				type: "line",
				source: "bvmapet",
				"source-layer": "RdCL",
				filter: ["==", ["get", "vt_rdctg"], "市区町村道等"],
				paint: {
					"line-color": "#ffffff",
					"line-width": zw([14, 0.8], [15, 1.4], [16, 2.4]),
				},
			},
			{
				id: "bv-roads-prefectural",
				type: "line",
				source: "bvmapet",
				"source-layer": "RdCL",
				filter: ["==", ["get", "vt_rdctg"], "都道府県道"],
				paint: {
					"line-color": "#ffd24d",
					"line-width": zw([14, 1.2], [15, 2.0], [16, 3.2]),
				},
			},
			{
				id: "bv-roads-national",
				type: "line",
				source: "bvmapet",
				"source-layer": "RdCL",
				filter: ["==", ["get", "vt_rdctg"], "国道"],
				paint: {
					"line-color": "#e8743b",
					"line-width": zw([14, 1.6], [15, 2.6], [16, 4.0]),
				},
			},
			// Railways: track centre lines under the line centre lines.
			// RailTrCL is koicha data minzoom 15, like RdEdg.
			{
				id: "bv-rail-tracks",
				type: "line",
				source: "bvmapet",
				"source-layer": "RailTrCL",
				minzoom: 15,
				paint: { "line-color": "#8a8a8a", "line-width": zw([14, 0.6], [16, 1.0]) },
			},
			{
				id: "bv-rail",
				type: "line",
				source: "bvmapet",
				"source-layer": "RailCL",
				paint: {
					"line-color": "#4a4a4a",
					"line-width": zw([14, 0.9], [15, 1.3], [16, 1.8]),
				},
			},
		],
	};
}

export default buildLibreStyle;
