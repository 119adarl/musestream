/**
 * =============================================================================
 * TTS AUDIO CACHE
 * =============================================================================
 * 
 * Caches synthesized audio per (textHash, voiceId) to:
 * - Reduce API calls and costs
 * - Improve response time for repeated content
 * - Enable offline playback of cached audio
 * 
 * Cache key: SHA-256 hash of (text + voiceId + format + rate)
 * 
 * Supports both in-memory and file-based caching.
 */

import { createHash } from "crypto";
import { promises as fs } from "fs";
import path from "path";

// =============================================================================
// TYPES
// =============================================================================

export interface CachedAudio {
  /** Audio data as base64 */
  audioBase64: string;
  /** Audio format */
  format: "mp3" | "wav" | "ogg" | "opus";
  /** Sample rate in Hz */
  sampleRate: number;
  /** Duration in seconds */
  durationSec: number;
  /** Voice ID used */
  voiceId: string;
  /** Provider ID */
  providerId: string;
  /** Original text (for debugging) */
  textPreview: string;
  /** Cache timestamp */
  cachedAt: number;
  /** Expiration timestamp */
  expiresAt: number;
}

export interface CacheStats {
  /** Total items in cache */
  itemCount: number;
  /** Total size in bytes (approximate) */
  totalSizeBytes: number;
  /** Hit rate (hits / total requests) */
  hitRate: number;
  /** Total hits */
  hits: number;
  /** Total misses */
  misses: number;
}

// =============================================================================
// CONFIGURATION
// =============================================================================

/** Default cache TTL: 7 days */
const DEFAULT_TTL_MS = 7 * 24 * 60 * 60 * 1000;

/** Maximum in-memory cache size: 100 items */
const MAX_MEMORY_CACHE_SIZE = 100;

/** Maximum file cache size: 500MB */
const MAX_FILE_CACHE_SIZE_BYTES = 500 * 1024 * 1024;

/** Cache directory (relative to project root) */
import { env } from "@/lib/env";

const CACHE_DIR = env.TTS_CACHE_DIR;

// =============================================================================
// CACHE KEY GENERATION
// =============================================================================

/**
 * Generate a cache key from synthesis parameters
 */
export function generateCacheKey(
  text: string,
  voiceId: string,
  format: string = "mp3",
  rate: number = 1.0
): string {
  const input = `${text}|${voiceId}|${format}|${rate}`;
  const hash = createHash("sha256").update(input).digest("hex");
  return `tts_${hash.substring(0, 32)}`;
}

/**
 * Generate a short preview of text for debugging
 */
function textPreview(text: string, maxLength: number = 50): string {
  if (text.length <= maxLength) return text;
  return text.substring(0, maxLength - 3) + "...";
}

// =============================================================================
// IN-MEMORY CACHE
// =============================================================================

class MemoryCache {
  private cache = new Map<string, CachedAudio>();
  private hits = 0;
  private misses = 0;

  get(key: string): CachedAudio | null {
    const entry = this.cache.get(key);
    
    if (!entry) {
      this.misses++;
      return null;
    }
    
    // Check expiration
    if (Date.now() > entry.expiresAt) {
      this.cache.delete(key);
      this.misses++;
      return null;
    }
    
    this.hits++;
    return entry;
  }

  set(key: string, audio: CachedAudio): void {
    // Evict oldest entries if at capacity
    if (this.cache.size >= MAX_MEMORY_CACHE_SIZE) {
      const oldestKey = this.cache.keys().next().value;
      if (oldestKey) {
        this.cache.delete(oldestKey);
      }
    }
    
    this.cache.set(key, audio);
  }

  delete(key: string): boolean {
    return this.cache.delete(key);
  }

  clear(): void {
    this.cache.clear();
    this.hits = 0;
    this.misses = 0;
  }

  getStats(): CacheStats {
    let totalSize = 0;
    for (const entry of this.cache.values()) {
      totalSize += entry.audioBase64.length * 0.75; // base64 to bytes
    }
    
    const total = this.hits + this.misses;
    return {
      itemCount: this.cache.size,
      totalSizeBytes: Math.round(totalSize),
      hitRate: total > 0 ? this.hits / total : 0,
      hits: this.hits,
      misses: this.misses,
    };
  }
}

// =============================================================================
// FILE-BASED CACHE
// =============================================================================

class FileCache {
  private initialized = false;
  private cacheDir: string;

  constructor() {
    this.cacheDir = path.resolve(process.cwd(), CACHE_DIR);
  }

  private async ensureDir(): Promise<void> {
    if (this.initialized) return;
    
    try {
      await fs.mkdir(this.cacheDir, { recursive: true });
      this.initialized = true;
    } catch (error) {
      console.warn("[TTS Cache] Failed to create cache directory:", error);
    }
  }

  private getFilePath(key: string): string {
    return path.join(this.cacheDir, `${key}.json`);
  }

  async get(key: string): Promise<CachedAudio | null> {
    await this.ensureDir();
    
    try {
      const filePath = this.getFilePath(key);
      const data = await fs.readFile(filePath, "utf-8");
      const entry: CachedAudio = JSON.parse(data);
      
      // Check expiration
      if (Date.now() > entry.expiresAt) {
        await this.delete(key);
        return null;
      }
      
      return entry;
    } catch {
      return null;
    }
  }

  async set(key: string, audio: CachedAudio): Promise<void> {
    await this.ensureDir();
    
    try {
      const filePath = this.getFilePath(key);
      await fs.writeFile(filePath, JSON.stringify(audio), "utf-8");
    } catch (error) {
      console.warn("[TTS Cache] Failed to write cache file:", error);
    }
  }

  async delete(key: string): Promise<boolean> {
    try {
      const filePath = this.getFilePath(key);
      await fs.unlink(filePath);
      return true;
    } catch {
      return false;
    }
  }

  async clear(): Promise<void> {
    await this.ensureDir();
    
    try {
      const files = await fs.readdir(this.cacheDir);
      await Promise.all(
        files
          .filter(f => f.endsWith(".json"))
          .map(f => fs.unlink(path.join(this.cacheDir, f)))
      );
    } catch (error) {
      console.warn("[TTS Cache] Failed to clear cache:", error);
    }
  }

  async getStats(): Promise<CacheStats> {
    await this.ensureDir();
    
    try {
      const files = await fs.readdir(this.cacheDir);
      const jsonFiles = files.filter(f => f.endsWith(".json"));
      
      let totalSize = 0;
      for (const file of jsonFiles) {
        const stat = await fs.stat(path.join(this.cacheDir, file));
        totalSize += stat.size;
      }
      
      return {
        itemCount: jsonFiles.length,
        totalSizeBytes: totalSize,
        hitRate: 0, // File cache doesn't track hit rate
        hits: 0,
        misses: 0,
      };
    } catch {
      return {
        itemCount: 0,
        totalSizeBytes: 0,
        hitRate: 0,
        hits: 0,
        misses: 0,
      };
    }
  }
}

// =============================================================================
// UNIFIED AUDIO CACHE
// =============================================================================

/**
 * TTS Audio Cache
 * 
 * Two-tier caching:
 * 1. Memory cache for fast access (limited size)
 * 2. File cache for persistence (larger capacity)
 */
class AudioCache {
  private memoryCache = new MemoryCache();
  private fileCache = new FileCache();
  private useFileCache: boolean;

  constructor() {
    // File cache only works in Node.js environment
    this.useFileCache = typeof process !== "undefined" && !!process.cwd;
  }

  /**
   * Get cached audio by key
   */
  async get(key: string): Promise<CachedAudio | null> {
    // Try memory cache first
    const memoryHit = this.memoryCache.get(key);
    if (memoryHit) {
      console.log(`[TTS Cache] Memory HIT: ${key.substring(0, 16)}...`);
      return memoryHit;
    }
    
    // Try file cache
    if (this.useFileCache) {
      const fileHit = await this.fileCache.get(key);
      if (fileHit) {
        console.log(`[TTS Cache] File HIT: ${key.substring(0, 16)}...`);
        // Promote to memory cache
        this.memoryCache.set(key, fileHit);
        return fileHit;
      }
    }
    
    console.log(`[TTS Cache] MISS: ${key.substring(0, 16)}...`);
    return null;
  }

  /**
   * Store audio in cache
   */
  async set(
    key: string,
    audioBase64: string,
    metadata: {
      format: "mp3" | "wav" | "ogg" | "opus";
      sampleRate: number;
      durationSec: number;
      voiceId: string;
      providerId: string;
      text: string;
    },
    ttlMs: number = DEFAULT_TTL_MS
  ): Promise<void> {
    const entry: CachedAudio = {
      audioBase64,
      format: metadata.format,
      sampleRate: metadata.sampleRate,
      durationSec: metadata.durationSec,
      voiceId: metadata.voiceId,
      providerId: metadata.providerId,
      textPreview: textPreview(metadata.text),
      cachedAt: Date.now(),
      expiresAt: Date.now() + ttlMs,
    };
    
    // Store in memory cache
    this.memoryCache.set(key, entry);
    
    // Store in file cache
    if (this.useFileCache) {
      await this.fileCache.set(key, entry);
    }
    
    console.log(`[TTS Cache] STORED: ${key.substring(0, 16)}... (${metadata.format}, ${metadata.durationSec}s)`);
  }

  /**
   * Check if key exists in cache
   */
  async has(key: string): Promise<boolean> {
    return (await this.get(key)) !== null;
  }

  /**
   * Delete entry from cache
   */
  async delete(key: string): Promise<void> {
    this.memoryCache.delete(key);
    if (this.useFileCache) {
      await this.fileCache.delete(key);
    }
  }

  /**
   * Clear all cached audio
   */
  async clear(): Promise<void> {
    this.memoryCache.clear();
    if (this.useFileCache) {
      await this.fileCache.clear();
    }
    console.log("[TTS Cache] Cleared all cached audio");
  }

  /**
   * Get cache statistics
   */
  async getStats(): Promise<{
    memory: CacheStats;
    file: CacheStats;
  }> {
    const memory = this.memoryCache.getStats();
    const file = this.useFileCache
      ? await this.fileCache.getStats()
      : { itemCount: 0, totalSizeBytes: 0, hitRate: 0, hits: 0, misses: 0 };
    
    return { memory, file };
  }
}

// =============================================================================
// SINGLETON EXPORT
// =============================================================================

export const audioCache = new AudioCache();

export default audioCache;
