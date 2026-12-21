// Bake a GeoJSON FeatureCollection into an EqualTiles bundle:
//
//   node tools/bake-geojson.mjs --input <features.geojson | features.geojsonl> \
//     --bbox w,s,e,n --orders 11,12,13,14 --out <dir> \
//     [--name <s>] [--description <s>] [--attribution <s>] \
//     [--source-desc <s>] \
//     [--whole-layers building] [--whole-point vertex-mean|centroid]
//
// Each feature carries properties.layer (the MVT layer name);
// all other properties pass through, except properties._orders
// (optional array of orders the feature belongs to — for
// multi-scale inputs where different source scales feed
// different orders). Geometry may be Point, MultiPoint,
// LineString, MultiLineString, Polygon, or MultiPolygon in
// lon/lat. Polygon rings are normalised to outer CCW / hole CW
// in lon/lat by containment depth. Features are cut at cell
// boundaries with the same cell assignment as tools/bake.mjs;
// there is no source-tile stitching here because the input is
// whole features, not buffered tile copies.
//
// Output: face<N>.pmtiles per face, index.json, stats.json —
// the same bundle form tools/verify.mjs checks. Target cells
// with no features are written as valid empty tiles and
// counted in stats.json, so inside-but-empty is
// distinguishable from outside-the-bundle.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { assignToCells, cellsInBbox } from "./cellassign.mjs";
import { encodeMVT } from "./mvt-encode.mjs";
import { writePMTiles } from "./pmtiles-writer.mjs";
import { cellOf } from "../src/hpx-source/healpix.js";

const args = {};
for (let i = 2; i < process.argv.length; i += 2)
	args[process.argv[i].replace(/^--/, "")] = process.argv[i + 1];
if (!args.input || !args.bbox || !args.orders || !args.out) {
	console.error(
		"usage: node tools/bake-geojson.mjs --input <geojson> --bbox w,s,e,n --orders 11,12,13,14 --out <dir>",
	);
	process.exit(1);
}
const BBOX = args.bbox.split(",").map(Number);
const ORDERS = args.orders.split(",").map(Number);
const MIN_ORDER = Math.min(...ORDERS);
const MAX_ORDER = Math.max(...ORDERS);
const OUT = args.out;
const EXTENT = 4096;
// Layers whose polygons are never cut: each goes whole to the cell of its
// representative point (--whole-point vertex-mean | centroid).
const WHOLE_LAYERS = new Set((args["whole-layers"] ?? "").split(",").filter(Boolean));
const WHOLE_POINT = args["whole-point"] ?? "vertex-mean";
mkdirSync(OUT, { recursive: true });

// A `.geojsonl` input has one Feature per line and may be larger than a
// JavaScript string (512 MB); it is read as bytes and split by line.
function readFeatures(path) {
	if (!path.endsWith(".geojsonl")) return JSON.parse(readFileSync(path, "utf8")).features ?? [];
	const buf = readFileSync(path);
	const out = [];
	for (let start = 0; start < buf.length; ) {
		let end = buf.indexOf(10, start);
		if (end < 0) end = buf.length;
		if (end > start) out.push(JSON.parse(buf.toString("utf8", start, end)));
		start = end + 1;
	}
	return out;
}
const features = readFeatures(args.input);

function signedArea(ring) {
	let a = 0;
	for (let i = 0; i < ring.length; i++) {
		const [x1, y1] = ring[i];
		const [x2, y2] = ring[(i + 1) % ring.length];
		a += x1 * y2 - x2 * y1;
	}
	return a / 2;
}
function pointInRing([px, py], ring) {
	let inside = false;
	for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
		const [xi, yi] = ring[i];
		const [xj, yj] = ring[j];
		if (yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi)
			inside = !inside;
	}
	return inside;
}
// Normalise one polygon's rings: outer CCW (positive area in
// lon/lat), holes CW, by containment depth.
function normalisePolygon(rings) {
	const clean = rings
		.map((r) => {
			const out = r.filter(
				(p, i) => i === 0 || p[0] !== r[i - 1][0] || p[1] !== r[i - 1][1],
			);
			if (
				out.length > 1 &&
				out[0][0] === out[out.length - 1][0] &&
				out[0][1] === out[out.length - 1][1]
			)
				out.pop();
			return out;
		})
		.filter((r) => r.length >= 3);
	return clean.map((ring, i) => {
		let depth = 0;
		for (let j = 0; j < clean.length; j++)
			if (j !== i && pointInRing(ring[0], clean[j])) depth++;
		const wantPositive = depth % 2 === 0;
		const area = signedArea(ring);
		return (area > 0) === wantPositive ? ring : [...ring].reverse();
	});
}

function toGeoms(geometry) {
	if (!geometry) return [];
	switch (geometry.type) {
		case "Point":
			return [{ type: "point", coords: [[geometry.coordinates]] }];
		case "MultiPoint":
			return [{ type: "point", coords: geometry.coordinates.map((c) => [c]) }];
		case "LineString":
			return [{ type: "line", coords: [geometry.coordinates] }];
		case "MultiLineString":
			return [{ type: "line", coords: geometry.coordinates }];
		case "Polygon":
			return [{ type: "polygon", coords: normalisePolygon(geometry.coordinates) }];
		case "MultiPolygon":
			return geometry.coordinates.map((poly) => ({
				type: "polygon",
				coords: normalisePolygon(poly),
			}));
		default:
			return [];
	}
}

const stats = { jobs: {}, layersUnion: [] };
const fieldTypes = {};
const tilesByFace = new Map();

for (const order of ORDERS) {
	const targetCells = cellsInBbox(BBOX, order);
	const target = new Set(targetCells);
	const perCell = new Map();
	const layerOrder = [];
	let sourceFeatures = 0;
	let cutErrors = 0;
	for (const feature of features) {
		const props = { ...(feature.properties ?? {}) };
		const layer = props.layer;
		delete props.layer;
		const orders = props._orders;
		delete props._orders;
		if (!layer) continue;
		if (orders && !orders.includes(order)) continue;
		if (!layerOrder.includes(layer)) layerOrder.push(layer);
		if (!fieldTypes[layer]) fieldTypes[layer] = {};
		for (const [k, v] of Object.entries(props))
			if (!(k in fieldTypes[layer]))
				fieldTypes[layer][k] =
					typeof v === "number"
						? "Number"
						: typeof v === "boolean"
							? "Boolean"
							: "String";
		for (const geom of toGeoms(feature.geometry)) {
			sourceFeatures++;
			let assigned;
			try {
				assigned = assignToCells(geom, order, EXTENT, { whole: WHOLE_LAYERS.has(layer) ? WHOLE_POINT : null });
			} catch {
				cutErrors++;
				continue;
			}
			for (const tg of assigned) {
				if (!target.has(tg.npix)) continue;
				let byLayer = perCell.get(tg.npix);
				if (!byLayer) {
					byLayer = new Map();
					perCell.set(tg.npix, byLayer);
				}
				let arr = byLayer.get(layer);
				if (!arr) {
					arr = [];
					byLayer.set(layer, arr);
				}
				arr.push({ type: tg.type, parts: tg.parts, props });
			}
		}
	}
	const sizes = [];
	let jobBytes = 0;
	let emptyCells = 0;
	// Target cells with no features still get a tile (one empty
	// layer), so "inside the bundle, nothing here" is
	// distinguishable from "outside the bundle".
	for (const npix of targetCells)
		if (!perCell.has(npix)) {
			perCell.set(npix, new Map());
			emptyCells++;
		}
	for (const [npix, byLayer] of perCell) {
		const layers = layerOrder
			.filter((l) => byLayer.has(l))
			.map((l) => ({ name: l, extent: EXTENT, features: byLayer.get(l) }));
		if (!layers.length)
			layers.push({ name: layerOrder[0] ?? "empty", extent: EXTENT, features: [] });
		const bytes = encodeMVT(layers);
		if (!bytes.length) continue;
		sizes.push({
			npix,
			raw: bytes.length,
			gzip: gzipSync(bytes, { level: 6 }).length,
		});
		const { face, ix, iy } = cellOf(order, npix);
		if (!tilesByFace.has(face)) tilesByFace.set(face, []);
		tilesByFace.get(face).push({
			z: order,
			x: ix,
			y: iy,
			data: Buffer.from(bytes),
		});
		jobBytes += bytes.length;
	}
	sizes.sort((a, b) => a.raw - b.raw);
	const rawArr = sizes.map((v) => v.raw);
	const gzArr = sizes.map((v) => v.gzip);
	const pct = (arr, p) =>
		arr.length ? arr[Math.min(arr.length - 1, Math.floor(p * arr.length))] : 0;
	stats.jobs[order] = {
		targetCells: targetCells.length,
		bakedTiles: sizes.length,
		emptyCells,
		sourceFeatures,
		cutErrors,
		sizeRaw: {
			min: rawArr[0] ?? 0,
			median: pct(rawArr, 0.5),
			p90: pct(rawArr, 0.9),
			p99: pct(rawArr, 0.99),
			max: rawArr[rawArr.length - 1] ?? 0,
			total: jobBytes,
		},
		sizeGzip: {
			median: pct(gzArr, 0.5),
			max: gzArr[gzArr.length - 1] ?? 0,
			total: gzArr.reduce((a, b) => a + b, 0),
		},
		over512KB: rawArr.filter((v) => v > 524288).length,
		layers: layerOrder,
	};
	for (const l of layerOrder)
		if (!stats.layersUnion.includes(l)) stats.layersUnion.push(l);
	console.log(
		`order ${order}: target ${targetCells.length} cells, baked ${sizes.length}, empty ${emptyCells}, max ${rawArr[rawArr.length - 1] ?? 0} B, layers ${layerOrder.join(",")}`,
	);
}

const facesOut = [];
let totalTiles = 0;
let totalBytes = 0;
for (const [face, tiles] of [...tilesByFace.entries()].sort((a, b) => a[0] - b[0])) {
	const buf = writePMTiles(tiles, {
		minZoom: MIN_ORDER,
		maxZoom: MAX_ORDER,
		bounds: BBOX,
		center: [(BBOX[0] + BBOX[2]) / 2, (BBOX[1] + BBOX[3]) / 2, MAX_ORDER - 1],
		metadata: {
			name: args.name ?? "bvmapet GeoJSON bake",
			description: args.description ?? "",
			attribution: args.attribution ?? "",
			format: "pbf",
			type: "baselayer",
			healpix: { scheme: "healpix-face", face, tileY: "up" },
			vector_layers: stats.layersUnion.map((id) => ({
				id,
				fields: fieldTypes[id] ?? {},
				minzoom: MIN_ORDER,
				maxzoom: MAX_ORDER,
			})),
		},
	});
	writeFileSync(`${OUT}/face${face}.pmtiles`, buf);
	facesOut.push({ face, file: `face${face}.pmtiles`, tiles: tiles.length, bytes: buf.length });
	totalTiles += tiles.length;
	totalBytes += buf.length;
	console.log(`face${face}.pmtiles: ${buf.length} bytes, ${tiles.length} tiles`);
}
writeFileSync(
	`${OUT}/index.json`,
	JSON.stringify(
		{
			made: new Date().toISOString(),
			source: args["source-desc"] ?? `GeoJSON bake, orders ${ORDERS.join("/")}, bbox ${BBOX.join(",")}`,
			layers: stats.layersUnion,
			minOrder: MIN_ORDER,
			maxOrder: MAX_ORDER,
			extent: EXTENT,
			healpix: {
				scheme: "healpix-face",
				face: facesOut.length === 1 ? facesOut[0].face : null,
				tileY: "up",
			},
			faces: facesOut,
			tiles: totalTiles,
			bytes: totalBytes,
		},
		null,
		2,
	) + "\n",
);
writeFileSync(`${OUT}/stats.json`, JSON.stringify(stats, null, 2));
