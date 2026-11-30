/* Streetside public runtime cache. Never cache authenticated or mutating API requests. */
const VERSION = "streetside-runtime-v2";
const CACHE = {
  static: `${VERSION}-static`,
  images: `${VERSION}-images`,
  content: `${VERSION}-content`,
  catalog: `${VERSION}-catalog`,
  pages: `${VERSION}-pages`,
};

const MAX_ENTRIES = { static: 120, images: 200, content: 40, catalog: 60 };
const MAX_AGE = {
  config: 60 * 1000,
  landing: 5 * 60 * 1000,
  reference: 5 * 60 * 1000,
  catalog: 60 * 1000,
  image: 7 * 24 * 60 * 60 * 1000,
};

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE.pages).then((cache) => cache.add("/offline"))
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter(
              (key) =>
                key.startsWith("streetside-runtime-") &&
                !key.startsWith(`${VERSION}-`)
            )
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("message", (event) => {
  if (event.data?.type === "SKIP_WAITING") self.skipWaiting();
});

// Synthetic keys are local to Cache Storage and are never sent over the network.
// Encoding the complete URL separately avoids collisions with real query parameters.
const cacheKey = (request) => {
  const url = new URL("/__streetside_cache_v2__", self.location.origin);
  url.searchParams.set("url", request.url);
  ["x-localization", "zoneid", "moduleid", "latitude", "longitude"].forEach(
    (header) => {
      // Distinguish an absent header from a present but empty one.
      if (request.headers.has(header)) url.searchParams.set(header, request.headers.get(header));
    }
  );
  return new Request(url.toString(), { method: "GET" });
};

const cacheMetadataKey = (request) => {
  const url = new URL(request.url);
  // `trim` passes an already-synthetic data key.
  const keyUrl = url.pathname === "/__streetside_cache_v2__" && url.origin === self.location.origin
    ? url
    : new URL(cacheKey(request).url);
  keyUrl.searchParams.set("__ss_cached_at", "1");
  return new Request(keyUrl.toString(), { method: "GET" });
};

const fresh = async (cache, request, response, maxAge) => {
  if (!response) return false;
  const metadata = await cache.match(cacheMetadataKey(request));
  const cachedAt = metadata ? Number(await metadata.text()) : NaN;
  return Number.isFinite(cachedAt) && Date.now() - cachedAt <= maxAge;
};

const trim = async (cacheName, limit) => {
  const cache = await caches.open(cacheName);
  const keys = await cache.keys();
  const dataKeys = keys.filter(
    (key) => !new URL(key.url).searchParams.has("__ss_cached_at")
  );
  const expiredKeys = dataKeys.slice(0, Math.max(0, dataKeys.length - limit));
  await Promise.all(
    expiredKeys.flatMap((key) => [
      cache.delete(key),
      cache.delete(cacheMetadataKey(key)),
    ])
  );
};

const put = async (cacheName, request, response, limit) => {
  if (!response || !(response.ok || response.type === "opaque")) return response;
  // Opaque API responses cannot be checked for privacy directives.
  if (response.type === "opaque" && new URL(request.url).pathname.startsWith("/api/")) return response;
  try {
    const cache = await caches.open(cacheName);
    const cacheControl = response.headers.get("cache-control") || "";
    // Cache Storage does not enforce HTTP cache directives on our behalf.
    if (/\b(?:private|no-store|no-cache)\b/i.test(cacheControl)) {
      await Promise.all([cache.delete(cacheKey(request)), cache.delete(cacheMetadataKey(request))]);
      return response;
    }
    await cache.put(cacheKey(request), response.clone());
    await cache.put(
      cacheMetadataKey(request),
      new Response(String(Date.now()), {
        headers: { "content-type": "text/plain" },
      })
    );
    if (limit) await trim(cacheName, limit);
  } catch (_) {
    // A full cache or unsupported response must not break a successful request.
  }
  return response;
};

const cacheFirst = async (request, cacheName, maxAge, limit) => {
  const cache = await caches.open(cacheName);
  const cached = await cache.match(cacheKey(request));
  if (await fresh(cache, request, cached, maxAge)) return cached;
  try {
    return await put(cacheName, request, await fetch(request), limit);
  } catch (error) {
    if (cached) return cached;
    throw error;
  }
};

const staleWhileRevalidate = (request, cacheName, maxAge, limit, event) => {
  let finishUpdate;
  const updateFinished = new Promise((resolve) => { finishUpdate = resolve; });
  // Register synchronously during the fetch event, before the first await.
  event.waitUntil(updateFinished);
  return (async () => {
    try {
      const cache = await caches.open(cacheName);
      const cached = await cache.match(cacheKey(request));
      const network = fetch(request)
        .then((response) => put(cacheName, request, response, limit))
        .catch(() => null)
        .finally(finishUpdate);
      if (await fresh(cache, request, cached, maxAge)) return cached;
      return (await network) || cached || fetch(request);
    } catch (error) {
      finishUpdate();
      throw error;
    }
  })();
};

const isPublicRequest = (request) =>
  request.method === "GET" &&
  !request.headers.has("authorization") &&
  !request.headers.has("proxy-authorization") &&
  !/\b(?:no-store|no-cache)\b/i.test(request.headers.get("cache-control") || "") &&
  request.cache !== "no-store" && request.cache !== "reload";

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (!isPublicRequest(request)) return;
  const url = new URL(request.url);
  const path = url.pathname;

  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request).catch(
        async () => (await caches.match(request)) || caches.match("/offline")
      )
    );
    return;
  }
  const isApi = path.startsWith("/api/");
  if (isApi) {
    // Only these exact endpoints have been checked for anonymous public use.
    // Search/recommendation, detail, account and unknown endpoints stay network-only.
    if (url.origin !== self.location.origin && url.hostname !== "base.streetsideapp.com") return;
    // Do not cache requests that can carry ambient API cookies.
    if (request.credentials === "include" ||
        (url.origin === self.location.origin && request.credentials !== "omit") ||
        request.headers.has("guestid")) return;
    let age;
    let cacheName = CACHE.content;
    let limit = MAX_ENTRIES.content;
    if (path === "/api/v1/config") age = MAX_AGE.config;
    else if (path === "/api/v1/react-landing-page") age = MAX_AGE.landing;
    else if (["/api/v1/categories", "/api/v1/module"].includes(path)) age = MAX_AGE.reference;
    else if (["/api/v1/stores/latest", "/api/v1/stores/popular"].includes(path)) {
      age = MAX_AGE.catalog;
      cacheName = CACHE.catalog;
      limit = MAX_ENTRIES.catalog;
    }
    if (age) event.respondWith(staleWhileRevalidate(request, cacheName, age, limit, event));
    return;
  }
  if (url.origin === self.location.origin && path.startsWith("/_next/static/")) {
    event.respondWith(
      cacheFirst(request, CACHE.static, MAX_AGE.image, MAX_ENTRIES.static)
    );
    return;
  }
  if (
    url.origin === self.location.origin &&
    (/\.(?:png|jpe?g|webp|gif|svg|ico|avif)$/i.test(path) ||
      (url.origin === self.location.origin && path === "/_next/image"))
  ) {
    event.respondWith(
      cacheFirst(request, CACHE.images, MAX_AGE.image, MAX_ENTRIES.images)
    );
    return;
  }
  if (url.hostname === "fonts.googleapis.com") {
    event.respondWith(
      staleWhileRevalidate(request, CACHE.content, 24 * 60 * 60 * 1000, MAX_ENTRIES.content, event)
    );
    return;
  }
  if (url.hostname === "fonts.gstatic.com") {
    event.respondWith(
      cacheFirst(request, CACHE.static, 365 * 24 * 60 * 60 * 1000, MAX_ENTRIES.static)
    );
  }
});
