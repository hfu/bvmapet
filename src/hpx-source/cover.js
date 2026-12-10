// Which HEALPix cells (NESTED, at a given order) intersect a
// Web-Mercator z/x/y tile? Sampling + exact polygon tests, the same
// procedure the adapter benchmark (adapter-bench/bench.mjs) used:
// gather candidate cells on a grid finer than a cell, add their
// neighbours, then keep only cells whose boundary polygon (sampled
// at 8 subdivisions per edge) truly intersects the tile rectangle.
import { lonLatToNest, hpxBoundary, hpxNeighbors } from "./healpix.js";

// [west, south, east, north] of a z/x/y tile, in degrees.
export function tileRect(z, x, y) {
	const n = 2 ** z;
	const latOf = (ty) =>
		(Math.atan(Math.sinh(Math.PI * (1 - (2 * ty) / n))) * 180) / Math.PI;
	return [(x / n) * 360 - 180, latOf(y + 1), ((x + 1) / n) * 360 - 180, latOf(y)];
}

function segInt(ax, ay, bx, by, cx, cy, dx, dy) {
	const d1 = (dx - cx) * (ay - cy) - (dy - cy) * (ax - cx);
	const d2 = (dx - cx) * (by - cy) - (dy - cy) * (bx - cx);
	const d3 = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
	const d4 = (bx - ax) * (dy - ay) - (by - ay) * (dx - ax);
	return d1 > 0 !== d2 > 0 && d3 > 0 !== d4 > 0;
}

function ptInPoly(px, py, poly) {
	let inside = false;
	for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
		const [xi, yi] = poly[i];
		const [xj, yj] = poly[j];
		if (yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi)
			inside = !inside;
	}
	return inside;
}

function cellIntersectsRect(order, npix, [w, s, e, n]) {
	const poly = hpxBoundary(order, npix, 8);
	for (const [px, py] of poly) if (px >= w && px <= e && py >= s && py <= n) return true;
	for (const [cx, cy] of [
		[w, s],
		[e, s],
		[e, n],
		[w, n],
	])
		if (ptInPoly(cx, cy, poly)) return true;
	const rectEdges = [
		[w, s, e, s],
		[e, s, e, n],
		[e, n, w, n],
		[w, n, w, s],
	];
	for (let i = 0; i < poly.length; i++) {
		const [ax, ay] = poly[i];
		const [bx, by] = poly[(i + 1) % poly.length];
		for (const [cx, cy, dx, dy] of rectEdges)
			if (segInt(ax, ay, bx, by, cx, cy, dx, dy)) return true;
	}
	return false;
}

// Sorted NESTED indices of the cells at `order` intersecting tile z/x/y.
export function coverCells(z, x, y, order) {
	const [w, s, e, n] = tileRect(z, x, y);
	const clat = (s + n) / 2;
	const cellKm = 6520 / 2 ** order;
	const dLat = cellKm / 111.32;
	const dLon = cellKm / (111.32 * Math.cos((clat * Math.PI) / 180));
	const cand = new Set();
	for (let lon = w; lon <= e + 1e-12; lon += dLon * 0.3)
		for (let lat = s; lat <= n + 1e-12; lat += dLat * 0.3)
			cand.add(lonLatToNest(Math.min(lon, e), Math.min(lat, n), order));
	cand.add(lonLatToNest(w, s, order));
	cand.add(lonLatToNest(e, s, order));
	cand.add(lonLatToNest(w, n, order));
	cand.add(lonLatToNest(e, n, order));
	const all = new Set(cand);
	for (const c of cand) for (const nb of hpxNeighbors(order, c)) all.add(nb);
	return [...all]
		.filter((c) => cellIntersectsRect(order, c, [w, s, e, n]))
		.sort((a, b) => a - b);
}
