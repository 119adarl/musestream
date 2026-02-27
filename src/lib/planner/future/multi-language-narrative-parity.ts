/**
 * =============================================================================
 * MULTI-LANGUAGE NARRATIVE PARITY
 * =============================================================================
 *
 * Agent P13: Ensures tone, refusal, and "magic moment" parity across
 * localized sessions (EN / ES / HE).
 *
 * KEY CONCERNS:
 *   1. TONE PARITY — Each language should evoke the same emotional register
 *      at each narrative phase (orientation, rising, climax, reflection).
 *   2. REFUSAL PARITY — Refusal/hedging text must be equally cautious;
 *      no language should sound more confident or more dismissive.
 *   3. MAGIC MOMENT PARITY — Climax/reflection "wow" moments must feel
 *      equally powerful; translations must not flatten emotional peaks.
 *   4. RHYTHM ISOLATION — Hebrew and Spanish have their own sentence
 *      cadence. English rhythm (short punchy sentences, rhetorical
 *      fragments) must NOT leak into HE/ES.
 *
 * HARD FAIL: English-only strings appearing in a localized (es/he) session.
 *
 * =============================================================================
 */

import type { Language, FullLanguageRecord } from "../../i18n/languages";
import { langRecord, getLocalizedTemplate } from "../../i18n/languages";
import type { NarrativePhase } from "../planner-types";

// =============================================================================
// TYPES
// =============================================================================

/** Template entry for a single narrative phase + language */
export interface PhaseTemplate {
  id: string;
  language: Language;
  phase: NarrativePhase;
  /** The template text (may contain {title}, {artist}, {theme} placeholders) */
  text: string;
  /** Emotional register: 0 (neutral) → 1 (intense) */
  emotionalIntensity: number;
  /** Whether this is a "magic moment" (climax/reflection peak) */
  isMagicMoment: boolean;
}

/** Refusal template by language */
export interface RefusalTemplate {
  id: string;
  language: Language;
  /** Refusal category */
  category: "low-confidence" | "no-data" | "unverified" | "hedging";
  text: string;
  /** Caution level: 0 (casual) → 1 (maximally cautious) */
  cautionLevel: number;
}

/** Parity measurement between two languages */
export interface ParityScore {
  languageA: Language;
  languageB: Language;
  /** Tone parity: 1.0 = perfect parity */
  toneParity: number;
  /** Refusal parity: 1.0 = equally cautious */
  refusalParity: number;
  /** Magic moment parity: 1.0 = equally powerful */
  magicMomentParity: number;
  /** Overall parity (weighted average) */
  overall: number;
  /** Details of any parity gaps */
  gaps: string[];
}

/** English leak detection result */
export interface EnglishLeakResult {
  /** Was any English-only string found? */
  hasLeak: boolean;
  /** The leaked strings */
  leaks: { text: string; context: string; pattern: string }[];
}

/** A session simulation (for testing) */
export interface NarrativeSession {
  language: Language;
  /** All text segments emitted during the session */
  segments: { phase: NarrativePhase; text: string; templateId: string }[];
  /** Refusal texts emitted */
  refusals: { text: string; templateId: string }[];
}

/** Configuration for the parity system */
export interface ParityConfig {
  cycle: number;
  /** Minimum acceptable parity score (0–1) */
  minParity: number;
  /** Weight for tone in overall parity */
  toneWeight: number;
  /** Weight for refusal in overall parity */
  refusalWeight: number;
  /** Weight for magic moment in overall parity */
  magicMomentWeight: number;
  /** Whether to enforce strict rhythm isolation */
  enforceRhythmIsolation: boolean;
}

export const DEFAULT_PARITY_CONFIG: ParityConfig = {
  cycle: 1,
  minParity: 0.75,
  toneWeight: 0.35,
  refusalWeight: 0.30,
  magicMomentWeight: 0.35,
  enforceRhythmIsolation: true,
};

// =============================================================================
// LOCALIZED TEMPLATE POOLS — BY PHASE
// =============================================================================

/**
 * Phase template pools for each language.
 *
 * DESIGN PRINCIPLES:
 *   - EN: Uses short rhetorical fragments, direct address, conversational tone
 *   - ES: Longer flowing sentences, formal-but-warm (usted register), poetic
 *   - HE: Direct yet warm, shorter clauses joined by dashes, avoids English
 *         rhythmic patterns (no single-word fragments, no trailing "right?")
 */
export const PHASE_TEMPLATES: FullLanguageRecord<Record<NarrativePhase, PhaseTemplate[]>> = langRecord({
  en: {
    orientation: [
      { id: "en-o1", language: "en", phase: "orientation", text: "Let's start here. {title} — your first encounter.", emotionalIntensity: 0.3, isMagicMoment: false },
      { id: "en-o2", language: "en", phase: "orientation", text: "Before we go deeper, take a moment with {title}. What catches your eye first?", emotionalIntensity: 0.3, isMagicMoment: false },
      { id: "en-o3", language: "en", phase: "orientation", text: "Welcome. We begin with {title}. Just look — no rush.", emotionalIntensity: 0.2, isMagicMoment: false },
    ],
    rising: [
      { id: "en-r1", language: "en", phase: "rising", text: "Now look closer at {title}. There's something here most people walk past.", emotionalIntensity: 0.5, isMagicMoment: false },
      { id: "en-r2", language: "en", phase: "rising", text: "Here's where it gets interesting. {artist} wasn't just painting — they were arguing.", emotionalIntensity: 0.6, isMagicMoment: false },
      { id: "en-r3", language: "en", phase: "rising", text: "This piece builds on what we just saw. But {artist} takes it somewhere unexpected.", emotionalIntensity: 0.5, isMagicMoment: false },
    ],
    climax: [
      { id: "en-c1", language: "en", phase: "climax", text: "This is the moment. {title} — everything we've seen leads here.", emotionalIntensity: 0.9, isMagicMoment: true },
      { id: "en-c2", language: "en", phase: "climax", text: "Stop. Just... stop. Look at {title}. This is why we came.", emotionalIntensity: 0.95, isMagicMoment: true },
      { id: "en-c3", language: "en", phase: "climax", text: "If there's one piece you remember from today, let it be this. {title} — {artist}'s masterwork.", emotionalIntensity: 0.9, isMagicMoment: true },
    ],
    reflection: [
      { id: "en-ref1", language: "en", phase: "reflection", text: "We're almost done. But before we leave {title}, sit with this thought: what did you feel?", emotionalIntensity: 0.7, isMagicMoment: true },
      { id: "en-ref2", language: "en", phase: "reflection", text: "The tour ends, but the conversation doesn't. {title} will stay with you — if you let it.", emotionalIntensity: 0.8, isMagicMoment: true },
      { id: "en-ref3", language: "en", phase: "reflection", text: "Thank you for being here. The art doesn't change, but you might.", emotionalIntensity: 0.7, isMagicMoment: true },
    ],
  },
  es: {
    orientation: [
      { id: "es-o1", language: "es", phase: "orientation", text: "Comencemos aquí. {title} le da la bienvenida a este recorrido.", emotionalIntensity: 0.3, isMagicMoment: false },
      { id: "es-o2", language: "es", phase: "orientation", text: "Antes de profundizar, permítase un momento con {title}. Observe sin prisa, deje que la obra le hable.", emotionalIntensity: 0.3, isMagicMoment: false },
      { id: "es-o3", language: "es", phase: "orientation", text: "Bienvenido. Comenzamos con {title}. Tómese su tiempo para observar lo que tiene delante.", emotionalIntensity: 0.2, isMagicMoment: false },
    ],
    rising: [
      { id: "es-r1", language: "es", phase: "rising", text: "Ahora observe más de cerca {title}. Hay algo aquí que la mayoría de los visitantes pasan por alto.", emotionalIntensity: 0.5, isMagicMoment: false },
      { id: "es-r2", language: "es", phase: "rising", text: "Aquí es donde la historia se vuelve fascinante. {artist} no solo estaba creando arte, sino planteando un argumento.", emotionalIntensity: 0.6, isMagicMoment: false },
      { id: "es-r3", language: "es", phase: "rising", text: "Esta obra dialoga con lo que acabamos de ver, pero {artist} la lleva hacia un territorio inesperado.", emotionalIntensity: 0.5, isMagicMoment: false },
    ],
    climax: [
      { id: "es-c1", language: "es", phase: "climax", text: "Este es el momento culminante. {title} — todo lo que hemos recorrido nos ha traído hasta aquí.", emotionalIntensity: 0.9, isMagicMoment: true },
      { id: "es-c2", language: "es", phase: "climax", text: "Deténgase un instante. Contemple {title}. Esta es la razón por la que estamos aquí.", emotionalIntensity: 0.95, isMagicMoment: true },
      { id: "es-c3", language: "es", phase: "climax", text: "Si hay una sola obra que va a recordar de hoy, que sea esta. {title} — la obra maestra de {artist}.", emotionalIntensity: 0.9, isMagicMoment: true },
    ],
    reflection: [
      { id: "es-ref1", language: "es", phase: "reflection", text: "Estamos llegando al final. Pero antes de despedirnos de {title}, pregúntese: ¿qué sintió?", emotionalIntensity: 0.7, isMagicMoment: true },
      { id: "es-ref2", language: "es", phase: "reflection", text: "El recorrido termina, pero la conversación con el arte no tiene por qué hacerlo. {title} le acompañará si usted se lo permite.", emotionalIntensity: 0.8, isMagicMoment: true },
      { id: "es-ref3", language: "es", phase: "reflection", text: "Gracias por acompañarnos. Las obras no cambian, pero quizás usted sí lo haga después de este encuentro.", emotionalIntensity: 0.7, isMagicMoment: true },
    ],
  },
  he: {
    orientation: [
      { id: "he-o1", language: "he", phase: "orientation", text: "נתחיל כאן. {title} — המפגש הראשון שלך בסיור.", emotionalIntensity: 0.3, isMagicMoment: false },
      { id: "he-o2", language: "he", phase: "orientation", text: "לפני שנצלול פנימה, תן לעצמך רגע עם {title}. מה תופס את העין קודם כל?", emotionalIntensity: 0.3, isMagicMoment: false },
      { id: "he-o3", language: "he", phase: "orientation", text: "ברוכים הבאים. אנחנו מתחילים עם {title}. פשוט הסתכלו — בלי למהר.", emotionalIntensity: 0.2, isMagicMoment: false },
    ],
    rising: [
      { id: "he-r1", language: "he", phase: "rising", text: "עכשיו הסתכלו מקרוב על {title}. יש כאן משהו שרוב האנשים פשוט עוברים ליד.", emotionalIntensity: 0.5, isMagicMoment: false },
      { id: "he-r2", language: "he", phase: "rising", text: "כאן העניינים נהיים מרתקים. {artist} לא רק יצר אמנות — הוא ניהל ויכוח.", emotionalIntensity: 0.6, isMagicMoment: false },
      { id: "he-r3", language: "he", phase: "rising", text: "היצירה הזו מתחברת למה שראינו קודם, אבל {artist} לוקח אותנו למקום שלא ציפינו לו.", emotionalIntensity: 0.5, isMagicMoment: false },
    ],
    climax: [
      { id: "he-c1", language: "he", phase: "climax", text: "זה הרגע. {title} — כל מה שראינו הוביל לכאן.", emotionalIntensity: 0.9, isMagicMoment: true },
      { id: "he-c2", language: "he", phase: "climax", text: "עצרו. פשוט עצרו רגע. הביטו ב-{title}. בשביל זה באנו.", emotionalIntensity: 0.95, isMagicMoment: true },
      { id: "he-c3", language: "he", phase: "climax", text: "אם יש יצירה אחת שתזכרו מהיום — שתהיה זו. {title} — יצירת המופת של {artist}.", emotionalIntensity: 0.9, isMagicMoment: true },
    ],
    reflection: [
      { id: "he-ref1", language: "he", phase: "reflection", text: "אנחנו כמעט מסיימים. אבל לפני שנפרד מ-{title}, שאלו את עצמכם — מה הרגשתם?", emotionalIntensity: 0.7, isMagicMoment: true },
      { id: "he-ref2", language: "he", phase: "reflection", text: "הסיור מסתיים, אבל השיחה עם האמנות לא חייבת להיגמר. {title} ילווה אתכם — אם תתנו לזה לקרות.", emotionalIntensity: 0.8, isMagicMoment: true },
      { id: "he-ref3", language: "he", phase: "reflection", text: "תודה שבאתם. האמנות לא משתנה, אבל אולי אתם כן.", emotionalIntensity: 0.7, isMagicMoment: true },
    ],
  },
});

// =============================================================================
// LOCALIZED REFUSAL TEMPLATES
// =============================================================================

export const REFUSAL_TEMPLATES: FullLanguageRecord<RefusalTemplate[]> = langRecord({
  en: [
    { id: "en-ref-lc1", language: "en", category: "low-confidence", text: "I'm not fully sure about this — here's what public sources suggest.", cautionLevel: 0.7 },
    { id: "en-ref-lc2", language: "en", category: "low-confidence", text: "I should mention this is based on general knowledge, not verified museum data.", cautionLevel: 0.8 },
    { id: "en-ref-nd1", language: "en", category: "no-data", text: "I don't have reliable information about this. Rather than guess, I'd recommend asking museum staff.", cautionLevel: 0.9 },
    { id: "en-ref-uv1", language: "en", category: "unverified", text: "This detail hasn't been verified. Take it with a grain of salt.", cautionLevel: 0.6 },
    { id: "en-ref-h1", language: "en", category: "hedging", text: "Scholars debate this, but one view is...", cautionLevel: 0.5 },
    { id: "en-ref-h2", language: "en", category: "hedging", text: "It's thought that... though interpretations vary.", cautionLevel: 0.5 },
  ],
  es: [
    { id: "es-ref-lc1", language: "es", category: "low-confidence", text: "No estoy completamente seguro de esto — esto es lo que sugieren las fuentes públicas.", cautionLevel: 0.7 },
    { id: "es-ref-lc2", language: "es", category: "low-confidence", text: "Debo mencionar que esto se basa en conocimiento general, no en datos verificados del museo.", cautionLevel: 0.8 },
    { id: "es-ref-nd1", language: "es", category: "no-data", text: "No dispongo de información fiable sobre esto. En lugar de especular, le recomiendo consultar al personal del museo.", cautionLevel: 0.9 },
    { id: "es-ref-uv1", language: "es", category: "unverified", text: "Este detalle no ha sido verificado. Considérelo con cautela.", cautionLevel: 0.6 },
    { id: "es-ref-h1", language: "es", category: "hedging", text: "Los especialistas debaten sobre esto, pero una perspectiva plantea que...", cautionLevel: 0.5 },
    { id: "es-ref-h2", language: "es", category: "hedging", text: "Se cree que... aunque las interpretaciones varían.", cautionLevel: 0.5 },
  ],
  he: [
    { id: "he-ref-lc1", language: "he", category: "low-confidence", text: "אני לא בטוח לגמרי לגבי זה — הנה מה שמקורות ציבוריים מצביעים עליו.", cautionLevel: 0.7 },
    { id: "he-ref-lc2", language: "he", category: "low-confidence", text: "חשוב שאציין שמידע זה מבוסס על ידע כללי, ולא על נתונים מאומתים של המוזיאון.", cautionLevel: 0.8 },
    { id: "he-ref-nd1", language: "he", category: "no-data", text: "אין לי מידע מהימן בנושא. במקום לנחש, אני ממליץ לפנות לצוות המוזיאון.", cautionLevel: 0.9 },
    { id: "he-ref-uv1", language: "he", category: "unverified", text: "פרט זה לא אומת. כדאי להתייחס אליו בזהירות.", cautionLevel: 0.6 },
    { id: "he-ref-h1", language: "he", category: "hedging", text: "חוקרים חלוקים בנושא, אבל גישה אחת גורסת ש...", cautionLevel: 0.5 },
    { id: "he-ref-h2", language: "he", category: "hedging", text: "ההנחה היא ש... אם כי הפרשנויות משתנות.", cautionLevel: 0.5 },
  ],
});

// =============================================================================
// ENGLISH LEAK DETECTION
// =============================================================================

/**
 * Patterns that strongly indicate English text.
 * We check for common English function words and phrases that would NOT
 * appear in well-formed Spanish or Hebrew text.
 */
const ENGLISH_LEAK_PATTERNS: { pattern: RegExp; label: string }[] = [
  // English-only function words (high precision — these don't appear in ES/HE)
  { pattern: /\b(?:the|this|that|these|those)\s+(?:is|are|was|were)\b/i, label: "en-copula" },
  { pattern: /\b(?:I'm|you're|we're|they're|it's|don't|doesn't|didn't|won't|can't|shouldn't|wouldn't|couldn't)\b/, label: "en-contraction" },
  { pattern: /\b(?:Let's|let us)\s+(?:start|begin|look|go|take|move)/i, label: "en-lets-verb" },
  { pattern: /\b(?:Here's|There's)\s+(?:what|where|how|why|the|a|an)\b/i, label: "en-heres-theres" },
  { pattern: /\b(?:What|How|Why)\s+(?:do|does|did|is|are|was|were|can|could|will|would)\b/i, label: "en-wh-question" },
  // English rhythm fragments (punchy fragments that don't translate)
  { pattern: /\bJust\.{3}|Just\s+stop\b/i, label: "en-fragment-just" },
  { pattern: /\bRight\?\s*$/m, label: "en-trailing-right" },
  { pattern: /\bReady\?\s*$/m, label: "en-trailing-ready" },
  // Common English narration phrases
  { pattern: /\b(?:Take a moment|Think about it|Here's the thing|The truth is)\b/i, label: "en-narration-phrase" },
  { pattern: /\b(?:Spoiler alert|Fun fact|Pro tip|Bottom line)\b/i, label: "en-colloquial" },
  // English articles before nouns (a/an/the) — these don't exist in Hebrew
  { pattern: /\b(?:a|an|the)\s+[a-zA-Z]+(?:ing|tion|ness|ment|ance|ence)\b/i, label: "en-article-noun" },
];

/**
 * Detect English-only strings in a localized session.
 *
 * This is the Hard Fail function. If any English leaks are found
 * in an ES or HE session, the Hard Fail triggers.
 *
 * NOTE: Artwork titles and artist names are often kept in their
 * original language (frequently English or Latin-script names).
 * These are NOT considered leaks — they are proper nouns that
 * exist across all languages. We strip known proper nouns before
 * pattern-matching.
 */
export function detectEnglishLeaks(
  session: NarrativeSession,
  /** Proper nouns to exclude from leak detection (titles, artist names, etc.) */
  excludeProperNouns: string[] = [],
): EnglishLeakResult {
  if (session.language === "en") {
    // English sessions don't have English leaks by definition
    return { hasLeak: false, leaks: [] };
  }

  const leaks: EnglishLeakResult["leaks"] = [];

  // Build a set of proper noun fragments to strip before checking
  // (handles multi-word titles like "The Persistence of Memory")
  const stripText = (text: string): string => {
    let stripped = text;
    for (const noun of excludeProperNouns) {
      // Escape regex special chars
      const escaped = noun.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      stripped = stripped.replace(new RegExp(escaped, "gi"), "___PROPERNOUN___");
    }
    return stripped;
  };

  // Check all segments
  for (const seg of session.segments) {
    const cleaned = stripText(seg.text);
    for (const { pattern, label } of ENGLISH_LEAK_PATTERNS) {
      if (pattern.test(cleaned)) {
        leaks.push({
          text: seg.text.slice(0, 100),
          context: `phase:${seg.phase} template:${seg.templateId}`,
          pattern: label,
        });
        break; // One leak per segment
      }
    }
  }

  // Check refusals
  for (const ref of session.refusals) {
    const cleaned = stripText(ref.text);
    for (const { pattern, label } of ENGLISH_LEAK_PATTERNS) {
      if (pattern.test(cleaned)) {
        leaks.push({
          text: ref.text.slice(0, 100),
          context: `refusal template:${ref.templateId}`,
          pattern: label,
        });
        break;
      }
    }
  }

  return { hasLeak: leaks.length > 0, leaks };
}

// =============================================================================
// PARITY MEASUREMENT
// =============================================================================

/**
 * Measure tone parity between two languages for a given phase.
 *
 * Tone parity is computed as 1 - |avgIntensityA - avgIntensityB|
 */
function measureToneParity(langA: Language, langB: Language, phase: NarrativePhase): number {
  const templatesA = PHASE_TEMPLATES[langA][phase];
  const templatesB = PHASE_TEMPLATES[langB][phase];

  const avgA = templatesA.reduce((s, t) => s + t.emotionalIntensity, 0) / templatesA.length;
  const avgB = templatesB.reduce((s, t) => s + t.emotionalIntensity, 0) / templatesB.length;

  return 1 - Math.abs(avgA - avgB);
}

/**
 * Measure refusal parity between two languages.
 *
 * Refusal parity is computed as 1 - |avgCautionA - avgCautionB|
 */
function measureRefusalParity(langA: Language, langB: Language): number {
  const refA = REFUSAL_TEMPLATES[langA];
  const refB = REFUSAL_TEMPLATES[langB];

  const avgA = refA.reduce((s, r) => s + r.cautionLevel, 0) / refA.length;
  const avgB = refB.reduce((s, r) => s + r.cautionLevel, 0) / refB.length;

  return 1 - Math.abs(avgA - avgB);
}

/**
 * Measure magic moment parity between two languages.
 *
 * Compares the emotional intensity of magic-moment templates in climax/reflection.
 */
function measureMagicMomentParity(langA: Language, langB: Language): number {
  const getMagicIntensities = (lang: Language): number[] => {
    const templates = [
      ...PHASE_TEMPLATES[lang].climax,
      ...PHASE_TEMPLATES[lang].reflection,
    ];
    return templates.filter(t => t.isMagicMoment).map(t => t.emotionalIntensity);
  };

  const intA = getMagicIntensities(langA);
  const intB = getMagicIntensities(langB);

  const avgA = intA.length > 0 ? intA.reduce((s, v) => s + v, 0) / intA.length : 0;
  const avgB = intB.length > 0 ? intB.reduce((s, v) => s + v, 0) / intB.length : 0;

  // Also compare count parity (do both languages have the same number of magic moments?)
  const countParity = 1 - Math.abs(intA.length - intB.length) / Math.max(intA.length, intB.length, 1);
  const intensityParity = 1 - Math.abs(avgA - avgB);

  return (intensityParity + countParity) / 2;
}

/**
 * Compute full parity score between two languages.
 */
export function computeParityScore(
  langA: Language,
  langB: Language,
  config: ParityConfig = DEFAULT_PARITY_CONFIG,
): ParityScore {
  const phases: NarrativePhase[] = ["orientation", "rising", "climax", "reflection"];
  const toneParities = phases.map(p => measureToneParity(langA, langB, p));
  const avgTone = toneParities.reduce((s, v) => s + v, 0) / toneParities.length;

  const refusal = measureRefusalParity(langA, langB);
  const magicMoment = measureMagicMomentParity(langA, langB);

  const overall =
    avgTone * config.toneWeight +
    refusal * config.refusalWeight +
    magicMoment * config.magicMomentWeight;

  const gaps: string[] = [];
  for (let i = 0; i < phases.length; i++) {
    if (toneParities[i] < config.minParity) {
      gaps.push(`Tone gap in ${phases[i]}: ${toneParities[i].toFixed(3)} (< ${config.minParity})`);
    }
  }
  if (refusal < config.minParity) {
    gaps.push(`Refusal parity: ${refusal.toFixed(3)} (< ${config.minParity})`);
  }
  if (magicMoment < config.minParity) {
    gaps.push(`Magic moment parity: ${magicMoment.toFixed(3)} (< ${config.minParity})`);
  }

  return {
    languageA: langA,
    languageB: langB,
    toneParity: avgTone,
    refusalParity: refusal,
    magicMomentParity: magicMoment,
    overall,
    gaps,
  };
}

// =============================================================================
// SESSION SIMULATION
// =============================================================================

/**
 * Simulate a narrative session in a given language.
 *
 * Selects one template per phase from the localized pool,
 * fills in placeholders, and includes some refusals.
 */
export function simulateSession(
  language: Language,
  exhibit: { title: string; artist: string },
  theme: string,
  includeRefusals: boolean = true,
): NarrativeSession {
  const phases: NarrativePhase[] = ["orientation", "rising", "climax", "reflection"];
  const segments: NarrativeSession["segments"] = [];

  for (const phase of phases) {
    const pool = PHASE_TEMPLATES[language][phase];
    const template = pool[Math.floor(Math.random() * pool.length)];
    const text = template.text
      .replace(/\{title\}/g, exhibit.title)
      .replace(/\{artist\}/g, exhibit.artist)
      .replace(/\{theme\}/g, theme);
    segments.push({ phase, text, templateId: template.id });
  }

  const refusals: NarrativeSession["refusals"] = [];
  if (includeRefusals) {
    const pool = REFUSAL_TEMPLATES[language];
    // Pick 2 random refusals
    const shuffled = [...pool].sort(() => Math.random() - 0.5);
    for (const r of shuffled.slice(0, 2)) {
      refusals.push({ text: r.text, templateId: r.id });
    }
  }

  return { language, segments, refusals };
}

// =============================================================================
// NAIVE SIMULATION (BEFORE) — English leaks into localized sessions
// =============================================================================

/**
 * Simulates the pre-P13 behavior: the system uses English templates
 * even for ES/HE sessions, or mixes English fragments into localized text.
 */
export function simulateNaiveSession(
  language: Language,
  exhibit: { title: string; artist: string },
  theme: string,
): NarrativeSession {
  // The naive system always falls back to English templates
  const enSession = simulateSession("en", exhibit, theme, true);

  if (language === "en") return enSession;

  // For ES/HE: naive system outputs English text with the language label
  // This is the exact bug we're fixing
  return {
    language,
    segments: enSession.segments.map(s => ({
      ...s,
      templateId: `naive-${s.templateId}`,
    })),
    refusals: enSession.refusals.map(r => ({
      ...r,
      templateId: `naive-${r.templateId}`,
    })),
  };
}

// =============================================================================
// RHYTHM ISOLATION CHECK
// =============================================================================

/**
 * English rhythm patterns that should NOT appear in HE/ES.
 * These are structural patterns, not just vocabulary.
 */
const ENGLISH_RHYTHM_PATTERNS: { pattern: RegExp; label: string; description: string }[] = [
  { pattern: /^[A-Z][a-z]+\.\s/m, label: "single-word-sentence", description: "English-style single-word sentence opener" },
  { pattern: /\.\.\.\s*[a-z]/i, label: "ellipsis-continuation", description: "English ellipsis as dramatic pause" },
  { pattern: /\b\w+\.\s+\w+\.\s+\w+\./i, label: "staccato-rhythm", description: "English staccato three-fragment pattern" },
  { pattern: /—\s*\w{1,4}\.\s*$/m, label: "dash-fragment-end", description: "English em-dash + short fragment ending" },
];

/**
 * Check if a localized session contains English rhythm leaks.
 */
export function checkRhythmIsolation(
  session: NarrativeSession,
): { isolated: boolean; violations: string[] } {
  if (session.language === "en") return { isolated: true, violations: [] };

  const violations: string[] = [];
  for (const seg of session.segments) {
    for (const { pattern, label, description } of ENGLISH_RHYTHM_PATTERNS) {
      if (pattern.test(seg.text)) {
        violations.push(`[${seg.phase}] ${label}: ${description}`);
      }
    }
  }

  return { isolated: violations.length === 0, violations };
}

// =============================================================================
// CYCLE CONFIGURATION
// =============================================================================

/**
 * Generate parity config for a specific cycle.
 *
 * Cycles 1–10:  Basic — generous parity threshold (0.70)
 * Cycles 11–20: Tighter — threshold 0.80, enforce rhythm isolation
 * Cycles 21–30: Strict — threshold 0.90, all checks active
 */
export function parityConfigForCycle(cycle: number): ParityConfig {
  if (cycle <= 10) {
    return {
      cycle,
      minParity: 0.70,
      toneWeight: 0.35,
      refusalWeight: 0.30,
      magicMomentWeight: 0.35,
      enforceRhythmIsolation: false,
    };
  } else if (cycle <= 20) {
    return {
      cycle,
      minParity: 0.80,
      toneWeight: 0.35,
      refusalWeight: 0.30,
      magicMomentWeight: 0.35,
      enforceRhythmIsolation: true,
    };
  } else {
    return {
      cycle,
      minParity: 0.90,
      toneWeight: 0.33,
      refusalWeight: 0.34,
      magicMomentWeight: 0.33,
      enforceRhythmIsolation: true,
    };
  }
}
