// Build both editions and assemble docs/ for GitHub Pages:
//
//   docs/index.html   the entry page (repo-root index.html)
//   docs/ortho/       the ortho edition (vite.config.js)
//   docs/libre/       the libre edition (vite.libre.config.js)
//   docs/scale-comparison/   the Naha and Sapporo comparison
//   docs/sw.js        retires the older site worker
//   docs/bundle/      catalogs for pages cached before the authalic bundle
//
// The two vite builds own their own subdirectories; this script
// runs them and then copies the site-root statics.
import { build } from "vite";
import { cpSync, rmSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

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
