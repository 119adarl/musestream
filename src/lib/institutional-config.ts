/**
 * =============================================================================
 * INSTITUTIONAL CONFIGURATION
 * =============================================================================
 *
 * Museum-facing control system. Allows institutions to configure:
 *
 *   1. Brand personality (tone, formality, taboo topics, naming conventions)
 *   2. Content policies (contested objects, sensitivity level, availability feed)
 *   3. Sharing ethics (no nudging in sacred spaces, privacy defaults, museum controls)
 *   4. Scholarly mode (extended context, historiography, explicit uncertainty)
 *   5. Correction pipeline (stop-level issue reporting, moderation)
 *   6. Special exhibit tours (limited-data generation with explicit caveats)
 *
 * CRITICAL DESIGN RULE:
 *   Museum brand configuration MUST NOT be used to suppress factual information
 *   or mislead visitors about provenance, authorship, or acquisition history.
 *   Brand control governs TONE and PRESENTATION, never truth.
 *
 * This module is consumed by the tour generation API, the visit page,
 * and the sharing flows.
 */

import type { Language, FullLanguageRecord } from "./i18n/languages";
import { langRecord, getLocalizedTemplate, langRecordMap } from "./i18n/languages";
import type { SensitivityLevel } from "./cultural-sensitivity";

// =============================================================================
// MUSEUM BRAND PROFILE
// =============================================================================

export type MuseumTone = "warm" | "formal" | "scholarly" | "conversational";
export type FormalityLevel = "casual" | "standard" | "elevated" | "academic";

export interface MuseumBrandProfile {
  /** Unique museum identifier */
  museumId: string;
  /** Display name for attribution */
  displayName: string;
  /** Preferred tone for narration */
  tone: MuseumTone;
  /** Formality level */
  formality: FormalityLevel;
  /** Taboo topics — subjects the museum does not want mentioned */
  tabooTopics: string[];
  /** Preferred naming conventions (e.g., "Indigenous Australian art" not "Aboriginal art") */
  namingConventions: Record<string, string>;
  /** Sensitivity level for contested objects */
  contestedObjectPolicy: SensitivityLevel;
  /** Whether the museum provides a daily availability feed */
  hasAvailabilityFeed: boolean;
  /** URL for the availability feed (if any) */
  availabilityFeedUrl?: string;
  /** Spaces where sharing should be suppressed (e.g., memorial halls, sacred galleries) */
  noShareZones: string[];
  /** Whether to include provenance/acquisition context by default */
  includeProvenanceByDefault: boolean;
  /** Custom AI disclaimer override (must still convey "I am AI, not museum staff") */
  customAiDisclaimer?: FullLanguageRecord<string>;
}

export const DEFAULT_BRAND_PROFILE: MuseumBrandProfile = langRecordMap({
  museumId: "",
  displayName: "",
  tone: "warm",
  formality: "standard",
  tabooTopics: [],
  namingConventions: {},
  contestedObjectPolicy: "standard",
  hasAvailabilityFeed: false,
  noShareZones: [],
  includeProvenanceByDefault: true,
});

// =============================================================================
// SCHOLARLY MODE
// =============================================================================

export interface ScholarlyModeConfig {
  /** Enable extended narration with historiography */
  enabled: boolean;
  /** Include competing interpretations when available */
  includeCompetingInterpretations: boolean;
  /** Explicit uncertainty hedging (always-on in scholarly mode) */
  explicitUncertainty: boolean;
  /** Show confidence scores to the visitor */
  showConfidenceScores: boolean;
  /** Include source citations inline */
  inlineCitations: boolean;
  /** Target narration length multiplier (e.g., 1.5 = 50% longer) */
  narrationLengthMultiplier: number;
}

export const DEFAULT_SCHOLARLY_CONFIG: ScholarlyModeConfig = {
  enabled: false,
  includeCompetingInterpretations: false,
  explicitUncertainty: true,
  showConfidenceScores: false,
  inlineCitations: false,
  narrationLengthMultiplier: 1.0,
};

export const SCHOLARLY_MODE: ScholarlyModeConfig = {
  enabled: true,
  includeCompetingInterpretations: true,
  explicitUncertainty: true,
  showConfidenceScores: true,
  inlineCitations: true,
  narrationLengthMultiplier: 1.6,
};

// =============================================================================
// STOP-LEVEL ISSUE REPORTING (Correction Pipeline)
// =============================================================================

export type IssueCategory =
  | "factual-error"        // Wrong date, attribution, description
  | "misleading-tone"      // Guide sounds like it speaks for the museum
  | "cultural-insensitivity" // Disrespectful to a culture or community
  | "outdated-info"        // Info is no longer current
  | "missing-context"      // Important context was omitted
  | "technical-issue"      // Audio glitch, wrong stop, etc.
  | "other";

export interface StopIssueReport {
  /** Unique report ID */
  id: string;
  /** Stop that the issue refers to */
  stopId: string;
  stopTitle: string;
  /** Museum ID */
  museumId: string;
  /** Issue category */
  category: IssueCategory;
  /** Free-text description from the reporter */
  description: string;
  /** Reporter role: visitor or staff */
  reporterRole: "visitor" | "museum-staff";
  /** Visitor language at time of report */
  language: Language;
  /** Timestamp */
  timestamp: Date;
  /** Status in the moderation pipeline */
  status: "pending" | "reviewed" | "accepted" | "rejected";
  /** Staff resolution note */
  resolutionNote?: string;
  /** Corrected content (when accepted) */
  correctedContent?: string;
}

// Localised labels for issue reporting UI
export const ISSUE_REPORT_LABELS: Record<string, {
  title: string;
  desc: string;
  categoryLabel: string;
  categories: Record<IssueCategory, string>;
  descPlaceholder: string;
  submit: string;
  thanks: string;
}> = {
  en: {
    title: "Report an issue with this stop",
    desc: "Help us improve. Your feedback goes to our content team.",
    categoryLabel: "What kind of issue?",
    categories: {
      "factual-error": "Factual error",
      "misleading-tone": "Misleading tone",
      "cultural-insensitivity": "Cultural concern",
      "outdated-info": "Outdated information",
      "missing-context": "Missing context",
      "technical-issue": "Technical issue",
      "other": "Other",
    },
    descPlaceholder: "Describe what\u2019s wrong or what should change\u2026",
    submit: "Submit report",
    thanks: "Thank you. We take every report seriously.",
  },
  es: {
    title: "Reportar un problema con esta parada",
    desc: "Ay\u00fadanos a mejorar. Tu comentario llega a nuestro equipo de contenido.",
    categoryLabel: "\u00bfQu\u00e9 tipo de problema?",
    categories: {
      "factual-error": "Error factual",
      "misleading-tone": "Tono enga\u00f1oso",
      "cultural-insensitivity": "Sensibilidad cultural",
      "outdated-info": "Informaci\u00f3n desactualizada",
      "missing-context": "Contexto faltante",
      "technical-issue": "Problema t\u00e9cnico",
      "other": "Otro",
    },
    descPlaceholder: "Describe qu\u00e9 est\u00e1 mal o qu\u00e9 deber\u00eda cambiar\u2026",
    submit: "Enviar reporte",
    thanks: "Gracias. Tomamos cada reporte en serio.",
  },
  he: {
    title: "\u05d3\u05d5\u05d5\u05d7 \u05e2\u05dc \u05d1\u05e2\u05d9\u05d4 \u05d1\u05ea\u05d7\u05e0\u05d4 \u05d6\u05d5",
    desc: "\u05e2\u05d6\u05e8\u05d5 \u05dc\u05e0\u05d5 \u05dc\u05d4\u05e9\u05ea\u05e4\u05e8. \u05d4\u05de\u05e9\u05d5\u05d1 \u05e9\u05dc\u05da \u05de\u05d2\u05d9\u05e2 \u05dc\u05e6\u05d5\u05d5\u05ea \u05d4\u05ea\u05d5\u05db\u05df \u05e9\u05dc\u05e0\u05d5.",
    categoryLabel: "\u05d0\u05d9\u05d6\u05d4 \u05e1\u05d5\u05d2 \u05d1\u05e2\u05d9\u05d4?",
    categories: {
      "factual-error": "\u05e9\u05d2\u05d9\u05d0\u05d4 \u05e2\u05d5\u05d1\u05d3\u05ea\u05d9\u05ea",
      "misleading-tone": "\u05d8\u05d5\u05df \u05de\u05d8\u05e2\u05d4",
      "cultural-insensitivity": "\u05e8\u05d2\u05d9\u05e9\u05d5\u05ea \u05ea\u05e8\u05d1\u05d5\u05ea\u05d9\u05ea",
      "outdated-info": "\u05de\u05d9\u05d3\u05e2 \u05dc\u05d0 \u05e2\u05d3\u05db\u05e0\u05d9",
      "missing-context": "\u05d4\u05e7\u05e9\u05e8 \u05d7\u05e1\u05e8",
      "technical-issue": "\u05d1\u05e2\u05d9\u05d4 \u05d8\u05db\u05e0\u05d9\u05ea",
      "other": "\u05d0\u05d7\u05e8",
    },
    descPlaceholder: "\u05ea\u05d0\u05e8 \u05de\u05d4 \u05dc\u05d0 \u05d1\u05e1\u05d3\u05e8 \u05d0\u05d5 \u05de\u05d4 \u05e6\u05e8\u05d9\u05da \u05dc\u05d4\u05e9\u05ea\u05e0\u05d5\u05ea\u2026",
    submit: "\u05e9\u05dc\u05d7 \u05d3\u05d9\u05d5\u05d5\u05d7",
    thanks: "\u05ea\u05d5\u05d3\u05d4. \u05d0\u05e0\u05d7\u05e0\u05d5 \u05de\u05ea\u05d9\u05d9\u05d7\u05e1\u05d9\u05dd \u05dc\u05db\u05dc \u05d3\u05d9\u05d5\u05d5\u05d7 \u05d1\u05e8\u05e6\u05d9\u05e0\u05d5\u05ea.",
  },
};

// =============================================================================
// PROVENANCE SCORING POLICY
// =============================================================================

/**
 * Policy for how to handle content based on provenance confidence.
 *
 * HIGH (>= 0.8): Full factual narration allowed.
 * MEDIUM (0.5–0.79): Hedged narration — "Based on available records…"
 * LOW (< 0.5): Observation-first mode — describe what we SEE + pose questions.
 *              No factual claims. "What we can observe is… / Scholars debate…"
 */
export type ProvenancePolicy = "full" | "hedged" | "observation-first";

export function getProvenancePolicy(confidenceScore: number): ProvenancePolicy {
  if (confidenceScore >= 0.8) return "full";
  if (confidenceScore >= 0.5) return "hedged";
  return "observation-first";
}

/** Observation-first intro phrases per language */
export const OBSERVATION_FIRST_INTROS: FullLanguageRecord<string[]> = langRecord({
  en: [
    "Let me describe what we can see here.",
    "I don\u2019t have confirmed details about this piece, so let me share what\u2019s visible.",
    "Here\u2019s what stands out about this work \u2014 I\u2019ll note where I\u2019m less certain.",
  ],
  es: [
    "D\u00e9jenme describir lo que podemos ver aqu\u00ed.",
    "No tengo detalles confirmados sobre esta pieza, as\u00ed que les cuento lo que es visible.",
    "Esto es lo que destaca de esta obra \u2014 indicar\u00e9 d\u00f3nde tengo menos certeza.",
  ],
  he: [
    "\u05d1\u05d5\u05d0\u05d5 \u05d0\u05ea\u05d0\u05e8 \u05de\u05d4 \u05e9\u05d0\u05e4\u05e9\u05e8 \u05dc\u05e8\u05d0\u05d5\u05ea \u05db\u05d0\u05df.",
    "\u05d0\u05d9\u05df \u05dc\u05d9 \u05e4\u05e8\u05d8\u05d9\u05dd \u05de\u05d0\u05d5\u05e9\u05e8\u05d9\u05dd \u05e2\u05dc \u05d4\u05d9\u05e6\u05d9\u05e8\u05d4 \u05d4\u05d6\u05d5, \u05d0\u05d6 \u05d0\u05e1\u05e4\u05e8 \u05de\u05d4 \u05e0\u05e8\u05d0\u05d4.",
    "\u05d4\u05e0\u05d4 \u05de\u05d4 \u05d1\u05d5\u05dc\u05d8 \u05d1\u05d9\u05e6\u05d9\u05e8\u05d4 \u05d4\u05d6\u05d5 \u2014 \u05d0\u05e6\u05d9\u05d9\u05df \u05d0\u05d9\u05e4\u05d4 \u05d0\u05e0\u05d9 \u05e4\u05d7\u05d5\u05ea \u05d1\u05d8\u05d5\u05d7.",
  ],
});

// =============================================================================
// EXHIBIT AVAILABILITY
// =============================================================================

export interface AvailabilityStatus {
  /** Whether the artwork is known to be on display */
  onDisplay: "confirmed" | "likely" | "unknown" | "off-display";
  /** Optional reason if off-display */
  reason?: string;
  /** Last checked timestamp */
  lastChecked?: Date;
}

/** Copy for availability uncertainty */
export const AVAILABILITY_COPY: Record<string, {
  unknown: string;
  offDisplay: string;
  checkWithStaff: string;
}> = {
  en: {
    unknown: "I can\u2019t confirm whether this is on view today. Some works travel or rotate.",
    offDisplay: "This may not be on view right now. It could be on loan or in conservation.",
    checkWithStaff: "If you don\u2019t see it, ask a staff member \u2014 they\u2019ll know.",
  },
  es: {
    unknown: "No puedo confirmar si est\u00e1 en exhibici\u00f3n hoy. Algunas obras viajan o rotan.",
    offDisplay: "Es posible que no est\u00e9 en exhibici\u00f3n ahora. Podr\u00eda estar en pr\u00e9stamo o en conservaci\u00f3n.",
    checkWithStaff: "Si no la ves, pregunta al personal \u2014 ellos sabr\u00e1n.",
  },
  he: {
    unknown: "\u05d0\u05e0\u05d9 \u05dc\u05d0 \u05d9\u05db\u05d5\u05dc \u05dc\u05d0\u05e9\u05e8 \u05e9\u05d6\u05d4 \u05de\u05d5\u05e6\u05d2 \u05d4\u05d9\u05d5\u05dd. \u05d7\u05dc\u05e7 \u05de\u05d4\u05d9\u05e6\u05d9\u05e8\u05d5\u05ea \u05e0\u05d5\u05e1\u05e2\u05d5\u05ea \u05d0\u05d5 \u05de\u05d5\u05d7\u05dc\u05e4\u05d5\u05ea.",
    offDisplay: "\u05d9\u05d9\u05ea\u05db\u05df \u05e9\u05d6\u05d4 \u05dc\u05d0 \u05de\u05d5\u05e6\u05d2 \u05db\u05e8\u05d2\u05e2. \u05d9\u05db\u05d5\u05dc \u05dc\u05d4\u05d9\u05d5\u05ea \u05d1\u05d4\u05e9\u05d0\u05dc\u05d4 \u05d0\u05d5 \u05d1\u05e9\u05d9\u05de\u05d5\u05e8.",
    checkWithStaff: "\u05d0\u05dd \u05dc\u05d0 \u05e8\u05d5\u05d0\u05d9\u05dd \u05d0\u05ea \u05d6\u05d4, \u05e9\u05d0\u05dc\u05d5 \u05d0\u05d9\u05e9 \u05e6\u05d5\u05d5\u05ea \u2014 \u05d4\u05dd \u05d9\u05d9\u05d3\u05e2\u05d5.",
  },
};

// =============================================================================
// SHARING ETHICS
// =============================================================================

export interface ShareEthicsConfig {
  /** Default privacy-first: don't include location data */
  includeLocationData: boolean;
  /** Don't nudge sharing in these zones */
  suppressSharePromptZones: string[];
  /** Require explicit opt-in for sharing */
  requireOptIn: boolean;
  /** Strip identifying metadata from shared images */
  stripImageMetadata: boolean;
  /** Museum can disable sharing entirely */
  sharingDisabled: boolean;
}

export const DEFAULT_SHARE_ETHICS: ShareEthicsConfig = {
  includeLocationData: false,
  suppressSharePromptZones: [],
  requireOptIn: false,
  stripImageMetadata: true,
  sharingDisabled: false,
};

// =============================================================================
// SPECIAL EXHIBIT (LIMITED DATA) TOURS
// =============================================================================

/** Quality gate adaptation for special/limited-data exhibits */
export const SPECIAL_EXHIBIT_CAVEATS: FullLanguageRecord<{
  intro: string;
  limitation: string;
  encouragement: string;
}> = langRecord({
  en: {
    intro: "This is a special exhibit tour. I have limited information about some of these works.",
    limitation: "Where I\u2019m less certain, I\u2019ll describe what I see and invite you to look closely rather than making claims.",
    encouragement: "The exhibit labels and staff are your best resource for the newest works.",
  },
  es: {
    intro: "Esta es una visita a una exposici\u00f3n especial. Tengo informaci\u00f3n limitada sobre algunas de estas obras.",
    limitation: "Cuando tenga menos certeza, describir\u00e9 lo que veo e invitar\u00e9 a mirar de cerca en lugar de hacer afirmaciones.",
    encouragement: "Las etiquetas de la exposici\u00f3n y el personal son tu mejor recurso para las obras m\u00e1s nuevas.",
  },
  he: {
    intro: "\u05d6\u05d5 \u05ea\u05e2\u05e8\u05d5\u05db\u05ea \u05ea\u05e2\u05e8\u05d5\u05db\u05d4 \u05de\u05d9\u05d5\u05d7\u05d3\u05ea. \u05d9\u05e9 \u05dc\u05d9 \u05de\u05d9\u05d3\u05e2 \u05de\u05d5\u05d2\u05d1\u05dc \u05e2\u05dc \u05d7\u05dc\u05e7 \u05de\u05d4\u05d9\u05e6\u05d9\u05e8\u05d5\u05ea.",
    limitation: "\u05db\u05e9\u05d0\u05e0\u05d9 \u05e4\u05d7\u05d5\u05ea \u05d1\u05d8\u05d5\u05d7, \u05d0\u05ea\u05d0\u05e8 \u05de\u05d4 \u05e9\u05d0\u05e0\u05d9 \u05e8\u05d5\u05d0\u05d4 \u05d5\u05d0\u05d6\u05de\u05d9\u05df \u05dc\u05d4\u05ea\u05d1\u05d5\u05e0\u05df \u05de\u05e7\u05e8\u05d5\u05d1 \u05d1\u05de\u05e7\u05d5\u05dd \u05dc\u05d4\u05e6\u05d4\u05d9\u05e8.",
    encouragement: "\u05d4\u05e9\u05dc\u05d8\u05d9\u05dd \u05e9\u05dc \u05d4\u05ea\u05e2\u05e8\u05d5\u05db\u05d4 \u05d5\u05d4\u05e6\u05d5\u05d5\u05ea \u05d4\u05dd \u05d4\u05de\u05e7\u05d5\u05e8 \u05d4\u05d8\u05d5\u05d1 \u05d1\u05d9\u05d5\u05ea\u05e8 \u05dc\u05d9\u05e6\u05d9\u05e8\u05d5\u05ea \u05d4\u05d7\u05d3\u05e9\u05d5\u05ea.",
  },
});

// =============================================================================
// RESEARCHER-GRADE SESSION EXPORT
// =============================================================================

export interface SessionExport {
  /** Export format version */
  version: "1.0";
  /** Export timestamp */
  exportedAt: Date;
  /** Museum info */
  museum: { id: string; name: string };
  /** Tour metadata (no PII) */
  tour: {
    language: Language;
    duration: number;
    vibe: string;
    socialMode: string;
    generatedAt: Date;
  };
  /** Stops visited with scholarly metadata */
  stops: Array<{
    title: string;
    section: string;
    /** Provenance confidence (0-1) */
    confidenceScore: number;
    /** Data source tier */
    sourceTier: "api-verified" | "curated" | "general";
    /** Whether cultural sensitivity context was shown */
    culturalContextShown: boolean;
    /** Time spent at this stop (seconds) */
    timeSpent: number;
    /** Questions asked at this stop */
    questions: Array<{
      text: string;
      /** Was the answer grounded in verified data? */
      grounded: boolean;
      /** Confidence of the answer */
      confidence: number;
    }>;
    /** Feedback rating (if given) */
    rating?: "loved" | "meh" | "skip";
  }>;
  /** Privacy notice */
  privacyNotice: string;
}

/** Generate privacy notice for exports */
export function getExportPrivacyNotice(language: Language): string {
  const notices: FullLanguageRecord<string> = langRecord({
    en: "This export contains no personally identifiable information. It is intended for educational and research use only. Do not redistribute without appropriate context.",
    es: "Esta exportaci\u00f3n no contiene informaci\u00f3n de identificaci\u00f3n personal. Est\u00e1 destinada \u00fanicamente para uso educativo y de investigaci\u00f3n. No redistribuir sin el contexto apropiado.",
    he: "\u05d9\u05d9\u05e6\u05d5\u05d0 \u05d6\u05d4 \u05d0\u05d9\u05e0\u05d5 \u05de\u05db\u05d9\u05dc \u05de\u05d9\u05d3\u05e2 \u05de\u05d6\u05d4\u05d4 \u05d0\u05d9\u05e9\u05d9. \u05d4\u05d5\u05d0 \u05de\u05d9\u05d5\u05e2\u05d3 \u05dc\u05e9\u05d9\u05de\u05d5\u05e9 \u05d7\u05d9\u05e0\u05d5\u05db\u05d9 \u05d5\u05de\u05d7\u05e7\u05e8\u05d9 \u05d1\u05dc\u05d1\u05d3. \u05d0\u05d9\u05df \u05dc\u05d4\u05e4\u05d9\u05e5 \u05dc\u05dc\u05d0 \u05d4\u05e7\u05e9\u05e8 \u05de\u05ea\u05d0\u05d9\u05dd.",
  });
  return notices[language] ?? notices.en;
}

// =============================================================================
// ACCESSIBILITY & INCLUSION
// =============================================================================

export interface AccessibilityProfile {
  /** Neurodiversity: reduce sudden sounds, add transition warnings */
  neurodiversityFriendly: boolean;
  /** Hearing impairment: always show captions, larger text */
  hearingImpairment: boolean;
  /** Language learner: slower pace, simpler vocabulary, key terms defined */
  languageLearner: boolean;
  /** Low vision: high contrast, larger controls */
  lowVision: boolean;
  /** Motor impairment: larger tap targets, fewer gestures */
  motorImpairment: boolean;
}

export const DEFAULT_ACCESSIBILITY: AccessibilityProfile = {
  neurodiversityFriendly: false,
  hearingImpairment: false,
  languageLearner: false,
  lowVision: false,
  motorImpairment: false,
};

// =============================================================================
// INSTITUTIONAL DIGNITY — WORD AUDIT LIST
// =============================================================================

/**
 * Words/phrases that should NOT appear in institutional-grade narration.
 * Each entry maps a problematic phrase to an approved replacement.
 *
 * These are checked in the tour generation pipeline and in share text.
 * The goal is "top-tier museum dignity" — not censorship, but professionalism.
 */
export const DIGNITY_REPLACEMENTS: Array<{ pattern: RegExp; replacement: string; note: string }> = [
  // Slang / casual
  { pattern: /\bMeh\b/gi, replacement: "It was okay", note: "Slang — not suitable for institutional copy" },
  { pattern: /\bawesome\b/gi, replacement: "remarkable", note: "Too casual for institutional tone" },
  { pattern: /\bcool\b/gi, replacement: "notable", note: "Informal — replace with neutral descriptor" },
  { pattern: /\bmind-blowing\b/gi, replacement: "extraordinary", note: "Hyperbolic" },
  { pattern: /\binsane\b/gi, replacement: "extraordinary", note: "Ableist + casual" },
  { pattern: /\bcrazy\b/gi, replacement: "remarkable", note: "Ableist + casual" },
  { pattern: /\bsuper \b/gi, replacement: "very ", note: "Too colloquial" },
  { pattern: /\bOMG\b/gi, replacement: "", note: "Internet slang" },
  { pattern: /\bwow\b/gi, replacement: "", note: "Filler — remove or rephrase" },
  // Implied authority
  { pattern: /\bCurators believe\b/gi, replacement: "Art historians suggest", note: "Impersonates museum staff" },
  { pattern: /\bThe museum says\b/gi, replacement: "According to published records,", note: "We don't speak for the museum" },
  { pattern: /\bMuseum experts\b/gi, replacement: "Scholars", note: "We don't represent museum staff" },
  // Overly promotional sharing
  { pattern: /\bShare this with everyone\b/gi, replacement: "Save this for later", note: "Too pushy" },
  { pattern: /\bPost this\b/gi, replacement: "Save this memory", note: "Don't nudge posting" },
  { pattern: /\bGo viral\b/gi, replacement: "", note: "Entirely inappropriate" },
];

/**
 * Apply dignity audit to a string.
 * Returns the cleaned string + a list of replacements made.
 */
export function applyDignityAudit(text: string): { cleaned: string; replacements: string[] } {
  let cleaned = text;
  const replacements: string[] = [];

  for (const rule of DIGNITY_REPLACEMENTS) {
    if (rule.pattern.test(cleaned)) {
      replacements.push(`"${cleaned.match(rule.pattern)?.[0]}" → "${rule.replacement}" (${rule.note})`);
      cleaned = cleaned.replace(rule.pattern, rule.replacement);
    }
  }

  return { cleaned, replacements };
}
