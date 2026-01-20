/**
 * Safe fetch utility with SSRF protection and rate limiting
 * Prevents malicious requests to internal networks and enforces request limits
 */

/**
 * Allowlist of safe domains for museum API requests
 * Only these domains can be fetched
 */
const ALLOWED_DOMAINS = [
  "api.artic.edu",           // Art Institute of Chicago
  "collectionapi.metmuseum.org", // Metropolitan Museum of Art
  "api.si.edu",              // Smithsonian
  "iiif.bodleian.ox.ac.uk",  // Example IIIF endpoint
];

/**
 * Blocked IP ranges (internal networks - SSRF protection)
 */
const BLOCKED_IP_PATTERNS = [
  /^127\./,                  // Localhost
  /^10\./,                   // Private Class A
  /^172\.(1[6-9]|2[0-9]|3[0-1])\./, // Private Class B
  /^192\.168\./,             // Private Class C
  /^0\./,                    // Current network
  /^169\.254\./,             // Link-local
  /^::1$/,                   // IPv6 localhost
  /^fc00:/,                  // IPv6 private
  /^fe80:/,                  // IPv6 link-local
];

/**
 * Rate limiting state (in-memory, per-domain)
 * In production, use Redis or similar
 */
const rateLimitState = new Map<string, { count: number; resetAt: number }>();

/**
 * Rate limit configuration
 */
const RATE_LIMIT = {
  maxRequests: 30,    // Max requests per window
  windowMs: 60_000,   // 1 minute window
};

/**
 * Check if a URL is safe to fetch (not internal network)
 */
function isSafeUrl(url: string): { safe: boolean; reason?: string } {
  try {
    const parsed = new URL(url);

    // Only allow HTTPS
    if (parsed.protocol !== "https:") {
      return { safe: false, reason: "Only HTTPS URLs are allowed" };
    }

    // Check domain allowlist
    if (!ALLOWED_DOMAINS.includes(parsed.hostname)) {
      return { safe: false, reason: `Domain ${parsed.hostname} is not in allowlist` };
    }

    // Check for IP address in hostname (could be used to bypass domain checks)
    const ipMatch = parsed.hostname.match(/^(\d{1,3}\.){3}\d{1,3}$/);
    if (ipMatch) {
      for (const pattern of BLOCKED_IP_PATTERNS) {
        if (pattern.test(parsed.hostname)) {
          return { safe: false, reason: "Internal IP addresses are blocked" };
        }
      }
    }

    return { safe: true };
  } catch {
    return { safe: false, reason: "Invalid URL" };
  }
}

/**
 * Check and update rate limit for a domain
 */
function checkRateLimit(domain: string): { allowed: boolean; retryAfter?: number } {
  const now = Date.now();
  const state = rateLimitState.get(domain);

  if (!state || now > state.resetAt) {
    // New window
    rateLimitState.set(domain, { count: 1, resetAt: now + RATE_LIMIT.windowMs });
    return { allowed: true };
  }

  if (state.count >= RATE_LIMIT.maxRequests) {
    return { allowed: false, retryAfter: Math.ceil((state.resetAt - now) / 1000) };
  }

  state.count++;
  return { allowed: true };
}

export interface SafeFetchOptions {
  timeout?: number;
  headers?: Record<string, string>;
}

export interface SafeFetchResult<T> {
  success: boolean;
  data?: T;
  error?: string;
  cached?: boolean;
}

/**
 * In-memory cache for API responses
 * In production, use Redis or similar
 */
const responseCache = new Map<string, { data: unknown; expiresAt: number }>();
const CACHE_TTL = 5 * 60 * 1000; // 5 minutes

/**
 * Safely fetch a URL with SSRF protection and rate limiting
 */
export async function safeFetch<T = unknown>(
  url: string,
  options: SafeFetchOptions = {}
): Promise<SafeFetchResult<T>> {
  const { timeout = 10_000, headers = {} } = options;

  // 1. Validate URL safety
  const safetyCheck = isSafeUrl(url);
  if (!safetyCheck.safe) {
    console.error(`[SafeFetch] Blocked unsafe URL: ${url} - ${safetyCheck.reason}`);
    return { success: false, error: safetyCheck.reason };
  }

  // 2. Check cache
  const cached = responseCache.get(url);
  if (cached && Date.now() < cached.expiresAt) {
    console.log(`[SafeFetch] Cache hit: ${url}`);
    return { success: true, data: cached.data as T, cached: true };
  }

  // 3. Check rate limit
  const parsed = new URL(url);
  const rateCheck = checkRateLimit(parsed.hostname);
  if (!rateCheck.allowed) {
    console.warn(`[SafeFetch] Rate limited: ${parsed.hostname}`);
    return {
      success: false,
      error: `Rate limited. Retry after ${rateCheck.retryAfter} seconds`,
    };
  }

  // 4. Perform fetch with timeout
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeout);

  try {
    console.log(`[SafeFetch] Fetching: ${url}`);

    const response = await fetch(url, {
      signal: controller.signal,
      headers: {
        "User-Agent": "MuseStream/1.0 (Museum Tour Guide)",
        Accept: "application/json",
        ...headers,
      },
    });

    clearTimeout(timeoutId);

    if (!response.ok) {
      return {
        success: false,
        error: `HTTP ${response.status}: ${response.statusText}`,
      };
    }

    const data = (await response.json()) as T;

    // Cache successful response
    responseCache.set(url, { data, expiresAt: Date.now() + CACHE_TTL });

    return { success: true, data, cached: false };
  } catch (err) {
    clearTimeout(timeoutId);

    if (err instanceof Error && err.name === "AbortError") {
      return { success: false, error: "Request timeout" };
    }

    return {
      success: false,
      error: err instanceof Error ? err.message : "Unknown fetch error",
    };
  }
}

/**
 * Clear expired cache entries (call periodically in production)
 */
export function cleanupCache(): void {
  const now = Date.now();
  for (const [key, value] of responseCache.entries()) {
    if (now > value.expiresAt) {
      responseCache.delete(key);
    }
  }
}
