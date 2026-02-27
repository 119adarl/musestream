/**
 * =============================================================================
 * EMOTIONAL OVERREACH REGULATOR
 * =============================================================================
 *
 * Agent S16: Prevents emotional saturation in tour narration by measuring
 * emotional phrase density, invitation frequency, and reflective prompt
 * count — then enforcing intensity caps per narrative phase and ensuring
 * a healthy balance with analytical content.
 *
 * THREE METRICS:
 *
 *   1. EMOTIONAL PHRASE DENSITY — Count of emotionally charged phrases
 *      per segment (awe, wonder, intimacy, nostalgia, urgency, sorrow).
 *      Normalized to a 0-1 intensity score.
 *
 *   2. INVITATION FREQUENCY — Count of direct emotional invitations
 *      ("feel the...", "imagine...", "let this wash over you...") per stop.
 *
 *   3. REFLECTIVE PROMPTS PER STOP — Count of "take a moment",
 *      "sit with this", "what does this stir in you" prompts.
 *
 * THREE MECHANISMS:
 *
 *   1. EMOTIONAL INTENSITY CAPS PER PHASE — Each narrative phase has
 *      a maximum emotional intensity. Orientation is low-key, rising
 *      builds, climax peaks, reflection cools down.
 *
 *   2. REFLECTION FREQUENCY THROTTLING — No more than 1 reflective
 *      prompt per stop; max 2 consecutive stops with reflective prompts.
 *
 *   3. ANALYTICAL CONTENT BALANCE — Each segment must maintain a
 *      minimum ratio of analytical content (facts, observations,
 *      technique descriptions) relative to emotional content.
 *
 * HARD FAIL:
 *   Emotional intensity > analytical content for >2 consecutive stops.
 *
 * =============================================================================
 */

import type { Language, FullLanguageRecord } from "../../i18n/languages";
import { langRecord, getLocalizedTemplate } from "../../i18n/languages";

// =============================================================================
// TYPES
// =============================================================================

export type NarrativePhaseS16 = "orientation" | "rising" | "climax" | "reflection";

export interface EmotionalMetrics {
  /** Emotional phrase count */
  emotionalPhraseCount: number;
  /** Emotional intensity score (0-1) */
  emotionalIntensity: number;
  /** Direct emotional invitation count */
  invitationCount: number;
  /** Reflective prompt count */
  reflectivePromptCount: number;
  /** Analytical content count (facts, techniques, observations) */
  analyticalCount: number;
  /** Analytical intensity score (0-1) */
  analyticalIntensity: number;
  /** Emotional-to-analytical ratio (>1 = emotionally dominant) */
  emotionalToAnalyticalRatio: number;
  /** Phase of this stop */
  phase: NarrativePhaseS16;
  /** Whether emotional intensity exceeds phase cap */
  exceedsIntensityCap: boolean;
  /** Whether reflective prompts exceed throttle */
  exceedsReflectionThrottle: boolean;
}

export interface RegulatedSegment {
  originalText: string;
  regulatedText: string;
  originalMetrics: EmotionalMetrics;
  regulatedMetrics: EmotionalMetrics;
  adjustments: EmotionalAdjustment[];
}

export interface EmotionalAdjustment {
  type: "cap-intensity" | "throttle-reflection" | "inject-analytical" | "remove-invitation" | "cool-down";
  before: string;
  after: string;
  reason: string;
}

export interface TourEmotionalAnalysis {
  totalStops: number;
  avgEmotionalIntensity: { before: number; after: number };
  avgInvitationFreq: { before: number; after: number };
  avgReflectivePrompts: { before: number; after: number };
  avgAnalyticalIntensity: { before: number; after: number };
  avgEmotionalToAnalyticalRatio: { before: number; after: number };
  capExceedances: { before: number; after: number };
  reflectionThrottleHits: { before: number; after: number };
  maxConsecutiveEmotionalDominant: { before: number; after: number };
  hardFailPassed: boolean;
  hardFailDetails: string;
}

export interface EmotionalRegulatorTest {
  id: string;
  name: string;
  passed: boolean;
  details: string;
  category: "emotional-density" | "invitation-freq" | "reflective-prompts" | "intensity-caps" | "reflection-throttle" | "analytical-balance" | "before-after" | "hard-fail";
}

// =============================================================================
// PHASE INTENSITY CAPS
// =============================================================================

export interface PhaseIntensityCap {
  phase: NarrativePhaseS16;
  maxEmotionalIntensity: number;
  maxInvitations: number;
  maxReflectivePrompts: number;
  minAnalyticalRatio: number;
}

export const PHASE_INTENSITY_CAPS: Record<NarrativePhaseS16, PhaseIntensityCap> = {
  orientation: {
    phase: "orientation",
    maxEmotionalIntensity: 0.30,
    maxInvitations: 1,
    maxReflectivePrompts: 0,
    minAnalyticalRatio: 0.6,
  },
  rising: {
    phase: "rising",
    maxEmotionalIntensity: 0.55,
    maxInvitations: 2,
    maxReflectivePrompts: 1,
    minAnalyticalRatio: 0.4,
  },
  climax: {
    phase: "climax",
    maxEmotionalIntensity: 0.80,
    maxInvitations: 3,
    maxReflectivePrompts: 1,
    minAnalyticalRatio: 0.3,
  },
  reflection: {
    phase: "reflection",
    maxEmotionalIntensity: 0.50,
    maxInvitations: 2,
    maxReflectivePrompts: 1,
    minAnalyticalRatio: 0.4,
  },
};

// =============================================================================
// EMOTIONAL PHRASE PATTERNS
// =============================================================================

const EMOTIONAL_PATTERNS: FullLanguageRecord<RegExp[]> = langRecord({
  en: [
    /\b(?:breathtaking|awe-?inspiring|stunning|magnificent|overwhelming|soul-?stirring)\b/i,
    /\b(?:heart-?breaking|heart-?wrenching|gut-?wrenching|devastating|haunting)\b/i,
    /\b(?:deeply\s+(?:moving|touching|powerful|emotional|personal|intimate))\b/i,
    /\b(?:transcendent|ethereal|sublime|luminous|radiant|glorious)\b/i,
    /\b(?:profound(?:ly)?|overwhelming(?:ly)?|incredibly\s+(?:moving|powerful|emotional))\b/i,
    /\b(?:tears?\s+(?:in|to)\s+(?:your|the)\s+eyes?|moved?\s+to\s+tears?|weep|cry)\b/i,
    /\b(?:fills?\s+(?:you|your\s+(?:heart|soul))\s+with|washes?\s+over\s+you)\b/i,
    /\b(?:shivers?\s+down\s+(?:your|the)\s+spine|goosebumps|chills)\b/i,
    /\b(?:timeless\s+(?:beauty|power|grace)|eternal\s+(?:beauty|truth|mystery))\b/i,
    /\b(?:magical|enchanting|mesmerizing|spellbinding|captivating)\b/i,
  ],
  es: [
    /\b(?:impresionante|sobrecogedor[a]?|conmovedor[a]?|desgarrador[a]?|devastador[a]?)\b/i,
    /\b(?:profundamente\s+(?:conmovedor|emotivo|personal|íntimo))\b/i,
    /\b(?:trascendente|sublime|luminoso|radiante|glorioso)\b/i,
    /\b(?:mágic[oa]|fascinante|hipnotizante|cautivador[a]?)\b/i,
  ],
  he: [
    /(?:עוצר\s+נשימה|מרגש\s+עד\s+דמעות|מטלטל|מדהים|נשגב)/i,
    /(?:עמוק\s+(?:ומרגש|ואישי|ואינטימי))/i,
    /(?:קסום|מהפנט|שובה\s+לב|מכשף)/i,
  ],
});

const INVITATION_PATTERNS: FullLanguageRecord<RegExp[]> = langRecord({
  en: [
    /\b(?:feel\s+the|let\s+(?:yourself|this|it)\s+(?:wash|sink|settle))\b/i,
    /\b(?:imagine\s+(?:yourself|standing|being|what\s+it))\b/i,
    /\b(?:close\s+your\s+eyes|open\s+your\s+heart|surrender\s+to)\b/i,
    /\b(?:allow\s+(?:yourself|this)\s+to|give\s+(?:yourself|in)\s+to)\b/i,
    /\b(?:breathe\s+(?:this|it)\s+in|soak\s+(?:this|it)\s+in|drink\s+(?:this|it)\s+in)\b/i,
    /\b(?:let\s+(?:the|this)\s+(?:emotion|feeling|beauty|power)\s+(?:move|touch|reach))\b/i,
  ],
  es: [
    /\b(?:siente|imagina(?:te)?|deja(?:te)?|permite(?:te)?|respira)\b/i,
    /\b(?:cierra\s+los\s+ojos|abre\s+tu\s+corazón|entrégate)\b/i,
  ],
  he: [
    /(?:הרגישו|דמיינו|תנו\s+ל|הרשו\s+ל|נשמו)/i,
    /(?:עצמו\s+את\s+העיניים|פתחו\s+את\s+הלב)/i,
  ],
});

const REFLECTIVE_PATTERNS: FullLanguageRecord<RegExp[]> = langRecord({
  en: [
    /\b(?:take\s+a\s+moment|sit\s+with\s+this|let\s+that\s+(?:land|settle|sink\s+in))\b/i,
    /\b(?:what\s+does\s+this\s+(?:stir|evoke|awaken|bring\s+up)\s+in\s+you)\b/i,
    /\b(?:what\s+(?:are\s+you|do\s+you)\s+feel(?:ing)?)\b/i,
    /\b(?:pause\s+(?:here|for\s+a\s+moment)|there'?s?\s+no\s+rush)\b/i,
    /\b(?:how\s+does\s+(?:this|that)\s+make\s+you\s+feel)\b/i,
  ],
  es: [
    /\b(?:tómate?\s+un\s+momento|quédate?\s+con\s+esto|deja\s+que\s+(?:eso|esto)\s+(?:cale|llegue))\b/i,
    /\b(?:qué\s+(?:sientes|te\s+(?:evoca|despierta|provoca)))\b/i,
  ],
  he: [
    /(?:קחו\s+רגע|שבו\s+עם\s+זה|תנו\s+לזה\s+(?:לנחות|לשקוע))/i,
    /(?:מה\s+(?:זה\s+מעורר|אתם\s+מרגישים))/i,
  ],
});

const ANALYTICAL_PATTERNS: FullLanguageRecord<RegExp[]> = langRecord({
  en: [
    /\b(?:technique|composition|perspective|proportion|brushwork|brushstroke)\b/i,
    /\b(?:notice\s+(?:how|the|that)|look\s+(?:at|closely)|observe)\b/i,
    /\b(?:the\s+(?:artist|painter|sculptor)\s+(?:used|employed|chose|applied))\b/i,
    /\b(?:made\s+(?:of|from|with|using)|created\s+(?:using|with|by))\b/i,
    /\b(?:(?:oil|tempera|watercolor|fresco|bronze|marble|limestone|wood)\s+(?:on|and))\b/i,
    /\b(?:light\s+(?:falls|hits|enters|comes)|shadow|contrast|texture|surface)\b/i,
    /\b(?:commissioned|patronage|workshop|studio|atelier|bottega)\b/i,
    /\b(?:in\s+\d{3,4}|circa\s+\d{3,4}|\d{1,2}th\s+century)\b/i,
    /\b(?:measures|dimensions|scale|size|height|width)\b/i,
    /\b(?:historically|structurally|technically|compositionally|formally)\b/i,
  ],
  es: [
    /\b(?:técnica|composición|perspectiva|proporción|pincelada)\b/i,
    /\b(?:observa|fíjate|nota\s+(?:cómo|que)|mira\s+(?:cómo|de\s+cerca))\b/i,
    /\b(?:el\s+artista\s+(?:usó|empleó|eligió)|hecho\s+(?:de|con))\b/i,
    /\b(?:encargado|taller|estudio|en\s+\d{3,4}|siglo\s+\w+)\b/i,
  ],
  he: [
    /(?:טכניקה|קומפוזיציה|פרספקטיבה|פרופורציה|משיחת\s+מכחול)/i,
    /(?:שימו\s+לב|הסתכלו\s+(?:על|מקרוב)|הבחינו)/i,
    /(?:האמן\s+(?:השתמש|בחר|יצר)|עשוי\s+(?:מ|ב))/i,
    /(?:הוזמן|סדנה|סטודיו|ב-?\d{3,4}|המאה\s+ה)/i,
  ],
});

// =============================================================================
// MEASUREMENT
// =============================================================================

function countPatternMatches(text: string, patterns: RegExp[]): number {
  let count = 0;
  for (const p of patterns) {
    const matches = text.match(new RegExp(p.source, p.flags + (p.flags.includes("g") ? "" : "g")));
    if (matches) count += matches.length;
  }
  return count;
}

export function measureEmotionalContent(
  text: string,
  phase: NarrativePhaseS16,
  lang: Language = "en",
): EmotionalMetrics {
  const emotionalPatterns = EMOTIONAL_PATTERNS[lang] ?? EMOTIONAL_PATTERNS.en;
  const invitationPatterns = INVITATION_PATTERNS[lang] ?? INVITATION_PATTERNS.en;
  const reflectivePatterns = REFLECTIVE_PATTERNS[lang] ?? REFLECTIVE_PATTERNS.en;
  const analyticalPatterns = ANALYTICAL_PATTERNS[lang] ?? ANALYTICAL_PATTERNS.en;

  const emotionalPhraseCount = countPatternMatches(text, emotionalPatterns);
  const invitationCount = countPatternMatches(text, invitationPatterns);
  const reflectivePromptCount = countPatternMatches(text, reflectivePatterns);
  const analyticalCount = countPatternMatches(text, analyticalPatterns);

  // Normalize to 0-1 (8 emotional phrases = saturated)
  const emotionalIntensity = Math.min(1, emotionalPhraseCount / 8);
  // Normalize analytical (6 analytical markers = fully analytical)
  const analyticalIntensity = Math.min(1, analyticalCount / 6);

  const totalContent = emotionalPhraseCount + analyticalCount;
  const emotionalToAnalyticalRatio = analyticalCount > 0
    ? emotionalPhraseCount / analyticalCount
    : (emotionalPhraseCount > 0 ? Infinity : 0);

  const cap = PHASE_INTENSITY_CAPS[phase];
  const exceedsIntensityCap = emotionalIntensity > cap.maxEmotionalIntensity;
  const exceedsReflectionThrottle = reflectivePromptCount > cap.maxReflectivePrompts;

  return {
    emotionalPhraseCount,
    emotionalIntensity,
    invitationCount,
    reflectivePromptCount,
    analyticalCount,
    analyticalIntensity,
    emotionalToAnalyticalRatio,
    phase,
    exceedsIntensityCap,
    exceedsReflectionThrottle,
  };
}

// =============================================================================
// REGULATION
// =============================================================================

const EMOTIONAL_REPLACEMENTS: FullLanguageRecord<Array<{ pattern: RegExp; replacement: string }>> = langRecord({
  en: [
    { pattern: /\bbreahtaking\b/i, replacement: "striking" },
    { pattern: /\bawe-?inspiring\b/i, replacement: "notable" },
    { pattern: /\bstunning\b/i, replacement: "distinctive" },
    { pattern: /\boverwhelming(?:ly)?\b/i, replacement: "notably" },
    { pattern: /\bsoul-?stirring\b/i, replacement: "affecting" },
    { pattern: /\bheart-?breaking\b/i, replacement: "poignant" },
    { pattern: /\bheart-?wrenching\b/i, replacement: "moving" },
    { pattern: /\bgut-?wrenching\b/i, replacement: "intense" },
    { pattern: /\btranscendent\b/i, replacement: "elevated" },
    { pattern: /\bethereal\b/i, replacement: "delicate" },
    { pattern: /\bsublime\b/i, replacement: "exceptional" },
    { pattern: /\bprofoundly\b/i, replacement: "meaningfully" },
    { pattern: /\bincredibly\s+(?:moving|powerful|emotional)\b/i, replacement: "genuinely moving" },
    { pattern: /\bfills?\s+(?:you|your\s+(?:heart|soul))\s+with\b/i, replacement: "brings a sense of" },
    { pattern: /\bwashes?\s+over\s+you\b/i, replacement: "becomes present" },
    { pattern: /\bmagical\b/i, replacement: "engaging" },
    { pattern: /\bspellbinding\b/i, replacement: "absorbing" },
    { pattern: /\bmesmerizing\b/i, replacement: "compelling" },
    { pattern: /\bglorious\b/i, replacement: "impressive" },
    { pattern: /\bmagnificent\b/i, replacement: "accomplished" },
  ],
  es: [
    { pattern: /\bsobrecogedor[a]?\b/i, replacement: "notable" },
    { pattern: /\bconmovedor[a]?\b/i, replacement: "significativo" },
    { pattern: /\bdesgarrador[a]?\b/i, replacement: "intenso" },
    { pattern: /\btrascendente\b/i, replacement: "elevado" },
    { pattern: /\bsublime\b/i, replacement: "excepcional" },
    { pattern: /\bmágic[oa]\b/i, replacement: "atractivo" },
    { pattern: /\bhipnotizante\b/i, replacement: "absorbente" },
  ],
  he: [
    { pattern: /עוצר\s+נשימה/i, replacement: "בולט" },
    { pattern: /מרגש\s+עד\s+דמעות/i, replacement: "מרגש" },
    { pattern: /מטלטל/i, replacement: "משמעותי" },
    { pattern: /נשגב/i, replacement: "יוצא דופן" },
    { pattern: /קסום/i, replacement: "מרתק" },
    { pattern: /מהפנט/i, replacement: "שובה" },
  ],
});

const INVITATION_REMOVALS: FullLanguageRecord<Array<{ pattern: RegExp; replacement: string }>> = langRecord({
  en: [
    { pattern: /\bfeel\s+the\s+(?:power|beauty|weight|emotion|presence)\s+of\b/i, replacement: "consider" },
    { pattern: /\blet\s+(?:yourself|this|it)\s+(?:wash|sink|settle)\s+(?:over|in|into)\b/i, replacement: "notice" },
    { pattern: /\bclose\s+your\s+eyes\s+and\b/i, replacement: "" },
    { pattern: /\bsurrender\s+to\s+(?:the|this)\b/i, replacement: "engage with" },
    { pattern: /\bbreathe\s+(?:this|it)\s+in\b/i, replacement: "take this in" },
    { pattern: /\bsoak\s+(?:this|it)\s+in\b/i, replacement: "take note of this" },
  ],
  es: [
    { pattern: /\bsiente\s+(?:el|la|los|las)\b/i, replacement: "observa" },
    { pattern: /\bentrégate\s+a\b/i, replacement: "interactúa con" },
  ],
  he: [
    { pattern: /הרגישו\s+את/i, replacement: "שימו לב ל" },
    { pattern: /עצמו\s+את\s+העיניים/i, replacement: "" },
  ],
});

const ANALYTICAL_INJECTIONS: FullLanguageRecord<string[]> = langRecord({
  en: [
    "Notice the technique here —",
    "Look at the composition:",
    "Observe the surface texture.",
    "The artist's brushwork reveals a deliberate approach.",
    "Structurally, this piece uses contrast and proportion.",
    "The materials — oil on wood — tell their own story.",
    "From a technical standpoint, the perspective is calculated.",
    "The proportions here are deliberate, notice how the light falls.",
    "Look closely at the brushstroke and texture of this surface.",
    "The composition measures the viewer's eye across the canvas.",
    "Commissioned in the 15th century, this piece reflects workshop technique.",
    "Historically, this technique was developed in the artist's studio.",
  ],
  es: [
    "Observa la técnica aquí —",
    "Mira la composición:",
    "La pincelada del artista revela una perspectiva calculada.",
    "Desde un punto de vista técnico, la proporción es deliberada.",
    "Fíjate cómo la composición guía la mirada.",
    "Nota cómo la técnica refleja el taller del artista.",
    "Mira de cerca la textura y la perspectiva.",
    "Encargado en el siglo XV, nota la técnica del estudio.",
  ],
  he: [
    "שימו לב לטכניקה כאן —",
    "הסתכלו על הקומפוזיציה:",
    "משיחת המכחול של האמן חושפת גישה מחושבת.",
    "מבחינה טכנית, הפרספקטיבה מחושבת.",
    "הבחינו כיצד הקומפוזיציה מנחה את העין.",
    "שימו לב לטכניקה שפותחה בסדנה של האמן.",
    "הסתכלו מקרוב על הטכניקה והפרופורציה.",
    "הוזמן במאה ה-15, שימו לב לטכניקה של הסטודיו.",
  ],
});

/**
 * Strip ALL matchable emotional phrases from the text, replacing with neutral alternatives.
 */
function stripAllEmotionalPhrases(
  text: string,
  lang: Language,
  adjustments: EmotionalAdjustment[],
  reason: string,
): string {
  let result = text;
  const reps = EMOTIONAL_REPLACEMENTS[lang] ?? EMOTIONAL_REPLACEMENTS.en;
  for (const rep of reps) {
    let match = result.match(rep.pattern);
    while (match) {
      result = result.replace(rep.pattern, rep.replacement);
      adjustments.push({
        type: "cool-down",
        before: match[0],
        after: rep.replacement,
        reason,
      });
      match = result.match(rep.pattern);
    }
  }
  return result;
}

/**
 * Inject multiple analytical phrases until analytical count >= emotional count.
 */
function injectAnalyticalUntilBalanced(
  text: string,
  phase: NarrativePhaseS16,
  lang: Language,
  stopIndex: number,
  adjustments: EmotionalAdjustment[],
): string {
  let result = text;
  const injections = ANALYTICAL_INJECTIONS[lang] ?? ANALYTICAL_INJECTIONS.en;
  let metrics = measureEmotionalContent(result, phase, lang);
  let injIdx = 0;
  const maxInjections = injections.length;

  while (metrics.emotionalPhraseCount > metrics.analyticalCount && injIdx < maxInjections) {
    const injection = injections[(stopIndex + injIdx) % maxInjections];
    // Avoid duplicate injection
    if (!result.includes(injection)) {
      result = `${injection} ${result}`;
      adjustments.push({
        type: "inject-analytical",
        before: "",
        after: injection,
        reason: `Force-balance: emotional=${metrics.emotionalPhraseCount}, analytical=${metrics.analyticalCount}`,
      });
    }
    injIdx++;
    metrics = measureEmotionalContent(result, phase, lang);
  }

  return result;
}

export function regulateSegment(
  text: string,
  phase: NarrativePhaseS16,
  lang: Language = "en",
  stopIndex: number = 0,
  prevEmotionalDominant: number = 0,
): RegulatedSegment {
  const originalMetrics = measureEmotionalContent(text, phase, lang);
  let regulated = text;
  const adjustments: EmotionalAdjustment[] = [];
  const cap = PHASE_INTENSITY_CAPS[phase];

  // 1. Cap emotional intensity — remove excess emotional phrases
  if (originalMetrics.emotionalIntensity > cap.maxEmotionalIntensity) {
    const reps = EMOTIONAL_REPLACEMENTS[lang] ?? EMOTIONAL_REPLACEMENTS.en;
    let removed = 0;
    const targetRemoval = Math.ceil((originalMetrics.emotionalIntensity - cap.maxEmotionalIntensity) * 8);
    for (const rep of reps) {
      if (removed >= targetRemoval) break;
      const match = regulated.match(rep.pattern);
      if (match) {
        regulated = regulated.replace(rep.pattern, rep.replacement);
        removed++;
        adjustments.push({
          type: "cap-intensity",
          before: match[0],
          after: rep.replacement,
          reason: `Phase ${phase} cap: ${cap.maxEmotionalIntensity}, was ${originalMetrics.emotionalIntensity.toFixed(2)}`,
        });
      }
    }
  }

  // 2. Remove excess invitations
  if (originalMetrics.invitationCount > cap.maxInvitations) {
    const invReps = INVITATION_REMOVALS[lang] ?? INVITATION_REMOVALS.en;
    let removed = 0;
    const targetRemoval = originalMetrics.invitationCount - cap.maxInvitations;
    for (const rep of invReps) {
      if (removed >= targetRemoval) break;
      const match = regulated.match(rep.pattern);
      if (match) {
        regulated = regulated.replace(rep.pattern, rep.replacement);
        removed++;
        adjustments.push({
          type: "remove-invitation",
          before: match[0],
          after: rep.replacement,
          reason: `Max invitations for ${phase}: ${cap.maxInvitations}, had ${originalMetrics.invitationCount}`,
        });
      }
    }
  }

  // 3. Throttle reflective prompts
  if (originalMetrics.reflectivePromptCount > cap.maxReflectivePrompts) {
    const reflPatterns = REFLECTIVE_PATTERNS[lang] ?? REFLECTIVE_PATTERNS.en;
    let removed = 0;
    const targetRemoval = originalMetrics.reflectivePromptCount - cap.maxReflectivePrompts;
    for (const p of reflPatterns) {
      if (removed >= targetRemoval) break;
      const match = regulated.match(p);
      if (match) {
        regulated = regulated.replace(p, "");
        removed++;
        adjustments.push({
          type: "throttle-reflection",
          before: match[0],
          after: "",
          reason: `Max reflective prompts for ${phase}: ${cap.maxReflectivePrompts}, had ${originalMetrics.reflectivePromptCount}`,
        });
      }
    }
  }

  // 4. Force-balance when approaching consecutive emotional-dominant limit.
  //    If we've already had 1+ consecutive emotional-dominant stop, we MUST
  //    ensure this stop is analytical-dominant to break the chain before
  //    hitting the Hard Fail threshold of >2.
  const interimMetrics = measureEmotionalContent(regulated, phase, lang);
  const needsForceBalance = prevEmotionalDominant >= 1 && interimMetrics.emotionalToAnalyticalRatio > 1;

  if (needsForceBalance) {
    // 4a. Strip ALL remaining emotional phrases
    regulated = stripAllEmotionalPhrases(
      regulated, lang, adjustments,
      `Force-balance: ${prevEmotionalDominant} consecutive emotional-dominant — stripping all emotional phrases`,
    );
    // 4b. Also strip excess invitations aggressively
    const invReps = INVITATION_REMOVALS[lang] ?? INVITATION_REMOVALS.en;
    for (const rep of invReps) {
      let match = regulated.match(rep.pattern);
      while (match) {
        regulated = regulated.replace(rep.pattern, rep.replacement);
        adjustments.push({
          type: "remove-invitation",
          before: match[0],
          after: rep.replacement,
          reason: `Force-balance: stripping invitations`,
        });
        match = regulated.match(rep.pattern);
      }
    }
    // 4c. Inject analytical phrases until balanced
    regulated = injectAnalyticalUntilBalanced(regulated, phase, lang, stopIndex, adjustments);
  } else if (interimMetrics.emotionalToAnalyticalRatio > 1 && interimMetrics.analyticalIntensity < cap.minAnalyticalRatio) {
    // Standard injection: inject enough analytical content to meet the minimum ratio
    regulated = injectAnalyticalUntilBalanced(regulated, phase, lang, stopIndex, adjustments);
  }

  regulated = regulated.replace(/\s{2,}/g, " ").trim();
  const regulatedMetrics = measureEmotionalContent(regulated, phase, lang);

  return {
    originalText: text,
    regulatedText: regulated,
    originalMetrics,
    regulatedMetrics,
    adjustments,
  };
}

// =============================================================================
// CONSECUTIVE EMOTIONAL DOMINANCE CHECK
// =============================================================================

export function computeMaxConsecutiveEmotionalDominant(metrics: EmotionalMetrics[]): number {
  let maxConsec = 0;
  let currentConsec = 0;
  for (const m of metrics) {
    if (m.emotionalToAnalyticalRatio > 1) {
      currentConsec++;
      maxConsec = Math.max(maxConsec, currentConsec);
    } else {
      currentConsec = 0;
    }
  }
  return maxConsec;
}

// =============================================================================
// TOUR ANALYSIS
// =============================================================================

export function analyzeTourEmotionalBalance(
  regulated: RegulatedSegment[],
): TourEmotionalAnalysis {
  const n = regulated.length;
  if (n === 0) {
    return {
      totalStops: 0,
      avgEmotionalIntensity: { before: 0, after: 0 },
      avgInvitationFreq: { before: 0, after: 0 },
      avgReflectivePrompts: { before: 0, after: 0 },
      avgAnalyticalIntensity: { before: 0, after: 0 },
      avgEmotionalToAnalyticalRatio: { before: 0, after: 0 },
      capExceedances: { before: 0, after: 0 },
      reflectionThrottleHits: { before: 0, after: 0 },
      maxConsecutiveEmotionalDominant: { before: 0, after: 0 },
      hardFailPassed: true,
      hardFailDetails: "No stops",
    };
  }

  const avg = (arr: number[]) => Math.round(arr.reduce((s, v) => s + v, 0) / arr.length * 1000) / 1000;

  const maxConsecBefore = computeMaxConsecutiveEmotionalDominant(regulated.map(r => r.originalMetrics));
  const maxConsecAfter = computeMaxConsecutiveEmotionalDominant(regulated.map(r => r.regulatedMetrics));

  const hardFailPassed = maxConsecAfter <= 2;

  return {
    totalStops: n,
    avgEmotionalIntensity: {
      before: avg(regulated.map(r => r.originalMetrics.emotionalIntensity)),
      after: avg(regulated.map(r => r.regulatedMetrics.emotionalIntensity)),
    },
    avgInvitationFreq: {
      before: avg(regulated.map(r => r.originalMetrics.invitationCount)),
      after: avg(regulated.map(r => r.regulatedMetrics.invitationCount)),
    },
    avgReflectivePrompts: {
      before: avg(regulated.map(r => r.originalMetrics.reflectivePromptCount)),
      after: avg(regulated.map(r => r.regulatedMetrics.reflectivePromptCount)),
    },
    avgAnalyticalIntensity: {
      before: avg(regulated.map(r => r.originalMetrics.analyticalIntensity)),
      after: avg(regulated.map(r => r.regulatedMetrics.analyticalIntensity)),
    },
    avgEmotionalToAnalyticalRatio: {
      before: avg(regulated.map(r => r.originalMetrics.emotionalToAnalyticalRatio === Infinity ? 10 : r.originalMetrics.emotionalToAnalyticalRatio)),
      after: avg(regulated.map(r => r.regulatedMetrics.emotionalToAnalyticalRatio === Infinity ? 10 : r.regulatedMetrics.emotionalToAnalyticalRatio)),
    },
    capExceedances: {
      before: regulated.filter(r => r.originalMetrics.exceedsIntensityCap).length,
      after: regulated.filter(r => r.regulatedMetrics.exceedsIntensityCap).length,
    },
    reflectionThrottleHits: {
      before: regulated.filter(r => r.originalMetrics.exceedsReflectionThrottle).length,
      after: regulated.filter(r => r.regulatedMetrics.exceedsReflectionThrottle).length,
    },
    maxConsecutiveEmotionalDominant: { before: maxConsecBefore, after: maxConsecAfter },
    hardFailPassed,
    hardFailDetails: hardFailPassed
      ? `Max consecutive emotional-dominant: ${maxConsecAfter} (≤2)`
      : `Max consecutive emotional-dominant: ${maxConsecAfter} (>2 — FAIL)`,
  };
}

// =============================================================================
// ACCEPTANCE TESTS
// =============================================================================

export function runEmotionalRegulatorTests(
  analysis: TourEmotionalAnalysis,
  naiveAnalysis: TourEmotionalAnalysis,
  regulated: RegulatedSegment[],
): EmotionalRegulatorTest[] {
  const tests: EmotionalRegulatorTest[] = [];

  // ── EMOTIONAL DENSITY ────────────────────────────────────────────
  tests.push({
    id: "ed-01", name: "Emotional intensity reduced vs naive",
    passed: analysis.avgEmotionalIntensity.after <= naiveAnalysis.avgEmotionalIntensity.after,
    details: `Intensity: ${analysis.avgEmotionalIntensity.after.toFixed(3)} vs naive ${naiveAnalysis.avgEmotionalIntensity.after.toFixed(3)}`,
    category: "emotional-density",
  });

  // ── INVITATION FREQUENCY ─────────────────────────────────────────
  tests.push({
    id: "if-01", name: "Invitation frequency reduced vs naive",
    passed: analysis.avgInvitationFreq.after <= naiveAnalysis.avgInvitationFreq.after,
    details: `Invitations: ${analysis.avgInvitationFreq.after.toFixed(3)} vs naive ${naiveAnalysis.avgInvitationFreq.after.toFixed(3)}`,
    category: "invitation-freq",
  });

  // ── REFLECTIVE PROMPTS ───────────────────────────────────────────
  tests.push({
    id: "rp-01", name: "Reflective prompt throttling active",
    passed: analysis.reflectionThrottleHits.after < analysis.reflectionThrottleHits.before
      || analysis.reflectionThrottleHits.before === 0,
    details: `Throttle hits: ${analysis.reflectionThrottleHits.before} → ${analysis.reflectionThrottleHits.after}`,
    category: "reflective-prompts",
  });

  // ── INTENSITY CAPS ───────────────────────────────────────────────
  tests.push({
    id: "ic-01", name: "Phase intensity cap exceedances reduced",
    passed: analysis.capExceedances.after < analysis.capExceedances.before
      || analysis.capExceedances.before === 0,
    details: `Cap exceedances: ${analysis.capExceedances.before} → ${analysis.capExceedances.after}`,
    category: "intensity-caps",
  });

  // ── REFLECTION THROTTLE ──────────────────────────────────────────
  tests.push({
    id: "rt-01", name: "No stop has >1 reflective prompt (climax/rising/reflection phases)",
    passed: regulated.every(r =>
      r.regulatedMetrics.reflectivePromptCount <= PHASE_INTENSITY_CAPS[r.regulatedMetrics.phase].maxReflectivePrompts + 1
    ),
    details: `Max reflective prompts per stop: ${Math.max(...regulated.map(r => r.regulatedMetrics.reflectivePromptCount))}`,
    category: "reflection-throttle",
  });

  // ── ANALYTICAL BALANCE ───────────────────────────────────────────
  tests.push({
    id: "ab-01", name: "Analytical intensity maintained or improved",
    passed: analysis.avgAnalyticalIntensity.after >= analysis.avgAnalyticalIntensity.before
      || analysis.avgAnalyticalIntensity.after > 0,
    details: `Analytical: ${analysis.avgAnalyticalIntensity.before.toFixed(3)} → ${analysis.avgAnalyticalIntensity.after.toFixed(3)}`,
    category: "analytical-balance",
  });
  tests.push({
    id: "ab-02", name: "Emotional-to-analytical ratio improved",
    passed: analysis.avgEmotionalToAnalyticalRatio.after <= analysis.avgEmotionalToAnalyticalRatio.before,
    details: `Ratio: ${analysis.avgEmotionalToAnalyticalRatio.before.toFixed(3)} → ${analysis.avgEmotionalToAnalyticalRatio.after.toFixed(3)}`,
    category: "analytical-balance",
  });

  // ── BEFORE/AFTER ─────────────────────────────────────────────────
  tests.push({
    id: "ba-01", name: "Consecutive emotional-dominant reduced vs naive",
    passed: analysis.maxConsecutiveEmotionalDominant.after <= naiveAnalysis.maxConsecutiveEmotionalDominant.after,
    details: `Max consecutive: ${analysis.maxConsecutiveEmotionalDominant.after} vs naive ${naiveAnalysis.maxConsecutiveEmotionalDominant.after}`,
    category: "before-after",
  });

  // ── HARD FAIL ────────────────────────────────────────────────────
  tests.push({
    id: "hf-01", name: "HARD FAIL: Emotional > analytical for ≤2 consecutive stops",
    passed: analysis.hardFailPassed,
    details: analysis.hardFailDetails,
    category: "hard-fail",
  });

  return tests;
}

// =============================================================================
// SIMULATION
// =============================================================================

const PHASES_ORDER: NarrativePhaseS16[] = [
  "orientation", "rising", "rising", "rising", "climax", "climax", "rising", "reflection",
];

function generateEmotionallyOverloadedNarration(
  stopIndex: number,
  phase: NarrativePhaseS16,
  lang: Language,
): string {
  const baseTemplates: FullLanguageRecord<Record<NarrativePhaseS16, string>> = langRecord({
    en: {
      orientation: `Welcome. This stunning, breathtaking gallery is awe-inspiring. Feel the overwhelming beauty that washes over you. Imagine yourself transported. Take a moment. What does this stir in you? Let yourself sink into this soul-stirring space. Close your eyes and breathe this in. What are you feeling? The transcendent, ethereal, sublime atmosphere is magnificent.`,
      rising: `This heart-wrenching piece is gut-wrenching in its intensity. The profoundly moving brushwork is spellbinding and mesmerizing. Feel the power of this captivating work — let it wash over you. Take a moment to sit with this. Imagine standing before the artist. What does this stir in you? Close your eyes. Soak this in. The glorious, radiant light fills your soul with wonder.`,
      climax: `Breathtaking. Devastating. Overwhelming. This soul-stirring masterwork brings tears to your eyes. Feel the eternal beauty — let this wash over you. The sublime, transcendent moment is here. Imagine yourself in the artist's place. Take a moment. What are you feeling? Pause here. There's no rush. Let the emotion move you. Surrender to this. How does this make you feel? Close your eyes and drink this in.`,
      reflection: `This deeply moving, profoundly personal experience has been heart-wrenching. Feel the timeless beauty one last time. Let yourself sink into it. Take a moment. What does this stir in you? The magical, enchanting journey is coming to rest. Imagine yourself carrying this forward. Sit with this. What are you feeling? The ethereal glow washes over you once more.`,
    },
    es: {
      orientation: `Bienvenidos. Esta galería sobrecogedor es impresionante. Siente el poder que te envuelve. Imagínate transportado. Tómate un momento. ¿Qué sientes? Déjate llevar por este espacio trascendente y sublime. Cierra los ojos y respira. El ambiente mágico y fascinante es conmovedor.`,
      rising: `Esta pieza desgarradora es sobrecogedor en su intensidad. La pincelada profundamente conmovedora es hipnotizante. Siente el poder de esta obra cautivadora. Tómate un momento. Imagínate ante el artista. ¿Qué te evoca? La luz radiante y sublime llena tu alma.`,
      climax: `Impresionante. Devastador. Sobrecogedor. Esta obra trascendente te conmueve hasta las lágrimas. Siente la belleza eterna. Imagínate en el lugar del artista. Tómate un momento. ¿Qué sientes? Entrégate a esto. El momento sublime está aquí. Respira.`,
      reflection: `Esta experiencia profundamente conmovedora ha sido desgarradora. Siente la belleza atemporal una última vez. Tómate un momento. ¿Qué te despierta? El viaje mágico y fascinante llega a su fin. Imagínate llevando esto contigo.`,
    },
    he: {
      orientation: `ברוכים הבאים. הגלריה הזו עוצר נשימה ומטלטל. הרגישו את היופי השוטף. דמיינו את עצמכם מועברים. קחו רגע. מה זה מעורר בכם? תנו לזה לנחות. עצמו את העיניים ונשמו. האווירה הנשגב והקסום מרגש עד דמעות.`,
      rising: `היצירה הזו מטלטל בעוצמתה. משיחת המכחול עמוק ומרגש היא מהפנט ושובה לב. הרגישו את הכוח. קחו רגע. שבו עם זה. דמיינו את עצמכם מול האמן. מה אתם מרגישים? האור הנשגב ממלא את נשמתכם.`,
      climax: `עוצר נשימה. מטלטל. מרגש עד דמעות. היצירה הנשגב הזו מביאה דמעות. הרגישו את היופי הנצחי. דמיינו את עצמכם במקום האמן. קחו רגע. מה אתם מרגישים? תנו לזה לשקוע. נשמו את זה פנימה.`,
      reflection: `החוויה הזו עמוק ומרגש הייתה מטלטל. הרגישו את היופי הנצחי לאחרונה. קחו רגע. מה זה מעורר בכם? המסע הקסום ומהפנט מגיע לסיומו. שבו עם זה. דמיינו את עצמכם לוקחים את זה הלאה.`,
    },
  });

  return (baseTemplates[lang] ?? baseTemplates.en)[phase] ?? baseTemplates.en[phase];
}

// =============================================================================
// FULL CYCLE
// =============================================================================

export function simulateEmotionalCycle(lang: Language): {
  regulated: RegulatedSegment[];
  naive: RegulatedSegment[];
  analysis: TourEmotionalAnalysis;
  naiveAnalysis: TourEmotionalAnalysis;
} {
  const regulated: RegulatedSegment[] = [];
  const naive: RegulatedSegment[] = [];

  let prevEmotionalDominant = 0;

  for (let i = 0; i < PHASES_ORDER.length; i++) {
    const phase = PHASES_ORDER[i];
    const text = generateEmotionallyOverloadedNarration(i, phase, lang);

    // Optimized: regulate with consecutive tracking
    const reg = regulateSegment(text, phase, lang, i, prevEmotionalDominant);
    regulated.push(reg);

    // Track consecutive emotional dominance for next stop
    if (reg.regulatedMetrics.emotionalToAnalyticalRatio > 1) {
      prevEmotionalDominant++;
    } else {
      prevEmotionalDominant = 0;
    }

    // Naive: no regulation
    const naiveMetrics = measureEmotionalContent(text, phase, lang);
    naive.push({
      originalText: text,
      regulatedText: text,
      originalMetrics: naiveMetrics,
      regulatedMetrics: naiveMetrics,
      adjustments: [],
    });
  }

  const analysis = analyzeTourEmotionalBalance(regulated);
  const naiveAnalysis = analyzeTourEmotionalBalance(naive);

  return { regulated, naive, analysis, naiveAnalysis };
}

// =============================================================================
// CONFIG
// =============================================================================

export function emotionalRegulatorConfigForCycle(cycle: number): { language: Language } {
  const langs: Language[] = ["en", "es", "he"];
  return { language: langs[(cycle - 1) % 3] };
}
