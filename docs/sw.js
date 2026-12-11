/* bvmapet tile delivery.
 *
 * The EqualTiles bundle archives are hosted on stars (the owner's
 * Raspberry Pi) at depot.optgeo.org, published 2026-12-11:
 *
 *   https://depot.optgeo.org/equaltiles-hokkaido-face1.pmtiles
 *   https://depot.optgeo.org/equaltiles-syowa-face8.pmtiles
 *
 * The hokkaido bundle replaced the sapporo bundle 2026-12-11;
 * equaltiles-sapporo-face1.pmtiles stays on depot and stays in
 * the proxy table below so stale cached pages keep working.
 *
 * The libre edition reads the depot URL directly and needs no
 * worker. The ortho edition's engine (@ortho-earth/core
 * createHpxVtSource) has a fixed contract: it fetches
 * <base>/index.json and then <base>/<file>, where <file> must be a
 * bare *.pmtiles filename from the catalog — an absolute URL to
 * another origin cannot be expressed. So the catalog (index.json)
 * stays on this site under bundle/, and this worker proxies the
 * archive requests it names to depot, passing the Range header
 * through (depot answers 206 with CORS *). That is the worker's
 * only job now.
 *
 * History: until 2026-12-11 the archive travelled as base64 text
 * parts (bundle/face1.pmtiles.b64-0..4) because the repository
 * push path carries UTF-8 text only, and this worker reassembled
 * it in the browser. The parts remain in the repository — the
 * push path cannot delete files — but nothing reads them. The
 * legacy path bundle/face1.pmtiles is proxied to the Sapporo
 * archive so stale cached pages keep working.
 */

const DEPOT = "https://depot.optgeo.org/";
const ARCHIVES = {
	"equaltiles-hokkaido-face1.pmtiles": DEPOT + "equaltiles-hokkaido-face1.pmtiles",
	// Superseded 2026-12-11 by the hokkaido bundle; kept for
	// stale cached pages.
	"equaltiles-sapporo-face1.pmtiles": DEPOT + "equaltiles-sapporo-face1.pmtiles",
	"equaltiles-syowa-face8.pmtiles": DEPOT + "equaltiles-syowa-face8.pmtiles",
	// Legacy name from the base64-parts era.
	"face1.pmtiles": DEPOT + "equaltiles-sapporo-face1.pmtiles",
};
const OLD_CACHES = ["bvmapet-bundle-v3"];

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) =>
	event.waitUntil(
		(async () => {
			// Drop the reassembled-archive cache from the parts era.
			for (const name of OLD_CACHES) await caches.delete(name);
			await self.clients.claim();
		})(),
	),
);

self.addEventListener("fetch", (event) => {
	if (event.request.method !== "GET") return;
	const url = new URL(event.request.url);
	const name = url.pathname.split("/").pop();
	const target = ARCHIVES[name];
	if (!target || !url.pathname.includes("/bundle/")) return;
	const headers = {};
	const range = event.request.headers.get("Range");
	if (range) headers.Range = range;
	event.respondWith(fetch(target, { headers }));
});
