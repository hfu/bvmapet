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
// - Order rule: order = round(Z - 2 + s) (the bake-side
//   correspondence, plus the concentration shift below), clamped
//   to the bundle's order range. Below the range the coarsest
//   cells are reprojected (overzoom of the data side); above it
//   the finest cells are reprojected at the requested zoom, so
//   detail is re-quantized rather than stretched.
// - Concentration （濃度）: how many EqualTiles cells are loaded
//   for a screenful of map — the density of information drawn,
//   as opposed to scale, which is a physical ratio and cannot
//   lie. It is expressed through the order rule above as a
//   real-valued shift s: order = round(Z - 2 + s). Orders are
//   integers, so the data side still steps (at half-integer s),
//   but s itself is continuous, which lets the host shift the
//   style's zoom evaluation by the same s and keep style
//   expectation and data content level in lockstep (the libre
//   edition does; see ../../../concentration.md). The default
//   shift is -1 — the house strength; the reader adjusts it
//   like asking for the tea weaker or stronger. The shift the
//   handler holds is the *effective* shift: a host that wants
//   the felt concentration to stay constant across latitudes
//   adds latitudeCorrection() (below) to the reader's s before
//   handing it over, and shifts its style by the same sum.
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
import { decodeMVT } from "./decode.js";
import { cellOf } from "./healpix.js";
import { coverCells } from "./cover.js";
import { convertCell } from "./convert.js";
import { projectClip, encodeLayers } from "./encode.js";

export const HPX_PROTOCOL = "bvmapet";

// The default concentration （濃度） shift: s = -1, the house
// strength — the strength the bundle is served at unless the
// reader asks otherwise. The libre edition's slider ranges
// over s in [-2, 0] （うすい / 標準 / 濃い at the integers).
export const DEFAULT_SHIFT = -1;

// Legacy: the default concentration as a target cell-count
// ratio (1/1.8). Kept for hosts that still pass `concentration`;
// new code should use the shift.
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

// Latitude correction for the concentration shift.
//
// s is tuned at a reference latitude (Sapporo, where the house
// strength was chosen). A Mercator display magnifies the ground
// by sec φ, so at display zoom Z a screenful covers ground
// ∝ cos φ across, while a HEALPix cell's ground size does not
// depend on latitude at all. Uncorrected, cells therefore look
// bigger on screen — and fewer per screenful, i.e. the
// concentration feels thinner — the further from the equator
// the map centre sits. Adding
//
//   Δ(φ) = log2(cos φ0 / cos φ)
//
// to s (s_eff = s + Δ) keeps the cells' screen size, and so
// the felt concentration, constant across latitudes: Δ is
// about +1.03 at Syowa Station (69°S, so standard s = -1 reads
// one order finer there) and about -0.45 at the equator. The
// host must apply the same s_eff to its style's zoom
// evaluation, or the simultaneous-shift lockstep breaks.
// φ0 matches the sapporo area centre in src/regions.js.
export const CONCENTRATION_REFERENCE_LATITUDE = 43.0686;

export function latitudeCorrection(
	latitude,
	referenceLatitude = CONCENTRATION_REFERENCE_LATITUDE,
) {
	if (!Number.isFinite(latitude))
		throw new Error(`hpx-source: invalid latitude ${latitude}`);
	// Web Mercator ends at ±85.0511°; clamp so cos stays sane
	// for centres reported beyond it.
	const clampLat = (deg) => Math.min(85.0511, Math.max(-85.0511, deg));
	const rad = (deg) => (clampLat(deg) * Math.PI) / 180;
	return Math.log2(Math.cos(rad(referenceLatitude)) / Math.cos(rad(latitude)));
}

const EMPTY_TILE = new Uint8Array(0);

function toArrayBuffer(u8) {
	if (u8.byteOffset === 0 && u8.byteLength === u8.buffer.byteLength)
		return u8.buffer;
	return u8.buffer.slice(u8.byteOffset, u8.byteOffset + u8.byteLength);
}

// Options:
//   archives      The bundle's face archives: an array of
//                 { face, archive }, where archive is a URL or a
//                 PMTiles instance (used by tests). One archive
//                 per HEALPix face; cells are dispatched to the
//                 archive of their face, and cells of faces with
//                 no archive are treated as absent. Can be
//                 replaced live through setArchives() — that is
//                 how the libre edition switches regions.
//   archive, face Legacy single-archive form of the above
//                 (face defaults to 1).
//   minOrder      Order served at and below Z = minOrder + 2.
//   maxOrder      Order served at and above Z = maxOrder + 2.
//   maxCoverCells Refuse (serve an empty tile) when one Mercator
//                 tile would need more covering cells than this.
//                 Guards low zooms. Default 512.
//   cacheCells    LRU capacity of the converted-cell cache.
//                 Default 384.
//   layers        Optional array/Set of source-layer names to
//                 decode; default decodes every layer in the cell.
//   shift         Concentration （濃度） shift s, a real number:
//                 order = round(Z - 2 + s), clamped. Default
//                 DEFAULT_SHIFT (-1). Can be changed live
//                 through the returned setShift().
//   concentration Legacy alternative to `shift`: a target ratio
//                 of loaded cell counts against the unshifted
//                 order rule, converted to a whole order shift
//                 by concentrationShift(). Ignored if `shift`
//                 is given.
export function createHpxTileHandler(options = {}) {
	const {
		maxCoverCells = 512,
		cacheCells = 384,
		layers = null,
	} = options;
	// Mutable: setArchives() swaps the bundle (region switch).
	const bundle = {
		minOrder: options.minOrder ?? 11,
		maxOrder: options.maxOrder ?? 14,
		byFace: new Map(),
	};
	const settings = {
		shift:
			options.shift ??
			(options.concentration != null
				? concentrationShift(options.concentration)
				: DEFAULT_SHIFT),
	};
	if (!Number.isFinite(settings.shift))
		throw new Error(`hpx-source: invalid shift ${settings.shift}`);
	function setArchives(archives, range = {}) {
		const list =
			archives ??
			(options.archive != null
				? [{ face: options.face ?? 1, archive: options.archive }]
				: null);
		if (!list || list.length === 0)
			throw new Error(
				"hpx-source: options.archives (or archive + face) is required",
			);
		bundle.byFace = new Map(
			list.map(({ face, archive }) => [
				face,
				archive instanceof PMTiles ? archive : new PMTiles(archive),
			]),
		);
		if (range.minOrder != null) bundle.minOrder = range.minOrder;
		if (range.maxOrder != null) bundle.maxOrder = range.maxOrder;
		cache.clear();
	}
	const need = layers == null ? null : layers instanceof Set ? layers : new Set(layers);

	const cache = new Map(); // "order/npix" -> Promise<convertedLayers>
	setArchives(options.archives);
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
		const pm = bundle.byFace.get(cell.face);
		if (!pm) return {};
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
	// concentration shift s and rounded to a whole order
	// (orders are integers; the style side of the shift is
	// continuous, so layer appearance can lag the data by at
	// most half a zoom, never lead it), clamped to the
	// bundle's order range.
	function orderFor(z) {
		return Math.min(
			bundle.maxOrder,
			Math.max(bundle.minOrder, Math.round(z - 2 + settings.shift)),
		);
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
		// Swap the bundle live (region switch): new face archives
		// and optionally a new order range. The converted-cell
		// cache is cleared — npix is globally unique across faces,
		// but the same cell in a different bundle is different
		// data. The host must make MapLibre re-request its tiles
		// (e.g. source.setTiles()).
		setArchives,
		get faces() {
			return [...bundle.byFace.keys()];
		},
		get shift() {
			return settings.shift;
		},
		// Legacy ratio view of the shift: cell-area ratio
		// against the unshifted rule (4^s).
		get concentration() {
			return 4 ** settings.shift;
		},
		// Change the concentration （濃度） shift live. Converted
		// cells are cached per (order, cell), so tiles at the
		// new order miss the old entries naturally; the host
		// still has to make MapLibre re-request its tiles (e.g.
		// source.setTiles()) — but only when round(s) changes,
		// since that is all orderFor() can see.
		setShift(shift) {
			if (!Number.isFinite(shift))
				throw new Error(`hpx-source: invalid shift ${shift}`);
			settings.shift = shift;
		},
		// Legacy: set the concentration by target cell-count
		// ratio; lands on a whole order shift.
		setConcentration(concentration) {
			settings.shift = concentrationShift(concentration);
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
// definition, and the tile handler (for the concentration shift).
export function registerHpxProtocol(maplibregl, options = {}) {
	const protocol = options.protocol ?? HPX_PROTOCOL;
	const load = createHpxProtocol(options);
	maplibregl.addProtocol(protocol, load);
	return { url: hpxTileUrl(protocol), handler: load.handler };
}
