// bvmap-nightsky — dwg7's dark style for GSI's bvmap, published at
// stars.optgeo.org — as a selectable style for the libre edition.
//
// The style JSON is fetched as published and its single vector
// source ("bvmap", a TileJSON url at stars) is repointed at the
// hpx-source adapter, so the nightsky layer stack draws the
// EqualTiles bundle instead of the stars tile service. Nothing
// else in the style is touched: the layers keep their source-layer
// names, filters and paint, and glyphs/sprite stay at
// stars.optgeo.org.
//
// Fit against the bundle (20 layers, properties passed through
// unchanged by the adapter): every source-layer the style names
// exists in the bundle except TpgphArea, Cstline, WStrA and Isbt;
// layers on those four simply draw nothing here. The properties
// the filters read (vt_code, vt_lvorder, vt_flag17, vt_rdctg,
// vt_alti, vt_text, ...) are bvmap's own and pass through as-is.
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
	"https://stars.optgeo.org/style/bvmap-nightsky";

export async function buildNightskyStyle(tilesUrl, attribution) {
	const res = await fetch(NIGHTSKY_STYLE_URL);
	if (!res.ok)
		throw new Error(`nightsky style fetch failed: HTTP ${res.status}`);
	const style = await res.json();
	const original = style.sources?.bvmap ?? {};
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
