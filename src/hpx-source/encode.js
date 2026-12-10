// Converted cells (features in lon/lat) -> one Web-Mercator z/x/y
// vector tile: project into the tile's coordinate frame, clip to the
// tile plus a buffer, quantize to integers, fix ring winding to the
// MVT convention, and encode with vt-pbf.
//
// The winding convention (verified against the original bvmap
// z/x/y tiles, which render correctly in MapLibre): in tile
// coordinates, shells have NEGATIVE vtArea as computed below —
// equivalently positive signed area in MapLibre's classifyRings
// formula (MapLibre's signedArea is the negation of vtArea) — and
// holes have positive vtArea. Projecting lon/lat into the y-down
// tile frame flips the orientation the face-coordinate source
// carries, so shells arrive here with positive vtArea and must be
// reversed. Getting this backwards leaves 2D fill looking fine
// (classifyRings groups rings relative to the first ring, and
// earcut is orientation-tolerant) but inverts the wall normals
// that FillExtrusionBucket derives from the traversal direction,
// which shows up as broken fill-extrusion walls and roofs.
//
// The clipping and winding code is the benchmark's, unchanged in
// behaviour (adapter-bench verified its output vertex-for-vertex
// against direct projection: 130,579 sampled vertices, distance 0).
import vtpbf from "vt-pbf";
import { EXTENT } from "./convert.js";

export const BUFFER = 64;

const project = (lon, lat, z, x, y, out) => {
	const n = 2 ** z;
	const r = (lat * Math.PI) / 180;
	out[0] = ((lon + 180) / 360) * n - x;
	out[0] *= EXTENT;
	out[1] =
		(((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * n - y) *
		EXTENT;
};

const B0 = -BUFFER;
const B1 = EXTENT + BUFFER;

function clipSegment(x1, y1, x2, y2) {
	let t0 = 0;
	let t1 = 1;
	const dx = x2 - x1;
	const dy = y2 - y1;
	const p = [-dx, dx, -dy, dy];
	const q = [x1 - B0, B1 - x1, y1 - B0, B1 - y1];
	for (let i = 0; i < 4; i++) {
		if (p[i] === 0) {
			if (q[i] < 0) return null;
		} else {
			const t = q[i] / p[i];
			if (p[i] < 0) {
				if (t > t1) return null;
				if (t > t0) t0 = t;
			} else {
				if (t < t0) return null;
				if (t < t1) t1 = t;
			}
		}
	}
	return [x1 + t0 * dx, y1 + t0 * dy, x1 + t1 * dx, y1 + t1 * dy];
}

function clipLinePart(pts) {
	const parts = [];
	let cur = null;
	for (let i = 0; i + 1 < pts.length; i++) {
		const c = clipSegment(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1]);
		if (!c) {
			cur = null;
			continue;
		}
		const a = [c[0], c[1]];
		const b = [c[2], c[3]];
		if (
			cur &&
			Math.abs(cur[cur.length - 1][0] - a[0]) < 1e-9 &&
			Math.abs(cur[cur.length - 1][1] - a[1]) < 1e-9
		)
			cur.push(b);
		else {
			cur = [a, b];
			parts.push(cur);
		}
	}
	return parts;
}

function clipRing(pts) {
	// pts is an open ring. Sutherland–Hodgman against the buffered box.
	let poly = pts;
	const edges = [
		(p) => p[0] >= B0,
		(a, b) => {
			const t = (B0 - a[0]) / (b[0] - a[0]);
			return [B0, a[1] + t * (b[1] - a[1])];
		},
		(p) => p[0] <= B1,
		(a, b) => {
			const t = (B1 - a[0]) / (b[0] - a[0]);
			return [B1, a[1] + t * (b[1] - a[1])];
		},
		(p) => p[1] >= B0,
		(a, b) => {
			const t = (B0 - a[1]) / (b[1] - a[1]);
			return [a[0] + t * (b[0] - a[0]), B0];
		},
		(p) => p[1] <= B1,
		(a, b) => {
			const t = (B1 - a[1]) / (b[1] - a[1]);
			return [a[0] + t * (b[0] - a[0]), B1];
		},
	];
	for (let e = 0; e < 4; e += 2) {
		const inside = edges[e];
		const inter = edges[e + 1];
		const inp = poly;
		poly = [];
		if (!inp.length) break;
		let prev = inp[inp.length - 1];
		let pin = inside(prev);
		for (const cur of inp) {
			const cin = inside(cur);
			if (cin) {
				if (!pin) poly.push(inter(prev, cur));
				poly.push(cur);
			} else if (pin) poly.push(inter(prev, cur));
			prev = cur;
			pin = cin;
		}
	}
	return poly;
}

const vtArea = (ring) => {
	let a = 0;
	for (let i = 0; i < ring.length; i++) {
		const [x1, y1] = ring[i];
		const [x2, y2] = ring[(i + 1) % ring.length];
		a += (x2 - x1) * (y2 + y1);
	}
	return a;
};

function quantizePart(pts) {
	const out = [];
	for (const [x, y] of pts) {
		const qx = Math.round(x);
		const qy = Math.round(y);
		const l = out[out.length - 1];
		if (!l || l[0] !== qx || l[1] !== qy) out.push([qx, qy]);
	}
	return out;
}

// convertedList: array of convertCell results (one per covering
// cell). Returns { layerName: [vt-pbf-ready features] }.
export function projectClip(convertedList, z, x, y) {
	const layers = {};
	const tmp = [0, 0];
	for (const converted of convertedList) {
		for (const [lname, feats] of Object.entries(converted)) {
			let lf = layers[lname];
			if (!lf) lf = layers[lname] = [];
			for (const f of feats) {
				if (f.type === "Point") {
					const pts = [];
					for (const part of f.llParts)
						for (const [lon, lat] of part) {
							project(lon, lat, z, x, y, tmp);
							if (tmp[0] >= B0 && tmp[0] <= B1 && tmp[1] >= B0 && tmp[1] <= B1)
								pts.push([Math.round(tmp[0]), Math.round(tmp[1])]);
						}
					if (pts.length)
						lf.push({
							type: 1,
							geometry: pts,
							tags: f.props ?? {},
							...(f.id !== undefined ? { id: f.id } : {}),
						});
				} else if (f.type === "LineString") {
					const parts = [];
					for (const part of f.llParts) {
						const pr = part.map(([lon, lat]) => {
							project(lon, lat, z, x, y, tmp);
							return [tmp[0], tmp[1]];
						});
						for (const cp of clipLinePart(pr)) {
							const q = quantizePart(cp);
							if (q.length >= 2) parts.push(q);
						}
					}
					if (parts.length)
						lf.push({
							type: 2,
							geometry: parts,
							tags: f.props ?? {},
							...(f.id !== undefined ? { id: f.id } : {}),
						});
				} else {
					// Polygon
					const rings = [];
					f.llParts.forEach((part, pi) => {
						const open =
							part.length > 1 &&
							part[0][0] === part[part.length - 1][0] &&
							part[0][1] === part[part.length - 1][1]
								? part.slice(0, -1)
								: part;
						const pr = open.map(([lon, lat]) => {
							project(lon, lat, z, x, y, tmp);
							return [tmp[0], tmp[1]];
						});
						const q = quantizePart(clipRing(pr));
						if (q.length >= 3) {
							let a = vtArea(q);
							if (a === 0) return;
							const isShell = f.shells[pi];
							// MVT convention: shells vtArea < 0, holes
							// vtArea > 0 (see the header note).
							if ((isShell && a > 0) || (!isShell && a < 0)) q.reverse();
							q.push(q[0]); // close
							rings.push(q);
						}
					});
					if (rings.length)
						lf.push({
							type: 3,
							geometry: rings,
							tags: f.props ?? {},
							...(f.id !== undefined ? { id: f.id } : {}),
						});
				}
			}
		}
	}
	for (const k of Object.keys(layers)) if (!layers[k].length) delete layers[k];
	return layers;
}

// Layers (projectClip output) -> MVT bytes (Uint8Array).
export function encodeLayers(layers) {
	const wrapped = {};
	for (const [k, v] of Object.entries(layers)) wrapped[k] = { features: v };
	return vtpbf.fromGeojsonVt(wrapped, { version: 2, extent: EXTENT });
}
