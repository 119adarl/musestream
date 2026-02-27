/**
 * =============================================================================
 * USER-CENTRIC ERROR CONTRACT
 * =============================================================================
 *
 * Single source of truth for every user-facing error in the app.
 * Every error has:
 *   - A stable, machine-readable code
 *   - A severity level
 *   - A category (which subsystem)
 *   - Friendly UI copy in en/es/he
 *   - A suggested next action for the user in en/es/he
 *   - A recommended UI action type (retry, change_museum, text_mode, etc.)
 *
 * Bridge function `resolveFailure()` maps pipeline telemetry FailureCode →
 * this contract, so the UI never needs to interpret raw codes.
 */

// =============================================================================
// STABLE ERROR CODES (canonical, never renamed)
// =============================================================================

export const ERROR_CODES = {
  // ── Museum availability ──
  MUSEUM_UNSUPPORTED:       "MUSEUM_UNSUPPORTED",
  MUSEUM_NOT_FOUND:         "MUSEUM_NOT_FOUND",
  MUSEUM_SYNC_FAILED:       "MUSEUM_SYNC_FAILED",

  // ── Data sufficiency ──
  INSUFFICIENT_DATA:        "INSUFFICIENT_DATA",
  SNAPSHOT_INSUFFICIENT:    "SNAPSHOT_INSUFFICIENT",
  DATA_STALE:               "DATA_STALE",

  // ── Tour generation ──
  GENERATION_FAILED:        "GENERATION_FAILED",
  QUALITY_REJECTED:         "QUALITY_REJECTED",
  THEME_UNAVAILABLE:        "THEME_UNAVAILABLE",
  STOPS_BELOW_MINIMUM:      "STOPS_BELOW_MINIMUM",

  // ── TTS / Voice ──
  TTS_UNAVAILABLE:          "TTS_UNAVAILABLE",
  TTS_SYNTHESIS_FAILED:     "TTS_SYNTHESIS_FAILED",
  TTS_VOICE_MISSING:        "TTS_VOICE_MISSING",
  TTS_QUOTA_EXCEEDED:       "TTS_QUOTA_EXCEEDED",

  // ── Rate limiting ──
  RATE_LIMITED:              "RATE_LIMITED",
  BILLING_LIMIT:            "BILLING_LIMIT",
  VISITOR_CAP:              "VISITOR_CAP",

  // ── Network / connectivity ──
  NETWORK_OFFLINE:          "NETWORK_OFFLINE",
  NETWORK_TIMEOUT:          "NETWORK_TIMEOUT",
  SERVER_ERROR:             "SERVER_ERROR",

  // ── Auth / permissions ──
  AUTH_REQUIRED:            "AUTH_REQUIRED",
  PERMISSION_DENIED:        "PERMISSION_DENIED",

  // ── Validation ──
  INVALID_INPUT:            "INVALID_INPUT",

  // ── Navigation ──
  NAVIGATION_UNAVAILABLE:   "NAVIGATION_UNAVAILABLE",

  // ── Catch-all ──
  UNKNOWN:                  "UNKNOWN",
} as const;

export type ErrorContractCode = (typeof ERROR_CODES)[keyof typeof ERROR_CODES];

// =============================================================================
// SEVERITY
// =============================================================================

export type ContractSeverity =
  | "critical"   // Cannot continue at all
  | "blocking"   // The requested feature cannot work
  | "degraded"   // Feature works partially
  | "info";      // Logged only, minimal user impact

// =============================================================================
// CATEGORY
// =============================================================================

export type ErrorCategory =
  | "museum"
  | "data"
  | "generation"
  | "voice"
  | "rate_limit"
  | "network"
  | "auth"
  | "validation"
  | "navigation"
  | "unknown";

// =============================================================================
// SUGGESTED UI ACTIONS
// =============================================================================

export type UIAction =
  | "retry"              // Retry the same operation
  | "retry_later"        // Wait and retry (rate limit / quota)
  | "change_museum"      // Pick a different museum
  | "change_preferences" // Adjust preferences and retry
  | "text_mode"          // Fall back to text-only mode
  | "check_connection"   // Check WiFi / connectivity
  | "sign_in"            // Auth required
  | "contact_support"    // Nothing else works
  | "dismiss"            // Acknowledge and continue
  | "force_try";         // Override a soft block

// =============================================================================
// LOCALISED COPY
// =============================================================================

export type ContractLanguage = Language;

interface LocalisedCopy {
  userMessage: string;
  nextAction: string;
}

// =============================================================================
// CONTRACT ENTRY
// =============================================================================

export interface ErrorContractEntry {
  code: ErrorContractCode;
  severity: ContractSeverity;
  category: ErrorCategory;
  recoverable: boolean;
  /** Primary UI action to offer the user */
  suggestedAction: UIAction;
  /** Additional UI actions (e.g. retry + change_museum) */
  alternativeActions?: UIAction[];
  copy: Record<ContractLanguage, LocalisedCopy>;
}

// =============================================================================
// THE CONTRACT REGISTRY
// =============================================================================

export const ERROR_CONTRACT: Record<ErrorContractCode, ErrorContractEntry> = {
  // ── Museum availability ──────────────────────────────────────────────────

  MUSEUM_UNSUPPORTED: {
    code: "MUSEUM_UNSUPPORTED",
    severity: "blocking",
    category: "museum",
    recoverable: false,
    suggestedAction: "change_museum",
    copy: langRecord({
      en: {
        userMessage: "This museum isn\u2019t supported yet.",
        nextAction: "Choose a different museum from the list, or request this one.",
      },
      es: {
        userMessage: "Este museo a\u00fan no est\u00e1 disponible.",
        nextAction: "Elige otro museo de la lista, o solicita este.",
      },
      he: {
        userMessage: "\u05de\u05d5\u05d6\u05d9\u05d0\u05d5\u05df \u05d6\u05d4 \u05e2\u05d3\u05d9\u05d9\u05df \u05dc\u05d0 \u05e0\u05ea\u05de\u05da.",
        nextAction: "\u05d1\u05d7\u05e8 \u05de\u05d5\u05d6\u05d9\u05d0\u05d5\u05df \u05d0\u05d7\u05e8 \u05de\u05d4\u05e8\u05e9\u05d9\u05de\u05d4, \u05d0\u05d5 \u05d1\u05e7\u05e9 \u05d0\u05ea \u05d6\u05d4.",
      },
    }),
  },

  MUSEUM_NOT_FOUND: {
    code: "MUSEUM_NOT_FOUND",
    severity: "critical",
    category: "museum",
    recoverable: false,
    suggestedAction: "change_museum",
    copy: langRecord({
      en: {
        userMessage: "We couldn\u2019t find this museum.",
        nextAction: "Check the name and try searching again.",
      },
      es: {
        userMessage: "No pudimos encontrar este museo.",
        nextAction: "Verifica el nombre e intenta buscar de nuevo.",
      },
      he: {
        userMessage: "\u05dc\u05d0 \u05de\u05e6\u05d0\u05e0\u05d5 \u05d0\u05ea \u05d4\u05de\u05d5\u05d6\u05d9\u05d0\u05d5\u05df \u05d4\u05d6\u05d4.",
        nextAction: "\u05d1\u05d3\u05d5\u05e7 \u05d0\u05ea \u05d4\u05e9\u05dd \u05d5\u05e0\u05e1\u05d4 \u05dc\u05d7\u05e4\u05e9 \u05e9\u05d5\u05d1.",
      },
    }),
  },

  MUSEUM_SYNC_FAILED: {
    code: "MUSEUM_SYNC_FAILED",
    severity: "degraded",
    category: "museum",
    recoverable: true,
    suggestedAction: "retry",
    alternativeActions: ["force_try"],
    copy: langRecord({
      en: {
        userMessage: "We couldn\u2019t update this museum\u2019s latest information.",
        nextAction: "Using cached data \u2014 some details may be outdated. You can retry or start anyway.",
      },
      es: {
        userMessage: "No pudimos actualizar la informaci\u00f3n m\u00e1s reciente del museo.",
        nextAction: "Usando datos guardados \u2014 algunos detalles pueden estar desactualizados. Puedes reintentar o comenzar de todos modos.",
      },
      he: {
        userMessage: "\u05dc\u05d0 \u05d4\u05e6\u05dc\u05d7\u05e0\u05d5 \u05dc\u05e2\u05d3\u05db\u05df \u05d0\u05ea \u05d4\u05de\u05d9\u05d3\u05e2 \u05d4\u05d0\u05d7\u05e8\u05d5\u05df \u05e9\u05dc \u05d4\u05de\u05d5\u05d6\u05d9\u05d0\u05d5\u05df.",
        nextAction: "\u05de\u05e9\u05ea\u05de\u05e9\u05d9\u05dd \u05d1\u05e0\u05ea\u05d5\u05e0\u05d9\u05dd \u05e9\u05de\u05d5\u05e8\u05d9\u05dd \u2014 \u05d7\u05dc\u05e7 \u05de\u05d4\u05e4\u05e8\u05d8\u05d9\u05dd \u05e2\u05e9\u05d5\u05d9\u05d9\u05dd \u05dc\u05d4\u05d9\u05d5\u05ea \u05dc\u05d0 \u05de\u05e2\u05d5\u05d3\u05db\u05e0\u05d9\u05dd.",
      },
    }),
  },

  // ── Data sufficiency ─────────────────────────────────────────────────────

  INSUFFICIENT_DATA: {
    code: "INSUFFICIENT_DATA",
    severity: "blocking",
    category: "data",
    recoverable: false,
    suggestedAction: "change_museum",
    copy: langRecord({
      en: {
        userMessage: "This museum doesn\u2019t have enough verified data for a tour.",
        nextAction: "Try a different museum, or check back later as we add more content.",
      },
      es: {
        userMessage: "Este museo no tiene suficientes datos verificados para un tour.",
        nextAction: "Prueba otro museo, o vuelve m\u00e1s tarde mientras a\u00f1adimos m\u00e1s contenido.",
      },
      he: {
        userMessage: "\u05dc\u05de\u05d5\u05d6\u05d9\u05d0\u05d5\u05df \u05d4\u05d6\u05d4 \u05d0\u05d9\u05df \u05de\u05e1\u05e4\u05d9\u05e7 \u05e0\u05ea\u05d5\u05e0\u05d9\u05dd \u05de\u05d0\u05d5\u05de\u05ea\u05d9\u05dd \u05dc\u05e1\u05d9\u05d5\u05e8.",
        nextAction: "\u05e0\u05e1\u05d4 \u05de\u05d5\u05d6\u05d9\u05d0\u05d5\u05df \u05d0\u05d7\u05e8, \u05d0\u05d5 \u05d7\u05d6\u05d5\u05e8 \u05de\u05d0\u05d5\u05d7\u05e8 \u05d9\u05d5\u05ea\u05e8 \u05db\u05e9\u05e0\u05d5\u05e1\u05d9\u05e3 \u05ea\u05d5\u05db\u05df.",
      },
    }),
  },

  SNAPSHOT_INSUFFICIENT: {
    code: "SNAPSHOT_INSUFFICIENT",
    severity: "blocking",
    category: "data",
    recoverable: true,
    suggestedAction: "retry",
    alternativeActions: ["change_museum"],
    copy: langRecord({
      en: {
        userMessage: "Museum data is still loading.",
        nextAction: "Try again in a moment \u2014 we\u2019re still gathering exhibit information.",
      },
      es: {
        userMessage: "Los datos del museo a\u00fan se est\u00e1n cargando.",
        nextAction: "Intenta de nuevo en un momento \u2014 a\u00fan estamos recopilando informaci\u00f3n.",
      },
      he: {
        userMessage: "\u05e0\u05ea\u05d5\u05e0\u05d9 \u05d4\u05de\u05d5\u05d6\u05d9\u05d0\u05d5\u05df \u05e2\u05d3\u05d9\u05d9\u05df \u05e0\u05d8\u05e2\u05e0\u05d9\u05dd.",
        nextAction: "\u05e0\u05e1\u05d4 \u05e9\u05d5\u05d1 \u05d1\u05e2\u05d5\u05d3 \u05e8\u05d2\u05e2 \u2014 \u05d0\u05e0\u05d7\u05e0\u05d5 \u05e2\u05d3\u05d9\u05d9\u05df \u05d0\u05d5\u05e1\u05e4\u05d9\u05dd \u05de\u05d9\u05d3\u05e2 \u05e2\u05dc \u05d4\u05ea\u05e2\u05e8\u05d5\u05db\u05d5\u05ea.",
      },
    }),
  },

  DATA_STALE: {
    code: "DATA_STALE",
    severity: "degraded",
    category: "data",
    recoverable: true,
    suggestedAction: "dismiss",
    alternativeActions: ["retry"],
    copy: langRecord({
      en: {
        userMessage: "Museum information may be outdated.",
        nextAction: "The tour will still work \u2014 some exhibit details might have changed.",
      },
      es: {
        userMessage: "La informaci\u00f3n del museo puede estar desactualizada.",
        nextAction: "El tour seguir\u00e1 funcionando \u2014 algunos detalles de las obras podr\u00edan haber cambiado.",
      },
      he: {
        userMessage: "\u05de\u05d9\u05d3\u05e2 \u05d4\u05de\u05d5\u05d6\u05d9\u05d0\u05d5\u05df \u05e2\u05e9\u05d5\u05d9 \u05dc\u05d4\u05d9\u05d5\u05ea \u05dc\u05d0 \u05de\u05e2\u05d5\u05d3\u05db\u05df.",
        nextAction: "\u05d4\u05e1\u05d9\u05d5\u05e8 \u05e2\u05d3\u05d9\u05d9\u05df \u05d9\u05e2\u05d1\u05d5\u05d3 \u2014 \u05d7\u05dc\u05e7 \u05de\u05e4\u05e8\u05d8\u05d9 \u05d4\u05ea\u05e2\u05e8\u05d5\u05db\u05d5\u05ea \u05d0\u05d5\u05dc\u05d9 \u05d4\u05e9\u05ea\u05e0\u05d5.",
      },
    }),
  },

  // ── Tour generation ──────────────────────────────────────────────────────

  GENERATION_FAILED: {
    code: "GENERATION_FAILED",
    severity: "critical",
    category: "generation",
    recoverable: true,
    suggestedAction: "retry",
    alternativeActions: ["change_preferences"],
    copy: langRecord({
      en: {
        userMessage: "We couldn\u2019t create your tour.",
        nextAction: "Try again \u2014 this is a temporary problem on our side, not yours.",
      },
      es: {
        userMessage: "No pudimos crear tu tour.",
        nextAction: "Intenta de nuevo \u2014 es un problema temporal de nuestro lado, no tuyo.",
      },
      he: {
        userMessage: "\u05dc\u05d0 \u05d4\u05e6\u05dc\u05d7\u05e0\u05d5 \u05dc\u05d9\u05e6\u05d5\u05e8 \u05d0\u05ea \u05d4\u05e1\u05d9\u05d5\u05e8 \u05e9\u05dc\u05da.",
        nextAction: "\u05e0\u05e1\u05d4 \u05e9\u05d5\u05d1 \u2014 \u05d6\u05d5 \u05ea\u05e7\u05dc\u05d4 \u05d6\u05de\u05e0\u05d9\u05ea \u05d0\u05e6\u05dc\u05e0\u05d5, \u05dc\u05d0 \u05d0\u05e6\u05dc\u05da.",
      },
    }),
  },

  QUALITY_REJECTED: {
    code: "QUALITY_REJECTED",
    severity: "blocking",
    category: "generation",
    recoverable: true,
    suggestedAction: "retry",
    alternativeActions: ["change_preferences"],
    copy: langRecord({
      en: {
        userMessage: "The tour didn\u2019t meet our quality standards.",
        nextAction: "We\u2019re trying again with adjusted settings. You can also change your preferences.",
      },
      es: {
        userMessage: "El tour no cumpli\u00f3 con nuestros est\u00e1ndares de calidad.",
        nextAction: "Estamos reintentando con ajustes. Tambi\u00e9n puedes cambiar tus preferencias.",
      },
      he: {
        userMessage: "\u05d4\u05e1\u05d9\u05d5\u05e8 \u05dc\u05d0 \u05e2\u05de\u05d3 \u05d1\u05e1\u05d8\u05e0\u05d3\u05e8\u05d8\u05d9\u05dd \u05e9\u05dc \u05d4\u05d0\u05d9\u05db\u05d5\u05ea \u05e9\u05dc\u05e0\u05d5.",
        nextAction: "\u05d0\u05e0\u05d7\u05e0\u05d5 \u05de\u05e0\u05e1\u05d9\u05dd \u05e9\u05d5\u05d1 \u05e2\u05dd \u05d4\u05ea\u05d0\u05de\u05d5\u05ea. \u05d0\u05e4\u05e9\u05e8 \u05d2\u05dd \u05dc\u05e9\u05e0\u05d5\u05ea \u05d0\u05ea \u05d4\u05d4\u05e2\u05d3\u05e4\u05d5\u05ea.",
      },
    }),
  },

  THEME_UNAVAILABLE: {
    code: "THEME_UNAVAILABLE",
    severity: "blocking",
    category: "generation",
    recoverable: true,
    suggestedAction: "change_preferences",
    copy: langRecord({
      en: {
        userMessage: "Not enough content for your chosen theme here.",
        nextAction: "Try a different theme, or let us suggest one based on what\u2019s available.",
      },
      es: {
        userMessage: "No hay suficiente contenido para el tema elegido aqu\u00ed.",
        nextAction: "Prueba otro tema, o d\u00e9janos sugerir uno basado en lo disponible.",
      },
      he: {
        userMessage: "\u05d0\u05d9\u05df \u05de\u05e1\u05e4\u05d9\u05e7 \u05ea\u05d5\u05db\u05df \u05dc\u05e0\u05d5\u05e9\u05d0 \u05e9\u05d1\u05d7\u05e8\u05ea \u05db\u05d0\u05df.",
        nextAction: "\u05e0\u05e1\u05d4 \u05e0\u05d5\u05e9\u05d0 \u05d0\u05d7\u05e8, \u05d0\u05d5 \u05ea\u05df \u05dc\u05e0\u05d5 \u05dc\u05d4\u05e6\u05d9\u05e2 \u05dc\u05e4\u05d9 \u05de\u05d4 \u05e9\u05d6\u05de\u05d9\u05df.",
      },
    }),
  },

  STOPS_BELOW_MINIMUM: {
    code: "STOPS_BELOW_MINIMUM",
    severity: "blocking",
    category: "generation",
    recoverable: true,
    suggestedAction: "change_preferences",
    alternativeActions: ["change_museum"],
    copy: langRecord({
      en: {
        userMessage: "We could only find a few stops matching your preferences.",
        nextAction: "Would you like a shorter tour, or should we broaden the criteria?",
      },
      es: {
        userMessage: "Solo encontramos pocas paradas que coinciden con tus preferencias.",
        nextAction: "\u00bfQuieres un tour m\u00e1s corto, o ampliamos los criterios?",
      },
      he: {
        userMessage: "\u05de\u05e6\u05d0\u05e0\u05d5 \u05e8\u05e7 \u05db\u05de\u05d4 \u05ea\u05d7\u05e0\u05d5\u05ea \u05e9\u05de\u05ea\u05d0\u05d9\u05de\u05d5\u05ea \u05dc\u05d4\u05e2\u05d3\u05e4\u05d5\u05ea \u05e9\u05dc\u05da.",
        nextAction: "\u05d4\u05d0\u05dd \u05ea\u05e8\u05e6\u05d4 \u05e1\u05d9\u05d5\u05e8 \u05e7\u05e6\u05e8 \u05d9\u05d5\u05ea\u05e8, \u05d0\u05d5 \u05e9\u05e0\u05e8\u05d7\u05d9\u05d1 \u05d0\u05ea \u05d4\u05e7\u05e8\u05d9\u05d8\u05e8\u05d9\u05d5\u05e0\u05d9\u05dd?",
      },
    }),
  },

  // ── TTS / Voice ──────────────────────────────────────────────────────────

  TTS_UNAVAILABLE: {
    code: "TTS_UNAVAILABLE",
    severity: "blocking",
    category: "voice",
    recoverable: true,
    suggestedAction: "text_mode",
    alternativeActions: ["retry"],
    copy: langRecord({
      en: {
        userMessage: "Voice narration is temporarily unavailable.",
        nextAction: "You can read the tour on screen. We won\u2019t use a robotic fallback \u2014 you deserve better.",
      },
      es: {
        userMessage: "La narraci\u00f3n por voz no est\u00e1 disponible temporalmente.",
        nextAction: "Puedes leer el tour en pantalla. No usaremos una voz rob\u00f3tica \u2014 mereces algo mejor.",
      },
      he: {
        userMessage: "\u05d4\u05e7\u05e8\u05d9\u05d9\u05e0\u05d5\u05ea \u05d4\u05e7\u05d5\u05dc\u05d9\u05ea \u05dc\u05d0 \u05d6\u05de\u05d9\u05e0\u05d4 \u05d6\u05de\u05e0\u05d9\u05ea.",
        nextAction: "\u05d0\u05e4\u05e9\u05e8 \u05dc\u05e7\u05e8\u05d5\u05d0 \u05d0\u05ea \u05d4\u05e1\u05d9\u05d5\u05e8 \u05e2\u05dc \u05d4\u05de\u05e1\u05da. \u05dc\u05d0 \u05e0\u05e9\u05ea\u05de\u05e9 \u05d1\u05e7\u05d5\u05dc \u05e8\u05d5\u05d1\u05d5\u05d8\u05d9 \u2014 \u05de\u05d2\u05d9\u05e2 \u05dc\u05da \u05d9\u05d5\u05ea\u05e8 \u05d8\u05d5\u05d1.",
      },
    }),
  },

  TTS_SYNTHESIS_FAILED: {
    code: "TTS_SYNTHESIS_FAILED",
    severity: "degraded",
    category: "voice",
    recoverable: true,
    suggestedAction: "text_mode",
    alternativeActions: ["retry"],
    copy: langRecord({
      en: {
        userMessage: "Couldn\u2019t generate audio for this section.",
        nextAction: "The text is on screen. Tap to continue \u2014 audio may work for the next stop.",
      },
      es: {
        userMessage: "No se pudo generar el audio para esta secci\u00f3n.",
        nextAction: "El texto est\u00e1 en pantalla. Toca para continuar \u2014 el audio puede funcionar en la pr\u00f3xima parada.",
      },
      he: {
        userMessage: "\u05dc\u05d0 \u05d4\u05e6\u05dc\u05d7\u05e0\u05d5 \u05dc\u05d9\u05e6\u05d5\u05e8 \u05d0\u05d5\u05d3\u05d9\u05d5 \u05dc\u05e7\u05d8\u05e2 \u05d4\u05d6\u05d4.",
        nextAction: "\u05d4\u05d8\u05e7\u05e1\u05d8 \u05e2\u05dc \u05d4\u05de\u05e1\u05da. \u05d4\u05e7\u05e9 \u05dc\u05d4\u05de\u05e9\u05d9\u05da \u2014 \u05d4\u05d0\u05d5\u05d3\u05d9\u05d5 \u05e2\u05e9\u05d5\u05d9 \u05dc\u05e2\u05d1\u05d5\u05d3 \u05d1\u05ea\u05d7\u05e0\u05d4 \u05d4\u05d1\u05d0\u05d4.",
      },
    }),
  },

  TTS_VOICE_MISSING: {
    code: "TTS_VOICE_MISSING",
    severity: "degraded",
    category: "voice",
    recoverable: true,
    suggestedAction: "dismiss",
    copy: langRecord({
      en: {
        userMessage: "Your selected voice isn\u2019t available right now.",
        nextAction: "We\u2019ll use a similar high-quality voice instead.",
      },
      es: {
        userMessage: "La voz seleccionada no est\u00e1 disponible ahora.",
        nextAction: "Usaremos una voz similar de alta calidad.",
      },
      he: {
        userMessage: "\u05d4\u05e7\u05d5\u05dc \u05e9\u05d1\u05d7\u05e8\u05ea \u05dc\u05d0 \u05d6\u05de\u05d9\u05df \u05db\u05e8\u05d2\u05e2.",
        nextAction: "\u05e0\u05e9\u05ea\u05de\u05e9 \u05d1\u05e7\u05d5\u05dc \u05d3\u05d5\u05de\u05d4 \u05d1\u05d0\u05d9\u05db\u05d5\u05ea \u05d2\u05d1\u05d5\u05d4\u05d4.",
      },
    }),
  },

  TTS_QUOTA_EXCEEDED: {
    code: "TTS_QUOTA_EXCEEDED",
    severity: "degraded",
    category: "voice",
    recoverable: true,
    suggestedAction: "text_mode",
    alternativeActions: ["retry_later"],
    copy: langRecord({
      en: {
        userMessage: "We\u2019ve reached our audio limit for the moment.",
        nextAction: "Text is on screen. Audio will resume shortly.",
      },
      es: {
        userMessage: "Hemos alcanzado nuestro l\u00edmite de audio por el momento.",
        nextAction: "El texto est\u00e1 en pantalla. El audio se reanudar\u00e1 pronto.",
      },
      he: {
        userMessage: "\u05d4\u05d2\u05e2\u05e0\u05d5 \u05dc\u05de\u05d2\u05d1\u05dc\u05ea \u05d4\u05d0\u05d5\u05d3\u05d9\u05d5 \u05db\u05e8\u05d2\u05e2.",
        nextAction: "\u05d4\u05d8\u05e7\u05e1\u05d8 \u05e2\u05dc \u05d4\u05de\u05e1\u05da. \u05d4\u05d0\u05d5\u05d3\u05d9\u05d5 \u05d9\u05d7\u05d6\u05d5\u05e8 \u05d1\u05e7\u05e8\u05d5\u05d1.",
      },
    }),
  },

  // ── Rate limiting ────────────────────────────────────────────────────────

  RATE_LIMITED: {
    code: "RATE_LIMITED",
    severity: "degraded",
    category: "rate_limit",
    recoverable: true,
    suggestedAction: "retry_later",
    copy: langRecord({
      en: {
        userMessage: "Too many requests right now.",
        nextAction: "Wait a moment and try again. This limit protects everyone\u2019s experience.",
      },
      es: {
        userMessage: "Demasiadas solicitudes en este momento.",
        nextAction: "Espera un momento y vuelve a intentar. Este l\u00edmite protege la experiencia de todos.",
      },
      he: {
        userMessage: "\u05d9\u05d5\u05ea\u05e8 \u05de\u05d3\u05d9 \u05d1\u05e7\u05e9\u05d5\u05ea \u05db\u05e8\u05d2\u05e2.",
        nextAction: "\u05d7\u05db\u05d4 \u05e8\u05d2\u05e2 \u05d5\u05e0\u05e1\u05d4 \u05e9\u05d5\u05d1. \u05d4\u05de\u05d2\u05d1\u05dc\u05d4 \u05d4\u05d6\u05d5 \u05de\u05d2\u05e0\u05d4 \u05e2\u05dc \u05d4\u05d7\u05d5\u05d5\u05d9\u05d4 \u05e9\u05dc \u05db\u05d5\u05dc\u05dd.",
      },
    }),
  },

  BILLING_LIMIT: {
    code: "BILLING_LIMIT",
    severity: "blocking",
    category: "rate_limit",
    recoverable: false,
    suggestedAction: "contact_support",
    copy: langRecord({
      en: {
        userMessage: "You\u2019ve used all tours for this billing period.",
        nextAction: "Upgrade your plan for more tours, or wait for the next billing period.",
      },
      es: {
        userMessage: "Has usado todos los tours de este per\u00edodo de facturaci\u00f3n.",
        nextAction: "Mejora tu plan para m\u00e1s tours, o espera al pr\u00f3ximo per\u00edodo.",
      },
      he: {
        userMessage: "\u05e0\u05d9\u05e6\u05dc\u05ea \u05d0\u05ea \u05db\u05dc \u05d4\u05e1\u05d9\u05d5\u05e8\u05d9\u05dd \u05dc\u05ea\u05e7\u05d5\u05e4\u05d4 \u05d4\u05d6\u05d5.",
        nextAction: "\u05e9\u05d3\u05e8\u05d2 \u05d0\u05ea \u05d4\u05ea\u05d5\u05db\u05e0\u05d9\u05ea \u05dc\u05e2\u05d5\u05d3 \u05e1\u05d9\u05d5\u05e8\u05d9\u05dd, \u05d0\u05d5 \u05d4\u05de\u05ea\u05df \u05dc\u05ea\u05e7\u05d5\u05e4\u05d4 \u05d4\u05d1\u05d0\u05d4.",
      },
    }),
  },

  VISITOR_CAP: {
    code: "VISITOR_CAP",
    severity: "blocking",
    category: "rate_limit",
    recoverable: false,
    suggestedAction: "contact_support",
    copy: langRecord({
      en: {
        userMessage: "You\u2019ve generated a lot of tours \u2014 that\u2019s impressive!",
        nextAction: "Clear some older tours in your history to create new ones.",
      },
      es: {
        userMessage: "Has generado muchos tours \u2014 \u00a1impresionante!",
        nextAction: "Elimina algunos tours antiguos de tu historial para crear nuevos.",
      },
      he: {
        userMessage: "\u05d9\u05e6\u05e8\u05ea \u05d4\u05de\u05d5\u05df \u05e1\u05d9\u05d5\u05e8\u05d9\u05dd \u2014 \u05de\u05e8\u05e9\u05d9\u05dd!",
        nextAction: "\u05e0\u05e7\u05d4 \u05e1\u05d9\u05d5\u05e8\u05d9\u05dd \u05d9\u05e9\u05e0\u05d9\u05dd \u05de\u05d4\u05d4\u05d9\u05e1\u05d8\u05d5\u05e8\u05d9\u05d4 \u05db\u05d3\u05d9 \u05dc\u05d9\u05e6\u05d5\u05e8 \u05d7\u05d3\u05e9\u05d9\u05dd.",
      },
    }),
  },

  // ── Network / connectivity ───────────────────────────────────────────────

  NETWORK_OFFLINE: {
    code: "NETWORK_OFFLINE",
    severity: "degraded",
    category: "network",
    recoverable: true,
    suggestedAction: "check_connection",
    alternativeActions: ["retry"],
    copy: langRecord({
      en: {
        userMessage: "You\u2019re offline.",
        nextAction: "Museum WiFi can be spotty \u2014 try moving closer to a lobby or window.",
      },
      es: {
        userMessage: "Est\u00e1s sin conexi\u00f3n.",
        nextAction: "El WiFi del museo puede ser inestable \u2014 ac\u00e9rcate al vest\u00edbulo o a una ventana.",
      },
      he: {
        userMessage: "\u05d0\u05d9\u05df \u05d7\u05d9\u05d1\u05d5\u05e8.",
        nextAction: "WiFi \u05d1\u05de\u05d5\u05d6\u05d9\u05d0\u05d5\u05e0\u05d9\u05dd \u05e2\u05dc\u05d5\u05dc \u05dc\u05d4\u05d9\u05d5\u05ea \u05dc\u05d0 \u05d9\u05e6\u05d9\u05d1 \u2014 \u05e0\u05e1\u05d4 \u05dc\u05d4\u05ea\u05e7\u05e8\u05d1 \u05dc\u05dc\u05d5\u05d1\u05d9 \u05d0\u05d5 \u05dc\u05d7\u05dc\u05d5\u05df.",
      },
    }),
  },

  NETWORK_TIMEOUT: {
    code: "NETWORK_TIMEOUT",
    severity: "degraded",
    category: "network",
    recoverable: true,
    suggestedAction: "retry",
    alternativeActions: ["check_connection"],
    copy: langRecord({
      en: {
        userMessage: "The request timed out.",
        nextAction: "This usually means a slow connection. We\u2019re retrying automatically.",
      },
      es: {
        userMessage: "La solicitud expir\u00f3.",
        nextAction: "Esto suele indicar una conexi\u00f3n lenta. Estamos reintentando autom\u00e1ticamente.",
      },
      he: {
        userMessage: "\u05d4\u05d1\u05e7\u05e9\u05d4 \u05e4\u05d2\u05d4 \u05ea\u05d5\u05e7\u05e3.",
        nextAction: "\u05d6\u05d4 \u05d1\u05d3\u05e8\u05da \u05db\u05dc\u05dc \u05d0\u05d5\u05de\u05e8 \u05d7\u05d9\u05d1\u05d5\u05e8 \u05d0\u05d9\u05d8\u05d9. \u05de\u05e0\u05e1\u05d9\u05dd \u05e9\u05d5\u05d1 \u05d0\u05d5\u05d8\u05d5\u05de\u05d8\u05d9\u05ea.",
      },
    }),
  },

  SERVER_ERROR: {
    code: "SERVER_ERROR",
    severity: "degraded",
    category: "network",
    recoverable: true,
    suggestedAction: "retry",
    copy: langRecord({
      en: {
        userMessage: "Our servers are having a moment.",
        nextAction: "Give it a moment and try again. This isn\u2019t anything you did wrong.",
      },
      es: {
        userMessage: "Nuestros servidores est\u00e1n tomando un respiro.",
        nextAction: "Espera un momento y vuelve a intentar. No es culpa tuya.",
      },
      he: {
        userMessage: "\u05d4\u05e9\u05e8\u05ea\u05d9\u05dd \u05e9\u05dc\u05e0\u05d5 \u05dc\u05d5\u05e7\u05d7\u05d9\u05dd \u05e8\u05d2\u05e2.",
        nextAction: "\u05d7\u05db\u05d4 \u05e8\u05d2\u05e2 \u05d5\u05e0\u05e1\u05d4 \u05e9\u05d5\u05d1. \u05d6\u05d4 \u05dc\u05d0 \u05de\u05e9\u05d4\u05d5 \u05e9\u05e2\u05e9\u05d9\u05ea.",
      },
    }),
  },

  // ── Auth / permissions ───────────────────────────────────────────────────

  AUTH_REQUIRED: {
    code: "AUTH_REQUIRED",
    severity: "blocking",
    category: "auth",
    recoverable: true,
    suggestedAction: "sign_in",
    copy: langRecord({
      en: {
        userMessage: "You need to sign in to continue.",
        nextAction: "Sign in to access this feature.",
      },
      es: {
        userMessage: "Necesitas iniciar sesi\u00f3n para continuar.",
        nextAction: "Inicia sesi\u00f3n para acceder a esta funci\u00f3n.",
      },
      he: {
        userMessage: "\u05e6\u05e8\u05d9\u05da \u05dc\u05d4\u05ea\u05d7\u05d1\u05e8 \u05db\u05d3\u05d9 \u05dc\u05d4\u05de\u05e9\u05d9\u05da.",
        nextAction: "\u05d4\u05ea\u05d7\u05d1\u05e8 \u05dc\u05d2\u05d9\u05e9\u05d4 \u05dc\u05ea\u05db\u05d5\u05e0\u05d4 \u05d6\u05d5.",
      },
    }),
  },

  PERMISSION_DENIED: {
    code: "PERMISSION_DENIED",
    severity: "blocking",
    category: "auth",
    recoverable: false,
    suggestedAction: "contact_support",
    copy: langRecord({
      en: {
        userMessage: "You don\u2019t have permission for this.",
        nextAction: "Contact support if you believe this is an error.",
      },
      es: {
        userMessage: "No tienes permiso para esto.",
        nextAction: "Contacta soporte si crees que es un error.",
      },
      he: {
        userMessage: "\u05d0\u05d9\u05df \u05dc\u05da \u05d4\u05e8\u05e9\u05d0\u05d4 \u05dc\u05d6\u05d4.",
        nextAction: "\u05e4\u05e0\u05d4 \u05dc\u05ea\u05de\u05d9\u05db\u05d4 \u05d0\u05dd \u05d0\u05ea\u05d4 \u05d7\u05d5\u05e9\u05d1 \u05e9\u05d6\u05d5 \u05d8\u05e2\u05d5\u05ea.",
      },
    }),
  },

  // ── Validation ───────────────────────────────────────────────────────────

  INVALID_INPUT: {
    code: "INVALID_INPUT",
    severity: "info",
    category: "validation",
    recoverable: true,
    suggestedAction: "dismiss",
    copy: langRecord({
      en: {
        userMessage: "Something in the request wasn\u2019t right.",
        nextAction: "Check your input and try again.",
      },
      es: {
        userMessage: "Algo en la solicitud no estaba correcto.",
        nextAction: "Verifica tu entrada e intenta de nuevo.",
      },
      he: {
        userMessage: "\u05de\u05e9\u05d4\u05d5 \u05d1\u05d1\u05e7\u05e9\u05d4 \u05dc\u05d0 \u05d4\u05d9\u05d4 \u05ea\u05e7\u05d9\u05df.",
        nextAction: "\u05d1\u05d3\u05d5\u05e7 \u05d0\u05ea \u05d4\u05e7\u05dc\u05d8 \u05d5\u05e0\u05e1\u05d4 \u05e9\u05d5\u05d1.",
      },
    }),
  },

  // ── Navigation ───────────────────────────────────────────────────────────

  NAVIGATION_UNAVAILABLE: {
    code: "NAVIGATION_UNAVAILABLE",
    severity: "degraded",
    category: "navigation",
    recoverable: false,
    suggestedAction: "dismiss",
    copy: langRecord({
      en: {
        userMessage: "Turn-by-turn navigation isn\u2019t available for this museum.",
        nextAction: "Use the section hints to find your way. Ask museum staff if you need help.",
      },
      es: {
        userMessage: "La navegaci\u00f3n detallada no est\u00e1 disponible para este museo.",
        nextAction: "Usa las pistas de secci\u00f3n para encontrar tu camino. Pregunta al personal si necesitas ayuda.",
      },
      he: {
        userMessage: "\u05e0\u05d9\u05d5\u05d5\u05d8 \u05de\u05e4\u05d5\u05e8\u05d8 \u05dc\u05d0 \u05d6\u05de\u05d9\u05df \u05dc\u05de\u05d5\u05d6\u05d9\u05d0\u05d5\u05df \u05d4\u05d6\u05d4.",
        nextAction: "\u05d4\u05e9\u05ea\u05de\u05e9 \u05d1\u05e8\u05de\u05d6\u05d9 \u05d4\u05d0\u05d6\u05d5\u05e8 \u05db\u05d3\u05d9 \u05dc\u05de\u05e6\u05d5\u05d0 \u05d0\u05ea \u05d4\u05d3\u05e8\u05da. \u05e9\u05d0\u05dc \u05d0\u05ea \u05d4\u05e6\u05d5\u05d5\u05ea \u05d0\u05dd \u05e6\u05e8\u05d9\u05da.",
      },
    }),
  },

  // ── Catch-all ────────────────────────────────────────────────────────────

  UNKNOWN: {
    code: "UNKNOWN",
    severity: "degraded",
    category: "unknown",
    recoverable: true,
    suggestedAction: "retry",
    copy: langRecord({
      en: {
        userMessage: "Something unexpected happened.",
        nextAction: "Try again. If this keeps happening, restart the app.",
      },
      es: {
        userMessage: "Algo inesperado sucedi\u00f3.",
        nextAction: "Intenta de nuevo. Si sigue pasando, reinicia la app.",
      },
      he: {
        userMessage: "\u05de\u05e9\u05d4\u05d5 \u05dc\u05d0 \u05e6\u05e4\u05d5\u05d9 \u05e7\u05e8\u05d4.",
        nextAction: "\u05e0\u05e1\u05d4 \u05e9\u05d5\u05d1. \u05d0\u05dd \u05d6\u05d4 \u05de\u05de\u05e9\u05d9\u05da \u05dc\u05e7\u05e8\u05d5\u05ea, \u05d4\u05e4\u05e2\u05dc \u05de\u05d7\u05d3\u05e9 \u05d0\u05ea \u05d4\u05d0\u05e4\u05dc\u05d9\u05e7\u05e6\u05d9\u05d4.",
      },
    }),
  },
};

// =============================================================================
// PIPELINE FAILURE CODE → ERROR CONTRACT MAPPING
// =============================================================================

import type { Language } from "../i18n/languages";
import { langRecord } from "../i18n/languages";
import type { FailureCode } from "../pipeline-telemetry";

const FAILURE_TO_CONTRACT: Record<string, ErrorContractCode> = {
  // Middleware
  "MW.AUTH_REQUIRED":             "AUTH_REQUIRED",
  "MW.INSUFFICIENT_ROLE":         "PERMISSION_DENIED",
  "MW.CRON_AUTH_FAILED":          "AUTH_REQUIRED",

  // Museum sync
  "SYNC.MISSING_MUSEUM_ID":       "INVALID_INPUT",
  "SYNC.INVALID_MUSEUM_ID":       "INVALID_INPUT",
  "SYNC.EXTERNAL_SYNC_FAILED":    "MUSEUM_SYNC_FAILED",
  "SYNC.INTERNAL_ERROR":          "SERVER_ERROR",
  "SYNC.STATUS_CHECK_FAILED":     "SERVER_ERROR",

  // Tour generation
  "TOUR_GEN.RATE_LIMITED":         "RATE_LIMITED",
  "TOUR_GEN.BILLING_LIMIT":       "BILLING_LIMIT",
  "TOUR_GEN.VISITOR_CAP":         "VISITOR_CAP",
  "TOUR_GEN.INVALID_MUSEUM_ID":   "INVALID_INPUT",
  "TOUR_GEN.NO_MUSEUM_SELECTED":  "INVALID_INPUT",
  "TOUR_GEN.MUSEUM_NOT_COVERED":  "MUSEUM_UNSUPPORTED",
  "TOUR_GEN.MUSEUM_DATA_UNAVAILABLE": "INSUFFICIENT_DATA",
  "TOUR_GEN.SNAPSHOT_INSUFFICIENT": "SNAPSHOT_INSUFFICIENT",
  "TOUR_GEN.DATA_INSUFFICIENT":   "INSUFFICIENT_DATA",
  "TOUR_GEN.QUALITY_GATE_FAILED": "QUALITY_REJECTED",
  "TOUR_GEN.INTERNAL_ERROR":      "GENERATION_FAILED",

  // TTS routes
  "TTS.RATE_LIMITED":              "RATE_LIMITED",
  "TTS.CHAR_BUDGET_EXCEEDED":     "TTS_QUOTA_EXCEEDED",
  "TTS.MISSING_TEXT":              "INVALID_INPUT",
  "TTS.TEXT_TOO_LONG":             "INVALID_INPUT",
  "TTS.ALL_PROVIDERS_DOWN":        "TTS_UNAVAILABLE",
  "TTS.INTERNAL_ERROR":            "TTS_SYNTHESIS_FAILED",
  "TTS.VOICES_FETCH_FAILED":       "TTS_UNAVAILABLE",

  // Client-side
  "CLIENT.MUSEUM_LIST_FETCH_FAILED": "NETWORK_OFFLINE",
  "CLIENT.MUSEUM_SEARCH_FAILED":    "NETWORK_TIMEOUT",
  "CLIENT.PREFLIGHT_FAILED":        "MUSEUM_SYNC_FAILED",
  "CLIENT.SYNC_FAILED":             "MUSEUM_SYNC_FAILED",
  "CLIENT.GENERATE_FAILED":         "GENERATION_FAILED",
  "CLIENT.NETWORK_OFFLINE":         "NETWORK_OFFLINE",
  "CLIENT.RATE_LIMITED":             "RATE_LIMITED",

  // Visit page
  "VISIT.PLAN_LOAD_FAILED":         "GENERATION_FAILED",
  "VISIT.TOUR_STATE_ERROR":         "GENERATION_FAILED",

  // TTS service (lib)
  "TTS_SVC.NO_NEURAL_AVAILABLE":    "TTS_UNAVAILABLE",
  "TTS_SVC.ALL_SYNTHESIS_FAILED":   "TTS_SYNTHESIS_FAILED",
};

// =============================================================================
// RESOLVER — the main bridge function
// =============================================================================

export interface ResolvedError {
  /** The stable contract code */
  code: ErrorContractCode;
  /** Full contract entry */
  entry: ErrorContractEntry;
  /** Localised user message */
  userMessage: string;
  /** Localised suggested next action */
  nextAction: string;
  /** Primary UI action */
  suggestedAction: UIAction;
  /** All available UI actions (primary + alternatives) */
  allActions: UIAction[];
  /** The original pipeline failure code that was resolved, if any */
  originalFailureCode?: string;
}

/**
 * Resolve a pipeline FailureCode into a full user-facing error contract.
 * Falls back to UNKNOWN if the code is unrecognized.
 */
export function resolveFailure(
  failureCode: FailureCode | string,
  language: ContractLanguage = "en",
): ResolvedError {
  const contractCode = FAILURE_TO_CONTRACT[failureCode] || "UNKNOWN";
  return resolveError(contractCode, language, failureCode);
}

/**
 * Resolve a contract ErrorContractCode directly (for client-side errors
 * that don't come through the pipeline).
 */
export function resolveError(
  code: ErrorContractCode,
  language: ContractLanguage = "en",
  originalFailureCode?: string,
): ResolvedError {
  const entry = ERROR_CONTRACT[code] || ERROR_CONTRACT.UNKNOWN;
  const lang = language in entry.copy ? language : "en";
  const copy = entry.copy[lang];

  return {
    code: entry.code,
    entry,
    userMessage: copy.userMessage,
    nextAction: copy.nextAction,
    suggestedAction: entry.suggestedAction,
    allActions: [entry.suggestedAction, ...(entry.alternativeActions || [])],
    ...(originalFailureCode ? { originalFailureCode } : {}),
  };
}

// =============================================================================
// HELPERS
// =============================================================================

/**
 * Check whether a given pipeline FailureCode maps to a known contract entry
 * (vs. falling through to UNKNOWN).
 */
export function isKnownFailure(failureCode: string): boolean {
  return failureCode in FAILURE_TO_CONTRACT;
}

/**
 * Get all contract codes for a given category.
 */
export function getCodesByCategory(category: ErrorCategory): ErrorContractCode[] {
  return Object.values(ERROR_CONTRACT)
    .filter((e) => e.category === category)
    .map((e) => e.code);
}

/**
 * Get all contract codes by severity.
 */
export function getCodesBySeverity(severity: ContractSeverity): ErrorContractCode[] {
  return Object.values(ERROR_CONTRACT)
    .filter((e) => e.severity === severity)
    .map((e) => e.code);
}
