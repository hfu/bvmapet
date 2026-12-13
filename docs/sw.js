// Retire the worker installed by earlier versions of bvmapet.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", event => {
	event.waitUntil(self.clients.claim().then(() => self.registration.unregister()));
});
