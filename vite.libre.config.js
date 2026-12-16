import { defineConfig } from "vite";
import { prepareEqualTiles } from "./scripts/equaltiles-dependency.mjs";

// The libre edition: the MapLibre GL JS app, built to
// docs/libre/ as a conventional vite build (index.html + assets;
// MapLibre's worker is emitted as a chunk). The bundle and the
// service worker live at the site root (docs/) and are copied there
// by scripts/build.mjs, so this build must not copy public/ into
// docs/libre/ — publicDir is only for `vite dev`.
export default defineConfig(({ command }) => ({
	root: "libre",
	base: "./",
	resolve: { alias: { "maplibre-gl-equaltiles": prepareEqualTiles() } },
	publicDir: command === "serve" ? "../public" : false,
	worker: { format: "es" },
	// The v6 module locates its worker relative to its own URL.
	optimizeDeps: { exclude: ["maplibre-gl"] },
	build: {
		target: "es2022",
		outDir: "../docs/libre",
		emptyOutDir: true,
		chunkSizeWarningLimit: 4000,
	},
}));
