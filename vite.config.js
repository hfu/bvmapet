import { defineConfig } from "vite";
import { viteSingleFile } from "vite-plugin-singlefile";

// Build one self-contained docs/index.html (the page's JS and CSS
// inlined) for GitHub Pages, served from the docs/ folder of the main
// branch. The globe engine's worker scripts and lazy chunks cannot be
// inlined and are emitted as separate .js files in docs/.
export default defineConfig({
	base: "./",
	plugins: [viteSingleFile()],
	worker: { format: "es" },
	build: {
		target: "es2022",
		outDir: "docs",
		emptyOutDir: true,
		assetsInlineLimit: 100000000,
		chunkSizeWarningLimit: 100000,
	},
});
