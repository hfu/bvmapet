// bvmapet — bvmap in EqualTiles, ortho edition (docs/ortho/).
// bvmap-koicha (dwg7's denser rework of GSI's optimized vector
// tiles) re-assigned to HEALPix equal-area cells and rendered
// with the @ortho-earth/globe engine. Prototype: one bundle
// (face 1, orders 11-14) holding koicha z13/z14/z15/z16 over a
// 10 km x 10 km box around Sapporo station (Order = Z - 2, face
// coordinates, MVT; features split at source tile boundaries
// were stitched before cell assignment).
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

// Boot progress (the card and its driver are inline in index.html, so
// the first stage is already on screen while this bundle is fetched
// and parsed). This module starting to run is the real end of the
// "script" stage — the same point the engine records as `script` in
// its [boot] timeline. Later stages are checked at the milestones
// below; the last one is the engine's "load" event, which is frame1.
const boot = window.__bvmapetBoot;
boot?.step("script");

const BUNDLE_URL = "../bundle/";

// Attribution for the bundle: GSI data, re-distributed into HEALPix
// cells. Constant text — deliberately not fetched (see header note).
const BUNDLE_ATTRIBUTION =
	'出典：<a href="https://maps.gsi.go.jp/vector/" target="_blank">国土地理院最適化ベクトルタイル</a>を加工した bvmap-koicha（dwg7）を HEALPix セルに再配分 · EqualTiles / ortho-earth';

// Register the tile-delivery service worker and wait until it
// controls this page, so the engine's Range requests for
// bundle/equaltiles-sapporo-face1.pmtiles are proxied to depot.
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
	map = await createGlobe({
		target: "#map",
		view: location.hash || "#12/43.0686/141.3508", // Sapporo station
		style: {
			version: 8,
			name: "bvmapet backdrop",
			sources: {},
			layers: [
				{
					id: "background",
					type: "background",
					paint: { "background-color": "#e9ede3" },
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
			attribution: BUNDLE_ATTRIBUTION,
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

export default map;
