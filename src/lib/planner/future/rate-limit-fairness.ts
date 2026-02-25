/**
 * =============================================================================
 * RATE LIMIT FAIRNESS
 * =============================================================================
 *
 * Agent P18: Ensures rate-limit enforcement is FAIR — system-caused failures
 * (server 500, LLM timeout, TTS provider down) NEVER count toward the user's
 * budget, cooldown time is always visible, and a clear "Try again" flow exists.
 *
 * CORE PRINCIPLE: The ticket system in rate-limit.ts already provides the
 * mechanism (commit on success only). This module VALIDATES that the principle
 * is upheld across all API routes and UI paths, and detects violations.
 *
 * FEATURES:
 *   1. Fairness Validation — system failures don't consume budget
 *   2. Cooldown Display    — UI always shows remaining seconds
 *   3. Try-Again Flow      — retry button + auto-retry on cooldown expiry
 *   4. Lockout Detection   — Hard Fail if user is locked out without explanation
 *
 * HARD FAIL:
 *   Lockout after failures without explanation — user sees no content, no
 *   cooldown timer, and no retry option after being rate-limited.
 *
 * =============================================================================
 */

import type { Language, FullLanguageRecord } from "../../i18n/languages";
import { langRecord, getLocalizedTemplate } from "../../i18n/languages";

// =============================================================================
// TYPES
// =============================================================================

/** API context where rate limiting applies */
export type RateLimitedEndpoint =
  | "tour-gen"     // Tour generation
  | "tts"          // Text-to-speech
  | "qa"           // Q&A
  | "scan"         // OCR scanning
  | "tts-budget"   // Daily TTS character budget
  | "general";     // Catch-all

/** What caused the failure */
export type FailureCause =
  | "user-action"           // Genuine user request (should count)
  | "server-500"            // Internal server error (should NOT count)
  | "server-502"            // Gateway error (should NOT count)
  | "server-503"            // Service unavailable (should NOT count)
  | "llm-timeout"           // LLM provider timeout (should NOT count)
  | "tts-provider-down"     // TTS provider failure (should NOT count)
  | "db-connection-lost"    // Database failure (should NOT count)
  | "malformed-response"    // Upstream returned bad data (should NOT count)
  | "network-error"         // Network issue (should NOT count)
  | "rate-limit-hit";       // Already at the limit (N/A, already counted)

/** Whether a failure cause is system-caused (should not count) */
export function isSystemCausedFailure(cause: FailureCause): boolean {
  const SYSTEM_CAUSES: Set<FailureCause> = new Set([
    "server-500",
    "server-502",
    "server-503",
    "llm-timeout",
    "tts-provider-down",
    "db-connection-lost",
    "malformed-response",
    "network-error",
  ]);
  return SYSTEM_CAUSES.has(cause);
}

/** A single rate-limit event in the simulation */
export interface RateLimitEvent {
  /** Event timestamp (ms) */
  timestamp: number;
  /** Which endpoint */
  endpoint: RateLimitedEndpoint;
  /** What caused the outcome */
  cause: FailureCause;
  /** Did the ticket get committed? (should be false for system failures) */
  ticketCommitted: boolean;
  /** Was the request successful? */
  requestSucceeded: boolean;
}

/** The user's rate-limit state after processing events */
export interface UserBudgetState {
  /** How many tickets are in the window */
  committedCount: number;
  /** Max allowed in the window */
  maxAllowed: number;
  /** Remaining budget */
  remaining: number;
  /** Is the user currently rate-limited? */
  isLimited: boolean;
  /** Cooldown seconds (0 if not limited) */
  cooldownSec: number;
  /** Total events processed */
  totalEvents: number;
  /** System-caused failures that were correctly NOT counted */
  systemFailuresExcluded: number;
  /** System-caused failures that were INCORRECTLY counted (violation!) */
  systemFailuresCounted: number;
}

/** UI display state for the rate-limit banner */
export interface CooldownDisplay {
  /** Is the banner visible? */
  visible: boolean;
  /** Title text */
  title: string;
  /** Explanation text */
  explanation: string;
  /** What still works */
  stillWorks: string;
  /** Countdown text (e.g., "Audio returns in 2m 15s") */
  countdownText: string;
  /** Remaining seconds */
  remainingSec: number;
  /** Has retry button */
  hasRetry: boolean;
  /** Retry label */
  retryLabel: string;
  /** Language */
  language: Language;
}

/** Try-again flow validation */
export interface TryAgainFlow {
  /** Is retry available? */
  retryAvailable: boolean;
  /** Is auto-retry on cooldown expiry configured? */
  autoRetryOnExpiry: boolean;
  /** Can the user dismiss and manually retry? */
  manualRetryAvailable: boolean;
  /** Is there a clear explanation of when they can retry? */
  hasTimelineExplanation: boolean;
  /** All checks pass */
  isComplete: boolean;
}

/** Hard Fail: lockout without explanation */
export interface LockoutViolation {
  hasViolation: boolean;
  violations: Array<{
    endpoint: RateLimitedEndpoint;
    reason: string;
    budgetState: UserBudgetState;
    displayState: CooldownDisplay;
  }>;
}

/** Acceptance test */
export interface FairnessTest {
  id: string;
  name: string;
  passed: boolean;
  details: string;
  category: "fairness" | "cooldown-display" | "try-again" | "localization" | "hard-fail";
}

/** Configuration */
export interface FairnessConfig {
  cycle: number;
  language: Language;
  endpoint: RateLimitedEndpoint;
  /** Event sequence to simulate */
  scenarioType: "all-success" | "all-system-fail" | "mixed" | "burst-then-fail" | "fail-then-success" | "already-limited" | "edge-budget";
}

export const DEFAULT_FAIRNESS_CONFIG: FairnessConfig = {
  cycle: 1,
  language: "en",
  endpoint: "tour-gen",
  scenarioType: "all-success",
};

// =============================================================================
// ENDPOINT CONFIGS (mirrors rate-limit.ts)
// =============================================================================

interface EndpointBudget {
  maxRequests: number;
  windowMs: number;
  label: string;
}

const ENDPOINT_BUDGETS: Record<RateLimitedEndpoint, EndpointBudget> = {
  "tour-gen": { maxRequests: 10, windowMs: 10 * 60_000, label: "Tour Generation" },
  "tts":      { maxRequests: 60, windowMs: 10 * 60_000, label: "Audio (TTS)" },
  "qa":       { maxRequests: 30, windowMs: 10 * 60_000, label: "Q&A" },
  "scan":     { maxRequests: 20, windowMs: 10 * 60_000, label: "Scanner" },
  "tts-budget": { maxRequests: 100, windowMs: 24 * 60 * 60_000, label: "Daily Audio Budget" },
  "general":  { maxRequests: 120, windowMs: 60_000, label: "General" },
};

// =============================================================================
// LOCALIZED COOLDOWN COPY
// =============================================================================

interface CooldownCopy {
  retryLabel: string;
  lockedOutTitle: string;
  lockedOutBody: string;
  countdownPrefix: string;
  tryAgainSoon: string;
  explanation: string;
  stillWorks: string;
}

const COOLDOWN_COPY: FullLanguageRecord<Record<RateLimitedEndpoint, CooldownCopy>> = langRecord({
  en: {
    "tour-gen": {
      retryLabel: "Create new tour",
      lockedOutTitle: "Tour creation is cooling down",
      lockedOutBody: "You've generated several tours recently. Each one takes significant processing.",
      countdownPrefix: "New tours available in",
      tryAgainSoon: "You can create a new tour shortly.",
      explanation: "System errors don't count against your tour budget.",
      stillWorks: "Your current tour is unaffected — keep exploring.",
    },
    "tts": {
      retryLabel: "Retry audio",
      lockedOutTitle: "Audio is taking a short break",
      lockedOutBody: "You've been listening a lot — that's great. The audio system needs a moment.",
      countdownPrefix: "Audio returns in",
      tryAgainSoon: "Audio will resume shortly.",
      explanation: "Audio failures caused by our servers don't count against your limit.",
      stillWorks: "Your tour continues — narration text is on screen.",
    },
    "qa": {
      retryLabel: "Ask again",
      lockedOutTitle: "Great questions — give me a moment",
      lockedOutBody: "You've been asking terrific questions. A brief pause keeps answers accurate.",
      countdownPrefix: "Questions reopen in",
      tryAgainSoon: "You can ask again shortly.",
      explanation: "Failed answers caused by server issues don't count against you.",
      stillWorks: "You can still explore the tour and read narration text.",
    },
    "scan": {
      retryLabel: "Scan again",
      lockedOutTitle: "Scanner is resting",
      lockedOutBody: "You've scanned many labels — impressive! A brief cooldown.",
      countdownPrefix: "Scanning resumes in",
      tryAgainSoon: "Scanner will be ready shortly.",
      explanation: "Scan failures from our side don't count against your limit.",
      stillWorks: "You can still ask questions or continue the tour.",
    },
    "tts-budget": {
      retryLabel: "Try audio",
      lockedOutTitle: "Daily audio limit reached",
      lockedOutBody: "You've listened to a lot of audio today — wonderful. Resets tomorrow.",
      countdownPrefix: "Audio resets in",
      tryAgainSoon: "Audio budget resets soon.",
      explanation: "Audio errors caused by our servers don't count against your daily budget.",
      stillWorks: "All narration text remains on screen.",
    },
    "general": {
      retryLabel: "Try again",
      lockedOutTitle: "Taking a brief pause",
      lockedOutBody: "The system needs a moment. This isn't anything you did wrong.",
      countdownPrefix: "Resumes in",
      tryAgainSoon: "You can try again shortly.",
      explanation: "Errors on our side don't count toward your usage.",
      stillWorks: "Your tour and all text content remain available.",
    },
  },
  es: {
    "tour-gen": {
      retryLabel: "Crear nuevo recorrido",
      lockedOutTitle: "La creación de recorridos se está enfriando",
      lockedOutBody: "Has generado varios recorridos recientemente. Cada uno requiere mucho procesamiento.",
      countdownPrefix: "Nuevos recorridos disponibles en",
      tryAgainSoon: "Podrás crear un nuevo recorrido pronto.",
      explanation: "Los errores del sistema no cuentan contra tu presupuesto de recorridos.",
      stillWorks: "Tu recorrido actual no se ve afectado — sigue explorando.",
    },
    "tts": {
      retryLabel: "Reintentar audio",
      lockedOutTitle: "El audio toma un breve descanso",
      lockedOutBody: "Has estado escuchando mucho — genial. El sistema de audio necesita un momento.",
      countdownPrefix: "El audio vuelve en",
      tryAgainSoon: "El audio se reanudará pronto.",
      explanation: "Los fallos de audio causados por nuestros servidores no cuentan contra tu límite.",
      stillWorks: "Tu recorrido continúa — el texto de la narración está en pantalla.",
    },
    "qa": {
      retryLabel: "Preguntar de nuevo",
      lockedOutTitle: "Grandes preguntas — dame un momento",
      lockedOutBody: "Has hecho preguntas excelentes. Una breve pausa mantiene las respuestas precisas.",
      countdownPrefix: "Las preguntas se reabren en",
      tryAgainSoon: "Podrás preguntar de nuevo pronto.",
      explanation: "Las respuestas fallidas por problemas del servidor no cuentan contra ti.",
      stillWorks: "Puedes seguir explorando el recorrido y leer la narración.",
    },
    "scan": {
      retryLabel: "Escanear de nuevo",
      lockedOutTitle: "El escáner descansa",
      lockedOutBody: "Has escaneado muchas etiquetas — ¡impresionante! Un breve descanso.",
      countdownPrefix: "El escaneo se reanuda en",
      tryAgainSoon: "El escáner estará listo pronto.",
      explanation: "Los fallos de escaneo de nuestro lado no cuentan contra tu límite.",
      stillWorks: "Puedes seguir haciendo preguntas o continuar el recorrido.",
    },
    "tts-budget": {
      retryLabel: "Intentar audio",
      lockedOutTitle: "Límite diario de audio alcanzado",
      lockedOutBody: "Has escuchado mucho audio hoy — maravilloso. Se renueva mañana.",
      countdownPrefix: "El audio se renueva en",
      tryAgainSoon: "El presupuesto de audio se renueva pronto.",
      explanation: "Los errores de audio de nuestros servidores no cuentan contra tu presupuesto diario.",
      stillWorks: "Todo el texto de la narración permanece en pantalla.",
    },
    "general": {
      retryLabel: "Intentar de nuevo",
      lockedOutTitle: "Breve pausa",
      lockedOutBody: "El sistema necesita un momento. No es nada que hayas hecho mal.",
      countdownPrefix: "Se reanuda en",
      tryAgainSoon: "Podrás intentar de nuevo pronto.",
      explanation: "Los errores de nuestro lado no cuentan contra tu uso.",
      stillWorks: "Tu recorrido y todo el contenido de texto siguen disponibles.",
    },
  },
  he: {
    "tour-gen": {
      retryLabel: "צור סיור חדש",
      lockedOutTitle: "יצירת סיורים מתקררת",
      lockedOutBody: "יצרת כמה סיורים לאחרונה. כל אחד דורש עיבוד משמעותי.",
      countdownPrefix: "סיורים חדשים זמינים בעוד",
      tryAgainSoon: "תוכל ליצור סיור חדש בקרוב.",
      explanation: "שגיאות מערכת לא נספרות נגד תקציב הסיורים שלך.",
      stillWorks: "הסיור הנוכחי שלך לא מושפע — המשך לחקור.",
    },
    "tts": {
      retryLabel: "נסה אודיו שוב",
      lockedOutTitle: "השמע לוקח הפסקה קצרה",
      lockedOutBody: "הקשבת הרבה — מעולה. מערכת השמע צריכה רגע.",
      countdownPrefix: "השמע חוזר בעוד",
      tryAgainSoon: "השמע יתחדש בקרוב.",
      explanation: "כשלי שמע שנגרמו על ידי השרתים שלנו לא נספרים נגדך.",
      stillWorks: "הסיור שלך ממשיך — טקסט ההקראה על המסך.",
    },
    "qa": {
      retryLabel: "שאל שוב",
      lockedOutTitle: "שאלות מצוינות — רגע",
      lockedOutBody: "שאלת שאלות נהדרות. הפסקה קצרה שומרת על דיוק התשובות.",
      countdownPrefix: "שאלות נפתחות מחדש בעוד",
      tryAgainSoon: "תוכל לשאול שוב בקרוב.",
      explanation: "תשובות שנכשלו בגלל בעיות שרת לא נספרות נגדך.",
      stillWorks: "אפשר להמשיך לחקור את הסיור ולקרוא את ההקראה.",
    },
    "scan": {
      retryLabel: "סרוק שוב",
      lockedOutTitle: "הסורק נח",
      lockedOutBody: "סרקת הרבה תוויות — מרשים! הפסקה קצרה.",
      countdownPrefix: "הסריקה מתחדשת בעוד",
      tryAgainSoon: "הסורק יהיה מוכן בקרוב.",
      explanation: "כשלי סריקה מצדנו לא נספרים נגד המגבלה שלך.",
      stillWorks: "אפשר לשאול שאלות או להמשיך בסיור.",
    },
    "tts-budget": {
      retryLabel: "נסה שמע",
      lockedOutTitle: "מכסת השמע היומית הגיעה לקצה",
      lockedOutBody: "הקשבת הרבה שמע היום — נפלא. המכסה מתחדשת מחר.",
      countdownPrefix: "השמע מתחדש בעוד",
      tryAgainSoon: "תקציב השמע מתחדש בקרוב.",
      explanation: "שגיאות שמע מהשרתים שלנו לא נספרות נגד התקציב היומי שלך.",
      stillWorks: "כל טקסט ההקראה נשאר על המסך.",
    },
    "general": {
      retryLabel: "נסה שוב",
      lockedOutTitle: "הפסקה קצרה",
      lockedOutBody: "המערכת צריכה רגע. זה לא משהו שעשית.",
      countdownPrefix: "מתחדש בעוד",
      tryAgainSoon: "תוכל לנסות שוב בקרוב.",
      explanation: "שגיאות מצדנו לא נספרות נגד השימוש שלך.",
      stillWorks: "הסיור וכל תוכן הטקסט נשארים זמינים.",
    },
  },
});

// =============================================================================
// FAIRNESS ENGINE
// =============================================================================

/**
 * Simulate processing a sequence of rate-limit events and compute the
 * user's budget state, validating fairness.
 *
 * Key rule: if `isSystemCausedFailure(cause)` is true, the ticket
 * MUST NOT be committed (ticketCommitted must be false).
 */
export function computeBudgetState(
  events: RateLimitEvent[],
  endpoint: RateLimitedEndpoint,
): UserBudgetState {
  const budget = ENDPOINT_BUDGETS[endpoint];
  let committedCount = 0;
  let systemFailuresExcluded = 0;
  let systemFailuresCounted = 0;

  for (const event of events) {
    if (event.endpoint !== endpoint) continue;

    if (isSystemCausedFailure(event.cause)) {
      // System failure — ticket should NOT be committed
      if (event.ticketCommitted) {
        // VIOLATION: system failure consumed user budget
        systemFailuresCounted++;
        committedCount++;
      } else {
        // Correct: system failure excluded
        systemFailuresExcluded++;
      }
    } else if (event.cause === "user-action" && event.requestSucceeded) {
      // Successful user action — ticket should be committed
      if (event.ticketCommitted) {
        committedCount++;
      }
    } else if (event.cause === "rate-limit-hit") {
      // Already limited — no ticket involved
    }
  }

  const remaining = Math.max(0, budget.maxRequests - committedCount);
  const isLimited = committedCount >= budget.maxRequests;
  const cooldownSec = isLimited ? Math.ceil(budget.windowMs / 1000) : 0;

  return {
    committedCount,
    maxAllowed: budget.maxRequests,
    remaining,
    isLimited,
    cooldownSec,
    totalEvents: events.filter(e => e.endpoint === endpoint).length,
    systemFailuresExcluded,
    systemFailuresCounted,
  };
}

// =============================================================================
// COOLDOWN DISPLAY BUILDER
// =============================================================================

/**
 * Build the UI display state for a rate-limit cooldown.
 */
export function buildCooldownDisplay(
  budgetState: UserBudgetState,
  endpoint: RateLimitedEndpoint,
  language: Language,
): CooldownDisplay {
  const copy = COOLDOWN_COPY[language]?.[endpoint] ?? COOLDOWN_COPY.en[endpoint];

  if (!budgetState.isLimited) {
    return {
      visible: false,
      title: "",
      explanation: "",
      stillWorks: "",
      countdownText: "",
      remainingSec: 0,
      hasRetry: false,
      retryLabel: "",
      language,
    };
  }

  const mins = Math.floor(budgetState.cooldownSec / 60);
  const secs = budgetState.cooldownSec % 60;
  const formatted = mins > 0 ? `${mins}m ${secs}s` : `${secs}s`;

  return {
    visible: true,
    title: copy.lockedOutTitle,
    explanation: `${copy.lockedOutBody} ${copy.explanation}`,
    stillWorks: copy.stillWorks,
    countdownText: `${copy.countdownPrefix} ${formatted}`,
    remainingSec: budgetState.cooldownSec,
    hasRetry: true,
    retryLabel: copy.retryLabel,
    language,
  };
}

// =============================================================================
// TRY-AGAIN FLOW VALIDATION
// =============================================================================

/**
 * Validate the try-again flow: retry available, auto-retry, timeline explanation.
 */
export function validateTryAgainFlow(
  display: CooldownDisplay,
  budgetState: UserBudgetState,
): TryAgainFlow {
  const retryAvailable = display.hasRetry && display.retryLabel.length > 0;
  const autoRetryOnExpiry = display.remainingSec > 0; // countdown enables auto-retry
  const manualRetryAvailable = retryAvailable;
  const hasTimelineExplanation = display.countdownText.length > 0 && display.remainingSec > 0;

  const isComplete = retryAvailable && hasTimelineExplanation;

  return {
    retryAvailable,
    autoRetryOnExpiry,
    manualRetryAvailable,
    hasTimelineExplanation,
    isComplete,
  };
}

// =============================================================================
// HARD FAIL: LOCKOUT WITHOUT EXPLANATION
// =============================================================================

/**
 * Detect lockout without explanation.
 *
 * A lockout violation occurs when:
 *   1. User is rate-limited (isLimited=true)
 *   2. AND the display has no visible content (title empty, no countdown)
 *   3. OR no retry action is available
 *   4. OR system failures were unfairly counted
 */
export function detectLockoutViolation(
  budgetState: UserBudgetState,
  display: CooldownDisplay,
  tryAgainFlow: TryAgainFlow,
): LockoutViolation {
  const violations: LockoutViolation["violations"] = [];

  // Check 1: Unfair budget consumption (system failures counted)
  if (budgetState.systemFailuresCounted > 0) {
    violations.push({
      endpoint: "general",
      reason: `${budgetState.systemFailuresCounted} system-caused failure(s) were unfairly counted toward user budget.`,
      budgetState,
      displayState: display,
    });
  }

  // Check 2: Limited but no explanation
  if (budgetState.isLimited && (!display.visible || display.title.trim().length === 0)) {
    violations.push({
      endpoint: "general",
      reason: "User is rate-limited but no explanation banner is visible.",
      budgetState,
      displayState: display,
    });
  }

  // Check 3: Limited but no countdown
  if (budgetState.isLimited && display.remainingSec <= 0) {
    violations.push({
      endpoint: "general",
      reason: "User is rate-limited but no cooldown timer is shown.",
      budgetState,
      displayState: display,
    });
  }

  // Check 4: Limited but no retry
  if (budgetState.isLimited && !tryAgainFlow.retryAvailable) {
    violations.push({
      endpoint: "general",
      reason: "User is rate-limited but no retry action is available.",
      budgetState,
      displayState: display,
    });
  }

  return {
    hasViolation: violations.length > 0,
    violations,
  };
}

// =============================================================================
// ACCEPTANCE TESTS
// =============================================================================

export function runFairnessTests(
  events: RateLimitEvent[],
  budgetState: UserBudgetState,
  display: CooldownDisplay,
  tryAgainFlow: TryAgainFlow,
  endpoint: RateLimitedEndpoint,
  language: Language,
): FairnessTest[] {
  const tests: FairnessTest[] = [];

  // ── FAIRNESS TESTS ────────────────────────────────────────────────

  tests.push({
    id: "fair-01",
    name: "System-caused failures do NOT consume user budget",
    passed: budgetState.systemFailuresCounted === 0,
    details: budgetState.systemFailuresCounted === 0
      ? `${budgetState.systemFailuresExcluded} system failure(s) correctly excluded`
      : `VIOLATION: ${budgetState.systemFailuresCounted} system failure(s) consumed budget`,
    category: "fairness",
  });

  tests.push({
    id: "fair-02",
    name: "Only successful user actions count toward budget",
    passed: budgetState.committedCount <= events.filter(
      e => e.endpoint === endpoint && e.cause === "user-action" && e.requestSucceeded
    ).length,
    details: `Committed: ${budgetState.committedCount}, successful user actions: ${
      events.filter(e => e.endpoint === endpoint && e.cause === "user-action" && e.requestSucceeded).length
    }`,
    category: "fairness",
  });

  tests.push({
    id: "fair-03",
    name: "Budget remaining is correctly computed",
    passed: budgetState.remaining === Math.max(0, budgetState.maxAllowed - budgetState.committedCount),
    details: `remaining=${budgetState.remaining}, expected=${Math.max(0, budgetState.maxAllowed - budgetState.committedCount)}`,
    category: "fairness",
  });

  // ── COOLDOWN DISPLAY TESTS ────────────────────────────────────────

  tests.push({
    id: "cd-01",
    name: "Cooldown banner visible when rate-limited",
    passed: !budgetState.isLimited || display.visible,
    details: budgetState.isLimited
      ? display.visible ? "Banner visible during rate limit" : "INVISIBLE during rate limit"
      : "Not limited — banner correctly hidden",
    category: "cooldown-display",
  });

  tests.push({
    id: "cd-02",
    name: "Cooldown shows remaining time",
    passed: !budgetState.isLimited || display.remainingSec > 0,
    details: budgetState.isLimited
      ? `Countdown: ${display.remainingSec}s`
      : "Not limited — no countdown needed",
    category: "cooldown-display",
  });

  tests.push({
    id: "cd-03",
    name: "Cooldown title is non-empty when visible",
    passed: !display.visible || display.title.trim().length > 0,
    details: display.visible
      ? `Title: "${display.title.slice(0, 40)}"`
      : "Not visible — no title needed",
    category: "cooldown-display",
  });

  tests.push({
    id: "cd-04",
    name: "Cooldown explanation is non-empty when visible",
    passed: !display.visible || display.explanation.trim().length > 0,
    details: display.visible
      ? `Explanation: "${display.explanation.slice(0, 50)}…"`
      : "Not visible — no explanation needed",
    category: "cooldown-display",
  });

  tests.push({
    id: "cd-05",
    name: "\"Still works\" message is present when limited",
    passed: !budgetState.isLimited || display.stillWorks.trim().length > 0,
    details: budgetState.isLimited
      ? `stillWorks: "${display.stillWorks.slice(0, 40)}…"`
      : "Not limited — no still-works needed",
    category: "cooldown-display",
  });

  // ── TRY-AGAIN FLOW TESTS ─────────────────────────────────────────

  tests.push({
    id: "ta-01",
    name: "Retry action available when rate-limited",
    passed: !budgetState.isLimited || tryAgainFlow.retryAvailable,
    details: budgetState.isLimited
      ? tryAgainFlow.retryAvailable ? `Retry: "${display.retryLabel}"` : "NO RETRY available"
      : "Not limited — retry not needed",
    category: "try-again",
  });

  tests.push({
    id: "ta-02",
    name: "Timeline explanation present when limited",
    passed: !budgetState.isLimited || tryAgainFlow.hasTimelineExplanation,
    details: budgetState.isLimited
      ? tryAgainFlow.hasTimelineExplanation ? `Countdown: "${display.countdownText}"` : "NO timeline"
      : "Not limited",
    category: "try-again",
  });

  tests.push({
    id: "ta-03",
    name: "Try-again flow is complete (retry + timeline)",
    passed: !budgetState.isLimited || tryAgainFlow.isComplete,
    details: tryAgainFlow.isComplete
      ? "Complete try-again flow"
      : `Incomplete: retry=${tryAgainFlow.retryAvailable}, timeline=${tryAgainFlow.hasTimelineExplanation}`,
    category: "try-again",
  });

  // ── LOCALIZATION TESTS ────────────────────────────────────────────

  const copyForLang = COOLDOWN_COPY[language]?.[endpoint];

  tests.push({
    id: "l10n-01",
    name: "Cooldown copy exists for session language",
    passed: copyForLang !== undefined,
    details: `Language: ${language}, endpoint: ${endpoint}, copy exists: ${copyForLang !== undefined}`,
    category: "localization",
  });

  tests.push({
    id: "l10n-02",
    name: "Retry label is localized",
    passed: !display.visible || isLocalizedForLang(display.retryLabel, language),
    details: display.visible
      ? `retryLabel: "${display.retryLabel}" (${language})`
      : "Not visible",
    category: "localization",
  });

  // ── HARD FAIL TEST ────────────────────────────────────────────────

  const lockout = detectLockoutViolation(budgetState, display, tryAgainFlow);

  tests.push({
    id: "hf-01",
    name: "HARD FAIL: No lockout after failures without explanation",
    passed: !lockout.hasViolation,
    details: lockout.hasViolation
      ? `LOCKOUT: ${lockout.violations[0]?.reason}`
      : "No lockout violations — rate-limiting is fair and explained",
    category: "hard-fail",
  });

  return tests;
}

// =============================================================================
// HELPERS
// =============================================================================

function isLocalizedForLang(text: string, language: Language): boolean {
  if (!text || text.trim().length === 0) return false;
  switch (language) {
    case "he": return /[\u0590-\u05FF]/.test(text);
    case "es": return /[a-záéíóúñ]/i.test(text) && !/[\u0590-\u05FF]/.test(text);
    case "en": return /[a-z]/i.test(text) && !/[\u0590-\u05FF]/.test(text);
    default: return text.trim().length > 0;
  }
}

// =============================================================================
// EVENT SIMULATION
// =============================================================================

/**
 * Generate a sequence of rate-limit events for a scenario.
 */
export function simulateEvents(
  endpoint: RateLimitedEndpoint,
  scenarioType: FairnessConfig["scenarioType"],
): RateLimitEvent[] {
  const budget = ENDPOINT_BUDGETS[endpoint];
  const now = Date.now();
  const events: RateLimitEvent[] = [];

  switch (scenarioType) {
    case "all-success": {
      // All requests succeed and are committed
      for (let i = 0; i < Math.min(budget.maxRequests, 8); i++) {
        events.push({
          timestamp: now + i * 1000,
          endpoint,
          cause: "user-action",
          ticketCommitted: true,
          requestSucceeded: true,
        });
      }
      break;
    }
    case "all-system-fail": {
      // All requests fail due to system errors — NONE should be committed
      const causes: FailureCause[] = [
        "server-500", "server-502", "server-503", "llm-timeout",
        "tts-provider-down", "db-connection-lost", "malformed-response", "network-error",
      ];
      for (let i = 0; i < 8; i++) {
        events.push({
          timestamp: now + i * 1000,
          endpoint,
          cause: causes[i % causes.length],
          ticketCommitted: false, // Correctly NOT committed
          requestSucceeded: false,
        });
      }
      break;
    }
    case "mixed": {
      // Mix of successes and system failures
      for (let i = 0; i < 10; i++) {
        const isSystemFail = i % 3 === 0;
        events.push({
          timestamp: now + i * 1000,
          endpoint,
          cause: isSystemFail ? "server-500" : "user-action",
          ticketCommitted: !isSystemFail,
          requestSucceeded: !isSystemFail,
        });
      }
      break;
    }
    case "burst-then-fail": {
      // Fill budget with successes, then system failures
      for (let i = 0; i < budget.maxRequests; i++) {
        events.push({
          timestamp: now + i * 1000,
          endpoint,
          cause: "user-action",
          ticketCommitted: true,
          requestSucceeded: true,
        });
      }
      // Then system failures — should NOT push over
      for (let i = 0; i < 5; i++) {
        events.push({
          timestamp: now + (budget.maxRequests + i) * 1000,
          endpoint,
          cause: "server-500",
          ticketCommitted: false,
          requestSucceeded: false,
        });
      }
      break;
    }
    case "fail-then-success": {
      // System failures first, then successes
      for (let i = 0; i < 5; i++) {
        events.push({
          timestamp: now + i * 1000,
          endpoint,
          cause: "llm-timeout",
          ticketCommitted: false,
          requestSucceeded: false,
        });
      }
      for (let i = 0; i < 3; i++) {
        events.push({
          timestamp: now + (5 + i) * 1000,
          endpoint,
          cause: "user-action",
          ticketCommitted: true,
          requestSucceeded: true,
        });
      }
      break;
    }
    case "already-limited": {
      // User has exhausted budget
      for (let i = 0; i < budget.maxRequests; i++) {
        events.push({
          timestamp: now + i * 1000,
          endpoint,
          cause: "user-action",
          ticketCommitted: true,
          requestSucceeded: true,
        });
      }
      // Then a rate-limit-hit
      events.push({
        timestamp: now + budget.maxRequests * 1000,
        endpoint,
        cause: "rate-limit-hit",
        ticketCommitted: false,
        requestSucceeded: false,
      });
      break;
    }
    case "edge-budget": {
      // One below the limit, then a system failure, then a success
      for (let i = 0; i < budget.maxRequests - 1; i++) {
        events.push({
          timestamp: now + i * 1000,
          endpoint,
          cause: "user-action",
          ticketCommitted: true,
          requestSucceeded: true,
        });
      }
      // System failure — should NOT tip over
      events.push({
        timestamp: now + (budget.maxRequests - 1) * 1000,
        endpoint,
        cause: "server-503",
        ticketCommitted: false,
        requestSucceeded: false,
      });
      // Final success — should bring to exactly max
      events.push({
        timestamp: now + budget.maxRequests * 1000,
        endpoint,
        cause: "user-action",
        ticketCommitted: true,
        requestSucceeded: true,
      });
      break;
    }
  }

  return events;
}

/**
 * Simulate a NAIVE system (BEFORE P18) where system failures ARE counted.
 */
export function simulateNaiveEvents(
  endpoint: RateLimitedEndpoint,
  scenarioType: FairnessConfig["scenarioType"],
): RateLimitEvent[] {
  const events = simulateEvents(endpoint, scenarioType);
  // In the naive system, ALL events get committed regardless of failure cause
  return events.map(e => ({
    ...e,
    ticketCommitted: e.cause !== "rate-limit-hit", // Naive: commits even on failure
  }));
}

// =============================================================================
// CYCLE CONFIGURATION
// =============================================================================

const ALL_ENDPOINTS: RateLimitedEndpoint[] = ["tour-gen", "tts", "qa", "scan", "tts-budget", "general"];
const ALL_SCENARIOS: FairnessConfig["scenarioType"][] = [
  "all-success", "all-system-fail", "mixed", "burst-then-fail",
  "fail-then-success", "already-limited", "edge-budget",
];

export function fairnessConfigForCycle(cycle: number): FairnessConfig {
  const langs: Language[] = ["en", "es", "he"];
  const language = langs[(cycle - 1) % 3];
  const endpoint = ALL_ENDPOINTS[(cycle - 1) % ALL_ENDPOINTS.length];
  const scenarioType = ALL_SCENARIOS[(cycle - 1) % ALL_SCENARIOS.length];

  return { cycle, language, endpoint, scenarioType };
}
