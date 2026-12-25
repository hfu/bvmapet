#!/usr/bin/env node
// SPDX-License-Identifier: GPL-3.0-or-later
// Join several EqualTiles A bundle directories (index.json + face{f}.pmtiles)
// into one, without touching the tile bytes. The bundles must not share a
// (face, order) pair; "dir@11-12" takes only those orders from a bundle. Cells outside the parents of --parents are left out, on
// the faces that file names.
//
//   EQUAT=<hfu/equat checkout, built> node tools/merge-bundle.mjs \
//     --out <dir> [--parents <index.json>] [--attribution <text>] <bundle dir> ...
import { createHash } from "node:crypto";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";

if (!process.env.EQUAT) throw new Error("set EQUAT to a built hfu/equat checkout");
const writer = await import(resolve(process.env.EQUAT, "packages/writer/dist/index.js"));
const { zxyToTileId } = await import("pmtiles");
const { PmtilesFile, writePmtilesFile, tileRecord, BufWriter } = writer;
const { open: openFile } = await import("node:fs/promises");

const argv = process.argv.slice(2);
const option = (name) => {
	const i = argv.indexOf(name);
	return i < 0 ? undefined : argv.splice(i, 2)[1];
};
const out = option("--out");
const parentsFile = option("--parents");
const attribution = option("--attribution");
if (!out || !argv.length) throw new Error("usage: merge-bundle.mjs --out <dir> [--parents <index.json>] [--attribution <text>] <dir>...");

const parents = parentsFile ? JSON.parse(readFileSync(parentsFile, "utf8")).parents : [];
const parentKeys = new Set(parents.map((p) => `${p.face}/${p.order}/${p.ix}/${p.iy}`));
const clippedFaces = new Set(parents.map((p) => p.face));
const parentOrders = [...new Set(parents.map((p) => p.order))];
const inside = (face, z, x, y) =>
	!clippedFaces.has(face) ||
	parentOrders.some((o) => {
		if (z >= o) return parentKeys.has(`${face}/${o}/${x >> (z - o)}/${y >> (z - o)}`);
		return true; // coarser cells cover parents and are kept as they are
	});

const bundles = argv.map((arg) => {
	const [dir, range] = arg.split("@");
	const [low, high = low] = range ? range.split("-").map(Number) : [0, 29];
	return { dir, low, high, index: JSON.parse(readFileSync(join(dir, "index.json"), "utf8")) };
});
for (const key of ["extent", "format", "lat", "ellipsoid"]) {
	const values = new Set(bundles.map((b) => b.index[key]));
	if (values.size > 1) throw new Error(`bundles differ in ${key}: ${[...values].join(", ")}`);
}

mkdirSync(out, { recursive: true });
const tmp = mkdtempSync(join(out, ".merge-"));
const faces = [...new Set(bundles.flatMap((b) => b.index.faces.map((f) => f.face)))].sort((a, b) => a - b);
const facesOut = [];
const orders = new Set();
for (const face of faces) {
	const files = [];
	for (const b of bundles)
		for (const f of b.index.faces.filter((f) => f.face === face))
			files.push(Object.assign(await PmtilesFile.open(join(b.dir, f.file)), { low: b.low, high: b.high }));
	// PMTiles tile ids grow with the zoom, so files sorted by zoom give a sorted list.
	const from = (f) => Math.max(f.header.minZoom, f.low), to = (f) => Math.min(f.header.maxZoom, f.high);
	files.sort((a, b) => from(a) - from(b));
	for (let i = 1; i < files.length; i++)
		if (from(files[i]) <= to(files[i - 1])) throw new Error(`face ${face}: two bundles share an order`);

	const orderFile = join(tmp, `order${face}.bin`);
	const list = new BufWriter(await openFile(orderFile, "w"));
	let count = 0, left = 0, minZoom = 99, maxZoom = 0;
	for (const [src, file] of files.entries()) {
		for await (const t of file.tiles()) {
			if (t.z < file.low || t.z > file.high) continue;
			if (!inside(face, t.z, t.x, t.y)) { left++; continue; }
			await list.write(tileRecord(zxyToTileId(t.z, t.x, t.y), src, t.offset, t.length));
			count++;
			minZoom = Math.min(minZoom, t.z);
			maxZoom = Math.max(maxZoom, t.z);
			orders.add(t.z);
		}
	}
	await list.flush();
	await list.fh.close();

	const metadata = await Promise.all(files.map((f) => f.metadata()));
	const layers = new Map();
	for (const m of metadata)
		for (const l of m.vector_layers ?? []) {
			const seen = layers.get(l.id);
			layers.set(l.id, seen ? { ...seen, fields: { ...seen.fields, ...l.fields } } : l);
		}
	const meta = { ...metadata[0], minzoom: minZoom, maxzoom: maxZoom };
	if (attribution) meta.attribution = attribution;
	if (layers.size) meta.vector_layers = [...layers.values()];
	const h = files.map((f) => f.header);
	const bounds = [Math.min(...h.map((x) => x.minLon)), Math.min(...h.map((x) => x.minLat)),
		Math.max(...h.map((x) => x.maxLon)), Math.max(...h.map((x) => x.maxLat))];
	const file = `face${face}.pmtiles`;
	const r = await writePmtilesFile({
		output: join(out, file), orderFile, count, dir: tmp, memory: 64 << 20,
		read: (src, offset, length) => files[src].tileBytes({ offset, length }),
		dedupe: "content", metadata: meta, tileType: h[0].tileType, tileCompression: h[0].tileCompression,
		minZoom, maxZoom, bounds, center: [minZoom, (bounds[0] + bounds[2]) / 2, (bounds[1] + bounds[3]) / 2],
	});
	for (const f of files) await f.close();
	facesOut.push({ face, file, tiles: r.tiles, bytes: statSync(join(out, file)).size });
	console.log(`face ${face}: ${r.tiles} tiles, ${left} outside the parents`);
}
rmSync(tmp, { recursive: true, force: true });

const first = bundles[0].index;
const index = {
	attribution: attribution ?? [...new Set(bundles.map((b) => b.index.attribution).filter(Boolean))].join(" / "),
	ellipsoid: first.ellipsoid, extent: first.extent, format: first.format, lat: first.lat,
	layers: [...new Set(bundles.flatMap((b) => b.index.layers ?? []))].sort(),
	made: new Date().toISOString(),
	minOrder: Math.min(...orders), maxOrder: Math.max(...orders),
	faces: facesOut,
	tiles: facesOut.reduce((s, f) => s + f.tiles, 0),
	bytes: facesOut.reduce((s, f) => s + f.bytes, 0),
};
writeFileSync(join(out, "index.json"), JSON.stringify(index, null, 2) + "\n");
