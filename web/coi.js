// Makes the page cross-origin isolated where its server will not.
//
// The page's WebAssembly shares memory between its threads, which a browser
// allows only in a page served with two headers, Cross-Origin-Opener-Policy
// and Cross-Origin-Embedder-Policy. serve.py sends them; GitHub Pages cannot.
// So this file is two things. Loaded by the page, it installs itself as the
// page's service worker and loads the page again, once, through it. Run as
// that service worker, it adds the two headers to everything the page and
// its workers fetch, and has the browser check the page's own files with
// the server rather than use a cached copy unchecked.

if (typeof window === "undefined") {
	self.addEventListener("install", () => self.skipWaiting());
	self.addEventListener("activate", (event) =>
		event.waitUntil(self.clients.claim()));
	self.addEventListener("fetch", isolate);
} else {
	becomeIsolated();
}

/**
 * Answers a fetch with what the server answered, plus the headers that
 * isolate the page: for the page's own files, checked with the server
 * first.
 *
 * @param {FetchEvent} event  What the page or a worker fetched.
 */
function isolate(event) {
	const request = event.request;
	// Which a browser refuses for another site; left to it.
	if (request.cache === "only-if-cached" &&
	    request.mode !== "same-origin") {
		return;
	}
	event.respondWith(fetch(revalidated(request)).then((response) => {
		// Opaque, from another site: nothing to add to.
		if (response.status === 0) {
			return response;
		}
		const headers = new Headers(response.headers);
		headers.set("Cross-Origin-Opener-Policy", "same-origin");
		headers.set("Cross-Origin-Embedder-Policy", "require-corp");
		headers.set("Cross-Origin-Resource-Policy", "cross-origin");
		return new Response(response.body, {
			status: response.status,
			statusText: response.statusText,
			headers: headers,
		});
	}));
}

/**
 * The request to send for one of the page's own files, so that what the
 * browser has cached is checked with the server before it is used.
 *
 * The page's files keep their names from one publication to the next, and
 * GitHub Pages lets a browser keep each for ten minutes unchecked; a page
 * published in that time would be put together from new files and old,
 * such as a new index.html with WebAssembly from before, which runs the
 * wrong example or none. Checked, an unchanged file costs a short "not
 * modified" answer, and a changed one is fetched again.
 *
 * @param {Request} request  What the page or a worker fetched.
 * @return {Request} It, asked to be checked where it is one of the page's
 *                   own files and would otherwise be taken from the cache
 *                   unchecked; as it was otherwise.
 */
function revalidated(request) {
	if (request.method !== "GET" || request.cache !== "default" ||
	    new URL(request.url).origin !== self.location.origin) {
		return request;
	}
	return new Request(request, { cache: "no-cache" });
}

/**
 * In the page: where it is not yet isolated, installs this file as its
 * service worker and loads the page again through it, once a session, so
 * that a browser that will not isolate it is not asked forever.
 */
function becomeIsolated() {
	const RELOADED = "coi-reloaded";
	if (window.crossOriginIsolated) {
		sessionStorageSet(RELOADED, null);
		return;
	}
	if (!window.isSecureContext || !("serviceWorker" in navigator)) {
		return;
	}
	navigator.serviceWorker.register(document.currentScript.src)
		.then(() => navigator.serviceWorker.ready)
		.then(() => {
			if (sessionStorageGet(RELOADED) === null &&
			    sessionStorageSet(RELOADED, "1")) {
				window.location.reload();
			}
		})
		.catch((error) => console.error("coi.js:", error));
}

/**
 * Reads a value this session keeps, where the browser lets it.
 *
 * @param {string} key  Its name.
 * @return {?string} The value, or null where there is none or the browser
 *                   keeps none.
 */
function sessionStorageGet(key) {
	try {
		return window.sessionStorage.getItem(key);
	} catch (error) {
		return null;
	}
}

/**
 * Keeps a value for this session, where the browser lets it.
 *
 * @param {string} key      Its name.
 * @param {?string} value   The value, or null to forget it.
 * @return {boolean} Whether the browser kept it: where it keeps nothing, the
 *                   page is not loaded again, which would never end.
 */
function sessionStorageSet(key, value) {
	try {
		if (value === null) {
			window.sessionStorage.removeItem(key);
		} else {
			window.sessionStorage.setItem(key, value);
		}
		return true;
	} catch (error) {
		return false;
	}
}
