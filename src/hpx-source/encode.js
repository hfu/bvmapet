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
//
// After clipping, line fragments are stitched where the continuation
// is unambiguous: two fragments share an endpoint, carry identical
// tags (and id), and no third fragment with those tags touches the
// point. Source road centrelines arrive segmented at every node, and
// a thick line drawn fragment by fragment gets a wedge-shaped notch
// on the outside of each bend because line caps are butt by default
// and line joins only apply within one geometry part. Stitching
// turns those joints into internal vertices, where the style's
// round join applies. Intersections (endpoint degree other than
// two), closed lines, and cycles of fragments are left alone.
//
// Polygon fragments are stitched the same way, by cancelling
// exactly shared edges: buildings arrive split at HEALPix cell
// boundaries, and the cut edge is a real ring edge in each
// fragment, so an outline style draws a diagonal line across the
// building. Where two single-shell fragments with identical tags
// (and id) share an edge exactly — same endpoints, opposite
// direction, no third fragment on that edge — the shared edges
// cancel and the rings join into one. Measured at the reported
// site (Z17, order 14): 14 exactly shared BldA edge pairs in the
// centre tile and no near-miss seam (the only reversed near-miss
// pairs were 2-unit edges, not seams), so exact matching suffices
// and no fuzzy matching is attempted. Fragments with holes,
// repeated vertices, ambiguous junctions (a vertex where the
// remaining edges do not form one simple cycle), or differing
// attributes are left as they arrived. Merging preserves area
// exactly: the cancelled edges contribute equal and opposite
// shoelace terms.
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
	for (let e = 0; e < 8; e += 2) {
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

// Tag objects are shared by every tile a converted cell feeds, so
// cache their canonical form; distinct tag sets get small integer
// ids so endpoint-map keys stay short. The id table is cleared if
// it ever grows past a bound (ids are only compared within one
// stitchLineFeatures call).
const tagsCanonicalCache = new WeakMap();
const signatureIds = new Map();
function featureSignatureId(f) {
	const tags = f.tags ?? {};
	let canonical = tagsCanonicalCache.get(tags);
	if (canonical === undefined) {
		canonical = JSON.stringify(
			Object.entries(tags).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)),
		);
		tagsCanonicalCache.set(tags, canonical);
	}
	const key = `${Object.hasOwn(f, "id") ? f.id : ""}\0${canonical}`;
	let id = signatureIds.get(key);
	if (id === undefined) signatureIds.set(key, (id = signatureIds.size));
	return id;
}

const samePoint = (a, b) => a[0] === b[0] && a[1] === b[1];

// Join line parts at shared endpoints where the continuation is
// unique and the tags (hence every attribute a style filter or
// paint expression can read) and id are identical. This is a
// rendering-continuity repair, not a semantic merge: geometry is
// preserved vertex for vertex apart from the duplicated joint
// point, and anything ambiguous — intersections, closed lines,
// fragment cycles, differing attributes — is left as it arrived.
export function stitchLineFeatures(features) {
	if (signatureIds.size > 8192) signatureIds.clear();
	const nodes = [];
	features.forEach((feature, fi) => {
		if (feature.type !== 2) return;
		feature.geometry.forEach((geom, pi) => {
			nodes.push({
				fi,
				pi,
				feature,
				geom,
				signature: featureSignatureId(feature),
				eligible:
					geom.length >= 2 && !samePoint(geom[0], geom[geom.length - 1]),
				adj: [],
				used: false,
			});
		});
	});
	if (nodes.length < 2) return features;

	const endpoints = new Map();
	nodes.forEach((node, ni) => {
		if (!node.eligible) return;
		for (const side of [0, 1]) {
			const pt = side === 0 ? node.geom[0] : node.geom[node.geom.length - 1];
			const key = `${node.signature}\0${pt[0]},${pt[1]}`;
			let list = endpoints.get(key);
			if (!list) endpoints.set(key, (list = []));
			list.push({ ni, side });
		}
	});
	for (const list of endpoints.values()) {
		if (list.length !== 2 || list[0].ni === list[1].ni) continue;
		const [a, b] = list;
		nodes[a.ni].adj.push({ to: b.ni, mySide: a.side, theirSide: b.side });
		nodes[b.ni].adj.push({ to: a.ni, mySide: b.side, theirSide: a.side });
	}

	// Resulting parts, each tagged with the earliest original
	// (feature, part) index it came from so output order is stable.
	const parts = [];
	for (const node of nodes) {
		if (node.used) continue;
		const component = [];
		const stack = [node];
		node.used = true;
		while (stack.length) {
			const cur = stack.pop();
			component.push(cur);
			for (const edge of cur.adj) {
				const next = nodes[edge.to];
				if (!next.used) {
					next.used = true;
					stack.push(next);
				}
			}
		}
		const ends = component.filter((n) => n.adj.length < 2);
		if (component.length === 1 || ends.length !== 2) {
			// Singleton, closed line, or a cycle of fragments:
			// leave every part exactly as it arrived.
			for (const n of component)
				parts.push({ fi: n.fi, pi: n.pi, feature: n.feature, geom: n.geom, joined: false });
			continue;
		}
		// Walk the path from its earliest end, orienting each part
		// so the shared endpoint is the joint.
		let cur = ends.reduce((a, b) =>
			a.fi < b.fi || (a.fi === b.fi && a.pi <= b.pi) ? a : b,
		);
		let prev = null;
		let entrySide = null; // side of `cur` touching `prev`
		const merged = [];
		while (cur) {
			let geom = cur.geom;
			if (prev === null) {
				// Start part: put its connected end last.
				if (cur.adj[0].mySide === 0) geom = [...geom].reverse();
			} else if (entrySide === 1) {
				geom = [...geom].reverse();
			}
			merged.push(...(merged.length ? geom.slice(1) : geom));
			const edge = cur.adj.find((e) => nodes[e.to] !== prev);
			prev = cur;
			cur = edge ? nodes[edge.to] : null;
			entrySide = edge ? edge.theirSide : null;
		}
		parts.push({
			fi: Math.min(...component.map((n) => n.fi)),
			pi: Math.min(...component.map((n) => n.pi)),
			feature: component[0].feature,
			geom: merged,
			joined: true,
		});
	}

	// Reassemble features in original order. Unjoined parts of one
	// original multi-part feature stay grouped in that feature;
	// each stitched path becomes a feature of its own.
	const entries = [];
	features.forEach((feature, fi) => {
		if (feature.type !== 2) entries.push({ fi, pi: 0, feature });
	});
	const singletonByFeature = new Map();
	for (const part of parts) {
		if (!part.joined && singletonByFeature.has(part.fi)) {
			singletonByFeature.get(part.fi).feature.geometry.push(part.geom);
			continue;
		}
		const feature = {
			type: 2,
			geometry: [part.geom],
			tags: part.feature.tags ?? {},
			...(Object.hasOwn(part.feature, "id") ? { id: part.feature.id } : {}),
		};
		if (!part.joined) singletonByFeature.set(part.fi, { feature });
		entries.push({ fi: part.fi, pi: part.pi, feature });
	}
	entries.sort((a, b) => a.fi - b.fi || a.pi - b.pi);
	return entries.map((e) => e.feature);
}

// Join polygon fragments across exactly shared edges (see the
// header note). A fragment is eligible only as a single shell ring
// with no repeated vertex; the shared edge must occur exactly
// twice in the layer, in opposite directions, in two eligible
// fragments with identical tags and id. A connected group of
// fragments merges only if cancelling its shared edges leaves one
// simple cycle — every remaining vertex with exactly one outgoing
// and one incoming edge — whose signed area is the exact sum of
// the fragments' areas and keeps the shell sign. Anything else is
// returned untouched, in original order.
//
// Vertices are packed into numeric keys: clipped tile coordinates
// lie in [-64, EXTENT + 64], so offsetting by 512 keeps each axis
// in 13 bits and a directed edge key (two vertices) exact in a
// double. Fragments with coordinates outside that range are
// ineligible; their edges are still counted, and a key collision
// from such an edge can only add an occurrence, which blocks a
// candidate rather than creating one.
const vertexKey = (p) => (p[0] + 512) * 8192 + (p[1] + 512);
const inKeyRange = (p) =>
	p[0] >= -512 && p[0] < 7680 && p[1] >= -512 && p[1] < 7680;

export function stitchPolygonFeatures(features) {
	if (signatureIds.size > 8192) signatureIds.clear();
	const eligible = features.map((feature) => {
		if (feature.type !== 3 || feature.geometry.length !== 1) return false;
		const ring = feature.geometry[0];
		if (ring.length < 4 || !samePoint(ring[0], ring[ring.length - 1]))
			return false;
		if (vtArea(ring) >= 0) return false; // shells only
		const seen = new Set();
		for (let i = 0; i + 1 < ring.length; i++) {
			if (!inKeyRange(ring[i])) return false;
			const key = vertexKey(ring[i]);
			if (seen.has(key)) return false;
			seen.add(key);
		}
		return true;
	});
	if (!eligible.some(Boolean)) return features;

	// Every polygon edge in the layer, so a shared edge is only a
	// candidate when nothing else — hole, multi-ring fragment, a
	// third fragment — also carries it.
	const edgeOccurrences = new Map(); // signature -> Map(edgeKey -> occurrences)
	features.forEach((feature, fi) => {
		if (feature.type !== 3) return;
		const signature = featureSignatureId(feature);
		let byEdge = edgeOccurrences.get(signature);
		if (!byEdge) edgeOccurrences.set(signature, (byEdge = new Map()));
		for (const ring of feature.geometry) {
			const pts =
				ring.length > 1 && samePoint(ring[0], ring[ring.length - 1])
					? ring.slice(0, -1)
					: ring;
			for (let i = 0; i < pts.length; i++) {
				const p = pts[i];
				const q = pts[(i + 1) % pts.length];
				if (samePoint(p, q)) continue;
				const pk = vertexKey(p);
				const qk = vertexKey(q);
				const key = pk < qk ? pk * 67108864 + qk : qk * 67108864 + pk;
				let list = byEdge.get(key);
				if (!list) byEdge.set(key, (list = []));
				list.push({ fi, dir: pk < qk ? 1 : -1, pk, qk });
			}
		}
	});

	// Candidate shared edges and the fragment graph they induce.
	const sharedByFeature = new Map(); // fi -> Set of directed edge keys to cancel
	const neighbours = new Map(); // fi -> Set of fi
	for (const byEdge of edgeOccurrences.values()) {
		for (const list of byEdge.values()) {
			if (list.length !== 2) continue;
			const [a, b] = list;
			if (a.fi === b.fi || a.dir === b.dir) continue;
			if (!eligible[a.fi] || !eligible[b.fi]) continue;
			for (const occ of list) {
				let set = sharedByFeature.get(occ.fi);
				if (!set) sharedByFeature.set(occ.fi, (set = new Set()));
				set.add(occ.pk * 67108864 + occ.qk);
			}
			for (const [u, v] of [
				[a.fi, b.fi],
				[b.fi, a.fi],
			]) {
				let set = neighbours.get(u);
				if (!set) neighbours.set(u, (set = new Set()));
				set.add(v);
			}
		}
	}
	if (!neighbours.size) return features;

	const mergedAt = new Map(); // earliest fi -> merged feature
	const absorbed = new Set();
	const visited = new Set();
	for (const start of neighbours.keys()) {
		if (visited.has(start)) continue;
		const component = [];
		const stack = [start];
		visited.add(start);
		while (stack.length) {
			const cur = stack.pop();
			component.push(cur);
			for (const next of neighbours.get(cur))
				if (!visited.has(next)) {
					visited.add(next);
					stack.push(next);
				}
		}
		if (component.length < 2) continue;

		// Cancel the shared edges; what remains must be one cycle.
		const nextOf = new Map(); // vertexKey -> next vertexKey
		const vertexOf = new Map(); // vertexKey -> [x, y]
		let ok = true;
		let areaSum = 0;
		for (const fi of component) {
			const ring = features[fi].geometry[0];
			areaSum += vtArea(ring);
			const cancel = sharedByFeature.get(fi);
			for (let i = 0; i + 1 < ring.length && ok; i++) {
				const p = ring[i];
				const q = ring[i + 1];
				const pk = vertexKey(p);
				const qk = vertexKey(q);
				if (cancel.has(pk * 67108864 + qk)) continue;
				if (nextOf.has(pk)) ok = false; // branch: ambiguous
				else {
					nextOf.set(pk, qk);
					vertexOf.set(pk, p);
				}
			}
			if (!ok) break;
		}
		if (!ok || nextOf.size < 3) continue;
		// Walk the cycle; it must cover every remaining edge once
		// and return to its start (a second disjoint cycle, or a
		// vertex with no outgoing edge, rejects the group).
		const startKey = nextOf.keys().next().value;
		const cycle = [];
		const inCycle = new Set();
		let key = startKey;
		while (key !== undefined && !inCycle.has(key)) {
			inCycle.add(key);
			cycle.push(key);
			key = nextOf.get(key);
		}
		if (key !== startKey || cycle.length !== nextOf.size) continue;
		const ring = cycle.map((k) => vertexOf.get(k));
		ring.push(ring[0]);
		if (vtArea(ring) !== areaSum || vtArea(ring) >= 0) continue;

		const first = Math.min(...component);
		mergedAt.set(first, {
			type: 3,
			geometry: [ring],
			tags: features[first].tags ?? {},
			...(Object.hasOwn(features[first], "id")
				? { id: features[first].id }
				: {}),
		});
		for (const fi of component) if (fi !== first) absorbed.add(fi);
	}
	if (!mergedAt.size) return features;
	const out = [];
	features.forEach((feature, fi) => {
		if (absorbed.has(fi)) return;
		out.push(mergedAt.get(fi) ?? feature);
	});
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
	for (const k of Object.keys(layers)) {
		layers[k] = stitchPolygonFeatures(stitchLineFeatures(layers[k]));
		if (!layers[k].length) delete layers[k];
	}
	return layers;
}

// Layers (projectClip output) -> MVT bytes (Uint8Array).
export function encodeLayers(layers) {
	const wrapped = {};
	for (const [k, v] of Object.entries(layers)) wrapped[k] = { features: v };
	return vtpbf.fromGeojsonVt(wrapped, { version: 2, extent: EXTENT });
}
