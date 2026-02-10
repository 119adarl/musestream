/**
 * =============================================================================
 * IN-MEMORY RATE LIMITER
 * =============================================================================
 *
 * Simple sliding-window rate limiter for API routes. No external dependencies.
 *
 * Design decisions:
 *   - In-memory (no Redis needed for single-instance deploy)
 *   - Per-IP by default (falls back to x-forwarded-for → x-visitor-id)
 *   - Automatic cleanup of expired entries every 60s
 *   - Returns standard 429 with Retry-After header
 *
 * SECURITY NOTE: This is a first line of defense, not a complete solution.
 * In production with multiple instances, use Redis or Cloudflare rate limiting.
 */

import { NextRequest, NextResponse } from "next/server";

interface RateLimitEntry {
  /** Timestamps of requests within the current window */
  timestamps: number[];
}

interface RateLimitConfig {
  /** Maximum requests per window */
  maxRequests: number;
  /** Window duration in milliseconds */
  windowMs: number;
  /** Key prefix for namespacing different limiters */
  prefix?: string;
}

// Global store — survives across requests in the same process
const store = new Map<string, RateLimitEntry>();

// Cleanup stale entries every 60 seconds
let cleanupInterval: NodeJS.Timeout | null = null;

function ensureCleanup(windowMs: number): void {
  if (cleanupInterval) return;
  cleanupInterval = setInterval(() => {
    const now = Date.now();
    for (const [key, entry] of store) {
      entry.timestamps = entry.timestamps.filter((t) => now - t < windowMs);
      if (entry.timestamps.length === 0) {
        store.delete(key);
      }
    }
  }, 60_000);
  // Don't block process exit
  if (cleanupInterval.unref) cleanupInterval.unref();
}

/**
 * Extract a stable identifier from the request for rate limiting.
 *
 * SECURITY: We ONLY use infrastructure-provided IP headers (x-forwarded-for,
 * x-real-ip) which are set by the reverse proxy and cannot be spoofed by
 * the client in a standard deployment. We NEVER use client-controlled
 * headers (x-visitor-id) for rate limiting because attackers can rotate them.
 *
 * Fallback "anonymous" is intentionally shared — it means "no IP available"
 * and gets a very strict implicit limit (all anonymous users share one bucket).
 */
function getClientIdentifier(request: NextRequest): string {
  // Only trust infrastructure-provided IP headers
  const ip =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip");

  if (ip) return ip;

  // No IP available (e.g., local dev without proxy).
  // Use "anonymous" — shared bucket with implicitly strict limits.
  // Do NOT fall back to x-visitor-id (client-controlled, rotatable).
  return "anonymous";
}

/**
 * Check rate limit for a request. Returns null if allowed, or a 429 response.
 */
export function checkRateLimit(
  request: NextRequest,
  config: RateLimitConfig,
): NextResponse | null {
  ensureCleanup(config.windowMs);

  const clientId = getClientIdentifier(request);
  const key = `${config.prefix || "rl"}:${clientId}`;
  const now = Date.now();

  let entry = store.get(key);
  if (!entry) {
    entry = { timestamps: [] };
    store.set(key, entry);
  }

  // Remove timestamps outside the current window
  entry.timestamps = entry.timestamps.filter(
    (t) => now - t < config.windowMs,
  );

  if (entry.timestamps.length >= config.maxRequests) {
    const oldestInWindow = entry.timestamps[0];
    const retryAfterSec = Math.ceil(
      (config.windowMs - (now - oldestInWindow)) / 1000,
    );

    return NextResponse.json(
      {
        success: false,
        error: "Too many requests. Please slow down.",
        retryAfterSec,
      },
      {
        status: 429,
        headers: {
          "Retry-After": String(retryAfterSec),
          "X-RateLimit-Limit": String(config.maxRequests),
          "X-RateLimit-Remaining": "0",
        },
      },
    );
  }

  entry.timestamps.push(now);
  return null; // Request is allowed
}

// =============================================================================
// PRE-CONFIGURED LIMITERS FOR EACH API TIER
// =============================================================================

/** Tour generation — expensive (LLM + DB writes). 10 per 10 minutes per IP. */
export const RATE_LIMIT_TOUR_GENERATE: RateLimitConfig = {
  maxRequests: 10,
  windowMs: 10 * 60 * 1000,
  prefix: "tour-gen",
};

/** TTS — burns external API quota. 60 per 10 minutes per IP. */
export const RATE_LIMIT_TTS: RateLimitConfig = {
  maxRequests: 60,
  windowMs: 10 * 60 * 1000,
  prefix: "tts",
};

/** Q&A — moderate cost. 30 per 10 minutes per IP. */
export const RATE_LIMIT_QA: RateLimitConfig = {
  maxRequests: 30,
  windowMs: 10 * 60 * 1000,
  prefix: "qa",
};

/** Museum ingest — very expensive. 3 per hour per IP. */
export const RATE_LIMIT_INGEST: RateLimitConfig = {
  maxRequests: 3,
  windowMs: 60 * 60 * 1000,
  prefix: "ingest",
};

/** Scan (OCR) — moderate cost. 20 per 10 minutes per IP. */
export const RATE_LIMIT_SCAN: RateLimitConfig = {
  maxRequests: 20,
  windowMs: 10 * 60 * 1000,
  prefix: "scan",
};

/** General API — lightweight. 120 per minute per IP. */
export const RATE_LIMIT_GENERAL: RateLimitConfig = {
  maxRequests: 120,
  windowMs: 60 * 1000,
  prefix: "general",
};

// =============================================================================
// TTS CHARACTER BUDGET (Denial-of-Wallet Protection)
// =============================================================================

interface CharBudgetEntry {
  /** Character count consumed in the current window */
  chars: number;
  /** Window start timestamp */
  windowStart: number;
}

const charBudgetStore = new Map<string, CharBudgetEntry>();

/**
 * Daily per-IP character budget for TTS.
 * Even at max rate, an attacker is capped at this many characters/day.
 * At ~$0.30/1K chars, 500K chars/day = $150/day max exposure.
 */
const TTS_DAILY_CHAR_BUDGET = 500_000; // 500K chars per IP per day
const TTS_BUDGET_WINDOW_MS = 24 * 60 * 60 * 1000; // 24 hours

/**
 * Check if a TTS request would exceed the daily character budget.
 * Returns null if allowed, or a 429 response if over budget.
 */
export function checkTTSCharBudget(
  request: NextRequest,
  textLength: number,
): NextResponse | null {
  const clientId = getClientIdentifier(request);
  const key = `tts-budget:${clientId}`;
  const now = Date.now();

  let entry = charBudgetStore.get(key);

  // Reset window if expired
  if (!entry || now - entry.windowStart >= TTS_BUDGET_WINDOW_MS) {
    entry = { chars: 0, windowStart: now };
    charBudgetStore.set(key, entry);
  }

  if (entry.chars + textLength > TTS_DAILY_CHAR_BUDGET) {
    const retryAfterSec = Math.ceil(
      (TTS_BUDGET_WINDOW_MS - (now - entry.windowStart)) / 1000,
    );
    return NextResponse.json(
      {
        success: false,
        error: "Daily text-to-speech limit reached. Please try again tomorrow.",
        retryAfterSec,
      },
      {
        status: 429,
        headers: { "Retry-After": String(retryAfterSec) },
      },
    );
  }

  // Deduct from budget
  entry.chars += textLength;
  return null;
}
