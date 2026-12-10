// Minimal Mapbox Vector Tile decoder, implemented in this
// repository from the MVT specification (version 2.1,
// protobuf wire format). It replaces the earlier borrow of
// @ortho-earth/core/decode so the adapter is an independent
// reader; the output shape is the one convert.js consumes:
//
//   { [layerName]: { extent, features: [
//       { type: "Point" | "LineString" | "Polygon" | "Unknown",
//         props: { ... }, id,
//         geom: { coords: Int32Array, ends: number[] } } ] } }
//
// coords is the flat [x0, y0, x1, y1, ...] vertex list in tile
// coordinates as stored (face coordinates, y up, for EqualTiles
// bundles); ends holds the cumulative vertex-count*2 boundary
// of each part (ring / line / point group). Polygon rings keep
// their stored winding and closing vertex; classifying shells
// vs holes is left to the caller, as before.

const TYPE_NAMES = ["Unknown", "Point", "LineString", "Polygon"];

class Reader {
	constructor(buf, start = 0, end = buf.length) {
		this.buf = buf;
		this.pos = start;
		this.end = end;
	}
	varint() {
		// Up to 64-bit; returned as Number (ids beyond 2^53 lose
		// precision, as they did in the previous decoder).
		let result = 0;
		let shift = 0;
		for (;;) {
			const byte = this.buf[this.pos++];
			result += (byte & 0x7f) * 2 ** shift;
			if (!(byte & 0x80)) return result;
			shift += 7;
			if (shift > 63) throw new Error("decodeMVT: varint too long");
		}
	}
	bytes() {
		const len = this.varint();
		const start = this.pos;
		this.pos += len;
		return [start, this.pos];
	}
	string() {
		const [s, e] = this.bytes();
		return new TextDecoder().decode(this.buf.subarray(s, e));
	}
	skip(wire) {
		if (wire === 0) this.varint();
		else if (wire === 1) this.pos += 8;
		else if (wire === 2) this.bytes();
		else if (wire === 5) this.pos += 4;
		else throw new Error(`decodeMVT: unsupported wire type ${wire}`);
	}
}

function readValue(r) {
	let value = null;
	while (r.pos < r.end) {
		const tag = r.varint();
		const field = Math.floor(tag / 8);
		const wire = tag % 8;
		if (field === 1) value = r.string();
		else if (field === 2) {
			const view = new DataView(r.buf.buffer, r.buf.byteOffset + r.pos, 4);
			value = view.getFloat32(0, true);
			r.pos += 4;
		} else if (field === 3) {
			const view = new DataView(r.buf.buffer, r.buf.byteOffset + r.pos, 8);
			value = view.getFloat64(0, true);
			r.pos += 8;
		} else if (field === 4) {
			// int64: two's complement varint.
			const v = r.varint();
			value = v >= 2 ** 63 ? v - 2 ** 64 : v;
		} else if (field === 5) value = r.varint();
		else if (field === 6) {
			// sint64: zigzag.
			const v = r.varint();
			value = v % 2 ? -(v + 1) / 2 : v / 2;
		} else if (field === 7) value = r.varint() !== 0;
		else r.skip(wire);
	}
	return value;
}

function readGeometry(r) {
	const coords = [];
	const ends = [];
	let x = 0, y = 0;
	while (r.pos < r.end) {
		const cmd = r.varint();
		const op = cmd & 0x7;
		const count = Math.floor(cmd / 8);
		if (op === 1 || op === 2) {
			// MoveTo / LineTo. A MoveTo starts a new part; the
			// first MoveTo of a part may carry several points
			// (multipoint), which stay in the same part.
			if (op === 1 && coords.length > (ends[ends.length - 1] ?? 0))
				ends.push(coords.length);
			for (let i = 0; i < count; i++) {
				const dx = r.varint();
				const dy = r.varint();
				x += dx % 2 ? -(dx + 1) / 2 : dx / 2;
				y += dy % 2 ? -(dy + 1) / 2 : dy / 2;
				coords.push(x, y);
			}
		} else if (op === 7) {
			// ClosePath: repeat the part's first vertex, matching
			// the stored-ring convention convert.js expects. The
			// delta cursor stays at the last LineTo point (the
			// EqualTiles encoder writes subsequent MoveTo deltas
			// relative to it, as the previous decoder read them).
			const start = ends[ends.length - 1] ?? 0;
			if (coords.length > start) coords.push(coords[start], coords[start + 1]);
			ends.push(coords.length);
		} else {
			throw new Error(`decodeMVT: unknown geometry command ${op}`);
		}
	}
	if (coords.length > (ends[ends.length - 1] ?? 0)) ends.push(coords.length);
	return { coords: Int32Array.from(coords), ends };
}

function readFeature(r, keys, values) {
	let id;
	let type = 0;
	let tags = [];
	let geom = { coords: new Int32Array(0), ends: [] };
	while (r.pos < r.end) {
		const tag = r.varint();
		const field = Math.floor(tag / 8);
		const wire = tag % 8;
		if (field === 1) id = r.varint();
		else if (field === 2) {
			const [s, e] = r.bytes();
			const sub = new Reader(r.buf, s, e);
			while (sub.pos < sub.end) tags.push(sub.varint());
		} else if (field === 3) type = r.varint();
		else if (field === 4) {
			const [s, e] = r.bytes();
			geom = readGeometry(new Reader(r.buf, s, e));
		} else r.skip(wire);
	}
	const props = Object.create(null);
	for (let i = 0; i + 1 < tags.length; i += 2)
		props[keys[tags[i]]] = values[tags[i + 1]];
	return { type: TYPE_NAMES[type] ?? "Unknown", props, id, geom };
}

function readLayer(r, need) {
	let name = null;
	let extent = 4096;
	const keys = [];
	const values = [];
	const featureRanges = [];
	while (r.pos < r.end) {
		const tag = r.varint();
		const field = Math.floor(tag / 8);
		const wire = tag % 8;
		if (field === 1) name = r.string();
		else if (field === 2) featureRanges.push(r.bytes());
		else if (field === 3) keys.push(r.string());
		else if (field === 4) {
			const [s, e] = r.bytes();
			values.push(readValue(new Reader(r.buf, s, e)));
		} else if (field === 5) extent = r.varint();
		else r.skip(wire); // includes version (field 15)
	}
	if (name == null || (need && !need.has(name))) return null;
	return {
		name,
		extent,
		features: featureRanges.map(([s, e]) =>
			readFeature(new Reader(r.buf, s, e), keys, values),
		),
	};
}

// Decode one MVT tile. `need`, when given (Set of layer names),
// restricts decoding to those layers.
export function decodeMVT(buf, need) {
	const data = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
	const r = new Reader(data);
	const out = {};
	while (r.pos < r.end) {
		const tag = r.varint();
		const field = Math.floor(tag / 8);
		const wire = tag % 8;
		if (field === 3) {
			const [s, e] = r.bytes();
			const layer = readLayer(new Reader(data, s, e), need);
			if (layer) out[layer.name] = { extent: layer.extent, features: layer.features };
		} else r.skip(wire);
	}
	return out;
}
