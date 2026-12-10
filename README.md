# bvmapet — bvmap in EqualTiles

GSI's optimized vector tiles (**bvmap**, `optimal_bvmap-v1`) re-assigned
to **HEALPix** equal-area cells (EqualTiles form) and rendered with the
[`@ortho-earth/globe`](https://www.npmjs.com/package/@ortho-earth/globe)
engine (version 2.5.1, pinned) — no MapLibre, no tile server, no API key.

Phase 2 prototype. The map shows one bundle: face 1 (the north polar
cap face), orders 12–14, holding bvmap z14/z15/z16 over a 10 km × 10 km
box around Sapporo station (43.0686°N, 141.3508°E), baked in Phase 1
with **Order = Z − 2**, face coordinates (x = ix north-east, y = iy
north-west, y up), MVT inside. Outside the box there is no data — the
backdrop is a plain land colour.

- Style: written for the GSI layer names in `src/bvmap-style.js`
  (background, water, roads split by `vt_rdctg`, railways, buildings).
  Place-name labels are not drawn in this prototype.
- Overzoom: past order 14 the engine falls back to the parent cell, so
  the map does not disappear when zoomed in.

## How the bundle travels

`docs/bundle/` holds the bundle catalog (`index.json`) and the face
archive. The archive `face1.pmtiles` is a ~10 MB binary, and this
repository's push path (the GitHub connector's `push_files`) carries
UTF-8 text only, so the archive is stored as base64 text parts
(`face1.pmtiles.b64-0..2`, manifest in `face1.pmtiles.parts.json`).
At runtime, `sw.js` (a service worker) reassembles the parts, checks
the SHA-256, caches the bytes, and answers the engine's HTTP Range
requests. If a real `face1.pmtiles` is ever hosted next to the parts,
the worker detects it and steps aside.

## Build

Sources are in `src/`; the entry page is `index.html` at the root.

```sh
npm install
npm run build   # writes docs/ (index.html with inlined JS/CSS + engine chunks + bundle)
npm run dev     # local development server
```

The build output in `docs/` is what GitHub Pages serves (main branch,
`/docs`).

## License

GPL-3.0 — see [LICENSE](LICENSE). The site bundles the GPL-3.0
`@ortho-earth/globe` engine, so the whole is licensed the same way,
the same arrangement as [hfu/tet](https://github.com/hfu/tet).
(The data and specification attributions above are unaffected.)

## Data and attribution

- Basemap data: 国土地理院 最適化ベクトルタイル (bvmap),
  <https://maps.gsi.go.jp/vector/> — shown in the page's attribution.
- EqualTiles specification: CC BY 4.0,
  <https://github.com/kenjiyoshidahome2026-bit/equaltiles>
- Engine: `@ortho-earth/globe` / `@ortho-earth/core` 2.5.1, GPL-3.0.
- Predecessor experiment: [hfu/tet](https://github.com/hfu/tet), which
  reads Kenji Yoshida's public EqualTiles bundles.
