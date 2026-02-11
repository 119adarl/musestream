/**
 * =============================================================================
 * CLIENT-SIDE RESILIENT FETCH HELPER
 * =============================================================================
 *
 * All client-side fetch calls to our own API routes should use safeFetchJSON.
 * This prevents:
 *   1. JSON parse errors on non-JSON error bodies (502 HTML pages, etc.)
 *   2. Silent failures where response.ok is never checked
 *   3. Missing rate-limit info from 429 responses
 *
 * Usage:
 *   const { data } = await safeFetchJSON<MyType>(url, init);
 *
 * On error, throws a SafeFetchError with .status and .retryAfterSec.
 */

export interface SafeFetchError extends Error {
  status: number;
  retryAfterSec?: number;
}

export async function safeFetchJSON<T>(
  url: string,
  init: RequestInit,
): Promise<{ data: T; status: number }> {
  const response = await fetch(url, init);
  if (!response.ok) {
    let errorBody: { error?: string; retryAfterSec?: number } = {};
    try {
      errorBody = await response.json();
    } catch {
      /* non-JSON response (e.g. 502 gateway HTML page) — ignore */
    }
    const error = new Error(
      errorBody.error || `Request failed (${response.status})`,
    ) as SafeFetchError;
    error.status = response.status;
    error.retryAfterSec = errorBody.retryAfterSec;
    throw error;
  }
  const data: T = await response.json();
  return { data, status: response.status };
}
