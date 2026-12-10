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
// is adjustable in the card and by ?concentration=; see
// ../../concentration.md. The default is the house strength
// (1/1.8 of the unshifted order rule's cell count).

import * as maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import {
	registerHpxProtocol,
	concentrationShift,
	DEFAULT_CONCENTRATION,
} from "../hpx-source/index.js";
import { buildLibreStyle } from "./style.js";
import { buildNightskyStyle } from "./nightsky.js";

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

// Concentration presets for the card's 濃度 control. The value
// is the adapter's concentration (target ratio of loaded cell
// counts against the unshifted order rule); the adapter turns
// it into a whole order shift, so the three presets land on
// three different steps.
const CONCENTRATION_PRESETS = {
	thin: { value: 1 / 8 },
	standard: { value: DEFAULT_CONCENTRATION }, // 1/1.8, the house strength
	strong: { value: 1 },
};
function initialConcentration() {
	const q = new URLSearchParams(location.search).get("concentration");
	if (q && q in CONCENTRATION_PRESETS) return q;
	const n = Number(q);
	if (q && Number.isFinite(n) && n > 0) return n;
	return "standard";
}

// The adapter: order = Z - 2 + concentration shift, clamped to
// the bundle's orders 12-14, converted cells cached per cell
// (see src/hpx-source/).
const initialConc = initialConcentration();
const { url: tilesUrl, handler: hpxHandler } = registerHpxProtocol(maplibregl, {
	archive: ARCHIVE_URL,
	face: 1,
	minOrder: 12,
	maxOrder: 14,
	concentration:
		typeof initialConc === "string"
			? CONCENTRATION_PRESETS[initialConc].value
			: initialConc,
});

const map = new maplibregl.Map({
	container: "map",
	style: buildLibreStyle(tilesUrl, BUNDLE_ATTRIBUTION),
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
let activeStyle = "bvmapet";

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
	if (name === "nightsky") {
		if (styleNote) styleNote.textContent = "loading nightsky style…";
		try {
			map.setStyle(await buildNightskyStyle(tilesUrl, BUNDLE_ATTRIBUTION));
			activeStyle = "nightsky";
			if (styleNote) styleNote.textContent = "";
		} catch (err) {
			console.warn("[bvmapet libre] nightsky style unavailable:", err);
			if (styleNote)
				styleNote.textContent =
					"nightsky style could not be loaded; staying on bvmapet.";
		}
	} else {
		map.setStyle(buildLibreStyle(tilesUrl, BUNDLE_ATTRIBUTION));
		activeStyle = "bvmapet";
		if (styleNote) styleNote.textContent = "";
	}
	markActiveStyle();
}

for (const [name, btn] of Object.entries(styleButtons))
	btn?.addEventListener("click", () => switchStyle(name));
markActiveStyle();

if (new URLSearchParams(location.search).get("style") === "nightsky")
	switchStyle("nightsky");

// --- Concentration （濃度） control (card buttons + ?concentration=) ---

const concNote = document.getElementById("concnote");
const concButtons = {
	thin: document.getElementById("conc-thin"),
	standard: document.getElementById("conc-standard"),
	strong: document.getElementById("conc-strong"),
};
let activeConcentration =
	typeof initialConc === "string" ? initialConc : "custom";

function formatConcentration(value) {
	return value >= 1 ? `${value}` : `1/${Math.round(1 / value)}`;
}

function markActiveConcentration() {
	for (const [name, btn] of Object.entries(concButtons))
		btn?.classList.toggle("on", name === activeConcentration);
	const value = hpxHandler.concentration;
	const shift = concentrationShift(value);
	if (concNote)
		concNote.textContent = `濃度 ${formatConcentration(value)}（order shift ${shift >= 0 ? "+" : ""}${shift}）`;
	const url = new URL(location.href);
	if (activeConcentration === "standard")
		url.searchParams.delete("concentration");
	else if (activeConcentration === "custom")
		url.searchParams.set("concentration", `${value}`);
	else url.searchParams.set("concentration", activeConcentration);
	history.replaceState(null, "", url);
}

function reloadActiveSource() {
	const sourceId = activeStyle === "nightsky" ? "bvmap" : "bvmapet";
	const src = map.getSource(sourceId);
	if (!src) return;
	if (typeof src.setTiles === "function") src.setTiles([tilesUrl]);
	else if (typeof src.setUrl === "function") src.setUrl(tilesUrl);
}

function setConcentration(name) {
	const preset = CONCENTRATION_PRESETS[name];
	if (!preset || name === activeConcentration) return;
	hpxHandler.setConcentration(preset.value);
	activeConcentration = name;
	reloadActiveSource();
	markActiveConcentration();
}

for (const [name, btn] of Object.entries(concButtons))
	btn?.addEventListener("click", () => setConcentration(name));
markActiveConcentration();

export default map;
