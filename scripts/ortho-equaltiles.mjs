// Apply authalic latitude and MLT tiles to ortho-earth, in the page and in its
// tile workers.
import { fileURLToPath } from "node:url";

const authalic = fileURLToPath(new URL("../src/authalic.js", import.meta.url));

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
			const file = id.split("/").at(-1).split("?")[0];
			// ortho-earth takes z = sin(geodetic latitude). EqualTiles takes the
			// authalic latitude, so convert at the three places where the engine
			// goes between latitude and z.
			if (file === "healpix.js") {
				code = patch(code,
					"return locToXYF(Math.sin(Math.max(-90, Math.min(90, lat)) * D2R), phi, out);",
					"return locToXYF(zOfLat(lat), phi, out);", file);
				code = patch(code,
					"out[1] = Math.asin(Math.max(-1, Math.min(1, z))) * R2D;",
					"out[1] = latOfZ(z);", file);
				return `import { zOfLat, latOfZ } from ${JSON.stringify(authalic)};\n${code}`;
			}
			if (file === "healpixvt.js") {
				code = patch(code, "z = Math.sin(lat * D2R), tt = lon / 90;",
					"z = zOfLat(lat), tt = lon / 90;", file);
				code = patch(code, "LAT0 = Math.asin(2 / 3) / D2R;", "LAT0 = latOfZ(2 / 3);", file);
				return `import { zOfLat, latOfZ } from ${JSON.stringify(authalic)};\n${code}`;
			}
			// The engine takes bundle tiles to be MVT; ours are MLT.
			if (file === "healpix-vt-src.js") {
				code = patch(code, 'await loadTileFormat("mvt");', 'await loadTileFormat("mlt");', file);
				return patch(code, 'return decodeTile(b, need, "mvt");', 'return decodeTile(b, need, "mlt");', file);
			}
		},
	};
}
