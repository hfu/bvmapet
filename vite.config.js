import { defineConfig } from "vite";
import { orthoEqualTiles } from "./scripts/ortho-equaltiles.mjs";

// Keep the entry page, engine and workers in separate files so lazy
// assets can be fetched on demand and reused across navigations.
// Catalogs and the legacy service-worker retirement script live at the site root
// and are copied there by scripts/build.mjs, so this build must not
// copy public/ into docs/ortho/ — publicDir is only for `vite dev`.
export default defineConfig(({ command }) => ({
	root: "ortho",
	base: "./",
	plugins: [orthoEqualTiles()],
	resolve: {
		alias: [{ find: "#tile-formats", replacement: "@ortho-earth/core/tileformats-mlt" }],
	},
	publicDir: command === "serve" ? "../public" : false,
	worker: { format: "es", plugins: () => [orthoEqualTiles()] },
	build: {
		target: "es2022",
		outDir: "../docs/ortho",
		emptyOutDir: true,
		assetsInlineLimit: 0,
		chunkSizeWarningLimit: 100000,
	},
}));
