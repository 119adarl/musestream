/**
 * Intentional Silence — AGENTS.md Rule #9
 *
 * At least one stop must include: "Let's stop talking for a moment and just look."
 * Silence duration: 5-10 seconds (intentional, not accidental)
 *
 * The guide speaks the prompt, then the SSML contains [SILENCE: 8 seconds]
 * which the TTS pipeline converts to actual silent audio. The visit page
 * shows a special dimmed UI during the silence.
 */

/** Approved silence prompts from AGENTS.md rule #9 */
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

/** Default silence duration in seconds (within 5-10 range) */
export const FULL_SILENCE_DURATION_SEC = 8;

/**
 * Pick an approved silence prompt for a given language and stop index.
 * Deterministic (based on stop index) for consistency across regenerations.
 */
export function pickSilencePrompt(language: string, stopIndex: number): string {
  const pool = APPROVED_SILENCE_PROMPTS[language] || APPROVED_SILENCE_PROMPTS.en;
  return pool[Math.abs(stopIndex * 7 + 3) % pool.length];
}
