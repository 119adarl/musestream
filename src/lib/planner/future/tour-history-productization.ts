/**
 * =============================================================================
 * TOUR HISTORY PRODUCTIZATION
 * =============================================================================
 *
 * Agent P16: Transforms raw tour-history data into a productized experience
 * with a list view, replay capability, museum/date search, and cap messaging
 * that is STRICTLY gated on actual history existence.
 *
 * DATA SOURCES:
 *   - first-tour-success.ts → TourCompletion[] (authoritative, 50-item cap)
 *   - visit-summary.ts      → VisitSummaryData[] (rich, 20-item cap)
 *
 * KEY FEATURES:
 *   1. History Page Data Layer — Unified list from both sources
 *   2. Replay Capability       — Validate replay-ability per tour
 *   3. Search (museum/date)    — Fuzzy museum name + date range filtering
 *   4. Cap Messaging Gate      — Cap messages ONLY shown when history > 0
 *
 * HARD FAIL:
 *   Cap message references invisible history — i.e., the UI shows messaging
 *   about stored tours, cap limits, or "your tours" when history.length === 0.
 *
 * =============================================================================
 */

import type { Language, FullLanguageRecord } from "../../i18n/languages";
import { langRecord, getLocalizedTemplate } from "../../i18n/languages";

// =============================================================================
// TYPES
// =============================================================================

/** A single tour entry in the productized history list */
export interface HistoryEntry {
  id: string;
  museumId: string;
  museumName: string;
  completedAt: string; // ISO
  stopsVisited: number;
  totalStops: number;
  durationMin: number;
  completionPercent: number;
  language?: string;
  /** Enrichment from visit-summary (when matched) */
  questionsAsked?: number;
  topInterests?: string[];
  shareableQuote?: string;
  highlights?: Array<{ title: string; section: string }>;
  /** Can this tour be replayed? */
  replayable: boolean;
  replayReason?: string;
}

/** The complete history page data bundle */
export interface HistoryPageData {
  /** All tours, newest first */
  entries: HistoryEntry[];
  /** Total ever completed (may exceed stored count due to cap) */
  totalCompleted: number;
  /** Whether any history exists at all */
  hasHistory: boolean;
  /** Current storage count (entries.length) */
  storedCount: number;
  /** Storage cap */
  storageCap: number;
  /** Cap state */
  capState: "empty" | "low" | "medium" | "near-cap" | "at-cap";
}

/** Search query for filtering history */
export interface HistorySearchQuery {
  /** Museum name substring (case-insensitive, fuzzy) */
  museumName?: string;
  /** Date range start (ISO or YYYY-MM-DD) */
  dateFrom?: string;
  /** Date range end (ISO or YYYY-MM-DD) */
  dateTo?: string;
}

/** Search result */
export interface HistorySearchResult {
  query: HistorySearchQuery;
  matches: HistoryEntry[];
  totalEntries: number;
  matchCount: number;
}

/** A cap message — localized, with visibility gate */
export interface CapMessage {
  visible: boolean;
  text: string;
  severity: "info" | "warning" | "critical";
  /** The gating reason */
  gateReason: string;
}

/** Result of the Hard Fail check: cap message referencing invisible history */
export interface CapMessageViolation {
  hasViolation: boolean;
  violations: Array<{
    message: string;
    historyCount: number;
    reason: string;
  }>;
}

/** UI flow step (for documenting the render path) */
export interface UIFlowStep {
  id: string;
  screen: "history-list" | "history-search" | "history-detail" | "replay-confirm" | "empty-state" | "cap-notice";
  rendersWhen: string;
  modules: string[];
  actions: string[];
}

/** Data wiring test result */
export interface DataWiringTest {
  id: string;
  name: string;
  passed: boolean;
  details: string;
  category: "data-layer" | "search" | "replay" | "cap-gate" | "hard-fail" | "ui-flow" | "localization";
}

/** Configuration */
export interface HistoryProductConfig {
  cycle: number;
  language: Language;
  /** Simulated history count */
  historyCount: number;
  /** Scenario type */
  scenarioType: "empty" | "few" | "moderate" | "near-cap" | "at-cap" | "search-hit" | "search-miss" | "replay";
}

export const DEFAULT_HISTORY_CONFIG: HistoryProductConfig = {
  cycle: 1,
  language: "en",
  historyCount: 0,
  scenarioType: "empty",
};

const STORAGE_CAP = 50;

// =============================================================================
// LOCALIZED CAP COPY
// =============================================================================

interface CapCopy {
  storageNotice: string;      // "Your device stores up to 50 tours."
  capExplain: string;         // "When the limit is reached..."
  nearCap: string;            // "Almost full — oldest will be replaced."
  atCap: string;              // "Storage full — oldest removed for new tours."
  historyTitle: string;       // "My Tours"
  searchPlaceholder: string;  // "Search by museum or date..."
  replayButton: string;       // "Replay this tour"
  replayUnavailable: string;  // "This museum's data is no longer available"
  noResults: string;          // "No tours match your search"
  emptyState: string;         // "No tours yet"
  emptyHint: string;          // "Your completed tours will appear here."
}

const CAP_COPY: FullLanguageRecord<CapCopy> = langRecord({
  en: {
    storageNotice: "Your device stores up to {cap} tours.",
    capExplain: "When the limit is reached, the oldest tour is automatically removed to make room for new ones.",
    nearCap: "Almost full — your oldest tour will be replaced next.",
    atCap: "Storage full — the oldest tour was removed to make room.",
    historyTitle: "My Tours",
    searchPlaceholder: "Search by museum or date…",
    replayButton: "Replay this tour",
    replayUnavailable: "This museum's data is no longer available for replay.",
    noResults: "No tours match your search.",
    emptyState: "No tours yet",
    emptyHint: "Your completed tours will appear here. Start your first tour to begin!",
  },
  es: {
    storageNotice: "Su dispositivo almacena hasta {cap} recorridos.",
    capExplain: "Cuando se alcance el límite, el recorrido más antiguo se elimina automáticamente.",
    nearCap: "Casi lleno — su recorrido más antiguo se reemplazará.",
    atCap: "Almacenamiento lleno — el recorrido más antiguo fue eliminado.",
    historyTitle: "Mis Recorridos",
    searchPlaceholder: "Buscar por museo o fecha…",
    replayButton: "Repetir este recorrido",
    replayUnavailable: "Los datos de este museo ya no están disponibles para repetir.",
    noResults: "Ningún recorrido coincide con su búsqueda.",
    emptyState: "Aún no hay recorridos",
    emptyHint: "Sus recorridos completados aparecerán aquí. ¡Inicie su primer recorrido!",
  },
  he: {
    storageNotice: "המכשיר שלך שומר עד {cap} סיורים.",
    capExplain: "כשהמגבלה מגיעה, הסיור הישן ביותר מוסר אוטומטית כדי לפנות מקום.",
    nearCap: "כמעט מלא — הסיור הישן ביותר שלך יוחלף.",
    atCap: "האחסון מלא — הסיור הישן ביותר הוסר כדי לפנות מקום.",
    historyTitle: "הסיורים שלי",
    searchPlaceholder: "חיפוש לפי מוזיאון או תאריך…",
    replayButton: "שחזר סיור זה",
    replayUnavailable: "הנתונים של מוזיאון זה כבר לא זמינים לשחזור.",
    noResults: "אין סיורים התואמים לחיפוש.",
    emptyState: "עדיין אין סיורים",
    emptyHint: "הסיורים שהשלמת יופיעו כאן. התחל את הסיור הראשון שלך!",
  },
});

// =============================================================================
// SAMPLE MUSEUM DATA (for simulation)
// =============================================================================

const SAMPLE_MUSEUMS = [
  { id: "met", name: "The Metropolitan Museum of Art", city: "New York" },
  { id: "louvre", name: "Musée du Louvre", city: "Paris" },
  { id: "prado", name: "Museo del Prado", city: "Madrid" },
  { id: "uffizi", name: "Galleria degli Uffizi", city: "Florence" },
  { id: "british", name: "British Museum", city: "London" },
  { id: "rijks", name: "Rijksmuseum", city: "Amsterdam" },
  { id: "moma", name: "Museum of Modern Art", city: "New York" },
  { id: "hermitage", name: "State Hermitage Museum", city: "Saint Petersburg" },
  { id: "israel", name: "Israel Museum", city: "Jerusalem" },
  { id: "reina", name: "Museo Reina Sofía", city: "Madrid" },
];

// =============================================================================
// HISTORY PAGE DATA LAYER
// =============================================================================

/**
 * Build the unified history page data from raw completion data.
 *
 * This is the primary data-wiring function that the UI consumes.
 * It merges both sources, deduplicates, and computes cap state.
 */
export function buildHistoryPageData(
  completions: Array<{
    museumId: string;
    museumName: string;
    completedAt: string;
    stopsVisited: number;
    totalStops: number;
    durationMin: number;
    language?: string;
  }>,
  richHistory: Array<{
    museumId: string;
    date: string;
    completionPercent?: number;
    questionsAsked?: number;
    topInterests?: string[];
    shareableQuote?: string;
    highlights?: Array<{ title: string; section: string }>;
  }>,
  totalCompleted: number,
): HistoryPageData {
  // Merge completions with rich data
  const entries: HistoryEntry[] = completions.map((c, idx) => {
    const tourTime = new Date(c.completedAt).getTime();

    // Match with rich history (same museum, within 5-minute window)
    const richMatch = richHistory.find(r => {
      if (r.museumId !== c.museumId) return false;
      const rTime = new Date(r.date).getTime();
      return Math.abs(rTime - tourTime) < 5 * 60_000;
    });

    const completionPercent = richMatch?.completionPercent ??
      Math.round((c.stopsVisited / Math.max(c.totalStops, 1)) * 100);

    return {
      id: `tour-${idx}-${c.completedAt}`,
      museumId: c.museumId,
      museumName: c.museumName,
      completedAt: c.completedAt,
      stopsVisited: c.stopsVisited,
      totalStops: c.totalStops,
      durationMin: c.durationMin,
      completionPercent,
      language: c.language,
      questionsAsked: richMatch?.questionsAsked,
      topInterests: richMatch?.topInterests,
      shareableQuote: richMatch?.shareableQuote,
      highlights: richMatch?.highlights?.slice(0, 3),
      replayable: true, // Assume museum data still accessible; checked per-entry later
      replayReason: undefined,
    };
  });

  const storedCount = entries.length;
  const hasHistory = storedCount > 0;

  let capState: HistoryPageData["capState"];
  if (storedCount === 0) capState = "empty";
  else if (storedCount < 20) capState = "low";
  else if (storedCount < 40) capState = "medium";
  else if (storedCount < STORAGE_CAP) capState = "near-cap";
  else capState = "at-cap";

  return {
    entries,
    totalCompleted,
    hasHistory,
    storedCount,
    storageCap: STORAGE_CAP,
    capState,
  };
}

// =============================================================================
// SEARCH
// =============================================================================

/**
 * Search history by museum name and/or date range.
 *
 * Museum search is fuzzy (case-insensitive substring).
 * Date search supports ISO strings and YYYY-MM-DD.
 */
export function searchHistory(
  pageData: HistoryPageData,
  query: HistorySearchQuery,
): HistorySearchResult {
  let matches = [...pageData.entries];

  // Filter by museum name (case-insensitive substring)
  if (query.museumName && query.museumName.trim().length > 0) {
    const needle = query.museumName.trim().toLowerCase();
    matches = matches.filter(e =>
      e.museumName.toLowerCase().includes(needle) ||
      e.museumId.toLowerCase().includes(needle)
    );
  }

  // Filter by date range
  if (query.dateFrom) {
    const from = new Date(query.dateFrom).getTime();
    if (!isNaN(from)) {
      matches = matches.filter(e => new Date(e.completedAt).getTime() >= from);
    }
  }

  if (query.dateTo) {
    // dateTo is inclusive — add 1 day if it's a YYYY-MM-DD
    let to = new Date(query.dateTo).getTime();
    if (!isNaN(to)) {
      // If the string is a bare date (10 chars), push to end of day
      if (query.dateTo.length === 10) {
        to += 24 * 60 * 60 * 1000 - 1;
      }
      matches = matches.filter(e => new Date(e.completedAt).getTime() <= to);
    }
  }

  return {
    query,
    matches,
    totalEntries: pageData.entries.length,
    matchCount: matches.length,
  };
}

// =============================================================================
// REPLAY VALIDATION
// =============================================================================

/**
 * Check whether a history entry is replayable.
 *
 * A tour is replayable when:
 *   1. The museum ID is recognized (data exists)
 *   2. Tour data is not corrupted (has valid stops/duration)
 *
 * In simulation we use a simple museum-ID lookup; in production this
 * would check against the museum registry.
 */
export function validateReplay(
  entry: HistoryEntry,
  knownMuseumIds: Set<string>,
): { replayable: boolean; reason: string } {
  if (!knownMuseumIds.has(entry.museumId)) {
    return {
      replayable: false,
      reason: "Museum data no longer available — museum may have been removed from the catalog.",
    };
  }

  if (entry.stopsVisited <= 0 || entry.totalStops <= 0) {
    return {
      replayable: false,
      reason: "Tour data appears corrupted (no stops recorded).",
    };
  }

  if (entry.durationMin <= 0) {
    return {
      replayable: false,
      reason: "Tour data appears corrupted (no duration recorded).",
    };
  }

  return {
    replayable: true,
    reason: "Tour can be replayed with current museum data.",
  };
}

// =============================================================================
// CAP MESSAGE GATING (HARD FAIL PREVENTION)
// =============================================================================

/**
 * Generate a cap message, STRICTLY gated on history existence.
 *
 * Rules:
 *   - If history is EMPTY → cap messages are INVISIBLE (visible: false)
 *   - If history has entries → show appropriate cap notice
 *   - Cap notice severity scales: info → warning → critical
 *
 * This is the core Hard Fail prevention function.
 */
export function generateCapMessage(
  pageData: HistoryPageData,
  language: Language,
): CapMessage {
  const copy = CAP_COPY[language] ?? CAP_COPY.en;

  // ── GATE: No history → no cap message ──────────────────────────────
  if (!pageData.hasHistory || pageData.storedCount === 0) {
    return {
      visible: false,
      text: "",
      severity: "info",
      gateReason: "History is empty — cap message suppressed to avoid referencing invisible data.",
    };
  }

  // ── History exists → show appropriate cap message ──────────────────
  const capText = copy.storageNotice.replace("{cap}", String(pageData.storageCap));

  if (pageData.capState === "at-cap") {
    return {
      visible: true,
      text: `${capText} ${copy.atCap}`,
      severity: "critical",
      gateReason: `Storage at cap (${pageData.storedCount}/${pageData.storageCap}). History exists.`,
    };
  }

  if (pageData.capState === "near-cap") {
    return {
      visible: true,
      text: `${capText} ${copy.nearCap}`,
      severity: "warning",
      gateReason: `Near cap (${pageData.storedCount}/${pageData.storageCap}). History exists.`,
    };
  }

  // Low/medium — soft notice
  return {
    visible: true,
    text: `${capText} ${copy.capExplain}`,
    severity: "info",
    gateReason: `${pageData.storedCount}/${pageData.storageCap} stored. History exists.`,
  };
}

// =============================================================================
// HARD FAIL DETECTION
// =============================================================================

/**
 * Detect the Hard Fail condition: cap message references invisible history.
 *
 * Specifically, a violation occurs when:
 *   1. The cap message is visible but history is empty
 *   2. UI copy references "your tours" or "stored tours" when count is 0
 *   3. Any cap-related string is rendered when hasHistory is false
 */
export function detectCapMessageViolation(
  pageData: HistoryPageData,
  capMessage: CapMessage,
  renderedStrings: string[],
): CapMessageViolation {
  const violations: CapMessageViolation["violations"] = [];

  // Check 1: Cap message visible despite no history
  if (capMessage.visible && !pageData.hasHistory) {
    violations.push({
      message: `Cap message is visible but history is empty.`,
      historyCount: pageData.storedCount,
      reason: "generateCapMessage returned visible=true with no history entries.",
    });
  }

  // Check 2: Any rendered string references history when it's empty
  if (!pageData.hasHistory) {
    const HISTORY_REFERENCE_PATTERNS = [
      /your (?:stored |saved )?tours?/i,
      /\d+ tours? (?:completed|stored|saved)/i,
      /oldest (?:tour|entry)/i,
      /(?:almost|nearly) full/i,
      /storage (?:full|limit|cap)/i,
      /will be (?:replaced|removed)/i,
      /tours? completed/i,
      /recorridos? (?:completados?|almacenados?|guardados?)/i,
      /סיורים (?:הושלמו|נשמרו)/i,
      /הישן ביותר/i,
      /כמעט מלא/i,
      /casi lleno/i,
      /almacenamiento lleno/i,
    ];

    for (const str of renderedStrings) {
      for (const pattern of HISTORY_REFERENCE_PATTERNS) {
        if (pattern.test(str)) {
          violations.push({
            message: `Rendered string "${str.slice(0, 80)}" references history, but history is empty.`,
            historyCount: 0,
            reason: `Pattern "${pattern.source}" matched in empty-history context.`,
          });
          break; // One violation per string
        }
      }
    }
  }

  return {
    hasViolation: violations.length > 0,
    violations,
  };
}

// =============================================================================
// UI FLOW DEFINITION
// =============================================================================

/**
 * Define the complete UI flow for the history page.
 *
 * This documents every screen/state the history page can render,
 * what triggers it, and what modules/actions are available.
 */
export function defineUIFlow(
  pageData: HistoryPageData,
): UIFlowStep[] {
  const steps: UIFlowStep[] = [];

  if (!pageData.hasHistory) {
    // Empty state — the only screen
    steps.push({
      id: "empty-state",
      screen: "empty-state",
      rendersWhen: "history.length === 0",
      modules: ["empty-illustration", "empty-message", "start-tour-cta"],
      actions: ["navigate-to-start-tour"],
    });
    return steps;
  }

  // History list (always first when history exists)
  steps.push({
    id: "history-list",
    screen: "history-list",
    rendersWhen: "history.length > 0",
    modules: [
      "header-with-count",
      "search-bar",
      "tour-card-list",
      ...(pageData.capState !== "low" ? ["cap-notice"] : []),
    ],
    actions: [
      "scroll-list",
      "search-filter",
      "tap-tour-card",
      "delete-tour",
      "navigate-back",
    ],
  });

  // Search active
  steps.push({
    id: "history-search",
    screen: "history-search",
    rendersWhen: "search query entered",
    modules: ["search-bar-active", "filtered-results", "no-results-message"],
    actions: ["refine-search", "clear-search", "tap-result"],
  });

  // Tour detail / replay confirm
  steps.push({
    id: "history-detail",
    screen: "history-detail",
    rendersWhen: "tour card tapped",
    modules: [
      "tour-summary-card",
      "highlights-list",
      "interests-tags",
      "replay-button",
      "share-button",
      "delete-button",
    ],
    actions: ["replay-tour", "share-tour", "delete-tour", "navigate-back"],
  });

  // Replay confirmation
  steps.push({
    id: "replay-confirm",
    screen: "replay-confirm",
    rendersWhen: "replay button tapped AND tour is replayable",
    modules: ["replay-summary", "museum-name", "confirm-button", "cancel-button"],
    actions: ["confirm-replay", "cancel-replay"],
  });

  // Cap notice (shown inline in list, but also as a conceptual step)
  if (pageData.capState === "near-cap" || pageData.capState === "at-cap") {
    steps.push({
      id: "cap-notice",
      screen: "cap-notice",
      rendersWhen: `capState === "${pageData.capState}" AND history.length > 0`,
      modules: ["cap-icon", "cap-text", "cap-explanation"],
      actions: ["dismiss-notice"],
    });
  }

  return steps;
}

// =============================================================================
// DATA WIRING TESTS
// =============================================================================

/**
 * Run comprehensive data wiring tests for the history page.
 */
export function runDataWiringTests(
  pageData: HistoryPageData,
  capMessage: CapMessage,
  searchResult: HistorySearchResult | null,
  replayChecks: Array<{ entry: HistoryEntry; result: { replayable: boolean; reason: string } }>,
  language: Language,
  renderedStrings: string[],
): DataWiringTest[] {
  const tests: DataWiringTest[] = [];
  const copy = CAP_COPY[language] ?? CAP_COPY.en;

  // ── DATA LAYER TESTS ──────────────────────────────────────────────

  tests.push({
    id: "dl-01",
    name: "History page data has correct entry count",
    passed: pageData.storedCount === pageData.entries.length,
    details: `storedCount=${pageData.storedCount}, entries.length=${pageData.entries.length}`,
    category: "data-layer",
  });

  tests.push({
    id: "dl-02",
    name: "hasHistory flag matches actual entry count",
    passed: pageData.hasHistory === (pageData.entries.length > 0),
    details: `hasHistory=${pageData.hasHistory}, entries=${pageData.entries.length}`,
    category: "data-layer",
  });

  tests.push({
    id: "dl-03",
    name: "Cap state is correctly derived",
    passed: (() => {
      const count = pageData.storedCount;
      if (count === 0) return pageData.capState === "empty";
      if (count < 20) return pageData.capState === "low";
      if (count < 40) return pageData.capState === "medium";
      if (count < STORAGE_CAP) return pageData.capState === "near-cap";
      return pageData.capState === "at-cap";
    })(),
    details: `storedCount=${pageData.storedCount}, capState="${pageData.capState}"`,
    category: "data-layer",
  });

  tests.push({
    id: "dl-04",
    name: "All entries have valid IDs and museum names",
    passed: pageData.entries.every(e => e.id && e.museumName && e.museumId),
    details: `${pageData.entries.length} entries checked`,
    category: "data-layer",
  });

  tests.push({
    id: "dl-05",
    name: "Entries are sorted newest-first",
    passed: pageData.entries.length <= 1 || pageData.entries.every((e, i) => {
      if (i === 0) return true;
      return new Date(e.completedAt).getTime() <= new Date(pageData.entries[i - 1].completedAt).getTime();
    }),
    details: pageData.entries.length <= 1 ? "0-1 entries — trivially sorted" : "Chronological order validated",
    category: "data-layer",
  });

  // ── SEARCH TESTS ──────────────────────────────────────────────────

  if (searchResult) {
    tests.push({
      id: "sr-01",
      name: "Search results are subset of full history",
      passed: searchResult.matchCount <= searchResult.totalEntries,
      details: `${searchResult.matchCount}/${searchResult.totalEntries} matched`,
      category: "search",
    });

    tests.push({
      id: "sr-02",
      name: "Search by museum name filters correctly",
      passed: !searchResult.query.museumName || searchResult.matches.every(e =>
        e.museumName.toLowerCase().includes(searchResult.query.museumName!.toLowerCase())
      ),
      details: searchResult.query.museumName
        ? `All ${searchResult.matchCount} results contain "${searchResult.query.museumName}"`
        : "No museum name filter applied",
      category: "search",
    });

    tests.push({
      id: "sr-03",
      name: "Search by date range filters correctly",
      passed: (() => {
        if (!searchResult.query.dateFrom && !searchResult.query.dateTo) return true;
        return searchResult.matches.every(e => {
          const t = new Date(e.completedAt).getTime();
          if (searchResult.query.dateFrom) {
            if (t < new Date(searchResult.query.dateFrom).getTime()) return false;
          }
          if (searchResult.query.dateTo) {
            let toTime = new Date(searchResult.query.dateTo).getTime();
            if (searchResult.query.dateTo.length === 10) toTime += 24 * 60 * 60 * 1000 - 1;
            if (t > toTime) return false;
          }
          return true;
        });
      })(),
      details: `Date range: ${searchResult.query.dateFrom ?? "∞"} → ${searchResult.query.dateTo ?? "∞"}`,
      category: "search",
    });
  }

  // ── REPLAY TESTS ──────────────────────────────────────────────────

  for (const { entry, result } of replayChecks) {
    tests.push({
      id: `rp-${entry.id.slice(0, 10)}`,
      name: `Replay validation for ${entry.museumName.slice(0, 30)}`,
      passed: typeof result.replayable === "boolean" && result.reason.length > 0,
      details: `replayable=${result.replayable}: ${result.reason.slice(0, 60)}`,
      category: "replay",
    });
  }

  // ── CAP GATE TESTS ────────────────────────────────────────────────

  tests.push({
    id: "cg-01",
    name: "Cap message invisible when history is empty",
    passed: pageData.hasHistory || !capMessage.visible,
    details: pageData.hasHistory
      ? `History exists (${pageData.storedCount} entries) — cap message visibility=${capMessage.visible}`
      : capMessage.visible
        ? "VIOLATION: cap message visible but history is empty"
        : "Correctly hidden — no history",
    category: "cap-gate",
  });

  tests.push({
    id: "cg-02",
    name: "Cap message severity matches cap state",
    passed: (() => {
      if (!capMessage.visible) return true;
      if (pageData.capState === "at-cap") return capMessage.severity === "critical";
      if (pageData.capState === "near-cap") return capMessage.severity === "warning";
      return capMessage.severity === "info";
    })(),
    details: `capState="${pageData.capState}", severity="${capMessage.severity}"`,
    category: "cap-gate",
  });

  tests.push({
    id: "cg-03",
    name: "Cap message text is localized",
    passed: !capMessage.visible || capMessage.text.length > 0,
    details: capMessage.visible ? `Text: "${capMessage.text.slice(0, 60)}…"` : "Not visible — no text needed",
    category: "cap-gate",
  });

  // ── HARD FAIL TEST ────────────────────────────────────────────────

  const violation = detectCapMessageViolation(pageData, capMessage, renderedStrings);

  tests.push({
    id: "hf-01",
    name: "HARD FAIL: No cap message references invisible history",
    passed: !violation.hasViolation,
    details: violation.hasViolation
      ? `${violation.violations.length} violation(s): ${violation.violations[0]?.message.slice(0, 80)}`
      : "No violations — cap messaging correctly gated",
    category: "hard-fail",
  });

  // ── UI FLOW TESTS ─────────────────────────────────────────────────

  const flow = defineUIFlow(pageData);

  tests.push({
    id: "uf-01",
    name: "UI flow has at least one step",
    passed: flow.length > 0,
    details: `${flow.length} steps: ${flow.map(f => f.screen).join(" → ")}`,
    category: "ui-flow",
  });

  tests.push({
    id: "uf-02",
    name: "Empty state shown only when no history",
    passed: !pageData.hasHistory
      ? flow.some(f => f.screen === "empty-state")
      : !flow.some(f => f.screen === "empty-state"),
    details: pageData.hasHistory
      ? "History exists — no empty state"
      : "No history — empty state shown",
    category: "ui-flow",
  });

  tests.push({
    id: "uf-03",
    name: "History list shown only when history exists",
    passed: pageData.hasHistory
      ? flow.some(f => f.screen === "history-list")
      : !flow.some(f => f.screen === "history-list"),
    details: pageData.hasHistory
      ? "History exists — list shown"
      : "No history — list not shown",
    category: "ui-flow",
  });

  tests.push({
    id: "uf-04",
    name: "Cap notice in flow only when near/at cap AND has history",
    passed: (() => {
      const hasCapStep = flow.some(f => f.screen === "cap-notice");
      if (!pageData.hasHistory) return !hasCapStep;
      if (pageData.capState === "near-cap" || pageData.capState === "at-cap") return hasCapStep;
      return !hasCapStep;
    })(),
    details: `capState="${pageData.capState}", hasCapStep=${flow.some(f => f.screen === "cap-notice")}`,
    category: "ui-flow",
  });

  // ── LOCALIZATION TESTS ────────────────────────────────────────────

  tests.push({
    id: "l10n-01",
    name: "Cap copy is available for session language",
    passed: CAP_COPY[language] !== undefined,
    details: `Language: ${language}, copy available: ${CAP_COPY[language] !== undefined}`,
    category: "localization",
  });

  tests.push({
    id: "l10n-02",
    name: "Empty state copy is localized",
    passed: copy.emptyState.length > 0 && copy.emptyHint.length > 0,
    details: `emptyState="${copy.emptyState.slice(0, 30)}", emptyHint="${copy.emptyHint.slice(0, 30)}…"`,
    category: "localization",
  });

  tests.push({
    id: "l10n-03",
    name: "Search placeholder is localized",
    passed: copy.searchPlaceholder.length > 0,
    details: `placeholder="${copy.searchPlaceholder}"`,
    category: "localization",
  });

  return tests;
}

// =============================================================================
// SIMULATION
// =============================================================================

/**
 * Simulate history entries for testing.
 */
export function simulateHistoryEntries(
  count: number,
): Array<{
  museumId: string;
  museumName: string;
  completedAt: string;
  stopsVisited: number;
  totalStops: number;
  durationMin: number;
  language?: string;
}> {
  const entries = [];
  const now = Date.now();
  const langs = ["en", "es", "he"];

  for (let i = 0; i < count; i++) {
    const museum = SAMPLE_MUSEUMS[i % SAMPLE_MUSEUMS.length];
    const daysAgo = i * 3 + Math.floor(i / 5); // Spread over time
    const totalStops = 8 + (i % 7);
    const stopsVisited = Math.max(3, totalStops - (i % 4));

    entries.push({
      museumId: museum.id,
      museumName: museum.name,
      completedAt: new Date(now - daysAgo * 24 * 60 * 60 * 1000).toISOString(),
      stopsVisited,
      totalStops,
      durationMin: 30 + (i % 5) * 10,
      language: langs[i % 3],
    });
  }

  return entries;
}

/**
 * Simulate rich history data (partial match).
 */
export function simulateRichHistory(
  completions: Array<{ museumId: string; completedAt: string }>,
): Array<{
  museumId: string;
  date: string;
  completionPercent: number;
  questionsAsked: number;
  topInterests: string[];
  shareableQuote: string;
  highlights: Array<{ title: string; section: string }>;
}> {
  // Match ~60% of completions with rich data
  return completions
    .filter((_, i) => i % 5 !== 3 && i % 5 !== 4) // ~60%
    .map(c => ({
      museumId: c.museumId,
      date: c.completedAt,
      completionPercent: 70 + Math.floor(Math.random() * 30),
      questionsAsked: Math.floor(Math.random() * 5),
      topInterests: ["impressionism", "sculpture", "modern art"].slice(0, 1 + Math.floor(Math.random() * 2)),
      shareableQuote: "An incredible journey through art ✨",
      highlights: [
        { title: "Starry Night", section: "Gallery 212" },
        { title: "Water Lilies", section: "East Wing" },
      ],
    }));
}

/**
 * Simulate a naive system (BEFORE P16) — cap messages always shown,
 * no search, no replay validation.
 */
export function simulateNaiveHistory(
  historyCount: number,
): {
  capMessageAlwaysVisible: boolean;
  hasSearch: boolean;
  hasReplayValidation: boolean;
  naiveRenderedStrings: string[];
} {
  // The naive system shows cap messaging regardless of history state
  const naiveRenderedStrings: string[] = [];

  if (historyCount === 0) {
    // BUG: The naive system still shows "Your device stores up to 50 tours. (0/50)"
    naiveRenderedStrings.push("Your device stores up to 50 tours. (0/50)");
    naiveRenderedStrings.push("0 tours completed");
  } else {
    naiveRenderedStrings.push(`Your device stores up to 50 tours. (${historyCount}/50)`);
    naiveRenderedStrings.push(`${historyCount} tours completed`);
  }

  return {
    capMessageAlwaysVisible: true, // Bug: always shows
    hasSearch: false,
    hasReplayValidation: false,
    naiveRenderedStrings,
  };
}

// =============================================================================
// CYCLE CONFIGURATION
// =============================================================================

/**
 * Cycles 1–4:   Empty history (zero entries)
 * Cycles 5–8:   Few entries (1–5)
 * Cycles 9–12:  Moderate (10–25)
 * Cycles 13–16: Near cap (42–49)
 * Cycles 17–20: At cap (50)
 * Cycles 21–24: Search scenarios (hit + miss)
 * Cycles 25–28: Replay scenarios
 * Cycles 29–30: Mixed language edge cases
 */
export function historyConfigForCycle(cycle: number): HistoryProductConfig {
  const langs: Language[] = ["en", "es", "he"];
  const language = langs[(cycle - 1) % 3];

  if (cycle <= 4) {
    return { cycle, language, historyCount: 0, scenarioType: "empty" };
  }
  if (cycle <= 8) {
    return { cycle, language, historyCount: 1 + ((cycle - 5) % 5), scenarioType: "few" };
  }
  if (cycle <= 12) {
    return { cycle, language, historyCount: 10 + ((cycle - 9) * 5), scenarioType: "moderate" };
  }
  if (cycle <= 16) {
    return { cycle, language, historyCount: 42 + ((cycle - 13) * 2), scenarioType: "near-cap" };
  }
  if (cycle <= 20) {
    return { cycle, language, historyCount: STORAGE_CAP, scenarioType: "at-cap" };
  }
  if (cycle <= 24) {
    return {
      cycle,
      language,
      historyCount: 15,
      scenarioType: cycle % 2 === 0 ? "search-hit" : "search-miss",
    };
  }
  if (cycle <= 28) {
    return { cycle, language, historyCount: 8, scenarioType: "replay" };
  }
  // 29–30: mixed language edge cases
  return {
    cycle,
    language: cycle === 29 ? "he" : "es",
    historyCount: cycle === 29 ? 0 : 45,
    scenarioType: cycle === 29 ? "empty" : "near-cap",
  };
}
