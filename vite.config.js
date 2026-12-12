import { defineConfig } from "vite";
import { viteSingleFile } from "vite-plugin-singlefile";
import { orthoEqualTiles } from "./scripts/ortho-equaltiles.mjs";

// The ortho edition: the @ortho-earth/globe app, built as one
// self-contained docs/ortho/index.html (the page's JS and CSS
// inlined). The globe engine's worker scripts and lazy chunks cannot
// be inlined and are emitted as separate .js files next to it.
// The bundle and the service worker live at the site root (docs/)
// and are copied there by scripts/build.mjs, so this build must not
// copy public/ into docs/ortho/ — publicDir is only for `vite dev`.
export default defineConfig(({ command }) => ({
	root: "ortho",
	base: "./",
	plugins: [orthoEqualTiles(), viteSingleFile()],
	resolve: {
		alias: [{ find: "#tile-formats", replacement: "@ortho-earth/core/tileformats-mlt" }],
	},
	publicDir: command === "serve" ? "../public" : false,
	worker: { format: "es", plugins: () => [orthoEqualTiles()] },
	build: {
		target: "es2022",
		outDir: "../docs/ortho",
		emptyOutDir: true,
		assetsInlineLimit: 100000000,
		chunkSizeWarningLimit: 100000,
	},
}));
