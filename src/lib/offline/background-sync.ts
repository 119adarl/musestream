/**
 * =============================================================================
 * BACKGROUND SYNC — Analytics Event Queue
 * =============================================================================
 *
 * Queues analytics events (behavior tracking, session updates) in IndexedDB
 * when offline, and replays them in order when connectivity returns.
 *
 * Two-layer approach:
 *   1. Service Worker BackgroundSync (preferred — OS-level, runs even if app closed)
 *   2. Application-level fallback (for browsers without BackgroundSync API)
 *
 * Events are replayed in FIFO order with exponential backoff on failure.
 * Events older than 24 hours are discarded (stale analytics aren't valuable).
 */

import { getTourDb, type QueuedAnalyticsEvent } from "./tour-db";
import { getConnectivityMonitor } from "./connectivity";

// =============================================================================
// CONFIGURATION
// =============================================================================

const MAX_RETRY_COUNT = 5;
const MAX_EVENT_AGE_MS = 24 * 60 * 60 * 1000; // 24 hours
const BASE_RETRY_DELAY_MS = 1000;
const SYNC_BATCH_SIZE = 10;

// =============================================================================
// ANALYTICS SYNC MANAGER
// =============================================================================

export class AnalyticsSyncManager {
  private isSyncing = false;
  private syncTimer: ReturnType<typeof setTimeout> | null = null;

  constructor() {
    if (typeof window !== "undefined") {
      this.init();
    }
  }

  private init(): void {
    // Listen for online events to trigger sync
    const monitor = getConnectivityMonitor();
    monitor.subscribe((info) => {
      if (info.state === "online" && !this.isSyncing) {
        this.scheduleSync(500);
      }
    });

    // Also listen to raw online event
    window.addEventListener("online", () => {
      this.scheduleSync(1000);
    });
  }

  /**
   * Queue an analytics event for background sync.
   * Called instead of fetch() when offline or as a resilient wrapper.
   */
  async queueEvent(
    endpoint: string,
    method: string,
    headers: Record<string, string>,
    body: unknown
  ): Promise<void> {
    const db = getTourDb();

    await db.analyticsQueue.add({
      endpoint,
      method,
      headers,
      body: JSON.stringify(body),
      createdAt: new Date(),
      retryCount: 0,
      maxAge: MAX_EVENT_AGE_MS,
    });

    console.log(`[BackgroundSync] Queued ${method} ${endpoint}`);

    // If we're online, try to sync immediately
    if (navigator.onLine) {
      this.scheduleSync(100);
    }
  }

  /**
   * Schedule a sync attempt.
   */
  private scheduleSync(delayMs: number): void {
    if (this.syncTimer) clearTimeout(this.syncTimer);
    this.syncTimer = setTimeout(() => this.flush(), delayMs);
  }

  /**
   * Flush all queued events to the server.
   */
  async flush(): Promise<{ sent: number; failed: number; discarded: number }> {
    if (this.isSyncing) return { sent: 0, failed: 0, discarded: 0 };
    this.isSyncing = true;

    const db = getTourDb();
    let sent = 0;
    let failed = 0;
    let discarded = 0;

    try {
      // Get events in FIFO order
      const events = await db.analyticsQueue
        .orderBy("id")
        .limit(SYNC_BATCH_SIZE)
        .toArray();

      if (events.length === 0) return { sent, failed, discarded };

      const now = Date.now();

      for (const event of events) {
        // Discard stale events
        const age = now - event.createdAt.getTime();
        if (age > event.maxAge) {
          await db.analyticsQueue.delete(event.id!);
          discarded++;
          continue;
        }

        // Discard over-retried events
        if (event.retryCount >= MAX_RETRY_COUNT) {
          await db.analyticsQueue.delete(event.id!);
          discarded++;
          continue;
        }

        // Attempt to send
        try {
          const response = await fetch(event.endpoint, {
            method: event.method,
            headers: {
              ...event.headers,
              "X-Background-Sync": "true",
              "X-Original-Timestamp": event.createdAt.toISOString(),
            },
            body: event.body,
          });

          if (response.ok || response.status === 400) {
            // Success or permanent error — remove from queue
            await db.analyticsQueue.delete(event.id!);
            sent++;
          } else if (response.status >= 500) {
            // Server error — retry later
            await db.analyticsQueue.update(event.id!, {
              retryCount: event.retryCount + 1,
            });
            failed++;
          } else {
            // Other error — discard
            await db.analyticsQueue.delete(event.id!);
            discarded++;
          }
        } catch {
          // Network error — retry later with backoff
          await db.analyticsQueue.update(event.id!, {
            retryCount: event.retryCount + 1,
          });
          failed++;

          // If fetch failed, we're probably offline again
          if (!navigator.onLine) break;
        }
      }

      // If there are more events, schedule another batch
      const remaining = await db.analyticsQueue.count();
      if (remaining > 0 && navigator.onLine) {
        const delay = failed > 0
          ? BASE_RETRY_DELAY_MS * Math.pow(2, Math.min(failed, 5))
          : 500;
        this.scheduleSync(delay);
      }
    } finally {
      this.isSyncing = false;
    }

    if (sent > 0) {
      console.log(`[BackgroundSync] Flushed: ${sent} sent, ${failed} failed, ${discarded} discarded`);
    }

    return { sent, failed, discarded };
  }

  /**
   * Get queue depth.
   */
  async getQueueDepth(): Promise<number> {
    const db = getTourDb();
    return db.analyticsQueue.count();
  }

  /**
   * Clear the entire queue.
   */
  async clearQueue(): Promise<void> {
    const db = getTourDb();
    await db.analyticsQueue.clear();
  }
}

// =============================================================================
// SINGLETON
// =============================================================================

let manager: AnalyticsSyncManager | null = null;

export function getAnalyticsSyncManager(): AnalyticsSyncManager {
  if (!manager) {
    manager = new AnalyticsSyncManager();
  }
  return manager;
}
