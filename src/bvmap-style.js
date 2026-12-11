// bvmap-koicha (dwg7's rework of GSI optimal_bvmap) layers
// in EqualTiles form — a minimal
// style written for the GSI layer names, in the same shape the engine's
// own trial style uses ({ layers, schema }). The engine's trial style
// assumes OSM layer names (water / roads / buildings), so it cannot be
// reused here.
//
// Style zoom = HEALPix order + 3 (the engine's convention), so the
// bundle's orders 12 / 13 / 14 are styled at z 15 / 16 / 17. Line
// widths are interpolated over that band only.
//
// The bake kept the source attributes, so roads and railways are
// split by their classification attributes:
//   RdCL.vt_rdctg  = 国道 / 都道府県道 / 市区町村道等
//   RailCL.vt_rtcode = JR / 地下鉄 / 路面
// Buildings (BldA) carry no height attribute; the schema below mirrors
// the engine's trial schema (uniform default height) so the tile
// builder can stand them up at the finest orders.
//
// Only the principal layers are styled. Anno (labels),
// Cntr is drawn thin; PwrTrnsmL, RdCompt, SpcfArea, StrctArea,
// StrctLine, TpgphLine and WRltLine are left unstyled in this
// prototype and therefore not drawn.

const zw = (...stops) => ["interpolate", ["linear"], ["zoom"], ...stops.flat()];

export const bvmapStyle = {
	layers: [
		// Land: the AdmArea fill over the sea-coloured backdrop
		// (src/main.js), so empty (unbaked) sea cells and
		// out-of-coverage ground render as water with no seam
		// against the WA fill (2026-12-11, hokkaido bundle).
		{
			id: "bv-land",
			type: "fill",
			"source-layer": "AdmArea",
			filter: ["==", ["geometry-type"], "Polygon"],
			paint: { "fill-color": "#e9ede3" },
		},
		// Terrain areas are land too: in the Syowa bundle
		// AdmArea is only the ice/snow area and the exposed
		// rock under the station is TpgphArea (see the libre
		// style's bv-terrain note). Warm rock tint.
		{
			id: "bv-terrain",
			type: "fill",
			"source-layer": "TpgphArea",
			filter: ["==", ["geometry-type"], "Polygon"],
			paint: { "fill-color": "#e3ddcb" },
		},
		// Water areas (lakes, wide rivers, sea).
		{
			id: "bv-water",
			type: "fill",
			"source-layer": "WA",
			filter: ["==", ["geometry-type"], "Polygon"],
			paint: { "fill-color": "#86b6e6" },
		},
		// Water lines: river centre lines, water structure lines, shore lines.
		{
			id: "bv-river",
			type: "line",
			"source-layer": "RvrCL",
			paint: { "line-color": "#5f8fc4", "line-width": zw([15, 0.8], [17, 1.8]) },
		},
		{
			id: "bv-water-structure",
			type: "line",
			"source-layer": "WStrL",
			paint: { "line-color": "#5f8fc4", "line-width": zw([15, 0.6], [17, 1.2]) },
		},
		{
			id: "bv-shore",
			type: "line",
			"source-layer": "WL",
			paint: { "line-color": "#5f8fc4", "line-width": zw([15, 0.6], [17, 1.0]) },
		},
		// Contours (thin, quiet).
		{
			id: "bv-contour",
			type: "line",
			"source-layer": "Cntr",
			paint: { "line-color": "#cbb59a", "line-width": 0.6 },
		},
		// Administrative boundaries.
		{
			id: "bv-adm-boundary",
			type: "line",
			"source-layer": "AdmBdry",
			paint: {
				"line-color": "#9a9a92",
				"line-width": 1.0,
				"line-dasharray": [4, 3],
			},
		},
		// Buildings.
		{
			id: "bv-buildings",
			type: "fill",
			"source-layer": "BldA",
			paint: { "fill-color": "#c2ab90" },
		},
		// Road edges (present at order 14, from koicha z16).
		{
			id: "bv-road-edges",
			type: "line",
			"source-layer": "RdEdg",
			paint: { "line-color": "#b9b9b2", "line-width": 0.7 },
		},
		// Roads, minor first so the classified roads draw over them.
		{
			id: "bv-roads-minor",
			type: "line",
			"source-layer": "RdCL",
			filter: ["==", ["get", "vt_rdctg"], "市区町村道等"],
			paint: { "line-color": "#ffffff", "line-width": zw([15, 0.8], [16, 1.4], [17, 2.4]) },
		},
		{
			id: "bv-roads-prefectural",
			type: "line",
			"source-layer": "RdCL",
			filter: ["==", ["get", "vt_rdctg"], "都道府県道"],
			paint: { "line-color": "#ffd24d", "line-width": zw([15, 1.2], [16, 2.0], [17, 3.2]) },
		},
		{
			id: "bv-roads-national",
			type: "line",
			"source-layer": "RdCL",
			filter: ["==", ["get", "vt_rdctg"], "国道"],
			paint: { "line-color": "#e8743b", "line-width": zw([15, 1.6], [16, 2.6], [17, 4.0]) },
		},
		// Railways: track centre lines under the line centre lines.
		{
			id: "bv-rail-tracks",
			type: "line",
			"source-layer": "RailTrCL",
			paint: { "line-color": "#8a8a8a", "line-width": zw([15, 0.6], [17, 1.0]) },
		},
		{
			id: "bv-rail",
			type: "line",
			"source-layer": "RailCL",
			paint: { "line-color": "#4a4a4a", "line-width": zw([15, 0.9], [16, 1.3], [17, 1.8]) },
		},
	],
	schema: { buildings: { layer: "BldA", defaultHeight: 10 } },
};

export default bvmapStyle;
