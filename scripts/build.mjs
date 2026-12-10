// Build both editions and assemble docs/ for GitHub Pages:
//
//   docs/index.html   the entry page (repo-root index.html)
//   docs/ortho/       the ortho edition (vite.config.js)
//   docs/libre/       the libre edition (vite.libre.config.js)
//   docs/sw.js        the tile-delivery service worker (site-root scope;
//                     proxies ortho archive requests to depot.optgeo.org)
//   docs/bundle/      the bundle catalog index.json (public/bundle/);
//                     archives themselves live on depot since 2026-12-11
//
// The two vite builds own their own subdirectories; this script
// runs them and then copies the site-root statics.
import { build } from "vite";
import { cpSync, rmSync } from "node:fs";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
process.chdir(root);

await build({ configFile: "./vite.config.js" });
await build({ configFile: "./vite.libre.config.js" });

// MapLibre GL JS v6 locates its worker at runtime as
// ./maplibre-gl-worker.mjs next to the module that imports it; the
// file is self-contained and vite does not emit it, so copy it next
// to the libre bundle.
cpSync(
	"node_modules/maplibre-gl/dist/maplibre-gl-worker.mjs",
	"docs/libre/assets/maplibre-gl-worker.mjs",
);

cpSync("index.html", "docs/index.html");
cpSync("public/sw.js", "docs/sw.js");
rmSync("docs/bundle", { recursive: true, force: true });
cpSync("public/bundle", "docs/bundle", { recursive: true });

console.log("docs/ assembled: index.html, ortho/, libre/, sw.js, bundle/");
