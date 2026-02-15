/**
 * Relaxed Mode — Gentle Pacing Engine for Slow-Walking, Clarity-First Visitors
 *
 * This module provides vocabulary simplification, repetition/recap cues,
 * gentle pacing markers, and reassurance for visitors who:
 * - Walk slowly
 * - Need repetition
 * - Prefer calm tone
 * - Need clarity
 * - Dislike fast pacing or complex language
 *
 * PRINCIPLES:
 * 1. SHORT SENTENCES — max 12 words, ideally 8-10
 * 2. ONE IDEA PER SENTENCE — never compound clauses
 * 3. RECAP AFTER EVERY STOP — "So what we just saw was..."
 * 4. GENTLE TRANSITIONS — slow, directional, reassuring
 * 5. NO JARGON — every art term gets a plain-language definition
 * 6. PAUSES ARE WELCOME — silence = breathing room, not awkwardness
 * 7. CHECK-INS — "Are you comfortable? Want to sit for a moment?"
 * 8. FK GRADE ≤ 6 — aim for 5th-6th grade reading level throughout
 */

import type { Language } from "./i18n/languages";

// =============================================================================
// VOCABULARY SIMPLIFICATION
// =============================================================================

interface TermDefinition {
  pattern: RegExp;
  replacement: string;
  /** Optional inline definition to add on first use */
  inlineDefinition?: string;
}

/**
 * Art terms that should always be replaced or defined in relaxed mode.
 * These go beyond the social-context adjustments — they catch terms
 * that might survive after initial tone adjustment.
 */
const COMPLEX_TERM_REPLACEMENTS: TermDefinition[] = [
  // Architecture terms
  { pattern: /\bbasilica\b/gi, replacement: "large church" },
  { pattern: /\bcathedral\b/gi, replacement: "large church" },
  { pattern: /\bcolonnade\b/gi, replacement: "row of columns" },
  { pattern: /\bapse\b/gi, replacement: "rounded end of the building" },
  { pattern: /\bnave\b/gi, replacement: "main area of the church" },
  { pattern: /\btransept\b/gi, replacement: "side wing of the church" },
  { pattern: /\bvaulted\b/gi, replacement: "with arched ceilings" },
  { pattern: /\bvault\b/gi, replacement: "arched ceiling" },
  { pattern: /\bpediment\b/gi, replacement: "triangle shape above the doorway" },
  { pattern: /\bfrieze\b/gi, replacement: "decorative band along the wall" },
  // Painting/technique terms — contextual to avoid awkward inline substitution
  { pattern: /\bthe juxtaposition\b/gi, replacement: "the side-by-side placement" },
  { pattern: /\bjuxtaposition\b/gi, replacement: "side-by-side placement" },
  { pattern: /\bjuxtaposed\b/gi, replacement: "placed side by side" },
  { pattern: /\bchiaroscuro\b/gi, replacement: "contrast of light and shadow" },
  { pattern: /\bimpasto\s+technique\b/gi, replacement: "thick paint technique" },
  { pattern: /\bimpasto\b/gi, replacement: "thick paint" },
  { pattern: /\bsfumato\s+edges\b/gi, replacement: "soft hazy edges" },
  { pattern: /\bsfumato\b/gi, replacement: "soft blending" },
  { pattern: /\btrompe l'oeil\b/gi, replacement: "trick-of-the-eye painting" },
  { pattern: /\btenebrism\b/gi, replacement: "strong contrast of light and dark" },
  { pattern: /\ben plein air\b/gi, replacement: "outdoors" },
  { pattern: /\bcomposition\b/gi, replacement: "arrangement" },
  // Art forms — use "which is" phrasing to read naturally
  { pattern: /\bThis triptych\b/gi, replacement: "This painting, which is three panels," },
  { pattern: /\ba triptych\b/gi, replacement: "a painting in three panels" },
  { pattern: /\btriptych\b/gi, replacement: "three-panel painting" },
  { pattern: /\ba diptych\b/gi, replacement: "a painting in two panels" },
  { pattern: /\bdiptych\b/gi, replacement: "two-panel painting" },
  { pattern: /\bpolyptych\b/gi, replacement: "multi-panel painting" },
  { pattern: /\bfresco\b/gi, replacement: "wall painting" },
  { pattern: /\bmosaic\b/gi, replacement: "picture made from small coloured pieces" },
  { pattern: /\brelief\b/gi, replacement: "raised carving" },
  { pattern: /\bpietà\b/gi, replacement: "scene of Mary holding Jesus" },
  { pattern: /\bstill life\b/gi, replacement: "painting of everyday objects" },
  // Materials
  { pattern: /\bterracotta\b/gi, replacement: "baked clay" },
  { pattern: /\bporcelain\b/gi, replacement: "fine pottery" },
  { pattern: /\bbronze casting\b/gi, replacement: "shaping metal by pouring it into a mould" },
  // Movement terms
  { pattern: /\bthe avant-garde movement\b/gi, replacement: "the experimental art movement" },
  { pattern: /\bthe avant-garde\b/gi, replacement: "experimental artists" },
  { pattern: /\bavant-garde\b/gi, replacement: "experimental" },
  { pattern: /\bpost-?modernism\b/gi, replacement: "recent art that questions old ideas" },
  { pattern: /\bpost-?modern(?:ist)?\b/gi, replacement: "questioning older ideas" },
  // Conceptual terms
  { pattern: /\ban allegorical\b/gi, replacement: "a symbolic" },
  { pattern: /\ballegorical\b/gi, replacement: "symbolic" },
  { pattern: /\ban allegory\b/gi, replacement: "a story with hidden meaning" },
  { pattern: /\ballegory\b/gi, replacement: "hidden-meaning story" },
  { pattern: /\biconography\b/gi, replacement: "symbols and their meanings" },
  { pattern: /\bprovenance\b/gi, replacement: "history of who owned it" },
  { pattern: /\boeuvre\b/gi, replacement: "body of work" },
  { pattern: /\bgenus loci\b/gi, replacement: "feeling of a place" },
  // People terms — contextual
  { pattern: /\b(?:it|this|the (?:work|painting|piece|sculpture)) was commissioned by\b/gi, replacement: "it was made for" },
  { pattern: /\bwas commissioned by\b/gi, replacement: "was asked by" },
  { pattern: /\bcommissioned by\b/gi, replacement: "paid for by" },
  { pattern: /\bcommissioned\b/gi, replacement: "paid for" },
  { pattern: /\bpatrician\s+patron\b/gi, replacement: "wealthy supporter" },
  { pattern: /\bpatrician\b/gi, replacement: "wealthy" },
  { pattern: /\ba patron\b/gi, replacement: "a wealthy supporter" },
  { pattern: /\bpatronage\b/gi, replacement: "financial support" },
  { pattern: /\baristocratic\b/gi, replacement: "wealthy and powerful" },
  { pattern: /\baristocracy\b/gi, replacement: "wealthy ruling class" },
  { pattern: /\baristocrat\b/gi, replacement: "wealthy person" },
  { pattern: /\bmaecenas\b/gi, replacement: "wealthy supporter of art" },
  { pattern: /\bperipatetic\b/gi, replacement: "travelling" },
  // Adjectives
  { pattern: /\bexemplifies\b/gi, replacement: "is a good example of" },
  { pattern: /\bexemplified\b/gi, replacement: "showed" },
  { pattern: /\bexemplify\b/gi, replacement: "show" },
  { pattern: /\bepitomizes\b/gi, replacement: "is a perfect example of" },
  { pattern: /\bepitomized\b/gi, replacement: "was a perfect example of" },
];

/**
 * Replace complex terms with plain language.
 * Returns the simplified text and a list of terms that were replaced.
 */
export function simplifyVocabulary(
  text: string,
  language: Language,
): { text: string; termsSimplified: string[] } {
  if (language !== "en") return { text, termsSimplified: [] };

  let result = text;
  const termsSimplified: string[] = [];

  for (const term of COMPLEX_TERM_REPLACEMENTS) {
    // Create a fresh regex each time to avoid stale lastIndex
    const freshRegex = new RegExp(term.pattern.source, term.pattern.flags);
    if (freshRegex.test(result)) {
      termsSimplified.push(term.pattern.source.replace(/\\b/g, "").replace(/[()]/g, ""));
      // Use a fresh regex for replacement too
      const replaceRegex = new RegExp(term.pattern.source, term.pattern.flags);
      result = result.replace(replaceRegex, term.replacement);
    }
  }

  // Fix sentence-initial lowercase from replacements
  result = result.replace(/(^|[.!?]\s+)([a-z])/g, (_, prefix, letter) => prefix + letter.toUpperCase());

  return { text: result, termsSimplified };
}

// =============================================================================
// SENTENCE SPLITTING — ensure max 12 words per sentence
// =============================================================================

/**
 * Split sentences longer than `maxWords` at natural clause boundaries.
 * Keeps the tone gentle by preferring splits at commas, "and", "but", "which".
 */
export function splitLongSentences(text: string, maxWords: number = 12): string {
  const sentences = text.split(/(?<=[.!?])\s+/);
  const result: string[] = [];

  for (const sentence of sentences) {
    const words = sentence.split(/\s+/);
    if (words.length <= maxWords) {
      result.push(sentence);
      continue;
    }

    // Try to split at clause boundaries — ordered by quality
    // Each entry: [regex for finding the boundary, whether the match text goes into the SECOND part]
    const clauseBreaks: Array<{ pattern: RegExp; splitBefore: boolean }> = [
      // Best: comma followed by conjunction — split BEFORE the conjunction
      { pattern: /,\s+(?=and|but|or|which|where|when|while|because|although|so|yet)/i, splitBefore: false },
      // Good: standalone conjunction with context on both sides
      { pattern: /\s+(?=and\s|but\s|or\s)/i, splitBefore: false },
      // Okay: plain comma
      { pattern: /,\s+/i, splitBefore: false },
      // Also okay: dash or semicolon
      { pattern: /\s+—\s+/, splitBefore: false },
      { pattern: /;\s+/, splitBefore: false },
    ];

    let split = false;
    for (const { pattern } of clauseBreaks) {
      const match = sentence.match(pattern);
      if (match && match.index !== undefined) {
        const midPoint = sentence.length / 2;
        const breakPos = match.index;
        // Prefer breaks near the middle of the sentence
        if (Math.abs(breakPos - midPoint) < midPoint * 0.7) {
          // Split: first part = everything before the break (including comma)
          // Second part = everything after the break separator
          const breakEnd = breakPos + match[0].length;
          let first = sentence.slice(0, breakEnd).trim();
          let second = sentence.slice(breakEnd).trim();

          // Clean up: remove trailing conjunctions/commas from first part
          first = first.replace(/\s*(?:,|and|but|or)\s*$/, "");
          // Add period to first part
          if (!/[.!?]$/.test(first)) first += ".";
          // Capitalize second part
          second = second.charAt(0).toUpperCase() + second.slice(1);
          // Ensure second part is non-empty and meaningful (at least 3 words)
          if (second.split(/\s+/).length >= 3) {
            result.push(first);
            result.push(second);
            split = true;
            break;
          }
        }
      }
    }

    if (!split) {
      result.push(sentence);
    }
  }

  return result.join(" ");
}

// =============================================================================
// RECAP ENGINE — "So what we just saw was..."
// =============================================================================

const RECAP_BRIDGES: Record<Language, string[]> = {
  en: [
    "So, to sum up what we just saw:",
    "Let me just go over that again, simply:",
    "In other words:",
    "The main thing here is:",
    "What I really wanted you to see is:",
    "Just to make sure that was clear:",
    "The key thing about this piece:",
    "So the simple version is:",
  ],
  es: [
    "Entonces, para resumir lo que acabamos de ver:",
    "Déjame repetir eso de forma sencilla:",
    "En otras palabras:",
    "Lo principal aquí es:",
    "Lo que realmente quería que vieras es:",
  ],
  he: [
    "אז, לסכם מה שראינו:",
    "בואו נחזור על זה בפשטות:",
    "במילים אחרות:",
    "הדבר העיקרי כאן:",
    "מה שבאמת רציתי שתראה:",
  ],
};

/**
 * Generate a one-sentence recap for a stop.
 * Takes the core narration and extracts the single most important idea.
 */
export function generateStopRecap(
  narrationText: string,
  language: Language,
  stopIndex: number,
): string {
  const bridges = RECAP_BRIDGES[language] || RECAP_BRIDGES.en;
  const bridge = bridges[stopIndex % bridges.length];

  // Extract the first 2 sentences as the "core idea"
  const sentences = narrationText.split(/[.!?]\s+/).filter(s => s.trim().length > 3);
  const coreSentence = sentences.length > 0
    ? sentences[0].replace(/[.!?]$/, "").trim()
    : narrationText.slice(0, 60);

  // Keep the recap simple: bridge + core sentence, max 20 words total
  const recap = `${bridge} ${coreSentence}.`;
  const words = recap.split(/\s+/);
  if (words.length > 25) {
    return `${bridge} ${words.slice(0, 20 - bridge.split(/\s+/).length).join(" ")}...`;
  }
  return recap;
}

// =============================================================================
// RUNNING RECAP — "So far we've seen..."
// =============================================================================

const RUNNING_RECAP_BRIDGES: Record<Language, string[]> = {
  en: [
    "So far, we've looked at {count} things.",
    "Let me quickly remind you what we've seen.",
    "Before we move on — here's where we are.",
    "Just a gentle reminder of our journey so far.",
  ],
  es: [
    "Hasta ahora, hemos visto {count} cosas.",
    "Déjame recordarte lo que hemos visto.",
    "Antes de seguir — aquí es donde estamos.",
  ],
  he: [
    "עד כה, ראינו {count} דברים.",
    "בואו אזכיר לכם מה ראינו.",
    "לפני שנמשיך — הנה איפה אנחנו.",
  ],
};

/**
 * Generate a running recap that names 2-3 previous stops by title.
 */
export function generateRunningRecap(
  previousStopTitles: string[],
  language: Language,
): string {
  if (previousStopTitles.length === 0) return "";
  const bridges = RUNNING_RECAP_BRIDGES[language] || RUNNING_RECAP_BRIDGES.en;
  const bridge = bridges[Math.floor(Math.random() * bridges.length)]
    .replace("{count}", String(previousStopTitles.length));

  // Name the last 2-3 stops
  const recentTitles = previousStopTitles.slice(-3);
  const titleList = recentTitles.length <= 2
    ? recentTitles.join(" and ")
    : `${recentTitles.slice(0, -1).join(", ")}, and ${recentTitles[recentTitles.length - 1]}`;

  const recalled = language === "en"
    ? `We saw ${titleList}.`
    : language === "es"
      ? `Vimos ${titleList}.`
      : `ראינו ${titleList}.`;

  return `${bridge} ${recalled}`;
}

// =============================================================================
// GENTLE TRANSITIONS
// =============================================================================

export const RELAXED_TRANSITIONS: Record<Language, string[]> = {
  en: [
    "Take your time. The next one is just a short walk from here.",
    "No rush at all. When you're ready, we'll head to the next piece.",
    "The next stop is nearby. Walk at whatever pace feels good.",
    "Whenever you're ready, follow me this way. It's close.",
    "Let's move gently to the next one. It's just around the corner.",
    "There's no hurry. The next piece is waiting for us right over there.",
    "Would you like to sit for a moment? Or shall we carry on? Either is fine.",
    "Ready? The next one is a short, easy walk. I'll go slowly.",
    "Let's drift over to the next one together. Nice and easy.",
    "Okay. When you're comfortable, let's move on.",
  ],
  es: [
    "Tómate tu tiempo. La siguiente está muy cerca.",
    "No hay prisa. Cuando estés listo, seguimos.",
    "La siguiente parada está cerca. Camina a tu ritmo.",
    "Cuando quieras, sígueme. Está cerquita.",
    "Vamos despacio al siguiente. Está a la vuelta.",
    "¿Te gustaría sentarte un momento? No hay prisa.",
  ],
  he: [
    "קח את הזמן. הבא ממש קרוב.",
    "אין לחץ בכלל. כשתהיה מוכן, נמשיך.",
    "התחנה הבאה קרובה. לך בקצב שנוח לך.",
    "כשנוח לך, בוא אחריי. זה ממש פה.",
    "בוא ניגש בנחת לבא. הוא ממש מעבר לפינה.",
    "רוצה לשבת רגע? אין בעיה בכלל.",
  ],
};

export function selectRelaxedTransition(language: Language, index: number): string {
  const pool = RELAXED_TRANSITIONS[language] || RELAXED_TRANSITIONS.en;
  return pool[index % pool.length];
}

// =============================================================================
// GENTLE CHECK-INS
// =============================================================================

export const RELAXED_CHECKINS: Record<Language, string[]> = {
  en: [
    "How are you doing? Would you like me to go over anything again?",
    "Are you comfortable? We can take a break whenever you like.",
    "Is the pace alright? I can slow down or repeat anything.",
    "Everything making sense? Just say the word and I'll explain again.",
    "Would you like to hear that one more time? No trouble at all.",
    "Doing alright? There's a bench nearby if you'd like to rest.",
    "Want me to repeat the main point? I'm happy to.",
    "Take a breath. There's no test at the end. We're just here to enjoy.",
  ],
  es: [
    "¿Cómo estás? ¿Te gustaría que repita algo?",
    "¿Estás cómodo? Podemos descansar cuando quieras.",
    "¿El ritmo está bien? Puedo ir más despacio.",
    "¿Todo claro? Solo dime y lo explico de nuevo.",
    "¿Quieres escuchar eso otra vez? No hay problema.",
  ],
  he: [
    "איך את/ה? רוצה שאחזור על משהו?",
    "נוח לך? אפשר לעצור כשתרצה.",
    "הקצב בסדר? אני יכול להאט.",
    "הכל ברור? רק תגיד ואני אסביר שוב.",
    "רוצה לשמוע את זה שוב? בכיף.",
    "רוצה לשבת? יש ספסל ממש פה.",
  ],
};

export function selectRelaxedCheckIn(language: Language, index: number): string {
  const pool = RELAXED_CHECKINS[language] || RELAXED_CHECKINS.en;
  return pool[index % pool.length];
}

// =============================================================================
// RELAXED WELCOME & CLOSING
// =============================================================================

export function buildRelaxedWelcome(
  museumName: string,
  stopCount: number,
  durationMinutes: number,
  language: Language,
): string {
  const welcomes: Record<Language, string> = {
    en: `Welcome to ${museumName}. We're going to take our time today. There's no rush at all. We'll look at ${stopCount} beautiful things together. It should take about ${durationMinutes} minutes, but there's no clock. If you want to stop, rest, or hear something again — just say so. I'm here for you. Let's begin whenever you're ready.`,
    es: `Bienvenido a ${museumName}. Hoy vamos con calma. No hay prisa. Veremos ${stopCount} cosas hermosas juntos. Debería tomar unos ${durationMinutes} minutos, pero no hay reloj. Si quieres parar, descansar o escuchar algo otra vez — solo dímelo. Estoy aquí para ti. Empezamos cuando quieras.`,
    he: `ברוכים הבאים ל${museumName}. היום הולכים לאט. אין לחץ בכלל. נסתכל על ${stopCount} דברים יפים ביחד. זה אמור לקחת בערך ${durationMinutes} דקות, אבל אין שעון. אם תרצו לעצור, לנוח, או לשמוע משהו שוב — פשוט תגידו. אני כאן בשבילכם. מתחילים כשנוח לכם.`,
  };
  return welcomes[language] || welcomes.en;
}

export function buildRelaxedClosing(language: Language): string {
  const closings: Record<Language, string> = {
    en: "And that's our tour. We took our time, and I hope it was enjoyable. Remember — you can always come back and see these pieces again. They're not going anywhere, and neither are the feelings they gave you today. Thank you for walking with me. It was a real pleasure.",
    es: "Y ese es nuestro recorrido. Nos tomamos nuestro tiempo, y espero que haya sido agradable. Recuerda — siempre puedes volver a ver estas piezas. No van a ningún lado, y tampoco las emociones que te dieron hoy. Gracias por caminar conmigo. Fue un verdadero placer.",
    he: "וזה הסיור שלנו. לקחנו את הזמן, ואני מקווה שנהנית. תזכור — תמיד אפשר לחזור ולראות את היצירות האלה שוב. הן לא הולכות לשום מקום, וגם לא הרגשות שהן נתנו לך היום. תודה שהלכת איתי. היה לי תענוג אמיתי.",
  };
  return closings[language] || closings.en;
}

// =============================================================================
// RELAXED Q&A
// =============================================================================

export const RELAXED_QA_ACKS: Record<Language, string[]> = {
  en: [
    "That's a lovely question. Let me explain simply.",
    "Good question. Let me answer that clearly.",
    "I'm glad you asked. Here's the simple answer.",
    "Of course. Let me go over that for you.",
    "No problem. Let me explain that again.",
  ],
  es: [
    "Buena pregunta. Déjame explicar con calma.",
    "Me alegra que preguntes. Aquí va la respuesta sencilla.",
    "Claro. Déjame repasar eso para ti.",
  ],
  he: [
    "שאלה יפה. בוא אסביר בפשטות.",
    "שאלה טובה. הנה תשובה ברורה.",
    "שמח שאת/ה שואל/ת. בוא נעבור על זה.",
  ],
};

export const RELAXED_NARRATIVE_RETURNS: Record<Language, string[]> = {
  en: [
    "Alright. Let's carry on at our own pace.",
    "Good. Now, back to where we were.",
    "Okay. Let's gently continue.",
    "No rush. Let's pick up where we left off.",
  ],
  es: [
    "Bien. Sigamos a nuestro ritmo.",
    "De acuerdo. Volvamos a donde estábamos.",
    "Sin prisa. Continuemos.",
  ],
  he: [
    "טוב. בואו נמשיך בקצב שלנו.",
    "בסדר. חזרה למקום שהיינו.",
    "אין לחץ. בואו נמשיך.",
  ],
};

export function selectRelaxedQAAck(language: Language): string {
  const pool = RELAXED_QA_ACKS[language] || RELAXED_QA_ACKS.en;
  return pool[Math.floor(Math.random() * pool.length)];
}

export function selectRelaxedNarrativeReturn(language: Language): string {
  const pool = RELAXED_NARRATIVE_RETURNS[language] || RELAXED_NARRATIVE_RETURNS.en;
  return pool[Math.floor(Math.random() * pool.length)];
}

// =============================================================================
// GENTLE REPETITION MARKERS
// =============================================================================

/**
 * Key-point repetition markers. These are phrases the guide uses to
 * gently restate the main idea in different words — reinforcing
 * comprehension without sounding condescending.
 */
export const REPETITION_MARKERS: Record<Language, string[]> = {
  en: [
    "In other words,",
    "Put simply,",
    "What that really means is,",
    "Another way to think about it:",
    "The simple version:",
    "Basically,",
    "So really,",
  ],
  es: [
    "En otras palabras,",
    "Dicho de forma sencilla,",
    "Lo que eso realmente significa es,",
    "Básicamente,",
  ],
  he: [
    "במילים אחרות,",
    "בפשטות,",
    "מה שזה באמת אומר,",
    "בעצם,",
  ],
};

export function selectRepetitionMarker(language: Language): string {
  const pool = REPETITION_MARKERS[language] || REPETITION_MARKERS.en;
  return pool[Math.floor(Math.random() * pool.length)];
}

// =============================================================================
// RELAXED PACING WORD LIMITS
// =============================================================================

/**
 * Relaxed mode word limits per pacing phase.
 * Not shorter (as in speed mode) but optimised for clarity:
 * fewer words per sentence, more sentences per stop, longer pauses.
 */
export const RELAXED_WORD_LIMITS = {
  opening: { min: 40, max: 100 },
  middle:  { min: 80, max: 160 },
  closing: { min: 60, max: 120 },
} as const;

/**
 * Target Flesch-Kincaid grade for ALL stops in relaxed mode.
 * Standard mode only enforces grade ≤ 8 for opening stops.
 * Relaxed mode enforces grade ≤ 6 everywhere.
 */
export const RELAXED_MAX_FK_GRADE = 6;
