// hpx-source — a MapLibre protocol adapter that serves Web-Mercator
// z/x/y vector tiles reprojected on the fly from an EqualTiles
// bundle (HEALPix cells, face coordinates, MVT inside, one PMTiles
// archive per face).
//
// This is "案1" (the protocol-adapter design): the bundle stays the
// single canonical product; MapLibre gets a converted view through
// its addProtocol seam. The transform pipeline is the one measured
// in adapter-bench: fetch covering cells -> decode face-coordinate
// MVT -> convert vertices to lon/lat -> project into the Mercator
// tile frame, clip with a buffer, quantize -> re-encode as MVT.
//
// Design points:
// - Order rule: order = Z - 2 (the bake-side correspondence),
//   clamped to the bundle's order range. Below the range the
//   coarsest cells are reprojected (overzoom of the data side);
//   above it the finest cells are reprojected at the requested
//   zoom, so detail is re-quantized rather than stretched.
// - Cell cache: fetching, decoding and lon/lat conversion are done
//   once per cell and shared by every Mercator tile the cell
//   covers. The benchmark showed this is what brings the adapter's
//   cost in line with a direct renderer (viewport refresh 759 ms
//   uncached -> 290 ms cached, vs 276 ms for decode-only). The
//   cache holds promises, so parallel tile requests for the same
//   cell share one conversion. Eviction is LRU by insertion order.
// - The adapter is deliberately thin and framework-free apart from
//   the addProtocol registration helper at the bottom: given a
//   bundle it produces tile bytes. It can be lifted out of this
//   repository as-is (see README.md in this folder).
import { PMTiles } from "pmtiles";
import { decodeMVT } from "@ortho-earth/core/decode";
import { cellOf } from "./healpix.js";
import { coverCells } from "./cover.js";
import { convertCell } from "./convert.js";
import { projectClip, encodeLayers } from "./encode.js";

export const HPX_PROTOCOL = "bvmapet";

const EMPTY_TILE = new Uint8Array(0);

function toArrayBuffer(u8) {
	if (u8.byteOffset === 0 && u8.byteLength === u8.buffer.byteLength)
		return u8.buffer;
	return u8.buffer.slice(u8.byteOffset, u8.byteOffset + u8.byteLength);
}

// Options:
//   archive       URL of the face archive (face1.pmtiles), or a
//                 PMTiles instance (used by tests).
//   face          Which HEALPix face the archive holds (the bundle
//                 format is one archive per face). Cells of other
//                 faces are treated as absent. Default 1.
//   minOrder      Order served at and below Z = minOrder + 2.
//   maxOrder      Order served at and above Z = maxOrder + 2.
//   maxCoverCells Refuse (serve an empty tile) when one Mercator
//                 tile would need more covering cells than this.
//                 Guards low zooms. Default 512.
//   cacheCells    LRU capacity of the converted-cell cache.
//                 Default 384.
//   layers        Optional array/Set of source-layer names to
//                 decode; default decodes every layer in the cell.
export function createHpxTileHandler(options = {}) {
	const {
		archive,
		face = 1,
		minOrder = 12,
		maxOrder = 14,
		maxCoverCells = 512,
		cacheCells = 384,
		layers = null,
	} = options;
	if (archive == null)
		throw new Error("hpx-source: options.archive (URL or PMTiles) is required");
	const pm = archive instanceof PMTiles ? archive : new PMTiles(archive);
	const need = layers == null ? null : layers instanceof Set ? layers : new Set(layers);

	const cache = new Map(); // "order/npix" -> Promise<convertedLayers>
	function cacheGet(key) {
		const v = cache.get(key);
		if (v !== undefined) {
			cache.delete(key);
			cache.set(key, v); // refresh recency
		}
		return v;
	}
	function cacheSet(key, v) {
		cache.set(key, v);
		while (cache.size > cacheCells) cache.delete(cache.keys().next().value);
	}

	async function loadCell(order, npix) {
		const cell = cellOf(order, npix);
		if (cell.face !== face) return {};
		let tile;
		try {
			tile = await pm.getZxy(order, cell.ix, cell.iy);
		} catch {
			return {};
		}
		if (!tile) return {};
		const decoded = decodeMVT(new Uint8Array(tile.data), need);
		return convertCell(decoded, order, npix);
	}

	function getCell(order, npix) {
		const key = `${order}/${npix}`;
		let p = cacheGet(key);
		if (p === undefined) {
			p = loadCell(order, npix);
			cacheSet(key, p);
		}
		return p;
	}

	// One z/x/y tile -> MVT bytes (Uint8Array, possibly empty).
	async function getTile(z, x, y) {
		const order = Math.min(maxOrder, Math.max(minOrder, z - 2));
		const cells = coverCells(z, x, y, order);
		if (cells.length === 0 || cells.length > maxCoverCells) return EMPTY_TILE;
		const converted = await Promise.all(cells.map((npix) => getCell(order, npix)));
		return encodeLayers(projectClip(converted, z, x, y));
	}

	return { getTile, cache };
}

// An addProtocol load function (MapLibre GL JS v3+ signature:
// (params, abortController) => Promise<{ data }>).
export function createHpxProtocol(options = {}) {
	const { getTile } = createHpxTileHandler(options);
	return async (params) => {
		const m = /(\d+)\/(\d+)\/(\d+)\/?(?:[?#].*)?$/.exec(params.url);
		if (!m) throw new Error(`hpx-source: cannot parse tile URL ${params.url}`);
		const bytes = await getTile(Number(m[1]), Number(m[2]), Number(m[3]));
		return { data: toArrayBuffer(bytes) };
	};
}

// The tiles URL template for a vector source using this protocol.
export function hpxTileUrl(protocol = HPX_PROTOCOL) {
	return `${protocol}://tiles/{z}/{x}/{y}`;
}

// Register the protocol with a MapLibre GL JS module and return the
// tiles URL template for the source definition.
export function registerHpxProtocol(maplibregl, options = {}) {
	const protocol = options.protocol ?? HPX_PROTOCOL;
	maplibregl.addProtocol(protocol, createHpxProtocol(options));
	return hpxTileUrl(protocol);
}
