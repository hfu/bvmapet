// Turn a geodetic (EqualTiles G) bundle served as tiles back into lon/lat
// features, one GeoJSON Feature per line, to bake it again with authalic
// latitude. Used where the input of the old bundle cannot be rebuilt: Syowa
// Station (intermediate GeoJSON not kept) and Hokkaido orders 2-10 (coastal
// land and water fill).
//
//   node tools/g-bundle-to-geojson.mjs --url <tile URL with {z}/{x}/{y}> [--format mlt] \
//     --face 8 --bbox w,s,e,n --orders 11,12,13,14 --out features.geojsonl
//
// Pieces that touch a cell edge are joined again with their neighbours of the
// same layer and properties. Each feature carries properties.layer,
// min_order and max_order (the input form of cosmotiler --geojson-passthrough).
import { appendFileSync, createReadStream, createWriteStream, readFileSync, rmSync, writeFileSync } from "node:fs";
import { once } from "node:events";
import { createInterface } from "node:readline";
import { gunzipSync } from "node:zlib";
import { VectorTile } from "@mapbox/vector-tile";
import { PbfReader as Pbf } from "pbf";
import ClipperLib from "clipper-lib";
import { decodeTile } from "@maplibre/mlt";
import { cellsInBbox } from "./cellassign.mjs";
import { cellOf, xyfToLonLat } from "../src/hpx-source/healpix.js";

const args = {};
for (let i = 2; i < process.argv.length; i += 2)
	args[process.argv[i].replace(/^--/, "")] = process.argv[i + 1];
if (!args.url || !args.face || !(args.bbox || args.parents) || !args.orders || !args.out) {
	console.error("usage: node tools/g-bundle-to-geojson.mjs --url <template> --face N (--bbox w,s,e,n | --parents <index.json>) --orders 11,12 --out <file>");
	process.exit(1);
}
const FACE = Number(args.face);
const BBOX = args.bbox?.split(",").map(Number);
// --parents: a bundle index.json whose "parents" name the cells the bundle is clipped to.
const PARENTS = args.parents ? JSON.parse(readFileSync(args.parents, "utf8")).parents : null;

function cellsOf(order) {
	if (!PARENTS)
		return cellsInBbox(BBOX, order).map((npix) => cellOf(order, npix)).filter((c) => c.face === FACE);
	const cells = new Map();
	for (const p of PARENTS.filter((p) => p.face === FACE)) {
		if (order <= p.order) {
			const ix = p.ix >> (p.order - order), iy = p.iy >> (p.order - order);
			cells.set(`${ix}/${iy}`, { face: FACE, ix, iy });
		} else {
			const k = 2 ** (order - p.order);
			for (let x = p.ix * k; x < (p.ix + 1) * k; x++)
				for (let y = p.iy * k; y < (p.iy + 1) * k; y++) cells.set(`${x}/${y}`, { face: FACE, ix: x, iy: y });
		}
	}
	return [...cells.values()];
}
const SCALE = 1e9; // degrees -> integers for Clipper
const MIN_AREA = 1e-11; // square degrees
const SNAP = 3e-6; // degrees (about 0.1-0.3 m): quantisation gap at a cell edge

async function readTile(order, ix, iy) {
	const url = args.url.replace("{z}", order).replace("{x}", ix).replace("{y}", iy);
	const response = await fetch(url);
	if (response.status === 204) return null;
	if (!response.ok) throw new Error(`${url} -> ${response.status}`);
	let bytes = new Uint8Array(await response.arrayBuffer());
	if (bytes[0] === 0x1f && bytes[1] === 0x8b) bytes = new Uint8Array(gunzipSync(bytes));
	if (args.format !== "mlt") {
		return Object.entries(new VectorTile(new Pbf(bytes)).layers).map(([name, layer]) => ({
			name,
			extent: layer.extent,
			features: Array.from({ length: layer.length }, (_, i) => {
				const f = layer.feature(i);
				return { type: f.type, properties: f.properties, geometry: f.loadGeometry().map((r) => r.map((p) => [p.x, p.y])) };
			}),
		}));
	}
	return decodeTile(bytes).map((table) => ({
		name: table.name,
		extent: table.extent,
		features: table.getFeatures().map((f) => ({
			type: [1, 2, 3, 1, 2, 3][f.geometry.type],
			properties: Object.fromEntries(Object.entries(f.properties ?? {})
				.filter(([, v]) => v !== null && v !== undefined)
				.map(([k, v]) => [k, typeof v === "bigint" ? Number(v) : v])),
			geometry: f.geometry.coordinates.map((r) => r.map((p) => [p.x, p.y])),
		})),
	}));
}

const signedArea = (ring) => ring.reduce((s, [x, y], i) => {
	const [nx, ny] = ring[(i + 1) % ring.length];
	return s + x * ny - y * nx;
}, 0) / 2;

const toInt = (ring) => ring.map(([x, y]) => ({ X: Math.round(x * SCALE), Y: Math.round(y * SCALE) }));
const fromInt = (path) => path.map((p) => [p.X / SCALE, p.Y / SCALE]);
const closeRing = (ring) => [...ring, ring[0]];

// Union of polygon pieces: grow by SNAP, union, shrink by SNAP.
function unionPolygons(polygons) {
	const offset = (paths, delta) => {
		const co = new ClipperLib.ClipperOffset(2, 0.25 * SNAP * SCALE);
		co.AddPaths(paths, ClipperLib.JoinType.jtMiter, ClipperLib.EndType.etClosedPolygon);
		const out = new ClipperLib.Paths();
		co.Execute(out, delta);
		return out;
	};
	const grown = [];
	for (const rings of polygons) {
		const paths = rings.map((ring, i) => {
			const path = toInt(ring);
			if (ClipperLib.Clipper.Orientation(path) !== (i === 0)) path.reverse();
			return path;
		});
		grown.push(...offset(paths, SNAP * SCALE));
	}
	const clipper = new ClipperLib.Clipper();
	clipper.AddPaths(grown, ClipperLib.PolyType.ptSubject, true);
	const merged = new ClipperLib.Paths();
	clipper.Execute(ClipperLib.ClipType.ctUnion, merged, ClipperLib.PolyFillType.pftNonZero, ClipperLib.PolyFillType.pftNonZero);
	const shrunk = offset(merged, -SNAP * SCALE);
	const tree = new ClipperLib.PolyTree();
	const again = new ClipperLib.Clipper();
	again.AddPaths(shrunk, ClipperLib.PolyType.ptSubject, true);
	again.Execute(ClipperLib.ClipType.ctUnion, tree, ClipperLib.PolyFillType.pftNonZero, ClipperLib.PolyFillType.pftNonZero);
	return ClipperLib.JS.PolyTreeToExPolygons(tree).map((p) => [fromInt(p.outer), ...p.holes.map(fromInt)]);
}

// Join lines whose ends meet at a cell edge.
function joinLines(lines) {
	const near = (a, b) => Math.abs(a[0] - b[0]) < SNAP * 2 && Math.abs(a[1] - b[1]) < SNAP;
	const key = (x, y) => `${x},${y}`;
	const bin = ([x, y]) => [Math.round(x / (SNAP * 4)), Math.round(y / (SNAP * 2))];
	const ends = new Map(); // bin -> line numbers with an end there
	lines.forEach((line, i) => {
		for (const point of [line[0], line.at(-1)]) {
			const k = key(...bin(point));
			if (!ends.has(k)) ends.set(k, []);
			ends.get(k).push(i);
		}
	});
	const used = new Array(lines.length).fill(false);
	const next = (point) => {
		const [bx, by] = bin(point);
		for (let dx = -1; dx <= 1; dx++)
			for (let dy = -1; dy <= 1; dy++)
				for (const i of ends.get(key(bx + dx, by + dy)) ?? [])
					if (!used[i] && (near(point, lines[i][0]) || near(point, lines[i].at(-1)))) return i;
		return -1;
	};
	const out = [];
	for (let start = 0; start < lines.length; start++) {
		if (used[start]) continue;
		used[start] = true;
		let line = lines[start];
		for (let side = 0; side < 2; side++) {
			for (let i; (i = next(line.at(-1))) >= 0;) {
				used[i] = true;
				const other = near(line.at(-1), lines[i][0]) ? lines[i] : lines[i].slice().reverse();
				line = line.concat(other.slice(1));
			}
			line = line.slice().reverse();
		}
		out.push(line);
	}
	return out;
}

const fractional = new Set();
const raw = `${args.out}.part`;
writeFileSync(raw, "");
let total = 0;
for (const order of args.orders.split(",").map(Number)) {
	const groups = new Map(); // layer+type+properties -> { whole: [], cut: [] }
	let tiles = 0;
	const cells = cellsOf(order);
	for (let at = 0; at < cells.length; at += 16) {
		const batch = cells.slice(at, at + 16);
		const read = await Promise.all(batch.map((c) => readTile(order, c.ix, c.iy)));
		for (let t = 0; t < batch.length; t++) {
		const { face, ix, iy } = batch[t];
		const tile = read[t];
		if (!tile) continue;
		tiles++;
		for (const layer of tile) {
			const { name } = layer;
			for (const feature of layer.features) {
				const { geometry } = feature;
				const onEdge = ([x, y]) => x <= 0 || y <= 0 || x >= layer.extent || y >= layer.extent;
				const toLonLat = ([qx, qy]) => {
					const n = 2 ** order;
					return xyfToLonLat(face, (ix + qx / layer.extent) / n, (iy + qy / layer.extent) / n).slice(0, 2);
				};
				const type = feature.type;
				const key = JSON.stringify([name, type, Object.entries(feature.properties).sort()]);
				let group = groups.get(key);
				if (!group) groups.set(key, (group = { name, type, properties: feature.properties, whole: [], cut: [] }));
				const add = (part, cut) => (cut ? group.cut : group.whole).push(part);
				if (type === 1) {
					for (const part of geometry) for (const point of part) add(toLonLat(point), false);
				} else if (type === 2) {
					for (const part of geometry) add(part.map(toLonLat), onEdge(part[0]) || onEdge(part.at(-1)));
				} else if (type === 3) {
					let polygon = null, sign = 0;
					const flush = () => { if (polygon) add(polygon.rings.map((r) => r.map(toLonLat)), polygon.cut); };
					for (const ring of geometry) {
						if (ring.length > 1 && ring[0][0] === ring.at(-1)[0] && ring[0][1] === ring.at(-1)[1]) ring.pop();
						const area = signedArea(ring);
						if (!area) continue;
						sign ||= Math.sign(area);
						if (Math.sign(area) === sign) { flush(); polygon = { rings: [], cut: false }; }
						polygon.rings.push(ring);
						polygon.cut ||= ring.some(onEdge);
					}
					flush();
				}
			}
		}
		}
	}
	const lines = [];
	let count = 0;
	for (const { name, type, properties, whole, cut } of groups.values()) {
		for (const [k, v] of Object.entries(properties))
			if (typeof v === "number" && !Number.isInteger(v)) fractional.add(k);
		const emit = (geometry) => {
			lines.push(JSON.stringify({ type: "Feature", properties: { ...properties, layer: name, min_order: order, max_order: order }, geometry }));
			count++;
		};
		if (type === 1) {
			for (const coordinates of new Map(whole.map((p) => [p.join(), p])).values()) emit({ type: "Point", coordinates });
		} else if (type === 2) {
			for (const coordinates of [...whole, ...joinLines(cut)]) emit({ type: "LineString", coordinates });
		} else {
			for (const all of [...whole, ...(cut.length ? unionPolygons(cut) : [])]) {
				// A sliver under about 0.1 m2 is left over from the cut, and
				// cosmotiler rejects it.
				const rings = all.filter((ring) => Math.abs(signedArea(ring)) > MIN_AREA);
				if (!rings.length || Math.abs(signedArea(all[0])) <= MIN_AREA) continue;
				const coordinates = rings.map((ring, i) =>
					closeRing((signedArea(ring) > 0) === (i === 0) ? ring : ring.slice().reverse()));
				emit({ type: "Polygon", coordinates });
			}
		}
	}
	for (let at = 0; at < lines.length; at += 5000) appendFileSync(raw, lines.slice(at, at + 5000).join("\n") + "\n");
	total += count;
	console.log(`order ${order}: ${tiles} tiles, ${count} features`);
}
// cosmotiler wants one type per column. A numeric property that has fractions
// anywhere is written as a decimal everywhere (1 -> 1.0).
const patterns = [...fractional].map((key) => new RegExp(`("${key}":-?\\d+)([,}])`, "g"));
const out = createWriteStream(args.out);
for await (const line of createInterface({ input: createReadStream(raw), crlfDelay: Infinity })) {
	const text = patterns.reduce((t, pattern) => t.replace(pattern, "$1.0$2"), line);
	if (!out.write(`${text}\n`)) await once(out, "drain");
}
out.end();
await once(out, "finish");
rmSync(raw);
console.log(`decimal columns: ${[...fractional].join(", ") || "none"}`);
console.log(`${total} features -> ${args.out}`);
