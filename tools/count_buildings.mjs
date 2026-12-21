// Count building features in the order-12 tiles of a bundle, and how many
// reach a cell edge exactly (a cut) or go past it (whole).
import { readFileSync } from "node:fs";
import { PMTiles } from "pmtiles";
import { decodeMVT } from "../src/hpx-source/decode.js";
import { cellOf } from "../src/hpx-source/healpix.js";
import { cellsInBbox } from "./cellassign.mjs";
const [dir, bbox, order = "12"] = process.argv.slice(2);
const buf = readFileSync(`${dir}/face0.pmtiles`);
const pm = new PMTiles({
	getKey: () => dir,
	getBytes: async (o, l) => {
		const s = buf.subarray(o, o + l);
		return { data: s.buffer.slice(s.byteOffset, s.byteOffset + s.byteLength) };
	},
});
let features = 0, onEdge = 0, past = 0;
for (const npix of cellsInBbox(bbox.split(",").map(Number), +order)) {
	const { ix, iy } = cellOf(+order, npix);
	const tile = await pm.getZxy(+order, ix, iy);
	if (!tile) continue;
	const layer = decodeMVT(new Uint8Array(tile.data)).building;
	if (!layer) continue;
	for (const f of layer.features) {
		features++;
		const pts = f.geom.coords;
		let edge = false, out = false;
		for (let i = 0; i + 1 < pts.length; i += 2) {
			const x = pts[i], y = pts[i + 1];
			if (x < 0 || y < 0 || x > 4096 || y > 4096) out = true;
			else if (x === 0 || y === 0 || x === 4096 || y === 4096) edge = true;
		}
		if (out) past++;
		else if (edge) onEdge++;
	}
}
console.log(JSON.stringify({ features, onEdge, past }));
