// Temporary compatibility for the locked ortho-earth core. Apply at build
// time in both the page and tile workers until its EqualTiles reader selects
// the PMTiles encoding and honors per-face maximum orders.
export function orthoEqualTiles() {
	const patch = (code, before, after, file) => {
		const position = code.indexOf(before);
		if (position < 0 || code.indexOf(before, position + before.length) >= 0)
			throw new Error(`Unexpected ortho-earth ${file}; review the EqualTiles compatibility patch`);
		return code.replace(before, after);
	};

	return {
		name: "bvmapet-ortho-equaltiles",
		enforce: "pre",
		transform(code, id) {
			if (!id.includes("/@ortho-earth/core/dist/")) return;
			const file = id.split("/").at(-1);
			if (file === "healpix-vt-src.js") {
				code = patch(code,
					"import { fetchPMTilesAt, pmtilesParallelRanges }",
					"import { fetchPMTilesAt, pmtilesInfo, pmtilesParallelRanges }", file);
				code = patch(code,
					"const raw = async (order, npix, signal) => {",
					"const read = async (order, npix, signal) => {", file);
				code = patch(code,
					"return url ? fetchPMTilesAt(url, order, c.ix, c.iy, signal) : null;",
					"return url ? { url, bytes: await fetchPMTilesAt(url, order, c.ix, c.iy, signal) } : null;", file);
				return patch(code, `    const tile = async (order, npix, signal, need) => {
        const b = await raw(order, npix, signal);
        if (!b)
            return { __empty: true };
        await loadTileFormat("mvt");
        return decodeTile(b, need, "mvt");
    };`, `    const raw = async (order, npix, signal) => (await read(order, npix, signal))?.bytes ?? null;
    const tile = async (order, npix, signal, need) => {
        const result = await read(order, npix, signal);
        if (!result?.bytes)
            return { __empty: true };
        const { tileType } = await pmtilesInfo(result.url);
        const encoding = tileType === "unknown" ? "mvt" : tileType;
        await loadTileFormat(encoding);
        return decodeTile(result.bytes, need, encoding);
    };`, file);
			}
			if (file === "healpix-vt-flow.js")
				return patch(code,
					"maxOrder: capOrder(cam.zoom), sticky, splitOut: split",
					"maxOrder: capOrder(cam.zoom), faceMaxOrders: Object.fromEntries(index.faces.map(f => [f.face, f.maxOrder])), sticky, splitOut: split", file);
			if (file === "healpix-cover.js") {
				code = patch(code, "maxTiles = 400 } = {}",
					"maxTiles = 400, faceMaxOrders } = {}", file);
				return patch(code, "t.order < maxOrder &&",
					"t.order < Math.min(maxOrder, faceMaxOrders?.[Math.floor(t.npix / 4 ** t.order)] ?? maxOrder) &&", file);
			}
		},
	};
}
