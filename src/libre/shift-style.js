// shiftStyle — evaluate a MapLibre style's zoom dependence at
// Z + s instead of the display zoom Z, where s is the
// concentration （濃度） shift (see ../../concentration.md).
//
// The adapter serves data whose content level is koicha
// z = Z + s (order = round(Z - 2 + s), baked at Order = Z - 2).
// If the style is shifted by the same s, what the style asks
// for at display zoom Z is exactly what it would ask for at
// zoom Z + s unshifted — which is the content level the data
// actually carries. The layer-availability gap (style minzoom
// below the data's minzoom, e.g. 道路縁 RdEdg at standard
// concentration) therefore cannot open: the shift is not
// absorbed by the style's headroom, it is applied to the style
// together with the data.
//
// Mechanically, "evaluate at Z + s" is: every layer minzoom /
// maxzoom moves by -s, and every zoom stop in a zoom-dependent
// value moves by -s. Supported zoom-dependent forms, walked
// recursively through nested expressions:
//
//   - ["interpolate", interp, ["zoom"], z, v, z, v, ...]
//   - ["step", ["zoom"], v, z, v, z, v, ...]
//   - legacy function objects { stops: [[z, v], ...], ... }
//     (also nested inside expressions, e.g. as an interpolate
//     output)
//
// A ["zoom"] appearing anywhere else (arithmetic such as
// ["+", ["zoom"], 1], comparisons, ...) is not rewritten; it
// is counted in the report so the caller can see the coverage.
// The styles this page serves (hand-written bvmapet style and
// bvmap-koicha-nightsky, checked 2026-12-10: 179 ["zoom"] uses,
// all interpolate/step inputs) have no such use.
//
// Size properties are the one exception the caller can make:
// shiftStyle(style, s, { sizeShift }) evaluates display-size
// properties (line widths, text/icon sizes, circle radii —
// SIZE_PROPERTIES below) at Z + sizeShift instead of Z + s.
// The libre edition passes s_eff as s and the reader's s as
// sizeShift, so the latitude correction Δ = s_eff − s
// re-anchors content density (which layers and features
// appear) without inflating how wide a road is drawn: at
// Syowa Station Δ ≈ +1.03 otherwise doubled every
// ground-encoded line width on top of Mercator's own sec φ
// magnification (measured 2026-12-12). Availability — layer
// minzoom/maxzoom and zoom steps inside filters — always
// takes s, so the lockstep above is untouched. At the
// reference latitude Δ = 0 and the two shifts coincide.
//
// Sources are not touched: source minzoom/maxzoom bound tile
// requests, not style evaluation, and keeping the source
// definition byte-identical is what lets map.setStyle(...,
// { diff: true }) update layers without reloading tiles.

function isZoomExpr(x) {
	return Array.isArray(x) && x.length === 1 && x[0] === "zoom";
}

// Walk a value, shifting zoom stops by d (= -s). Returns the
// (possibly new) value; the input is not mutated — callers pass
// a deep clone, but this walk rebuilds arrays/objects it
// changes anyway.
function shiftValue(x, d, report) {
	if (Array.isArray(x)) {
		if (isZoomExpr(x)) {
			// A bare ["zoom"] that is not the input of an
			// interpolate/step handled below.
			report.unsupportedZoom++;
			return x;
		}
		const op = x[0];
		if (
			(op === "interpolate" || op === "interpolate-hcl" || op === "interpolate-lab") &&
			isZoomExpr(x[2])
		) {
			report.interpolate++;
			const out = x.slice();
			for (let i = 3; i + 1 < out.length; i += 2) {
				if (typeof out[i] === "number") out[i] = out[i] + d;
				out[i + 1] = shiftValue(out[i + 1], d, report);
			}
			return out;
		}
		if (op === "step" && isZoomExpr(x[1])) {
			report.step++;
			const out = x.slice();
			out[2] = shiftValue(out[2], d, report);
			for (let i = 3; i + 1 < out.length; i += 2) {
				if (typeof out[i] === "number") out[i] = out[i] + d;
				out[i + 1] = shiftValue(out[i + 1], d, report);
			}
			return out;
		}
		// Any other expression: recurse into arguments. A nested
		// interpolate/step on ["zoom"] is handled when reached;
		// a nested bare ["zoom"] is counted as unsupported.
		// "literal" payloads are data, not expressions — but a
		// literal could in principle hold a stops-like object;
		// it is not zoom-dependent, so do not descend.
		if (op === "literal") return x;
		return x.map((v) => shiftValue(v, d, report));
	}
	if (x !== null && typeof x === "object") {
		if (Array.isArray(x.stops) && x.property === undefined) {
			// Legacy zoom function: { stops: [[z, v], ...] }.
			// (A `property` key makes it a property function,
			// whose stops are property values, not zooms; a
			// zoom-and-property function's stops have object
			// keys and are left alone below.)
			report.legacyStops++;
			const out = { ...x };
			out.stops = x.stops.map((stop) =>
				Array.isArray(stop) && typeof stop[0] === "number"
					? [stop[0] + d, shiftValue(stop[1], d, report)]
					: stop,
			);
			return out;
		}
		const out = {};
		for (const [k, v] of Object.entries(x)) out[k] = shiftValue(v, d, report);
		return out;
	}
	return x;
}

// Display-size properties: zoom dependence here sets how big
// things are drawn, not what content appears.
const SIZE_PROPERTIES = new Set([
	"line-width",
	"line-gap-width",
	"line-offset",
	"circle-radius",
	"circle-stroke-width",
	"text-size",
	"icon-size",
	"text-max-width",
	"symbol-spacing",
]);

// Shift a style's zoom dependence by s (evaluate at Z + s),
// with size properties optionally shifted by sizeShift
// instead (see header). Returns { style, report } where
// report counts what was rewritten: { layers, layerMinzoom,
// layerMaxzoom, interpolate, step, legacyStops,
// unsupportedZoom }. The input style is not mutated.
export function shiftStyle(style, s, { sizeShift = s } = {}) {
	const report = {
		layers: 0,
		layerMinzoom: 0,
		layerMaxzoom: 0,
		interpolate: 0,
		step: 0,
		legacyStops: 0,
		unsupportedZoom: 0,
	};
	const clone = structuredClone(style);
	if (s === 0 && sizeShift === 0) {
		report.layers = clone.layers?.length ?? 0;
		return { style: clone, report };
	}
	const d = -s;
	const dSize = -sizeShift;
	for (const layer of clone.layers ?? []) {
		report.layers++;
		if (typeof layer.minzoom === "number") {
			layer.minzoom += d;
			report.layerMinzoom++;
		}
		if (typeof layer.maxzoom === "number") {
			layer.maxzoom += d;
			report.layerMaxzoom++;
		}
		if (layer.filter !== undefined)
			layer.filter = shiftValue(layer.filter, d, report);
		for (const key of ["layout", "paint"]) {
			if (layer[key] === undefined) continue;
			for (const [prop, value] of Object.entries(layer[key]))
				layer[key][prop] = shiftValue(
					value,
					SIZE_PROPERTIES.has(prop) ? dSize : d,
					report,
				);
		}
	}
	// Top-level transition/sky/light etc. carry no zoom
	// dependence in the style spec; sources are deliberately
	// untouched (see header).
	return { style: clone, report };
}

export default shiftStyle;
