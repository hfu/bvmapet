// bvmapet bake tool: Mercator vector tiles (MLT) -> EqualTiles
// bundle (HEALPix face-coordinate MVT in per-face PMTiles).
//
//   node tools/bake.mjs --bbox w,s,e,n --orders 11,12,13,14 \
//     --out <dir> [--source <url-template>] [--cache <dir>] \
//     [--name <s>] [--description <s>] [--attribution <s>] \
//     [--source-desc <s>]
//   --bboxes w,s,e,n;w,s,e,n;...  (union of boxes, instead of --bbox)
//   [--concurrency <n>]  (source fetch parallelism, default 6)
//
// The source zoom for an order is order + 2 (the bake
// correspondence Order = Z - 2: equal quantization step /
// simplification tolerance on the ground). Source tiles are
// fetched only where they intersect a target cell (plus a
// one-tile ring for stitching partners), and pruned where an
// ancestor tile (down to the coarsest job zoom) is empty, so
// sea areas do not cost a fetch per tile. Empty responses
// (204/404) are cached as markers. Cells with no features are
// not written (no empty tiles); coverage is the box union,
// recorded in index.json / stats.json.
//
// Stitching (the heart of this tool): each source tile carries
// every feature intersecting a buffer box around its core,
// clipped to that box, so boundary-crossing features appear as
// overlapping copies. Taking only copies inside the core would
// drop them everywhere. Instead each copy is clipped to its
// tile core (core fragments tile the plane without overlap),
// then fragments of the same layer and properties are stitched
// back: polygons by cancelling shared seam edges on core
// boundaries, lines by joining degree-2 boundary endpoints,
// points by deduplication. After stitching, seams remain only
// at HEALPix cell boundaries. Cell assignment and MVT encoding
// are this repository's own (tools/cellassign.mjs,
// tools/mvt-encode.mjs); HEALPix math is src/hpx-source/.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { gzipSync } from "node:zlib";
import decodeTile from "@maplibre/mlt/dist/mltDecoder.js";
import { assignToCells, cellsInBbox } from "./cellassign.mjs";
import { encodeMVT } from "./mvt-encode.mjs";
import { writePMTiles } from "./pmtiles-writer.mjs";
import { lonLatToNest, cellOf, hpxBoundary, hpxTilePointLonLat } from "../src/hpx-source/healpix.js";

const args = {};
for (let i = 2; i < process.argv.length; i += 2) args[process.argv[i].replace(/^--/, "")] = process.argv[i + 1];
if ((!args.bbox && !args.bboxes) || !args.orders || !args.out) {
  console.error("usage: node tools/bake.mjs (--bbox w,s,e,n | --bboxes w,s,e,n;...) --orders 11,12,13,14 --out <dir> [--source <tpl>] [--cache <dir>]");
  process.exit(1);
}
const BBOXES = (args.bboxes ?? args.bbox).split(";").map(b => b.split(",").map(Number));
const BBOX = [
  Math.min(...BBOXES.map(b => b[0])), Math.min(...BBOXES.map(b => b[1])),
  Math.max(...BBOXES.map(b => b[2])), Math.max(...BBOXES.map(b => b[3])),
];
const inAnyBox = (lon, lat) => BBOXES.some(([w, s, e, n]) => lon >= w && lon <= e && lat >= s && lat <= n);
const CONCURRENCY = Number(args.concurrency ?? 6);
const ORDERS = args.orders.split(",").map(Number);
const MIN_ORDER = Math.min(...ORDERS), MAX_ORDER = Math.max(...ORDERS);
const OUT = args.out;
const CACHE = args.cache ?? `${OUT}/cache`;
const SOURCE_TPL = args.source ?? "https://stars.optgeo.org/bvmap-koicha/{z}/{x}/{y}";
const NAME = args.name ?? "bvmapet — bvmap-koicha in EqualTiles";
const DESCRIPTION = args.description ?? "bvmap-koicha (dwg7; processed from GSI optimal_bvmap) baked into HEALPix face coordinates at Order = Z - 2. Features split at source tile boundaries are stitched before cell assignment, so seams remain only at cell boundaries. Coordinates inside tiles are HEALPix face coordinates, y up. Not Web Mercator.";
const ATTRIBUTION = args.attribution ?? "国土地理院最適化ベクトルタイルを加工した bvmap-koicha（dwg7）";
const SOURCE_DESC = args["source-desc"] ?? `bvmap-koicha (dwg7, processed from GSI optimal_bvmap), orders ${ORDERS.join("/")} at Order = Z - 2, source-tile-boundary fragments stitched before cell assignment, coverage boxes ${BBOXES.map(b => b.join(",")).join(";")}`;
mkdirSync(CACHE, { recursive: true });
mkdirSync(OUT, { recursive: true });

const EXTENT = 4096;
let SRC_EXTENT = 4096; // measured per job (koicha: z13-15 = 8192, z16 = 4096)
const JOBS = ORDERS.map(order => ({ order, z: order + 2 }));
const GT = { POINT: 0, LINESTRING: 1, POLYGON: 2, MULTIPOINT: 3, MULTILINESTRING: 4, MULTIPOLYGON: 5 };

function loadCells(order) {
  const cells = new Set();
  for (const box of BBOXES) for (const npix of cellsInBbox(box, order)) cells.add(npix);
  return { cells };
}
const lonToTileX = (lon, z) => Math.floor((lon + 180) / 360 * 2 ** z);
const latToTileY = (lat, z) => {
  const r = lat * Math.PI / 180;
  return Math.floor((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2 * 2 ** z);
};

const fetchStats = { network: 0, cacheHits: 0, empty: 0, bytes: 0 };
async function fetchTile(z, x, y) {
  const path = `${CACHE}/${z}-${x}-${y}.mlt`;
  const emptyPath = `${CACHE}/${z}-${x}-${y}.empty`;
  if (existsSync(emptyPath)) { fetchStats.cacheHits++; return null; }
  if (existsSync(path)) {
    const buf = readFileSync(path);
    if (buf.length) { fetchStats.cacheHits++; return buf; }
    writeFileSync(emptyPath, ""); // legacy zero-byte cache entry
    return null;
  }
  const url = SOURCE_TPL.replace("{z}", z).replace("{x}", x).replace("{y}", y);
  let lastErr;
  for (let attempt = 0; attempt < 4; attempt++) {
    try {
      const res = await fetch(url, { headers: { "User-Agent": "bvmapet-bake (hfu; EqualTiles trial)" } });
      fetchStats.network++;
      if (res.status === 404 || res.status === 204) {
        writeFileSync(emptyPath, "");
        fetchStats.empty++;
        return null;
      }
      if (!res.ok) throw new Error(`${url} -> ${res.status}`);
      const buf = Buffer.from(await res.arrayBuffer());
      if (!buf.length) {
        writeFileSync(emptyPath, "");
        fetchStats.empty++;
        return null;
      }
      fetchStats.bytes += buf.length;
      writeFileSync(path, buf);
      return buf;
    } catch (err) {
      lastErr = err;
      await new Promise(r => setTimeout(r, 400 * (attempt + 1)));
    }
  }
  throw lastErr;
}
async function fetchMany(list) {
  // list: [[z, x, y], ...]; returns Map "z/x/y" -> Buffer (non-empty only)
  const out = new Map();
  let i = 0;
  async function worker() {
    while (i < list.length) {
      const [z, x, y] = list[i++];
      const buf = await fetchTile(z, x, y);
      if (buf) out.set(`${z}/${x}/${y}`, buf);
    }
  }
  await Promise.all(Array.from({ length: Math.min(CONCURRENCY, list.length || 1) }, worker));
  return out;
}

function cleanProps(props) {
  const out = {};
  for (const [k, v] of Object.entries(props ?? {})) {
    if (typeof v === "string" || typeof v === "number" || typeof v === "boolean") out[k] = v;
  }
  return out;
}
const propsKey = props => JSON.stringify(Object.entries(props).sort(([a], [b]) => (a < b ? -1 : 1)));
const ptKey = (x, y) => `${x},${y}`;
function signedArea2(ring) {
  let a = 0n;
  for (let i = 0; i < ring.length; i++) {
    const [x1, y1] = ring[i], [x2, y2] = ring[(i + 1) % ring.length];
    a += BigInt(x1) * BigInt(y2) - BigInt(x2) * BigInt(y1);
  }
  return a;
}
function dedupePts(part) {
  const out = [];
  for (const p of part) {
    const q = out[out.length - 1];
    if (!q || q[0] !== p[0] || q[1] !== p[1]) out.push(p);
  }
  return out;
}
// 点がリングの内部（境界上を含む）にあるか。座標は整数・相対差分で計算する。
function pointInRing(px, py, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i], [xj, yj] = ring[j];
    const cross = (px - xi) * (yj - yi) - (py - yi) * (xj - xi);
    if (cross === 0 && px >= Math.min(xi, xj) && px <= Math.max(xi, xj) && py >= Math.min(yi, yj) && py <= Math.max(yi, yj)) return true;
    if (yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
function ringBbox(ring) {
  let x0 = 1e18, y0 = 1e18, x1 = -1e18, y1 = -1e18;
  for (const [x, y] of ring) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  return [x0, y0, x1, y1];
}

// ================================================================
// 核での切り取り（グローバル整数座標、交点は最近接整数へ丸める）
// 両側のタイルが同じ線・同じ線分から交点を計算するので、丸めは一致する
// （線分がバッファ切断で細分されている場合に ±1 ずれることがあり得る。
//  その場合は接合が失敗して断片のまま出る。failedGroups で数える。）
// ================================================================
function clipRingToBox(ring, x0, y0, x1, y1) {
  // Sutherland–Hodgman。凹リングでは切り取り境界に沿う往復辺（bridge）が生じるが、
  // 接合側で断片内の逆向き辺対として打ち消す。
  let pts = ring;
  const planes = [
    { inside: p => p[0] >= x0, cut: (a, b) => { const t = (x0 - a[0]) / (b[0] - a[0]); return [x0, Math.round(a[1] + t * (b[1] - a[1]))]; } },
    { inside: p => p[0] <= x1, cut: (a, b) => { const t = (x1 - a[0]) / (b[0] - a[0]); return [x1, Math.round(a[1] + t * (b[1] - a[1]))]; } },
    { inside: p => p[1] >= y0, cut: (a, b) => { const t = (y0 - a[1]) / (b[1] - a[1]); return [Math.round(a[0] + t * (b[0] - a[0])), y0]; } },
    { inside: p => p[1] <= y1, cut: (a, b) => { const t = (y1 - a[1]) / (b[1] - a[1]); return [Math.round(a[0] + t * (b[0] - a[0])), y1]; } },
  ];
  for (const pl of planes) {
    if (!pts.length) break;
    const out = [];
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length];
      const ain = pl.inside(a), bin = pl.inside(b);
      if (ain) out.push(a);
      if (ain !== bin) out.push(pl.cut(a, b));
    }
    pts = out;
  }
  pts = dedupePts(pts);
  if (pts.length > 1 && pts[0][0] === pts[pts.length - 1][0] && pts[0][1] === pts[pts.length - 1][1]) pts = pts.slice(0, -1);
  if (pts.length < 3 || signedArea2(pts) === 0n) return null;
  return pts;
}
function clipLineToBox(pts, x0, y0, x1, y1) {
  // Liang–Barsky を線分ごとに適用し、繋がる断片をまとめる
  const pieces = [];
  let cur = null;
  for (let i = 0; i + 1 < pts.length; i++) {
    const [ax, ay] = pts[i], [bx, by] = pts[i + 1];
    const dx = bx - ax, dy = by - ay;
    let t0 = 0, t1 = 1, ok = true;
    const tests = [[-dx, ax - x0], [dx, x1 - ax], [-dy, ay - y0], [dy, y1 - ay]];
    for (const [p, q] of tests) {
      if (p === 0) { if (q < 0) { ok = false; break; } }
      else {
        const t = q / p;
        if (p < 0) { if (t > t1) { ok = false; break; } if (t > t0) t0 = t; }
        else { if (t < t0) { ok = false; break; } if (t < t1) t1 = t; }
      }
    }
    if (!ok) { cur = null; continue; }
    const p0 = [Math.round(ax + t0 * dx), Math.round(ay + t0 * dy)];
    const p1 = [Math.round(ax + t1 * dx), Math.round(ay + t1 * dy)];
    if (cur && cur[cur.length - 1][0] === p0[0] && cur[cur.length - 1][1] === p0[1]) {
      if (p1[0] !== p0[0] || p1[1] !== p0[1]) cur.push(p1);
    } else {
      cur = (p1[0] === p0[0] && p1[1] === p0[1]) ? null : [p0, p1];
      if (cur) pieces.push(cur);
    }
    if (t1 < 1) cur = null; // 箱の外へ出た
  }
  return pieces.map(dedupePts).filter(p => p.length >= 2);
}

// ---- 距離（m・局所近似、Phase 1 と同じ） ----
const M_PER_DEG_LAT = 111132.92, M_PER_DEG_LON0 = 111319.49;
function ptSegDistM(p, a, b) {
  const cos = Math.cos(p[1] * Math.PI / 180);
  const px = p[0] * M_PER_DEG_LON0 * cos, py = p[1] * M_PER_DEG_LAT;
  const ax = a[0] * M_PER_DEG_LON0 * cos, ay = a[1] * M_PER_DEG_LAT;
  const bx = b[0] * M_PER_DEG_LON0 * cos, by = b[1] * M_PER_DEG_LAT;
  const dx = bx - ax, dy = by - ay;
  const L2 = dx * dx + dy * dy;
  let t = L2 === 0 ? 0 : ((px - ax) * dx + (py - ay) * dy) / L2;
  t = Math.max(0, Math.min(1, t));
  const ex = ax + t * dx - px, ey = ay + t * dy - py;
  return Math.hypot(ex, ey);
}
function distToGeomM(p, geom) {
  let best = Infinity;
  for (const part of geom.coords) {
    if (geom.type === "point") { for (const q of part) best = Math.min(best, ptSegDistM(p, q, q)); continue; }
    for (let i = 0; i + 1 < part.length; i++) best = Math.min(best, ptSegDistM(p, part[i], part[i + 1]));
    if (geom.type === "polygon" && part.length > 2) best = Math.min(best, ptSegDistM(p, part[part.length - 1], part[0]));
  }
  return best;
}

// グローバルピクセル座標（ズーム z の全タイルを通した整数座標）→ 経緯度
function pxToLonLat(gx, gy, z) {
  const n = 2 ** z * SRC_EXTENT;
  const lon = gx / n * 360 - 180;
  const lat = Math.atan(Math.sinh(Math.PI * (1 - 2 * (gy / n)))) * 180 / Math.PI;
  return [lon, lat];
}
function signedAreaLL(ring) {
  let a = 0;
  for (let i = 0; i < ring.length; i++) {
    const [x1, y1] = ring[i], [x2, y2] = ring[(i + 1) % ring.length];
    a += x1 * y2 - x2 * y1;
  }
  return a / 2;
}

// ================================================================
// 接合（ポリゴン）
// 核で切り取った断片のリングの辺のうち、核境界線上にある辺（seam edge）を
// 相手方の逆向き辺と打ち消し、残りの辺を繋ぎ直して大きなリングにする。
// 断片内の往復辺（Sutherland–Hodgman の bridge やスリット）は先に打ち消す。
// ================================================================
const onVLine = x => x % SRC_EXTENT === 0;
const onHLine = y => y % SRC_EXTENT === 0;
const isSeamEdge = (a, b) =>
  (a[0] === b[0] && onVLine(a[0])) || (a[1] === b[1] && onHLine(a[1]));
const touchesBoundary = ring => {
  for (let i = 0; i < ring.length; i++)
    if (isSeamEdge(ring[i], ring[(i + 1) % ring.length])) return true;
  return false;
};
function countSeamEdges(rings) {
  let n = 0;
  for (const ring of rings)
    for (let i = 0; i < ring.length; i++)
      if (isSeamEdge(ring[i], ring[(i + 1) % ring.length])) n++;
  return n;
}

// 断片内でのリングの役割：断片内の他のリングに含まれる深さの偶奇で決める
function classifyFragmentRings(rings) {
  const roles = rings.map(() => "outer");
  for (let i = 0; i < rings.length; i++) {
    let depth = 0;
    for (let j = 0; j < rings.length; j++) {
      if (i === j) continue;
      let inside = null;
      for (const [vx, vy] of rings[i]) {
        let onB = false;
        for (let k = 0, l = rings[j].length - 1; k < rings[j].length; l = k++) {
          const [xi, yi] = rings[j][k], [xj, yj] = rings[j][l];
          const cross = (vx - xi) * (yj - yi) - (vy - yi) * (xj - xi);
          if (cross === 0 && vx >= Math.min(xi, xj) && vx <= Math.max(xi, xj) && vy >= Math.min(yi, yj) && vy <= Math.max(yi, yj)) { onB = true; break; }
        }
        if (!onB) { inside = pointInRing(vx, vy, rings[j]); break; }
      }
      if (inside) depth++;
    }
    roles[i] = depth % 2 === 0 ? "outer" : "hole";
  }
  return roles;
}

// frags: [{rings: [[[x,y],...], ...], props, id}]（同一レイヤー・同一プロパティ）
// 共有 seam edge で繋がる断片同士を連結成分に分け、成分ごとに接合する。
// 1つの断片の不整合（丸めずれ等）がグループ全体を巻き込まないため。
function stitchPolygons(frags, stats, layer, props) {
  const passthrough = [], boundary = [];
  for (const f of frags) (f.rings.some(touchesBoundary) ? boundary : passthrough).push(f);
  const out = passthrough.map(f => ({ rings: f.rings, fragCount: 1, id: f.id }));
  if (!boundary.length) return out;

  // 境界線上の頂点の索引（noding 用）
  const vLinePts = new Map(), hLinePts = new Map();
  for (const f of boundary) for (const ring of f.rings) for (const [x, y] of ring) {
    if (onVLine(x)) { if (!vLinePts.has(x)) vLinePts.set(x, new Set()); vLinePts.get(x).add(y); }
    if (onHLine(y)) { if (!hLinePts.has(y)) hLinePts.set(y, new Set()); hLinePts.get(y).add(x); }
  }
  const nodeEdge = (a, b) => {
    const pts = [a];
    if (isSeamEdge(a, b)) {
      if (a[0] === b[0]) {
        const ys = [...(vLinePts.get(a[0]) ?? [])].filter(y => y > Math.min(a[1], b[1]) && y < Math.max(a[1], b[1])).sort((p, q) => p - q);
        if (a[1] > b[1]) ys.reverse();
        for (const y of ys) pts.push([a[0], y]);
      } else {
        const xs = [...(hLinePts.get(a[1]) ?? [])].filter(x => x > Math.min(a[0], b[0]) && x < Math.max(a[0], b[0])).sort((p, q) => p - q);
        if (a[0] > b[0]) xs.reverse();
        for (const x of xs) pts.push([x, a[1]]);
      }
    }
    pts.push(b);
    return pts;
  };

  // 辺の収集：断片内の逆向き辺対（bridge）を先に打ち消し、残りを全体で打ち消す。
  // 全体で打ち消し合った辺の断片同士を union-find で繋ぐ（連結成分）。
  const parent = boundary.map((_, i) => i);
  const find = i => { while (parent[i] !== i) { parent[i] = parent[parent[i]]; i = parent[i]; } return i; };
  const union = (a, b) => { const ra = find(a), rb = find(b); if (ra !== rb) parent[rb] = ra; };
  const edges = [];
  const seamMap = new Map();
  const fragArea = boundary.map(() => 0n);
  boundary.forEach((f, fi) => {
    const roles = classifyFragmentRings(f.rings);
    const fragEdges = [];
    f.rings.forEach((ring, ri) => {
      fragArea[fi] += signedArea2(ring);
      for (let i = 0; i < ring.length; i++) {
        const pts = nodeEdge(ring[i], ring[(i + 1) % ring.length]);
        for (let k = 0; k + 1 < pts.length; k++)
          fragEdges.push({ a: pts[k], b: pts[k + 1], frag: fi, role: roles[ri], dead: false });
      }
    });
    const local = new Map();
    for (const e of fragEdges) {
      if (!isSeamEdge(e.a, e.b)) continue;
      const rk = `${e.b[0]},${e.b[1]},${e.a[0]},${e.a[1]}`;
      const partner = local.get(rk);
      if (partner && !partner.dead) {
        partner.dead = true; e.dead = true; stats.bridgeCancelled++;
      } else {
        local.set(`${e.a[0]},${e.a[1]},${e.b[0]},${e.b[1]}`, e);
      }
    }
    for (const e of fragEdges) {
      if (!e.dead && isSeamEdge(e.a, e.b)) {
        const rk = `${e.b[0]},${e.b[1]},${e.a[0]},${e.a[1]}`;
        const partner = seamMap.get(rk);
        if (partner && !partner.dead) {
          partner.dead = true; e.dead = true; stats.cancelledSeamEdges++;
          union(fi, partner.frag);
        } else {
          seamMap.set(`${e.a[0]},${e.a[1]},${e.b[0]},${e.b[1]}`, e);
        }
      }
      edges.push(e);
    }
  });
  const live = edges.filter(e => !e.dead);
  for (const e of live) {
    if (!isSeamEdge(e.a, e.b)) continue;
    const rb = stats.rangeBox;
    const onRange = rb && ((e.a[0] === e.b[0] && (e.a[0] === rb[0] || e.a[0] === rb[2])) ||
                           (e.a[1] === e.b[1] && (e.a[1] === rb[1] || e.a[1] === rb[3])));
    if (onRange) stats.uncancelledSeamRangeEdge++; else stats.uncancelledSeamInternal++;
  }

  // 成分ごとに辺を繋ぎ直す
  const comps = new Map(); // root -> {frags: [fi], edges: [e]}
  boundary.forEach((f, fi) => {
    const r = find(fi);
    if (!comps.has(r)) comps.set(r, { frags: [], edges: [] });
    comps.get(r).frags.push(fi);
  });
  for (const e of live) comps.get(find(e.frag)).edges.push(e);
  stats.components = (stats.components ?? 0) + comps.size;

  for (const comp of comps.values()) {
    const compEdges = comp.edges;
    const adj = new Map();
    compEdges.forEach((e, i) => {
      const k = ptKey(e.a[0], e.a[1]);
      if (!adj.has(k)) adj.set(k, []);
      adj.get(k).push(i);
    });
    // 頂点で複数の辺が交わる場合（リング同士が点で接する等）の辺の選び方：
    // 入ってきた方向の逆向きから時計回りに最初に現れる未使用の出辺を選ぶ
    // （面を常に同じ側に保つ標準的な辿り方）。貪欲に選ぶと辺が孤立して失敗する。
    const edgeAngle = compEdges.map(e => Math.atan2(e.b[1] - e.a[1], e.b[0] - e.a[0]));
    const used = new Array(compEdges.length).fill(false);
    const rings = [];
    let failed = false;
    for (let s = 0; s < compEdges.length && !failed; s++) {
      if (used[s]) continue;
      const start = compEdges[s].a;
      const pts = [start];
      const fragSet = new Set(), roleSet = new Set();
      let cur = s;
      for (;;) {
        used[cur] = true;
        const e = compEdges[cur];
        fragSet.add(e.frag); roleSet.add(e.role);
        pts.push(e.b);
        if (e.b[0] === start[0] && e.b[1] === start[1] && pts.length > 2) {
          // 開始点に戻った。ただし開始点に未使用の出辺が残っていれば
          // それは別のリングなので、ここで閉じてよい。
          break;
        }
        const nexts = (adj.get(ptKey(e.b[0], e.b[1])) ?? []).filter(i => !used[i]);
        if (!nexts.length) { failed = true; break; }
        if (nexts.length === 1) { cur = nexts[0]; continue; }
        const back = Math.atan2(e.a[1] - e.b[1], e.a[0] - e.b[0]);
        let best = -1, bestDelta = Infinity;
        for (const i of nexts) {
          // back から時計回り（角度減少方向）の回転量
          let delta = back - edgeAngle[i];
          while (delta <= 0) delta += 2 * Math.PI;
          while (delta > 2 * Math.PI) delta -= 2 * Math.PI;
          if (delta < bestDelta) { bestDelta = delta; best = i; }
        }
        cur = best;
      }
      if (!failed) {
        pts.pop();
        if (pts.length >= 3) rings.push({ pts, frags: fragSet, roles: roleSet });
        else failed = true;
      }
    }
    let areaBefore = 0n, areaAfter = 0n;
    for (const fi of comp.frags) areaBefore += fragArea[fi];
    if (!failed) for (const r of rings) areaAfter += signedArea2(r.pts);
    if (failed || areaAfter !== areaBefore) {
      stats.failedGroups++;
      stats.failedFragments = (stats.failedFragments ?? 0) + comp.frags.length;
      if ((stats.failedSamples ??= []).length < 8)
        stats.failedSamples.push({ layer, props, fragments: comp.frags.length, reason: failed ? "walk" : "area" });
      for (const fi of comp.frags) out.push({ rings: boundary[fi].rings, fragCount: 1, id: boundary[fi].id });
      continue;
    }
    // リングの役割の確定（混ざった場合は包含で解く）
    for (const r of rings) {
      if (r.roles.size === 1) r.role = [...r.roles][0];
      else stats.ambiguousRings++;
    }
    const ambiguous = rings.filter(r => !r.role);
    if (ambiguous.length) {
      const boxes = rings.map(r => ringBbox(r.pts));
      for (const r of ambiguous) {
        const bi = rings.indexOf(r);
        const [bx0, by0, bx1, by1] = boxes[bi];
        let depth = 0;
        for (let j = 0; j < rings.length; j++) {
          if (j === bi) continue;
          const [cx0, cy0, cx1, cy1] = boxes[j];
          if (cx0 > bx0 || cy0 > by0 || cx1 < bx1 || cy1 < by1) continue;
          let inside = null;
          outer: for (const [vx, vy] of r.pts) {
            let onB = false;
            for (let k = 0, l = rings[j].pts.length - 1; k < rings[j].pts.length; l = k++) {
              const [xi, yi] = rings[j].pts[k], [xj, yj] = rings[j].pts[l];
              const cross = (vx - xi) * (yj - yi) - (vy - yi) * (xj - xi);
              if (cross === 0 && vx >= Math.min(xi, xj) && vx <= Math.max(xi, xj) && vy >= Math.min(yi, yj) && vy <= Math.max(yi, yj)) { onB = true; break; }
            }
            if (!onB) { inside = pointInRing(vx, vy, rings[j].pts); break outer; }
          }
          if (inside) depth++;
        }
        r.role = depth % 2 === 0 ? "outer" : "hole";
      }
    }
    // 外周ごとに地物を組み立てる（穴は包含する最小の外周へ）
    const outers = rings.filter(r => r.role === "outer");
    const holes = rings.filter(r => r.role === "hole");
    const features = outers.map(o => ({ rings: [o.pts], roles: ["outer"], fragCount: o.frags.size, fragSet: o.frags, id: undefined }));
    const outerBoxes = outers.map(o => ringBbox(o.pts));
    for (const h of holes) {
      let best = -1, bestArea = Infinity;
      const [hx0, hy0, hx1, hy1] = ringBbox(h.pts);
      for (let i = 0; i < outers.length; i++) {
        const [ox0, oy0, ox1, oy1] = outerBoxes[i];
        if (ox0 > hx0 || oy0 > hy0 || ox1 < hx1 || oy1 < hy1) continue;
        let inside = false;
        for (const [vx, vy] of h.pts) if (pointInRing(vx, vy, outers[i].pts)) { inside = true; break; }
        if (!inside) continue;
        const area = (ox1 - ox0) * (oy1 - oy0);
        if (area < bestArea) { bestArea = area; best = i; }
      }
      if (best >= 0) {
        features[best].rings.push(h.pts);
        features[best].roles.push("hole");
        for (const f of h.frags) features[best].fragSet.add(f);
        features[best].fragCount = features[best].fragSet.size;
      } else {
        stats.orphanHoles++;
        features.push({ rings: [h.pts], roles: ["outer"], fragCount: h.frags.size, fragSet: h.frags, id: undefined });
      }
    }
    for (const f of features) {
      if (f.fragCount >= 2) stats.joinedPolygons++;
      const firstFrag = boundary[Math.min(...f.fragSet)];
      f.id = firstFrag?.id;
      delete f.fragSet;
      out.push(f);
    }
  }
  return out;
}

// ================================================================
// 接合（線）：核境界線上にある端点同士を、次数2の点でのみ繋ぐ。
// 境界線に沿う線は両タイルから同一のパーツとして現れるので重複を除く。
// ================================================================
function stitchLines(partsIn, stats) {
  const seen = new Set();
  const deduped = [];
  for (const p of partsIn) {
    const k1 = JSON.stringify(p.pts);
    const k2 = JSON.stringify([...p.pts].reverse());
    if (seen.has(k1) || seen.has(k2)) { stats.dedupedLineParts++; continue; }
    seen.add(k1);
    deduped.push(p);
  }
  const parts = deduped.map(p => ({ pts: p.pts, fragCount: 1, used: false, closed: false, id: p.id }));
  const isBoundaryPt = p => onVLine(p[0]) || onHLine(p[1]);
  const ends = new Map();
  parts.forEach((p, idx) => {
    if (p.pts.length < 2) return;
    const first = p.pts[0], last = p.pts[p.pts.length - 1];
    if (first[0] === last[0] && first[1] === last[1]) { p.closed = true; return; }
    for (const [pt, end] of [[first, 0], [last, 1]]) {
      const k = ptKey(pt[0], pt[1]);
      if (!ends.has(k)) ends.set(k, []);
      ends.get(k).push({ idx, end });
    }
  });
  // 境界上の端点で相手が見つからないもの（丸めずれ・範囲端など）を数える
  for (const [k, list] of ends) {
    const [x, y] = k.split(",").map(Number);
    if ((onVLine(x) || onHLine(y)) && list.length === 1) {
      stats.unmatchedLineEnds++;
      const rb = stats.rangeBox;
      if (rb && (x === rb[0] || x === rb[2] || y === rb[1] || y === rb[3])) stats.unmatchedLineEndsRangeEdge = (stats.unmatchedLineEndsRangeEdge ?? 0) + 1;
    }
  }
  function joinPartner(ref) {
    const p = parts[ref.idx];
    const pt = ref.end === 0 ? p.pts[0] : p.pts[p.pts.length - 1];
    if (!isBoundaryPt(pt)) return null;
    const list = ends.get(ptKey(pt[0], pt[1])) ?? [];
    if (list.length !== 2) return null;
    const other = list.find(e => e.idx !== ref.idx);
    if (!other || parts[other.idx].used) return null;
    return other;
  }
  const out = [];
  parts.forEach((p, idx) => {
    if (p.used) return;
    p.used = true;
    if (p.closed || p.pts.length < 2) { out.push(p); return; }
    let chain = p.pts, fragCount = p.fragCount;
    let headRef = { idx, end: 0 }, tailRef = { idx, end: 1 };
    for (;;) {
      const partner = joinPartner(tailRef);
      if (!partner) break;
      const q = parts[partner.idx];
      q.used = true;
      const oriented = partner.end === 0 ? q.pts : [...q.pts].reverse();
      chain = chain.concat(oriented.slice(1));
      fragCount += q.fragCount;
      stats.lineMerges++;
      tailRef = { idx: partner.idx, end: 1 - partner.end };
    }
    for (;;) {
      const partner = joinPartner(headRef);
      if (!partner) break;
      const q = parts[partner.idx];
      q.used = true;
      const oriented = partner.end === 1 ? q.pts : [...q.pts].reverse();
      chain = oriented.slice(0, -1).concat(chain);
      fragCount += q.fragCount;
      stats.lineMerges++;
      headRef = { idx: partner.idx, end: 1 - partner.end };
    }
    out.push({ pts: chain, fragCount, id: p.id });
  });
  for (const p of out) if (p.fragCount >= 2) stats.joinedLines++;
  return out;
}

const stats = { jobs: {}, layersUnion: [], notes: [] };
const tilesByFace = new Map();
const fieldTypes = {};

function prepRing(ring) {
  let r = dedupePts(ring);
  if (r.length > 1 && r[0][0] === r[r.length - 1][0] && r[0][1] === r[r.length - 1][1]) r = r.slice(0, -1);
  return r;
}
function centroidOfLLGeom(geom) {
  let sx = 0, sy = 0, cnt = 0;
  for (const part of geom.coords) for (const p of part) { sx += p[0]; sy += p[1]; cnt++; }
  return cnt ? [sx / cnt, sy / cnt] : null;
}

const MIN_Z = Math.min(...JOBS.map(j => j.z));
for (const job of JOBS) {
  const jobT0 = Date.now();
  const fetchBefore = { ...fetchStats };
  const { cells } = loadCells(job.order);
  // 対象セルと交わるソースタイル＋1タイルの輪（接合相手のため）
  const cand = new Set();
  for (const npix of cells) {
    let w = 1e9, s = 1e9, e = -1e9, n = -1e9;
    for (const [lon, lat] of hpxBoundary(job.order, npix, 4)) {
      w = Math.min(w, lon); e = Math.max(e, lon); s = Math.min(s, lat); n = Math.max(n, lat);
    }
    for (let x = lonToTileX(w, job.z) - 1; x <= lonToTileX(e, job.z) + 1; x++)
      for (let y = latToTileY(n, job.z) - 1; y <= latToTileY(s, job.z) + 1; y++)
        cand.add(`${x}/${y}`);
  }
  // 刈り込み：祖先タイル（最粗ジョブの z まで）が空なら子孫は引かない。
  // 海域は粗い段で空になるため、細かい段の空応答を大量に引かずに済む。
  // 前提：粗い段に何もない場所に細かい段だけの地物はない（海岸線・水面は
  // 粗い段にも現れる）。礼文島試験で刈り込み有無の一致を確認する。
  let tileList = [...cand].map(k => k.split("/").map(Number));
  let pruned = 0;
  for (let az = MIN_Z; az < job.z && tileList.length; az++) {
    const anc = new Map();
    for (const [x, y] of tileList) {
      const ax = x >> (job.z - az), ay = y >> (job.z - az);
      anc.set(`${ax}/${ay}`, [az, ax, ay]);
    }
    const ancFetched = await fetchMany([...anc.values()]);
    const before = tileList.length;
    tileList = tileList.filter(([x, y]) => ancFetched.has(`${az}/${x >> (job.z - az)}/${y >> (job.z - az)}`));
    pruned += before - tileList.length;
  }
  console.log(`order ${job.order} (z${job.z}): cells=${cells.size} candidate tiles=${cand.size} pruned=${pruned} fetch=${tileList.length}`);
  const fetchedRaw = await fetchMany(tileList.map(([x, y]) => [job.z, x, y]));
  const fetched = new Map([...fetchedRaw].map(([k, v]) => [k.slice(k.indexOf("/") + 1), v]));
  const fetchMs = Date.now() - jobT0;
  console.log(`  fetched ${fetched.size}/${tileList.length} tiles (network ${fetchStats.network - fetchBefore.network}, cache ${fetchStats.cacheHits - fetchBefore.cacheHits}, empty ${fetchStats.empty - fetchBefore.empty}, ${(fetchStats.bytes - fetchBefore.bytes) / 1e6} MB, ${fetchMs} ms)`);
  const xs = tileList.map(t => t[0]), ys = tileList.map(t => t[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);

  // ソース extent の実測（ジョブ内で一様なはず）
  {
    const extents = new Set();
    for (const buf of fetched.values()) {
      const tables = decodeTile(new Uint8Array(buf));
      for (const t of tables) extents.add(t.extent);
      if (tables.length) break;
    }
    if (extents.size !== 1) throw new Error(`source extent not uniform at z${job.z}: ${[...extents]}`);
    SRC_EXTENT = [...extents][0];
    console.log(`  source extent: ${SRC_EXTENT}`);
  }

  // 抽出＋核での切り取り
  const kept = [];
  let decodedCopies = 0, decodeErrors = 0, bufferOnlyCopies = 0;
  let localMin = Infinity, localMax = -Infinity;
  const layerOrder = [];
  for (const [key, buf] of fetched) {
    const [tx, ty] = key.split("/").map(Number);
    let tables;
    try { tables = decodeTile(new Uint8Array(buf)); } catch { decodeErrors++; continue; }
    const cx0 = tx * SRC_EXTENT, cy0 = ty * SRC_EXTENT, cx1 = cx0 + SRC_EXTENT, cy1 = cy0 + SRC_EXTENT;
    for (const t of tables) {
      if (t.extent !== SRC_EXTENT) throw new Error(`source extent changed mid-job at z${job.z}: ${t.extent} != ${SRC_EXTENT} (${key})`);
      if (!layerOrder.includes(t.name)) layerOrder.push(t.name);
      if (!fieldTypes[t.name]) fieldTypes[t.name] = {};
      for (const f of t.getFeatures()) {
        decodedCopies++;
        const props = cleanProps(f.properties);
        for (const [k, v] of Object.entries(props)) {
          if (!(k in fieldTypes[t.name])) fieldTypes[t.name][k] = typeof v === "number" ? "Number" : typeof v === "boolean" ? "Boolean" : "String";
        }
        const g = f.geometry;
        const id = typeof f.id === "number" ? f.id : undefined;
        for (const part of g.coordinates) for (const p of part) {
          if (p.x < localMin) localMin = p.x;
          if (p.y < localMin) localMin = p.y;
          if (p.x > localMax) localMax = p.x;
          if (p.y > localMax) localMax = p.y;
        }
        const parts = g.coordinates.map(part => part.map(p => [cx0 + p.x, cy0 + p.y]));
        if (g.type === GT.POINT || g.type === GT.MULTIPOINT) {
          // 点は半開の核 [cx0,cx1) × [cy0,cy1) で一意に割り当てる
          const inPts = parts.flat().filter(([x, y]) => x >= cx0 && x < cx1 && y >= cy0 && y < cy1);
          if (inPts.length) kept.push({ layer: t.name, kind: "point", parts: inPts.map(p => [p]), props, id });
          else bufferOnlyCopies++;
          continue;
        }
        if (g.type === GT.POLYGON || g.type === GT.MULTIPOLYGON) {
          const rings = [];
          for (const part of parts) {
            const r0 = prepRing(part);
            if (r0.length < 3) continue;
            const r = clipRingToBox(r0, cx0, cy0, cx1, cy1);
            if (r) rings.push(r);
          }
          if (rings.length) kept.push({ layer: t.name, kind: "polygon", parts: rings, props, id });
          else bufferOnlyCopies++;
        } else {
          const pieces = [];
          for (const part of parts) {
            const p0 = dedupePts(part);
            if (p0.length < 2) continue;
            pieces.push(...clipLineToBox(p0, cx0, cy0, cx1, cy1));
          }
          if (pieces.length) kept.push({ layer: t.name, kind: "line", parts: pieces, props, id });
          else bufferOnlyCopies++;
        }
      }
    }
  }
  console.log(`  decoded ${decodedCopies} copies (errors ${decodeErrors}); core fragments ${kept.length}, buffer-only copies ${bufferOnlyCopies}, local coord range ${localMin}..${localMax}`);

  // レイヤー×プロパティで接合し、経緯度ジオメトリへ
  const stitch = { cancelledSeamEdges: 0, bridgeCancelled: 0, failedGroups: 0, ambiguousRings: 0, orphanHoles: 0, joinedPolygons: 0, lineMerges: 0, joinedLines: 0, dedupedLineParts: 0, unmatchedLineEnds: 0, dedupedPoints: 0, uncancelledSeamInternal: 0, uncancelledSeamRangeEdge: 0,
    rangeBox: [x0 * SRC_EXTENT, y0 * SRC_EXTENT, (x1 + 1) * SRC_EXTENT, (y1 + 1) * SRC_EXTENT] };
  const layerStats = {};
  let seamEdgesBefore = 0, seamEdgesAfter = 0;
  const featuresByLayer = new Map();
  const pushFeat = (layer, geom, props, id, fragCount) => {
    if (!featuresByLayer.has(layer)) featuresByLayer.set(layer, []);
    featuresByLayer.get(layer).push({ geom, props, id, fragCount });
  };
  const byLayer = new Map();
  for (const f of kept) {
    if (!byLayer.has(f.layer)) byLayer.set(f.layer, []);
    byLayer.get(f.layer).push(f);
  }
  const bldFragmentCentroids = [];
  for (const [layer, feats] of byLayer) {
    const polys = feats.filter(f => f.kind === "polygon");
    const lines = feats.filter(f => f.kind === "line");
    const points = feats.filter(f => f.kind === "point");
    // --- ポリゴン ---
    const pGroups = new Map();
    for (const f of polys) {
      const k = propsKey(f.props);
      if (!pGroups.has(k)) pGroups.set(k, []);
      pGroups.get(k).push(f);
    }
    const ls = layerStats[layer] ??= { polyFragments: 0, polyBoundaryFragments: 0, seamBefore: 0, seamAfter: 0, joinedPolygons: 0, lineParts: 0, joinedLines: 0, features: 0 };
    ls.polyFragments += polys.length;
    ls.lineParts += lines.reduce((a, f) => a + f.parts.length, 0);
    for (const group of pGroups.values()) {
      const frags = group.map(f => ({ rings: f.parts, props: f.props, id: f.id }));
      const joinedBefore = stitch.joinedPolygons;
      for (const fr of frags) {
        const se = countSeamEdges(fr.rings);
        seamEdgesBefore += se; ls.seamBefore += se;
        if (se > 0) ls.polyBoundaryFragments++;
      }
      if (layer === "BldA")
        for (const fr of frags) bldFragmentCentroids.push({ ringsLL: fr.rings.map(r => r.map(([gx, gy]) => pxToLonLat(gx, gy, job.z))) });
      const stitched = stitchPolygons(frags, stitch, layer, group[0].props);
      ls.joinedPolygons += stitch.joinedPolygons - joinedBefore;
      for (const sf of stitched) {
        const se = countSeamEdges(sf.rings);
        seamEdgesAfter += se; ls.seamAfter += se;
        const ringsLL = sf.rings.map(r => r.map(([gx, gy]) => pxToLonLat(gx, gy, job.z)));
        if (sf.roles) {
          ringsLL.forEach((r, i) => {
            const a = signedAreaLL(r);
            if (sf.roles[i] === "outer" && a < 0) r.reverse();
            if (sf.roles[i] === "hole" && a > 0) r.reverse();
          });
        } else {
          let big = 0;
          for (const r of ringsLL) { const a = signedAreaLL(r); if (Math.abs(a) > Math.abs(big)) big = a; }
          if (big < 0) for (const r of ringsLL) r.reverse();
        }
        pushFeat(layer, { type: "polygon", coords: ringsLL }, group[0].props, sf.id, sf.fragCount);
      }
    }
    // --- 線 ---
    const lGroups = new Map();
    for (const f of lines) {
      const k = propsKey(f.props);
      if (!lGroups.has(k)) lGroups.set(k, []);
      lGroups.get(k).push(f);
    }
    for (const group of lGroups.values()) {
      const partsIn = [];
      for (const f of group) for (const p of f.parts) partsIn.push({ pts: p, id: f.id });
      const joinedLinesBefore = stitch.joinedLines;
      const stitched = stitchLines(partsIn, stitch);
      ls.joinedLines += stitch.joinedLines - joinedLinesBefore;
      for (const sp of stitched)
        pushFeat(layer, { type: "line", coords: [sp.pts.map(([gx, gy]) => pxToLonLat(gx, gy, job.z))] }, group[0].props, sp.id, sp.fragCount);
    }
    // --- 点（同一地物の重複を除く） ---
    const seenPts = new Set();
    for (const f of points) {
      const k = `${propsKey(f.props)}\n${JSON.stringify(f.parts)}`;
      if (seenPts.has(k)) { stitch.dedupedPoints++; continue; }
      seenPts.add(k);
      pushFeat(layer, { type: "point", coords: f.parts.map(part => part.map(([gx, gy]) => pxToLonLat(gx, gy, job.z))) }, f.props, f.id, 1);
    }
  }
  const stitchedFeatureTotal = [...featuresByLayer.values()].reduce((a, v) => a + v.length, 0);
  console.log(`  stitched features: ${stitchedFeatureTotal} (joined polygons ${stitch.joinedPolygons}, joined lines ${stitch.joinedLines}, cancelled seam edges ${stitch.cancelledSeamEdges}, bridge cancelled ${stitch.bridgeCancelled}, line merges ${stitch.lineMerges}, failed groups ${stitch.failedGroups}, orphan holes ${stitch.orphanHoles})`);
  console.log(`  seam edges on source tile boundaries: before ${seamEdgesBefore} -> after ${seamEdgesAfter}; unmatched line ends ${stitch.unmatchedLineEnds}, deduped line parts ${stitch.dedupedLineParts}`);

  // セルごとに蓄積（Phase 1 と同じ）
  const perCell = new Map();
  let srcFeatures = 0, cutErrors = 0;
  const bldCentroidCounts = {};
  const vertexErr = [];
  const vertexErrWorst = [];
  let bldSeen = 0;
  for (const [layer, feats] of featuresByLayer) {
    for (const f of feats) {
      srcFeatures++;
      if (job.order === MAX_ORDER && layer === "BldA" && f.geom.type === "polygon") {
        bldSeen++;
        const c = centroidOfLLGeom(f.geom);
        if (c && inAnyBox(c[0], c[1])) {
          const npix = lonLatToNest(c[0], c[1], MAX_ORDER);
          if (cells.has(npix)) bldCentroidCounts[npix] = (bldCentroidCounts[npix] ?? 0) + 1;
        }
      }
      let tgs;
      try { tgs = assignToCells(f.geom, job.order, EXTENT); } catch { cutErrors++; continue; }
      const sampleThis = job.order === MAX_ORDER && layer === "BldA" && bldSeen > 0 && (bldSeen % 20 === 0);
      for (const tg of tgs) {
        if (!cells.has(tg.npix)) continue;
        let byLayer2 = perCell.get(tg.npix);
        if (!byLayer2) { byLayer2 = new Map(); perCell.set(tg.npix, byLayer2); }
        let arr = byLayer2.get(layer);
        if (!arr) { arr = []; byLayer2.set(layer, arr); }
        arr.push({ type: tg.type, parts: tg.parts, props: f.props, ...(typeof f.id === "number" ? { id: f.id } : {}) });
        if (sampleThis) {
          for (const part of tg.parts) for (const [vx, vy] of part) {
            const ll = hpxTilePointLonLat(job.order, tg.npix, vx, vy, EXTENT);
            const d = distToGeomM([ll[0], ll[1]], f.geom);
            vertexErr.push(d);
            if (d > 0.5) vertexErrWorst.push({ errM: d, lon: ll[0], lat: ll[1], npix: tg.npix, props: f.props });
          }
        }
      }
    }
  }

  // 符号化（Phase 1 と同じ）
  const sizes = [];
  let jobTiles = 0, jobBytes = 0;
  for (const [npix, byLayer2] of perCell) {
    const layers = layerOrder.filter(l => byLayer2.has(l)).map(l => ({ name: l, extent: EXTENT, features: byLayer2.get(l) }));
    if (!layers.some(l => l.features.length)) continue;
    const bytes = encodeMVT(layers);
    const gz = gzipSync(bytes, { level: 6 }).length;
    sizes.push({ npix, raw: bytes.length, gzip: gz });
    const { face, ix, iy } = cellOf(job.order, npix);
    if (!tilesByFace.has(face)) tilesByFace.set(face, []);
    tilesByFace.get(face).push({ z: job.order, x: ix, y: iy, data: Buffer.from(bytes) });
    jobTiles++; jobBytes += bytes.length;
  }
  sizes.sort((a, b) => a.raw - b.raw);
  const pct = (arr, p) => arr[Math.min(arr.length - 1, Math.floor(p * arr.length))];
  const rawArr = sizes.map(v => v.raw), gzArr = sizes.map(v => v.gzip);
  stats.jobs[job.order] = {
    sourceZoom: job.z, sourceExtent: SRC_EXTENT, localCoordRange: [localMin, localMax],
    fetch: {
      candidateTiles: cand.size, prunedTiles: pruned, requestedTiles: tileList.length,
      nonEmptyTiles: fetched.size, network: fetchStats.network - fetchBefore.network,
      cacheHits: fetchStats.cacheHits - fetchBefore.cacheHits,
      emptyResponses: fetchStats.empty - fetchBefore.empty,
      networkBytes: fetchStats.bytes - fetchBefore.bytes, ms: fetchMs,
    },
    jobMs: Date.now() - jobT0,
    targetCells: cells.size, bakedTiles: jobTiles,
    emptyCells: cells.size - jobTiles, sourceFeatures: srcFeatures, cutErrors,
    decodedCopies, decodeErrors, coreFragments: kept.length, bufferOnlyCopies,
    seamEdgesBefore, seamEdgesAfter, stitch, layerStats,
    sizeRaw: { min: rawArr[0], median: pct(rawArr, 0.5), p90: pct(rawArr, 0.9), p99: pct(rawArr, 0.99), max: rawArr[rawArr.length - 1], total: jobBytes },
    sizeGzip: { median: pct(gzArr, 0.5), max: gzArr[gzArr.length - 1], total: gzArr.reduce((a, b) => a + b, 0) },
    over512KB: rawArr.filter(v => v > 524288).length,
    largestCell: sizes[sizes.length - 1]?.npix,
    layers: layerOrder,
  };
  if (job.order === MAX_ORDER) {
    const fragCounts = {};
    let fragTotal = 0;
    for (const fr of bldFragmentCentroids) {
      let sx = 0, sy = 0, cnt = 0;
      for (const ring of fr.ringsLL) for (const p of ring) { sx += p[0]; sy += p[1]; cnt++; }
      if (!cnt) continue;
      const cx = sx / cnt, cy = sy / cnt;
      if (!inAnyBox(cx, cy)) continue;
      const npix = lonLatToNest(cx, cy, MAX_ORDER);
      if (!cells.has(npix)) continue;
      fragCounts[npix] = (fragCounts[npix] ?? 0) + 1;
      fragTotal++;
    }
    stats.buildings = {
      stitchedCentroidCounts: bldCentroidCounts,
      stitchedTotal: Object.values(bldCentroidCounts).reduce((a, b) => a + b, 0),
      fragmentCentroidCounts: fragCounts,
      fragmentTotal: fragTotal,
      featuresSeen: bldSeen,
    };
    vertexErr.sort((a, b) => a - b);
    stats.vertexErrorM = vertexErr.length ? {
      samples: vertexErr.length,
      mean: vertexErr.reduce((a, b) => a + b, 0) / vertexErr.length,
      p50: pct(vertexErr, 0.5), p95: pct(vertexErr, 0.95), p99: pct(vertexErr, 0.99), max: vertexErr[vertexErr.length - 1],
      over0_5m: vertexErr.filter(v => v > 0.5).length,
      worst: vertexErrWorst.sort((a, b) => b.errM - a.errM).slice(0, 5),
    } : null;
  }
  for (const l of layerOrder) if (!stats.layersUnion.includes(l)) stats.layersUnion.push(l);
  console.log(`  baked ${jobTiles} tiles, total ${(jobBytes / 1e6).toFixed(2)} MB, max ${rawArr[rawArr.length - 1]} B`);
}

// ---- PMTiles（面ごと）と index.json ----
const facesOut = [];
let totalTiles = 0, totalBytes = 0;
for (const [face, tiles] of [...tilesByFace.entries()].sort((a, b) => a[0] - b[0])) {
  const pmtilesBuf = writePMTiles(tiles, {
    minZoom: MIN_ORDER, maxZoom: MAX_ORDER,
    bounds: BBOX,
    center: [(BBOX[0] + BBOX[2]) / 2, (BBOX[1] + BBOX[3]) / 2, MAX_ORDER - 1],
    metadata: {
      name: NAME,
      description: DESCRIPTION,
      attribution: ATTRIBUTION,
      format: "pbf",
      type: "baselayer",
      healpix: { scheme: "healpix-face", face, tileY: "up" },
      vector_layers: stats.layersUnion.map(id => ({ id, fields: fieldTypes[id] ?? {}, minzoom: MIN_ORDER, maxzoom: MAX_ORDER })),
    },
  });
  writeFileSync(`${OUT}/face${face}.pmtiles`, pmtilesBuf);
  facesOut.push({ face, file: `face${face}.pmtiles`, tiles: tiles.length, bytes: pmtilesBuf.length });
  totalTiles += tiles.length; totalBytes += pmtilesBuf.length;
  console.log(`face${face}.pmtiles: ${(pmtilesBuf.length / 1e6).toFixed(2)} MB, ${tiles.length} tiles`);
}
const index = {
  made: new Date().toISOString(),
  source: SOURCE_DESC,
  boxes: BBOXES,
  emptyCellsWritten: false,
  layers: stats.layersUnion,
  minOrder: MIN_ORDER,
  maxOrder: MAX_ORDER,
  extent: EXTENT,
  healpix: { scheme: "healpix-face", face: facesOut.length === 1 ? facesOut[0].face : null, tileY: "up" },
  faces: facesOut,
  tiles: totalTiles,
  bytes: totalBytes,
};
writeFileSync(`${OUT}/index.json`, JSON.stringify(index, null, 2));
writeFileSync(`${OUT}/stats.json`, JSON.stringify(stats, null, 2));
console.log("stats ->", `${OUT}/stats.json`);
