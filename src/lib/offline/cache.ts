/**
 * =============================================================================
 * OFFLINE CACHE - IndexedDB-based caching for tours and audio
 * =============================================================================
 * 
 * Stores:
 * - Tour data (stops, scripts, metadata)
 * - Audio blobs (pre-generated TTS)
 * - Images (artwork thumbnails)
 * - Q&A context
 */

import type { 
  CachedItem, 
  CachedTour, 
  CachedStop, 
  CacheStats,
  PrefetchConfig,
  DEFAULT_PREFETCH_CONFIG,
} from "./types";

// =============================================================================
// DATABASE SCHEMA
// =============================================================================

const DB_NAME = "museum-guide-offline";
const DB_VERSION = 1;

interface DBSchema {
  tours: CachedTour;
  stops: CachedStop;
  audio: { id: string; blob: Blob; stopId: string; type: "narration" | "transition" };
  images: { id: string; blob: Blob; url: string };
  metadata: { key: string; value: unknown };
}

// =============================================================================
// CACHE MANAGER
// =============================================================================

export class OfflineCache {
  private db: IDBDatabase | null = null;
  private initPromise: Promise<void> | null = null;
  
  constructor() {
    if (typeof window !== "undefined") {
      this.initPromise = this.init();
    }
  }
  
  private async init(): Promise<void> {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, DB_VERSION);
      
      request.onerror = () => reject(request.error);
      
      request.onsuccess = () => {
        this.db = request.result;
        resolve();
      };
      
      request.onupgradeneeded = (event) => {
        const db = (event.target as IDBOpenDBRequest).result;
        
        // Tours store
        if (!db.objectStoreNames.contains("tours")) {
          const tourStore = db.createObjectStore("tours", { keyPath: "tourId" });
          tourStore.createIndex("museumId", "museumId", { unique: false });
          tourStore.createIndex("cachedAt", "cachedAt", { unique: false });
        }
        
        // Stops store
        if (!db.objectStoreNames.contains("stops")) {
          const stopStore = db.createObjectStore("stops", { keyPath: "stopId" });
          stopStore.createIndex("tourId", "tourId", { unique: false });
        }
        
        // Audio store
        if (!db.objectStoreNames.contains("audio")) {
          const audioStore = db.createObjectStore("audio", { keyPath: "id" });
          audioStore.createIndex("stopId", "stopId", { unique: false });
        }
        
        // Images store
        if (!db.objectStoreNames.contains("images")) {
          db.createObjectStore("images", { keyPath: "id" });
        }
        
        // Metadata store
        if (!db.objectStoreNames.contains("metadata")) {
          db.createObjectStore("metadata", { keyPath: "key" });
        }
      };
    });
  }
  
  private async ensureDb(): Promise<IDBDatabase> {
    if (this.initPromise) {
      await this.initPromise;
    }
    if (!this.db) {
      throw new Error("Database not initialized");
    }
    return this.db;
  }
  
  // ===========================================================================
  // TOUR CACHING
  // ===========================================================================
  
  /**
   * Cache a complete tour for offline use
   */
  async cacheTour(tour: CachedTour): Promise<void> {
    const db = await this.ensureDb();
    
    return new Promise((resolve, reject) => {
      const tx = db.transaction(["tours", "stops"], "readwrite");
      
      tx.onerror = () => reject(tx.error);
      tx.oncomplete = () => resolve();
      
      // Store tour
      const tourStore = tx.objectStore("tours");
      tourStore.put({ ...tour, cachedAt: new Date() });
      
      // Store individual stops for quick access
      const stopStore = tx.objectStore("stops");
      for (const stop of tour.stops) {
        stopStore.put({ ...stop, tourId: tour.tourId });
      }
    });
  }
  
  /**
   * Get a cached tour
   */
  async getTour(tourId: string): Promise<CachedTour | null> {
    const db = await this.ensureDb();
    
    return new Promise((resolve, reject) => {
      const tx = db.transaction("tours", "readonly");
      const store = tx.objectStore("tours");
      const request = store.get(tourId);
      
      request.onerror = () => reject(request.error);
      request.onsuccess = () => resolve(request.result || null);
    });
  }
  
  /**
   * Get a specific stop
   */
  async getStop(stopId: string): Promise<CachedStop | null> {
    const db = await this.ensureDb();
    
    return new Promise((resolve, reject) => {
      const tx = db.transaction("stops", "readonly");
      const store = tx.objectStore("stops");
      const request = store.get(stopId);
      
      request.onerror = () => reject(request.error);
      request.onsuccess = () => resolve(request.result || null);
    });
  }
  
  /**
   * Check if a tour is cached
   */
  async hasTour(tourId: string): Promise<boolean> {
    const tour = await this.getTour(tourId);
    return tour !== null;
  }
  
  // ===========================================================================
  // AUDIO CACHING
  // ===========================================================================
  
  /**
   * Cache audio blob for a stop
   */
  async cacheAudio(
    stopId: string, 
    audioBlob: Blob, 
    type: "narration" | "transition" = "narration"
  ): Promise<string> {
    const db = await this.ensureDb();
    const id = `${stopId}-${type}`;
    
    return new Promise((resolve, reject) => {
      const tx = db.transaction("audio", "readwrite");
      const store = tx.objectStore("audio");
      
      store.put({ id, blob: audioBlob, stopId, type });
      
      tx.onerror = () => reject(tx.error);
      tx.oncomplete = () => {
        // Create blob URL
        const url = URL.createObjectURL(audioBlob);
        resolve(url);
      };
    });
  }
  
  /**
   * Get cached audio for a stop
   */
  async getAudio(stopId: string, type: "narration" | "transition" = "narration"): Promise<string | null> {
    const db = await this.ensureDb();
    const id = `${stopId}-${type}`;
    
    return new Promise((resolve, reject) => {
      const tx = db.transaction("audio", "readonly");
      const store = tx.objectStore("audio");
      const request = store.get(id);
      
      request.onerror = () => reject(request.error);
      request.onsuccess = () => {
        if (request.result?.blob) {
          const url = URL.createObjectURL(request.result.blob);
          resolve(url);
        } else {
          resolve(null);
        }
      };
    });
  }
  
  /**
   * Check if audio is cached for a stop
   */
  async hasAudio(stopId: string): Promise<boolean> {
    const audio = await this.getAudio(stopId);
    return audio !== null;
  }
  
  // ===========================================================================
  // IMAGE CACHING
  // ===========================================================================
  
  /**
   * Cache an image
   */
  async cacheImage(url: string, blob: Blob): Promise<void> {
    const db = await this.ensureDb();
    const id = this.hashUrl(url);
    
    return new Promise((resolve, reject) => {
      const tx = db.transaction("images", "readwrite");
      const store = tx.objectStore("images");
      
      store.put({ id, blob, url });
      
      tx.onerror = () => reject(tx.error);
      tx.oncomplete = () => resolve();
    });
  }
  
  /**
   * Get a cached image
   */
  async getImage(url: string): Promise<string | null> {
    const db = await this.ensureDb();
    const id = this.hashUrl(url);
    
    return new Promise((resolve, reject) => {
      const tx = db.transaction("images", "readonly");
      const store = tx.objectStore("images");
      const request = store.get(id);
      
      request.onerror = () => reject(request.error);
      request.onsuccess = () => {
        if (request.result?.blob) {
          const blobUrl = URL.createObjectURL(request.result.blob);
          resolve(blobUrl);
        } else {
          resolve(null);
        }
      };
    });
  }
  
  // ===========================================================================
  // METADATA
  // ===========================================================================
  
  async setMetadata(key: string, value: unknown): Promise<void> {
    const db = await this.ensureDb();
    
    return new Promise((resolve, reject) => {
      const tx = db.transaction("metadata", "readwrite");
      const store = tx.objectStore("metadata");
      
      store.put({ key, value });
      
      tx.onerror = () => reject(tx.error);
      tx.oncomplete = () => resolve();
    });
  }
  
  async getMetadata<T>(key: string): Promise<T | null> {
    const db = await this.ensureDb();
    
    return new Promise((resolve, reject) => {
      const tx = db.transaction("metadata", "readonly");
      const store = tx.objectStore("metadata");
      const request = store.get(key);
      
      request.onerror = () => reject(request.error);
      request.onsuccess = () => resolve(request.result?.value ?? null);
    });
  }
  
  // ===========================================================================
  // CACHE MANAGEMENT
  // ===========================================================================
  
  /**
   * Get cache statistics
   */
  async getStats(): Promise<CacheStats> {
    const db = await this.ensureDb();
    
    let totalItems = 0;
    const oldestItem: Date | null = null;
    
    const stores = ["tours", "stops", "audio", "images"];
    
    for (const storeName of stores) {
      const count = await new Promise<number>((resolve, reject) => {
        const tx = db.transaction(storeName, "readonly");
        const store = tx.objectStore(storeName);
        const request = store.count();
        
        request.onerror = () => reject(request.error);
        request.onsuccess = () => resolve(request.result);
      });
      
      totalItems += count;
    }
    
    // Estimate size (rough)
    const estimate = await navigator.storage?.estimate?.();
    const totalSizeBytes = estimate?.usage || 0;
    
    return {
      totalItems,
      totalSizeBytes,
      oldestItem,
      hitRate: 0, // Would need to track
      missRate: 0,
    };
  }
  
  /**
   * Clear all cached data
   */
  async clear(): Promise<void> {
    const db = await this.ensureDb();
    
    const stores = ["tours", "stops", "audio", "images", "metadata"];
    
    for (const storeName of stores) {
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(storeName, "readwrite");
        const store = tx.objectStore(storeName);
        const request = store.clear();
        
        request.onerror = () => reject(request.error);
        request.onsuccess = () => resolve();
      });
    }
  }
  
  /**
   * Clear old cached tours (older than days)
   */
  async clearOldTours(olderThanDays: number = 7): Promise<number> {
    const db = await this.ensureDb();
    const cutoff = new Date(Date.now() - olderThanDays * 24 * 60 * 60 * 1000);
    let deleted = 0;
    
    return new Promise((resolve, reject) => {
      const tx = db.transaction("tours", "readwrite");
      const store = tx.objectStore("tours");
      const index = store.index("cachedAt");
      const range = IDBKeyRange.upperBound(cutoff);
      
      const request = index.openCursor(range);
      
      request.onerror = () => reject(request.error);
      request.onsuccess = (event) => {
        const cursor = (event.target as IDBRequest<IDBCursorWithValue>).result;
        if (cursor) {
          cursor.delete();
          deleted++;
          cursor.continue();
        } else {
          resolve(deleted);
        }
      };
    });
  }
  
  // ===========================================================================
  // UTILITIES
  // ===========================================================================
  
  private hashUrl(url: string): string {
    let hash = 0;
    for (let i = 0; i < url.length; i++) {
      const char = url.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash;
    }
    return `img_${Math.abs(hash).toString(36)}`;
  }
}

// =============================================================================
// SINGLETON
// =============================================================================

let cache: OfflineCache | null = null;

export function getOfflineCache(): OfflineCache {
  if (!cache) {
    cache = new OfflineCache();
  }
  return cache;
}
