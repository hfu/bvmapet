import { createWorkerHandler, LocalBackend } from "maplibre-gl-equaltiles";

const handle = createWorkerHandler((message, transfer) => self.postMessage(message, transfer), options => new LocalBackend(options));
self.onmessage = event => { void handle(event.data); };
