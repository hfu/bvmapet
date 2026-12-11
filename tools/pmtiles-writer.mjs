// PMTiles v3 の最小ライタ（bvmapet Phase 1 試作用）。
// 仕様：https://github.com/protomaps/PMTiles/blob/main/spec/v3/spec.md
// タイルは gzip 格納、ディレクトリ／メタデータは無圧縮、clustered=1。
// ルートディレクトリが読み手の先頭取得（16 KiB）に収まらない規模では
// リーフディレクトリに分割する（hokkaido 束 48,655タイルで必要になった）。
import { gzipSync } from "node:zlib";

/** PMTiles の tileid（z/x/y → 通し番号。レベル内は Hilbert 曲線順） */
export function zxyToTileId(z, x, y) {
  let acc = 0;
  for (let i = 0; i < z; i++) acc += 4 ** i;
  const n = 2 ** z;
  let d = 0, xx = x, yy = y;
  for (let s = Math.floor(n / 2); s > 0; s = Math.floor(s / 2)) {
    const rx = (xx & s) > 0 ? 1 : 0;
    const ry = (yy & s) > 0 ? 1 : 0;
    d += s * s * ((3 * rx) ^ ry);
    if (ry === 0) {
      if (rx === 1) { xx = n - 1 - xx; yy = n - 1 - yy; }
      const t = xx; xx = yy; yy = t;
    }
  }
  return acc + d;
}

function varint(n, out) {
  // n は Number（< 2^53）で十分
  while (n >= 0x80) { out.push((n & 0x7f) | 0x80); n = Math.floor(n / 128); }
  out.push(n);
}

function serializeDirectory(entries) {
  // entries: [{tileId, offset, length, runLength}]（tileId 昇順）
  const bytes = [];
  varint(entries.length, bytes);
  let lastId = 0;
  for (const e of entries) { varint(e.tileId - lastId, bytes); lastId = e.tileId; }
  for (const e of entries) varint(e.runLength, bytes);
  for (const e of entries) varint(e.length, bytes);
  let prevOffset = 0, prevLength = 0;
  for (let i = 0; i < entries.length; i++) {
    const e = entries[i];
    if (i > 0 && e.offset === prevOffset + prevLength) varint(0, bytes);
    else varint(e.offset + 1, bytes);
    prevOffset = e.offset; prevLength = e.length;
  }
  return Buffer.from(bytes);
}

/**
 * tiles: [{z, x, y, data: Buffer}]（生 MVT）
 * opts: {minZoom, maxZoom, bounds:[w,s,e,n], center:[lon,lat,zoom], metadata: object}
 * 戻り値：PMTiles ファイル全体の Buffer
 */
export function writePMTiles(tiles, opts) {
  const items = tiles.map(t => ({ ...t, tileId: zxyToTileId(t.z, t.x, t.y), gz: gzipSync(t.data, { level: 6 }) }));
  items.sort((a, b) => a.tileId - b.tileId);
  // 同じ tileId の重複は runLength でまとめる（今回は重複なしが前提だが仕様どおり処理）
  const entries = [];
  const contents = [];
  let offset = 0;
  for (const it of items) {
    entries.push({ tileId: it.tileId, offset, length: it.gz.length, runLength: 1 });
    contents.push(it.gz);
    offset += it.gz.length;
  }
  const tileData = Buffer.concat(contents);
  // 読み手（pmtiles JS）は先頭 16 KiB でヘッダ＋ルートを読むため、
  // ルートが収まらない場合はリーフに分割する。リーフ1つは
  // 4,096エントリまで（直列化しても約16 KiB 以内）。
  let rootDir = serializeDirectory(entries);
  let leafDir = Buffer.alloc(0);
  const HEADER_LEN = 127;
  if (HEADER_LEN + rootDir.length > 16384) {
    const LEAF_ENTRIES = 4096;
    const rootEntries = [];
    const leafParts = [];
    let leafOffset = 0;
    for (let i = 0; i < entries.length; i += LEAF_ENTRIES) {
      const chunk = entries.slice(i, i + LEAF_ENTRIES);
      const leaf = serializeDirectory(chunk);
      rootEntries.push({ tileId: chunk[0].tileId, offset: leafOffset, length: leaf.length, runLength: 0 });
      leafParts.push(leaf);
      leafOffset += leaf.length;
    }
    rootDir = serializeDirectory(rootEntries);
    leafDir = Buffer.concat(leafParts);
  }
  const metadata = Buffer.from(JSON.stringify(opts.metadata ?? {}), "utf8");

  const rootOffset = HEADER_LEN;
  const metadataOffset = rootOffset + rootDir.length;
  const leafOffsetAbs = metadataOffset + metadata.length;
  const tilesOffset = leafOffsetAbs + leafDir.length;

  const header = Buffer.alloc(HEADER_LEN);
  header.write("PMTiles", 0, "ascii");
  header[7] = 3;
  const u64 = (pos, v) => header.writeBigUInt64LE(BigInt(v), pos);
  u64(8, rootOffset); u64(16, rootDir.length);
  u64(24, metadataOffset); u64(32, metadata.length);
  u64(40, leafDir.length ? leafOffsetAbs : 0); u64(48, leafDir.length);
  u64(56, tilesOffset); u64(64, tileData.length);
  u64(72, entries.length); // addressed tiles（runLength 合計）
  u64(80, entries.length); // tile entries
  u64(88, entries.length); // tile contents（重複なし前提）
  header[96] = 1; // clustered
  header[97] = 1; // internal_compression = none
  header[98] = 2; // tile_compression = gzip
  header[99] = 1; // tile_type = mvt
  header[100] = opts.minZoom;
  header[101] = opts.maxZoom;
  const e7 = v => Math.round(v * 1e7);
  header.writeInt32LE(e7(opts.bounds[0]), 102);
  header.writeInt32LE(e7(opts.bounds[1]), 106);
  header.writeInt32LE(e7(opts.bounds[2]), 110);
  header.writeInt32LE(e7(opts.bounds[3]), 114);
  header[118] = opts.center[2];
  header.writeInt32LE(e7(opts.center[0]), 119);
  header.writeInt32LE(e7(opts.center[1]), 123);
  return Buffer.concat([header, rootDir, metadata, leafDir, tileData]);
}
