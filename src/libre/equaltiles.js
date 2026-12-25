import { Protocol } from "maplibre-gl-equaltiles";
import { REGIONS, bundleUrl as regionUrl } from "../regions.js";

const bundleUrl = (region) => regionUrl(region).replace(/\/+$/, "");

export function createEqualTilesReader(maplibregl) {
	const protocol = new Protocol({
		workers: 1,
		createWorker: () => new Worker(new URL("./equaltiles-worker.js", import.meta.url), { type: "module" }),
		stitchFeatures: true,
		prefetch: false,
		parallelTiles: 8,
		bundles: Object.fromEntries(REGIONS.map((region) => [
			bundleUrl(region),
			{ minZoom: region.libreMinZoom ?? 12, maxSourceTiles: 512, floorMaxTiles: 512, floorMinArea: 0, wholeFeatures: true },
		])),
	});
	maplibregl.addProtocol("equaltiles", protocol.tile);
	return {
		sourceUrl: (region) => `equaltiles://${bundleUrl(region)}`,
		setOrder(region, effectiveShift, latitude) {
			// Align the centre of an upstream order step with the app's rounded
			// Order = Z - 2 + shift. This keeps adjacent Mercator tiles on the
			// same order near half-step boundaries within a regional view.
			const phi = Math.min(85.0511, Math.max(-85.0511, latitude)) * Math.PI / 180;
			const groundSizeOffset = Math.log2(Math.sqrt(Math.PI / 3) / (2 * Math.PI * Math.cos(phi)));
			protocol.setOrderOffset(bundleUrl(region), Math.round(effectiveShift - 2) - groundSizeOffset);
		},
	};
}
