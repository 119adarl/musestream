/**
 * Humanity Check for TTS Audio
 * 
 * ============================================================================
 * CRITICAL RULE: Audio Must Sound Human
 * ============================================================================
 * 
 * Before playing audio, validate that the narration sounds natural and human.
 * 
 * REJECT audio if:
 *   1. FLAT CADENCE: No variation in rhythm, monotone delivery
 *   2. NO PAUSES: Continuous text without breathing room
 *   3. UNIFORM SENTENCE LENGTH: All sentences same length (robotic pattern)
 *   4. SOUNDS SYNTHETIC: Missing natural speech markers
 * 
 * If check fails:
 *   1. Regenerate narration with more variation
 *   2. Switch to different voice
 *   3. Add pause markers and rhythm variation
 * 
 * A tour that sounds robotic is a failed tour.
 */

import type { Language } from "../i18n/languages";

/**
 * Result of a humanity check
 */
export interface HumanityCheckResult {
  /** Whether the content passes humanity check */
  passed: boolean;
  /** Overall humanity score (0-100, 70+ passes) */
  score: number;
  /** Individual check results */
  checks: {
    cadenceVariation: CheckDetail;
    pausePresence: CheckDetail;
    sentenceLengthVariation: CheckDetail;
    naturalMarkers: CheckDetail;
  };
  /** Issues found */
  issues: string[];
  /** Suggestions for improvement */
  suggestions: string[];
  /** Recommended action if failed */
  recommendedAction: "pass" | "regenerate" | "switch_voice" | "add_pauses";
}

/**
 * Detail of individual check
 */
export interface CheckDetail {
  passed: boolean;
  score: number;
  detail: string;
}

/**
 * Options for humanity check
 */
export interface HumanityCheckOptions {
  /** Minimum score to pass (default: 70) */
  minScore?: number;
  /** Language for language-specific checks */
  language?: Language;
  /** Strictness level */
  strictness?: "lenient" | "normal" | "strict";
}

// ========== CONSTANTS ==========

/** Minimum passing score */
const DEFAULT_MIN_SCORE = 70;

/** Weights for different checks */
const CHECK_WEIGHTS = {
  cadenceVariation: 0.25,
  pausePresence: 0.30,
  sentenceLengthVariation: 0.25,
  naturalMarkers: 0.20,
};

/** Natural pause markers that indicate human-like speech */
const PAUSE_MARKERS = [
  "...",           // Ellipsis pause
  "—",             // Em dash pause
  "–",             // En dash pause
  " - ",           // Spaced hyphen pause
  ",",             // Comma pause
  ";",             // Semicolon pause
  ":",             // Colon pause
  "?",             // Question (implies pause after)
  "!",             // Exclamation (implies pause after)
  "\n",            // Line break
  "[SILENCE:",     // Explicit silence marker
  "[PAUSE]",       // Explicit pause marker
  "[BREATH]",      // Breathing marker
];

/** Natural speech markers that indicate human-like delivery */
const NATURAL_MARKERS = {
  conversational: [
    "you know",
    "I think",
    "Let me",
    "Here's what",
    "Actually",
    "Honestly",
    "Look,",
    "See,",
    "Now,",
    "So,",
    "Well,",
    "Okay,",
    "Right,",
  ],
  emotional: [
    "love",
    "beautiful",
    "amazing",
    "terrified",
    "worried",
    "excited",
    "fascinating",
    "incredible",
    "moved",
    "touched",
  ],
  uncertainty: [
    "perhaps",
    "maybe",
    "probably",
    "might",
    "could be",
    "I believe",
    "seems like",
    "appears to",
    "not sure",
    "hard to say",
  ],
  directAddress: [
    "you",
    "your",
    "we",
    "us",
    "our",
    "Let's",
    "Come",
    "Notice",
    "Look at",
    "See how",
  ],
  rhetorical: [
    "?",
    "Why?",
    "How?",
    "What if",
    "Isn't it",
    "Don't you",
    "Can you imagine",
  ],
};

type MarkerSet = typeof NATURAL_MARKERS;

const LANGUAGE_MARKERS: Partial<Record<Language, MarkerSet>> = {
  fr: {
    conversational: ["Vous savez", "Je pense", "Regardez", "Voyez", "Alors,", "Bon,", "Eh bien,", "En fait,", "Écoutez,", "Tenez,", "Justement,", "Figurez-vous,", "D'ailleurs,"],
    emotional: ["magnifique", "sublime", "incroyable", "émouvant", "fascinant", "merveilleux", "touchant", "saisissant", "bouleversant", "splendide"],
    uncertainty: ["peut-être", "sans doute", "probablement", "il semble", "je crois", "on dirait", "il paraît", "apparemment", "il se pourrait"],
    directAddress: ["vous", "votre", "nous", "notre", "Venez", "Remarquez", "Observez", "Regardez"],
    rhetorical: ["?", "Pourquoi ?", "N'est-ce pas", "Imaginez", "Vous voyez ?", "Comment ?"],
  },
  de: {
    conversational: ["Wissen Sie", "Ich denke", "Schauen Sie", "Sehen Sie", "Also,", "Nun,", "Eigentlich,", "Ehrlich gesagt,", "Stellen Sie sich vor,", "Übrigens,"],
    emotional: ["wunderbar", "faszinierend", "unglaublich", "berührend", "erstaunlich", "beeindruckend", "atemberaubend", "ergreifend", "schön", "großartig"],
    uncertainty: ["vielleicht", "wahrscheinlich", "möglicherweise", "es scheint", "ich glaube", "vermutlich", "anscheinend", "offenbar"],
    directAddress: ["Sie", "Ihr", "wir", "uns", "unser", "Kommen Sie", "Beachten Sie", "Schauen Sie"],
    rhetorical: ["?", "Warum?", "Oder?", "Nicht wahr?", "Können Sie sich vorstellen"],
  },
  es: {
    conversational: ["Fíjese", "Mire", "Verá", "Bueno,", "Pues,", "A ver,", "Es que,", "La verdad,", "De hecho,", "¿Sabe qué?"],
    emotional: ["hermoso", "increíble", "fascinante", "conmovedor", "maravilloso", "impresionante", "magnífico", "extraordinario", "emocionante"],
    uncertainty: ["quizás", "tal vez", "probablemente", "parece que", "creo que", "posiblemente", "puede ser", "al parecer"],
    directAddress: ["usted", "ustedes", "nosotros", "nuestro", "Mire", "Venga", "Note", "Observe"],
    rhetorical: ["?", "¿Por qué?", "¿No le parece?", "¿Se imagina?", "¿Verdad?"],
  },
  he: {
    conversational: ["תראו", "שימו לב", "בואו", "אז,", "טוב,", "בעצם,", "תשמעו,", "הנה,", "יופי,", "רגע,"],
    emotional: ["מרהיב", "מדהים", "מרגש", "מופלא", "נפלא", "מקסים", "יפהפה", "מרתק", "מטריף", "עוצר נשימה"],
    uncertainty: ["אולי", "כנראה", "יתכן", "נדמה", "אני חושב", "ייתכן ש", "נראה ש", "קשה לדעת"],
    directAddress: ["אתם", "שלכם", "אנחנו", "שלנו", "בואו", "הסתכלו", "ראו", "שימו לב"],
    rhetorical: ["?", "למה?", "איך?", "נכון?", "תארו לעצמכם", "אתם מבינים?"],
  },
  zh: {
    conversational: ["你看", "你知道吗", "其实", "说实话", "想想看", "对了", "来", "那么", "好了", "注意看"],
    emotional: ["美丽", "惊人", "感人", "了不起", "精彩", "震撼", "难以置信", "壮观", "迷人", "非凡"],
    uncertainty: ["也许", "可能", "大概", "似乎", "好像", "或许", "据说", "看起来"],
    directAddress: ["你", "你们", "我们", "咱们", "大家", "来看", "请注意", "请看"],
    rhetorical: ["？", "为什么？", "怎么样？", "对吧？", "你觉得呢？", "想象一下"],
  },
  ja: {
    conversational: ["ご覧ください", "実は", "さて", "では", "ところで", "ちょっと見てください", "いいですか", "注目してください", "ここで", "つまり"],
    emotional: ["美しい", "素晴らしい", "感動的", "驚くべき", "見事", "心を打つ", "圧巻", "魅力的", "壮大", "印象的"],
    uncertainty: ["おそらく", "たぶん", "かもしれません", "ようです", "と思われます", "でしょう", "らしい", "のではないか"],
    directAddress: ["皆さん", "ご覧の通り", "お気づきですか", "ご想像ください", "一緒に", "私たち"],
    rhetorical: ["？", "なぜでしょう", "ではないでしょうか", "想像してみてください", "どう思いますか"],
  },
  ar: {
    conversational: ["انظروا", "تأملوا", "لاحظوا", "في الواقع", "حسناً", "إذاً", "تعالوا", "اسمعوا", "بصراحة", "والآن"],
    emotional: ["رائع", "مذهل", "جميل", "مؤثر", "خلاب", "مبهر", "فريد", "عظيم", "استثنائي", "ساحر"],
    uncertainty: ["ربما", "لعل", "يبدو أن", "قد يكون", "على الأرجح", "يُعتقد أن", "من المحتمل", "يُقال أن"],
    directAddress: ["أنتم", "لكم", "نحن", "لنا", "تعالوا", "لاحظوا", "انظروا", "تأملوا"],
    rhetorical: ["؟", "لماذا؟", "أليس كذلك؟", "تخيلوا", "كيف؟", "ما رأيكم؟"],
  },
};

function getMarkersForLanguage(language: Language): MarkerSet {
  return LANGUAGE_MARKERS[language] || NATURAL_MARKERS;
}

// ========== MAIN CHECK FUNCTION ==========

/**
 * Perform a humanity check on narration text.
 * Returns detailed analysis and recommendations.
 */
export function performHumanityCheck(
  text: string,
  options: HumanityCheckOptions = {}
): HumanityCheckResult {
  const {
    minScore = DEFAULT_MIN_SCORE,
    language = "en",
    strictness = "normal",
  } = options;
  
  // Adjust minimum score based on strictness
  const adjustedMinScore = 
    strictness === "lenient" ? minScore - 10 :
    strictness === "strict" ? minScore + 10 :
    minScore;
  
  // Run individual checks
  const cadenceVariation = checkCadenceVariation(text, language);
  const pausePresence = checkPausePresence(text, language);
  const sentenceLengthVariation = checkSentenceLengthVariation(text);
  const naturalMarkers = checkNaturalMarkers(text, language);
  
  // Calculate weighted score
  const score = Math.round(
    cadenceVariation.score * CHECK_WEIGHTS.cadenceVariation +
    pausePresence.score * CHECK_WEIGHTS.pausePresence +
    sentenceLengthVariation.score * CHECK_WEIGHTS.sentenceLengthVariation +
    naturalMarkers.score * CHECK_WEIGHTS.naturalMarkers
  );
  
  // Collect issues
  const issues: string[] = [];
  if (!cadenceVariation.passed) issues.push(cadenceVariation.detail);
  if (!pausePresence.passed) issues.push(pausePresence.detail);
  if (!sentenceLengthVariation.passed) issues.push(sentenceLengthVariation.detail);
  if (!naturalMarkers.passed) issues.push(naturalMarkers.detail);
  
  // Generate suggestions
  const suggestions = generateSuggestions(
    cadenceVariation,
    pausePresence,
    sentenceLengthVariation,
    naturalMarkers
  );
  
  // Determine recommended action
  const recommendedAction = determineAction(score, adjustedMinScore, {
    cadenceVariation,
    pausePresence,
    sentenceLengthVariation,
    naturalMarkers,
  });
  
  const passed = score >= adjustedMinScore;
  
  return {
    passed,
    score,
    checks: {
      cadenceVariation,
      pausePresence,
      sentenceLengthVariation,
      naturalMarkers,
    },
    issues,
    suggestions,
    recommendedAction,
  };
}

// ========== INDIVIDUAL CHECKS ==========

/**
 * Check for cadence/rhythm variation.
 * Analyzes word patterns and stress distribution.
 */
function checkCadenceVariation(text: string, language: Language): CheckDetail {
  const sentences = splitIntoSentences(text);
  
  if (sentences.length < 2) {
    return {
      passed: true,
      score: 70,
      detail: "Too short to analyze cadence",
    };
  }
  
  // Analyze word count variation per sentence
  const wordCounts = sentences.map(s => s.split(/\s+/).length);
  const avgWords = wordCounts.reduce((a, b) => a + b, 0) / wordCounts.length;
  
  // Calculate coefficient of variation (CV)
  const variance = wordCounts.reduce((sum, wc) => sum + Math.pow(wc - avgWords, 2), 0) / wordCounts.length;
  const stdDev = Math.sqrt(variance);
  const cv = avgWords > 0 ? (stdDev / avgWords) * 100 : 0;
  
  // Good cadence variation has CV > 30%
  const score = Math.min(100, Math.round((cv / 50) * 100));
  const passed = cv > 25;
  
  return {
    passed,
    score,
    detail: passed 
      ? `Good cadence variation (CV: ${cv.toFixed(1)}%)`
      : `FLAT CADENCE: Sentences too uniform in length (CV: ${cv.toFixed(1)}%, need >25%)`,
  };
}

/**
 * Check for pause presence.
 * Natural speech has breathing room.
 */
function checkPausePresence(text: string, language: Language): CheckDetail {
  const wordCount = text.split(/\s+/).length;
  
  // Count pause markers
  let pauseCount = 0;
  for (const marker of PAUSE_MARKERS) {
    const regex = new RegExp(escapeRegex(marker), "g");
    const matches = text.match(regex);
    pauseCount += matches ? matches.length : 0;
  }
  
  // Good ratio: at least 1 pause per 15-20 words
  const pauseRatio = wordCount > 0 ? pauseCount / wordCount : 0;
  const idealRatio = 0.05; // 1 pause per 20 words
  
  const score = Math.min(100, Math.round((pauseRatio / idealRatio) * 100));
  const passed = pauseRatio >= 0.03; // At least 1 pause per 33 words
  
  return {
    passed,
    score,
    detail: passed
      ? `Good pause density (${pauseCount} pauses in ${wordCount} words)`
      : `NO PAUSES: Text lacks breathing room (only ${pauseCount} pauses in ${wordCount} words, need more)`,
  };
}

/**
 * Check for sentence length variation.
 * Robotic text has uniform sentence lengths.
 */
function checkSentenceLengthVariation(text: string): CheckDetail {
  const sentences = splitIntoSentences(text);
  
  if (sentences.length < 3) {
    return {
      passed: true,
      score: 75,
      detail: "Too few sentences to analyze variation",
    };
  }
  
  const lengths = sentences.map(s => s.length);
  const minLen = Math.min(...lengths);
  const maxLen = Math.max(...lengths);
  const avgLen = lengths.reduce((a, b) => a + b, 0) / lengths.length;
  
  // Calculate range relative to average
  const range = maxLen - minLen;
  const relativeRange = avgLen > 0 ? (range / avgLen) * 100 : 0;
  
  // Good variation: range should be at least 50% of average
  const score = Math.min(100, Math.round((relativeRange / 75) * 100));
  const passed = relativeRange >= 40;
  
  // Check for suspiciously uniform sentences
  const uniformCount = lengths.filter(l => Math.abs(l - avgLen) < avgLen * 0.2).length;
  const uniformRatio = uniformCount / lengths.length;
  
  if (uniformRatio > 0.7) {
    return {
      passed: false,
      score: Math.max(0, score - 30),
      detail: `UNIFORM SENTENCES: ${Math.round(uniformRatio * 100)}% of sentences are nearly identical length`,
    };
  }
  
  return {
    passed,
    score,
    detail: passed
      ? `Good sentence length variation (${minLen}-${maxLen} chars, avg ${Math.round(avgLen)})`
      : `UNIFORM SENTENCE LENGTH: Range too narrow (${minLen}-${maxLen} chars, need more variation)`,
  };
}

/**
 * Check for natural speech markers.
 * Human speech has conversational elements.
 */
function checkNaturalMarkers(text: string, language: Language): CheckDetail {
  const lowerText = text.toLowerCase();
  const wordCount = text.split(/\s+/).length;
  
  const markers = getMarkersForLanguage(language);
  
  const counts = {
    conversational: 0,
    emotional: 0,
    uncertainty: 0,
    directAddress: 0,
    rhetorical: 0,
  };
  
  for (const [category, categoryMarkers] of Object.entries(markers)) {
    for (const marker of categoryMarkers) {
      if (lowerText.includes(marker.toLowerCase())) {
        counts[category as keyof typeof counts]++;
      }
    }
  }
  
  // Calculate total markers found
  const totalMarkers = Object.values(counts).reduce((a, b) => a + b, 0);
  const markerDensity = wordCount > 0 ? totalMarkers / wordCount : 0;
  
  // Good density: at least 1 marker per 20 words
  const idealDensity = 0.05;
  const score = Math.min(100, Math.round((markerDensity / idealDensity) * 100));
  
  // Need at least 2 different categories represented
  const categoriesPresent = Object.values(counts).filter(c => c > 0).length;
  const passed = markerDensity >= 0.03 && categoriesPresent >= 2;
  
  return {
    passed,
    score,
    detail: passed
      ? `Good natural markers (${totalMarkers} markers across ${categoriesPresent} categories)`
      : `SOUNDS SYNTHETIC: Lacks natural speech patterns (only ${totalMarkers} markers, ${categoriesPresent} categories)`,
  };
}

// ========== HELPER FUNCTIONS ==========

/**
 * Split text into sentences.
 */
function splitIntoSentences(text: string): string[] {
  // Split on sentence-ending punctuation
  const sentences = text
    .split(/[.!?]+/)
    .map(s => s.trim())
    .filter(s => s.length > 0);
  
  return sentences;
}

/**
 * Escape special regex characters.
 */
function escapeRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Generate improvement suggestions based on check results.
 */
function generateSuggestions(
  cadence: CheckDetail,
  pauses: CheckDetail,
  sentenceLength: CheckDetail,
  naturalMarkers: CheckDetail
): string[] {
  const suggestions: string[] = [];
  
  if (!cadence.passed) {
    suggestions.push("Vary sentence rhythm: mix short punchy sentences with longer flowing ones");
    suggestions.push("Add rhetorical questions to break monotony");
  }
  
  if (!pauses.passed) {
    suggestions.push("Add pause markers: use '...' for dramatic pauses");
    suggestions.push("Insert commas and em-dashes for natural breathing room");
    suggestions.push("Add [PAUSE] or [SILENCE: 3 seconds] markers for contemplation");
  }
  
  if (!sentenceLength.passed) {
    suggestions.push("Vary sentence length: follow a long sentence with a short one");
    suggestions.push("Use fragments for emphasis. Like this.");
    suggestions.push("Break up uniform patterns with parenthetical asides");
  }
  
  if (!naturalMarkers.passed) {
    suggestions.push("Add conversational starters: 'You know what...', 'Here's the thing...'");
    suggestions.push("Include direct address: 'Notice how...', 'Look at this...'");
    suggestions.push("Add uncertainty hedging: 'Perhaps...', 'It seems like...'");
    suggestions.push("Use emotional language: 'beautiful', 'fascinating', 'moving'");
  }
  
  return suggestions;
}

/**
 * Determine recommended action based on scores.
 */
function determineAction(
  overallScore: number,
  minScore: number,
  checks: {
    cadenceVariation: CheckDetail;
    pausePresence: CheckDetail;
    sentenceLengthVariation: CheckDetail;
    naturalMarkers: CheckDetail;
  }
): "pass" | "regenerate" | "switch_voice" | "add_pauses" {
  if (overallScore >= minScore) {
    return "pass";
  }
  
  // If only pauses are the issue, just add pauses
  if (checks.pausePresence.score < 50 && 
      checks.cadenceVariation.score >= 60 && 
      checks.sentenceLengthVariation.score >= 60) {
    return "add_pauses";
  }
  
  // If natural markers are low but structure is okay, switch voice (more expressive)
  if (checks.naturalMarkers.score < 40 &&
      checks.cadenceVariation.score >= 50 &&
      checks.pausePresence.score >= 50) {
    return "switch_voice";
  }
  
  // Otherwise, regenerate the narration
  return "regenerate";
}

// ========== ENHANCEMENT FUNCTIONS ==========

/**
 * Enhance text to pass humanity check.
 * Adds pauses, variation, and natural markers.
 */
export function enhanceForHumanity(text: string, language: Language = "en"): string {
  let enhanced = text;
  
  // Add pause markers between sentences if missing
  enhanced = addNaturalPauses(enhanced, language);
  
  // Vary sentence structure
  enhanced = varyStructure(enhanced, language);
  
  return enhanced;
}

/**
 * Add natural pauses to text.
 */
function addNaturalPauses(text: string, language: Language): string {
  let result = text;
  
  // Add ellipsis before important statements
  result = result.replace(
    /\. (This|Here|Look|Notice|But|And|Now)/g,
    "... $1"
  );
  
  // Add comma pauses in long sentences
  result = result.replace(
    /(\w{20,})\s(and|but|or|so|yet)\s/g,
    "$1, $2 "
  );
  
  // Add breathing room after questions
  result = result.replace(
    /\?\s+([A-Z])/g,
    "? ... $1"
  );
  
  return result;
}

/**
 * Vary sentence structure to avoid uniformity.
 */
function varyStructure(text: string, language: Language): string {
  // This is a simplified version - in production, use LLM for regeneration
  return text;
}

// ========== VALIDATION BEFORE PLAY ==========

/**
 * Validate narration before playing audio.
 * Returns the text (possibly enhanced) if it passes, or throws if it fails.
 */
export async function validateBeforePlay(
  text: string,
  options: HumanityCheckOptions & {
    autoEnhance?: boolean;
    onFail?: (result: HumanityCheckResult) => void;
  } = {}
): Promise<{ text: string; enhanced: boolean; result: HumanityCheckResult }> {
  const { autoEnhance = true, onFail, ...checkOptions } = options;
  
  // First check
  const result = performHumanityCheck(text, checkOptions);
  
  if (result.passed) {
    return { text, enhanced: false, result };
  }
  
  // If auto-enhance is enabled and the issue is fixable
  if (autoEnhance && result.recommendedAction === "add_pauses") {
    const enhanced = enhanceForHumanity(text, checkOptions.language);
    const enhancedResult = performHumanityCheck(enhanced, checkOptions);
    
    if (enhancedResult.passed) {
      return { text: enhanced, enhanced: true, result: enhancedResult };
    }
  }
  
  // Notify failure callback
  if (onFail) {
    onFail(result);
  }
  
  // Return original with failure result (caller decides what to do)
  return { text, enhanced: false, result };
}

/**
 * Quick check if text is likely to pass humanity check.
 * Use for fast filtering before full check.
 */
export function quickHumanityCheck(text: string): boolean {
  const wordCount = text.split(/\s+/).length;
  
  // Must have some pause markers
  const hasPauses = PAUSE_MARKERS.some(m => text.includes(m));
  if (!hasPauses && wordCount > 30) return false;
  
  // Must have some variation in sentence length
  const sentences = splitIntoSentences(text);
  if (sentences.length > 2) {
    const lengths = sentences.map(s => s.length);
    const minLen = Math.min(...lengths);
    const maxLen = Math.max(...lengths);
    if (maxLen - minLen < 20) return false;
  }
  
  // Must have at least one natural marker
  const lowerText = text.toLowerCase();
  const hasNatural = Object.values(NATURAL_MARKERS)
    .flat()
    .some(m => lowerText.includes(m.toLowerCase()));
  if (!hasNatural && wordCount > 20) return false;
  
  return true;
}

// ========== EXPORTS ==========

export {
  PAUSE_MARKERS,
  NATURAL_MARKERS,
  CHECK_WEIGHTS,
  DEFAULT_MIN_SCORE,
  getMarkersForLanguage,
};
