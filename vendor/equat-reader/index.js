var __defProp = Object.defineProperty;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __esm = (fn, res, err) => function __init() {
  if (err) throw err[0];
  try {
    return fn && (res = (0, fn[__getOwnPropNames(fn)[0]])(fn = 0)), res;
  } catch (e) {
    throw err = [e], e;
  }
};
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};

// packages/reader/src/node.ts
var node_exports = {};
__export(node_exports, {
  nodeFileSource: () => nodeFileSource
});
async function nodeFileSource(path) {
  const fs = await import(
    /* @vite-ignore */
    "node:fs/promises"
  );
  const fh = await fs.open(path, "r");
  return {
    getKey: () => path,
    async getBytes(offset, length) {
      const buf = new Uint8Array(length);
      const { bytesRead } = await fh.read(buf, 0, length, offset);
      return { data: buf.buffer.slice(0, bytesRead) };
    },
    close: () => fh.close()
  };
}
var init_node = __esm({
  "packages/reader/src/node.ts"() {
    "use strict";
  }
});

// packages/reader/src/index.ts
import { FetchSource, FileSource, findTile } from "pmtiles";

// packages/core/src/tileid.ts
var MAX_ORDER = 24;
var TWO24 = 16777216;
var TWO12 = 4096;
function spread24(v) {
  let r = 0;
  for (let i = 0; i < 24; i++) if (v >>> i & 1) r += 2 ** (2 * i);
  return r;
}
function compact24(v) {
  let r = 0;
  for (let i = 0; i < 12; i++) if (v >>> 2 * i & 1) r |= 1 << i;
  return r;
}
function interleave(ix, iy) {
  return spread24(ix) + 2 * spread24(iy);
}
function evenBits(n) {
  return compact24(n % TWO24) + compact24(Math.floor(n / TWO24)) * TWO12;
}
function deinterleave(n) {
  return [evenBits(n), evenBits(Math.floor(n / 2))];
}
function orderBase(order) {
  return 4 * (4 ** order - 1);
}
function checkOrder(order) {
  if (!Number.isInteger(order) || order < 0 || order > MAX_ORDER) throw new RangeError(`Norder out of range 0..${MAX_ORDER}: ${order}`);
}
function faceIxIyToTileId(face, order, ix, iy) {
  checkOrder(order);
  const n = 2 ** order;
  if (!Number.isInteger(face) || face < 0 || face > 11) throw new RangeError(`face out of range 0..11: ${face}`);
  if (!Number.isInteger(ix) || !Number.isInteger(iy) || ix < 0 || iy < 0 || ix >= n || iy >= n) {
    throw new RangeError(`ix/iy out of range 0..${n - 1}: ${ix},${iy}`);
  }
  return orderBase(order) + face * 4 ** order + interleave(ix, iy);
}
function tileIdToFaceIxIy(id) {
  if (!Number.isSafeInteger(id) || id < 0) throw new RangeError(`bad TileID: ${id}`);
  let order = 0;
  while (order < MAX_ORDER && id >= orderBase(order + 1)) order++;
  if (id >= orderBase(order + 1)) throw new RangeError(`TileID beyond Norder ${MAX_ORDER}: ${id}`);
  const npix = id - orderBase(order);
  const per = 4 ** order;
  const face = Math.floor(npix / per);
  const [ix, iy] = deinterleave(npix - face * per);
  return { face, order, ix, iy };
}

// packages/core/src/header.ts
var HEADER_LENGTH = 144;
var ROOT_AREA = 16384;
var VERSION = 1;
var MAGIC = [101, 113, 117, 97, 116];
var E7 = 1e7;
var TWO32 = 4294967296;
function getU64(dv, o) {
  const v = dv.getUint32(o + 4, true) * TWO32 + dv.getUint32(o, true);
  if (!Number.isSafeInteger(v)) throw new RangeError("uint64 too large");
  return v;
}
function readHeader(bytes) {
  if (bytes.length < HEADER_LENGTH) throw new Error("equat: header is shorter than 144 bytes");
  for (let i = 0; i < 5; i++) if (bytes[i] !== MAGIC[i]) throw new Error("equat: wrong magic number");
  if (bytes[5] !== 0 || bytes[6] !== 0) throw new Error("equat: wrong magic number (bytes 5-6 must be 0)");
  const version = bytes[7];
  if (version !== VERSION) throw new Error(`equat: unknown version ${version}`);
  const dv = new DataView(bytes.buffer, bytes.byteOffset, HEADER_LENGTH);
  let reservedNonZero = false;
  for (let i = 129; i < HEADER_LENGTH; i++) if (bytes[i] !== 0) reservedNonZero = true;
  return {
    version,
    rootOffset: getU64(dv, 8),
    rootLength: getU64(dv, 16),
    metadataOffset: getU64(dv, 24),
    metadataLength: getU64(dv, 32),
    leafOffset: getU64(dv, 40),
    leafLength: getU64(dv, 48),
    dataOffset: getU64(dv, 56),
    dataLength: getU64(dv, 64),
    numAddressedTiles: getU64(dv, 72),
    numTileEntries: getU64(dv, 80),
    numTileContents: getU64(dv, 88),
    clustered: dv.getUint8(96) === 1,
    internalCompression: dv.getUint8(97),
    tileCompression: dv.getUint8(98),
    tileType: dv.getUint8(99),
    minOrder: dv.getUint8(100),
    maxOrder: dv.getUint8(101),
    minLon: dv.getInt32(102, true) / E7,
    minLat: dv.getInt32(106, true) / E7,
    maxLon: dv.getInt32(110, true) / E7,
    maxLat: dv.getInt32(114, true) / E7,
    centerOrder: dv.getUint8(118),
    centerLon: dv.getInt32(119, true) / E7,
    centerLat: dv.getInt32(123, true) / E7,
    faceMask: dv.getUint16(127, true),
    reservedNonZero
  };
}

// packages/core/src/directory.ts
import { readVarint } from "pmtiles";
function deserializeDirectory(bytes) {
  const p = { buf: bytes, pos: 0 };
  const n = readVarint(p);
  const entries = new Array(n);
  let last = 0;
  for (let i = 0; i < n; i++) {
    last += readVarint(p);
    entries[i] = { tileId: last, offset: 0, length: 0, runLength: 1 };
  }
  for (let i = 0; i < n; i++) entries[i].runLength = readVarint(p);
  for (let i = 0; i < n; i++) entries[i].length = readVarint(p);
  for (let i = 0; i < n; i++) {
    const v = readVarint(p);
    entries[i].offset = v === 0 && i > 0 ? entries[i - 1].offset + entries[i - 1].length : v - 1;
  }
  return entries;
}

// packages/core/src/codec.ts
import { Compression } from "pmtiles";
async function decompress(data, compression) {
  if (compression === Compression.None || compression === Compression.Unknown) return data;
  if (compression === Compression.Gzip) {
    const ds = new DecompressionStream("gzip");
    const out = new Response(new Blob([data]).stream().pipeThrough(ds));
    return new Uint8Array(await out.arrayBuffer());
  }
  const name = compression === Compression.Brotli ? "brotliDecompress" : compression === Compression.Zstd ? "zstdDecompress" : "";
  if (!name) throw new Error(`unknown compression ${compression}`);
  const mod = await import(
    /* @vite-ignore */
    "node:zlib"
  ).catch(() => null);
  const fn = mod?.[name];
  if (!fn) throw new Error(`compression ${Compression[compression]} is not supported in this environment`);
  return new Promise((resolve, reject) => fn(data, (e, r) => e ? reject(e) : resolve(new Uint8Array(r))));
}

// packages/reader/src/index.ts
var LATITUDE = "authalic";
var BODY = { WGS84: "earth", GRS80: "earth", MOON: "moon", MERCURY: "mercury", VENUS: "venus", MARS: "mars" };
var KNOWN_KIND = /* @__PURE__ */ new Set(["raster-dem", "raster", "surfels"]);
function bodyOf(ellipsoid) {
  const name = String(ellipsoid ?? "WGS84").toUpperCase();
  return Object.hasOwn(BODY, name) ? BODY[name] : void 0;
}
var NOT_INDEX = /* @__PURE__ */ new Set(["equaltiles", "vector_layers", "parts"]);
var OLD_NOT_INDEX = /* @__PURE__ */ new Set(["name", "type", "description", "version"]);
var EquatArchive = class {
  constructor(source) {
    this.source = source;
  }
  source;
  header;
  /** Non-fatal problems found while opening. A viewer should show them. */
  warnings = [];
  head;
  // first bytes of the file
  rootEntries;
  metadata;
  leafCache = /* @__PURE__ */ new Map();
  leafCacheSizes = /* @__PURE__ */ new Map();
  etag;
  async init() {
    const r = await this.source.getBytes(0, ROOT_AREA);
    this.etag = r.etag;
    this.head = new Uint8Array(r.data);
    this.header = readHeader(this.head);
    const h = this.header;
    if (h.reservedNonZero) this.warnings.push("reserved header bytes are not zero: this file may use features this reader does not know");
    this.rootEntries = deserializeDirectory(await decompress(await this.bytes(h.rootOffset, h.rootLength), h.internalCompression));
    const m = h.metadataLength ? JSON.parse(new TextDecoder().decode(await decompress(await this.bytes(h.metadataOffset, h.metadataLength), h.internalCompression))) : {};
    this.metadata = m;
    this.checkMetadata(m);
    return this;
  }
  checkMetadata(m) {
    if (!m.equaltiles) this.warnings.push("metadata has no `equaltiles` section");
    else if (m.equaltiles.tileY !== "up") this.warnings.push(`unknown tileY convention: ${m.equaltiles.tileY}`);
    if (m.lat !== LATITUDE) {
      this.warnings.push(`${m.lat === void 0 ? "no `lat`" : `lat is "${m.lat}"`}, not "authalic": this is not an EqualTiles bundle, and its tiles are up to 0.128 degrees off`);
    }
    if (!this.body) this.warnings.push(`unknown ellipsoid "${m.ellipsoid}"`);
    if (m.kind !== void 0 && !KNOWN_KIND.has(m.kind)) this.warnings.push(`unknown kind "${m.kind}": skip this bundle, do not guess what its tiles are`);
  }
  /** Release the file handle of a local file. Safe to call on other sources. */
  async close() {
    await this.source.close?.();
  }
  /** "authalic" for an EqualTiles bundle. Older files that do not say are "geodetic". */
  get latitude() {
    return this.metadata?.lat ?? "geodetic";
  }
  /** What the tiles hold: "vector" when the file does not say. */
  get kind() {
    return this.metadata?.kind ?? "vector";
  }
  /** "earth", "moon", "mercury", "venus" or "mars"; undefined for an ellipsoid that ET SPEC does not name. */
  get body() {
    return bodyOf(this.metadata?.ellipsoid);
  }
  /** False when `lat` is not "authalic", or `kind` or `ellipsoid` has a value this reader does not know: the tiles must not be drawn. */
  get usable() {
    return this.body !== void 0 && this.latitude === LATITUDE && (this.kind === "vector" || KNOWN_KIND.has(this.kind));
  }
  async bytes(offset, length, signal) {
    if (this.head && offset + length <= this.head.length) return this.head.subarray(offset, offset + length);
    const r = await this.source.getBytes(offset, length, signal, this.etag);
    if (r.data.byteLength < length) throw new Error("equat: unexpected end of file");
    return new Uint8Array(r.data);
  }
  getMetadata() {
    return this.metadata ?? {};
  }
  /** The EqualTiles index.json shape for this file. `faces` comes from the stored reference values, or from the face mask. */
  getIndex() {
    const idx = {};
    const m = this.getMetadata(), old = !m.equaltiles?.archive;
    for (const [k, v] of Object.entries(m)) if (!NOT_INDEX.has(k) && !(old && OLD_NOT_INDEX.has(k))) idx[k] = v;
    if (!Array.isArray(idx.faces)) {
      idx.faces = [];
      for (let f = 0; f < 12; f++) if (this.header.faceMask & 1 << f) idx.faces.push({ face: f, file: `face${f}.pmtiles` });
    }
    idx.faces = idx.faces.map((f) => f.file ? f : { ...f, file: `face${f.face}.pmtiles` });
    return idx;
  }
  readLeaf(entry, signal) {
    return this.bytes(this.header.leafOffset + entry.offset, entry.length, signal).then((b) => decompress(b, this.header.internalCompression)).then(deserializeDirectory);
  }
  /** Cached leaf directory. The cache holds at most about 100,000 entries (a tile lookup needs a few leaves). */
  leaf(entry, signal) {
    let p = this.leafCache.get(entry.offset);
    if (!p) {
      p = this.readLeaf(entry, signal);
      p.catch(() => this.leafCache.delete(entry.offset));
      this.leafCache.set(entry.offset, p);
      this.leafCacheSizes.set(entry.offset, 0);
      void p.then((es) => {
        this.leafCacheSizes.set(entry.offset, es.length);
        let total = 0;
        for (const n of this.leafCacheSizes.values()) total += n;
        for (const key of this.leafCache.keys()) {
          if (total <= 1e5 || this.leafCache.size <= 1) break;
          if (key === entry.offset) continue;
          total -= this.leafCacheSizes.get(key) ?? 0;
          this.leafCache.delete(key);
          this.leafCacheSizes.delete(key);
        }
      }, () => {
      });
    }
    return p;
  }
  async findEntry(tileId, signal) {
    let entries = this.rootEntries;
    for (let depth = 0; depth < 4; depth++) {
      const e = findTile(entries, tileId);
      if (!e) return void 0;
      if (e.runLength > 0) return e;
      entries = await this.leaf(e, signal);
    }
    throw new Error("equat: directories are nested too deeply");
  }
  /** Stored bytes of a tile, or undefined if the file has no such tile. */
  async getTile(face, order, ix, iy, opts = {}) {
    if (!(this.header.faceMask & 1 << face)) return void 0;
    if (order < this.header.minOrder || order > this.header.maxOrder) return void 0;
    return this.getTileById(faceIxIyToTileId(face, order, ix, iy), opts);
  }
  async getTileById(tileId, opts = {}) {
    const e = await this.findEntry(tileId, opts.signal);
    if (!e) return void 0;
    const data = await this.bytes(this.header.dataOffset + e.offset, e.length, opts.signal);
    return opts.decompress ? decompress(data, this.header.tileCompression) : data;
  }
  /** Every tile entry (runs are not expanded), in TileID order. Walks all leaf directories. */
  async *entries() {
    for (const e of this.rootEntries) {
      if (e.runLength > 0) yield e;
      else for (const l of await this.readLeaf(e)) yield l;
    }
  }
  /** Every addressed tile with its coordinates; runs are expanded. */
  async *tiles() {
    for await (const e of this.entries()) {
      for (let r = 0; r < e.runLength; r++) {
        yield { ...tileIdToFaceIxIy(e.tileId + r), tileId: e.tileId + r, offset: e.offset, length: e.length };
      }
    }
  }
};
function httpSource(url) {
  const source = new FetchSource(url);
  const ua = globalThis.navigator?.userAgent ?? "";
  if (/Chrome|Chromium|Edg|OPR/.test(ua)) source.chromeWindowsNoCache = true;
  return source;
}
async function open(input) {
  let source;
  if (typeof input === "string" || input instanceof URL) {
    const s = String(input);
    if (/^https?:\/\//i.test(s)) source = httpSource(s);
    else source = await (await Promise.resolve().then(() => (init_node(), node_exports))).nodeFileSource(s.replace(/^file:\/\//, ""));
  } else if (typeof Blob !== "undefined" && input instanceof Blob) {
    source = new FileSource(input);
  } else {
    source = input;
  }
  return new EquatArchive(source).init();
}
export {
  EquatArchive,
  KNOWN_KIND,
  LATITUDE,
  bodyOf,
  httpSource,
  open
};
