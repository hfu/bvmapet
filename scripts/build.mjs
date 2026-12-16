// Build both editions and assemble docs/ for GitHub Pages:
//
//   docs/index.html   the entry page (repo-root index.html)
//   docs/ortho/       the ortho edition (vite.config.js)
//   docs/libre/       the libre edition (vite.libre.config.js)
//   docs/scale-comparison/   the Naha and Sapporo comparison
//   docs/sw.js        retires the older site worker
//   docs/bundle/      the site catalogs for Martin tile delivery
//
// The two vite builds own their own subdirectories; this script
// runs them and then copies the site-root statics.
import { build } from "vite";
import { cpSync, readFileSync, rmSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { REGIONS } from "../src/regions.js";

// Catalog consistency: src/regions.js is the site's region
// catalog; public/bundle/index.json is the ortho engine's
// catalog contract. Both editions must use the same tiles for each face.
{
	const engine = JSON.parse(readFileSync("public/bundle/index.json", "utf8"));
	const key = ({ face, tileUrl, encoding }) => {
		if (!/^https:\/\/stars\.optgeo\.org\/[^/?#]+\/\{z\}\/\{x\}\/\{y\}$/.test(tileUrl)
			|| !["mlt", "mvt"].includes(encoding)) {
			throw new Error(`Invalid Martin source for face ${face}`);
		}
		return `${face} ${tileUrl} ${encoding}`;
	};
	const fromRegions = REGIONS.flatMap((r) => r.bundles).map(key).sort();
	const fromEngine = engine.faces.map(key).sort();
	for (const region of REGIONS) {
		const index = JSON.parse(readFileSync(`public/bundle/${region.id}/index.json`, "utf8"));
		const files = (bundles) => bundles.map(key).sort();
		if (JSON.stringify(files(index.faces)) !== JSON.stringify(files(region.bundles))
			|| index.minOrder !== region.minOrder || index.maxOrder !== region.maxOrder) {
			throw new Error(`libre bundle index disagrees with regions.js for ${region.id}`);
		}
		for (const bundle of region.bundles) {
			const face = engine.faces.find((entry) => key(entry) === key(bundle));
			if (face && (face.minOrder !== region.minOrder || face.maxOrder !== region.maxOrder))
				throw new Error(`ortho bundle order range disagrees with regions.js for ${region.id}`);
		}
	}

	if (JSON.stringify(fromRegions) !== JSON.stringify(fromEngine)) {
		console.error("regions.js and public/bundle/index.json disagree:");
		console.error("  regions.js:", fromRegions);
		console.error("  index.json:", fromEngine);
		process.exit(1);
	}
}

const root = fileURLToPath(new URL("..", import.meta.url));
const out = process.env.BVMAPET_OUT_DIR ? resolve(process.env.BVMAPET_OUT_DIR) : resolve(root, "docs");
process.chdir(root);

await build({ configFile: "./vite.config.js", build: { outDir: resolve(out, "ortho") } });
await build({ configFile: "./vite.libre.config.js", build: { outDir: resolve(out, "libre") } });
await build({ configFile: "./vite.scale-comparison.config.js", build: { outDir: resolve(out, "scale-comparison") } });

// MapLibre GL JS v6 locates its worker at runtime as
// ./maplibre-gl-worker.mjs next to the module that imports it; the
// file is self-contained and vite does not emit it, so copy it next
// to the libre bundle.
cpSync(
	"node_modules/maplibre-gl/dist/maplibre-gl-worker.mjs",
	resolve(out, "libre/assets/maplibre-gl-worker.mjs"),
);

cpSync("index.html", resolve(out, "index.html"));
cpSync("public/sw.js", resolve(out, "sw.js"));
rmSync(resolve(out, "bundle"), { recursive: true, force: true });
cpSync("public/bundle", resolve(out, "bundle"), { recursive: true });

console.log(`Site assembled in ${out}`);
