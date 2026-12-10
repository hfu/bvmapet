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
// - Order rule: order = Z - 2 + shift (the unshifted reading
//   rule, plus the concentration shift below; the bundle is
//   baked at Order = Z - 3, so the standard shift -1 reads the
//   order whose content matches the display zoom), clamped
//   to the bundle's order range. Below the range the coarsest
//   cells are reprojected (overzoom of the data side); above it
//   the finest cells are reprojected at the requested zoom, so
//   detail is re-quantized rather than stretched.
// - Concentration （濃度）: how many EqualTiles cells are loaded
//   for a screenful of map — the density of information drawn,
//   as opposed to scale, which is a physical ratio and cannot
//   lie. It is expressed through the order rule above: the
//   `concentration` option is a target ratio of cell counts
//   against the unshifted rule (order = Z - 2), converted to a
//   whole order shift by concentrationShift(). Because orders
//   are integers, concentration acts in steps; the cover
//   overhead (boundary cells) makes the achieved count ratio
//   gentler than the 4x area step. The default concentration is
//   1/1.8 — the house strength; the libre edition's control lets
//   the reader adjust it, like asking for the tea weaker or
//   stronger. See ../../../concentration.md.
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

// The default concentration （濃度）: the number of EqualTiles
// cells loaded per screenful, relative to the unshifted order
// rule (order = Z - 2). 1/1.8 is the house strength — the
// strength the bundle is served at unless the reader asks
// otherwise.
export const DEFAULT_CONCENTRATION = 1 / 1.8;

// Convert a concentration (a target ratio of loaded cell
// counts, 1 = the unshifted rule) to a whole order shift.
// Orders are integers, so the ratio is rounded to the nearest
// order step *away from 1*: asking for thinner always lands on
// a step at or below the target, asking for stronger on a step
// at or above it. One step quarters (or quadruples) cell area;
// the achieved count ratio is gentler than that because of the
// boundary cells in every tile cover.
export function concentrationShift(concentration) {
	if (!(concentration > 0) || !Number.isFinite(concentration))
		throw new Error(`hpx-source: invalid concentration ${concentration}`);
	if (concentration === 1) return 0;
	const steps = Math.log(concentration) / Math.log(4);
	return concentration > 1 ? Math.ceil(steps) : Math.floor(steps);
}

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
//   concentration Target ratio of loaded cell counts （濃度）
//                 against the unshifted order rule; see
//                 concentrationShift(). Default
//                 DEFAULT_CONCENTRATION (1/1.8). Can be changed
//                 live through the returned setConcentration().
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
	const settings = {
		concentration: options.concentration ?? DEFAULT_CONCENTRATION,
	};
	concentrationShift(settings.concentration); // validate eagerly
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

	// The order a display zoom is served at: the bake-side
	// correspondence (order = Z - 2) shifted by the current
	// concentration, clamped to the bundle's order range.
	function orderFor(z) {
		const shift = concentrationShift(settings.concentration);
		return Math.min(maxOrder, Math.max(minOrder, z - 2 + shift));
	}

	// One z/x/y tile -> MVT bytes (Uint8Array, possibly empty).
	async function getTile(z, x, y) {
		const order = orderFor(z);
		const cells = coverCells(z, x, y, order);
		if (cells.length === 0 || cells.length > maxCoverCells) return EMPTY_TILE;
		const converted = await Promise.all(cells.map((npix) => getCell(order, npix)));
		return encodeLayers(projectClip(converted, z, x, y));
	}

	return {
		getTile,
		cache,
		orderFor,
		get concentration() {
			return settings.concentration;
		},
		// Change the concentration （濃度） live. Converted cells are
		// cached per (order, cell), so tiles at the new order miss
		// the old entries naturally; the host still has to make
		// MapLibre re-request its tiles (e.g. source.setTiles()).
		setConcentration(concentration) {
			concentrationShift(concentration); // validate before storing
			settings.concentration = concentration;
		},
	};
}

// An addProtocol load function (MapLibre GL JS v3+ signature:
// (params, abortController) => Promise<{ data }>). The tile
// handler is attached as `.handler`, so the host can read and
// change the concentration （濃度） after registration.
export function createHpxProtocol(options = {}) {
	const handler = createHpxTileHandler(options);
	const load = async (params) => {
		const m = /(\d+)\/(\d+)\/(\d+)\/?(?:[?#].*)?$/.exec(params.url);
		if (!m) throw new Error(`hpx-source: cannot parse tile URL ${params.url}`);
		const bytes = await handler.getTile(Number(m[1]), Number(m[2]), Number(m[3]));
		return { data: toArrayBuffer(bytes) };
	};
	load.handler = handler;
	return load;
}

// The tiles URL template for a vector source using this protocol.
export function hpxTileUrl(protocol = HPX_PROTOCOL) {
	return `${protocol}://tiles/{z}/{x}/{y}`;
}

// Register the protocol with a MapLibre GL JS module and return
// { url, handler }: the tiles URL template for the source
// definition, and the tile handler (for the concentration).
export function registerHpxProtocol(maplibregl, options = {}) {
	const protocol = options.protocol ?? HPX_PROTOCOL;
	const load = createHpxProtocol(options);
	maplibregl.addProtocol(protocol, load);
	return { url: hpxTileUrl(protocol), handler: load.handler };
}
