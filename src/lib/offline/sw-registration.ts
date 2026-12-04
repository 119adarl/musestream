/**
 * =============================================================================
 * SERVICE WORKER REGISTRATION
 * =============================================================================
 *
 * Registers the Workbox Service Worker and provides lifecycle management.
 * Call `registerServiceWorker()` once in the app layout.
 *
 * Features:
 *   - Auto-update detection with user prompt
 *   - Cache stats retrieval
 *   - SW message channel for cache priming
 */

// =============================================================================
// REGISTRATION
// =============================================================================

let registration: ServiceWorkerRegistration | null = null;

/**
 * Register the MuseStream Service Worker.
 * Safe to call multiple times — only registers once.
 */
export async function registerServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (typeof window === "undefined" || !("serviceWorker" in navigator)) {
    return null;
  }

  // Don't register in development (causes confusing caching)
  if (process.env.NODE_ENV === "development" && !process.env.NEXT_PUBLIC_FORCE_SW) {
    console.log("[SW] Skipped in development. Set NEXT_PUBLIC_FORCE_SW=1 to enable.");
    return null;
  }

  try {
    registration = await navigator.serviceWorker.register("/sw.js", {
      scope: "/",
    });

    console.log("[SW] Registered:", registration.scope);

    // Listen for updates
    registration.addEventListener("updatefound", () => {
      const newWorker = registration?.installing;
      if (!newWorker) return;

      newWorker.addEventListener("statechange", () => {
        if (newWorker.state === "installed" && navigator.serviceWorker.controller) {
          // New version available — notify the user
          console.log("[SW] New version available");
          dispatchEvent(new CustomEvent("sw-update-available"));
        }
      });
    });

    return registration;
  } catch (err) {
    console.error("[SW] Registration failed:", err);
    return null;
  }
}

/**
 * Skip waiting on the new Service Worker (apply update).
 */
export function applyServiceWorkerUpdate(): void {
  if (registration?.waiting) {
    registration.waiting.postMessage({ type: "SKIP_WAITING" });
    window.location.reload();
  }
}

/**
 * Get cache statistics from the Service Worker.
 */
export async function getSWCacheStats(): Promise<Record<string, number> | null> {
  const controller = navigator.serviceWorker?.controller;
  if (!controller) return null;

  return new Promise((resolve) => {
    const channel = new MessageChannel();

    channel.port1.onmessage = (event) => {
      resolve(event.data);
    };

    controller.postMessage(
      { type: "GET_CACHE_STATS" },
      [channel.port2]
    );

    // Timeout
    setTimeout(() => resolve(null), 3000);
  });
}

/**
 * Check if the Service Worker is active and controlling the page.
 */
export function isServiceWorkerActive(): boolean {
  return !!navigator.serviceWorker?.controller;
}
