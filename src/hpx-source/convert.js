// One decoded HEALPix cell -> the same features with every vertex
// converted from face coordinates to longitude/latitude.
//
// Edges that are straight in face coordinates are (very slightly)
// curved on the sphere, so each edge is checked at its midpoint and
// subdivided while the true midpoint deviates from the straight
// lon/lat interpolation by more than the tolerance. The tolerance
// is fixed per order (one quantum of the cell's own extent grid), so
// the conversion of a cell does not depend on which Mercator tile
// asked for it — that is what makes converted cells cacheable across
// zooms. (On the Phase 1 bundle the check in fact never fires: the
// largest measured midpoint deviation over all 42,793 edges was
// 0.0038 m, about 1/29 of the tolerance. See adapter-bench.)
import { hpxTilePointLonLat } from "./healpix.js";

export const EXTENT = 4096;

// Ground size of one extent quantum of a cell at this order, in
// metres (cell characteristic length 6520 km / 2^order, / 4096).
export const cellQuantumMeters = (order) => 6520000 / 2 ** order / EXTENT;

const M_LAT = 111132.92;
const M_LON = 111319.49;

// Split a decoded feature's geometry into parts (rings / lines /
// point groups), tagging each part as a polygon shell or hole by the
// signed area in the raw (y-up) face coordinates — the same rule the
// engine's own decoder uses.
export function featureParts(f) {
	const { coords, ends } = f.geom;
	const parts = [];
	const shells = [];
	let start = 0;
	for (const e of ends) {
		const part = [];
		for (let i = start; i < e; i += 2) part.push([coords[i], coords[i + 1]]);
		let a = 0;
		for (let i = 0; i < part.length; i++) {
			const [x1, y1] = part[i];
			const [x2, y2] = part[(i + 1) % part.length];
			a += x1 * y2 - x2 * y1;
		}
		parts.push(part);
		shells.push(a >= 0);
		start = e;
	}
	return { type: f.type, props: f.props, id: f.id, parts, shells };
}

function subEdge(order, npix, a, b, llA, llB, tolM, depth, out) {
	if (depth < 14) {
		const mx = (a[0] + b[0]) / 2;
		const my = (a[1] + b[1]) / 2;
		const llM = hpxTilePointLonLat(order, npix, mx, my, EXTENT, [0, 0]);
		const dLon = llM[0] - (llA[0] + llB[0]) / 2;
		const dLat = llM[1] - (llA[1] + llB[1]) / 2;
		const dev = Math.hypot(
			dLon * M_LON * Math.cos((llM[1] * Math.PI) / 180),
			dLat * M_LAT,
		);
		if (dev > tolM) {
			subEdge(order, npix, a, [mx, my], llA, llM, tolM, depth + 1, out);
			subEdge(order, npix, [mx, my], b, llM, llB, tolM, depth + 1, out);
			return;
		}
	}
	out.push(llB);
}

// One part (tile-coordinate [x, y] list) -> lon/lat list. Closed
// parts are walked cyclically and returned closed.
function partToLonLat(order, npix, part, closed, tolM) {
	const pts = closed && part.length > 1 ? part.slice(0, -1) : part;
	if (!pts.length) return [];
	const out = [hpxTilePointLonLat(order, npix, pts[0][0], pts[0][1], EXTENT, [0, 0])];
	const lim = closed ? pts.length : pts.length - 1;
	for (let i = 0; i < lim; i++) {
		const a = pts[i];
		const b = pts[(i + 1) % pts.length];
		const llA = hpxTilePointLonLat(order, npix, a[0], a[1], EXTENT, [0, 0]);
		const llB = hpxTilePointLonLat(order, npix, b[0], b[1], EXTENT, [0, 0]);
		if (tolM > 0) subEdge(order, npix, a, b, llA, llB, tolM, 0, out);
		else out.push(llB);
	}
	return out;
}

// decoded: the result of decodeMVT for one cell.
// Returns { layerName: [{ type, props, id, shells, llParts }] }.
export function convertCell(decoded, order, npix) {
	const tolM = cellQuantumMeters(order);
	const out = {};
	for (const [lname, lt] of Object.entries(decoded)) {
		const arr = [];
		for (const f of lt.features) {
			const fp = featureParts(f);
			const llParts = fp.parts.map((part) =>
				partToLonLat(order, npix, part, fp.type === "Polygon", tolM),
			);
			arr.push({
				type: fp.type,
				props: fp.props,
				id: fp.id,
				shells: fp.shells,
				llParts,
			});
		}
		if (arr.length) out[lname] = arr;
	}
	return out;
}
