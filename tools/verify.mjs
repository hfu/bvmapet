// Verify an EqualTiles bundle directory (index.json + face
// archives, as produced by tools/bake.mjs):
//
//   node tools/verify.mjs --dir <bundle-dir> [--bbox w,s,e,n]
//     [--bboxes w,s,e,n;...] [--allow-empty]
//
// With --allow-empty, target cells may be absent (sea cells are
// not baked; the display side renders them as sea). The check
// then reports the empty count and still enforces the size cap
// and decodability of every present tile.
//
// Checks, with an independent PMTiles reader (the `pmtiles`
// package) and this repository's own MVT decoder:
//   - index.json shape: orders, extent, healpix scheme, faces
//   - each archive's header (tile type, zoom range, tile count)
//     and metadata (healpix scheme / face / tileY)
//   - every target cell (from --bbox/--bboxes, when given) is
//     present (or absent only with --allow-empty), decodes, and
//     stays under the 512 KB raw-tile limit
//   - layer inventory per order
//   - bake stats (stats.json in the bundle dir, when present):
//     empty cells, oversize tiles, seam-edge accounting, and
//     the sampled vertex error at the finest order
// Exits non-zero if any check fails.
import { readFileSync, existsSync } from "node:fs";
import { PMTiles } from "pmtiles";
import { decodeMVT } from "../src/hpx-source/decode.js";
import { cellOf } from "../src/hpx-source/healpix.js";
import { cellsInBbox } from "./cellassign.mjs";

const args = {};
for (let i = 2; i < process.argv.length; i++) {
	if (process.argv[i] === "--allow-empty") { args["allow-empty"] = true; continue; }
	args[process.argv[i].replace(/^--/, "")] = process.argv[++i];
}
if (!args.dir) {
	console.error("usage: node tools/verify.mjs --dir <bundle-dir> [--bbox w,s,e,n] [--bboxes w,s,e,n;...] [--allow-empty]");
	process.exit(1);
}
const DIR = args.dir.replace(/\/$/, "");
const BBOXES = (args.bboxes ?? args.bbox)
	? (args.bboxes ?? args.bbox).split(";").map((b) => b.split(",").map(Number))
	: null;
const ALLOW_EMPTY = !!args["allow-empty"];

let failures = 0;
const ok = (name, pass, detail) => {
	console.log(`${pass ? "PASS" : "FAIL"} ${name}: ${detail}`);
	if (!pass) failures++;
};

class BufferSource {
	constructor(path) {
		this.buf = readFileSync(path);
		this.key = path;
	}
	getKey() {
		return this.key;
	}
	async getBytes(offset, length) {
		const sub = this.buf.subarray(offset, offset + length);
		return {
			data: sub.buffer.slice(sub.byteOffset, sub.byteOffset + sub.byteLength),
		};
	}
}

const index = JSON.parse(readFileSync(`${DIR}/index.json`, "utf8"));
ok(
	"index",
	index.healpix?.scheme === "healpix-face" &&
		index.healpix?.tileY === "up" &&
		Number.isInteger(index.minOrder) &&
		Number.isInteger(index.maxOrder) &&
		Array.isArray(index.faces) &&
		index.faces.length >= 1,
	`orders ${index.minOrder}..${index.maxOrder}, extent ${index.extent}, faces ${index.faces
		.map((f) => f.face)
		.join(",")}, layers ${index.layers?.length}`,
);

const layersByOrder = {};
for (const faceInfo of index.faces) {
	const path = `${DIR}/${faceInfo.file}`;
	const pm = new PMTiles(new BufferSource(path));
	const header = await pm.getHeader();
	ok(
		`face${faceInfo.face}-header`,
		header.tileType === 1 &&
			header.minZoom === index.minOrder &&
			header.maxZoom === index.maxOrder &&
			header.numAddressedTiles === faceInfo.tiles,
		`tileType=${header.tileType} zoom=${header.minZoom}..${header.maxZoom} tiles=${header.numAddressedTiles}`,
	);
	const meta = await pm.getMetadata();
	ok(
		`face${faceInfo.face}-metadata`,
		meta?.healpix?.scheme === "healpix-face" &&
			meta?.healpix?.face === faceInfo.face &&
			meta?.healpix?.tileY === "up",
		JSON.stringify(meta?.healpix),
	);

	if (BBOXES) {
		for (let order = index.minOrder; order <= index.maxOrder; order++) {
			const cellSet = new Set();
			for (const box of BBOXES)
				for (const npix of cellsInBbox(box, order)) cellSet.add(npix);
			const cells = [...cellSet].filter(
				(npix) => cellOf(order, npix).face === faceInfo.face,
			);
			let present = 0;
			let maxRaw = 0;
			let features = 0;
			const layers = new Set();
			for (const npix of cells) {
				const { ix, iy } = cellOf(order, npix);
				const tile = await pm.getZxy(order, ix, iy);
				if (!tile) continue;
				present++;
				maxRaw = Math.max(maxRaw, tile.data.byteLength);
				const decoded = decodeMVT(new Uint8Array(tile.data));
				for (const [name, layer] of Object.entries(decoded)) {
					layers.add(name);
					features += layer.features.length;
				}
			}
			layersByOrder[order] = [...layers].sort();
			ok(
				`face${faceInfo.face}-order${order}-cells`,
				(ALLOW_EMPTY ? present <= cells.length : present === cells.length) &&
					maxRaw < 524288,
				`${present}/${cells.length} cells present (${cells.length - present} empty${ALLOW_EMPTY ? ", allowed" : ""}), max raw tile ${maxRaw} B, ${features} features, layers ${layersByOrder[order].join(",")}`,
			);
		}
	}
}

const statsPath = `${DIR}/stats.json`;
if (existsSync(statsPath)) {
	const stats = JSON.parse(readFileSync(statsPath, "utf8"));
	for (const [order, job] of Object.entries(stats.jobs ?? {})) {
		const stitchDetail =
			job.seamEdgesBefore !== undefined
				? `, seam edges ${job.seamEdgesBefore} -> ${job.seamEdgesAfter}, failed stitch groups ${job.stitch.failedGroups}, orphan holes ${job.stitch.orphanHoles}`
				: "";
		ok(
			`stats-order${order}`,
			job.over512KB === 0 && job.cutErrors === 0,
			`target ${job.targetCells}, baked ${job.bakedTiles}, empty ${job.emptyCells}, max ${job.sizeRaw.max} B${stitchDetail}`,
		);
	}
	if (stats.vertexErrorM) {
		const ve = stats.vertexErrorM;
		ok(
			"stats-vertex-error",
			ve.p99 < 0.15,
			`finest-order BldA sample n=${ve.samples}: mean=${ve.mean.toFixed(3)} m p99=${ve.p99.toFixed(3)} m max=${ve.max.toFixed(2)} m, over 0.5 m: ${ve.over0_5m}`,
		);
	}
}

console.log(failures ? `${failures} check(s) FAILED` : "all checks passed");
process.exit(failures ? 1 : 0);
