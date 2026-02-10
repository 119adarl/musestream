/**
 * =============================================================================
 * SAFE JSON PARSING
 * =============================================================================
 *
 * Never let JSON.parse crash an API route. Corrupted DB data, race conditions,
 * or manual DB edits should degrade gracefully, not return 500s.
 */

/**
 * Safely parse JSON with a fallback value. Never throws.
 *
 * @param raw   The raw string to parse (may be null/undefined/malformed)
 * @param fallback  The value to return if parsing fails
 * @returns The parsed value or the fallback
 */
export function safeJsonParse<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    console.warn(`[safeJsonParse] Failed to parse: ${raw.substring(0, 100)}...`);
    return fallback;
  }
}
