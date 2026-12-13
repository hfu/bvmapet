export async function readMartinTile({ tileUrl }, order, ix, iy, signal) {
	const url = tileUrl.replace("{z}", order).replace("{x}", ix).replace("{y}", iy);
	const response = await fetch(url, { signal });
	if (response.status === 204) return null;
	if (!response.ok) throw new Error(`Martin tile HTTP ${response.status}: ${url}`);
	return new Uint8Array(await response.arrayBuffer());
}
