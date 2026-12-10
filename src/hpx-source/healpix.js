// HEALPix NESTED math, implemented in this repository from the
// published HEALPix geometry (Górski et al. 2005): 12 base faces
// (0–3 north polar, 4–7 equatorial, 8–11 south polar), face
// coordinates (x, y) in [0, 1]² with x running from the south
// corner toward the east corner and y from the south corner
// toward the west corner (equatorial faces: south corner is
// (0, 0); south polar faces: the pole is (0, 0) and the equator
// corner is (1, 1)). This replaces the earlier borrow of
// @ortho-earth/core's dist files, so the adapter is an
// independent reader: nothing here is derived from that code,
// only the same published scheme (healpy-compatible NESTED
// numbering: lonLatToNest = healpy.ang2pix(nest=True,
// lonlat=True), verified against the previous implementation
// over the full sphere and the production bundle).
//
// Geometry, per face kind, with s = x + y, d = x − y and Lc the
// face-centre longitude:
//   equatorial:      z = (2/3)(s − 1),        lon = Lc + 45°·d
//   north, s ≤ 1:    z = (2/3)s,              lon = Lc + 45°·d
//   north, s > 1:    z = 1 − (2 − s)²/3,      lon = Lc + 45°·d/(2 − s)
//   south, s ≥ 1:    z = (2/3)(s − 2),        lon = Lc + 45°·d
//   south, s < 1:    z = −1 + s²/3,           lon = Lc + 45°·d/s
// (z = sin(latitude); the s ≷ 1 branches are the Collignon
// polar caps, the rest is the cylindrical equal-area belt.)

const FACE_LON = [45, 135, -135, -45, 0, 90, -180, -90, 45, 135, -135, -45];

const normLon = (lon) => {
	const l = (((lon + 180) % 360) + 360) % 360 - 180;
	return l === 180 ? -180 : l;
};
const deltaLon = (lon, centre) => normLon(lon - centre);

// Face coordinates -> [lon, lat] degrees.
export function xyfToLonLat(face, x, y, out = [0, 0]) {
	const s = x + y;
	const d = x - y;
	let z, lon;
	if (face < 4) {
		if (s <= 1) {
			z = (2 / 3) * s;
			lon = FACE_LON[face] + 45 * d;
		} else {
			z = 1 - ((2 - s) * (2 - s)) / 3;
			lon = s === 2 ? FACE_LON[face] : FACE_LON[face] + (45 * d) / (2 - s);
		}
	} else if (face < 8) {
		z = (2 / 3) * (s - 1);
		lon = FACE_LON[face] + 45 * d;
	} else {
		if (s >= 1) {
			z = (2 / 3) * (s - 2);
			lon = FACE_LON[face] + 45 * d;
		} else {
			z = -1 + (s * s) / 3;
			lon = s === 0 ? FACE_LON[face] : FACE_LON[face] + (45 * d) / s;
		}
	}
	out[0] = Math.abs(z) >= 1 ? 0 : normLon(lon);
	out[1] = (Math.asin(Math.max(-1, Math.min(1, z))) * 180) / Math.PI;
	return out;
}

// [lon, lat] degrees -> { face, x, y } face coordinates.
export function lonLatToXYF(lon, lat) {
	const z = Math.sin((lat * Math.PI) / 180);
	const h = (((lon % 360) + 360) % 360) / 90; // [0, 4)
	const candidates = [];
	if (z >= 0) candidates.push(Math.floor(h) % 4);
	else candidates.push(8 + (Math.floor(h) % 4));
	candidates.push(4 + (Math.round(h) % 4));
	for (const face of candidates) {
		const dl = deltaLon(lon, FACE_LON[face]);
		let s, d;
		if (face < 4) {
			if (z <= 2 / 3) {
				s = 1.5 * z;
				d = dl / 45;
			} else {
				s = 2 - Math.sqrt(3 * (1 - z));
				d = (dl / 45) * (2 - s);
			}
		} else if (face < 8) {
			s = 1 + 1.5 * z;
			d = dl / 45;
		} else {
			if (z >= -2 / 3) {
				s = 2 + 1.5 * z;
				d = dl / 45;
			} else {
				s = Math.sqrt(3 * (z + 1));
				d = (dl / 45) * s;
			}
		}
		const x = (s + d) / 2;
		const y = (s - d) / 2;
		if (x >= -1e-12 && x <= 1 + 1e-12 && y >= -1e-12 && y <= 1 + 1e-12)
			return {
				face,
				x: Math.min(1, Math.max(0, x)),
				y: Math.min(1, Math.max(0, y)),
			};
	}
	// Numerical edge (poles): fall back to the polar face.
	const face = z >= 0 ? Math.floor(h) % 4 : 8 + (Math.floor(h) % 4);
	return { face, x: face < 4 ? 1 : 0, y: face < 4 ? 1 : 0 };
}

function interleave(ix, iy) {
	let r = 0;
	for (let i = 0; ix >> i || iy >> i; i++)
		r += ((ix >> i) & 1) * 2 ** (2 * i) + ((iy >> i) & 1) * 2 ** (2 * i + 1);
	return r;
}
function deinterleave(n) {
	let ix = 0, iy = 0;
	for (let i = 0; 2 ** (2 * i) <= n; i++) {
		if (Math.floor(n / 2 ** (2 * i)) % 2) ix |= 1 << i;
		if (Math.floor(n / 2 ** (2 * i + 1)) % 2) iy |= 1 << i;
	}
	return [ix, iy];
}

export const nestOf = (order, face, ix, iy) =>
	face * 4 ** order + interleave(ix, iy);

export function cellOf(order, npix, out = { face: 0, ix: 0, iy: 0 }) {
	const per = 4 ** order;
	out.face = Math.floor(npix / per);
	[out.ix, out.iy] = deinterleave(npix - out.face * per);
	return out;
}

export function lonLatToNest(lon, lat, order) {
	const { face, x, y } = lonLatToXYF(lon, lat);
	const nside = 2 ** order;
	// The 1e-9 nudge makes exact cell-boundary points land in
	// the higher cell despite floating-point rounding in the
	// face-coordinate computation (matching healpy convention).
	const ix = Math.min(nside - 1, Math.floor(x * nside + 1e-9));
	const iy = Math.min(nside - 1, Math.floor(y * nside + 1e-9));
	return nestOf(order, face, ix, iy);
}

// A point in a cell's tile coordinates (extent grid, y up in
// face coordinates) -> [lon, lat].
export function hpxTilePointLonLat(order, npix, x, y, extent = 4096, out = [0, 0]) {
	const { face, ix, iy } = cellOf(order, npix);
	const nside = 2 ** order;
	return xyfToLonLat(face, (ix + x / extent) / nside, (iy + y / extent) / nside, out);
}

// Boundary polygon of a cell as [lon, lat] points, starting at
// the (0, 0) corner and walking the four edges with `step`
// subdivisions per edge (4*step points, not closed).
export function hpxBoundary(order, npix, step = 1) {
	const { face, ix, iy } = cellOf(order, npix);
	const nside = 2 ** order;
	const pts = [];
	const edge = (x0, y0, x1, y1) => {
		for (let i = 0; i < step; i++)
			pts.push(
				xyfToLonLat(
					face,
					(ix + x0 + ((x1 - x0) * i) / step) / nside,
					(iy + y0 + ((y1 - y0) * i) / step) / nside,
				),
			);
	};
	edge(0, 0, 1, 0);
	edge(1, 0, 1, 1);
	edge(1, 1, 0, 1);
	edge(0, 1, 0, 0);
	return pts;
}

// --- Neighbours -------------------------------------------------
// Face-edge adjacency derived from the corner geometry: two
// faces share an edge when both endpoints coincide. A point in
// extended face coordinates (outside [0, 1]²) is folded into the
// neighbouring face by reflecting across the shared edge in the
// face-square plane; repeating handles corner diagonals. The
// diagonal across a vertex where only three faces meet (the
// z = ±2/3 vertices) has no neighbour in HEALPix convention
// and is reported as -1.

const CORNERS = [];
for (let f = 0; f < 12; f++)
	CORNERS.push([
		xyfToLonLat(f, 0, 0),
		xyfToLonLat(f, 1, 0),
		xyfToLonLat(f, 1, 1),
		xyfToLonLat(f, 0, 1),
	]);
// Edge e runs CORNERS[e] -> CORNERS[(e+1)%4]:
//   0: y=0, 1: x=1, 2: y=1 (reversed), 3: x=0 (reversed)
const EDGE_PQ = [
	[[0, 0], [1, 0]],
	[[1, 0], [1, 1]],
	[[1, 1], [0, 1]],
	[[0, 1], [0, 0]],
];
const samePoint = (a, b) =>
	Math.abs(a[1] - b[1]) < 1e-9 &&
	(Math.abs(Math.abs(a[1]) - 90) < 1e-9 || Math.abs(deltaLon(a[0], b[0])) < 1e-9);

// ADJ[face][edge] = { face, edge, flip } of the neighbouring face.
const ADJ = [];
for (let f = 0; f < 12; f++) {
	ADJ.push([]);
	for (let e = 0; e < 4; e++) {
		const p = CORNERS[f][e];
		const q = CORNERS[f][(e + 1) % 4];
		let found = null;
		for (let g = 0; g < 12 && !found; g++) {
			if (g === f) continue;
			for (let ge = 0; ge < 4; ge++) {
				const gp = CORNERS[g][ge];
				const gq = CORNERS[g][(ge + 1) % 4];
				if (samePoint(p, gp) && samePoint(q, gq))
					found = { face: g, edge: ge, flip: false };
				else if (samePoint(p, gq) && samePoint(q, gp))
					found = { face: g, edge: ge, flip: true };
			}
		}
		ADJ[f].push(found);
	}
}

// Fold extended face coordinates into the face that contains
// them. Returns { face, x, y } with x, y in [0, 1] (up to the
// half-cell excursions neighbour centres make).
function fold(face, x, y) {
	for (let guard = 0; guard < 4; guard++) {
		const edge = y < 0 ? 0 : x > 1 ? 1 : y > 1 ? 2 : x < 0 ? 3 : -1;
		if (edge < 0) return { face, x, y };
		const adj = ADJ[face][edge];
		const [p, q] = EDGE_PQ[edge];
		const [gp, gq] = EDGE_PQ[adj.edge];
		// Decompose (x, y) = p + a·(q−p) + b·n, n = inward normal.
		const ex = q[0] - p[0], ey = q[1] - p[1];
		const nx = -ey, ny = ex;
		const sgn = nx * (0.5 - p[0]) + ny * (0.5 - p[1]) >= 0 ? 1 : -1;
		const a = (x - p[0]) * ex + (y - p[1]) * ey;
		const b = sgn * ((x - p[0]) * nx + (y - p[1]) * ny);
		// In the neighbour face the point sits at signed distance
		// −b from the shared edge (b < 0 outside), at edge
		// parameter a (or 1 − a when the edge runs the other way).
		const gex = gq[0] - gp[0], gey = gq[1] - gp[1];
		const gnx = -gey, gny = gex;
		const gsgn = gnx * (0.5 - gp[0]) + gny * (0.5 - gp[1]) >= 0 ? 1 : -1;
		const ga = adj.flip ? 1 - a : a;
		x = gp[0] + ga * gex - b * gsgn * gnx;
		y = gp[1] + ga * gey - b * gsgn * gny;
		face = adj.face;
	}
	return { face, x, y };
}

// The 8 neighbours in offset order
// (-1,0) (-1,1) (0,1) (1,1) (1,0) (1,-1) (0,-1) (-1,-1);
// -1 where no neighbour exists (three-face vertex diagonal).
export function hpxNeighbors(order, npix) {
	const { face, ix, iy } = cellOf(order, npix);
	const nside = 2 ** order;
	const offsets = [
		[-1, 0], [-1, 1], [0, 1], [1, 1],
		[1, 0], [1, -1], [0, -1], [-1, -1],
	];
	return offsets.map(([dx, dy]) => {
		if (dx !== 0 && dy !== 0) {
			// Diagonal across a three-face vertex?
			const cx = ix + (dx > 0 ? 1 : 0);
			const cy = iy + (dy > 0 ? 1 : 0);
			const threeFace =
				face >= 4 && face < 8
					? (cx === 0 && cy === 0) || (cx === nside && cy === nside)
					: (cx === nside && cy === 0) || (cx === 0 && cy === nside);
			if (threeFace) return -1;
		}
		const f = fold(face, (ix + dx + 0.5) / nside, (iy + dy + 0.5) / nside);
		const jx = Math.min(nside - 1, Math.max(0, Math.floor(f.x * nside)));
		const jy = Math.min(nside - 1, Math.max(0, Math.floor(f.y * nside)));
		return nestOf(order, f.face, jx, jy);
	});
}
