// bvmap-koicha-nightsky — dwg7's dark style for bvmap-koicha (the
// bundle's source), published at stars.optgeo.org — as a
// selectable style for the libre edition. It is bvmap-nightsky
// with zoom values shifted by -1, matching koicha's denser
// per-zoom content; paired with the concentration control, the
// reader chooses how much of that density to pour.
//
// The style JSON is fetched as published and its single vector
// source ("bvmap", a TileJSON url at stars) is repointed at the
// hpx-source adapter, so the nightsky layer stack draws the
// EqualTiles bundle instead of the stars tile service. Nothing
// else in the style is touched: the layers keep their source-layer
// names, filters and paint, and glyphs/sprite stay at
// stars.optgeo.org.
//
// Fit against the bundle (properties pass through unchanged):
// every source-layer the style names exists in the hokkaido
// bundle except Isbt; layers on it simply draw nothing. The
// properties the filters read (vt_code, vt_lvorder, vt_flag17,
// vt_rdctg, vt_alti, vt_text, ...) are koicha's own and pass
// through as-is.
//
// Labels: the style's symbol layers read Anno (vt_text) with the
// font stacks "Noto Sans JP Regular" / "Noto Serif JP SemiBold"
// from the stars font endpoint. That endpoint serves the CJK
// ranges (checked 2026-12-10: the glyph block containing U+672D
// returns HTTP 200 with a binary PBF, unlike the public MapLibre
// demo font server whose CJK ranges are empty), so the Japanese
// place-name labels the hand-written style cannot draw do render
// under nightsky.

export const NIGHTSKY_STYLE_URL =
	"https://stars.optgeo.org/style/bvmap-koicha-nightsky";

export async function buildNightskyStyle(tilesUrl, attribution) {
	const res = await fetch(NIGHTSKY_STYLE_URL);
	if (!res.ok)
		throw new Error(`nightsky style fetch failed: HTTP ${res.status}`);
	const style = await res.json();
	const original = style.sources?.bvmap ?? {};
	// Sea background: as published, the background is the land
	// colour at map zooms, so empty (unbaked) sea cells and
	// out-of-coverage ground would render as land against the
	// WA sea polygons. Set it to the style's own WA colour;
	// its AdmArea fill already paints the land on top
	// (2026-12-11, hokkaido bundle).
	for (const layer of style.layers ?? []) {
		if (layer.type === "background") {
			layer.paint = {
				...layer.paint,
				"background-color": "rgba(30,40,43,1)",
			};
		}
	}
	style.sources = {
		bvmap: {
			type: "vector",
			tiles: [tilesUrl],
			minzoom: 12,
			maxzoom: 18,
			// Keep the style's own attribution (it also covers the
			// sprite icons, which still come from stars).
			attribution: original.attribution ?? attribution,
		},
	};
	return style;
}

export default buildNightskyStyle;
