/**
 * =============================================================================
 * SAFE PARSING & VALIDATION UTILITIES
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
export function safeJsonParse<T>(raw: unknown, fallback: T): T {
  if (raw === null || raw === undefined) return fallback;
  // If it's already a parsed object/array (e.g. from Prisma JSON fields), return it directly
  if (typeof raw !== "string") return raw as T;
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    console.warn(`[safeJsonParse] Failed to parse: ${raw.substring(0, 100)}...`);
    return fallback;
  }
}

// =============================================================================
// INPUT VALIDATION HELPERS
// =============================================================================

const MUSEUM_ID_REGEX = /^[a-zA-Z0-9_-]{1,100}$/;

/**
 * Validate that a museumId is well-formed.
 * Returns the cleaned string or null if invalid.
 */
export function validateMuseumId(raw: string | null | undefined): string | null {
  if (!raw || typeof raw !== "string") return null;
  const trimmed = raw.trim();
  return MUSEUM_ID_REGEX.test(trimmed) ? trimmed : null;
}
