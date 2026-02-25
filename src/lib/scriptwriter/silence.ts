/**
 * Intentional Silence & Pacing Precision
 *
 * Three tiers of silence, each serving a different narrative purpose:
 *
 * 1. FULL SILENCE (AGENTS.md Rule #9): 5-10 seconds.
 *    At least one per tour. The guide explicitly invites silence.
 *
 * 2. MICRO-SILENCE: 2-3 seconds mid-narration at emotional peaks.
 *    Inserted automatically when emotional intensity markers are present.
 *    The guide doesn't announce these — they happen naturally.
 *
 * 3. BREATHING PAUSE: 4 seconds after a complex idea, before the next thought.
 *    Gives the visitor's mind time to process. Feels like the guide is
 *    gathering their own thoughts too.
 */

import type { EmotionalTone } from "@/types/tour";

// =============================================================================
// FULL SILENCE (AGENTS.md Rule #9)
// =============================================================================

export const APPROVED_SILENCE_PROMPTS: Record<string, string[]> = {
  en: [
    "Let's stop talking for a moment and just look.",
    "I'm going to be quiet now. Just take it in.",
    "No words for this one. Just... be here with it.",
    "Sometimes the best thing a guide can do is shut up. This is one of those times.",
    "Take a breath. Really see it. I'll wait.",
  ],
  es: [
    "Dejemos de hablar un momento y solo miremos.",
    "Voy a guardar silencio ahora. Solo absórbelo.",
    "No hay palabras para esto. Solo... estén aquí con ello.",
    "A veces lo mejor que un guía puede hacer es callarse. Este es uno de esos momentos.",
    "Respiren profundo. De verdad mírenlo. Esperaré.",
  ],
  he: [
    "בואו נפסיק לדבר לרגע ופשוט נסתכל.",
    "אני הולך להיות בשקט עכשיו. פשוט קלטו את זה.",
    "אין מילים לזה. פשוט... תהיו כאן עם זה.",
    "לפעמים הדבר הכי טוב שמדריך יכול לעשות הוא לשתוק. זה אחד הרגעים האלה.",
    "קחו נשימה. באמת תראו את זה. אני אחכה.",
  ],
  fr: [
    "Arrêtons de parler un instant et regardons simplement.",
    "Je vais me taire maintenant. Laissez-vous imprégner.",
    "Pas de mots pour celui-ci. Soyez simplement... ici avec.",
    "Parfois, la meilleure chose qu'un guide puisse faire, c'est se taire. C'est un de ces moments.",
    "Prenez une respiration. Regardez vraiment. J'attendrai.",
  ],
  de: [
    "Hören wir einen Moment auf zu reden und schauen einfach.",
    "Ich werde jetzt still sein. Nehmen Sie es einfach auf.",
    "Keine Worte dafür. Seien Sie einfach... hier damit.",
    "Manchmal ist das Beste, was ein Führer tun kann, den Mund zu halten. Dies ist einer dieser Momente.",
    "Atmen Sie tief ein. Schauen Sie wirklich hin. Ich warte.",
  ],
};

export const FULL_SILENCE_DURATION_SEC = 8;

export function pickSilencePrompt(language: string, stopIndex: number): string {
  const pool = APPROVED_SILENCE_PROMPTS[language] || APPROVED_SILENCE_PROMPTS.en;
  return pool[Math.abs(stopIndex * 7 + 3) % pool.length];
}

// =============================================================================
// MICRO-SILENCES (2-3 seconds at emotional peaks)
// =============================================================================

export const MICRO_SILENCE_DURATION_MS = 2500;

const EMOTIONAL_PEAK_TONES: EmotionalTone[] = [
  "wonder", "reverence", "melancholy", "discomfort",
];

const EMOTIONAL_INTENSITY_MARKERS = [
  /\.\.\./,
  /—$/,
  /\bsilence\b/i,
  /\bpause\b/i,
  /\bjust\.?\s*(look|see|feel|be here|breathe)\b/i,
  /\bsit with (that|this|it)\b/i,
  /\blet (that|it|this) (sink|settle|land)\b/i,
  /\breally (see|look|feel)\b/i,
];

/**
 * Determine whether a passage warrants a micro-silence.
 * Returns the recommended duration in ms, or 0 if none.
 */
export function shouldInsertMicroSilence(
  text: string,
  emotionalTone?: EmotionalTone,
): number {
  const isEmotionalPeak = emotionalTone && EMOTIONAL_PEAK_TONES.includes(emotionalTone);
  const hasIntensityMarker = EMOTIONAL_INTENSITY_MARKERS.some(p => p.test(text));

  if (isEmotionalPeak && hasIntensityMarker) return 3000;
  if (isEmotionalPeak || hasIntensityMarker) return MICRO_SILENCE_DURATION_MS;
  return 0;
}

/**
 * Generate SSML for a micro-silence.
 */
export function microSilenceSSML(durationMs: number = MICRO_SILENCE_DURATION_MS): string {
  return `<break time="${durationMs}ms"/>`;
}

// =============================================================================
// BREATHING PAUSES (4 seconds after complex ideas)
// =============================================================================

export const BREATHING_PAUSE_DURATION_MS = 4000;

const COMPLEXITY_INDICATORS = [
  /\b(philosophy|philosophical|metaphysical|epistemological)\b/i,
  /\b(paradox|contradiction|dichotomy|ambiguity)\b/i,
  /\b(centuries of|decades of|generations of)\b/i,
  /\b(what (this|that|it) (means|tells us|reveals|says about))\b/i,
  /\b(think about (that|this|it) for a (moment|second))\b/i,
  /\b(the (real|deeper|bigger|harder) question)\b/i,
  /\b(in other words|put differently|what I mean is)\b/i,
];

/**
 * Determine whether a passage needs a breathing pause after it.
 * Returns duration in ms, or 0 if none.
 */
export function shouldInsertBreathingPause(text: string): number {
  const wordCount = text.split(/\s+/).length;
  const hasComplexity = COMPLEXITY_INDICATORS.some(p => p.test(text));

  if (hasComplexity && wordCount > 20) return BREATHING_PAUSE_DURATION_MS;
  if (hasComplexity) return 3000;
  if (wordCount > 40) return 3000;
  return 0;
}

/**
 * Generate SSML for a breathing pause.
 */
export function breathingPauseSSML(durationMs: number = BREATHING_PAUSE_DURATION_MS): string {
  return `<break time="${durationMs}ms"/>`;
}

// =============================================================================
// AUTOMATIC SILENCE INSERTION
// =============================================================================

export interface SilenceInsertionResult {
  enrichedText: string;
  microSilenceCount: number;
  breathingPauseCount: number;
}

/**
 * Scan narration text and automatically insert micro-silences and breathing
 * pauses based on emotional intensity and complexity markers.
 *
 * The SSML builder calls this after basic enrichment to add the human pacing
 * that separates great narration from "AI reading a script."
 */
export function insertAutomaticSilences(
  text: string,
  emotionalTone?: EmotionalTone,
): SilenceInsertionResult {
  let microSilenceCount = 0;
  let breathingPauseCount = 0;

  const sentences = text.split(/(?<=[.!?])\s+/);
  const enriched: string[] = [];

  for (let i = 0; i < sentences.length; i++) {
    const sentence = sentences[i];
    enriched.push(sentence);

    const microMs = shouldInsertMicroSilence(sentence, emotionalTone);
    if (microMs > 0 && microSilenceCount < 3) {
      enriched.push(microSilenceSSML(microMs));
      microSilenceCount++;
      continue;
    }

    const breathMs = shouldInsertBreathingPause(sentence);
    if (breathMs > 0 && breathingPauseCount < 2) {
      enriched.push(breathingPauseSSML(breathMs));
      breathingPauseCount++;
    }
  }

  return {
    enrichedText: enriched.join(" "),
    microSilenceCount,
    breathingPauseCount,
  };
}
