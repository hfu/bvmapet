/* Proxy site-local archive URLs to depot, passing Range through.
 * Both editions host their bundle indexes locally. Legacy Sapporo
 * URLs remain valid for pages from before the Hokkaido bundle.
 */

const DEPOT = "https://depot.optgeo.org/";
const ARCHIVES = {
	"equaltiles-hokkaido-face1.mltv1.pmtiles": DEPOT + "equaltiles-hokkaido-face1.mltv1.pmtiles",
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
