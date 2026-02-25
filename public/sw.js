/**
 * =============================================================================
 * MUSESTREAM SERVICE WORKER — Workbox 7
 * =============================================================================
 *
 * Caching strategy:
 *   - App Shell (HTML, CSS, JS): StaleWhileRevalidate → instant loads
 *   - API responses: NetworkFirst → fresh when online, cached when offline
 *   - Tour audio: CacheFirst → pre-downloaded, never re-fetched during tour
 *   - Images: CacheFirst with 30-day expiry
 *   - Font files: CacheFirst with 365-day expiry
 *
 * Background sync:
 *   - Analytics events queued in "analytics-sync" queue
 *   - Replayed when connectivity returns
 *
 * Target: ZERO network requests during an active tour.
 */

importScripts(
  "https://storage.googleapis.com/workbox-cdn/releases/7.3.0/workbox-sw.js"
);

const { precacheAndRoute, cleanupOutdatedCaches } = workbox.precaching;
const { registerRoute, NavigationRoute, Route } = workbox.routing;
const {
  StaleWhileRevalidate,
  CacheFirst,
  NetworkFirst,
  NetworkOnly,
} = workbox.strategies;
const { CacheableResponsePlugin } = workbox.cacheableResponse;
const { ExpirationPlugin } = workbox.expiration;
const { BackgroundSyncPlugin } = workbox.backgroundSync;

// =============================================================================
// CACHE NAMES
// =============================================================================

const CACHE_PREFIX = "musestream";
const CACHE_SUFFIX = "v1";
const APP_SHELL_CACHE = `${CACHE_PREFIX}-app-shell-${CACHE_SUFFIX}`;
const API_CACHE = `${CACHE_PREFIX}-api-${CACHE_SUFFIX}`;
const AUDIO_CACHE = `${CACHE_PREFIX}-audio-${CACHE_SUFFIX}`;
const IMAGE_CACHE = `${CACHE_PREFIX}-images-${CACHE_SUFFIX}`;
const FONT_CACHE = `${CACHE_PREFIX}-fonts-${CACHE_SUFFIX}`;
const SVG_CACHE = `${CACHE_PREFIX}-floorplans-${CACHE_SUFFIX}`;

// =============================================================================
// PRECACHE — Critical app shell assets
// =============================================================================

// Workbox injects the precache manifest here at build time when using
// workbox-build or next-pwa. For manual setup, we list critical routes.
// In production, use `workbox-build` to generate __WB_MANIFEST.
precacheAndRoute(self.__WB_MANIFEST || [
  { url: "/start", revision: null },
  { url: "/visit", revision: null },
  { url: "/manifest.json", revision: null },
]);

cleanupOutdatedCaches();

// =============================================================================
// APP SHELL — StaleWhileRevalidate
// =============================================================================
// Next.js static chunks, CSS, client JS — serve from cache, revalidate bg

registerRoute(
  ({ request, url }) =>
    url.origin === self.location.origin &&
    (request.destination === "script" ||
      request.destination === "style" ||
      url.pathname.startsWith("/_next/static/")),
  new StaleWhileRevalidate({
    cacheName: APP_SHELL_CACHE,
    plugins: [
      new CacheableResponsePlugin({ statuses: [0, 200] }),
      new ExpirationPlugin({ maxEntries: 200, maxAgeSeconds: 7 * 24 * 60 * 60 }),
    ],
  })
);

// =============================================================================
// NAVIGATION — NetworkFirst (so users get latest pages, fallback to cache)
// =============================================================================

registerRoute(
  ({ request }) => request.mode === "navigate",
  new NetworkFirst({
    cacheName: `${CACHE_PREFIX}-pages-${CACHE_SUFFIX}`,
    networkTimeoutSeconds: 3,
    plugins: [
      new CacheableResponsePlugin({ statuses: [0, 200] }),
    ],
  })
);

// =============================================================================
// API ROUTES — NetworkFirst (fresh when online, cached when offline)
// =============================================================================

// Tour data endpoints — StaleWhileRevalidate for instant cache hits in museums
// with unreliable WiFi. Serves cached response immediately while updating in
// the background. This means the visitor never waits on the network.
registerRoute(
  ({ url }) =>
    url.origin === self.location.origin &&
    (url.pathname.startsWith("/api/tour/") ||
      url.pathname.startsWith("/api/museum/") ||
      url.pathname.startsWith("/api/session") ||
      url.pathname.startsWith("/api/preferences")),
  new StaleWhileRevalidate({
    cacheName: API_CACHE,
    plugins: [
      new CacheableResponsePlugin({ statuses: [0, 200] }),
      new ExpirationPlugin({ maxEntries: 100, maxAgeSeconds: 24 * 60 * 60 }),
    ],
  })
);

// =============================================================================
// TOUR AUDIO — CacheFirst (pre-downloaded, never re-fetched during tour)
// =============================================================================
// Audio files are large. Once cached via the download manager, serve from
// cache immediately. No network request during active tour.

registerRoute(
  ({ url, request }) =>
    request.destination === "audio" ||
    url.pathname.startsWith("/api/voice/") ||
    url.pathname.endsWith(".mp3") ||
    url.pathname.endsWith(".opus") ||
    url.pathname.endsWith(".ogg"),
  new CacheFirst({
    cacheName: AUDIO_CACHE,
    plugins: [
      new CacheableResponsePlugin({ statuses: [0, 200] }),
      new ExpirationPlugin({
        maxEntries: 500,
        maxAgeSeconds: 30 * 24 * 60 * 60, // 30 days
        purgeOnQuotaError: true,
      }),
    ],
  })
);

// =============================================================================
// FLOOR PLAN SVGs — CacheFirst (static, pre-downloaded)
// =============================================================================
// Floorplans are pre-cached during tour download and served cache-first.
// This covers both admin-uploaded images and auto-generated SVG data URIs
// that are stored under /floorplans/{museumId}/{floor}.svg synthetic paths.

registerRoute(
  ({ url, request }) =>
    url.pathname.startsWith("/floorplans/") ||
    (url.pathname.endsWith(".svg") && url.origin === self.location.origin) ||
    (request.destination === "image" && url.pathname.includes("floorplan")),
  new CacheFirst({
    cacheName: SVG_CACHE,
    plugins: [
      new CacheableResponsePlugin({ statuses: [0, 200] }),
      new ExpirationPlugin({ maxEntries: 100, maxAgeSeconds: 90 * 24 * 60 * 60 }),
    ],
  })
);

// =============================================================================
// IMAGES — CacheFirst with expiry
// =============================================================================

registerRoute(
  ({ request, url }) =>
    request.destination === "image" ||
    url.hostname === "images.unsplash.com" ||
    url.hostname === "upload.wikimedia.org" ||
    url.hostname === "commons.wikimedia.org",
  new CacheFirst({
    cacheName: IMAGE_CACHE,
    plugins: [
      new CacheableResponsePlugin({ statuses: [0, 200] }),
      new ExpirationPlugin({
        maxEntries: 300,
        maxAgeSeconds: 30 * 24 * 60 * 60,
        purgeOnQuotaError: true,
      }),
    ],
  })
);

// =============================================================================
// FONTS — CacheFirst with long expiry
// =============================================================================

registerRoute(
  ({ url }) => url.origin === "https://fonts.googleapis.com" ||
    url.origin === "https://fonts.gstatic.com",
  new CacheFirst({
    cacheName: FONT_CACHE,
    plugins: [
      new CacheableResponsePlugin({ statuses: [0, 200] }),
      new ExpirationPlugin({ maxEntries: 30, maxAgeSeconds: 365 * 24 * 60 * 60 }),
    ],
  })
);

// =============================================================================
// BACKGROUND SYNC — Analytics events
// =============================================================================
// Queue analytics events (behavior tracking, session updates) and replay
// them when connectivity returns.

const analyticsSyncPlugin = new BackgroundSyncPlugin("analytics-sync", {
  maxRetentionTime: 24 * 60, // 24 hours in minutes
  onSync: async ({ queue }) => {
    let entry;
    while ((entry = await queue.shiftRequest())) {
      try {
        await fetch(entry.request.clone());
      } catch (err) {
        // Put it back if it fails
        await queue.unshiftRequest(entry);
        throw err;
      }
    }
  },
});

// Apply background sync to analytics endpoints
registerRoute(
  ({ url }) =>
    url.origin === self.location.origin &&
    (url.pathname === "/api/behavior" ||
      url.pathname === "/api/session"),
  new NetworkOnly({
    plugins: [analyticsSyncPlugin],
  }),
  "POST"
);

// =============================================================================
// BACKGROUND SYNC — Q&A questions (queue for retry when offline)
// =============================================================================

const qaSyncPlugin = new BackgroundSyncPlugin("qa-sync", {
  maxRetentionTime: 7 * 24 * 60, // 7 days
  onSync: async ({ queue }) => {
    let entry;
    while ((entry = await queue.shiftRequest())) {
      try {
        await fetch(entry.request.clone());
      } catch (err) {
        await queue.unshiftRequest(entry);
        throw err;
      }
    }
  },
});

registerRoute(
  ({ url }) =>
    url.origin === self.location.origin &&
    url.pathname.startsWith("/api/qa"),
  new NetworkOnly({
    plugins: [qaSyncPlugin],
  }),
  "POST"
);

// =============================================================================
// BACKGROUND SYNC — Feedback ratings
// =============================================================================

const feedbackSyncPlugin = new BackgroundSyncPlugin("feedback-sync", {
  maxRetentionTime: 7 * 24 * 60,
  onSync: async ({ queue }) => {
    let entry;
    while ((entry = await queue.shiftRequest())) {
      try {
        await fetch(entry.request.clone());
      } catch (err) {
        await queue.unshiftRequest(entry);
        throw err;
      }
    }
  },
});

registerRoute(
  ({ url }) =>
    url.origin === self.location.origin &&
    (url.pathname.startsWith("/api/feedback") ||
      url.pathname.startsWith("/api/rating")),
  new NetworkOnly({
    plugins: [feedbackSyncPlugin],
  }),
  "POST"
);

// =============================================================================
// CUSTOM: Cache audio from download manager
// =============================================================================

// Listen for messages from the main thread to cache specific audio URLs
self.addEventListener("message", (event) => {
  if (event.data?.type === "CACHE_AUDIO") {
    const { url, audioData } = event.data;
    caches.open(AUDIO_CACHE).then((cache) => {
      const response = new Response(audioData, {
        headers: {
          "Content-Type": "audio/mpeg",
          "X-Cached-By": "musestream-sw",
        },
      });
      cache.put(url, response);
    });
  }

  if (event.data?.type === "CACHE_TOUR_DATA") {
    const { url, data } = event.data;
    caches.open(API_CACHE).then((cache) => {
      const response = new Response(JSON.stringify(data), {
        headers: {
          "Content-Type": "application/json",
          "X-Cached-By": "musestream-sw",
        },
      });
      cache.put(url, response);
    });
  }

  if (event.data?.type === "CACHE_FLOORPLAN") {
    const { url, svgData } = event.data;
    caches.open(SVG_CACHE).then((cache) => {
      const response = new Response(svgData, {
        headers: {
          "Content-Type": "image/svg+xml",
          "X-Cached-By": "musestream-sw",
        },
      });
      cache.put(url, response);
    });
  }

  // Cache a full VisitPlan response under a predictable URL so future
  // fetches to /api/tour/{id} resolve from the SW cache when offline.
  if (event.data?.type === "CACHE_VISIT_PLAN") {
    const { tourId, visitPlanJson } = event.data;
    const syntheticUrl = new URL(`/api/tour/${tourId}`, self.location.origin).href;
    caches.open(API_CACHE).then((cache) => {
      const response = new Response(visitPlanJson, {
        headers: {
          "Content-Type": "application/json",
          "X-Cached-By": "musestream-sw",
          "X-Cache-Source": "offline-prefetch",
        },
      });
      cache.put(syntheticUrl, response);
    });
  }

  if (event.data?.type === "SKIP_WAITING") {
    self.skipWaiting();
  }

  if (event.data?.type === "GET_CACHE_STATS") {
    getCacheStats().then((stats) => {
      event.ports?.[0]?.postMessage(stats);
    });
  }

  if (event.data?.type === "CLEAR_TOUR_CACHE") {
    const { tourId } = event.data;
    clearTourFromCaches(tourId).then(() => {
      event.ports?.[0]?.postMessage({ cleared: true, tourId });
    });
  }

  if (event.data?.type === "CLEAR_ALL_CACHES") {
    Promise.all([
      caches.delete(AUDIO_CACHE),
      caches.delete(IMAGE_CACHE),
      caches.delete(API_CACHE),
    ]).then(() => {
      event.ports?.[0]?.postMessage({ cleared: true });
    });
  }
});

// =============================================================================
// CACHE STATS helper
// =============================================================================

async function getCacheStats() {
  const cacheNames = [APP_SHELL_CACHE, API_CACHE, AUDIO_CACHE, IMAGE_CACHE, FONT_CACHE, SVG_CACHE];
  const stats = {};

  for (const name of cacheNames) {
    try {
      const cache = await caches.open(name);
      const keys = await cache.keys();
      stats[name] = keys.length;
    } catch {
      stats[name] = 0;
    }
  }

  const estimate = await navigator.storage?.estimate?.();
  stats.totalUsageBytes = estimate?.usage || 0;
  stats.quotaBytes = estimate?.quota || 0;

  return stats;
}

// =============================================================================
// CACHE CLEANUP helper
// =============================================================================

async function clearTourFromCaches(tourId) {
  const audioCacheObj = await caches.open(AUDIO_CACHE);
  const audioKeys = await audioCacheObj.keys();
  for (const key of audioKeys) {
    if (key.url.includes(tourId)) {
      await audioCacheObj.delete(key);
    }
  }

  const imageCacheObj = await caches.open(IMAGE_CACHE);
  const imageKeys = await imageCacheObj.keys();
  for (const key of imageKeys) {
    if (key.url.includes(tourId)) {
      await imageCacheObj.delete(key);
    }
  }

  const apiCacheObj = await caches.open(API_CACHE);
  const apiKeys = await apiCacheObj.keys();
  for (const key of apiKeys) {
    if (key.url.includes(tourId)) {
      await apiCacheObj.delete(key);
    }
  }
}

// =============================================================================
// INSTALL & ACTIVATE
// =============================================================================

self.addEventListener("install", (event) => {
  console.log("[SW] Installing MuseStream Service Worker");
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  console.log("[SW] Activating MuseStream Service Worker");
  event.waitUntil(
    Promise.all([
      self.clients.claim(),
      // Clean up old caches from previous versions
      caches.keys().then((names) =>
        Promise.all(
          names
            .filter((name) => name.startsWith(CACHE_PREFIX) && !name.endsWith(CACHE_SUFFIX))
            .map((name) => caches.delete(name))
        )
      ),
    ])
  );
});
