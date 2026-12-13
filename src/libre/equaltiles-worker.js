import { createWorkerHandler, EqualTilesArchive, LocalBackend } from "maplibre-gl-equaltiles";
import { readMartinTile } from "../martin-tiles.js";

class MartinBackend extends LocalBackend {
	constructor(options) {
		super(options);
		this.options = options;
		this.archives = new Map();
	}

	archive(base) {
		let archive = this.archives.get(base);
		if (!archive) {
			const readTile = async (face, order, ix, iy) => {
				const index = await archive.index();
				const source = index.faces.find(entry => entry.face === face);
				if (!source || order < index.minOrder || order > index.maxOrder) return undefined;
				return (await readMartinTile(source, order, ix, iy)) ?? undefined;
			};
			archive = new EqualTilesArchive(base, { ...this.options, readTile });
			this.archives.set(base, archive);
		}
		return archive;
	}
}

const handle = createWorkerHandler((message, transfer) => self.postMessage(message, transfer), options => new MartinBackend(options));
self.onmessage = event => { void handle(event.data); };
