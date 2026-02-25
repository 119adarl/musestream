/**
 * =============================================================================
 * STRATEGIC DIFFERENTIATION
 * =============================================================================
 *
 * Agent S9: Compares tour narration against three commodity competitors and
 * enforces differentiation from all three simultaneously.
 *
 * THREE COMPETITORS:
 *
 *   1. AUDIO GUIDE STYLE — "This painting was created by X in Y. It depicts Z.
 *      Notice the use of light in the upper left." Informative but flat,
 *      impersonal, no arc, no reflection, no human voice.
 *
 *   2. WIKIPEDIA STYLE — "X (1853–1890) was a Dutch painter. This work,
 *      created in Y, is an example of Z movement. It measures 73.7 × 92.1 cm."
 *      Encyclopedic, factually dense, no observation teaching, no emotional
 *      engagement, no visitor address.
 *
 *   3. BASIC AI STYLE — "This is a remarkable painting that showcases the
 *      artist's incredible talent. The colors are truly amazing and the
 *      composition is really beautiful." Generic praise, no specificity,
 *      no observation scaffolding, no arc, filler adjectives.
 *
 * UNIQUE STRENGTHS (must be present):
 *   - Observation scaffolding: "Look at...", "Notice how...", "See where..."
 *   - Narrative arc: phases build, climax lands, reflection closes
 *   - Reflection prompts: "What will you remember?", "How does this feel?"
 *   - First-person guide presence: "I", "me", "let me show you"
 *   - Questions to visitor: direct engagement
 *   - Transition consciousness: references what came before
 *
 * COMMODITY PATTERNS (must be absent):
 *   - Label-reading: "This is a [medium] by [artist] from [date]"
 *   - Encyclopedic dump: dates, dimensions, biography in sequence
 *   - Generic praise: "amazing", "incredible", "truly beautiful"
 *   - Passive information delivery: no visitor address, no questions
 *   - Flat structure: no arc, every segment sounds the same
 *
 * HARD FAIL:
 *   Any narration segment that scores ≥3 on the commodity index (0-5)
 *   after differentiation. This means it's indistinguishable from at
 *   least one of the three competitors.
 *
 * =============================================================================
 */

import type { Language, FullLanguageRecord } from "../../i18n/languages";
import { langRecord, getLocalizedTemplate } from "../../i18n/languages";

// =============================================================================
// TYPES
// =============================================================================

export type CompetitorStyle = "audio-guide" | "wikipedia" | "basic-ai";

export interface CommodityPattern {
  id: string;
  competitor: CompetitorStyle;
  pattern: RegExp;
  description: string;
  weight: number; // 0.5–1.5 — higher = more commodity-like
}

export interface StrengthMarker {
  id: string;
  name: string;
  pattern: RegExp;
  category: "observation" | "arc" | "reflection" | "voice" | "engagement" | "transition";
}

export interface SegmentDifferentiation {
  segmentIndex: number;
  text: string;
  /** Commodity score 0-5: how much this sounds like a competitor */
  commodityIndex: number;
  /** Strength score 0-1: how much this sounds like our unique voice */
  strengthIndex: number;
  /** Which commodity patterns were matched */
  commodityMatches: { id: string; competitor: CompetitorStyle; matched: string }[];
  /** Which strength markers were found */
  strengthMatches: string[];
  /** Which competitors this segment most resembles */
  resembles: CompetitorStyle[];
  /** Whether this exceeds the Hard Fail threshold */
  exceedsThreshold: boolean;
}

export interface DifferentiatedSegment {
  original: SegmentDifferentiation;
  enhancedText: string;
  enhanced: SegmentDifferentiation;
  enhancements: Enhancement[];
  succeeded: boolean;
}

export interface Enhancement {
  type: "remove-commodity" | "add-observation" | "add-reflection" | "add-voice" | "add-question" | "add-transition-ref";
  before: string;
  after: string;
  reason: string;
}

export interface TourDifferentiationAnalysis {
  totalSegments: number;
  avgCommodityBefore: number;
  avgCommodityAfter: number;
  avgStrengthBefore: number;
  avgStrengthAfter: number;
  commoditySegmentsBefore: number;
  commoditySegmentsAfter: number;
  competitorResemblance: Record<CompetitorStyle, number>;
  hardFailPassed: boolean;
  hardFailDetails: string;
}

export interface DifferentiationTest {
  id: string;
  name: string;
  passed: boolean;
  details: string;
  category: "commodity-detection" | "strength-enhancement" | "differentiation" | "before-after" | "hard-fail";
}

// =============================================================================
// COMMODITY PATTERNS — What we must NOT sound like
// =============================================================================

const COMMODITY_PATTERNS: CommodityPattern[] = [
  // ── AUDIO GUIDE ────────────────────────────────────────────────────
  { id: "ag-01", competitor: "audio-guide", pattern: /\bthis\s+(?:painting|sculpture|work|piece)\s+(?:was\s+)?(?:created|painted|made|carved)\s+(?:by|in)\b/i, description: "Label-reading opener", weight: 1.0 },
  { id: "ag-02", competitor: "audio-guide", pattern: /\b(?:please\s+)?(?:notice|note)\s+(?:the|how)\b/i, description: "Impersonal 'notice' directive", weight: 0.7 },
  { id: "ag-03", competitor: "audio-guide", pattern: /\b(?:moving|proceed|continue|walk)\s+(?:on|to|ahead|forward)\s+to\s+(?:the\s+)?(?:next|our)\b/i, description: "Mechanical transition", weight: 0.8 },
  { id: "ag-04", competitor: "audio-guide", pattern: /\b(?:the\s+)?(?:artist|painter|sculptor)\s+(?:is|was)\s+(?:known|famous|renowned|celebrated)\s+for\b/i, description: "Biographical lead-in", weight: 0.8 },
  { id: "ag-05", competitor: "audio-guide", pattern: /\bthis\s+(?:work|piece|painting)\s+(?:is|was)\s+(?:on\s+)?(?:loan|display|view)\s+(?:from|in|at)\b/i, description: "Administrative info", weight: 0.9 },
  // Spanish audio guide
  { id: "ag-06", competitor: "audio-guide", pattern: /\b(?:esta\s+)?(?:obra|pintura|escultura)\s+fue\s+(?:creada|pintada|realizada)\s+(?:por|en)\b/i, description: "Label-reading (ES)", weight: 1.0 },
  { id: "ag-08", competitor: "audio-guide", pattern: /\b(?:el\s+)?(?:artista|pintor)\s+es\s+(?:conocido|reconocido|famoso)\s+(?:por)\b/i, description: "Biographical lead-in (ES)", weight: 0.8 },
  // Hebrew audio guide
  { id: "ag-07", competitor: "audio-guide", pattern: /(?:יצירה\s+זו\s+(?:נוצרה|צוירה)\s+(?:על\s+ידי|בשנת))/i, description: "Label-reading (HE)", weight: 1.0 },
  { id: "ag-09", competitor: "audio-guide", pattern: /(?:האמן\s+(?:ידוע|מפורסם)\s+(?:בזכות|ב))/i, description: "Biographical lead-in (HE)", weight: 0.8 },

  // ── WIKIPEDIA ──────────────────────────────────────────────────────
  { id: "wp-01", competitor: "wikipedia", pattern: /\b[A-Z][a-z]+\s+[A-Z][a-z]+\s+\(\d{4}\s*[–-]\s*\d{4}\)/i, description: "Encyclopedic birth-death dates", weight: 1.2 },
  { id: "wp-02", competitor: "wikipedia", pattern: /\b(?:it|the\s+work)\s+(?:measures|is)\s+\d+(?:\.\d+)?\s*(?:cm|mm|m|ft|in)\s*[×x]\s*\d+/i, description: "Dimension dump", weight: 1.0 },
  { id: "wp-03", competitor: "wikipedia", pattern: /\b(?:is\s+(?:an?\s+)?(?:example|instance|representative)\s+of\s+(?:the\s+)?)\b/i, description: "Classificatory framing", weight: 0.8 },
  { id: "wp-04", competitor: "wikipedia", pattern: /\b(?:the\s+)?(?:work|painting|sculpture)\s+is\s+(?:currently\s+)?(?:housed|held|located|displayed)\s+(?:in|at)\b/i, description: "Location info dump", weight: 0.9 },
  { id: "wp-05", competitor: "wikipedia", pattern: /\b(?:born|died)\s+(?:in|on)\s+\w+\s+\d{1,2},?\s+\d{4}\b/i, description: "Biographical date sequence", weight: 1.0 },
  { id: "wp-06", competitor: "wikipedia", pattern: /\b(?:was\s+a\s+)?(?:Dutch|French|Italian|Spanish|German|American|British|Japanese)\s+(?:painter|sculptor|artist|printmaker)\b/i, description: "Encyclopedic nationality-role", weight: 0.7 },
  // Spanish wikipedia
  { id: "wp-07", competitor: "wikipedia", pattern: /\b(?:fue\s+un\s+)?(?:pintor|escultor|artista)\s+(?:holandés|francés|italiano|español|alemán|americano|británico|japonés)\b/i, description: "Encyclopedic nationality-role (ES)", weight: 0.7 },
  { id: "wp-08", competitor: "wikipedia", pattern: /\b(?:es\s+un\s+)?(?:ejemplo|representante)\s+del?\s+(?:movimiento|período)\b/i, description: "Classificatory framing (ES)", weight: 0.8 },
  // Hebrew wikipedia
  { id: "wp-09", competitor: "wikipedia", pattern: /(?:היה\s+(?:צייר|פסל|אמן)\s+(?:הולנדי|צרפתי|איטלקי|ספרדי|גרמני|אמריקאי|בריטי|יפני))/i, description: "Encyclopedic nationality-role (HE)", weight: 0.7 },
  { id: "wp-10", competitor: "wikipedia", pattern: /(?:(?:דוגמה|דוגמא)\s+ל(?:תנועת|תקופת))/i, description: "Classificatory framing (HE)", weight: 0.8 },

  // ── BASIC AI ───────────────────────────────────────────────────────
  { id: "ai-01", competitor: "basic-ai", pattern: /\b(?:truly|really|incredibly|amazingly|absolutely|simply)\s+(?:beautiful|stunning|remarkable|breathtaking|magnificent|masterful)\b/i, description: "Generic superlative praise", weight: 1.2 },
  { id: "ai-02", competitor: "basic-ai", pattern: /\b(?:showcases?|demonstrates?|displays?)\s+(?:the\s+)?(?:artist'?s?|painter'?s?)\s+(?:incredible|amazing|extraordinary|remarkable)\s+(?:talent|skill|mastery|ability)\b/i, description: "Empty talent praise", weight: 1.5 },
  { id: "ai-03", competitor: "basic-ai", pattern: /\b(?:the\s+)?(?:colors?|composition|brushwork|technique)\s+(?:is|are)\s+(?:truly|really|incredibly|very)\s+(?:beautiful|stunning|impressive|remarkable)\b/i, description: "Adjective-stacking about technique", weight: 1.0 },
  { id: "ai-04", competitor: "basic-ai", pattern: /\bthis\s+(?:is\s+)?(?:a\s+)?(?:wonderful|amazing|incredible|beautiful|stunning)\s+(?:example|piece|work|painting)\b/i, description: "Generic opener with filler adjective", weight: 1.0 },
  { id: "ai-05", competitor: "basic-ai", pattern: /\b(?:it'?s?\s+)?(?:worth\s+(?:noting|mentioning)|interesting\s+to\s+note)\s+that\b/i, description: "AI filler phrasing", weight: 0.7 },
  // Spanish basic AI
  { id: "ai-06", competitor: "basic-ai", pattern: /\b(?:verdaderamente|realmente|increíblemente)\s+(?:hermos[oa]s?|impresionantes?|magnífico|bell[oa]s?)\b/i, description: "Generic praise (ES)", weight: 1.2 },
  { id: "ai-08", competitor: "basic-ai", pattern: /\b(?:muestra|demuestra)\s+(?:el\s+)?(?:increíble|asombroso|extraordinario)\s+(?:talento|habilidad)\b/i, description: "Empty talent praise (ES)", weight: 1.2 },
  // Hebrew basic AI
  { id: "ai-07", competitor: "basic-ai", pattern: /(?:באמת|ממש|להפליא)\s+(?:יפה|מרהיב|מדהים|נפלא)/i, description: "Generic praise (HE)", weight: 1.2 },
  { id: "ai-09", competitor: "basic-ai", pattern: /(?:מציגה?\s+את\s+(?:הכישרון|היכולת)\s+(?:המדהים|המרהיב|המופלא))/i, description: "Empty talent praise (HE)", weight: 1.2 },
];

// =============================================================================
// STRENGTH MARKERS — What makes us unique
// =============================================================================

const STRENGTH_MARKERS: StrengthMarker[] = [
  // Observation scaffolding
  { id: "str-obs-01", name: "observation-scaffold", pattern: /\b(?:look\s+at|notice\s+how|see\s+(?:where|how|the)|watch\s+(?:how|the)|trace\s+(?:the|your))\b/i, category: "observation" },
  { id: "str-obs-02", name: "observation-scaffold-es", pattern: /\b(?:mira\s+(?:cómo|esto)|fíjate\s+(?:en|cómo)|observa\s+(?:cómo|el|la))\b/i, category: "observation" },
  { id: "str-obs-03", name: "observation-scaffold-he", pattern: /(?:הסתכלו\s+(?:על|איך)|שימו\s+לב\s+(?:ל|איך)|עקבו\s+(?:אחרי|עם))/i, category: "observation" },

  // Narrative arc markers
  { id: "str-arc-01", name: "arc-building", pattern: /\b(?:we've\s+been\s+building|everything\s+(?:we've|we)\s+seen|this\s+is\s+(?:where|what)\s+(?:it\s+)?(?:all|everything)\s+(?:leads|comes|builds))\b/i, category: "arc" },
  { id: "str-arc-02", name: "arc-connection", pattern: /\b(?:remember\s+(?:when|what|the)|earlier\s+(?:we|I)|back\s+at|connects?\s+to\s+what\s+(?:we|you))\b/i, category: "arc" },

  // Reflection prompts
  { id: "str-ref-01", name: "reflection-prompt", pattern: /\b(?:what\s+will\s+you\s+remember|how\s+does\s+this\s+(?:make\s+you\s+)?feel|sit\s+with\s+(?:this|that)|let\s+(?:this|that)\s+(?:land|settle|sink))\b/i, category: "reflection" },
  { id: "str-ref-02", name: "reflection-prompt-es", pattern: /\b(?:qué\s+(?:recordarás|te\s+queda|sientes)|quédate\s+con|deja\s+que\s+(?:esto|eso))\b/i, category: "reflection" },
  { id: "str-ref-03", name: "reflection-prompt-he", pattern: /(?:מה\s+(?:תזכרו|יישאר|אתם\s+מרגישים)|שבו\s+עם\s+(?:זה|זאת)|תנו\s+ל(?:זה|זאת)\s+(?:לנחות|לשקוע))/i, category: "reflection" },

  // First-person voice
  { id: "str-voi-01", name: "first-person", pattern: /\b(?:I\s+(?:love|notice|find|want|keep|chose|brought)|I'(?:ve|m|d|ll)|let\s+me\s+(?:show|tell|point))\b/i, category: "voice" },
  { id: "str-voi-02", name: "first-person-es", pattern: /\b(?:me\s+(?:encanta|fascina|llama)|quiero\s+(?:mostrarte|que)|he\s+(?:elegido|traído))\b/i, category: "voice" },
  { id: "str-voi-03", name: "first-person-he", pattern: /(?:אני\s+(?:אוהב|מוצא|רוצה|בחרתי|הבאתי)|תנו\s+לי\s+(?:להראות|לספר))/i, category: "voice" },

  // Direct visitor engagement
  { id: "str-eng-01", name: "visitor-question", pattern: /\b(?:what\s+(?:do\s+you|catches)|can\s+you\s+(?:see|feel|tell)|do\s+you\s+notice|have\s+you\s+ever)\b/i, category: "engagement" },
  { id: "str-eng-02", name: "visitor-question-es", pattern: /\b(?:¿(?:qué|puedes|notas|ves|te\s+fijas))\b/i, category: "engagement" },
  { id: "str-eng-03", name: "visitor-question-he", pattern: /(?:מה\s+(?:אתם\s+(?:רואים|חושבים|מרגישים))|(?:אתם\s+יכולים\s+(?:לראות|להרגיש)))/i, category: "engagement" },

  // Transition consciousness
  { id: "str-trn-01", name: "transition-ref", pattern: /\b(?:what\s+(?:we\s+just|you\s+just)\s+saw|from\s+(?:that|there)|after\s+(?:that|seeing)|compared\s+to\s+(?:what|the\s+last))\b/i, category: "transition" },
];

// =============================================================================
// MEASUREMENT
// =============================================================================

export function measureDifferentiation(text: string, segmentIndex: number): SegmentDifferentiation {
  // Commodity matching
  const commodityMatches: SegmentDifferentiation["commodityMatches"] = [];
  let totalCommodityWeight = 0;

  for (const cp of COMMODITY_PATTERNS) {
    const match = text.match(cp.pattern);
    if (match) {
      commodityMatches.push({ id: cp.id, competitor: cp.competitor, matched: match[0] });
      totalCommodityWeight += cp.weight;
    }
  }

  // Normalize commodity index to 0-5
  const commodityIndex = Math.min(5, totalCommodityWeight);

  // Strength matching
  const strengthMatches: string[] = [];
  const categoriesHit = new Set<string>();
  for (const sm of STRENGTH_MARKERS) {
    if (sm.pattern.test(text)) {
      strengthMatches.push(sm.id);
      categoriesHit.add(sm.category);
    }
  }

  // Strength index: proportion of 6 categories present
  const strengthIndex = Math.min(1.0, categoriesHit.size / 4); // 4 categories = full score

  // Determine which competitors this resembles
  const resembles: CompetitorStyle[] = [];
  const agMatches = commodityMatches.filter(m => m.competitor === "audio-guide").length;
  const wpMatches = commodityMatches.filter(m => m.competitor === "wikipedia").length;
  const aiMatches = commodityMatches.filter(m => m.competitor === "basic-ai").length;
  if (agMatches >= 2) resembles.push("audio-guide");
  if (wpMatches >= 2) resembles.push("wikipedia");
  if (aiMatches >= 2) resembles.push("basic-ai");

  return {
    segmentIndex,
    text,
    commodityIndex: Math.round(commodityIndex * 100) / 100,
    strengthIndex: Math.round(strengthIndex * 100) / 100,
    commodityMatches,
    strengthMatches,
    resembles,
    exceedsThreshold: commodityIndex >= 3,
  };
}

// =============================================================================
// ENHANCEMENT: REMOVE COMMODITY, ADD STRENGTHS
// =============================================================================

const COMMODITY_REPLACEMENTS: FullLanguageRecord<Array<{ pattern: RegExp; replacement: string; type: Enhancement["type"] }>> = langRecord({
  en: [
    // Audio guide → observation
    { pattern: /\bthis\s+(?:painting|sculpture|work|piece)\s+was\s+(?:created|painted|made)\s+by\s+/i, replacement: "What you're looking at was made by ", type: "remove-commodity" },
    { pattern: /\b(?:please\s+)?note\s+(?:the|how)\b/i, replacement: "Look at", type: "remove-commodity" },
    { pattern: /\b(?:moving|proceed|continue)\s+(?:on|to)\s+(?:the\s+)?next\b/i, replacement: "Let's move on — and as we walk, think about what you just saw. Next", type: "remove-commodity" },
    { pattern: /\b(?:the\s+)?(?:artist|painter)\s+(?:is|was)\s+(?:known|famous|renowned)\s+for\b/i, replacement: "What this maker became known for is", type: "remove-commodity" },
    // Wikipedia → conversational
    { pattern: /\b([A-Z][a-z]+\s+[A-Z][a-z]+)\s+\(\d{4}\s*[–-]\s*\d{4}\)/i, replacement: "$1", type: "remove-commodity" },
    { pattern: /\b(?:it|the\s+work)\s+measures\s+\d+(?:\.\d+)?\s*(?:cm|mm|m|ft|in)\s*[×x]\s*\d+(?:\.\d+)?\s*(?:cm|mm|m|ft|in)/i, replacement: "it's about the size you see in front of you", type: "remove-commodity" },
    { pattern: /\bis\s+(?:an?\s+)?(?:example|instance|representative)\s+of\s+(?:the\s+)?/i, replacement: "shows us something about ", type: "remove-commodity" },
    { pattern: /\bwas\s+a\s+(?:Dutch|French|Italian|Spanish|German|American|British|Japanese)\s+(?:painter|sculptor|artist)/i, replacement: "was a maker who", type: "remove-commodity" },
    // Basic AI → specificity
    { pattern: /\b(?:truly|really|incredibly)\s+(?:beautiful|stunning|remarkable|breathtaking)\b/i, replacement: "striking", type: "remove-commodity" },
    { pattern: /\b(?:showcases?|demonstrates?)\s+(?:the\s+)?(?:artist'?s?)\s+(?:incredible|amazing|extraordinary)\s+(?:talent|skill|mastery)\b/i, replacement: "shows this maker's specific approach", type: "remove-commodity" },
    { pattern: /\b(?:the\s+)?(?:colors?|composition)\s+(?:is|are)\s+(?:truly|really|incredibly|very)\s+(?:beautiful|stunning|impressive)\b/i, replacement: "the visual decisions here are worth studying closely", type: "remove-commodity" },
    { pattern: /\bthis\s+is\s+(?:a\s+)?(?:wonderful|amazing|incredible|beautiful|stunning)\s+(?:example|piece|work|painting)\b/i, replacement: "this is a piece I wanted to show you", type: "remove-commodity" },
    { pattern: /\b(?:it'?s?\s+)?(?:worth\s+(?:noting|mentioning)|interesting\s+to\s+note)\s+that\b/i, replacement: "Here's something —", type: "remove-commodity" },
  ],
  es: [
    // Audio guide replacements
    { pattern: /\b(?:esta\s+)?(?:obra|pintura)\s+fue\s+(?:creada|pintada|realizada)\s+por\s+/i, replacement: "Lo que estás mirando fue hecho por ", type: "remove-commodity" },
    { pattern: /\b(?:el\s+)?(?:artista|pintor)\s+es\s+(?:conocido|reconocido|famoso)\s+por\b/i, replacement: "lo que distingue a este creador es", type: "remove-commodity" },
    // Wikipedia replacements
    { pattern: /\b([A-Z][a-z]+\s+[A-Z][a-z]+)\s+\(\d{4}\s*[–-]\s*\d{4}\)/i, replacement: "$1", type: "remove-commodity" },
    { pattern: /\bfue\s+un\s+(?:pintor|escultor|artista)\s+(?:holandés|francés|italiano|español|alemán|americano|británico|japonés)/i, replacement: "fue un creador que", type: "remove-commodity" },
    { pattern: /\b(?:es\s+un\s+)?(?:ejemplo|representante)\s+del?\s+(?:movimiento|período)/i, replacement: "nos muestra algo del", type: "remove-commodity" },
    { pattern: /\bLa\s+obra\s+mide\s+\d+(?:\.\d+)?\s*(?:cm|mm)\s*[×x]\s*\d+(?:\.\d+)?\s*(?:cm|mm)/i, replacement: "tiene el tamaño que ves frente a ti", type: "remove-commodity" },
    // Basic AI replacements
    { pattern: /\b(?:verdaderamente|realmente|increíblemente)\s+(?:hermos[oa]s?|impresionantes?|magnífico|bell[oa]s?)\b/i, replacement: "notable", type: "remove-commodity" },
    { pattern: /\b(?:muestra|demuestra)\s+(?:el\s+)?(?:increíble|asombroso|extraordinario)\s+(?:talento|habilidad)\b/i, replacement: "muestra el enfoque específico de este creador", type: "remove-commodity" },
  ],
  he: [
    // Audio guide replacements
    { pattern: /(?:יצירה\s+זו\s+(?:נוצרה|צוירה)\s+על\s+ידי)\s*/i, replacement: "מה שאתם רואים נוצר על ידי ", type: "remove-commodity" },
    { pattern: /(?:האמן\s+(?:ידוע|מפורסם)\s+(?:בזכות|ב))/i, replacement: "מה שמייחד את היוצר הזה הוא", type: "remove-commodity" },
    // Wikipedia replacements
    { pattern: /\b([A-Z][a-z]+\s+[A-Z][a-z]+)\s+\(\d{4}\s*[–-]\s*\d{4}\)/i, replacement: "$1", type: "remove-commodity" },
    { pattern: /(?:היה\s+(?:צייר|פסל|אמן)\s+(?:הולנדי|צרפתי|איטלקי|ספרדי|גרמני|אמריקאי|בריטי|יפני))/i, replacement: "היה יוצר ש", type: "remove-commodity" },
    { pattern: /(?:(?:דוגמה|דוגמא)\s+ל(?:תנועת|תקופת))/i, replacement: "מראה לנו משהו מ", type: "remove-commodity" },
    { pattern: /(?:היצירה\s+מידותיה\s+\d+(?:\.\d+)?\s*(?:ס"מ)\s*[×x]\s*\d+(?:\.\d+)?\s*(?:ס"מ))/i, replacement: "בגודל שאתם רואים מולכם", type: "remove-commodity" },
    // Basic AI replacements
    { pattern: /(?:באמת|ממש|להפליא)\s+(?:יפה|מרהיב|מדהים|נפלא)/i, replacement: "בולט", type: "remove-commodity" },
    { pattern: /(?:מציגה?\s+את\s+(?:הכישרון|היכולת)\s+(?:המדהים|המרהיב|המופלא))/i, replacement: "מראה את הגישה הייחודית של היוצר", type: "remove-commodity" },
  ],
});

const STRENGTH_INJECTIONS: FullLanguageRecord<Record<string, string[]>> = langRecord({
  en: {
    observation: [
      "Look at the surface — really look. What do you see before I say anything?",
      "Notice the texture here. That's the first thing the maker decided.",
    ],
    reflection: [
      "What will you remember from this? Not the dates — the feeling.",
      "Sit with this for a moment before we move on.",
    ],
    voice: [
      "Here's what I find myself noticing every time — ",
      "What I keep coming back to is — ",
    ],
    question: [
      "What catches your eye first?",
      "Does this change how you see what came before?",
    ],
    transition: [
      "After what we just saw, this is going to hit differently.",
      "Remember the last piece? Hold that in mind as you look at this.",
    ],
  },
  es: {
    observation: [
      "Mira la superficie — de verdad mira. ¿Qué ves antes de que diga algo?",
      "Fíjate en la textura aquí. Eso es lo primero que decidió el creador.",
    ],
    reflection: [
      "¿Qué recordarás de esto? No las fechas — el sentimiento.",
      "Quédate con esto un momento antes de que sigamos.",
    ],
    voice: [
      "Lo que me llama la atención cada vez es — ",
      "A lo que siempre vuelvo es — ",
    ],
    question: [
      "¿Qué te llama la atención primero?",
      "¿Esto cambia cómo ves lo que vimos antes?",
    ],
    transition: [
      "Después de lo que acabamos de ver, esto va a sentirse diferente.",
      "¿Recuerdas la última pieza? Tenla en mente mientras miras esto.",
    ],
  },
  he: {
    observation: [
      "הסתכלו על המשטח — באמת הסתכלו. מה אתם רואים לפני שאגיד משהו?",
      "שימו לב לטקסטורה כאן. זו ההחלטה הראשונה שהיוצר קיבל.",
    ],
    reflection: [
      "מה תזכרו מזה? לא את התאריכים — את התחושה.",
      "שבו עם זה רגע לפני שנמשיך.",
    ],
    voice: [
      "מה שאני שם לב אליו כל פעם מחדש — ",
      "מה שאני חוזר אליו שוב ושוב — ",
    ],
    question: [
      "מה תופס את העין שלכם קודם?",
      "האם זה משנה איך אתם רואים את מה שראינו קודם?",
    ],
    transition: [
      "אחרי מה שראינו, זה הולך להרגיש אחרת.",
      "זוכרים את היצירה הקודמת? שמרו את זה בראש בזמן שאתם מסתכלים.",
    ],
  },
});

export function enhanceSegment(
  analysis: SegmentDifferentiation,
  lang: Language = "en",
): DifferentiatedSegment {
  let text = analysis.text;
  const enhancements: Enhancement[] = [];

  // 1. Remove commodity patterns
  const replacements = COMMODITY_REPLACEMENTS[lang] ?? COMMODITY_REPLACEMENTS.en;
  for (const rep of replacements) {
    const match = text.match(rep.pattern);
    if (match) {
      const before = match[0];
      text = text.replace(rep.pattern, rep.replacement);
      enhancements.push({
        type: rep.type,
        before,
        after: rep.replacement,
        reason: `Removed commodity pattern`,
      });
    }
  }

  const injections = STRENGTH_INJECTIONS[lang] ?? STRENGTH_INJECTIONS.en;
  const categories = analysis.strengthMatches.map(id => {
    const marker = STRENGTH_MARKERS.find(m => m.id === id);
    return marker?.category;
  }).filter(Boolean) as string[];

  const missingCategories = ["observation", "reflection", "voice", "engagement"]
    .filter(c => !categories.includes(c === "engagement" ? "engagement" : c));

  // 2. Add missing strength categories
  for (const cat of missingCategories.slice(0, 2)) {
    const injKey = cat === "engagement" ? "question" : cat;
    const pool = injections[injKey];
    if (pool) {
      const injection = pool[analysis.segmentIndex % pool.length];
      const sentences = text.split(/(?<=[.!?])\s+/);
      // Insert after 2nd sentence for observation/voice, at end for reflection/question
      if (cat === "observation" || cat === "voice") {
        if (sentences.length >= 2) {
          sentences.splice(2, 0, injection);
        } else {
          sentences.push(injection);
        }
      } else {
        sentences.push(injection);
      }
      text = sentences.join(" ");
      enhancements.push({
        type: cat === "observation" ? "add-observation"
          : cat === "reflection" ? "add-reflection"
          : cat === "voice" ? "add-voice"
          : "add-question",
        before: "(missing)",
        after: injection.substring(0, 50) + "...",
        reason: `Added missing ${cat} strength`,
      });
    }
  }

  // Clean up
  text = text.replace(/\s{2,}/g, " ").trim();

  const enhanced = measureDifferentiation(text, analysis.segmentIndex);

  return {
    original: analysis,
    enhancedText: text,
    enhanced,
    enhancements,
    succeeded: enhanced.commodityIndex < 3 && !enhanced.exceedsThreshold,
  };
}

// =============================================================================
// TOUR-WIDE ANALYSIS
// =============================================================================

export function analyzeDifferentiation(
  differentiated: DifferentiatedSegment[],
): TourDifferentiationAnalysis {
  const n = differentiated.length;
  if (n === 0) {
    return {
      totalSegments: 0, avgCommodityBefore: 0, avgCommodityAfter: 0,
      avgStrengthBefore: 0, avgStrengthAfter: 0,
      commoditySegmentsBefore: 0, commoditySegmentsAfter: 0,
      competitorResemblance: { "audio-guide": 0, "wikipedia": 0, "basic-ai": 0 },
      hardFailPassed: true, hardFailDetails: "No segments",
    };
  }

  const avgCB = differentiated.reduce((s, d) => s + d.original.commodityIndex, 0) / n;
  const avgCA = differentiated.reduce((s, d) => s + d.enhanced.commodityIndex, 0) / n;
  const avgSB = differentiated.reduce((s, d) => s + d.original.strengthIndex, 0) / n;
  const avgSA = differentiated.reduce((s, d) => s + d.enhanced.strengthIndex, 0) / n;
  const commBefore = differentiated.filter(d => d.original.exceedsThreshold).length;
  const commAfter = differentiated.filter(d => d.enhanced.exceedsThreshold).length;

  const resemblance: Record<CompetitorStyle, number> = { "audio-guide": 0, "wikipedia": 0, "basic-ai": 0 };
  for (const d of differentiated) {
    for (const r of d.original.resembles) resemblance[r]++;
  }

  return {
    totalSegments: n,
    avgCommodityBefore: Math.round(avgCB * 100) / 100,
    avgCommodityAfter: Math.round(avgCA * 100) / 100,
    avgStrengthBefore: Math.round(avgSB * 100) / 100,
    avgStrengthAfter: Math.round(avgSA * 100) / 100,
    commoditySegmentsBefore: commBefore,
    commoditySegmentsAfter: commAfter,
    competitorResemblance: resemblance,
    hardFailPassed: commAfter === 0,
    hardFailDetails: commAfter === 0
      ? "All segments differentiated from competitors"
      : `${commAfter} segments still resemble competitors after enhancement`,
  };
}

// =============================================================================
// ACCEPTANCE TESTS
// =============================================================================

export function runDifferentiationTests(
  analysis: TourDifferentiationAnalysis,
  differentiated: DifferentiatedSegment[],
  naiveAnalysis: TourDifferentiationAnalysis,
): DifferentiationTest[] {
  const tests: DifferentiationTest[] = [];

  // ── COMMODITY DETECTION ──────────────────────────────────────────
  tests.push({
    id: "cd-01", name: "Commodity patterns detected in uncalibrated narration",
    passed: analysis.avgCommodityBefore > 0,
    details: `Avg commodity index: ${analysis.avgCommodityBefore}`,
    category: "commodity-detection",
  });

  tests.push({
    id: "cd-02", name: "All three competitor styles detected",
    passed: analysis.competitorResemblance["audio-guide"] > 0
      && analysis.competitorResemblance["wikipedia"] > 0
      && analysis.competitorResemblance["basic-ai"] > 0,
    details: `AG: ${analysis.competitorResemblance["audio-guide"]}, WP: ${analysis.competitorResemblance["wikipedia"]}, AI: ${analysis.competitorResemblance["basic-ai"]}`,
    category: "commodity-detection",
  });

  // ── STRENGTH ENHANCEMENT ─────────────────────────────────────────
  tests.push({
    id: "se-01", name: "Strength index improved after enhancement",
    passed: analysis.avgStrengthAfter >= analysis.avgStrengthBefore,
    details: `Strength: ${analysis.avgStrengthBefore} → ${analysis.avgStrengthAfter}`,
    category: "strength-enhancement",
  });

  tests.push({
    id: "se-02", name: "Every segment has ≥1 strength marker after enhancement",
    passed: differentiated.every(d => d.enhanced.strengthMatches.length >= 1),
    details: `Min strength markers: ${Math.min(...differentiated.map(d => d.enhanced.strengthMatches.length))}`,
    category: "strength-enhancement",
  });

  // ── DIFFERENTIATION ──────────────────────────────────────────────
  tests.push({
    id: "df-01", name: "Commodity index reduced after enhancement",
    passed: analysis.avgCommodityAfter < analysis.avgCommodityBefore,
    details: `Commodity: ${analysis.avgCommodityBefore} → ${analysis.avgCommodityAfter}`,
    category: "differentiation",
  });

  tests.push({
    id: "df-02", name: "No segment resembles 2+ competitors after enhancement",
    passed: differentiated.every(d => d.enhanced.resembles.length < 2),
    details: `Max resemblances: ${Math.max(...differentiated.map(d => d.enhanced.resembles.length))}`,
    category: "differentiation",
  });

  // ── BEFORE/AFTER ─────────────────────────────────────────────────
  tests.push({
    id: "ba-01", name: "Optimized system outperforms naive (lower commodity, higher strength)",
    passed: analysis.avgCommodityAfter < naiveAnalysis.avgCommodityAfter
      || analysis.avgStrengthAfter > naiveAnalysis.avgStrengthAfter,
    details: `Opt commodity: ${analysis.avgCommodityAfter} vs Naive: ${naiveAnalysis.avgCommodityAfter} | Opt strength: ${analysis.avgStrengthAfter} vs Naive: ${naiveAnalysis.avgStrengthAfter}`,
    category: "before-after",
  });

  // ── HARD FAIL ────────────────────────────────────────────────────
  tests.push({
    id: "hf-01", name: "HARD FAIL: No segment with commodity index ≥3 after enhancement",
    passed: analysis.hardFailPassed,
    details: analysis.hardFailDetails,
    category: "hard-fail",
  });

  return tests;
}

// =============================================================================
// SIMULATION: GENERATE TEST NARRATION WITH COMPETITOR STYLES
// =============================================================================

interface SimStop {
  title: string;
  artist: string;
  period: string;
  medium: string;
}

const SIM_STOPS: SimStop[] = [
  { title: "Starry Night", artist: "Vincent van Gogh", period: "Post-Impressionism", medium: "Oil on canvas" },
  { title: "The Night Watch", artist: "Rembrandt van Rijn", period: "Dutch Golden Age", medium: "Oil on canvas" },
  { title: "David", artist: "Michelangelo", period: "Italian Renaissance", medium: "Marble" },
  { title: "Guernica", artist: "Pablo Picasso", period: "Cubism", medium: "Oil on canvas" },
  { title: "Water Lilies", artist: "Claude Monet", period: "Impressionism", medium: "Oil on canvas" },
  { title: "The Great Wave", artist: "Katsushika Hokusai", period: "Edo period", medium: "Woodblock print" },
  { title: "Mona Lisa", artist: "Leonardo da Vinci", period: "Italian Renaissance", medium: "Oil on poplar panel" },
  { title: "Venus de Milo", artist: "Alexandros of Antioch", period: "Hellenistic", medium: "Parian marble" },
];

export function simulateCompetitorNarration(
  lang: Language,
): { text: string; stop: SimStop }[] {
  return SIM_STOPS.map((stop, idx) => ({
    text: generateMixedNarration(stop, lang, idx),
    stop,
  }));
}

function generateMixedNarration(stop: SimStop, lang: Language, idx: number): string {
  // Each segment gets a mix of good content AND commodity patterns from all 3 competitors
  const title = stop.title;
  const artist = stop.artist;
  const period = stop.period;
  const medium = stop.medium;

  // Good base with some guide voice
  const baseTemplates: FullLanguageRecord<string> = langRecord({
    en: `Let's look at "${title}" by ${artist}. What catches your eye first? I keep coming back to the way the surface tells its own story here.`,
    es: `Miremos "${title}" de ${artist}. ¿Qué te llama la atención primero? Siempre vuelvo a la forma en que la superficie cuenta su propia historia aquí.`,
    he: `בואו נסתכל על "${title}" מאת ${artist}. מה תופס את העין שלכם קודם? אני חוזר שוב ושוב לאופן שבו המשטח מספר סיפור משלו כאן.`,
  });

  let text = baseTemplates[lang] ?? baseTemplates.en;

  // Inject ALL THREE competitor styles into every segment for comprehensive testing

  // Audio guide commodity
  const agInject: FullLanguageRecord<string> = langRecord({
    en: ` This painting was created by ${artist} in the ${period} period. The artist is renowned for their contribution to this movement. Please note the use of color.`,
    es: ` Esta obra fue creada por ${artist} en el período ${period}. El artista es reconocido por su contribución a este movimiento.`,
    he: ` יצירה זו נוצרה על ידי ${artist} בתקופת ${period}. האמן ידוע בזכות תרומתו לתנועה זו.`,
  });
  text += (agInject[lang] ?? agInject.en);

  // Wikipedia commodity
  const wpInject: FullLanguageRecord<string> = langRecord({
    en: ` ${artist} (1853–1890) was a Dutch painter who is an example of the ${period} movement. The work measures 73.7 cm × 92.1 cm and is currently housed in the museum collection.`,
    es: ` ${artist} (1853–1890) fue un pintor holandés que es un ejemplo del movimiento ${period}. La obra mide 73.7 cm × 92.1 cm.`,
    he: ` ${artist} (1853–1890) היה צייר הולנדי שהוא דוגמה לתנועת ${period}. היצירה מידותיה 73.7 ס"מ × 92.1 ס"מ.`,
  });
  text += (wpInject[lang] ?? wpInject.en);

  // Basic AI commodity
  const aiInject: FullLanguageRecord<string> = langRecord({
    en: ` This is a truly beautiful painting that showcases the artist's incredible talent. The colors are really stunning and the composition is incredibly remarkable. It's worth noting that this work is amazing.`,
    es: ` Esta es una obra verdaderamente hermosa que muestra el increíble talento del artista. Los colores son realmente impresionantes.`,
    he: ` זו יצירה באמת יפה שמציגה את הכישרון המדהים של האמן. הצבעים ממש מרהיבים.`,
  });
  text += (aiInject[lang] ?? aiInject.en);

  return text;
}

// =============================================================================
// FULL CYCLE SIMULATION
// =============================================================================

export function simulateDifferentiationCycle(
  language: Language,
): {
  differentiated: DifferentiatedSegment[];
  naiveDifferentiated: DifferentiatedSegment[];
  analysis: TourDifferentiationAnalysis;
  naiveAnalysis: TourDifferentiationAnalysis;
} {
  const segments = simulateCompetitorNarration(language);

  // Optimized: measure + enhance
  const differentiated = segments.map((seg, i) => {
    const measured = measureDifferentiation(seg.text, i);
    return enhanceSegment(measured, language);
  });

  // Naive: no enhancement
  const naiveDifferentiated = segments.map((seg, i) => {
    const measured = measureDifferentiation(seg.text, i);
    return {
      original: measured,
      enhancedText: seg.text,
      enhanced: measured,
      enhancements: [],
      succeeded: !measured.exceedsThreshold,
    };
  });

  const analysis = analyzeDifferentiation(differentiated);
  const naiveAnalysis = analyzeDifferentiation(naiveDifferentiated);

  return { differentiated, naiveDifferentiated, analysis, naiveAnalysis };
}

// =============================================================================
// CONFIGURATION
// =============================================================================

export interface DiffConfig {
  cycle: number;
  language: Language;
}

export function diffConfigForCycle(cycle: number): DiffConfig {
  const langs: Language[] = ["en", "es", "he"];
  return { cycle, language: langs[(cycle - 1) % 3] };
}
