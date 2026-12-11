// bvmapet — bvmap in EqualTiles, libre edition (docs/libre/).
//
// The same bundles the ortho edition reads, served to MapLibre
// GL JS through the hpx-source protocol adapter
// (src/hpx-source/): the adapter reprojects HEALPix cells into
// Web-Mercator z/x/y vector tiles on the fly. The bundle stays
// the canonical product; this page is a second reader of it.
//
// Regions (src/regions.js, the catalog): Hokkaido (face 1;
// Sapporo, Soya and Etorofu areas) and Syowa Station (face 8),
// switchable in the card; ?region= / ?area= are shortcuts
// that only choose the initial view and are then removed
// from the URL (the #map= hash carries the view). Switching swaps
// the adapter's archives (handler.setArchives), rebuilds the
// styles with the region's attribution, and jumps instantly to the area's
// initial view. The concentration slider and style switch work
// in every region; all regions share the bvmap schema, so the
// same styles draw them.
//
// Delivery: the archive is hosted on stars (the owner's
// Raspberry Pi) at depot.optgeo.org since 2026-12-11, and this
// edition reads that URL directly (Range + CORS). No service
// worker is involved here; the worker at the site root exists
// only to proxy the ortho edition's archive requests to depot,
// because that engine's catalog contract cannot name an
// absolute URL (see public/sw.js).
//
// Two styles, switchable in the card and by ?style=:
//   - "bvmapet" (default): the hand-written style in ./style.js.
//   - "nightsky": dwg7's bvmap-koicha-nightsky, fetched from
//     stars.optgeo.org with its source repointed at the adapter
//     (./nightsky.js). Its glyphs endpoint serves the CJK ranges,
//     so the Anno place-name labels render under this style.
//
// The concentration （濃度） — how many EqualTiles cells are
// loaded for a screenful, i.e. how strong the map is brewed —
// is a real-valued shift s in [-2, 0], adjustable by the card's
// slider and by ?concentration=; see ../../concentration.md.
// The adapter serves order = round(Z - 2 + s_eff), so the data
// content level is koicha z = Z + s_eff (rounded). The style is
// shifted by the same s_eff (./shift-style.js: zoom dependence
// evaluated at Z + s_eff), so what the style asks for always
// matches the content level the data carries — the shift is
// applied to both together, not absorbed by headroom in the
// style. Default s = -1, the house strength （標準）.
//
// s is tuned at Sapporo's latitude. s_eff adds a latitude
// correction, Δ(φ) = log2(cos φ0 / cos φ) for map-centre
// latitude φ, so the felt concentration stays constant when
// the map moves to Syowa Station (Δ ≈ +1.03) or the equator
// (Δ ≈ -0.45): Mercator magnifies the ground by sec φ, HEALPix
// cells do not grow. Data and style both take s_eff, never s
// alone, so the lockstep above is preserved.

import * as maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import {
	registerHpxProtocol,
	concentrationShift,
	latitudeCorrection,
	DEFAULT_SHIFT,
} from "../hpx-source/index.js";
import { buildLibreStyle } from "./style.js";
import { buildNightskyStyle } from "./nightsky.js";
import { shiftStyle } from "./shift-style.js";
import { initCard } from "../card.js";
import {
	resolveRegion,
	clearRegionFromUrl,
	buildRegionSwitcher,
} from "../regions.js";

let { region, area } = resolveRegion(location.search);
initCard();

// The attribution the styles carry: the region's data
// attribution from the catalog, plus this reader's name.
function regionAttribution() {
	return `${region.attribution} · EqualTiles / MapLibre`;
}

// Concentration shift s: real, [-2, 0], default -1 （標準）.
// ?concentration= accepts a real s in that range, the preset
// names weak/thin (-2), standard (-1), strong (0), and — for
// compatibility with the earlier ratio form — a positive
// number, read as a target cell-count ratio and converted to
// a whole shift.
const SHIFT_MIN = -2;
const SHIFT_MAX = 0;
const SHIFT_PRESETS = { weak: -2, thin: -2, standard: -1, strong: 0 };
function clampShift(s) {
	return Math.min(SHIFT_MAX, Math.max(SHIFT_MIN, s));
}
function initialShift() {
	const q = new URLSearchParams(location.search).get("concentration");
	if (q == null) return DEFAULT_SHIFT;
	if (q in SHIFT_PRESETS) return SHIFT_PRESETS[q];
	const n = Number(q);
	if (Number.isFinite(n)) {
		if (n <= 0) return clampShift(n);
		return clampShift(concentrationShift(n)); // legacy ratio
	}
	return DEFAULT_SHIFT;
}

let shift = initialShift();

// Latitude correction: the effective shift actually applied
// to data and style is s_eff = s + Δ(φ), φ the map-centre
// latitude (see the header comment). φ starts at the initial
// area's centre and follows the map as it moves; the slider
// and ?concentration= keep speaking in the reader's s.
let centreLatitude = area.center[1];
function effectiveShift() {
	return shift + latitudeCorrection(centreLatitude);
}

// The adapter: order = round(Z - 2 + s_eff), clamped to the
// region's order range, converted cells cached per cell
// (see src/hpx-source/). The archives come from the catalog;
// a region switch replaces them through setArchives().
const { url: tilesUrl, handler: hpxHandler } = registerHpxProtocol(maplibregl, {
	archives: region.bundles.map((b) => ({ face: b.face, archive: b.url })),
	minOrder: region.minOrder,
	maxOrder: region.maxOrder,
	shift: effectiveShift(),
});

// Base (unshifted, s_eff = 0) styles. What the map shows is
// always shiftStyle(base, effectiveShift()); the base is kept
// so each slider move transforms from the original, never
// cumulatively.
const baseStyles = {
	bvmapet: buildLibreStyle(tilesUrl, regionAttribution()),
	nightsky: null, // fetched on first use, then cached
};
// The nightsky style's own published attribution, kept so a
// region whose catalog entry does not override it
// (nightskyAttribution: null) gets it back after a switch.
let nightskyOwnAttribution = null;

function refreshStyleAttributions() {
	baseStyles.bvmapet = buildLibreStyle(tilesUrl, regionAttribution());
	if (baseStyles.nightsky) {
		baseStyles.nightsky.sources.bvmap.attribution =
			region.nightskyAttribution ?? nightskyOwnAttribution;
	}
}
let activeStyle = "bvmapet";
let warnedUnsupportedZoom = false;

function shiftedActiveStyle() {
	const base = baseStyles[activeStyle];
	if (!base) return null;
	// Size properties (line widths, text/icon sizes) take the
	// reader's s only, without the latitude correction: Δ
	// re-anchors content density, it must not inflate how
	// wide a road is drawn (see shift-style.js).
	const { style, report } = shiftStyle(base, effectiveShift(), {
		sizeShift: shift,
	});
	if (report.unsupportedZoom > 0 && !warnedUnsupportedZoom) {
		warnedUnsupportedZoom = true;
		console.warn(
			`[bvmapet libre] ${report.unsupportedZoom} ["zoom"] uses in the ${activeStyle} style are not interpolate/step inputs and were not shifted`,
		);
	}
	return style;
}

// Apply the current shift to the active style. The source
// definition is untouched by shiftStyle, so the style diff
// updates layers (paint/layout/filter/minzoom/maxzoom) without
// removing or re-adding the source: loaded tiles are kept.
function applyShiftedStyle() {
	const style = shiftedActiveStyle();
	if (style) map.setStyle(style, { diff: true });
}

const map = new maplibregl.Map({
	container: "map",
	style: shiftedActiveStyle(),
	center: area.center,
	zoom: area.libreZoom,
	minZoom: 12,
	maxZoom: 18,
	hash: "map", // #map=zoom/lat/lng; a hash in the URL wins over ?area=
	attributionControl: { compact: true },
});
// A #map= hash in the URL overrides the area's initial view
// (MapLibre applies it in the constructor), so take the
// latitude correction's starting point from where the map
// actually opened, not from the area.
centreLatitude = map.getCenter().lat;
// The ?region= / ?area= shortcut has done its work; the hash
// carries the view from here.
clearRegionFromUrl();
map.addControl(new maplibregl.NavigationControl(), "top-right");
map.addControl(new maplibregl.ScaleControl({ unit: "metric" }), "bottom-right");

// --- Style switching (card buttons + ?style=) ---

const styleNote = document.getElementById("stylenote");
const styleButtons = {
	bvmapet: document.getElementById("style-bvmapet"),
	nightsky: document.getElementById("style-nightsky"),
};

function markActiveStyle() {
	for (const [name, btn] of Object.entries(styleButtons)) {
		btn?.classList.toggle("on", name === activeStyle);
		btn?.setAttribute("aria-pressed", String(name === activeStyle));
	}
	// The card follows the map style, not the OS: dark glass
	// over nightsky, light glass over the light style.
	document
		.getElementById("card")
		?.setAttribute("data-theme", activeStyle === "nightsky" ? "dark" : "light");
	const url = new URL(location.href);
	if (activeStyle === "bvmapet") url.searchParams.delete("style");
	else url.searchParams.set("style", activeStyle);
	history.replaceState(null, "", url);
}

async function switchStyle(name) {
	if (name === activeStyle) return;
	if (name === "nightsky" && !baseStyles.nightsky) {
		if (styleNote) styleNote.textContent = "loading nightsky style…";
		try {
			baseStyles.nightsky = await buildNightskyStyle(
				tilesUrl,
				regionAttribution(),
			);
			nightskyOwnAttribution =
				baseStyles.nightsky.sources.bvmap.attribution;
			refreshStyleAttributions();
		} catch (err) {
			console.warn("[bvmapet libre] nightsky style unavailable:", err);
			if (styleNote)
				styleNote.textContent =
					"nightsky style could not be loaded; staying on bvmapet.";
			return;
		}
	}
	activeStyle = name;
	if (styleNote) styleNote.textContent = "";
	applyShiftedStyle();
	markActiveStyle();
}

for (const [name, btn] of Object.entries(styleButtons))
	btn?.addEventListener("click", () => switchStyle(name));
markActiveStyle();

if (new URLSearchParams(location.search).get("style") === "nightsky")
	switchStyle("nightsky");

// --- Concentration （濃度） slider (card + ?concentration=) ---
//
// s is continuous. The style side follows it continuously
// (one diffed setStyle per animation frame while dragging);
// the data side is integer orders, so tiles only need
// re-requesting when round(s_eff) crosses a half-integer —
// orderFor() can see nothing else. The same restraint applies
// to latitude: panning recomputes s_eff, but tiles reload
// only on a half-integer crossing and the style is rebuilt
// only when s_eff has moved enough to see (below), so a pan
// does not churn either side.

const concSlider = document.getElementById("conc-slider");
const concNote = document.getElementById("concnote");
const concValue = document.getElementById("concvalue");
let lastRoundedShift = Math.round(effectiveShift());
let appliedEffectiveShift = effectiveShift();
let styleApplyQueued = false;

function shiftLabel(s) {
	if (s === -2) return "うすい";
	if (s === -1) return "標準";
	if (s === 0) return "濃い";
	return "";
}

function markConcentration() {
	if (concSlider) concSlider.value = `${shift}`;
	const label = shiftLabel(shift);
	if (concValue)
		concValue.textContent = `s = ${shift.toFixed(2)}${label ? `（${label}）` : ""}`;
	if (concNote) {
		const correction = latitudeCorrection(centreLatitude);
		// Show the correction only where it amounts to
		// something (at Sapporo it is 0 by construction).
		concNote.textContent =
			Math.abs(correction) >= 0.01
				? `緯度補正 ${correction >= 0 ? "+" : ""}${correction.toFixed(2)} → s_eff = ${effectiveShift().toFixed(2)}`
				: "";
	}
	const url = new URL(location.href);
	if (shift === DEFAULT_SHIFT) url.searchParams.delete("concentration");
	else url.searchParams.set("concentration", `${shift}`);
	history.replaceState(null, "", url);
}

function reloadActiveSource() {
	const sourceId = activeStyle === "nightsky" ? "bvmap" : "bvmapet";
	const src = map.getSource(sourceId);
	if (!src) return;
	if (typeof src.setTiles === "function") src.setTiles([tilesUrl]);
	else if (typeof src.setUrl === "function") src.setUrl(tilesUrl);
}

function queueStyleApply() {
	if (styleApplyQueued) return;
	styleApplyQueued = true;
	requestAnimationFrame(() => {
		styleApplyQueued = false;
		applyShiftedStyle();
	});
}

// Push the current s_eff to both sides together: the adapter
// (data order) and, through queueStyleApply, the style zoom
// evaluation. Tiles reload only when round(s_eff) crosses a
// half-integer, the only change orderFor() can see.
function applyEffectiveShift() {
	const eff = effectiveShift();
	hpxHandler.setShift(eff);
	if (Math.round(eff) !== lastRoundedShift) {
		lastRoundedShift = Math.round(eff);
		reloadActiveSource();
	}
	appliedEffectiveShift = eff;
	queueStyleApply();
	markConcentration();
}

function setShift(s) {
	s = clampShift(Math.round(s * 100) / 100);
	if (s === shift) return;
	shift = s;
	applyEffectiveShift();
}

concSlider?.addEventListener("input", () => {
	setShift(Number(concSlider.value));
});
markConcentration();

// Latitude follows the map. During a pan the correction is
// recomputed continuously but applied sparingly: immediately
// when round(s_eff) crosses a half-integer (the data side
// steps there), otherwise once s_eff has drifted 0.05 from
// what the style was built with, and finally on moveend so
// the resting state is exact. A pan across a region (Sapporo
// to Syowa is a jump) therefore reloads tiles at most a
// couple of times, not per frame.
map.on("move", () => {
	centreLatitude = map.getCenter().lat;
	const eff = effectiveShift();
	if (
		Math.round(eff) !== lastRoundedShift ||
		Math.abs(eff - appliedEffectiveShift) >= 0.05
	)
		applyEffectiveShift();
});
map.on("moveend", () => {
	centreLatitude = map.getCenter().lat;
	if (Math.abs(effectiveShift() - appliedEffectiveShift) >= 0.005)
		applyEffectiveShift();
	else markConcentration();
});

// --- Region switching (card buttons + ?region= / ?area=) ---
//
// A region switch swaps the adapter's archives and the styles'
// attribution, then jumps instantly to the area's initial view. The style
// is reset without diff so the source (and its attribution in
// the attribution control) is rebuilt and tiles are re-requested
// from the new bundle; concentration and the active style carry
// over. An area switch within a region only moves the camera.

const regionSwitcher = buildRegionSwitcher(
	document.getElementById("region-switcher"),
	{
		onPick(nextRegion, nextArea) {
			const sameRegion = nextRegion.id === region.id;
			region = nextRegion;
			area = nextArea;
			// The destination's latitude sets the correction
			// from the start (the jumpTo move events
			// then confirm it).
			centreLatitude = area.center[1];
			hpxHandler.setShift(effectiveShift());
			lastRoundedShift = Math.round(effectiveShift());
			appliedEffectiveShift = effectiveShift();
			markConcentration();
			if (!sameRegion) {
				hpxHandler.setArchives(
					region.bundles.map((b) => ({ face: b.face, archive: b.url })),
					{ minOrder: region.minOrder, maxOrder: region.maxOrder },
				);
				refreshStyleAttributions();
				const style = shiftedActiveStyle();
				if (style) map.setStyle(style, { diff: false });
			}
			map.jumpTo({ center: area.center, zoom: area.libreZoom });
			regionSwitcher.update(region, area);
		},
	},
);
regionSwitcher.update(region, area);

export default map;
