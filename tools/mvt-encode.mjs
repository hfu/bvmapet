// Minimal Mapbox Vector Tile encoder, implemented in this
// repository from the MVT specification (version 2.1). Input
// shape mirrors the bake pipeline:
//
//   encodeMVT([{ name, extent, features: [
//     { type: "point" | "line" | "polygon", parts, props, id } ] }])
//
// parts are integer coordinate lists in tile space (face
// coordinates, y up, for EqualTiles bundles). Polygon rings are
// written without a repeated closing vertex and terminated with
// ClosePath; following the EqualTiles bundle convention, the
// delta cursor after ClosePath stays at the last LineTo point
// (the adapter's decoder reads it that way, as did the previous
// encoder/decoder pair).

const TYPE_CODE = { point: 1, line: 2, polygon: 3 };

function varint(n, out) {
	let v = n;
	while (v >= 0x80) {
		out.push((v % 128) | 0x80);
		v = Math.floor(v / 128);
	}
	out.push(v);
}
const zigzag = (n) => (n < 0 ? -2 * n - 1 : 2 * n);
function tag(field, wire, out) {
	varint(field * 8 + wire, out);
}
function lenField(field, bytes, out) {
	tag(field, 2, out);
	varint(bytes.length, out);
	for (const b of bytes) out.push(b);
}
function stringField(field, s, out) {
	lenField(field, new TextEncoder().encode(s), out);
}

function encodeValue(v) {
	const out = [];
	if (typeof v === "string") stringField(1, v, out);
	else if (typeof v === "boolean") {
		tag(7, 0, out);
		varint(v ? 1 : 0, out);
	} else if (typeof v === "number") {
		if (Number.isInteger(v)) {
			if (v >= 0) {
				tag(5, 0, out); // uint64
				varint(v, out);
			} else {
				tag(6, 0, out); // sint64
				varint(zigzag(v), out);
			}
		} else {
			tag(3, 1, out); // double
			const buf = new ArrayBuffer(8);
			new DataView(buf).setFloat64(0, v, true);
			for (const b of new Uint8Array(buf)) out.push(b);
		}
	}
	return out;
}

function encodeGeometry(type, parts) {
	const out = [];
	let cx = 0, cy = 0;
	const cmd = (op, count) => varint(op + count * 8, out);
	const delta = (x, y) => {
		varint(zigzag(x - cx), out);
		varint(zigzag(y - cy), out);
		cx = x;
		cy = y;
	};
	for (const part of parts) {
		if (!part.length) continue;
		if (type === "point") {
			cmd(1, part.length);
			for (const [x, y] of part) delta(x, y);
		} else if (type === "line") {
			if (part.length < 2) continue;
			cmd(1, 1);
			delta(part[0][0], part[0][1]);
			cmd(2, part.length - 1);
			for (let i = 1; i < part.length; i++) delta(part[i][0], part[i][1]);
		} else if (type === "polygon") {
			const ring =
				part.length > 1 &&
				part[0][0] === part[part.length - 1][0] &&
				part[0][1] === part[part.length - 1][1]
					? part.slice(0, -1)
					: part;
			if (ring.length < 3) continue;
			cmd(1, 1);
			delta(ring[0][0], ring[0][1]);
			cmd(2, ring.length - 1);
			for (let i = 1; i < ring.length; i++) delta(ring[i][0], ring[i][1]);
			cmd(7, 1); // ClosePath; cursor stays (see header note)
		}
	}
	return out;
}

function encodeLayer(layer) {
	const keys = [];
	const keyIndex = new Map();
	const values = [];
	const valueIndex = new Map();
	const featureBytes = [];
	for (const f of layer.features) {
		const tags = [];
		for (const [k, v] of Object.entries(f.props ?? {})) {
			if (!keyIndex.has(k)) {
				keyIndex.set(k, keys.length);
				keys.push(k);
			}
			const vk = `${typeof v}:${v}`;
			if (!valueIndex.has(vk)) {
				valueIndex.set(vk, values.length);
				values.push(v);
			}
			tags.push(keyIndex.get(k), valueIndex.get(vk));
		}
		const fb = [];
		if (typeof f.id === "number") {
			tag(1, 0, fb);
			varint(f.id, fb);
		}
		if (tags.length) {
			const tb = [];
			for (const t of tags) varint(t, tb);
			lenField(2, tb, fb);
		}
		tag(3, 0, fb);
		varint(TYPE_CODE[f.type] ?? 0, fb);
		const geom = encodeGeometry(f.type, f.parts);
		if (geom.length) lenField(4, geom, fb);
		featureBytes.push(fb);
	}
	const out = [];
	tag(15, 0, out); // version
	varint(2, out);
	stringField(1, layer.name, out);
	for (const fb of featureBytes) lenField(2, fb, out);
	for (const k of keys) stringField(3, k, out);
	for (const v of values) lenField(4, encodeValue(v), out);
	tag(5, 0, out); // extent
	varint(layer.extent ?? 4096, out);
	return out;
}

export function encodeMVT(layers) {
	const out = [];
	for (const layer of layers) {
		// Empty layers are written too: a target cell with no
		// features still gets a valid (empty) tile, so readers
		// can tell "inside the bundle, nothing here" from
		// "outside the bundle".
		lenField(3, encodeLayer(layer), out);
	}
	return Uint8Array.from(out);
}
