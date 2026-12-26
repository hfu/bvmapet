import { addProtocol, Map, setWorkerUrl } from "maplibre-gl";
import workerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?url";
import "maplibre-gl/dist/maplibre-gl.css";
import { attachScaleHash } from "maplibre-gl-scale-hash";
import { Protocol } from "maplibre-gl-equaltiles";
import { open } from "../vendor/equat-reader/index.js";

const gsi = "https://cyberjapandata.gsi.go.jp/xyz/optimal_bvmap-v1/";
// GSI's optimized vector tiles of all Japan in EqualTiles form (authalic latitude), made by dwg7/mix.
const equaltiles = "https://data.source.coop/smartmaps/foil4gr1/mix/bvmap-japan-1.equat";
const params = new URLSearchParams(location.search);
const isEqualTiles = params.get("source") === "equaltiles";
const provider = document.querySelector("#provider");
const levelLabel = document.querySelector("#level");
provider.textContent = isEqualTiles ? "EqualTiles" : "地理院 z/x/y";
document.title = `${params.get("city") === "ishigaki" ? "石垣" : "根室"} — ${provider.textContent}`;
provider.parentElement.dataset.source = isEqualTiles ? "equaltiles" : "gsi";

const levels = new Set();
const addresses = new Set();
function record(level, address) {
	levels.add(level);
	addresses.add(address);
	levelLabel.value = [...levels].sort((a, b) => a - b).map(level =>
		isEqualTiles ? `Norder ${level}` : `z${level}`,
	).join(" / ");
	levelLabel.dataset.tileCount = addresses.size;
	levelLabel.dataset.levels = [...levels].sort((a, b) => a - b).join(",");
	levelLabel.dataset.state = "loaded";
}

setWorkerUrl(workerUrl);
const map = new Map({
	container: "map",
	hash: false,
	interactive: false,
	attributionControl: false,
	center: [145.5828, 43.3301],
	zoom: 12,
	style: {
		version: 8,
		projection: { type: "mercator" },
		sources: {},
		layers: [{ id: "background", type: "background", paint: { "background-color": "#f5f1e6" } }],
	},
});

// Compare the ground width of a 512 CSS px tile with the square root
// of a HEALPix cell's area, using the GRS80 authalic sphere.
function groundOrder(metersPerCssPixel, { minOrder, maxOrder }) {
	const a = 6_378_137;
	const f = 1 / 298.257222101;
	const e = Math.sqrt(f * (2 - f));
	const radius = a * Math.sqrt((1 + (1 - e * e) * Math.atanh(e) / e) / 2);
	const order = Math.round(Math.log2(radius * Math.sqrt(Math.PI / 3) / (512 * metersPerCssPixel)));
	return Math.max(minOrder, Math.min(maxOrder, order));
}

async function tileSource(metersPerCssPixel) {
	if (!isEqualTiles) {
		addProtocol("gsi-zxy", async ({ url }, abort) => {
			const address = url.slice("gsi-zxy://".length);
			const response = await fetch(gsi + address + ".pbf", { signal: abort.signal });
			if (!response.ok) throw new Error(`GSI z/x/y HTTP ${response.status}: ${address}`);
			const data = await response.arrayBuffer();
			if (data.byteLength) record(Number(address.split("/")[0]), address);
			return { data };
		});
		return { type: "vector", tiles: ["gsi-zxy://{z}/{x}/{y}"], minzoom: 4, maxzoom: 16 };
	}

	const bundle = await open(equaltiles);
	if (!bundle.usable) throw new Error(bundle.warnings.join("; "));
	const catalog = bundle.getIndex();
	const order = groundOrder(metersPerCssPixel, catalog);
	const protocol = new Protocol({
		scheme: "comparison",
		minZoom: 0,
		prefetch: false,
		demWorkers: 0,
		createWorker: () => {
			const worker = new Worker(new URL("./equaltiles-worker.js", import.meta.url), { type: "module" });
			worker.addEventListener("message", ({ data }) => {
				if (data.type === "comparison-cell") record(data.level, data.address);
			});
			worker.postMessage({ type: "comparison-catalog", base: equaltiles, catalog, order });
			return worker;
		},
	});
	addProtocol("comparison", protocol.tile);
	return { type: "vector", url: `comparison://${equaltiles}/` };
}

function showTileError() {
	if (addresses.size) return;
	levelLabel.value = "表示できません";
	levelLabel.dataset.state = "error";
}
map.on("error", showTileError);

map.once("load", async () => {
	try {
		const scale = attachScaleHash(map);
		const { denominator, metersPerCssPixel } = scale.getScale();
		levelLabel.dataset.scale = denominator;
		levelLabel.dataset.cameraZoom = map.getZoom();
		map.addSource("tiles", await tileSource(metersPerCssPixel));
		map.addLayer({
			id: "land", source: "tiles", "source-layer": "AdmArea", type: "fill",
			paint: { "fill-color": "#f5f1e6" },
		});
		map.addLayer({
			id: "green", source: "tiles", "source-layer": "TpgphArea", type: "fill",
			paint: { "fill-color": "#dce7d2" },
		});
		map.addLayer({
			id: "water", source: "tiles", "source-layer": "WA", type: "fill",
			filter: ["==", ["geometry-type"], "Polygon"], paint: { "fill-color": "#a7cde0" },
		});
		map.addLayer({
			id: "roads", source: "tiles", "source-layer": "RdCL", type: "line",
			paint: { "line-color": "#90765e", "line-width": 1 },
		});
		map.on("idle", () => {
			const features = map.queryRenderedFeatures({ layers: ["roads", "water"] });
			if (addresses.size && features.length) levelLabel.dataset.ready = "true";
		});
	} catch (error) {
		showTileError();
		console.error(error);
	}
});
