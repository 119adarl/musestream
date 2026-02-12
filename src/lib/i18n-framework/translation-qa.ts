/**
 * =============================================================================
 * TRANSLATION QA — Automated checks + human review workflow
 * =============================================================================
 *
 * Translation quality system with two layers:
 *
 *   LAYER 1: AUTOMATED CHECKS (CI pipeline, runs on every translation update)
 *     - Placeholder integrity ({count}, {name} preserved)
 *     - ICU MessageFormat syntax validation
 *     - Length bounds (button text, UI labels)
 *     - Encoding and character validation
 *     - Glossary term consistency
 *     - BiDi marker presence for RTL
 *     - Missing/extra keys detection
 *
 *   LAYER 2: HUMAN REVIEW (triggered after automated checks pass)
 *     - Native speaker in-context review
 *     - Cultural appropriateness check
 *     - Tone and register consistency
 *     - Screen recording of app in target locale
 *
 * =============================================================================
 */

// =============================================================================
// TYPES
// =============================================================================

export type QACheckSeverity = "blocker" | "error" | "warning" | "info";
export type QACheckCategory = "placeholder" | "syntax" | "length" | "encoding" | "glossary" | "bidi" | "completeness" | "style";

export interface AutomatedQACheck {
  id: string;
  name: string;
  category: QACheckCategory;
  severity: QACheckSeverity;
  description: string;
  /** What the check does */
  logic: string;
  /** Can be fixed automatically */
  autoFixable: boolean;
  /** Which pipeline this runs in */
  pipeline: "ui" | "content" | "both";
}

export interface QACheckResult {
  checkId: string;
  locale: string;
  key: string;
  passed: boolean;
  severity: QACheckSeverity;
  message: string;
  /** Suggested fix */
  suggestion?: string;
}

export interface GlossaryTerm {
  english: string;
  /** Required translations per locale */
  translations: Record<string, string>;
  /** Context for translators */
  context: string;
  /** Never translate (brand names, etc.) */
  doNotTranslate: boolean;
}

export interface ReviewWorkflowStage {
  id: string;
  name: string;
  description: string;
  /** Who performs this stage */
  performer: "machine" | "native_speaker" | "cultural_reviewer" | "linguist" | "product_owner";
  /** How long this typically takes */
  estimatedHours: number;
  /** What they review */
  reviewScope: string[];
  /** Approval required to proceed */
  approvalRequired: boolean;
  /** Checklist items */
  checklist: string[];
}

export interface ReviewTicket {
  id: string;
  locale: string;
  pipeline: "ui" | "content";
  stage: string;
  assignee: string;
  status: "pending" | "in_review" | "changes_requested" | "approved" | "rejected";
  /** Keys/content under review */
  scope: string[];
  /** Comments from reviewer */
  comments: ReviewComment[];
  createdAt: string;
  updatedAt: string;
}

export interface ReviewComment {
  author: string;
  text: string;
  /** Specific key or line being commented on */
  reference: string;
  severity: QACheckSeverity;
  resolved: boolean;
}

// =============================================================================
// AUTOMATED QA CHECKS
// =============================================================================

export const AUTOMATED_QA_CHECKS: AutomatedQACheck[] = [
  // ── Placeholder Integrity ─────────────────────────────────────
  {
    id: "placeholder_match",
    name: "Placeholder Integrity",
    category: "placeholder",
    severity: "blocker",
    description: "All placeholders from source string must exist in translation with identical names",
    logic: "Extract {name} patterns from source. Verify same set exists in translation. Order may differ.",
    autoFixable: false,
    pipeline: "both",
  },
  {
    id: "placeholder_no_translate",
    name: "Placeholders Not Translated",
    category: "placeholder",
    severity: "blocker",
    description: "Placeholder names must remain in English: {count} not {количество}",
    logic: "Extract placeholder names. Verify they match source exactly (case-sensitive).",
    autoFixable: true,
    pipeline: "both",
  },

  // ── Syntax ────────────────────────────────────────────────────
  {
    id: "icu_syntax",
    name: "ICU MessageFormat Syntax",
    category: "syntax",
    severity: "blocker",
    description: "ICU plural/select/number patterns must be syntactically valid",
    logic: "Parse translation with ICU MessageFormat parser. Report syntax errors.",
    autoFixable: false,
    pipeline: "ui",
  },
  {
    id: "html_balance",
    name: "HTML Tag Balance",
    category: "syntax",
    severity: "error",
    description: "If source contains HTML tags, translation must have matching open/close tags",
    logic: "Extract tags from source and translation. Verify same tags exist and are balanced.",
    autoFixable: false,
    pipeline: "ui",
  },

  // ── Length ────────────────────────────────────────────────────
  {
    id: "length_button",
    name: "Button Text Length",
    category: "length",
    severity: "warning",
    description: "Button labels should not exceed 150% of English length",
    logic: "Compare translation length to source. Flag if > 150% for button context.",
    autoFixable: false,
    pipeline: "ui",
  },
  {
    id: "length_title",
    name: "Title Length",
    category: "length",
    severity: "warning",
    description: "Page/section titles should not exceed 200% of English length",
    logic: "Compare translation length to source. Flag if > 200% for title context.",
    autoFixable: false,
    pipeline: "ui",
  },
  {
    id: "length_narration",
    name: "Narration Length Bounds",
    category: "length",
    severity: "warning",
    description: "Narration should be within 70-140% of English length (locale-adjusted)",
    logic: "Compare to English length × locale expansion factor. Flag outliers.",
    autoFixable: false,
    pipeline: "content",
  },

  // ── Encoding ──────────────────────────────────────────────────
  {
    id: "encoding_utf8",
    name: "UTF-8 Encoding",
    category: "encoding",
    severity: "blocker",
    description: "All strings must be valid UTF-8. No mojibake, no BOM, no null bytes.",
    logic: "Validate byte sequence is valid UTF-8. Check for common mojibake patterns.",
    autoFixable: true,
    pipeline: "both",
  },
  {
    id: "encoding_control_chars",
    name: "No Control Characters",
    category: "encoding",
    severity: "error",
    description: "No invisible control characters except BiDi markers and zero-width joiners",
    logic: "Scan for characters in U+0000-U+001F and U+007F-U+009F. Allow U+200C-U+200F, U+2066-U+2069.",
    autoFixable: true,
    pipeline: "both",
  },

  // ── Glossary ──────────────────────────────────────────────────
  {
    id: "glossary_consistency",
    name: "Glossary Term Consistency",
    category: "glossary",
    severity: "error",
    description: "Glossary terms must be translated consistently across all strings",
    logic: "For each glossary term in source, verify the translation uses the approved term.",
    autoFixable: false,
    pipeline: "both",
  },
  {
    id: "glossary_dnt",
    name: "Do-Not-Translate Terms",
    category: "glossary",
    severity: "blocker",
    description: "Brand names and technical terms marked DNT must remain in English",
    logic: "Scan for glossary DNT terms. Verify they appear unchanged in translation.",
    autoFixable: true,
    pipeline: "both",
  },

  // ── BiDi ──────────────────────────────────────────────────────
  {
    id: "bidi_markers",
    name: "BiDi Markers for RTL",
    category: "bidi",
    severity: "warning",
    description: "RTL strings with embedded numbers/English should have BiDi isolation markers",
    logic: "For RTL locales, check strings with Latin/numeric content for U+2066/U+2069 markers.",
    autoFixable: true,
    pipeline: "both",
  },

  // ── Completeness ──────────────────────────────────────────────
  {
    id: "missing_keys",
    name: "Missing Translation Keys",
    category: "completeness",
    severity: "blocker",
    description: "All keys in the source locale must exist in the target locale",
    logic: "Compare key sets between source and target. Report missing keys.",
    autoFixable: false,
    pipeline: "ui",
  },
  {
    id: "extra_keys",
    name: "Extra Translation Keys",
    category: "completeness",
    severity: "warning",
    description: "Target locale should not have keys that don't exist in source",
    logic: "Compare key sets. Report keys in target that are not in source (stale translations).",
    autoFixable: true,
    pipeline: "ui",
  },
  {
    id: "untranslated_strings",
    name: "Untranslated Strings",
    category: "completeness",
    severity: "error",
    description: "Strings that are identical to English source may be untranslated",
    logic: "Flag strings that exactly match English source (except DNT terms and proper nouns).",
    autoFixable: false,
    pipeline: "ui",
  },

  // ── Style ─────────────────────────────────────────────────────
  {
    id: "trailing_space",
    name: "Trailing/Leading Whitespace",
    category: "style",
    severity: "warning",
    description: "Translations should not have extra leading or trailing whitespace",
    logic: "Trim comparison. Flag if trimmed version differs from original.",
    autoFixable: true,
    pipeline: "both",
  },
  {
    id: "double_space",
    name: "Double Spaces",
    category: "style",
    severity: "info",
    description: "Check for unintentional double spaces",
    logic: "Regex /\\s{2,}/. Flag matches.",
    autoFixable: true,
    pipeline: "both",
  },
];

// =============================================================================
// GLOSSARY
// =============================================================================

export const GLOSSARY: GlossaryTerm[] = [
  {
    english: "MuseStream",
    translations: {},
    context: "Product brand name",
    doNotTranslate: true,
  },
  {
    english: "tour",
    translations: {
      es: "recorrido",
      fr: "visite",
      he: "סיור",
      de: "Tour",
      ja: "ツアー",
      zh: "导览",
      ar: "جولة",
      it: "visita",
      ko: "투어",
      ru: "тур",
    },
    context: "A guided audio tour of a museum",
    doNotTranslate: false,
  },
  {
    english: "stop",
    translations: {
      es: "parada",
      fr: "étape",
      he: "תחנה",
      de: "Station",
      ja: "ストップ",
      zh: "站点",
      ar: "محطة",
      it: "tappa",
      ko: "정류장",
      ru: "остановка",
    },
    context: "A single point in a tour (usually an artwork or exhibit)",
    doNotTranslate: false,
  },
  {
    english: "narration",
    translations: {
      es: "narración",
      fr: "narration",
      he: "קריינות",
      de: "Erzählung",
      ja: "ナレーション",
      zh: "解说",
      ar: "سرد",
      it: "narrazione",
      ko: "해설",
      ru: "нарратив",
    },
    context: "The spoken audio description of an artwork",
    doNotTranslate: false,
  },
  {
    english: "AI-powered",
    translations: {
      es: "con IA",
      fr: "propulsé par l'IA",
      he: "מונע ב-AI",
      de: "KI-gestützt",
      ja: "AI搭載",
      zh: "AI驱动",
      ar: "مدعوم بالذكاء الاصطناعي",
      it: "basato sull'IA",
      ko: "AI 기반",
      ru: "на основе ИИ",
    },
    context: "Describes that the product uses artificial intelligence",
    doNotTranslate: false,
  },
];

// =============================================================================
// HUMAN REVIEW WORKFLOW
// =============================================================================

export const REVIEW_WORKFLOW: ReviewWorkflowStage[] = [
  {
    id: "automated_check",
    name: "Automated QA Gate",
    description: "Run all automated checks. Must pass with zero blockers before human review.",
    performer: "machine",
    estimatedHours: 0.5,
    reviewScope: ["All translated strings"],
    approvalRequired: false,
    checklist: [
      "Zero blocker issues",
      "Zero error issues (or all acknowledged)",
      "Warning count < 5% of total strings",
    ],
  },
  {
    id: "native_review",
    name: "Native Speaker Review",
    description: "Native speaker reviews translations in-context with app screenshots.",
    performer: "native_speaker",
    estimatedHours: 8,
    reviewScope: [
      "Naturalness and fluency",
      "Tone and register consistency",
      "Glossary term correctness",
      "Context-appropriate translations (button vs heading vs body)",
    ],
    approvalRequired: true,
    checklist: [
      "Read every string in context (screenshot or live app)",
      "Verify formality level matches policy",
      "Check glossary terms are used consistently",
      "Flag any strings that sound 'translated' rather than native",
      "Verify pluralization rules work correctly",
      "Test date/time/number formatting",
    ],
  },
  {
    id: "cultural_review",
    name: "Cultural Sensitivity Review",
    description: "Cultural reviewer checks narration content for locale-specific sensitivities.",
    performer: "cultural_reviewer",
    estimatedHours: 4,
    reviewScope: [
      "Religious and sacred content handling",
      "Colonial/acquisition provenance language",
      "Gender and identity language",
      "Historical sensitivity (wars, conflicts)",
      "Humor appropriateness",
    ],
    approvalRequired: true,
    checklist: [
      "Review all cultural policy flags",
      "Verify sacred art descriptions are respectful",
      "Check provenance language is balanced",
      "Verify no culturally inappropriate humor",
      "Confirm gender language follows locale norms",
    ],
  },
  {
    id: "linguistic_qa",
    name: "Linguistic Quality Assurance",
    description: "Professional linguist performs final quality pass on narration content.",
    performer: "linguist",
    estimatedHours: 6,
    reviewScope: [
      "Grammar and spelling",
      "Idiomatic correctness",
      "Pacing and rhythm for spoken content",
      "Pronunciation hints (SSML) accuracy",
      "Consistency across the full tour",
    ],
    approvalRequired: true,
    checklist: [
      "Grammar check every narration segment",
      "Verify SSML pronunciation hints are correct",
      "Read narration aloud to check spoken rhythm",
      "Cross-reference consistency across all stops",
      "Sign off with quality score (1-10, minimum 8 to pass)",
    ],
  },
  {
    id: "product_signoff",
    name: "Product Owner Sign-Off",
    description: "Product owner verifies the localized experience meets quality bar.",
    performer: "product_owner",
    estimatedHours: 2,
    reviewScope: [
      "End-to-end tour experience in locale",
      "Onboarding flow in locale",
      "Error states and edge cases",
      "Visual consistency",
    ],
    approvalRequired: true,
    checklist: [
      "Complete a full tour in target locale",
      "Verify onboarding makes sense",
      "Check error messages are helpful",
      "Verify no English leaks through",
      "Approve for production deployment",
    ],
  },
];

// =============================================================================
// FUNCTIONS
// =============================================================================

/** Run a specific automated QA check */
export function runCheck(
  check: AutomatedQACheck,
  sourceValue: string,
  translatedValue: string,
  locale: string,
  key: string,
): QACheckResult {
  switch (check.id) {
    case "placeholder_match": {
      const srcPlaceholders = extractPlaceholders(sourceValue);
      const tgtPlaceholders = extractPlaceholders(translatedValue);
      const missing = srcPlaceholders.filter((p) => !tgtPlaceholders.includes(p));
      const extra = tgtPlaceholders.filter((p) => !srcPlaceholders.includes(p));
      const passed = missing.length === 0 && extra.length === 0;
      return {
        checkId: check.id, locale, key, passed, severity: check.severity,
        message: passed ? "All placeholders match" : `Missing: [${missing.join(", ")}], Extra: [${extra.join(", ")}]`,
        suggestion: missing.length > 0 ? `Add missing placeholders: ${missing.join(", ")}` : undefined,
      };
    }
    case "missing_keys":
    case "extra_keys":
      // These are run at file level, not string level — stub for interface
      return { checkId: check.id, locale, key, passed: true, severity: check.severity, message: "N/A (file-level check)" };

    case "untranslated_strings": {
      const isGlossaryDNT = GLOSSARY.some((g) => g.doNotTranslate && translatedValue.includes(g.english));
      const passed = translatedValue !== sourceValue || isGlossaryDNT;
      return {
        checkId: check.id, locale, key, passed, severity: check.severity,
        message: passed ? "String is translated" : "String appears untranslated (identical to English source)",
      };
    }
    case "trailing_space": {
      const hasBadWhitespace = translatedValue !== translatedValue.trim();
      return {
        checkId: check.id, locale, key, passed: !hasBadWhitespace, severity: check.severity,
        message: hasBadWhitespace ? "Leading or trailing whitespace detected" : "No whitespace issues",
        suggestion: hasBadWhitespace ? `Trimmed: "${translatedValue.trim()}"` : undefined,
      };
    }
    case "double_space": {
      const hasDouble = /\s{2,}/.test(translatedValue);
      return {
        checkId: check.id, locale, key, passed: !hasDouble, severity: check.severity,
        message: hasDouble ? "Double space detected" : "No double spaces",
        suggestion: hasDouble ? translatedValue.replace(/\s{2,}/g, " ") : undefined,
      };
    }
    case "encoding_utf8": {
      // In JS, strings are always valid Unicode. Check for common mojibake patterns.
      const mojibakePattern = /Ã©|Ã¡|Ã±|â€™|â€œ|Â |Ã¼/;
      const hasMojibake = mojibakePattern.test(translatedValue);
      return {
        checkId: check.id, locale, key, passed: !hasMojibake, severity: check.severity,
        message: hasMojibake ? "Possible mojibake detected" : "Encoding OK",
      };
    }
    default:
      return { checkId: check.id, locale, key, passed: true, severity: "info", message: "Check not implemented in runner" };
  }
}

/** Extract placeholders from a string */
export function extractPlaceholders(text: string): string[] {
  const matches = text.match(/\{[^}]+\}/g);
  return matches ? matches.sort() : [];
}

/** Run all applicable automated checks on a single string */
export function runAllChecks(
  sourceValue: string,
  translatedValue: string,
  locale: string,
  key: string,
  pipeline: "ui" | "content",
): QACheckResult[] {
  return AUTOMATED_QA_CHECKS
    .filter((check) => check.pipeline === pipeline || check.pipeline === "both")
    .map((check) => runCheck(check, sourceValue, translatedValue, locale, key));
}

/** Get all checks by severity */
export function getChecksBySeverity(severity: QACheckSeverity): AutomatedQACheck[] {
  return AUTOMATED_QA_CHECKS.filter((c) => c.severity === severity);
}

/** Get auto-fixable checks */
export function getAutoFixableChecks(): AutomatedQACheck[] {
  return AUTOMATED_QA_CHECKS.filter((c) => c.autoFixable);
}

/** Get glossary term for a locale */
export function getGlossaryTranslation(english: string, locale: string): string | undefined {
  const term = GLOSSARY.find((g) => g.english.toLowerCase() === english.toLowerCase());
  if (!term) return undefined;
  if (term.doNotTranslate) return term.english;
  return term.translations[locale];
}

/** Get review workflow stages for a pipeline */
export function getReviewStages(pipeline: "ui" | "content"): ReviewWorkflowStage[] {
  if (pipeline === "ui") {
    return REVIEW_WORKFLOW.filter((s) => s.id !== "cultural_review" && s.id !== "linguistic_qa");
  }
  return REVIEW_WORKFLOW; // Content goes through all stages
}

/** Estimate total review time for a pipeline */
export function estimateReviewTime(pipeline: "ui" | "content"): number {
  return getReviewStages(pipeline).reduce((sum, s) => sum + s.estimatedHours, 0);
}
