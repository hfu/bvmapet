#!/usr/bin/env python3
# SPDX-License-Identifier: GPL-3.0-or-later
"""The bvmap z16 tiles without the features that bvmap-koicha leaves out.

z16 of the original bvmap carries both variants that its style switches by
vt_flag17, so baking it as it is draws roads and rails twice. The rules are
those of dwg7/bvmap-koicha build_koicha.py --roads (CC0), imported from a
checkout of that repository:

  o13: for Order 13 (koicha z15): vt_flag17=2 is left out
  o14: for Order 14 (koicha z16): vt_flag17=0 is left out, except the centre
       lines of major roads

Orders 11 and 12 read z14 and z15, which carry no vt_flag17.

  KOICHA=<checkout> python3 tools/filter-bvmap-z16.py o13|o14 <bvmap.pmtiles> <out.mbtiles> 'w,s,e,n;...'
  pmtiles convert <out.mbtiles> <out.pmtiles>
"""
import gzip
import math
import multiprocessing as mp
import os
import sqlite3
import sys

K = os.environ["KOICHA"]
sys.path[:0] = [os.path.join(K, "chashaku", "lib"), os.path.join(K, "chashaku"), os.path.join(K, "build")]
import build_koicha
import mvt
import pmtiles_reader as pr

MODE, SOURCE, OUT, BOXES = sys.argv[1:5]
assert MODE in ("o13", "o14")
build_koicha.KEEP_MAJOR_ROADS_Z16 = True
KEEP = build_koicha.DROP2 if MODE == "o13" else build_koicha.keep_z16
MARGIN = 0.1  # degrees: cells at the edge of a box reach beyond it


def tile_range(box):
    w, s, e, n = box
    x = lambda lon: int((lon + 180) / 360 * 65536)
    y = lambda lat: int((1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * 65536)
    return x(w - MARGIN), x(e + MARGIN), y(n + MARGIN), y(s - MARGIN)


INDEX = pr.PMTilesIndex(SOURCE)
RANGES = [tile_range([float(v) for v in b.split(",")]) for b in BOXES.split(";")]


def make(key):
    z, x, y = key
    tile = mvt.decode_tile(gzip.decompress(INDEX.get(z, x, y)))
    layers = mvt.filter_layers(tile, (), KEEP)
    if not layers:
        return key, None, []
    return key, gzip.compress(mvt.encode_tile(layers), 6), [l.name for l in layers]


def main():
    keys = sorted(
        k for k in INDEX.keys()
        if k[0] == 16 and any(a <= k[1] <= b and c <= k[2] <= d for a, b, c, d in RANGES)
    )
    print(f"{MODE}: {len(keys):,} tiles", flush=True)
    if os.path.exists(OUT):
        os.remove(OUT)
    db = sqlite3.connect(OUT)
    db.executescript("CREATE TABLE metadata (name TEXT, value TEXT); CREATE TABLE tiles (zoom_level INTEGER, tile_column INTEGER, tile_row INTEGER, tile_data BLOB);"
                     "CREATE UNIQUE INDEX tile_index ON tiles (zoom_level, tile_column, tile_row);")
    n = 0
    with mp.get_context("fork").Pool(max(1, os.cpu_count() - 1)) as pool:
        for (z, x, y), data, _ in pool.imap_unordered(make, keys, chunksize=64):
            if data is None:
                continue
            db.execute("INSERT INTO tiles VALUES (?,?,?,?)", (z, x, (1 << z) - 1 - y, data))
            n += 1
            if n % 50000 == 0:
                db.commit()
                print(f"  {n:,}", flush=True)
    meta = pr.read_metadata(SOURCE)
    import json
    db.executemany("INSERT INTO metadata VALUES (?,?)", {
        "name": f"bvmap z16, {MODE}", "format": "pbf", "minzoom": "16", "maxzoom": "16",
        "bounds": "122,20,154,46", "attribution": "国土地理院最適化ベクトルタイルを加工して作成",
        "json": json.dumps({"vector_layers": meta["vector_layers"]}),
    }.items())
    db.commit()
    print(f"{MODE}: wrote {n:,} tiles", flush=True)


if __name__ == "__main__":
    main()
