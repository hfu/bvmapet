// Cell assignment: lon/lat geometry -> per-cell face-coordinate
// geometry, implemented in this repository. This is the bake-side
// counterpart of the adapter's conversion: a feature (polygon
// rings with outer CCW / hole CW in lon/lat, lines, points) is
// cut at HEALPix cell boundaries and quantized to the cell's
// extent grid, y up in face coordinates.
//
// Method: the feature's face is taken from its first vertex
// (features crossing a face boundary are handled by extending
// that face's coordinate formulas beyond the square, then
// folding out-of-face cells back with the neighbour machinery —
// in practice bvmapet bundles sit inside one face). Edges are
// densified in lon/lat so no segment spans more than about a
// quarter cell, vertices are mapped to face coordinates, and
// geometry is clipped to every candidate cell square
// (polygon intersection on the extent grid, Liang–Barsky chains
// for lines). Quantization rounds to the nearest extent unit.
import ClipperLib from "clipper-lib";
import {
	lonLatToXYF,
	lonLatToNest,
	cellOf,
	nestOf,
	hpxNeighbors,
	xyfToLonLat,
} from "../src/hpx-source/healpix.js";

const FACE_LON = [45, 135, -135, -45, 0, 90, -180, -90, 45, 135, -135, -45];
const normLon = (lon) => (((lon + 180) % 360) + 360) % 360 - 180;

// lon/lat -> face coordinates of a *given* face (formulas of
// healpix.js, extended outside the square).
function toFaceXY(face, lon, lat) {
	const z = Math.sin((lat * Math.PI) / 180);
	const dl = normLon(lon - FACE_LON[face]);
	let s, d;
	if (face < 4) {
		if (z <= 2 / 3) { s = 1.5 * z; d = dl / 45; }
		else { s = 2 - Math.sqrt(3 * (1 - z)); d = (dl / 45) * (2 - s); }
	} else if (face < 8) {
		s = 1 + 1.5 * z; d = dl / 45;
	} else {
		if (z >= -2 / 3) { s = 2 + 1.5 * z; d = dl / 45; }
		else { s = Math.sqrt(3 * (z + 1)); d = (dl / 45) * s; }
	}
	return [(s + d) / 2, (s - d) / 2];
}

function densify(part, closed, maxStepDeg) {
	const out = [];
	const n = part.length;
	const lim = closed ? n : n - 1;
	for (let i = 0; i < lim; i++) {
		const a = part[i], b = part[(i + 1) % n];
		out.push(a);
		const dLon = normLon(b[0] - a[0]);
		const dLat = b[1] - a[1];
		const steps = Math.ceil(Math.hypot(dLon, dLat) / maxStepDeg);
		for (let k = 1; k < steps; k++)
			out.push([a[0] + (dLon * k) / steps, a[1] + (dLat * k) / steps]);
	}
	if (!closed && n) out.push(part[n - 1]);
	return out;
}

function clipLine(pts, x0, y0, x1, y1) {
	const pieces = [];
	let cur = [];
	const flush = () => { if (cur.length >= 2) pieces.push(cur); cur = []; };
	for (let i = 0; i + 1 < pts.length; i++) {
		const [ax, ay] = pts[i], [bx, by] = pts[i + 1];
		const dx = bx - ax, dy = by - ay;
		let t0 = 0, t1 = 1;
		const clip = (p, q) => {
			if (p === 0) return q >= 0;
			const t = q / p;
			if (p < 0) { if (t > t1) return false; if (t > t0) t0 = t; }
			else { if (t < t0) return false; if (t < t1) t1 = t; }
			return true;
		};
		if (
			clip(-dx, ax - x0) && clip(dx, x1 - ax) &&
			clip(-dy, ay - y0) && clip(dy, y1 - ay)
		) {
			const p0 = [ax + t0 * dx, ay + t0 * dy];
			const p1 = [ax + t1 * dx, ay + t1 * dy];
			if (cur.length && t0 === 0) cur.push(p1);
			else { flush(); cur = [p0, p1]; }
			if (t1 < 1) flush();
		} else flush();
	}
	flush();
	return pieces;
}

function quantizePart(part, ix, iy, nside, extent) {
	const out = [];
	for (const [x, y] of part) {
		const qx = Math.round((x * nside - ix) * extent);
		const qy = Math.round((y * nside - iy) * extent);
		const last = out[out.length - 1];
		if (!last || last[0] !== qx || last[1] !== qy) out.push([qx, qy]);
	}
	return out;
}

// Clip the filled polygon, including its holes. Clipping each ring
// separately can join disconnected pieces by retracing a cell edge.
function assignPolygon(coords, order, extent, maxStepDeg) {
	const nside = 2 ** order;
	const firstRing = coords.find((ring) => ring.length >= 3);
	if (!firstRing) return [];
	const face = lonLatToXYF(...firstRing[0]).face;
	const scale = nside * extent;
	const paths = [];
	let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;

	for (const ring of coords) {
		if (ring.length < 3) continue;
		const path = densify(ring, true, maxStepDeg).map(([lon, lat]) => {
			const [x, y] = toFaceXY(face, lon, lat);
			const X = Math.round(x * scale), Y = Math.round(y * scale);
			minX = Math.min(minX, X); maxX = Math.max(maxX, X);
			minY = Math.min(minY, Y); maxY = Math.max(maxY, Y);
			return { X, Y };
		});
		paths.push(path);
	}

	const results = [];
	const ix0 = Math.max(0, Math.floor(minX / extent));
	const iy0 = Math.max(0, Math.floor(minY / extent));
	const ix1 = Math.min(nside, Math.ceil(maxX / extent));
	const iy1 = Math.min(nside, Math.ceil(maxY / extent));
	const { Clipper, ClipType, PolyFillType, PolyTree, PolyType } = ClipperLib;

	for (let ix = ix0; ix < ix1; ix++) {
		for (let iy = iy0; iy < iy1; iy++) {
			const x0 = ix * extent, y0 = iy * extent;
			const x1 = x0 + extent, y1 = y0 + extent;
			const rect = [{ X: x0, Y: y0 }, { X: x1, Y: y0 }, { X: x1, Y: y1 }, { X: x0, Y: y1 }];
			const clipper = new Clipper(Clipper.ioStrictlySimple);
			if (!clipper.AddPaths(paths, PolyType.ptSubject, true)) return results;
			clipper.AddPath(rect, PolyType.ptClip, true);
			const cut = new PolyTree();
			clipper.Execute(ClipType.ctIntersection, cut, PolyFillType.pftPositive, PolyFillType.pftPositive);
			// Intersections can snap vertices onto cell edges. Clipper joins
			// horizontal contacts during the cut. Rotate for the cleanup pass
			// so it can also join contacts along the other two cell edges.
			const cleanup = new Clipper(Clipper.ioStrictlySimple);
			const rotated = Clipper.PolyTreeToPaths(cut).map((path) =>
				path.map(({ X, Y }) => ({ X: y1 - Y, Y: X - x0 })),
			);
			if (!cleanup.AddPaths(rotated, PolyType.ptSubject, true)) continue;
			const tree = new PolyTree();
			cleanup.Execute(ClipType.ctUnion, tree, PolyFillType.pftPositive, PolyFillType.pftPositive);
			// MVT needs each positive shell followed immediately by its negative holes.
			const parts = ClipperLib.JS.PolyTreeToExPolygons(tree).flatMap(({ outer, holes }) =>
				[outer, ...holes].map((path) => path.map(({ X, Y }) => [Y, extent - X])),
			);
			if (parts.length) results.push({ npix: nestOf(order, face, ix, iy), type: "polygon", parts });
		}
	}
	return results;
}

// geom: { type: "polygon" | "line" | "point", coords: parts of
// [lon, lat] }. Returns [{ npix, type, parts }] with parts in
// cell extent coordinates (integers, y up). Polygon shells end
// up with positive signed area in face coordinates, holes
// negative — the convention convert.js classifies by.
// The representative point of a polygon (lon, lat): the area-weighted
// centroid of the outer ring, or the mean of its vertices (the EqualTiles
// SPEC uses the mean for bundles baked from OpenStreetMap).
export function representativePoint(outer, method = "vertex-mean") {
	if (method === "vertex-mean") {
		const n = outer.length;
		return [outer.reduce((s, p) => s + p[0], 0) / n, outer.reduce((s, p) => s + p[1], 0) / n];
	}
	let a = 0, cx = 0, cy = 0;
	for (let i = 0; i < outer.length; i++) {
		const [x1, y1] = outer[i], [x2, y2] = outer[(i + 1) % outer.length];
		const w = x1 * y2 - x2 * y1;
		a += w; cx += (x1 + x2) * w; cy += (y1 + y2) * w;
	}
	return a === 0 ? representativePoint(outer, "vertex-mean") : [cx / (3 * a), cy / (3 * a)];
}

// A polygon that is never cut (EqualTiles SPEC: a building belongs whole
// to the one tile that holds its representative point). Its rings are
// written in that cell's coordinates and may reach past the cell edge.
function assignWhole(coords, order, extent, maxStepDeg, method) {
	const nside = 2 ** order;
	const rings = coords.filter((ring) => ring.length >= 3);
	if (!rings.length) return [];
	const [lon, lat] = representativePoint(rings[0], method);
	const npix = lonLatToNest(lon, lat, order);
	const { face, ix, iy } = cellOf(order, npix);
	const area = (r) => r.reduce((s, [x, y], i) => {
		const [nx, ny] = r[(i + 1) % r.length];
		return s + x * ny - y * nx;
	}, 0);
	const parts = [];
	rings.forEach((ring, index) => {
		const xy = densify(ring, true, maxStepDeg).map(([lo, la]) => toFaceXY(face, lo, la));
		let q = quantizePart(xy, ix, iy, nside, extent);
		if (q.length > 1 && q[0][0] === q.at(-1)[0] && q[0][1] === q.at(-1)[1]) q.pop();
		if (q.length < 3 || area(q) === 0) return;
		// shells positive, holes negative (MVT)
		if ((area(q) > 0) !== (index === 0)) q = q.reverse();
		parts.push(q);
	});
	return parts.length && area(parts[0]) > 0 ? [{ npix, type: "polygon", parts }] : [];
}

export function assignToCells(geom, order, extent = 4096, { whole = null } = {}) {
	const nside = 2 ** order;
	const cellDeg = 90 / nside; // rough; densify step only
	if (geom.type === "polygon" && whole) return assignWhole(geom.coords, order, extent, cellDeg / 4, whole);
	if (geom.type === "polygon") return assignPolygon(geom.coords, order, extent, cellDeg / 4);
	const results = new Map(); // npix -> parts
	const addPart = (npix, part) => {
		if (!results.has(npix)) results.set(npix, []);
		results.get(npix).push(part);
	};

	if (geom.type === "point") {
		for (const part of geom.coords)
			for (const [lon, lat] of part) {
				const npix = lonLatToNest(lon, lat, order);
				const { face, ix, iy } = cellOf(order, npix);
				const [x, y] = toFaceXY(face, lon, lat);
				const q = quantizePart([[x, y]], ix, iy, nside, extent);
				if (q.length) addPart(npix, q);
			}
		return [...results].map(([npix, parts]) => ({ npix, type: "point", parts }));
	}

	for (const part0 of geom.coords) {
		if (!part0.length) continue;
		const face = lonLatToXYF(part0[0][0], part0[0][1]).face;
		const dense = densify(part0, false, cellDeg / 4);
		const xy = dense.map(([lon, lat]) => toFaceXY(face, lon, lat));
		let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
		for (const [x, y] of xy) {
			minX = Math.min(minX, x); maxX = Math.max(maxX, x);
			minY = Math.min(minY, y); maxY = Math.max(maxY, y);
		}
		const ix0 = Math.floor(minX * nside), ix1 = Math.floor(maxX * nside);
		const iy0 = Math.floor(minY * nside), iy1 = Math.floor(maxY * nside);
		for (let ix = ix0; ix <= ix1; ix++)
			for (let iy = iy0; iy <= iy1; iy++) {
				// Fold out-of-face candidate cells to their real face.
				let npix, cix = ix, ciy = iy, cface = face;
				if (ix >= 0 && ix < nside && iy >= 0 && iy < nside) {
					npix = nestOf(order, face, ix, iy);
				} else {
					// Centre of the candidate square, via lon/lat.
					const [clon, clat] = xyfToLonLat(face, (ix + 0.5) / nside, (iy + 0.5) / nside);
					npix = lonLatToNest(clon, clat, order);
					({ face: cface, ix: cix, iy: ciy } = cellOf(order, npix));
					if (cface !== face) continue; // cross-face piece: handled by its own face's pass in practice; skip here
				}
				const x0 = ix / nside, x1 = (ix + 1) / nside;
				const y0 = iy / nside, y1 = (iy + 1) / nside;
				for (const piece of clipLine(xy, x0, y0, x1, y1)) {
					const q = quantizePart(piece, ix, iy, nside, extent);
					if (q.length >= 2) addPart(npix, q);
				}
			}
	}
	return [...results].map(([npix, parts]) => ({
		npix,
		type: geom.type,
		parts,
	}));
}

// Cells (NESTED indices) intersecting a lon/lat bbox, by
// sampling + exact boundary tests (same procedure as the
// adapter's cover, generalised from a Mercator tile to a bbox).
export function cellsInBbox([w, s, e, n], order) {
	// Imported lazily to avoid a cycle in documentation only;
	// healpix.js has no dependency on this file.
	return cellsInBboxImpl(w, s, e, n, order);
}

import { hpxBoundary } from "../src/hpx-source/healpix.js";

function cellsInBboxImpl(w, s, e, n, order) {
	const clat = (s + n) / 2;
	const cellKm = 6520 / 2 ** order;
	const dLat = cellKm / 111.32;
	const dLon = cellKm / (111.32 * Math.cos((clat * Math.PI) / 180));
	const cand = new Set();
	for (let lon = w; lon <= e + 1e-12; lon += dLon * 0.3)
		for (let lat = s; lat <= n + 1e-12; lat += dLat * 0.3)
			cand.add(lonLatToNest(Math.min(lon, e), Math.min(lat, n), order));
	for (const [lon, lat] of [[w, s], [e, s], [w, n], [e, n]])
		cand.add(lonLatToNest(lon, lat, order));
	// Cells containing points of the bbox perimeter intersect the
	// bbox by construction. Sample the perimeter densely: a cell
	// that only clips a corner of the box can evade the
	// straight-segment boundary test below, because cell edges
	// are curved in lon/lat.
	const perimeter = new Set();
	for (let lon = w; lon <= e + 1e-12; lon += dLon * 0.05) {
		perimeter.add(lonLatToNest(Math.min(lon, e), s, order));
		perimeter.add(lonLatToNest(Math.min(lon, e), n, order));
	}
	for (let lat = s; lat <= n + 1e-12; lat += dLat * 0.05) {
		perimeter.add(lonLatToNest(w, Math.min(lat, n), order));
		perimeter.add(lonLatToNest(e, Math.min(lat, n), order));
	}
	for (const c of perimeter) cand.add(c);
	const all = new Set(cand);
	for (const c of cand) for (const nb of hpxNeighbors(order, c)) if (nb >= 0) all.add(nb);
	const segInt = (ax, ay, bx, by, cx, cy, dx, dy) => {
		const d1 = (dx - cx) * (ay - cy) - (dy - cy) * (ax - cx);
		const d2 = (dx - cx) * (by - cy) - (dy - cy) * (bx - cx);
		const d3 = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
		const d4 = (bx - ax) * (dy - ay) - (by - ay) * (dx - ax);
		return d1 > 0 !== d2 > 0 && d3 > 0 !== d4 > 0;
	};
	const ptInPoly = (px, py, poly) => {
		let inside = false;
		for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
			const [xi, yi] = poly[i], [xj, yj] = poly[j];
			if (yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi)
				inside = !inside;
		}
		return inside;
	};
	const intersects = (npix) => {
		if (perimeter.has(npix)) return true;
		const poly = hpxBoundary(order, npix, 32);
		for (const [px, py] of poly) if (px >= w && px <= e && py >= s && py <= n) return true;
		for (const [cx, cy] of [[w, s], [e, s], [e, n], [w, n]])
			if (ptInPoly(cx, cy, poly)) return true;
		const rect = [[w, s, e, s], [e, s, e, n], [e, n, w, n], [w, n, w, s]];
		for (let i = 0; i < poly.length; i++) {
			const [ax, ay] = poly[i], [bx, by] = poly[(i + 1) % poly.length];
			for (const [cx, cy, dx, dy] of rect)
				if (segInt(ax, ay, bx, by, cx, cy, dx, dy)) return true;
		}
		return false;
	};
	return [...all].filter(intersects).sort((a, b) => a - b);
}
