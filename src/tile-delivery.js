// The published site keeps bundle indexes locally and proxies their PMTiles
// Range requests to depot with the site-scoped service worker.
export async function prepareDelivery() {
	if (!("serviceWorker" in navigator)) return false;
	const workers = navigator.serviceWorker;
	const url = new URL("../sw.js", document.baseURI).href;
	const controlsPage = () => workers.controller?.scriptURL === url;
	try {
		await workers.register(url);
		if (controlsPage()) return true;
		return await new Promise((resolve) => {
			function finish() {
				clearTimeout(timer);
				workers.removeEventListener("controllerchange", onChange);
				resolve(controlsPage());
			}
			function onChange() {
				if (controlsPage()) finish();
			}
			const timer = setTimeout(finish, 5000);
			workers.addEventListener("controllerchange", onChange);
			onChange();
		});
	} catch {
		return false;
	}
}
