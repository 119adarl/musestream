/**
 * =============================================================================
 * MULTILINGUAL ENGINE — Language expansion beyond en/es/he
 * =============================================================================
 *
 * Five systems:
 *
 *   1. MUSEUM VISITOR DEMOGRAPHICS — Top 10 languages per museum from partner data
 *   2. LANGUAGE READINESS REGISTRY — Certified vs. Basic mode per language
 *   3. TRANSLATION QUALITY SCORING — Detect when translated narration is awkward
 *   4. CULTURAL ADAPTATION PROFILES — Context depth, formality, values by culture
 *   5. BASIC MODE TRANSLATION      — Any-language fallback via translation API
 *
 * Builds on existing:
 *   - NarrationLanguage from multi-language-narration.ts (12 languages)
 *   - SafePhraseLanguage from safe-phrase-packs.ts (15 languages)
 *   - LanguageProfile with cultural notes, formality, script type
 *
 * =============================================================================
 */

// =============================================================================
// 1. EXPANDED LANGUAGE TYPE
// =============================================================================

/**
 * All languages the system can serve content in.
 * Certified = full narration quality validated by native speakers.
 * Basic = machine-translated with quality scoring, may be awkward.
 */
export type ExpandedLanguage =
  | "en" | "es" | "he"        // Tier 1: Full content (existing)
  | "fr" | "de" | "it"         // Tier 2: European (high priority)
  | "ja" | "zh" | "ko"         // Tier 3: East Asian (high museum traffic)
  | "ar" | "hi" | "ru"         // Tier 4: High population
  | "pt" | "nl" | "tr"         // Tier 5: Regional importance
  | "th" | "pl" | "id"         // Tier 6: Emerging museum markets
  | "vi" | "sv" | "el";        // Tier 7: Future expansion

export type ReadinessLevel = "certified" | "beta" | "basic" | "unsupported";

// =============================================================================
// 2. MUSEUM VISITOR DEMOGRAPHICS
// =============================================================================

/**
 * Visitor language distribution data from partner museums.
 * Percentage = share of total annual visitors.
 */
export interface MuseumLanguageDemographic {
  language: ExpandedLanguage;
  /** Percentage of visitors (0-100) */
  visitorPercentage: number;
  /** Annual visitor count estimate */
  estimatedVisitors: number;
  /** Trend: growing, stable, declining */
  trend: "growing" | "stable" | "declining";
}

export interface MuseumDemographics {
  museumId: string;
  museumName: string;
  /** Total annual visitors */
  totalAnnualVisitors: number;
  /** Top languages by visitor share */
  topLanguages: MuseumLanguageDemographic[];
  /** Data source */
  dataSource: "partner_api" | "survey_data" | "estimate";
  /** Last updated */
  lastUpdated: string;
}

/**
 * Visitor demographic data for major museums.
 * Source: published visitor statistics, partner data, and industry surveys.
 */
export const MUSEUM_DEMOGRAPHICS: Record<string, MuseumDemographics> = {
  louvre: {
    museumId: "louvre",
    museumName: "Musée du Louvre",
    totalAnnualVisitors: 8_900_000,
    topLanguages: [
      { language: "fr", visitorPercentage: 25, estimatedVisitors: 2_225_000, trend: "stable" },
      { language: "en", visitorPercentage: 20, estimatedVisitors: 1_780_000, trend: "stable" },
      { language: "zh", visitorPercentage: 12, estimatedVisitors: 1_068_000, trend: "growing" },
      { language: "es", visitorPercentage: 8, estimatedVisitors: 712_000, trend: "stable" },
      { language: "ja", visitorPercentage: 7, estimatedVisitors: 623_000, trend: "growing" },
      { language: "ko", visitorPercentage: 6, estimatedVisitors: 534_000, trend: "growing" },
      { language: "it", visitorPercentage: 5, estimatedVisitors: 445_000, trend: "stable" },
      { language: "de", visitorPercentage: 4, estimatedVisitors: 356_000, trend: "stable" },
      { language: "pt", visitorPercentage: 3, estimatedVisitors: 267_000, trend: "stable" },
      { language: "ar", visitorPercentage: 3, estimatedVisitors: 267_000, trend: "growing" },
    ],
    dataSource: "estimate",
    lastUpdated: "2025-12-01",
  },
  met: {
    museumId: "met",
    museumName: "The Metropolitan Museum of Art",
    totalAnnualVisitors: 5_360_000,
    topLanguages: [
      { language: "en", visitorPercentage: 45, estimatedVisitors: 2_412_000, trend: "stable" },
      { language: "zh", visitorPercentage: 10, estimatedVisitors: 536_000, trend: "growing" },
      { language: "es", visitorPercentage: 10, estimatedVisitors: 536_000, trend: "stable" },
      { language: "fr", visitorPercentage: 6, estimatedVisitors: 321_600, trend: "stable" },
      { language: "ja", visitorPercentage: 5, estimatedVisitors: 268_000, trend: "stable" },
      { language: "ko", visitorPercentage: 5, estimatedVisitors: 268_000, trend: "growing" },
      { language: "de", visitorPercentage: 4, estimatedVisitors: 214_400, trend: "stable" },
      { language: "it", visitorPercentage: 3, estimatedVisitors: 160_800, trend: "stable" },
      { language: "pt", visitorPercentage: 3, estimatedVisitors: 160_800, trend: "stable" },
      { language: "ru", visitorPercentage: 2, estimatedVisitors: 107_200, trend: "declining" },
    ],
    dataSource: "estimate",
    lastUpdated: "2025-12-01",
  },
  rijksmuseum: {
    museumId: "rijksmuseum",
    museumName: "Rijksmuseum",
    totalAnnualVisitors: 2_700_000,
    topLanguages: [
      { language: "nl", visitorPercentage: 30, estimatedVisitors: 810_000, trend: "stable" },
      { language: "en", visitorPercentage: 22, estimatedVisitors: 594_000, trend: "stable" },
      { language: "de", visitorPercentage: 12, estimatedVisitors: 324_000, trend: "stable" },
      { language: "fr", visitorPercentage: 8, estimatedVisitors: 216_000, trend: "stable" },
      { language: "es", visitorPercentage: 6, estimatedVisitors: 162_000, trend: "growing" },
      { language: "zh", visitorPercentage: 5, estimatedVisitors: 135_000, trend: "growing" },
      { language: "ja", visitorPercentage: 4, estimatedVisitors: 108_000, trend: "stable" },
      { language: "ko", visitorPercentage: 3, estimatedVisitors: 81_000, trend: "growing" },
      { language: "it", visitorPercentage: 3, estimatedVisitors: 81_000, trend: "stable" },
      { language: "pt", visitorPercentage: 2, estimatedVisitors: 54_000, trend: "stable" },
    ],
    dataSource: "estimate",
    lastUpdated: "2025-12-01",
  },
  aic: {
    museumId: "aic",
    museumName: "Art Institute of Chicago",
    totalAnnualVisitors: 1_500_000,
    topLanguages: [
      { language: "en", visitorPercentage: 60, estimatedVisitors: 900_000, trend: "stable" },
      { language: "es", visitorPercentage: 12, estimatedVisitors: 180_000, trend: "growing" },
      { language: "zh", visitorPercentage: 6, estimatedVisitors: 90_000, trend: "growing" },
      { language: "ja", visitorPercentage: 4, estimatedVisitors: 60_000, trend: "stable" },
      { language: "fr", visitorPercentage: 3, estimatedVisitors: 45_000, trend: "stable" },
      { language: "de", visitorPercentage: 3, estimatedVisitors: 45_000, trend: "stable" },
      { language: "ko", visitorPercentage: 3, estimatedVisitors: 45_000, trend: "growing" },
      { language: "hi", visitorPercentage: 2, estimatedVisitors: 30_000, trend: "growing" },
      { language: "it", visitorPercentage: 2, estimatedVisitors: 30_000, trend: "stable" },
      { language: "pt", visitorPercentage: 2, estimatedVisitors: 30_000, trend: "stable" },
    ],
    dataSource: "estimate",
    lastUpdated: "2025-12-01",
  },
};

/**
 * Get the top N visitor languages for a museum.
 */
export function getTopMuseumLanguages(
  museumId: string,
  maxLanguages: number = 10,
): MuseumLanguageDemographic[] {
  const demo = MUSEUM_DEMOGRAPHICS[museumId];
  if (!demo) return [];
  return demo.topLanguages.slice(0, maxLanguages);
}

// =============================================================================
// 3. LANGUAGE READINESS REGISTRY
// =============================================================================

export interface LanguageReadiness {
  language: ExpandedLanguage;
  level: ReadinessLevel;
  /** Native name for the language */
  nativeName: string;
  /** English name */
  englishName: string;
  /** BCP 47 code for TTS */
  bcp47: string;
  /** Flag emoji */
  flag: string;
  /** Text direction */
  direction: "ltr" | "rtl";
  /** Narration certified by native speaker */
  narrationCertified: boolean;
  /** UI fully translated */
  uiTranslated: boolean;
  /** TTS available for this language */
  ttsAvailable: boolean;
  /** Notes about known limitations */
  limitations: string[];
}

/**
 * Readiness registry for all expanded languages.
 */
export const LANGUAGE_READINESS: Record<ExpandedLanguage, LanguageReadiness> = {
  // Tier 1 — Certified (full content + UI + TTS)
  en: { language: "en", level: "certified", nativeName: "English", englishName: "English", bcp47: "en-US", flag: "\u{1F1FA}\u{1F1F8}", direction: "ltr", narrationCertified: true, uiTranslated: true, ttsAvailable: true, limitations: [] },
  es: { language: "es", level: "certified", nativeName: "Espa\u00F1ol", englishName: "Spanish", bcp47: "es-ES", flag: "\u{1F1EA}\u{1F1F8}", direction: "ltr", narrationCertified: true, uiTranslated: true, ttsAvailable: true, limitations: [] },
  he: { language: "he", level: "certified", nativeName: "\u05E2\u05D1\u05E8\u05D9\u05EA", englishName: "Hebrew", bcp47: "he-IL", flag: "\u{1F1EE}\u{1F1F1}", direction: "rtl", narrationCertified: true, uiTranslated: true, ttsAvailable: true, limitations: [] },

  // Tier 2 — Beta (good quality, needs final certification)
  fr: { language: "fr", level: "beta", nativeName: "Fran\u00E7ais", englishName: "French", bcp47: "fr-FR", flag: "\u{1F1EB}\u{1F1F7}", direction: "ltr", narrationCertified: false, uiTranslated: true, ttsAvailable: true, limitations: ["Narration awaiting native speaker certification"] },
  de: { language: "de", level: "beta", nativeName: "Deutsch", englishName: "German", bcp47: "de-DE", flag: "\u{1F1E9}\u{1F1EA}", direction: "ltr", narrationCertified: false, uiTranslated: false, ttsAvailable: true, limitations: ["UI translation in progress"] },
  it: { language: "it", level: "beta", nativeName: "Italiano", englishName: "Italian", bcp47: "it-IT", flag: "\u{1F1EE}\u{1F1F9}", direction: "ltr", narrationCertified: false, uiTranslated: false, ttsAvailable: true, limitations: ["UI translation in progress"] },
  ja: { language: "ja", level: "beta", nativeName: "\u65E5\u672C\u8A9E", englishName: "Japanese", bcp47: "ja-JP", flag: "\u{1F1EF}\u{1F1F5}", direction: "ltr", narrationCertified: false, uiTranslated: false, ttsAvailable: true, limitations: ["Keigo (honorific) consistency under review"] },
  zh: { language: "zh", level: "beta", nativeName: "\u4E2D\u6587", englishName: "Chinese", bcp47: "zh-CN", flag: "\u{1F1E8}\u{1F1F3}", direction: "ltr", narrationCertified: false, uiTranslated: false, ttsAvailable: true, limitations: ["Chengyu (idiom) naturalness under review"] },
  ko: { language: "ko", level: "beta", nativeName: "\uD55C\uAD6D\uC5B4", englishName: "Korean", bcp47: "ko-KR", flag: "\u{1F1F0}\u{1F1F7}", direction: "ltr", narrationCertified: false, uiTranslated: false, ttsAvailable: true, limitations: ["Jondaenmal speech level consistency under review"] },

  // Tier 3 — Basic (machine translated, quality-scored)
  ar: { language: "ar", level: "basic", nativeName: "\u0627\u0644\u0639\u0631\u0628\u064A\u0629", englishName: "Arabic", bcp47: "ar-SA", flag: "\u{1F1F8}\u{1F1E6}", direction: "rtl", narrationCertified: false, uiTranslated: false, ttsAvailable: true, limitations: ["MSA only; dialectal variants not supported", "Sacred art context requires cultural review"] },
  hi: { language: "hi", level: "basic", nativeName: "\u0939\u093F\u0928\u094D\u0926\u0940", englishName: "Hindi", bcp47: "hi-IN", flag: "\u{1F1EE}\u{1F1F3}", direction: "ltr", narrationCertified: false, uiTranslated: false, ttsAvailable: true, limitations: ["Gendered verb agreement may be inconsistent"] },
  ru: { language: "ru", level: "basic", nativeName: "\u0420\u0443\u0441\u0441\u043A\u0438\u0439", englishName: "Russian", bcp47: "ru-RU", flag: "\u{1F1F7}\u{1F1FA}", direction: "ltr", narrationCertified: false, uiTranslated: false, ttsAvailable: true, limitations: ["Case system may produce awkward constructions"] },
  pt: { language: "pt", level: "basic", nativeName: "Portugu\u00EAs", englishName: "Portuguese", bcp47: "pt-BR", flag: "\u{1F1E7}\u{1F1F7}", direction: "ltr", narrationCertified: false, uiTranslated: false, ttsAvailable: true, limitations: ["Brazilian Portuguese variant only"] },
  nl: { language: "nl", level: "basic", nativeName: "Nederlands", englishName: "Dutch", bcp47: "nl-NL", flag: "\u{1F1F3}\u{1F1F1}", direction: "ltr", narrationCertified: false, uiTranslated: false, ttsAvailable: true, limitations: [] },
  tr: { language: "tr", level: "basic", nativeName: "T\u00FCrk\u00E7e", englishName: "Turkish", bcp47: "tr-TR", flag: "\u{1F1F9}\u{1F1F7}", direction: "ltr", narrationCertified: false, uiTranslated: false, ttsAvailable: true, limitations: [] },

  // Tier 4 — Basic (lower priority)
  th: { language: "th", level: "basic", nativeName: "\u0E20\u0E32\u0E29\u0E32\u0E44\u0E17\u0E22", englishName: "Thai", bcp47: "th-TH", flag: "\u{1F1F9}\u{1F1ED}", direction: "ltr", narrationCertified: false, uiTranslated: false, ttsAvailable: true, limitations: ["Classifier words may be incorrect"] },
  pl: { language: "pl", level: "basic", nativeName: "Polski", englishName: "Polish", bcp47: "pl-PL", flag: "\u{1F1F5}\u{1F1F1}", direction: "ltr", narrationCertified: false, uiTranslated: false, ttsAvailable: true, limitations: [] },
  id: { language: "id", level: "basic", nativeName: "Bahasa Indonesia", englishName: "Indonesian", bcp47: "id-ID", flag: "\u{1F1EE}\u{1F1E9}", direction: "ltr", narrationCertified: false, uiTranslated: false, ttsAvailable: true, limitations: [] },
  vi: { language: "vi", level: "basic", nativeName: "Ti\u1EBFng Vi\u1EC7t", englishName: "Vietnamese", bcp47: "vi-VN", flag: "\u{1F1FB}\u{1F1F3}", direction: "ltr", narrationCertified: false, uiTranslated: false, ttsAvailable: true, limitations: ["Tone marks in TTS may be imprecise"] },
  sv: { language: "sv", level: "basic", nativeName: "Svenska", englishName: "Swedish", bcp47: "sv-SE", flag: "\u{1F1F8}\u{1F1EA}", direction: "ltr", narrationCertified: false, uiTranslated: false, ttsAvailable: true, limitations: [] },
  el: { language: "el", level: "basic", nativeName: "\u0395\u03BB\u03BB\u03B7\u03BD\u03B9\u03BA\u03AC", englishName: "Greek", bcp47: "el-GR", flag: "\u{1F1EC}\u{1F1F7}", direction: "ltr", narrationCertified: false, uiTranslated: false, ttsAvailable: true, limitations: [] },
};

/**
 * Get language readiness, including for unknown languages.
 */
export function getLanguageReadiness(lang: string): LanguageReadiness | null {
  return LANGUAGE_READINESS[lang as ExpandedLanguage] ?? null;
}

/**
 * Get all languages at a given readiness level.
 */
export function getLanguagesByReadiness(level: ReadinessLevel): LanguageReadiness[] {
  return Object.values(LANGUAGE_READINESS).filter(l => l.level === level);
}

/**
 * Get the best available languages for a specific museum,
 * ranked by visitor demographics and readiness.
 */
export function getMuseumLanguageOptions(museumId: string): Array<{
  readiness: LanguageReadiness;
  demographic: MuseumLanguageDemographic | null;
  /** Composite priority score (higher = should offer first) */
  priority: number;
}> {
  const demographics = getTopMuseumLanguages(museumId);

  const results: Array<{
    readiness: LanguageReadiness;
    demographic: MuseumLanguageDemographic | null;
    priority: number;
  }> = [];

  // Score each language: readiness * visitor share
  const readinessWeight: Record<ReadinessLevel, number> = {
    certified: 100,
    beta: 70,
    basic: 40,
    unsupported: 0,
  };

  for (const [lang, readiness] of Object.entries(LANGUAGE_READINESS)) {
    const demo = demographics.find(d => d.language === lang) ?? null;
    const visitorScore = demo ? demo.visitorPercentage : 0;
    const priority = readinessWeight[readiness.level] + visitorScore;

    results.push({ readiness, demographic: demo, priority });
  }

  // Sort by priority descending
  results.sort((a, b) => b.priority - a.priority);

  return results;
}

// =============================================================================
// 4. TRANSLATION QUALITY SCORING
// =============================================================================

export interface QualityDimension {
  name: string;
  score: number; // 0-100
  details: string;
}

export interface TranslationQualityScore {
  /** Overall quality score (0-100) */
  overall: number;
  /** Individual dimensions */
  dimensions: QualityDimension[];
  /** Quality tier */
  tier: "excellent" | "good" | "acceptable" | "poor";
  /** Specific issues found */
  issues: TranslationIssue[];
  /** Whether this translation is safe to serve */
  servable: boolean;
}

export interface TranslationIssue {
  /** Type of issue */
  type: "awkward_phrasing" | "cultural_mismatch" | "formality_error" | "factual_drift" | "length_mismatch" | "untranslated_segment" | "grammar_error";
  /** Severity */
  severity: "low" | "medium" | "high" | "critical";
  /** Description */
  description: string;
  /** The problematic segment */
  segment?: string;
  /** Suggested fix */
  suggestion?: string;
}

/**
 * Score translation quality for a given language and text.
 *
 * This is a heuristic scorer that checks:
 *   1. Length ratio (translated should be ±40% of source for most languages)
 *   2. Untranslated English segments
 *   3. Sentence structure (very long sentences = likely awkward)
 *   4. Cultural markers (formality consistency)
 *   5. Factual entity preservation (dates, names should survive)
 */
export function scoreTranslationQuality(
  sourceText: string,
  translatedText: string,
  targetLanguage: ExpandedLanguage,
): TranslationQualityScore {
  const issues: TranslationIssue[] = [];
  const dimensions: QualityDimension[] = [];

  // Edge case: empty translation is always poor
  if (!translatedText || translatedText.trim().length === 0) {
    issues.push({
      type: "length_mismatch",
      severity: "critical",
      description: "Translation is empty.",
    });
    return {
      overall: 0,
      dimensions: [
        { name: "Length ratio", score: 0, details: "Empty translation" },
        { name: "Completeness", score: 0, details: "No content" },
        { name: "Naturalness", score: 0, details: "No content" },
        { name: "Factual preservation", score: 0, details: "No content" },
        { name: "Formality", score: 0, details: "No content" },
      ],
      tier: "poor",
      issues,
      servable: false,
    };
  }

  // 1. Length ratio
  const sourceLen = sourceText.length;
  const transLen = translatedText.length;
  const ratio = transLen / Math.max(sourceLen, 1);
  const expectedRange = LENGTH_RATIOS[targetLanguage] || { min: 0.7, max: 1.5 };
  const lengthOk = ratio >= expectedRange.min && ratio <= expectedRange.max;
  const lengthScore = lengthOk ? 90 : ratio < expectedRange.min ? 60 : 70;

  if (!lengthOk) {
    issues.push({
      type: "length_mismatch",
      severity: ratio < 0.4 || ratio > 2.5 ? "high" : "medium",
      description: `Translation is ${(ratio * 100).toFixed(0)}% of source length (expected ${(expectedRange.min * 100).toFixed(0)}–${(expectedRange.max * 100).toFixed(0)}%).`,
    });
  }
  dimensions.push({ name: "Length ratio", score: lengthScore, details: `${(ratio * 100).toFixed(0)}% of source` });

  // 2. Untranslated English segments
  const englishWords = translatedText.match(/\b[A-Z][a-z]{4,}\b/g) || [];
  // Filter out proper nouns (artist names, place names) by checking if they appear in source
  const suspiciousEnglish = englishWords.filter(w => {
    const lower = w.toLowerCase();
    return !sourceText.toLowerCase().includes(lower) && !isProperNoun(w);
  });
  const untranslatedScore = suspiciousEnglish.length === 0 ? 100
    : suspiciousEnglish.length <= 2 ? 75 : 50;

  if (suspiciousEnglish.length > 0) {
    issues.push({
      type: "untranslated_segment",
      severity: suspiciousEnglish.length > 3 ? "high" : "medium",
      description: `${suspiciousEnglish.length} possibly untranslated English word(s).`,
      segment: suspiciousEnglish.slice(0, 3).join(", "),
    });
  }
  dimensions.push({ name: "Completeness", score: untranslatedScore, details: `${suspiciousEnglish.length} untranslated segments` });

  // 3. Sentence naturalness (very long sentences = likely awkward)
  const sentences = translatedText.split(/[.!?。！？]+/).filter(s => s.trim().length > 0);
  const avgSentenceLen = sentences.reduce((sum, s) => sum + s.trim().split(/\s+/).length, 0) / Math.max(sentences.length, 1);
  const maxNatural = NATURAL_SENTENCE_LENGTH[targetLanguage] || 25;
  const naturalScore = avgSentenceLen <= maxNatural ? 90
    : avgSentenceLen <= maxNatural * 1.5 ? 70 : 50;

  if (avgSentenceLen > maxNatural) {
    issues.push({
      type: "awkward_phrasing",
      severity: avgSentenceLen > maxNatural * 2 ? "high" : "medium",
      description: `Average sentence length (${avgSentenceLen.toFixed(0)} words) exceeds natural range for ${targetLanguage} (${maxNatural} words).`,
    });
  }
  dimensions.push({ name: "Naturalness", score: naturalScore, details: `~${avgSentenceLen.toFixed(0)} words/sentence` });

  // 4. Factual entity preservation
  const sourceNumbers: string[] = sourceText.match(/\d{3,4}/g) ?? [];
  const transNumbers: string[] = translatedText.match(/\d{3,4}/g) ?? [];
  const numbersPreserved = sourceNumbers.every(n => transNumbers.includes(n));
  const factualScore = numbersPreserved ? 100 : 60;

  if (!numbersPreserved) {
    issues.push({
      type: "factual_drift",
      severity: "high",
      description: "Dates or numbers from the source text are missing in the translation.",
      segment: sourceNumbers.filter(n => !transNumbers.includes(n)).join(", "),
    });
  }
  dimensions.push({ name: "Factual preservation", score: factualScore, details: numbersPreserved ? "All dates/numbers preserved" : "Missing dates/numbers" });

  // 5. Formality check (language-specific markers)
  const formalityMarkers = FORMALITY_MARKERS[targetLanguage];
  let formalityScore = 85; // default: assume OK
  if (formalityMarkers) {
    const hasExpected = formalityMarkers.expected.some(m => translatedText.includes(m));
    const hasForbidden = formalityMarkers.forbidden.some(m => translatedText.includes(m));
    if (hasForbidden) {
      formalityScore = 40;
      issues.push({
        type: "formality_error",
        severity: "medium",
        description: `Incorrect formality level for ${targetLanguage}. Found informal register.`,
      });
    } else if (!hasExpected && formalityMarkers.expected.length > 0) {
      formalityScore = 65;
    }
  }
  dimensions.push({ name: "Formality", score: formalityScore, details: `${formalityScore >= 70 ? "Appropriate" : "Needs review"}` });

  // Calculate overall
  const overall = Math.round(
    dimensions.reduce((sum, d) => sum + d.score, 0) / dimensions.length,
  );

  const tier: TranslationQualityScore["tier"] =
    overall >= 85 ? "excellent"
      : overall >= 70 ? "good"
        : overall >= 55 ? "acceptable"
          : "poor";

  return {
    overall,
    dimensions,
    tier,
    issues,
    servable: overall >= 45,
  };
}

/** Expected length ratios per language (relative to English) */
const LENGTH_RATIOS: Partial<Record<ExpandedLanguage, { min: number; max: number }>> = {
  ja: { min: 0.4, max: 0.9 },   // Japanese is much more compact
  zh: { min: 0.4, max: 0.8 },   // Chinese even more compact
  ko: { min: 0.5, max: 1.0 },   // Korean slightly shorter
  ar: { min: 0.8, max: 1.3 },   // Arabic similar length
  de: { min: 1.0, max: 1.4 },   // German longer (compound words)
  fr: { min: 1.0, max: 1.3 },   // French slightly longer
  es: { min: 1.0, max: 1.3 },   // Spanish slightly longer
  it: { min: 1.0, max: 1.3 },   // Italian slightly longer
  ru: { min: 0.9, max: 1.3 },   // Russian similar
  hi: { min: 0.9, max: 1.4 },   // Hindi varies
  th: { min: 0.6, max: 1.1 },   // Thai more compact
  vi: { min: 0.9, max: 1.3 },   // Vietnamese similar
};

/** Natural average sentence length per language */
const NATURAL_SENTENCE_LENGTH: Partial<Record<ExpandedLanguage, number>> = {
  ja: 15, zh: 12, ko: 18, ar: 22, de: 20, fr: 22, es: 22,
  it: 22, ru: 20, hi: 20, th: 15, vi: 20, nl: 20, tr: 18,
};

/** Formality markers per language */
const FORMALITY_MARKERS: Partial<Record<ExpandedLanguage, { expected: string[]; forbidden: string[] }>> = {
  ja: {
    expected: ["\u3067\u3059", "\u307E\u3059", "\u3054\u3056\u3044\u307E\u3059"], // です, ます, ございます
    forbidden: ["\u3060\u3088", "\u3058\u3083\u3093"], // だよ, じゃん (too casual)
  },
  ko: {
    expected: ["\uC2B5\u200C\uB2C8\uB2E4", "\uC138\uC694"], // ᄉᆞᆸ니다, 세요
    forbidden: ["\uC57C", "\uB2E4\uACE0"], // 야, 다고 (too casual)
  },
  de: {
    expected: ["Sie", "Ihnen"],
    forbidden: [], // "du" is sometimes acceptable in casual contexts
  },
  fr: {
    expected: ["vous", "Vous"],
    forbidden: [], // "tu" can be used for children
  },
};

/** Common proper nouns that shouldn't be flagged as untranslated */
function isProperNoun(word: string): boolean {
  const properNouns = [
    "Monet", "Vermeer", "Rembrandt", "Seurat", "Picasso", "Renoir",
    "Cezanne", "Degas", "Matisse", "Rodin", "Gauguin", "Hopper",
    "Warhol", "Pollock", "Calder", "Rothko", "Giverny", "Louvre",
    "Museum", "Gallery", "Paris", "Amsterdam", "Chicago", "York",
  ];
  return properNouns.includes(word);
}

// =============================================================================
// 5. CULTURAL ADAPTATION PROFILES
// =============================================================================

export interface CulturalProfile {
  language: ExpandedLanguage;
  /** How much historical context the culture expects */
  contextDepth: "minimal" | "moderate" | "extensive";
  /** Whether chronological framing is important */
  chronologicalExpectation: "low" | "medium" | "high";
  /** Preferred narrative style */
  narrativeStyle: "emotional" | "analytical" | "storytelling" | "contemplative";
  /** How much the guide should reference the visitor's culture */
  selfReferenceLevel: "none" | "light" | "moderate";
  /** Sensitivity areas */
  sensitivityAreas: string[];
  /** Example adaptation note */
  adaptationNote: string;
}

export const CULTURAL_PROFILES: Record<ExpandedLanguage, CulturalProfile> = {
  en: { language: "en", contextDepth: "moderate", chronologicalExpectation: "medium", narrativeStyle: "storytelling", selfReferenceLevel: "light", sensitivityAreas: [], adaptationNote: "Conversational and casual." },
  es: { language: "es", contextDepth: "moderate", chronologicalExpectation: "medium", narrativeStyle: "emotional", selfReferenceLevel: "moderate", sensitivityAreas: ["colonial history"], adaptationNote: "Warmer, more emotionally expressive narration." },
  he: { language: "he", contextDepth: "extensive", chronologicalExpectation: "high", narrativeStyle: "analytical", selfReferenceLevel: "moderate", sensitivityAreas: ["religious iconography", "Shoah references"], adaptationNote: "Strong historical awareness; directness valued." },
  fr: { language: "fr", contextDepth: "extensive", chronologicalExpectation: "high", narrativeStyle: "analytical", selfReferenceLevel: "light", sensitivityAreas: ["colonial art"], adaptationNote: "Appreciates intellectual depth and art-historical precision." },
  de: { language: "de", contextDepth: "extensive", chronologicalExpectation: "high", narrativeStyle: "analytical", selfReferenceLevel: "none", sensitivityAreas: ["WWII-era art", "looted art"], adaptationNote: "Values thoroughness and art-historical rigor." },
  it: { language: "it", contextDepth: "extensive", chronologicalExpectation: "medium", narrativeStyle: "emotional", selfReferenceLevel: "moderate", sensitivityAreas: [], adaptationNote: "Appreciates beauty and craftsmanship; emotional engagement." },
  ja: { language: "ja", contextDepth: "extensive", chronologicalExpectation: "high", narrativeStyle: "contemplative", selfReferenceLevel: "none", sensitivityAreas: ["war art", "religious imagery"], adaptationNote: "Expects deep historical context. Values silence and restraint. Avoid overly casual tone. Use keigo (honorific) consistently." },
  zh: { language: "zh", contextDepth: "moderate", chronologicalExpectation: "high", narrativeStyle: "storytelling", selfReferenceLevel: "light", sensitivityAreas: ["political art", "Opium War era"], adaptationNote: "Appreciates historical narrative with clear chronology. Connection to Chinese art history valued." },
  ko: { language: "ko", contextDepth: "moderate", chronologicalExpectation: "high", narrativeStyle: "emotional", selfReferenceLevel: "light", sensitivityAreas: ["Japanese colonial era art"], adaptationNote: "Values emotional resonance and storytelling. Historical context should acknowledge Korean artistic parallels." },
  ar: { language: "ar", contextDepth: "moderate", chronologicalExpectation: "medium", narrativeStyle: "storytelling", selfReferenceLevel: "moderate", sensitivityAreas: ["religious depictions", "nudity in art", "Islamic calligraphy context"], adaptationNote: "Rich storytelling tradition. Care with religious content. Formal MSA register." },
  hi: { language: "hi", contextDepth: "moderate", chronologicalExpectation: "medium", narrativeStyle: "storytelling", selfReferenceLevel: "moderate", sensitivityAreas: ["colonial looting", "religious art"], adaptationNote: "Values narrative and cultural connections. Historical context welcome." },
  ru: { language: "ru", contextDepth: "extensive", chronologicalExpectation: "high", narrativeStyle: "analytical", selfReferenceLevel: "light", sensitivityAreas: ["Soviet-era art"], adaptationNote: "Appreciates intellectual depth and art-historical knowledge." },
  pt: { language: "pt", contextDepth: "moderate", chronologicalExpectation: "medium", narrativeStyle: "emotional", selfReferenceLevel: "light", sensitivityAreas: ["colonial art"], adaptationNote: "Warm, expressive. Brazilian Portuguese variant preferred." },
  nl: { language: "nl", contextDepth: "extensive", chronologicalExpectation: "high", narrativeStyle: "analytical", selfReferenceLevel: "moderate", sensitivityAreas: ["colonial history", "Golden Age slavery context"], adaptationNote: "Direct communication style. Deep appreciation for Dutch Masters context." },
  tr: { language: "tr", contextDepth: "moderate", chronologicalExpectation: "medium", narrativeStyle: "storytelling", selfReferenceLevel: "light", sensitivityAreas: ["Ottoman-era art", "religious content"], adaptationNote: "Storytelling valued. Formal register (siz)." },
  th: { language: "th", contextDepth: "minimal", chronologicalExpectation: "low", narrativeStyle: "contemplative", selfReferenceLevel: "none", sensitivityAreas: ["religious art", "royal imagery"], adaptationNote: "Gentle, respectful tone. Buddhist aesthetic values." },
  pl: { language: "pl", contextDepth: "moderate", chronologicalExpectation: "high", narrativeStyle: "analytical", selfReferenceLevel: "light", sensitivityAreas: ["WWII-era art"], adaptationNote: "Values historical precision." },
  id: { language: "id", contextDepth: "minimal", chronologicalExpectation: "low", narrativeStyle: "storytelling", selfReferenceLevel: "light", sensitivityAreas: ["religious content"], adaptationNote: "Friendly, accessible tone." },
  vi: { language: "vi", contextDepth: "moderate", chronologicalExpectation: "medium", narrativeStyle: "storytelling", selfReferenceLevel: "light", sensitivityAreas: ["war-era art", "colonial history"], adaptationNote: "Values emotional narrative." },
  sv: { language: "sv", contextDepth: "moderate", chronologicalExpectation: "medium", narrativeStyle: "analytical", selfReferenceLevel: "none", sensitivityAreas: [], adaptationNote: "Direct, understated. Values design context." },
  el: { language: "el", contextDepth: "extensive", chronologicalExpectation: "high", narrativeStyle: "analytical", selfReferenceLevel: "moderate", sensitivityAreas: ["Elgin Marbles", "repatriation"], adaptationNote: "Deep connection to classical heritage." },
};

/**
 * Get cultural adaptation profile for a language.
 */
export function getCulturalProfile(lang: ExpandedLanguage): CulturalProfile {
  return CULTURAL_PROFILES[lang] ?? CULTURAL_PROFILES.en;
}

// =============================================================================
// 6. BASIC MODE TRANSLATION
// =============================================================================

/** Result of a basic-mode translation */
export interface BasicModeTranslation {
  /** Original text */
  sourceText: string;
  /** Translated text */
  translatedText: string;
  /** Source language */
  sourceLanguage: ExpandedLanguage;
  /** Target language */
  targetLanguage: ExpandedLanguage;
  /** Quality score */
  quality: TranslationQualityScore;
  /** Whether basic mode disclaimer was prepended */
  hasDisclaimer: boolean;
  /** The disclaimer text in the target language */
  disclaimer: string;
  /** Cultural adaptation notes applied */
  culturalNotes: string[];
}

/**
 * Basic mode disclaimers by language.
 * Shown once at the start of a basic-mode tour.
 */
export const BASIC_MODE_DISCLAIMERS: Record<ExpandedLanguage, string> = {
  en: "This tour is in English, our highest-quality experience.",
  es: "Este tour es de alta calidad en espa\u00F1ol.",
  he: "\u05D4\u05E1\u05D9\u05D5\u05E8 \u05D4\u05D6\u05D4 \u05D1\u05E2\u05D1\u05E8\u05D9\u05EA, \u05D7\u05D5\u05D5\u05D9\u05D9\u05EA \u05D4\u05D0\u05D9\u05DB\u05D5\u05EA \u05D4\u05D2\u05D1\u05D5\u05D4\u05D4 \u05E9\u05DC\u05E0\u05D5.",
  fr: "Ce tour est traduit automatiquement. La qualit\u00E9 peut varier l\u00E9g\u00E8rement.",
  de: "Diese Tour wird automatisch \u00FCbersetzt. Die Qualit\u00E4t kann leicht variieren.",
  it: "Questo tour \u00E8 tradotto automaticamente. La qualit\u00E0 pu\u00F2 variare leggermente.",
  ja: "\u3053\u306E\u30C4\u30A2\u30FC\u306F\u81EA\u52D5\u7FFB\u8A33\u3055\u308C\u3066\u3044\u307E\u3059\u3002\u54C1\u8CEA\u306B\u82E5\u5E72\u306E\u5DEE\u7570\u304C\u3042\u308B\u5834\u5408\u304C\u3054\u3056\u3044\u307E\u3059\u3002",
  zh: "\u672C\u6B21\u5BFC\u89C8\u4E3A\u81EA\u52A8\u7FFB\u8BD1\u3002\u8D28\u91CF\u53EF\u80FD\u7565\u6709\u5DEE\u5F02\u3002",
  ko: "\uC774 \uD22C\uC5B4\uB294 \uC790\uB3D9 \uBC88\uC5ED\uB418\uC5C8\uC2B5\uB2C8\uB2E4. \uD488\uC9C8\uC774 \uB2E4\uC18C \uB2E4\uB97C \uC218 \uC788\uC2B5\uB2C8\uB2E4.",
  ar: "\u0647\u0630\u0647 \u0627\u0644\u062C\u0648\u0644\u0629 \u0645\u062A\u0631\u062C\u0645\u0629 \u0622\u0644\u064A\u0627\u064B. \u0642\u062F \u062A\u062E\u062A\u0644\u0641 \u0627\u0644\u062C\u0648\u062F\u0629 \u0642\u0644\u064A\u0644\u0627\u064B.",
  hi: "\u092F\u0939 \u091F\u0942\u0930 \u0938\u094D\u0935\u091A\u093E\u0932\u093F\u0924 \u0930\u0942\u092A \u0938\u0947 \u0905\u0928\u0941\u0935\u093E\u0926\u093F\u0924 \u0939\u0948\u0964 \u0917\u0941\u0923\u0935\u0924\u094D\u0924\u093E \u092E\u0947\u0902 \u0925\u094B\u0921\u093C\u093E \u0905\u0902\u0924\u0930 \u0939\u094B \u0938\u0915\u0924\u093E \u0939\u0948\u0964",
  ru: "\u042D\u0442\u0430 \u044D\u043A\u0441\u043A\u0443\u0440\u0441\u0438\u044F \u043F\u0435\u0440\u0435\u0432\u0435\u0434\u0435\u043D\u0430 \u0430\u0432\u0442\u043E\u043C\u0430\u0442\u0438\u0447\u0435\u0441\u043A\u0438. \u041A\u0430\u0447\u0435\u0441\u0442\u0432\u043E \u043C\u043E\u0436\u0435\u0442 \u043D\u0435\u0437\u043D\u0430\u0447\u0438\u0442\u0435\u043B\u044C\u043D\u043E \u043E\u0442\u043B\u0438\u0447\u0430\u0442\u044C\u0441\u044F.",
  pt: "Este tour \u00E9 traduzido automaticamente. A qualidade pode variar ligeiramente.",
  nl: "Deze tour is automatisch vertaald. De kwaliteit kan enigszins vari\u00EBren.",
  tr: "Bu tur otomatik olarak \u00E7evrilmi\u015Ftir. Kalite biraz de\u011Fi\u015Febilir.",
  th: "\u0E17\u0E31\u0E27\u0E23\u0E4C\u0E19\u0E35\u0E49\u0E41\u0E1B\u0E25\u0E42\u0E14\u0E22\u0E2D\u0E31\u0E15\u0E42\u0E19\u0E21\u0E31\u0E15\u0E34 \u0E04\u0E38\u0E13\u0E20\u0E32\u0E1E\u0E2D\u0E32\u0E08\u0E41\u0E15\u0E01\u0E15\u0E48\u0E32\u0E07\u0E40\u0E25\u0E47\u0E01\u0E19\u0E49\u0E2D\u0E22",
  pl: "Ta wycieczka jest t\u0142umaczona automatycznie. Jako\u015B\u0107 mo\u017Ce si\u0119 nieznacznie r\u00F3\u017Cni\u0107.",
  id: "Tur ini diterjemahkan secara otomatis. Kualitas mungkin sedikit bervariasi.",
  vi: "Tour n\u00E0y \u0111\u01B0\u1EE3c d\u1ECBch t\u1EF1 \u0111\u1ED9ng. Ch\u1EA5t l\u01B0\u1EE3ng c\u00F3 th\u1EC3 thay \u0111\u1ED5i nh\u1EB9.",
  sv: "Denna tur \u00E4r automatiskt \u00F6versatt. Kvaliteten kan variera n\u00E5got.",
  el: "\u0391\u03C5\u03C4\u03AE \u03B7 \u03BE\u03B5\u03BD\u03AC\u03B3\u03B7\u03C3\u03B7 \u03B5\u03AF\u03BD\u03B1\u03B9 \u03B1\u03C5\u03C4\u03CC\u03BC\u03B1\u03C4\u03B1 \u03BC\u03B5\u03C4\u03B1\u03C6\u03C1\u03B1\u03C3\u03BC\u03AD\u03BD\u03B7. \u0397 \u03C0\u03BF\u03B9\u03CC\u03C4\u03B7\u03C4\u03B1 \u03BC\u03C0\u03BF\u03C1\u03B5\u03AF \u03BD\u03B1 \u03B4\u03B9\u03B1\u03C6\u03AD\u03C1\u03B5\u03B9 \u03B5\u03BB\u03B1\u03C6\u03C1\u03CE\u03C2.",
};

/**
 * Build a basic-mode translation result.
 * In production this would call a translation API (Google Translate, DeepL, etc.)
 * Here we build the structure and score quality.
 */
export function buildBasicModeTranslation(
  sourceText: string,
  translatedText: string,
  sourceLanguage: ExpandedLanguage,
  targetLanguage: ExpandedLanguage,
): BasicModeTranslation {
  const readiness = LANGUAGE_READINESS[targetLanguage];
  const quality = scoreTranslationQuality(sourceText, translatedText, targetLanguage);
  const cultural = getCulturalProfile(targetLanguage);
  const needsDisclaimer = readiness?.level === "basic";

  return {
    sourceText,
    translatedText,
    sourceLanguage,
    targetLanguage,
    quality,
    hasDisclaimer: needsDisclaimer,
    disclaimer: needsDisclaimer ? BASIC_MODE_DISCLAIMERS[targetLanguage] : "",
    culturalNotes: [cultural.adaptationNote],
  };
}

/**
 * Determine the best content strategy for a language+museum combination.
 */
export function getContentStrategy(
  targetLanguage: ExpandedLanguage,
  museumId: string,
): {
  mode: "certified" | "beta" | "basic";
  contentLanguage: ExpandedLanguage;
  fallbackLanguage: ExpandedLanguage;
  showQualityBadge: boolean;
  showDisclaimer: boolean;
  culturalProfile: CulturalProfile;
} {
  const readiness = LANGUAGE_READINESS[targetLanguage];
  const cultural = getCulturalProfile(targetLanguage);

  if (readiness.level === "certified") {
    return {
      mode: "certified",
      contentLanguage: targetLanguage,
      fallbackLanguage: targetLanguage,
      showQualityBadge: false,
      showDisclaimer: false,
      culturalProfile: cultural,
    };
  }

  if (readiness.level === "beta") {
    return {
      mode: "beta",
      contentLanguage: targetLanguage,
      fallbackLanguage: "en",
      showQualityBadge: true,
      showDisclaimer: false,
      culturalProfile: cultural,
    };
  }

  // Basic mode: translate from English
  return {
    mode: "basic",
    contentLanguage: targetLanguage,
    fallbackLanguage: "en",
    showQualityBadge: true,
    showDisclaimer: true,
    culturalProfile: cultural,
  };
}
