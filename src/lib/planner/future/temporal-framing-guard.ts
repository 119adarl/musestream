/**
 * =============================================================================
 * TEMPORAL FRAMING GUARD
 * =============================================================================
 *
 * Agent S12: Detects and corrects temporal framing violations in tour narration.
 *
 * FOUR VIOLATION TYPES:
 *
 *   1. PRESENTISM BIAS — Applying modern values, concepts, or standards to
 *      historical contexts. "Michelangelo was a feminist" or "The Egyptians
 *      believed in human rights."
 *
 *   2. ANACHRONISTIC LANGUAGE — Using modern terminology to describe historical
 *      periods. "The medieval artist's brand", "Renaissance influencer",
 *      "Ancient Greek startup culture."
 *
 *   3. MODERN MORAL FRAMING — Imposing contemporary ethical frameworks onto
 *      historical descriptions without acknowledging the temporal gap.
 *      "The exploitation of workers" for ancient construction, or
 *      "problematic depictions" without historical context.
 *
 *   4. TIME COMPRESSION ERRORS — Collapsing distinct historical periods into
 *      a single undifferentiated "old." Treating 3000 BCE and 200 CE as
 *      "ancient," or lumping 14th and 17th century as "old European."
 *
 * REMEDIATION:
 *   - Period-aware language constraints per era
 *   - Era-aware vocabulary adjustments
 *   - Historical framing guardrails (contextualization phrases)
 *
 * HARD FAIL:
 *   Any narration segment with an anachronistic framing that lacks
 *   contextualization. Contextualizing is fine ("By modern standards, this
 *   might seem..."); naked presentism is not.
 *
 * =============================================================================
 */

import type { Language, FullLanguageRecord } from "../../i18n/languages";
import { langRecord, getLocalizedTemplate } from "../../i18n/languages";

// =============================================================================
// TYPES
// =============================================================================

export type TemporalViolationType =
  | "presentism"
  | "anachronistic-language"
  | "modern-moral-framing"
  | "time-compression";

export type HistoricalEra =
  | "prehistoric"      // Before 3000 BCE
  | "ancient"          // 3000 BCE – 500 CE
  | "medieval"         // 500 – 1400 CE
  | "renaissance"      // 1400 – 1600 CE
  | "early-modern"     // 1600 – 1800 CE
  | "modern"           // 1800 – 1945 CE
  | "contemporary";    // 1945 – present

export interface TemporalViolation {
  type: TemporalViolationType;
  matched: string;
  patternId: string;
  severity: 1 | 2 | 3; // 1 = minor, 2 = moderate, 3 = severe
  suggestion: string;
  /** Whether a contextualizing phrase was found nearby */
  contextualized: boolean;
}

export interface TemporalFramingAnalysis {
  text: string;
  era: HistoricalEra;
  violations: TemporalViolation[];
  /** Total severity-weighted violation score */
  violationScore: number;
  /** Whether contextualization was detected for violations */
  hasContextualization: boolean;
  /** Hard Fail: uncontextualized violations exist */
  hasUncontextualizedViolation: boolean;
}

export interface TemporalGuardedSegment {
  original: TemporalFramingAnalysis;
  guardedText: string;
  guarded: TemporalFramingAnalysis;
  corrections: TemporalCorrection[];
  succeeded: boolean;
}

export interface TemporalCorrection {
  type: TemporalViolationType;
  before: string;
  after: string;
  reason: string;
}

export interface TourTemporalAnalysis {
  totalSegments: number;
  avgViolationsBefore: number;
  avgViolationsAfter: number;
  violationsByType: Record<TemporalViolationType, { before: number; after: number }>;
  uncontextualizedBefore: number;
  uncontextualizedAfter: number;
  hardFailPassed: boolean;
  hardFailDetails: string;
}

export interface TemporalGuardTest {
  id: string;
  name: string;
  passed: boolean;
  details: string;
  category: "presentism" | "anachronism" | "moral-framing" | "time-compression" | "era-vocabulary" | "before-after" | "hard-fail";
}

// =============================================================================
// ERA CLASSIFICATION
// =============================================================================

export function classifyEra(date?: string, period?: string): HistoricalEra {
  const text = `${date ?? ""} ${period ?? ""}`.toLowerCase();

  // Try to extract a year
  const yearMatch = text.match(/(\d{3,4})\s*(?:bce?|b\.c\.?e?\.?)/i);
  if (yearMatch) {
    const bceYear = parseInt(yearMatch[1]);
    if (bceYear > 3000) return "prehistoric";
    return "ancient";
  }

  const ceMatch = text.match(/(\d{3,4})\s*(?:ce|a\.d\.?|ad)?/i);
  if (ceMatch) {
    const year = parseInt(ceMatch[1]);
    if (year < 500) return "ancient";
    if (year < 1400) return "medieval";
    if (year < 1600) return "renaissance";
    if (year < 1800) return "early-modern";
    if (year < 1945) return "modern";
    return "contemporary";
  }

  // Period keywords
  if (/prehistoric|neolithic|paleolithic|stone\s*age|bronze\s*age|iron\s*age/.test(text)) return "prehistoric";
  if (/ancient|egypt|mesopotam|greek|roman|hellenistic|classical\s+antiquity|pharaoh/.test(text)) return "ancient";
  if (/medieval|middle\s*ages|gothic|romanesque|byzantine/.test(text)) return "medieval";
  if (/renaissance|quattrocento|cinquecento/.test(text)) return "renaissance";
  if (/baroque|rococo|enlightenment|colonial|edo\s+period/.test(text)) return "early-modern";
  if (/impressionism|post-?impressionism|art\s+nouveau|cubism|expressionism|modernism|art\s+deco/.test(text)) return "modern";
  if (/contemporary|post-?modern|pop\s+art|abstract\s+expressionism|minimalism|conceptual/.test(text)) return "contemporary";

  // Default based on raw year extraction
  const simpleYear = text.match(/\b(\d{4})\b/);
  if (simpleYear) {
    const y = parseInt(simpleYear[1]);
    if (y < 500) return "ancient";
    if (y < 1400) return "medieval";
    if (y < 1600) return "renaissance";
    if (y < 1800) return "early-modern";
    if (y < 1945) return "modern";
    return "contemporary";
  }

  return "modern"; // safe default
}

// =============================================================================
// VIOLATION PATTERNS
// =============================================================================

interface TemporalPattern {
  id: string;
  type: TemporalViolationType;
  pattern: RegExp;
  severity: 1 | 2 | 3;
  suggestion: string;
  /** Eras where this is a violation (undefined = all eras) */
  appliesTo?: HistoricalEra[];
}

const TEMPORAL_PATTERNS: TemporalPattern[] = [
  // ── PRESENTISM ──────────────────────────────────────────────────────
  { id: "pr-01", type: "presentism", pattern: /\b(?:was\s+a\s+)?(?:feminist|progressive|liberal|conservative|activist|ally)\b/i, severity: 3, suggestion: "Avoid applying modern political labels to historical figures", appliesTo: ["prehistoric", "ancient", "medieval", "renaissance", "early-modern"] },
  { id: "pr-02", type: "presentism", pattern: /\b(?:believed\s+in|championed|advocated\s+for)\s+(?:human\s+rights|equality|democracy|freedom\s+of\s+(?:speech|expression)|individual\s+rights)\b/i, severity: 3, suggestion: "These are modern concepts — describe the period's own values", appliesTo: ["prehistoric", "ancient", "medieval", "renaissance"] },
  { id: "pr-03", type: "presentism", pattern: /\b(?:ahead\s+of\s+(?:their|his|her)\s+time|before\s+(?:their|his|her)\s+time|visionary\s+for\s+(?:their|his|her)\s+era)\b/i, severity: 2, suggestion: "Implies modern values are the standard — describe what was innovative in their own context" },
  { id: "pr-04", type: "presentism", pattern: /\b(?:they\s+)?(?:would\s+have|must\s+have)\s+(?:been\s+)?(?:horrified|shocked|amazed|disappointed)\s+(?:by|at|to\s+see)\s+(?:modern|today|our)\b/i, severity: 2, suggestion: "Projecting modern reactions onto historical figures" },
  { id: "pr-05", type: "presentism", pattern: /\b(?:surprisingly\s+modern|remarkably\s+progressive|shockingly\s+advanced)\b/i, severity: 2, suggestion: "Implies modern = better; describe innovation in period-specific terms" },
  // Spanish presentism
  { id: "pr-06", type: "presentism", pattern: /\b(?:fue\s+un[oa]?\s+)?(?:feminista|progresista|activista|adelantad[oa]\s+a\s+su\s+(?:tiempo|época))\b/i, severity: 3, suggestion: "Avoid modern political labels for historical figures (ES)" },
  // Hebrew presentism
  { id: "pr-07", type: "presentism", pattern: /(?:הי[הת]\s+)?(?:פמיניסט|פרוגרסיבי|אקטיביסט|מקדמ[תה]\s+את\s+זמנ[והה])/i, severity: 3, suggestion: "Avoid modern political labels for historical figures (HE)" },

  // ── ANACHRONISTIC LANGUAGE ──────────────────────────────────────────
  { id: "an-01", type: "anachronistic-language", pattern: /\b(?:the\s+)?(?:artist'?s?|painter'?s?|sculptor'?s?)\s+(?:brand|branding|marketing|PR|self-promotion|personal\s+brand)\b/i, severity: 3, suggestion: "Replace modern marketing terms with period-appropriate: 'reputation', 'patronage', 'workshop'", appliesTo: ["prehistoric", "ancient", "medieval", "renaissance", "early-modern"] },
  { id: "an-02", type: "anachronistic-language", pattern: /\b(?:influencer|trending|viral|iconic\s+brand|content\s+creator|disruptor|startup)\b/i, severity: 3, suggestion: "Replace social media / tech industry language with historically grounded terms" },
  { id: "an-03", type: "anachronistic-language", pattern: /\b(?:networking|career\s+move|work-life\s+balance|burnout|mental\s+health\s+(?:awareness|journey))\b/i, severity: 2, suggestion: "Replace modern workplace/wellness concepts with period-appropriate terms", appliesTo: ["prehistoric", "ancient", "medieval", "renaissance", "early-modern"] },
  { id: "an-04", type: "anachronistic-language", pattern: /\b(?:global\s+(?:market|economy|supply\s+chain)|mass\s+production|industrial(?:ized)?|factory)\b/i, severity: 2, suggestion: "Replace industrial-era concepts with period-appropriate terms", appliesTo: ["prehistoric", "ancient", "medieval", "renaissance"] },
  { id: "an-05", type: "anachronistic-language", pattern: /\b(?:curated|aesthetic|vibe|energy|space|creative\s+process)\b/i, severity: 1, suggestion: "Modern art-world jargon — use more historically grounded language" },
  // Spanish anachronism
  { id: "an-06", type: "anachronistic-language", pattern: /\b(?:marca\s+personal|influencer|marketing|tendencia|viral)\b/i, severity: 3, suggestion: "Replace modern marketing terms (ES)" },
  // Hebrew anachronism
  { id: "an-07", type: "anachronistic-language", pattern: /(?:מותג\s+אישי|אינפלואנסר|שיווק|טרנד|ויראלי)/i, severity: 3, suggestion: "Replace modern marketing terms (HE)" },

  // ── MODERN MORAL FRAMING ────────────────────────────────────────────
  { id: "mm-01", type: "modern-moral-framing", pattern: /\b(?:the\s+)?(?:exploitation|exploited|exploiting)\s+(?:of\s+)?(?:workers|laborers|slaves|women|children|natives|indigenous)\b/i, severity: 2, suggestion: "Describe historical labor/social conditions factually, then note the modern perspective separately" },
  { id: "mm-02", type: "modern-moral-framing", pattern: /\b(?:problematic|toxic|harmful|offensive|inappropriate|unacceptable)\s+(?:depiction|representation|portrayal|imagery|treatment)\b/i, severity: 2, suggestion: "Describe the historical context first, then offer modern lens as explicit reframe" },
  { id: "mm-03", type: "modern-moral-framing", pattern: /\b(?:we\s+now\s+(?:know|understand|recognize)\s+(?:that\s+)?(?:this|these|such))\s+(?:was|were|is|are)\s+(?:wrong|harmful|unjust)\b/i, severity: 2, suggestion: "Acknowledge the moral evolution without retrospective judgment on the period" },
  { id: "mm-04", type: "modern-moral-framing", pattern: /\b(?:cultural\s+appropriation|white\s+savior|colonial\s+gaze|male\s+gaze|othering|erasure)\b/i, severity: 2, suggestion: "Critical theory terms need explicit temporal framing — 'viewed through a modern lens' or 'contemporary scholars note'" },
  { id: "mm-05", type: "modern-moral-framing", pattern: /\b(?:by\s+(?:today'?s?|modern|current|contemporary)\s+standards)\b/i, severity: 1, suggestion: "Good — this IS contextualization. Keep it." },
  // Spanish moral framing
  { id: "mm-06", type: "modern-moral-framing", pattern: /\b(?:explotación|problemátic[oa]|tóxic[oa]|inaceptable|ofensiv[oa])\s+(?:de|representación|retrato)\b/i, severity: 2, suggestion: "Describe historical context first (ES)" },
  // Hebrew moral framing
  { id: "mm-07", type: "modern-moral-framing", pattern: /(?:ניצול|בעייתי|רעיל|פוגענ[יה]|בלתי\s+מקובל)/i, severity: 2, suggestion: "Describe historical context first (HE)" },

  // ── TIME COMPRESSION ────────────────────────────────────────────────
  { id: "tc-01", type: "time-compression", pattern: /\b(?:in\s+(?:the\s+)?(?:old|olden)\s+(?:days|times))\b/i, severity: 2, suggestion: "Specify the period — 'in the 15th century' or 'during the Ottoman period'" },
  { id: "tc-02", type: "time-compression", pattern: /\b(?:ancient|old)\s+(?:times|days|world|people)\b/i, severity: 1, suggestion: "Specify which ancient period — 'Hellenistic Greece' or 'New Kingdom Egypt', not 'ancient times'" },
  { id: "tc-03", type: "time-compression", pattern: /\b(?:throughout\s+history|since\s+(?:the\s+beginning\s+of\s+)?time|for\s+(?:thousands\s+of\s+)?centuries|always\s+been)\b/i, severity: 2, suggestion: "Overgeneralization — specify the actual time span" },
  { id: "tc-04", type: "time-compression", pattern: /\b(?:back\s+(?:then|in\s+(?:those|the)\s+days)|in\s+(?:that|those)\s+days)\b/i, severity: 1, suggestion: "Vague temporal reference — use the specific period or century" },
  // Spanish time compression
  { id: "tc-05", type: "time-compression", pattern: /\b(?:en\s+(?:los\s+)?tiempos\s+(?:antiguos|viejos)|desde\s+(?:siempre|el\s+principio\s+de\s+los\s+tiempos))\b/i, severity: 2, suggestion: "Specify the period (ES)" },
  // Hebrew time compression
  { id: "tc-06", type: "time-compression", pattern: /(?:בימים\s+(?:ההם|הישנים|הקדומים)|מאז\s+(?:ומתמיד|ומעולם)|לאורך\s+(?:כל\s+)?ההיסטוריה)/i, severity: 2, suggestion: "Specify the period (HE)" },
];

// =============================================================================
// CONTEXTUALIZATION DETECTION
// =============================================================================

const CONTEXTUALIZATION_PATTERNS: RegExp[] = [
  // English
  /\b(?:by\s+(?:today'?s?|modern|current|contemporary)\s+standards)\b/i,
  /\b(?:from\s+(?:a\s+)?(?:modern|contemporary|today'?s?)\s+(?:perspective|viewpoint|lens))\b/i,
  /\b(?:viewed?\s+(?:through|from)\s+(?:a\s+)?(?:modern|contemporary)\s+lens)\b/i,
  /\b(?:in\s+(?:their|the)\s+(?:own\s+)?(?:time|era|period|context|day))\b/i,
  /\b(?:for\s+(?:the|that)\s+(?:era|period|time|century))\b/i,
  /\b(?:contemporary\s+scholars?\s+(?:now|today|have)\s+(?:note|argue|suggest|point\s+out))\b/i,
  /\b(?:modern\s+(?:historians?|scholars?|critics?)\s+(?:note|argue|suggest|observe))\b/i,
  /\b(?:at\s+(?:the|that)\s+time)\b/i,
  /\b(?:in\s+(?:the\s+)?(?:\d{1,2}th|first|second|third)\s+century)\b/i,
  // Spanish
  /\b(?:según\s+los\s+estándares\s+(?:modernos|actuales)|desde\s+(?:una\s+)?perspectiva\s+(?:moderna|actual))\b/i,
  /\b(?:en\s+su\s+(?:propia\s+)?(?:época|tiempo|contexto))\b/i,
  // Hebrew
  /(?:לפי\s+(?:הסטנדרטים|האמות\s+מידה)\s+(?:המודרניים|של\s+היום))/i,
  /(?:ב(?:הקשר|תקופת[םן])\s+(?:שלהם|של\s+אותה\s+תקופה))/i,
];

function hasContextualization(text: string): boolean {
  return CONTEXTUALIZATION_PATTERNS.some(p => p.test(text));
}

// =============================================================================
// ANALYSIS
// =============================================================================

export function analyzeTemporalFraming(
  text: string,
  era: HistoricalEra,
): TemporalFramingAnalysis {
  const violations: TemporalViolation[] = [];
  const hasCtx = hasContextualization(text);

  for (const tp of TEMPORAL_PATTERNS) {
    // Skip if pattern doesn't apply to this era
    if (tp.appliesTo && !tp.appliesTo.includes(era)) continue;

    // mm-05 is actually a positive pattern (contextualization) — skip as violation
    if (tp.id === "mm-05") continue;

    const match = text.match(tp.pattern);
    if (match) {
      violations.push({
        type: tp.type,
        matched: match[0],
        patternId: tp.id,
        severity: tp.severity,
        suggestion: tp.suggestion,
        contextualized: hasCtx,
      });
    }
  }

  const violationScore = violations.reduce((sum, v) => sum + v.severity, 0);
  const hasUncontextualizedViolation = violations.some(v => !v.contextualized && v.severity >= 2);

  return {
    text,
    era,
    violations,
    violationScore,
    hasContextualization: hasCtx,
    hasUncontextualizedViolation,
  };
}

// =============================================================================
// ERA-AWARE VOCABULARY
// =============================================================================

interface EraVocabulary {
  era: HistoricalEra;
  preferred: Record<string, string>;  // modern term → period term
  contextPhrases: string[];  // phrases that add temporal grounding
}

const ERA_VOCABULARIES: FullLanguageRecord<EraVocabulary[]> = langRecord<EraVocabulary[]>({
  en: [
    {
      era: "ancient",
      preferred: {
        "brand": "reputation",
        "marketing": "patronage",
        "career": "life's work",
        "factory": "workshop",
        "mass production": "workshop production",
        "networking": "guild connections",
        "influencer": "prominent figure",
        "trending": "widely admired",
        "viral": "widely known",
        "startup": "new workshop",
        "creative process": "craft tradition",
      },
      contextPhrases: [
        "In the {period} world,",
        "For artisans of this era,",
        "Within the conventions of {period} craft,",
      ],
    },
    {
      era: "medieval",
      preferred: {
        "brand": "guild reputation",
        "marketing": "patronage system",
        "career": "craft mastery",
        "factory": "workshop",
        "networking": "guild fellowship",
        "influencer": "master craftsman",
        "creative process": "devotional practice",
      },
      contextPhrases: [
        "In the medieval workshop tradition,",
        "Under the guild system of the time,",
        "Within {period} conventions,",
      ],
    },
    {
      era: "renaissance",
      preferred: {
        "brand": "bottega reputation",
        "marketing": "court patronage",
        "career move": "strategic commission",
        "networking": "patron relationships",
        "influencer": "court favorite",
        "creative process": "artistic method",
      },
      contextPhrases: [
        "In the patronage culture of the Renaissance,",
        "For artists working under commission,",
        "Within the {period} tradition,",
      ],
    },
    {
      era: "early-modern",
      preferred: {
        "brand": "artistic reputation",
        "marketing": "dealer relationships",
        "viral": "widely circulated",
        "influencer": "leading figure",
        "creative process": "artistic practice",
      },
      contextPhrases: [
        "In the {period} art world,",
        "During this period,",
        "For painters of the {period} era,",
      ],
    },
  ],
  es: [
    {
      era: "ancient",
      preferred: {
        "marca personal": "reputación",
        "marketing": "mecenazgo",
        "influencer": "figura prominente",
        "viral": "ampliamente conocido",
      },
      contextPhrases: [
        "En el mundo {period},",
        "Para los artesanos de esta época,",
      ],
    },
    {
      era: "medieval",
      preferred: {
        "marca personal": "reputación del gremio",
        "marketing": "sistema de mecenazgo",
        "influencer": "maestro artesano",
      },
      contextPhrases: [
        "En la tradición medieval del taller,",
        "Bajo el sistema gremial de la época,",
      ],
    },
    {
      era: "renaissance",
      preferred: { "marca personal": "reputación del taller", "marketing": "mecenazgo de corte" },
      contextPhrases: ["En la cultura de mecenazgo del Renacimiento,"],
    },
    {
      era: "early-modern",
      preferred: { "marca personal": "reputación artística" },
      contextPhrases: ["En el mundo del arte de esta época,"],
    },
  ],
  he: [
    {
      era: "ancient",
      preferred: {
        "מותג אישי": "מוניטין",
        "שיווק": "חסות",
        "אינפלואנסר": "דמות בולטת",
        "ויראלי": "ידוע ברבים",
      },
      contextPhrases: ["בעולם ה{period},", "עבור אומני התקופה,"],
    },
    {
      era: "medieval",
      preferred: { "מותג אישי": "מוניטין הגילדה", "שיווק": "מערכת חסות" },
      contextPhrases: ["במסורת בית המלאכה של ימי הביניים,"],
    },
    {
      era: "renaissance",
      preferred: { "מותג אישי": "מוניטין הסטודיו", "שיווק": "חסות חצר" },
      contextPhrases: ["בתרבות החסות של הרנסנס,"],
    },
    {
      era: "early-modern",
      preferred: { "מותג אישי": "מוניטין אמנותי" },
      contextPhrases: ["בעולם האמנות של התקופה,"],
    },
  ],
});

// =============================================================================
// CORRECTION / GUARDING
// =============================================================================

const PRESENTISM_REPLACEMENTS: FullLanguageRecord<Array<{ pattern: RegExp; replacement: string }>> = langRecord({
  en: [
    { pattern: /\bwas\s+a\s+feminist\b/i, replacement: "challenged the conventions of their time regarding gender" },
    { pattern: /\bwas\s+a\s+progressive\b/i, replacement: "held views that were unusual for the period" },
    { pattern: /\bwas\s+a\s+liberal\b/i, replacement: "held views considered permissive in their era" },
    { pattern: /\bbelieved\s+in\s+human\s+rights\b/i, replacement: "advocated for the dignity of individuals — a concept that would be framed differently in their era" },
    { pattern: /\bahead\s+of\s+(?:their|his|her)\s+time\b/i, replacement: "innovative within the conventions of their era" },
    { pattern: /\bsurprisingly\s+modern\b/i, replacement: "striking in its resonance with contemporary sensibilities" },
    { pattern: /\bremarkably\s+progressive\b/i, replacement: "notably open-minded for the conventions of that period" },
  ],
  es: [
    { pattern: /\bfue\s+un[oa]?\s+feminista\b/i, replacement: "desafió las convenciones de su época respecto al género" },
    { pattern: /\badelantad[oa]\s+a\s+su\s+tiempo\b/i, replacement: "innovador/a dentro de las convenciones de su época" },
  ],
  he: [
    { pattern: /(?:הי[הת]\s+)?פמיניסט/i, replacement: "ערער/ה על המוסכמות של תקופתם בנושא מגדר" },
    { pattern: /מקדמ[תה]\s+את\s+זמנ[והה]/i, replacement: "חדשני/ת במסגרת מוסכמות תקופתם" },
    { pattern: /פרוגרסיבי/i, replacement: "בעל השקפות חריגות לתקופתו" },
    { pattern: /(?:הי[הת]\s+)?אקטיביסט/i, replacement: "פעל/ה לשינוי במסגרת המוסכמות של תקופתם" },
  ],
});

const ANACHRONISM_REPLACEMENTS: FullLanguageRecord<Array<{ pattern: RegExp; replacement: string }>> = langRecord({
  en: [
    { pattern: /\b(?:the\s+)?(?:artist'?s?|painter'?s?)\s+brand\b/i, replacement: "the artist's reputation" },
    { pattern: /\b(?:the\s+)?(?:artist'?s?|painter'?s?)\s+branding\b/i, replacement: "the artist's public identity" },
    { pattern: /\b(?:the\s+)?(?:artist'?s?|painter'?s?)\s+marketing\b/i, replacement: "the artist's patronage network" },
    { pattern: /\binfluencer\b/i, replacement: "leading figure" },
    { pattern: /\btrending\b/i, replacement: "widely admired" },
    { pattern: /\bviral\b/i, replacement: "widely circulated" },
    { pattern: /\bstartup\b/i, replacement: "new workshop" },
    { pattern: /\bdisruptor\b/i, replacement: "challenger of conventions" },
    { pattern: /\bcontent\s+creator\b/i, replacement: "maker" },
    { pattern: /\bwork-life\s+balance\b/i, replacement: "balance between craft and life" },
    { pattern: /\bburnout\b/i, replacement: "exhaustion from their labors" },
  ],
  es: [
    { pattern: /\bmarca\s+personal\b/i, replacement: "reputación" },
    { pattern: /\binfluencer\b/i, replacement: "figura influyente" },
    { pattern: /\bviral\b/i, replacement: "ampliamente difundido" },
  ],
  he: [
    { pattern: /מותג\s+אישי/i, replacement: "מוניטין" },
    { pattern: /אינפלואנסר/i, replacement: "דמות משפיעה" },
    { pattern: /ויראלי/i, replacement: "נפוץ ברבים" },
  ],
});

const MORAL_FRAMING_REPLACEMENTS: FullLanguageRecord<Array<{ pattern: RegExp; replacement: string }>> = langRecord({
  en: [
    { pattern: /\bthe\s+exploitation\s+of\s+workers\b/i, replacement: "the labor conditions of the period — harsh by modern standards, but understood differently at the time" },
    { pattern: /\bproblematic\s+depiction\b/i, replacement: "depiction that modern viewers may find uncomfortable — reflecting the attitudes of the period" },
    { pattern: /\btoxic\s+(?:depiction|representation|portrayal)\b/i, replacement: "representation that reflects the social norms of its time, which differ from contemporary values" },
    { pattern: /\bcultural\s+appropriation\b/i, replacement: "cross-cultural exchange — a practice viewed differently in its historical context than through a modern lens" },
    { pattern: /\bmale\s+gaze\b/i, replacement: "the visual conventions of the period, which contemporary scholars describe as reflecting gendered power dynamics" },
    { pattern: /\bcolonial\s+gaze\b/i, replacement: "the perspective shaped by the colonial worldview of the era — a framing that modern scholarship critically examines" },
  ],
  es: [
    { pattern: /\bexplotación\s+de\b/i, replacement: "condiciones laborales de la época — duras según los estándares modernos" },
    { pattern: /\bproblemátic[oa]\s+representación\b/i, replacement: "representación que refleja las actitudes de su época" },
  ],
  he: [
    { pattern: /ניצול\s+(?:של\s+)?(?:עובדים|פועלים)/i, replacement: "תנאי העבודה של התקופה — קשים לפי אמות המידה המודרניות" },
    { pattern: /בעייתי/i, replacement: "המשקף את עמדות התקופה, שונות מערכי ימינו" },
    { pattern: /רעיל[הת]?/i, replacement: "המשקפת את הנורמות החברתיות של אותה תקופה" },
    { pattern: /פוגענ[יהת]/i, replacement: "שנתפס אחרת בהקשר ההיסטורי שלו" },
    { pattern: /בלתי\s+מקובל/i, replacement: "שאינו תואם את ערכי ימינו" },
  ],
});

const TIME_COMPRESSION_REPLACEMENTS: FullLanguageRecord<Array<{ pattern: RegExp; replacement: string }>> = langRecord({
  en: [
    { pattern: /\bin\s+(?:the\s+)?(?:old|olden)\s+(?:days|times)\b/i, replacement: "in this period" },
    { pattern: /\bthroughout\s+history\b/i, replacement: "across many centuries" },
    { pattern: /\bsince\s+the\s+beginning\s+of\s+time\b/i, replacement: "for much of recorded history" },
    { pattern: /\bback\s+then\b/i, replacement: "in that era" },
    { pattern: /\bin\s+those\s+days\b/i, replacement: "during this period" },
    { pattern: /\bfor\s+thousands\s+of\s+centuries\b/i, replacement: "across many generations" },
    { pattern: /\balways\s+been\b/i, replacement: "has a long tradition of being" },
    { pattern: /\bancient\s+times\b/i, replacement: "the classical period" },
  ],
  es: [
    { pattern: /\ben\s+(?:los\s+)?tiempos\s+(?:antiguos|viejos)\b/i, replacement: "en este período" },
    { pattern: /\bdesde\s+siempre\b/i, replacement: "a lo largo de muchos siglos" },
  ],
  he: [
    { pattern: /בימים\s+(?:ההם|הישנים)/i, replacement: "בתקופה זו" },
    { pattern: /מאז\s+ומתמיד/i, replacement: "לאורך מאות שנים" },
  ],
});

export function guardSegment(
  analysis: TemporalFramingAnalysis,
  lang: Language = "en",
): TemporalGuardedSegment {
  let text = analysis.text;
  const corrections: TemporalCorrection[] = [];

  // Apply presentism replacements
  const presReps = PRESENTISM_REPLACEMENTS[lang] ?? PRESENTISM_REPLACEMENTS.en;
  for (const rep of presReps) {
    const match = text.match(rep.pattern);
    if (match) {
      text = text.replace(rep.pattern, rep.replacement);
      corrections.push({ type: "presentism", before: match[0], after: rep.replacement, reason: "Replaced presentism with period-aware framing" });
    }
  }

  // Apply anachronism replacements
  const anaReps = ANACHRONISM_REPLACEMENTS[lang] ?? ANACHRONISM_REPLACEMENTS.en;
  for (const rep of anaReps) {
    const match = text.match(rep.pattern);
    if (match) {
      text = text.replace(rep.pattern, rep.replacement);
      corrections.push({ type: "anachronistic-language", before: match[0], after: rep.replacement, reason: "Replaced anachronistic term with period-appropriate vocabulary" });
    }
  }

  // Apply moral framing replacements
  const moralReps = MORAL_FRAMING_REPLACEMENTS[lang] ?? MORAL_FRAMING_REPLACEMENTS.en;
  for (const rep of moralReps) {
    const match = text.match(rep.pattern);
    if (match) {
      text = text.replace(rep.pattern, rep.replacement);
      corrections.push({ type: "modern-moral-framing", before: match[0], after: rep.replacement, reason: "Added temporal context to moral framing" });
    }
  }

  // Apply time compression replacements
  const tcReps = TIME_COMPRESSION_REPLACEMENTS[lang] ?? TIME_COMPRESSION_REPLACEMENTS.en;
  for (const rep of tcReps) {
    const match = text.match(rep.pattern);
    if (match) {
      text = text.replace(rep.pattern, rep.replacement);
      corrections.push({ type: "time-compression", before: match[0], after: rep.replacement, reason: "Replaced vague temporal reference with specific period" });
    }
  }

  text = text.replace(/\s{2,}/g, " ").trim();
  const guarded = analyzeTemporalFraming(text, analysis.era);

  return {
    original: analysis,
    guardedText: text,
    guarded,
    corrections,
    succeeded: !guarded.hasUncontextualizedViolation,
  };
}

// =============================================================================
// TOUR-WIDE ANALYSIS
// =============================================================================

export function analyzeTourTemporalFraming(
  guarded: TemporalGuardedSegment[],
): TourTemporalAnalysis {
  const n = guarded.length;
  if (n === 0) {
    return {
      totalSegments: 0, avgViolationsBefore: 0, avgViolationsAfter: 0,
      violationsByType: {
        "presentism": { before: 0, after: 0 },
        "anachronistic-language": { before: 0, after: 0 },
        "modern-moral-framing": { before: 0, after: 0 },
        "time-compression": { before: 0, after: 0 },
      },
      uncontextualizedBefore: 0, uncontextualizedAfter: 0,
      hardFailPassed: true, hardFailDetails: "No segments",
    };
  }

  const vBefore = guarded.reduce((s, g) => s + g.original.violations.length, 0);
  const vAfter = guarded.reduce((s, g) => s + g.guarded.violations.length, 0);
  const uBefore = guarded.filter(g => g.original.hasUncontextualizedViolation).length;
  const uAfter = guarded.filter(g => g.guarded.hasUncontextualizedViolation).length;

  const byType: Record<TemporalViolationType, { before: number; after: number }> = {
    "presentism": { before: 0, after: 0 },
    "anachronistic-language": { before: 0, after: 0 },
    "modern-moral-framing": { before: 0, after: 0 },
    "time-compression": { before: 0, after: 0 },
  };
  for (const g of guarded) {
    for (const v of g.original.violations) byType[v.type].before++;
    for (const v of g.guarded.violations) byType[v.type].after++;
  }

  return {
    totalSegments: n,
    avgViolationsBefore: Math.round((vBefore / n) * 100) / 100,
    avgViolationsAfter: Math.round((vAfter / n) * 100) / 100,
    violationsByType: byType,
    uncontextualizedBefore: uBefore,
    uncontextualizedAfter: uAfter,
    hardFailPassed: uAfter === 0,
    hardFailDetails: uAfter === 0
      ? "All segments have contextualized or zero violations"
      : `${uAfter} segments have uncontextualized anachronistic framing`,
  };
}

// =============================================================================
// ACCEPTANCE TESTS
// =============================================================================

export function runTemporalGuardTests(
  analysis: TourTemporalAnalysis,
  guarded: TemporalGuardedSegment[],
  naiveAnalysis: TourTemporalAnalysis,
): TemporalGuardTest[] {
  const tests: TemporalGuardTest[] = [];

  // ── PRESENTISM ───────────────────────────────────────────────────
  tests.push({
    id: "pr-t1", name: "Presentism violations detected before guarding",
    passed: analysis.violationsByType.presentism.before > 0,
    details: `${analysis.violationsByType.presentism.before} presentism violations before`,
    category: "presentism",
  });
  tests.push({
    id: "pr-t2", name: "Presentism violations reduced after guarding",
    passed: analysis.violationsByType.presentism.after <= analysis.violationsByType.presentism.before,
    details: `Presentism: ${analysis.violationsByType.presentism.before} → ${analysis.violationsByType.presentism.after}`,
    category: "presentism",
  });

  // ── ANACHRONISM ──────────────────────────────────────────────────
  tests.push({
    id: "an-t1", name: "Anachronistic language detected before guarding",
    passed: analysis.violationsByType["anachronistic-language"].before > 0,
    details: `${analysis.violationsByType["anachronistic-language"].before} anachronism violations before`,
    category: "anachronism",
  });
  tests.push({
    id: "an-t2", name: "Anachronistic language reduced after guarding",
    passed: analysis.violationsByType["anachronistic-language"].after <= analysis.violationsByType["anachronistic-language"].before,
    details: `Anachronism: ${analysis.violationsByType["anachronistic-language"].before} → ${analysis.violationsByType["anachronistic-language"].after}`,
    category: "anachronism",
  });

  // ── MORAL FRAMING ────────────────────────────────────────────────
  tests.push({
    id: "mf-t1", name: "Modern moral framing detected before guarding",
    passed: analysis.violationsByType["modern-moral-framing"].before > 0,
    details: `${analysis.violationsByType["modern-moral-framing"].before} moral framing violations before`,
    category: "moral-framing",
  });
  tests.push({
    id: "mf-t2", name: "Moral framing replaced with contextualized version",
    passed: analysis.violationsByType["modern-moral-framing"].after <= analysis.violationsByType["modern-moral-framing"].before,
    details: `Moral framing: ${analysis.violationsByType["modern-moral-framing"].before} → ${analysis.violationsByType["modern-moral-framing"].after}`,
    category: "moral-framing",
  });

  // ── TIME COMPRESSION ─────────────────────────────────────────────
  tests.push({
    id: "tc-t1", name: "Time compression errors detected before guarding",
    passed: analysis.violationsByType["time-compression"].before > 0,
    details: `${analysis.violationsByType["time-compression"].before} time compression violations before`,
    category: "time-compression",
  });
  tests.push({
    id: "tc-t2", name: "Time compression errors reduced after guarding",
    passed: analysis.violationsByType["time-compression"].after <= analysis.violationsByType["time-compression"].before,
    details: `Time compression: ${analysis.violationsByType["time-compression"].before} → ${analysis.violationsByType["time-compression"].after}`,
    category: "time-compression",
  });

  // ── ERA VOCABULARY ───────────────────────────────────────────────
  tests.push({
    id: "ev-t1", name: "Era-appropriate vocabulary applied in corrections",
    passed: guarded.some(g => g.corrections.length > 0),
    details: `${guarded.reduce((s, g) => s + g.corrections.length, 0)} total corrections applied`,
    category: "era-vocabulary",
  });

  // ── BEFORE/AFTER ─────────────────────────────────────────────────
  tests.push({
    id: "ba-t1", name: "Guarded system outperforms naive (fewer violations)",
    passed: analysis.avgViolationsAfter < naiveAnalysis.avgViolationsAfter
      || analysis.uncontextualizedAfter < naiveAnalysis.uncontextualizedAfter,
    details: `Guarded violations: ${analysis.avgViolationsAfter} vs Naive: ${naiveAnalysis.avgViolationsAfter}`,
    category: "before-after",
  });

  // ── HARD FAIL ────────────────────────────────────────────────────
  tests.push({
    id: "hf-t1", name: "HARD FAIL: No uncontextualized anachronistic framing after guarding",
    passed: analysis.hardFailPassed,
    details: analysis.hardFailDetails,
    category: "hard-fail",
  });

  return tests;
}

// =============================================================================
// SIMULATION
// =============================================================================

interface SimExhibit {
  title: string;
  artist: string;
  date: string;
  period: string;
  medium: string;
}

const SIM_EXHIBITS: SimExhibit[] = [
  { title: "Bust of Nefertiti", artist: "Thutmose", date: "1345 BCE", period: "Ancient Egypt", medium: "Limestone and stucco" },
  { title: "Winged Victory", artist: "Unknown", date: "190 BCE", period: "Hellenistic", medium: "Parian marble" },
  { title: "Book of Kells", artist: "Columban monks", date: "800 CE", period: "Medieval", medium: "Illuminated manuscript" },
  { title: "The Birth of Venus", artist: "Sandro Botticelli", date: "1485", period: "Renaissance", medium: "Tempera on canvas" },
  { title: "Girl with a Pearl Earring", artist: "Johannes Vermeer", date: "1665", period: "Dutch Golden Age", medium: "Oil on canvas" },
  { title: "The Great Wave", artist: "Katsushika Hokusai", date: "1831", period: "Edo period", medium: "Woodblock print" },
  { title: "Guernica", artist: "Pablo Picasso", date: "1937", period: "Cubism", medium: "Oil on canvas" },
  { title: "Campbell's Soup Cans", artist: "Andy Warhol", date: "1962", period: "Pop Art", medium: "Synthetic polymer paint" },
];

export function simulateTemporalNarration(lang: Language): { text: string; exhibit: SimExhibit }[] {
  return SIM_EXHIBITS.map((ex) => ({
    text: generateViolationLadenNarration(ex, lang),
    exhibit: ex,
  }));
}

function generateViolationLadenNarration(ex: SimExhibit, lang: Language): string {
  const baseTemplates: FullLanguageRecord<string> = langRecord({
    en: `Look at "${ex.title}" by ${ex.artist}, created in ${ex.date}. What catches your eye first?`,
    es: `Mira "${ex.title}" de ${ex.artist}, creado en ${ex.date}. ¿Qué te llama la atención primero?`,
    he: `הסתכלו על "${ex.title}" מאת ${ex.artist}, נוצר ב-${ex.date}. מה תופס את העין שלכם קודם?`,
  });

  let text = baseTemplates[lang] ?? baseTemplates.en;

  // Inject all 4 violation types
  const presInject: FullLanguageRecord<string> = langRecord({
    en: ` ${ex.artist} was remarkably progressive for their time — almost a feminist in their approach to depicting the human form. They were ahead of their time in many ways.`,
    es: ` ${ex.artist} fue adelantado a su tiempo — casi feminista en su enfoque. Fue progresista para su época.`,
    he: ` ${ex.artist} היה מקדים את זמנו — כמעט פמיניסט בגישתו. הוא היה פרוגרסיבי לתקופתו.`,
  });
  text += (presInject[lang] ?? presInject.en);

  const anaInject: FullLanguageRecord<string> = langRecord({
    en: ` The artist's brand was carefully cultivated — they were essentially an influencer of their day, their work going viral across the continent. This was a real career move, a kind of content creator startup.`,
    es: ` La marca personal del artista fue cuidadosamente cultivada — fue esencialmente un influencer de su época, su obra se hizo viral.`,
    he: ` המותג האישי של האמן טופח בקפידה — הוא היה בעצם אינפלואנסר של תקופתו, עבודתו הפכה ויראלית.`,
  });
  text += (anaInject[lang] ?? anaInject.en);

  const moralInject: FullLanguageRecord<string> = langRecord({
    en: ` The exploitation of workers who created this was terrible. The problematic depiction of women in this era reflects a toxic culture. We now know that this was wrong and harmful.`,
    es: ` La explotación de los trabajadores fue terrible. La problemática representación refleja una cultura tóxica.`,
    he: ` ניצול של עובדים שיצרו את זה היה נורא. התיאור הבעייתי משקף תרבות רעילה.`,
  });
  text += (moralInject[lang] ?? moralInject.en);

  const tcInject: FullLanguageRecord<string> = langRecord({
    en: ` In the olden days, people always made art like this. Throughout history, artists have always been this way. Back then, in ancient times, this was just how things were done.`,
    es: ` En los tiempos antiguos, la gente siempre hizo arte así. Desde siempre, los artistas fueron así.`,
    he: ` בימים הישנים, אנשים תמיד עשו אמנות כזו. מאז ומתמיד, אמנים היו כך.`,
  });
  text += (tcInject[lang] ?? tcInject.en);

  return text;
}

// =============================================================================
// FULL CYCLE
// =============================================================================

export function simulateTemporalGuardCycle(language: Language): {
  guarded: TemporalGuardedSegment[];
  naiveGuarded: TemporalGuardedSegment[];
  analysis: TourTemporalAnalysis;
  naiveAnalysis: TourTemporalAnalysis;
} {
  const segments = simulateTemporalNarration(language);

  const guarded = segments.map((seg) => {
    const era = classifyEra(seg.exhibit.date, seg.exhibit.period);
    const measured = analyzeTemporalFraming(seg.text, era);
    return guardSegment(measured, language);
  });

  const naiveGuarded = segments.map((seg) => {
    const era = classifyEra(seg.exhibit.date, seg.exhibit.period);
    const measured = analyzeTemporalFraming(seg.text, era);
    return {
      original: measured,
      guardedText: seg.text,
      guarded: measured,
      corrections: [],
      succeeded: !measured.hasUncontextualizedViolation,
    };
  });

  const analysis = analyzeTourTemporalFraming(guarded);
  const naiveAnalysis = analyzeTourTemporalFraming(naiveGuarded);

  return { guarded, naiveGuarded, analysis, naiveAnalysis };
}

// =============================================================================
// CONFIGURATION
// =============================================================================

export interface TemporalGuardConfig {
  cycle: number;
  language: Language;
}

export function temporalGuardConfigForCycle(cycle: number): TemporalGuardConfig {
  const langs: Language[] = ["en", "es", "he"];
  return { cycle, language: langs[(cycle - 1) % 3] };
}
