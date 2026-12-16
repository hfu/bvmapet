// bvmapet libre uses maplibre-gl-equaltiles for reprojection. Region
// selection, the continuous concentration shift and style evaluation
// belong to this app. See concentration.md for the order correspondence.
import * as maplibregl from "maplibre-gl";
import { attachScaleHash } from "maplibre-gl-scale-hash";
import "maplibre-gl/dist/maplibre-gl.css";
import { concentrationShift, latitudeCorrection, DEFAULT_SHIFT } from "../concentration.js";
import { createEqualTilesReader } from "./equaltiles.js";
import { buildLibreStyle } from "./style.js";
import { buildNightskyStyle } from "./nightsky.js";
import { shiftStyle } from "./shift-style.js";
import { initCard } from "../card.js";
import {
	resolveRegion,
	DEFAULT_REGION_ID,
	REGIONS,
	buildRegionSwitcher,
} from "../regions.js";

const initialSearch = new URLSearchParams(location.search);

function cameraHash(hash) {
	if (!hash.startsWith("#map=")) return hash;
	const view = new URLSearchParams(hash.slice(1)).get("map");
	return view ? `#${view}` : hash;
}

function initialRegion() {
	if (initialSearch.has("region") || initialSearch.has("area"))
		return resolveRegion(initialSearch);
	const [, lat, lng] = cameraHash(location.hash).slice(1).split("/");
	if (!lat || !lng || !Number.isFinite(+lat) || !Number.isFinite(+lng) ||
		Math.abs(+lat) > 90 || Math.abs(+lng) > 180)
		return resolveRegion(initialSearch);

	// Old shared links can carry only a camera hash. Start with the
	// region whose catalog view is closest to that camera center.
	const center = new maplibregl.LngLat(+lng, +lat);
	let closest = { ...resolveRegion(initialSearch), distance: Infinity };
	for (const region of REGIONS) {
		for (const area of region.areas) {
			const distance = center.distanceTo(maplibregl.LngLat.convert(area.center));
			if (distance < closest.distance) closest = { region, area, distance };
		}
	}
	return closest;
}

let { region, area } = initialRegion();
initCard();

function syncRegionUrl() {
	const url = new URL(location.href);
	url.searchParams.delete("area");
	if (region.id === DEFAULT_REGION_ID) url.searchParams.delete("region");
	else url.searchParams.set("region", region.id);
	if (url.href !== location.href) history.replaceState(history.state, "", url);
}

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

const reader = createEqualTilesReader(maplibregl);
reader.setOrder(region, effectiveShift(), centreLatitude);
const minimumZoom = () => region.libreMinZoom ?? 12;

// Base (unshifted, s_eff = 0) styles. What the map shows is
// always shiftStyle(base, effectiveShift()); the base is kept
// so each slider move transforms from the original, never
// cumulatively.
const baseStyles = {
	bvmapet: buildLibreStyle(reader.sourceUrl(region), regionAttribution(), minimumZoom()),
	nightsky: null, // fetched on first use, then cached
};
// The nightsky style's own published attribution, kept so a
// region whose catalog entry does not override it
// (nightskyAttribution: null) gets it back after a switch.
let nightskyOwnAttribution = null;

function refreshStyleAttributions() {
	baseStyles.bvmapet = buildLibreStyle(reader.sourceUrl(region), regionAttribution(), minimumZoom());
	if (baseStyles.nightsky) {
		const source = baseStyles.nightsky.sources.bvmap;
		source.url = reader.sourceUrl(region);
		source.minzoom = minimumZoom();
		source.attribution = region.nightskyAttribution ?? nightskyOwnAttribution;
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

// A new order needs new requests even when the source URL is unchanged.
function applyShiftedStyle(reloadSource = false) {
	const style = shiftedActiveStyle();
	if (style) map.setStyle(style, { diff: !reloadSource });
}

const map = new maplibregl.Map({
	container: "map",
	style: shiftedActiveStyle(),
	center: area.center,
	zoom: area.libreZoom,
	minZoom: minimumZoom(),
	maxZoom: 18,
	hash: false,
	attributionControl: { compact: true },
});
// Accept bvmapet's named MapLibre hash as well as ordinary zoom hashes.
// ScaleHash first applies the incoming camera, then writes the scale URL.
function normalizeLegacyHash() {
	const hash = cameraHash(location.hash);
	if (hash !== location.hash) history.replaceState(history.state, "", hash);
}
normalizeLegacyHash();
window.addEventListener("hashchange", normalizeLegacyHash);
if (!location.hash) {
	const { lat, lng } = map.getCenter();
	history.replaceState(history.state, "", `#${map.getZoom()}/${lat}/${lng}`);
}
attachScaleHash(map);
map.once("remove", () => window.removeEventListener("hashchange", normalizeLegacyHash));

centreLatitude = map.getCenter().lat;
reader.setOrder(region, effectiveShift(), centreLatitude);
applyShiftedStyle(true);
syncRegionUrl();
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
				reader.sourceUrl(region),
				regionAttribution(),
				minimumZoom(),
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

if (initialSearch.get("style") === "nightsky")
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

let reloadQueued = false;
function queueStyleApply(reloadSource) {
	reloadQueued ||= reloadSource;
	if (styleApplyQueued) return;
	styleApplyQueued = true;
	requestAnimationFrame(() => {
		styleApplyQueued = false;
		const rebuild = reloadQueued;
		reloadQueued = false;
		applyShiftedStyle(rebuild);
	});
}

function applyEffectiveShift() {
	const eff = effectiveShift();
	const nextRoundedShift = Math.round(eff);
	const orderChanged = nextRoundedShift !== lastRoundedShift;
	if (orderChanged) {
		reader.setOrder(region, eff, centreLatitude);
		lastRoundedShift = nextRoundedShift;
	}
	appliedEffectiveShift = eff;
	queueStyleApply(orderChanged);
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
// Keep the selected style and concentration when switching areas.
// The new view may select another order even within the same bundle.

const regionSwitcher = buildRegionSwitcher(
	document.getElementById("region-switcher"),
	{
		onPick(nextRegion, nextArea) {
			const sameRegion = nextRegion.id === region.id;
			region = nextRegion;
			area = nextArea;
			const view = { center: area.center, zoom: area.libreZoom };
			if (!sameRegion) {
				refreshStyleAttributions();
				map.setMinZoom(minimumZoom());
			}
			map.jumpTo(view);
			centreLatitude = map.getCenter().lat;
			const eff = effectiveShift();
			reader.setOrder(region, eff, centreLatitude);
			lastRoundedShift = Math.round(eff);
			appliedEffectiveShift = eff;
			markConcentration();
			applyShiftedStyle(true);
			regionSwitcher.update(region, area);
			syncRegionUrl();
		},
	},
);
regionSwitcher.update(region, area);

export default map;
