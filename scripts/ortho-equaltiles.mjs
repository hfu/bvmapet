// Apply the site’s Martin transport in the page and ortho's tile workers.
import { fileURLToPath } from "node:url";

const martinReader = fileURLToPath(new URL("../src/martin-tiles.js", import.meta.url));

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
					'import { fetchPMTilesAt, pmtilesParallelRanges } from "./pmtiles-src.js";',
					`import { readMartinTile } from ${JSON.stringify(martinReader)};`, file);
				code = patch(code, `        const ver = (f) => encodeURIComponent(\`\${index.made ?? ""}-\${f.bytes ?? 0}\`);
        const files = new Map(index.faces.map(f => [f.face, \`pmtiles://\${base}\${f.file}?v=\${ver(f)}\`]));
        for (const u of files.values())
            pmtilesParallelRanges(u); // Range を同時に引く（Chrome が同じ URL の Range を 1 本ずつにする件・pmtiles-src.ts）
        return { index, files };`, `        return { index, sources: new Map(index.faces.map(face => [face.face, face])) };`, file);
				return patch(code, `    const raw = async (order, npix, signal) => {
        const { index, files } = await load();
        if (order < index.minOrder || order > index.maxOrder)
            return null;
        const c = cellOf(order, npix, cell), url = files.get(c.face); // await の前に読み切る（cell は使い回し）
        return url ? fetchPMTilesAt(url, order, c.ix, c.iy, signal) : null;
    };
    const tile = async (order, npix, signal, need) => {
        const b = await raw(order, npix, signal);
        if (!b)
            return { __empty: true };
        await loadTileFormat("mvt");
        return decodeTile(b, need, "mvt");
    };`, `    const read = async (order, npix, signal) => {
        const { sources } = await load();
        const { face, ix, iy } = cellOf(order, npix, cell);
        const source = sources.get(face);
        if (!source || order < source.minOrder || order > source.maxOrder)
            return null;
        const bytes = await readMartinTile(source, order, ix, iy, signal);
        return bytes ? { bytes, encoding: source.encoding } : null;
    };
    const raw = async (order, npix, signal) => (await read(order, npix, signal))?.bytes ?? null;
    const tile = async (order, npix, signal, need) => {
        const result = await read(order, npix, signal);
        if (!result)
            return { __empty: true };
        await loadTileFormat(result.encoding);
        return decodeTile(result.bytes, need, result.encoding);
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
