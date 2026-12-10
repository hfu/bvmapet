/* bvmapet tile delivery.
 *
 * The EqualTiles bundle's archive (bundle/face1.pmtiles, ~17 MB) is a
 * binary, and this repository's push path (the GitHub connector's
 * push_files) carries UTF-8 text only. The archive is therefore
 * stored as base64 text parts (bundle/face1.pmtiles.b64-0..5, see
 * bundle/face1.pmtiles.parts.json) and this service worker
 * reassembles it in the browser, verifies its SHA-256, and answers
 * the engine's HTTP Range requests for the archive from the
 * reassembled bytes (kept in Cache Storage across visits).
 *
 * If a real face1.pmtiles is ever served next to the parts (proper
 * hosting), the worker probes for it once per session and steps
 * aside, so this shim retires itself.
 */

const PARTS = ["face1.pmtiles.b64-0", "face1.pmtiles.b64-1", "face1.pmtiles.b64-2", "face1.pmtiles.b64-3", "face1.pmtiles.b64-4", "face1.pmtiles.b64-5"];
const BYTES = 17207306;
const SHA256 = "02992a066e7111a4a9136963d8430b41ab5fd61963f15afde8a0ec072ec1d12e";
const CACHE_NAME = "bvmapet-bundle-v3";
const CACHE_KEY = "https://bvmapet.invalid/face1.pmtiles.bin";
const ARCHIVE_PATH = "/bundle/face1.pmtiles";

let bytesPromise = null;
let realFile = null; // null = not probed yet

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

async function loadBytes() {
	if (!bytesPromise) {
		bytesPromise = (async () => {
			const cache = await caches.open(CACHE_NAME);
			const hit = await cache.match(CACHE_KEY);
			if (hit) {
				const cached = new Uint8Array(await hit.arrayBuffer());
				if (cached.byteLength === BYTES) return cached;
			}
			const base = new URL("bundle/", self.registration.scope).href;
			let b64 = "";
			for (const part of PARTS) {
				const r = await fetch(base + part);
				if (!r.ok) throw new Error(`bundle part ${part}: HTTP ${r.status}`);
				b64 += await r.text();
			}
			const bin = atob(b64.replace(/\s+/g, ""));
			const bytes = new Uint8Array(bin.length);
			for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
			if (bytes.byteLength !== BYTES)
				throw new Error(`bundle size ${bytes.byteLength}, expected ${BYTES}`);
			const digest = await crypto.subtle.digest("SHA-256", bytes);
			const hex = [...new Uint8Array(digest)]
				.map((x) => x.toString(16).padStart(2, "0"))
				.join("");
			if (hex !== SHA256) throw new Error("bundle sha256 mismatch");
			await cache.put(
				CACHE_KEY,
				new Response(bytes, {
					headers: { "Content-Type": "application/octet-stream" },
				}),
			);
			return bytes;
		})();
	}
	return bytesPromise;
}

function rangeResponse(bytes, rangeHeader) {
	const total = bytes.byteLength;
	const headers = {
		"Content-Type": "application/octet-stream",
		"Accept-Ranges": "bytes",
	};
	if (!rangeHeader)
		return new Response(bytes, {
			status: 200,
			headers: { ...headers, "Content-Length": total },
		});
	const m = /^bytes=(\d*)-(\d*)$/.exec(rangeHeader.trim());
	if (!m)
		return new Response(null, {
			status: 416,
			headers: { "Content-Range": `bytes */${total}` },
		});
	let start, end;
	if (m[1] === "") {
		const n = Number(m[2]);
		start = Math.max(0, total - n);
		end = total - 1;
	} else {
		start = Number(m[1]);
		end = m[2] === "" ? total - 1 : Math.min(Number(m[2]), total - 1);
	}
	if (start > end || start >= total)
		return new Response(null, {
			status: 416,
			headers: { "Content-Range": `bytes */${total}` },
		});
	const slice = bytes.subarray(start, end + 1);
	return new Response(slice, {
		status: 206,
		headers: {
			...headers,
			"Content-Range": `bytes ${start}-${end}/${total}`,
			"Content-Length": slice.byteLength,
		},
	});
}

self.addEventListener("fetch", (event) => {
	if (event.request.method !== "GET") return;
	const url = new URL(event.request.url);
	if (!url.pathname.endsWith(ARCHIVE_PATH)) return;
	event.respondWith(
		(async () => {
			if (realFile === null) {
				try {
					const probe = await fetch(event.request.url, {
						headers: { Range: "bytes=0-0" },
					});
					realFile = probe.status === 200 || probe.status === 206;
					if (probe.body) probe.body.cancel().catch(() => {});
				} catch {
					realFile = false;
				}
			}
			if (realFile) return fetch(event.request);
			const bytes = await loadBytes();
			return rangeResponse(bytes, event.request.headers.get("Range"));
		})(),
	);
});
