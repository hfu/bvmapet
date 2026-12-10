// bvmapet — bvmap in EqualTiles, libre edition (docs/libre/).
//
// The same bundle the ortho edition reads (bvmap-koicha baked
// into face 1, orders 12-14, at the site root under ../bundle/;
// features split at source tile boundaries were stitched before
// cell assignment), served to MapLibre
// GL JS through the hpx-source protocol adapter (src/hpx-source/):
// the adapter reprojects HEALPix cells into Web-Mercator z/x/y
// vector tiles on the fly. The bundle stays the canonical product;
// this page is a second reader of it.
//
// Delivery is the same arrangement as the ortho edition: the
// archive travels as base64 text parts and the service worker at
// the site root (../sw.js, scope = the site root) reassembles it
// and answers Range requests. The worker must control this page
// before the adapter's PMTiles reads start, so registration is
// awaited first (on a first visit the worker's clients.claim()
// makes it take control without a reload).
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
// The adapter serves order = round(Z - 2 + s), so the data
// content level is koicha z = Z + s (rounded). The style is
// shifted by the same s (./shift-style.js: zoom dependence
// evaluated at Z + s), so what the style asks for always
// matches the content level the data carries — the shift is
// applied to both together, not absorbed by headroom in the
// style. Default s = -1, the house strength （標準）.

import * as maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import {
	registerHpxProtocol,
	concentrationShift,
	DEFAULT_SHIFT,
} from "../hpx-source/index.js";
import { buildLibreStyle } from "./style.js";
import { buildNightskyStyle } from "./nightsky.js";
import { shiftStyle } from "./shift-style.js";

const ARCHIVE_URL = new URL("../bundle/face1.pmtiles", document.baseURI).href;

const BUNDLE_ATTRIBUTION =
	'出典：<a href="https://maps.gsi.go.jp/vector/" target="_blank">国土地理院最適化ベクトルタイル</a>を加工した bvmap-koicha（dwg7）を HEALPix セルに再配分 · EqualTiles / MapLibre';

async function prepareDelivery() {
	if (!("serviceWorker" in navigator)) return false;
	try {
		await navigator.serviceWorker.register("../sw.js");
		await navigator.serviceWorker.ready;
		if (navigator.serviceWorker.controller) return true;
		await new Promise((resolve) => {
			const timer = setTimeout(resolve, 3000);
			navigator.serviceWorker.addEventListener(
				"controllerchange",
				() => {
					clearTimeout(timer);
					resolve();
				},
				{ once: true },
			);
		});
		return !!navigator.serviceWorker.controller;
	} catch {
		return false;
	}
}

const delivered = await prepareDelivery();
if (!delivered)
	console.warn("[bvmapet libre] service worker not controlling; bundle/face1.pmtiles will not be served from parts");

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

// The adapter: order = round(Z - 2 + s), clamped to the
// bundle's orders 12-14, converted cells cached per cell
// (see src/hpx-source/).
const { url: tilesUrl, handler: hpxHandler } = registerHpxProtocol(maplibregl, {
	archive: ARCHIVE_URL,
	face: 1,
	minOrder: 12,
	maxOrder: 14,
	shift,
});

// Base (unshifted, s = 0) styles. What the map shows is always
// shiftStyle(base, shift); the base is kept so each slider move
// transforms from the original, never cumulatively.
const baseStyles = {
	bvmapet: buildLibreStyle(tilesUrl, BUNDLE_ATTRIBUTION),
	nightsky: null, // fetched on first use, then cached
};
let activeStyle = "bvmapet";
let warnedUnsupportedZoom = false;

function shiftedActiveStyle() {
	const base = baseStyles[activeStyle];
	if (!base) return null;
	const { style, report } = shiftStyle(base, shift);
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
	center: [141.3508, 43.0686], // Sapporo station
	zoom: 14,
	minZoom: 12,
	maxZoom: 18,
	hash: true,
	attributionControl: { compact: true },
});
map.addControl(new maplibregl.NavigationControl(), "top-right");
map.addControl(new maplibregl.ScaleControl({ unit: "metric" }), "bottom-right");

// --- Style switching (card buttons + ?style=) ---

const styleNote = document.getElementById("stylenote");
const styleButtons = {
	bvmapet: document.getElementById("style-bvmapet"),
	nightsky: document.getElementById("style-nightsky"),
};

function markActiveStyle() {
	for (const [name, btn] of Object.entries(styleButtons))
		btn?.classList.toggle("on", name === activeStyle);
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
				BUNDLE_ATTRIBUTION,
			);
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
// re-requesting when round(s) crosses a half-integer —
// orderFor() can see nothing else.

const concSlider = document.getElementById("conc-slider");
const concNote = document.getElementById("concnote");
let lastRoundedShift = Math.round(shift);
let styleApplyQueued = false;

function shiftLabel(s) {
	if (s === -2) return "うすい";
	if (s === -1) return "標準";
	if (s === 0) return "濃い";
	return "";
}

function markConcentration() {
	if (concSlider) concSlider.value = `${shift}`;
	if (concNote) {
		const label = shiftLabel(shift);
		concNote.textContent = `濃度 s = ${shift.toFixed(2)}${label ? `（${label}）` : ""}`;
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

function setShift(s) {
	s = clampShift(Math.round(s * 100) / 100);
	if (s === shift) return;
	shift = s;
	hpxHandler.setShift(shift);
	if (Math.round(shift) !== lastRoundedShift) {
		lastRoundedShift = Math.round(shift);
		reloadActiveSource();
	}
	queueStyleApply();
	markConcentration();
}

concSlider?.addEventListener("input", () => {
	setShift(Number(concSlider.value));
});
markConcentration();

export default map;
