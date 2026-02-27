/**
 * =============================================================================
 * REAL-TIME GALLERY STATUS & MID-TOUR REROUTE ENGINE
 * =============================================================================
 *
 * Museums close galleries constantly — the Louvre closes different rooms
 * every day on rotation. This module provides:
 *
 *   1. GALLERY STATUS STORE — In-memory status for each gallery/section,
 *      updatable by museum partners or scraped from live feeds.
 *
 *   2. MID-TOUR REROUTE ENGINE — When a gallery becomes inaccessible
 *      mid-tour, swaps the affected stop with a nearby alternative
 *      that fits the narrative, without restarting the tour.
 *
 *   3. CROWD-AWARE REORDERING — When a gallery is "crowded", defers
 *      that stop and suggests visiting it later ("circle back").
 *
 *   4. VOICE NOTIFICATION BUILDER — Generates warm, guide-voiced
 *      reroute announcements (not robotic alerts).
 *
 * =============================================================================
 */

import type { Language } from "./i18n/languages";
import type { VisitPlan, VisitPlanStop } from "@/types/tour";
import { getMuseum, areSectionsAdjacent, findSectionForHighlight, type MuseumInfo, type MuseumSection } from "./museum-data";

// =============================================================================
// 1. TYPES
// =============================================================================

/** Real-time status of a gallery */
export type RealTimeGalleryStatus =
  | "open"              // Normal operation
  | "closed"            // Closed today (rotation / staff / event)
  | "crowded"           // Open but very busy — suggest deferring
  | "renovation"        // Long-term closure
  | "event"             // Occupied by private event
  | "emergency";        // Emergency closure

/** A gallery status update */
export interface GalleryStatusUpdate {
  /** Gallery/section ID */
  galleryId: string;
  /** Museum ID */
  museumId: string;
  /** Current status */
  status: RealTimeGalleryStatus;
  /** Human-readable reason */
  reason?: string;
  /** Estimated reopening time (ISO) — for "crowded" / "closed" */
  estimatedReopenAt?: string;
  /** Who reported this (partner API, scraper, staff, visitor) */
  source: "partner_api" | "scraper" | "staff_report" | "visitor_report";
  /** When this was last updated (ISO) */
  updatedAt: string;
  /** Confidence level 0-1 (partner_api = 1.0, visitor_report = 0.6) */
  confidence: number;
}

/** The full status map for a museum */
export interface MuseumGalleryStatusMap {
  museumId: string;
  /** Gallery ID → status update */
  galleries: Record<string, GalleryStatusUpdate>;
  /** Last time the full map was refreshed */
  lastRefreshedAt: string;
}

/** Result of checking a tour against current gallery status */
export interface TourStatusCheck {
  /** Whether any stops are affected */
  hasIssues: boolean;
  /** Stops that are blocked (closed/renovation/emergency) */
  blockedStops: AffectedStop[];
  /** Stops that are crowded (can be deferred) */
  crowdedStops: AffectedStop[];
  /** Number of unaffected stops */
  clearStopCount: number;
}

export interface AffectedStop {
  /** The stop index in the visit plan */
  stopIndex: number;
  /** The stop itself */
  stop: VisitPlanStop;
  /** The gallery status that triggered this */
  galleryStatus: GalleryStatusUpdate;
  /** The gallery ID */
  galleryId: string;
}

/** A reroute action for a single affected stop */
export interface RerouteAction {
  /** Type of reroute */
  type: "swap" | "defer" | "skip";
  /** The original stop being rerouted */
  originalStop: VisitPlanStop;
  /** Index in the tour */
  originalIndex: number;
  /** Reason for reroute */
  reason: string;
  /** The replacement stop (for "swap") */
  replacementStop?: VisitPlanStop;
  /** Deferred position (for "defer" — move to later in tour) */
  deferToIndex?: number;
  /** Estimated time until the gallery reopens (for crowd-based deferral) */
  estimatedWaitMinutes?: number;
  /** The voice notification text */
  voiceNotification: string;
}

/** Complete reroute plan for a tour */
export interface ReroutePlan {
  /** Whether any reroutes are needed */
  needsReroute: boolean;
  /** Individual reroute actions */
  actions: RerouteAction[];
  /** The updated visit plan (with swaps/deferrals applied) */
  updatedPlan: VisitPlan | null;
  /** Summary for logging */
  summary: string;
}

// =============================================================================
// 2. GALLERY STATUS STORE (Server-side, in-memory)
// =============================================================================

/**
 * In-memory gallery status store.
 * In production, this would be Redis/Postgres with TTL.
 * For now, it persists across requests in the Node.js process.
 */
const statusStore = new Map<string, MuseumGalleryStatusMap>();

const SOURCE_CONFIDENCE: Record<GalleryStatusUpdate["source"], number> = {
  partner_api: 1.0,
  scraper: 0.85,
  staff_report: 0.9,
  visitor_report: 0.6,
};

/** Status expiry: how long a status update is considered fresh */
const STATUS_EXPIRY_MS: Record<RealTimeGalleryStatus, number> = {
  open: 60 * 60 * 1000,        // 1 hour
  closed: 12 * 60 * 60 * 1000, // 12 hours
  crowded: 30 * 60 * 1000,     // 30 minutes (crowds shift)
  renovation: 7 * 24 * 60 * 60 * 1000, // 7 days
  event: 8 * 60 * 60 * 1000,   // 8 hours
  emergency: 2 * 60 * 60 * 1000, // 2 hours
};

/**
 * Update the status of a gallery. Newer, higher-confidence sources win.
 */
export function updateGalleryStatus(update: GalleryStatusUpdate): void {
  const key = update.museumId;
  let museumMap = statusStore.get(key);
  if (!museumMap) {
    museumMap = { museumId: key, galleries: {}, lastRefreshedAt: new Date().toISOString() };
    statusStore.set(key, museumMap);
  }

  const existing = museumMap.galleries[update.galleryId];
  // Accept update if: no existing, or newer, or higher confidence
  if (!existing ||
      new Date(update.updatedAt) >= new Date(existing.updatedAt) ||
      update.confidence > existing.confidence) {
    museumMap.galleries[update.galleryId] = {
      ...update,
      confidence: update.confidence || SOURCE_CONFIDENCE[update.source] || 0.5,
    };
    museumMap.lastRefreshedAt = new Date().toISOString();
  }
}

/**
 * Get current gallery status for a museum. Filters out expired entries.
 */
export function getMuseumGalleryStatus(museumId: string): MuseumGalleryStatusMap {
  const museumMap = statusStore.get(museumId);
  if (!museumMap) {
    return { museumId, galleries: {}, lastRefreshedAt: new Date().toISOString() };
  }

  const now = Date.now();
  const freshGalleries: Record<string, GalleryStatusUpdate> = {};

  for (const [id, update] of Object.entries(museumMap.galleries)) {
    const expiryMs = STATUS_EXPIRY_MS[update.status] || 60 * 60 * 1000;
    const age = now - new Date(update.updatedAt).getTime();
    if (age < expiryMs) {
      freshGalleries[id] = update;
    }
  }

  return { museumId, galleries: freshGalleries, lastRefreshedAt: museumMap.lastRefreshedAt };
}

/**
 * Batch-update gallery statuses (e.g., from a scraper run).
 */
export function batchUpdateGalleryStatus(updates: GalleryStatusUpdate[]): number {
  let count = 0;
  for (const u of updates) {
    updateGalleryStatus(u);
    count++;
  }
  return count;
}

// =============================================================================
// 3. TOUR STATUS CHECK — Which stops are affected?
// =============================================================================

/**
 * Check a visit plan against current gallery status.
 * Maps each stop's sectionHint to a gallery ID and checks status.
 */
export function checkTourStatus(
  plan: VisitPlan,
  currentStopIndex: number,
): TourStatusCheck {
  const statusMap = getMuseumGalleryStatus(plan.museumId);
  const blocked: AffectedStop[] = [];
  const crowded: AffectedStop[] = [];
  let clearCount = 0;

  // Only check FUTURE stops (not past ones, not current)
  for (let i = currentStopIndex; i < plan.stops.length; i++) {
    const stop = plan.stops[i];
    const galleryId = resolveGalleryId(stop, plan.museumId);
    if (!galleryId) { clearCount++; continue; }

    const galStatus = statusMap.galleries[galleryId];
    if (!galStatus) { clearCount++; continue; }

    const affected: AffectedStop = { stopIndex: i, stop, galleryStatus: galStatus, galleryId };

    switch (galStatus.status) {
      case "closed":
      case "renovation":
      case "emergency":
      case "event":
        blocked.push(affected);
        break;
      case "crowded":
        crowded.push(affected);
        break;
      default:
        clearCount++;
    }
  }

  return {
    hasIssues: blocked.length > 0 || crowded.length > 0,
    blockedStops: blocked,
    crowdedStops: crowded,
    clearStopCount: clearCount,
  };
}

/**
 * Resolve a stop's gallery/section ID from its sectionHint.
 * Tries exact match, then fuzzy match against museum sections.
 */
function resolveGalleryId(stop: VisitPlanStop, museumId: string): string | null {
  const museum = getMuseum(museumId);
  if (!museum) return null;

  // Try to match sectionHint to a section ID
  const hint = stop.sectionHint.toLowerCase();
  for (const section of museum.sections) {
    if (section.id.toLowerCase() === hint) return section.id;
    if (hint.includes(section.name.toLowerCase())) return section.id;
    if (section.name.toLowerCase().includes(hint.split("•")[0].trim().toLowerCase())) return section.id;
  }

  // Try finding by stop title
  const found = findSectionForHighlight(museumId, stop.title);
  return found?.id || null;
}

// =============================================================================
// 4. MID-TOUR REROUTE ENGINE
// =============================================================================

/**
 * Generate a reroute plan for a tour with affected stops.
 */
export function generateReroutePlan(
  plan: VisitPlan,
  currentStopIndex: number,
  language: Language = "en",
): ReroutePlan {
  const check = checkTourStatus(plan, currentStopIndex);

  if (!check.hasIssues) {
    return { needsReroute: false, actions: [], updatedPlan: null, summary: "All galleries accessible." };
  }

  const actions: RerouteAction[] = [];
  const museum = getMuseum(plan.museumId);
  // Build a working copy of the stops
  let workingStops = [...plan.stops];

  // ── Handle BLOCKED stops (closed/renovation/emergency) ──
  for (const affected of check.blockedStops) {
    const replacement = findAlternativeStop(
      affected.stop,
      affected.galleryId,
      workingStops,
      museum,
      plan.museumId,
    );

    if (replacement) {
      const notification = buildSwapNotification(
        affected.stop,
        replacement,
        affected.galleryStatus,
        language,
      );
      actions.push({
        type: "swap",
        originalStop: affected.stop,
        originalIndex: affected.stopIndex,
        reason: affected.galleryStatus.reason || `Gallery ${affected.galleryStatus.status}`,
        replacementStop: replacement,
        voiceNotification: notification,
      });
      // Apply swap in working copy
      workingStops[affected.stopIndex] = {
        ...replacement,
        order: affected.stop.order,
      };
    } else {
      // No alternative — skip
      const notification = buildSkipNotification(
        affected.stop,
        affected.galleryStatus,
        language,
      );
      actions.push({
        type: "skip",
        originalStop: affected.stop,
        originalIndex: affected.stopIndex,
        reason: affected.galleryStatus.reason || `Gallery ${affected.galleryStatus.status}`,
        voiceNotification: notification,
      });
      workingStops = workingStops.filter((_, idx) => idx !== affected.stopIndex);
    }
  }

  // ── Handle CROWDED stops (defer to later) ──
  for (const affected of check.crowdedStops) {
    const estimatedWait = affected.galleryStatus.estimatedReopenAt
      ? Math.max(0, Math.round(
          (new Date(affected.galleryStatus.estimatedReopenAt).getTime() - Date.now()) / 60000,
        ))
      : 20; // Default 20 min deferral

    // Find a later position to defer to (after at least 2 more stops)
    const deferTo = Math.min(affected.stopIndex + 3, workingStops.length - 1);

    const notification = buildDeferNotification(
      affected.stop,
      affected.galleryStatus,
      estimatedWait,
      language,
    );

    actions.push({
      type: "defer",
      originalStop: affected.stop,
      originalIndex: affected.stopIndex,
      reason: affected.galleryStatus.reason || "Gallery is crowded",
      deferToIndex: deferTo,
      estimatedWaitMinutes: estimatedWait,
      voiceNotification: notification,
    });

    // Apply deferral: remove from current position, insert at deferred position
    if (deferTo > affected.stopIndex && deferTo < workingStops.length) {
      const [deferred] = workingStops.splice(affected.stopIndex, 1);
      workingStops.splice(deferTo, 0, deferred);
    }
  }

  // Re-number stops
  workingStops = workingStops.map((s, i) => ({ ...s, order: i + 1 }));

  const updatedPlan: VisitPlan = {
    ...plan,
    stops: workingStops,
  };

  const summary = [
    `Reroute: ${actions.filter(a => a.type === "swap").length} swapped,`,
    `${actions.filter(a => a.type === "defer").length} deferred,`,
    `${actions.filter(a => a.type === "skip").length} skipped.`,
  ].join(" ");

  return { needsReroute: true, actions, updatedPlan, summary };
}

// =============================================================================
// 5. ALTERNATIVE STOP FINDER
// =============================================================================

/**
 * Find an alternative stop in an adjacent gallery that isn't already in the tour.
 * Prefers stops from the same floor, then adjacent sections, then any open section.
 */
function findAlternativeStop(
  blockedStop: VisitPlanStop,
  blockedGalleryId: string,
  currentStops: VisitPlanStop[],
  museum: MuseumInfo | undefined,
  museumId: string,
): VisitPlanStop | null {
  if (!museum) return null;

  const statusMap = getMuseumGalleryStatus(museumId);
  const existingTitles = new Set(currentStops.map(s => s.title.toLowerCase()));

  // Find the blocked section
  const blockedSection = museum.sections.find(s => s.id === blockedGalleryId);
  if (!blockedSection) return null;

  // Build candidate sections: adjacent first, then same floor, then any open
  const candidateSections: MuseumSection[] = [];

  // Adjacent sections
  for (const adjId of blockedSection.adjacentTo) {
    const adj = museum.sections.find(s => s.id === adjId);
    if (adj) {
      const galStatus = statusMap.galleries[adj.id];
      if (!galStatus || galStatus.status === "open") {
        candidateSections.push(adj);
      }
    }
  }

  // Same floor (not already in candidates)
  const addedIds = new Set(candidateSections.map(s => s.id));
  for (const section of museum.sections) {
    if (addedIds.has(section.id) || section.id === blockedGalleryId) continue;
    if (section.floor === blockedSection.floor) {
      const galStatus = statusMap.galleries[section.id];
      if (!galStatus || galStatus.status === "open") {
        candidateSections.push(section);
        addedIds.add(section.id);
      }
    }
  }

  // Any open section
  for (const section of museum.sections) {
    if (addedIds.has(section.id) || section.id === blockedGalleryId) continue;
    const galStatus = statusMap.galleries[section.id];
    if (!galStatus || galStatus.status === "open") {
      candidateSections.push(section);
      addedIds.add(section.id);
    }
  }

  // Find a highlight from candidate sections that isn't in the tour
  for (const section of candidateSections) {
    for (const highlight of section.highlights) {
      if (existingTitles.has(highlight.title.toLowerCase())) continue;

      // Build a replacement VisitPlanStop from the highlight
      return buildReplacementStop(highlight, section, blockedStop);
    }
  }

  return null;
}

/**
 * Build a VisitPlanStop from a section highlight, inheriting structure from the blocked stop.
 */
function buildReplacementStop(
  highlight: { title: string; description: string; isFamous?: boolean },
  section: MuseumSection,
  blockedStop: VisitPlanStop,
): VisitPlanStop {
  return {
    ...blockedStop, // Inherit narrative structure, duration, etc.
    id: `reroute-${section.id}-${Date.now()}`,
    title: highlight.title,
    sectionHint: `${section.name} • ${section.floor}`,
    shortSpokenText: highlight.description,
    // Preserve the narrative role but update the explanation
    narrativeRoleExplanation: `Rerouted from "${blockedStop.title}" (gallery unavailable). ${highlight.description}`,
    // Mark as a rerouted stop for UI
    walkingInstruction: `Head to the ${section.name} instead.`,
  };
}

// =============================================================================
// 6. VOICE NOTIFICATION BUILDER — Guide-voiced, not robotic
// =============================================================================

/**
 * Notification templates by language. Written in first-person guide voice.
 * REQUIRED TONE: warm, conversational, not alarming.
 * The guide adapts — it's not a system error, it's a human redirecting.
 */

interface NotificationTemplates {
  swap_closed: (original: string, replacement: string, reason?: string) => string;
  swap_crowded: (original: string, replacement: string, waitMin: number) => string;
  defer_crowded: (original: string, waitMin: number) => string;
  skip: (original: string, reason?: string) => string;
  circleBack: (original: string, waitMin: number) => string;
}

const NOTIFICATIONS: Record<string, NotificationTemplates> = {
  en: {
    swap_closed: (orig, repl, reason) =>
      reason
        ? `Change of plans — ${reason.toLowerCase().includes("renovation") ? "the gallery with" : "the room with"} ${orig} ${reason.toLowerCase().includes("renovation") ? "is being renovated" : "is closed right now"}. But I've got something wonderful nearby — let's visit ${repl} instead. You'll love this.`
        : `Small detour — the gallery with ${orig} is closed right now. No worries, I know just where to take you instead. Let's go see ${repl}.`,
    swap_crowded: (orig, repl, waitMin) =>
      `The ${orig} room is packed right now — let's visit ${repl} first and circle back in about ${waitMin} minutes when it quiets down. Trust me, this one's worth your time too.`,
    defer_crowded: (orig, waitMin) =>
      `It's a bit crowded where ${orig} is right now. Let's skip ahead and come back to it in about ${waitMin} minutes — it'll be a much better experience when there's room to breathe.`,
    skip: (orig, reason) =>
      reason
        ? `Unfortunately, we'll need to skip ${orig} today — ${reason.toLowerCase()}. I know that's disappointing, but I've made sure the rest of the tour more than makes up for it.`
        : `We'll need to skip ${orig} today — the gallery isn't accessible right now. But the pieces ahead are going to be incredible.`,
    circleBack: (orig, waitMin) =>
      `Good news — the ${orig} gallery should be clear now. Let's circle back as promised.`,
  },
  es: {
    swap_closed: (orig, repl, reason) =>
      reason
        ? `Cambio de planes — la sala con ${orig} ${reason.toLowerCase().includes("renovación") ? "está en renovación" : "está cerrada ahora"}. Pero tengo algo maravilloso cerca — vamos a ver ${repl}. Te va a encantar.`
        : `Pequeño desvío — la galería con ${orig} está cerrada ahora. No te preocupes, sé exactamente adónde llevarte. Vamos a ver ${repl}.`,
    swap_crowded: (orig, repl, waitMin) =>
      `La sala de ${orig} está llena ahora — visitemos ${repl} primero y volvemos en unos ${waitMin} minutos cuando se calme. Confía en mí, esta también vale la pena.`,
    defer_crowded: (orig, waitMin) =>
      `Hay mucha gente donde está ${orig} ahora. Saltemos adelante y volvamos en unos ${waitMin} minutos — será una experiencia mucho mejor cuando haya espacio.`,
    skip: (orig, reason) =>
      reason
        ? `Lamentablemente, hoy tendremos que saltarnos ${orig} — ${reason.toLowerCase()}. Sé que es decepcionante, pero el resto del tour lo compensa con creces.`
        : `Hoy tendremos que saltarnos ${orig} — la galería no está accesible. Pero las piezas que vienen van a ser increíbles.`,
    circleBack: (orig, waitMin) =>
      `Buenas noticias — la sala de ${orig} debería estar despejada ya. Volvamos como prometí.`,
  },
  he: {
    swap_closed: (orig, repl, reason) =>
      reason
        ? `שינוי תוכניות — האולם עם ${orig} ${reason.includes("שיפוץ") ? "בשיפוצים" : "סגור כרגע"}. אבל יש לי משהו נפלא בסמוך — בוא נבקר ב${repl} במקום. תאהב את זה.`
        : `סטייה קטנה — הגלריה עם ${orig} סגורה כרגע. אל דאגה, אני יודע בדיוק לאן לקחת אותך. בוא נראה את ${repl}.`,
    swap_crowded: (orig, repl, waitMin) =>
      `החדר של ${orig} עמוס כרגע — בוא נבקר ב${repl} קודם ונחזור בעוד כ-${waitMin} דקות כשזה ירגע. סמוך עליי, גם זה שווה את הזמן.`,
    defer_crowded: (orig, waitMin) =>
      `יש קצת עומס איפה ש${orig} נמצא כרגע. בוא נדלג קדימה ונחזור בעוד כ-${waitMin} דקות — זו תהיה חוויה הרבה יותר טובה כשיש מקום לנשום.`,
    skip: (orig, reason) =>
      reason
        ? `לצערי, נצטרך לדלג על ${orig} היום — ${reason}. אני יודע שזה מאכזב, אבל דאגתי שהמשך הסיור יפצה על זה.`
        : `נצטרך לדלג על ${orig} היום — הגלריה לא נגישה כרגע. אבל היצירות שלפנינו הולכות להיות מדהימות.`,
    circleBack: (orig, waitMin) =>
      `חדשות טובות — אולם ${orig} צריך להיות פנוי עכשיו. בוא נחזור כמו שהבטחתי.`,
  },
};

function buildSwapNotification(
  original: VisitPlanStop,
  replacement: VisitPlanStop,
  status: GalleryStatusUpdate,
  language: string,
): string {
  const tmpl = NOTIFICATIONS[language] || NOTIFICATIONS.en;
  if (status.status === "crowded") {
    return tmpl.swap_crowded(original.title, replacement.title, 20);
  }
  return tmpl.swap_closed(original.title, replacement.title, status.reason);
}

function buildDeferNotification(
  original: VisitPlanStop,
  status: GalleryStatusUpdate,
  waitMinutes: number,
  language: string,
): string {
  const tmpl = NOTIFICATIONS[language] || NOTIFICATIONS.en;
  return tmpl.defer_crowded(original.title, waitMinutes);
}

function buildSkipNotification(
  original: VisitPlanStop,
  status: GalleryStatusUpdate,
  language: string,
): string {
  const tmpl = NOTIFICATIONS[language] || NOTIFICATIONS.en;
  return tmpl.skip(original.title, status.reason);
}

/**
 * Build a "circle back" notification for deferred stops.
 */
export function buildCircleBackNotification(
  stopTitle: string,
  language: string = "en",
): string {
  const tmpl = NOTIFICATIONS[language] || NOTIFICATIONS.en;
  return tmpl.circleBack(stopTitle, 0);
}

// =============================================================================
// 7. EXPORTED UTILITIES
// =============================================================================

/** Validate a status value */
export function isValidGalleryStatus(status: string): status is RealTimeGalleryStatus {
  return ["open", "closed", "crowded", "renovation", "event", "emergency"].includes(status);
}

/** Validate a source value */
export function isValidSource(source: string): source is GalleryStatusUpdate["source"] {
  return ["partner_api", "scraper", "staff_report", "visitor_report"].includes(source);
}
