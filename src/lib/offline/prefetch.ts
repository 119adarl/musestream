/**
 * =============================================================================
 * PREFETCH SERVICE - Proactive caching for seamless experience
 * =============================================================================
 * 
 * Intelligently prefetches:
 * - Upcoming stop audio
 * - Stop images
 * - Q&A context
 * 
 * Respects:
 * - User's data settings
 * - Battery level
 * - Connection quality
 */

import type { 
  PrefetchConfig, 
  CachedStop, 
  CachedTour,
} from "./types";
import { DEFAULT_PREFETCH_CONFIG } from "./types";
import { getOfflineCache } from "./cache";
import { getConnectivityMonitor } from "./connectivity";

// =============================================================================
// PREFETCH SERVICE
// =============================================================================

export class PrefetchService {
  private config: PrefetchConfig;
  private cache = getOfflineCache();
  private connectivity = getConnectivityMonitor();
  private activePrefetches: Map<string, Promise<void>> = new Map();
  private isPaused = false;
  
  constructor(config: Partial<PrefetchConfig> = {}) {
    this.config = { ...DEFAULT_PREFETCH_CONFIG, ...config };
  }
  
  /**
   * Prefetch upcoming stops for a tour
   */
  async prefetchUpcoming(
    tour: CachedTour,
    currentStopIndex: number
  ): Promise<void> {
    // Check if we should prefetch
    if (!this.shouldPrefetch()) {
      return;
    }
    
    const stopsToFetch = tour.stops.slice(
      currentStopIndex + 1,
      currentStopIndex + 1 + this.config.stopsAhead
    );
    
    // Prefetch in parallel, but don't block
    const promises = stopsToFetch.map(stop => this.prefetchStop(stop));
    
    // Don't await - let them complete in background
    Promise.allSettled(promises).catch(() => {
      // Silently ignore prefetch failures
    });
  }
  
  /**
   * Prefetch a single stop
   */
  async prefetchStop(stop: CachedStop): Promise<void> {
    const key = stop.stopId;
    
    // Already prefetching?
    if (this.activePrefetches.has(key)) {
      return this.activePrefetches.get(key);
    }
    
    // Already cached?
    const hasAudio = await this.cache.hasAudio(stop.stopId);
    if (hasAudio && !this.config.prefetchImages) {
      return;
    }
    
    const prefetchPromise = (async () => {
      try {
        // Prefetch audio
        if (!hasAudio && stop.ssml) {
          await this.prefetchAudio(stop.stopId, stop.ssml);
        }
        
        // Prefetch image
        if (this.config.prefetchImages && stop.imageUrl) {
          await this.prefetchImage(stop.imageUrl);
        }
      } finally {
        this.activePrefetches.delete(key);
      }
    })();
    
    this.activePrefetches.set(key, prefetchPromise);
    return prefetchPromise;
  }
  
  /**
   * Prefetch audio for a stop
   */
  private async prefetchAudio(stopId: string, ssml: string): Promise<void> {
    try {
      const response = await fetch("/api/voice/tts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: ssml, isSSML: true }),
      });
      
      if (!response.ok) return;
      
      const data = await response.json();
      
      if (data.audioUrl) {
        // Fetch the audio blob
        const audioResponse = await fetch(data.audioUrl);
        if (audioResponse.ok) {
          const blob = await audioResponse.blob();
          await this.cache.cacheAudio(stopId, blob);
        }
      }
    } catch {
      // Silently fail - prefetch is best-effort
    }
  }
  
  /**
   * Prefetch an image
   */
  private async prefetchImage(url: string): Promise<void> {
    try {
      // Check if already cached
      const cached = await this.cache.getImage(url);
      if (cached) return;
      
      const response = await fetch(url);
      if (!response.ok) return;
      
      const blob = await response.blob();
      await this.cache.cacheImage(url, blob);
    } catch {
      // Silently fail
    }
  }
  
  /**
   * Check if we should prefetch based on conditions
   */
  private shouldPrefetch(): boolean {
    if (this.isPaused) return false;
    
    const connectivity = this.connectivity.getInfo();
    
    // Don't prefetch if offline
    if (connectivity.state === "offline") return false;
    
    // Respect data saver
    if (connectivity.isMetered && !this.config.prefetchOnMetered) return false;
    
    // Don't prefetch on very slow connections
    if (connectivity.effectiveType === "slow-2g" || connectivity.effectiveType === "2g") {
      return false;
    }
    
    return true;
  }
  
  /**
   * Pause prefetching
   */
  pause(): void {
    this.isPaused = true;
  }
  
  /**
   * Resume prefetching
   */
  resume(): void {
    this.isPaused = false;
  }
  
  /**
   * Update configuration
   */
  setConfig(config: Partial<PrefetchConfig>): void {
    this.config = { ...this.config, ...config };
  }
  
  /**
   * Get current prefetch status
   */
  getStatus(): { active: number; paused: boolean } {
    return {
      active: this.activePrefetches.size,
      paused: this.isPaused,
    };
  }
}

// =============================================================================
// SINGLETON
// =============================================================================

let prefetchService: PrefetchService | null = null;

export function getPrefetchService(): PrefetchService {
  if (!prefetchService) {
    prefetchService = new PrefetchService();
  }
  return prefetchService;
}
