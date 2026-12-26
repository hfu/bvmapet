import { createWorkerHandler, EqualTilesArchive, LocalBackend } from "maplibre-gl-equaltiles";
import { open } from "../vendor/equat-reader/index.js";

let fixedArchive;

class FixedOrderBackend extends LocalBackend {
	archive() {
		return fixedArchive(this.options);
	}
	constructor(options) {
		super(options);
		this.options = options;
	}
}

const handle = createWorkerHandler(
	(message, transfer) => self.postMessage(message, transfer),
	(options) => new FixedOrderBackend(options),
);
self.onmessage = ({ data }) => {
	if (data.type === "comparison-catalog") {
		const { base, catalog, order } = data;
		const bundle = open(base);
		bundle.catch(() => {}); // each readTile below reports it
		let archive;
		fixedArchive = (options) => archive ??= new EqualTilesArchive(base, {
			...options,
			index: { ...catalog, minOrder: order, maxOrder: order },
			minZoom: 0,
			floorMinArea: 0,
			floorMaxTiles: 512,
			maxSourceTiles: 512,
			async readTile(face, requestedOrder, ix, iy) {
				const bytes = await (await bundle).getTile(face, requestedOrder, ix, iy, { decompress: true });
				if (bytes?.length) self.postMessage({
					type: "comparison-cell",
					address: `${face}/${requestedOrder}/${ix}/${iy}`,
					level: requestedOrder,
				});
				return bytes;
			},
		});
	} else {
		void handle(data);
	}
};
