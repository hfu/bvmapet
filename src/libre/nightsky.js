// bvmap-koicha-nightsky — dwg7's dark style for bvmap-koicha (the
// bundle's source), published at stars.optgeo.org — as a
// selectable style for both editions. It is bvmap-nightsky
// with zoom values shifted by -1, matching koicha's denser
// per-zoom content; paired with the concentration control, the
// reader chooses how much of that density to pour.
//
// Both editions use the published layers with matching sea and
// background colors. Libre repoints the vector source to EqualTiles
// and loads the original glyphs and sprite. Ortho hands the same
// layers to its native EqualTiles tile builder.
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

export async function fetchNightskyStyle() {
	const res = await fetch(NIGHTSKY_STYLE_URL);
	if (!res.ok)
		throw new Error(`nightsky style fetch failed: HTTP ${res.status}`);
	const style = await res.json();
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
		if (layer.id === "bvmap-水域") {
			layer.paint["fill-opacity"] = 1;
			delete layer.maxzoom;
		}
	}
	// Road widths without width attributes: the style's
	// line-width expressions fall back to 3000 (the widest
	// class, 19.5 m and up) when a road carries neither
	// vt_width nor vt_rnkwidth. Koicha roads always carry
	// them (measured 2026-12-12: 0 of 96/170/24 RdCL in
	// Sapporo/Wakkanai/Shana centre tiles lack both), but
	// the Syowa bundle's roads carry neither (5 of 5), so
	// station tracks drew at motorway width. Rewrite that
	// fallback to the expression's own 3–5.5 m class value:
	// a road of unknown width is a narrow local road until
	// proven otherwise. (The proper fix is vt_rnkwidth in
	// the Syowa bake mapping; this keeps the published
	// bundle readable meanwhile.)
	for (const layer of style.layers ?? []) {
		if (layer["source-layer"] !== "RdCL" || !layer.paint) continue;
		for (const prop of ["line-width", "line-gap-width"])
			if (layer.paint[prop] !== undefined)
				layer.paint[prop] = narrowUnknownRoadWidth(layer.paint[prop]);
	}
	return style;
}

export function orthoNightskyLayers(style) {
	const hasWidth = ["any", ["has", "vt_width"], ["has", "vt_rnkwidth"]];
	return style.layers.filter((layer) => layer.source === "bvmap" && layer["source-layer"])
		.map((layer) => {
			if (layer.type !== "line" || layer["source-layer"] !== "RdCL" || !layer.paint)
				return layer;
			// Ortho evaluates paint at the source order + 3. Keep roads
			// without a recorded width legible as thin lines at every order.
			const paint = { ...layer.paint };
			if (paint["line-width"] !== undefined)
				paint["line-width"] = ["case", hasWidth, paint["line-width"], ["min", paint["line-width"], 2.5]];
			if (paint["line-gap-width"] !== undefined)
				paint["line-gap-width"] = ["case", hasWidth, paint["line-gap-width"], 0];
			return { ...layer, paint };
		});
}

export async function buildNightskyStyle(url, attribution, minzoom) {
	const style = await fetchNightskyStyle();
	const original = style.sources?.bvmap ?? {};
	style.sources = {
		bvmap: {
			type: "vector",
			url,
			minzoom,
			maxzoom: 18,
			// Keep the style's own attribution (it also covers the
			// sprite icons, which still come from stars).
			attribution: original.attribution ?? attribution,
		},
	};
	return style;
}

export default buildNightskyStyle;

// Rewrite ["case", ["has", "vt_rnkwidth"],
//   ["match", ["get", "vt_rnkwidth"], ..., "3m-5.5m未満", X, ...],
//   3000] to fall back to X instead of 3000, wherever it
// appears inside a width expression. Anything else is
// returned structurally unchanged.
function narrowUnknownRoadWidth(x) {
	if (!Array.isArray(x)) return x;
	if (
		x[0] === "case" &&
		Array.isArray(x[1]) &&
		x[1][0] === "has" &&
		x[1][1] === "vt_rnkwidth" &&
		Array.isArray(x[2]) &&
		x[2][0] === "match" &&
		x[3] === 3000
	) {
		const match = x[2];
		for (let i = 2; i + 1 < match.length; i += 2)
			if (match[i] === "3m-5.5m未満")
				return ["case", x[1], match, match[i + 1]];
	}
	return x.map(narrowUnknownRoadWidth);
}
