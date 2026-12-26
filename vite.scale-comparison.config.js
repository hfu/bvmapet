import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { defineConfig } from "vite";
import { prepareEqualTiles } from "./scripts/equaltiles-dependency.mjs";

const equalTiles = prepareEqualTiles();

export default defineConfig({
	root: "scale-comparison",
	base: "./",
	resolve: { alias: { "maplibre-gl-equaltiles": equalTiles } },
	plugins: [{
		name: "comparison-licenses",
		generateBundle() {
			const notices = [
				["MapLibre GL JS", resolve(import.meta.dirname, "node_modules/maplibre-gl/LICENSE.txt")],
				["maplibre-gl-equaltiles", resolve(dirname(equalTiles), "../LICENSE")],
				["equat reader", resolve(import.meta.dirname, "vendor/equat-reader/LICENSE")],
				["PMTiles", resolve(import.meta.dirname, "vendor/equat-reader/LICENSE-pmtiles")],
				["maplibre-gl-scale-hash", resolve(import.meta.dirname, "node_modules/maplibre-gl-scale-hash/LICENSE")],
			].map(([name, file]) => name + "\n\n" + readFileSync(file, "utf8"));
			this.emitFile({ type: "asset", fileName: "THIRD-PARTY-LICENSES.txt", source: notices.join("\n\n") });
		},
	}],
	worker: { format: "es" },
	build: {
		target: "es2022",
		outDir: "../docs/scale-comparison",
		emptyOutDir: true,
		chunkSizeWarningLimit: 4000,
		rollupOptions: {
			input: {
				index: resolve(import.meta.dirname, "scale-comparison/index.html"),
				map: resolve(import.meta.dirname, "scale-comparison/map.html"),
			},
		},
	},
});
