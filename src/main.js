// bvmapet — bvmap in EqualTiles, ortho edition (docs/ortho/).
// GSI data re-assigned to HEALPix equal-area cells and rendered
// with the @ortho-earth/globe engine.
//
// Regions (src/regions.js, the catalog): Hokkaido (face 1,
// bvmap-koicha orders 11-14; Sapporo, Soya and Etorofu areas in
// one bundle) and Syowa Station (face 8, GSI Antarctic topographic
// vector data mapped to the bvmap schema; syowa.md), switchable
// in the card; ?region= / ?area= are shortcuts that only
// choose the initial view and are then removed from the URL
// (the hash carries the view). The engine's catalog (bundle/index.json) already
// lists every face, so a region switch here is an instant camera jump
// plus the card's attribution; the engine reads whichever face
// the view covers. One caveat: the attribution handed to the
// engine at startup is the initial region's, and the engine has
// no live attribution setter, so after a switch the card (which
// does switch) is the current attribution and the engine's
// instrument line may lag until reload — to be checked on a
// real device.
//
// The bundle archive is hosted on stars (the owner's Raspberry
// Pi) at depot.optgeo.org since 2026-12-11. This engine's catalog
// contract (createHpxVtSource) fetches <base>/index.json and then
// <base>/<file> with a bare filename, so it cannot name the depot
// URL directly: the catalog stays on this site under ../bundle/,
// and a service worker (../sw.js, scope = the site root) proxies
// the archive requests it names to depot, passing Range through.
// The libre edition reads depot directly and needs no worker.
// Nothing here waits on the network before createGlobe except
// that worker's registration: the attribution is a constant, not
// a fetch (a lesson from tet, where reading a catalog for its
// attribution text delayed engine startup).

import { createGlobe } from "@ortho-earth/globe";
import { bvmapStyle } from "./bvmap-style.js";
import { initCard } from "./card.js";
import {
	resolveRegion,
	clearRegionFromUrl,
	buildRegionSwitcher,
} from "./regions.js";

let { region, area } = resolveRegion(location.search);
initCard();

// Boot progress (the card and its driver are inline in index.html, so
// the first stage is already on screen while this bundle is fetched
// and parsed). This module starting to run is the real end of the
// "script" stage — the same point the engine records as `script` in
// its [boot] timeline. Later stages are checked at the milestones
// below; the last one is the engine's "load" event, which is frame1.
const boot = window.__bvmapetBoot;
boot?.step("script");

const BUNDLE_URL = "../bundle/";

// Attribution for the initial region, from the catalog (constant
// text — deliberately not fetched; see header note). The card
// below carries the current region's attribution and switches
// with it.
function regionAttribution() {
	return `${region.attribution} · EqualTiles / ortho-earth`;
}

// Register the tile-delivery service worker and wait until it
// controls this page, so the engine's Range requests for
// bundle/equaltiles-hokkaido-face1.pmtiles are proxied to depot.
// Resolves false when service workers are unavailable; the globe then
// starts anyway and the bundle simply does not load.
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
	console.warn("[bvmapet] service worker not controlling; bundle archive requests will not be proxied to depot");
boot?.step("delivery");

let map;
try {
	// A hash carried over from the libre edition (#map=z/lat/lng,
	// MapLibre hash:"map") is not an ortho view hash; convert it
	// (libre zoom + 1, the Sapporo/Etorofu offset above) instead
	// of handing the engine an unparseable view, which opened
	// on the sea backdrop with no tiles.
	const libreHash = /^#map=([\d.]+)\/(-?[\d.]+)\/(-?[\d.]+)/.exec(
		location.hash,
	);
	map = await createGlobe({
		target: "#map",
		view: libreHash
			? `#${+libreHash[1] + 1}/${libreHash[2]}/${libreHash[3]}`
			: location.hash ||
				`#${area.orthoZoom}/${area.center[1]}/${area.center[0]}`,
		style: {
			version: 8,
			name: "bvmapet backdrop",
			sources: {},
			layers: [
				{
					id: "background",
					type: "background",
					// Sea colour, matching the WA fill in
						// bvmapStyle: absent cells render as sea.
						paint: { "background-color": "#86b6e6" },
				},
			],
		},
		// The style is passed explicitly (the tet lesson: with no
		// style the engine's tile worker throws reading style.schema
		// and every EqualTiles tile fails). bvmapStyle is written for
		// the GSI layer names; see src/bvmap-style.js.
		equalTiles: {
			url: BUNDLE_URL,
			style: bvmapStyle,
			attribution: regionAttribution(),
		},
		instruments: ["pos", "attr", "scale"],
		chips: false,
		mesh: false,
		urlHash: true,
	});
} catch (e) {
	// Startup failed: step aside and let the engine's own fatal
	// notice (or the console) carry the news.
	boot?.fail();
	throw e;
}
// createGlobe resolving means the render worker exists and init has
// been sent. Everything after this — worker-side script import,
// renderer setup, first tile fetches — has no host-visible signal
// until frame1, so it stays a single stage.
boot?.step("engine");
map.on("load", () => boot?.done());

// --- Region switching (card buttons + ?region= / ?area=) ---

const attributionEl = document.getElementById("region-attribution");
function markRegion() {
	if (attributionEl) attributionEl.innerHTML = regionAttribution();
	regionSwitcher.update(region, area);
}

const regionSwitcher = buildRegionSwitcher(
	document.getElementById("region-switcher"),
	{
		onPick(nextRegion, nextArea) {
			region = nextRegion;
			area = nextArea;
			map.jumpTo({ center: area.center, zoom: area.orthoZoom });
			markRegion();
		},
	},
);
markRegion();
// The ?region= / ?area= shortcut has done its work; the hash
// carries the view from here.
clearRegionFromUrl();

export default map;
