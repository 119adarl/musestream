/**
 * Visitor identity management
 * Uses localStorage to persist anonymous visitor ID.
 *
 * SECURITY: Visitor ID is used as a lightweight ownership token for sessions.
 * It must be unguessable to prevent IDOR attacks. We use crypto.randomUUID()
 * which generates 128-bit UUIDs from a CSPRNG — the same entropy as a
 * session token. No timestamp component (timestamps leak creation time).
 */

const VISITOR_ID_KEY = "museum_visitor_id";

/**
 * Get or create a visitor ID using a cryptographically secure generator.
 */
export function getVisitorId(): string {
  if (typeof window === "undefined") {
    return "";
  }

  let visitorId = localStorage.getItem(VISITOR_ID_KEY);

  if (!visitorId) {
    // crypto.randomUUID() uses CSPRNG — unguessable, no timestamp leakage
    visitorId = typeof crypto !== "undefined" && crypto.randomUUID
      ? crypto.randomUUID()
      : `v-${Array.from(crypto.getRandomValues(new Uint8Array(16)))
            .map((b) => b.toString(16).padStart(2, "0"))
            .join("")}`;
    localStorage.setItem(VISITOR_ID_KEY, visitorId);
  }

  return visitorId;
}

/**
 * Clear the visitor ID (for testing/logout)
 */
export function clearVisitorId(): void {
  if (typeof window === "undefined") {
    return;
  }
  localStorage.removeItem(VISITOR_ID_KEY);
}
