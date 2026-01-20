/**
 * Visitor identity management
 * Uses localStorage to persist anonymous visitor ID
 */

const VISITOR_ID_KEY = "museum_visitor_id";

/**
 * Get or create a visitor ID
 */
export function getVisitorId(): string {
  if (typeof window === "undefined") {
    return "";
  }

  let visitorId = localStorage.getItem(VISITOR_ID_KEY);

  if (!visitorId) {
    visitorId = `visitor_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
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
