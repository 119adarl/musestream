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

import type { Language, FullLanguageRecord } from "./i18n/languages";
import { langRecord, getLocalizedTemplate } from "./i18n/languages";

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
    // We search for clause boundaries near the middle and validate both halves.
    const clausePatterns: RegExp[] = [
      // Best: comma + conjunction
      /,\s+(?:and|but|or|which|where|when|while|because|although|so|yet)\s/gi,
      // Good: comma + relative pronoun / adverb
      /,\s+(?:who|that|since|after|before|as|if)\s/gi,
      // Okay: standalone conjunction with surrounding space
      /\s+(?:and|but|or|while|because|so)\s+/gi,
      // Also okay: dash, semicolon, or colon
      /\s+—\s+/g,
      /;\s+/g,
      /:\s+/g,
      // Last resort: any comma
      /,\s+/g,
    ];

    let split = false;
    const midPoint = sentence.length / 2;

    for (const pattern of clausePatterns) {
      // Find ALL matches and pick the one closest to the middle
      let bestMatch: { index: number; length: number } | null = null;
      let bestDist = Infinity;
      let m: RegExpExecArray | null;
      // Reset lastIndex for global regex
      pattern.lastIndex = 0;
      while ((m = pattern.exec(sentence)) !== null) {
        const dist = Math.abs(m.index - midPoint);
        if (dist < bestDist) {
          bestDist = dist;
          bestMatch = { index: m.index, length: m[0].length };
        }
      }

      if (!bestMatch) continue;
      // Only accept splits reasonably near the middle (within 60%)
      if (bestDist > midPoint * 0.7) continue;

      const breakEnd = bestMatch.index + bestMatch.length;
      let first = sentence.slice(0, bestMatch.index).trim();
      let second = sentence.slice(breakEnd).trim();

      // Clean up: remove trailing conjunctions/commas from first part
      // Use word boundary (\b) to avoid stripping "and" from inside words like "stand"
      first = first.replace(/\s*(?:,|\band\b|\bbut\b|\bor\b)\s*$/i, "").trim();
      // Add period to first part
      if (!/[.!?]$/.test(first)) first += ".";
      // Capitalize second part
      if (second.length > 0) {
        second = second.charAt(0).toUpperCase() + second.slice(1);
      }

      // Ensure both parts are substantial — min 5 words each
      const firstWords = first.split(/\s+/).filter(w => w.length > 0).length;
      const secondWords = second.split(/\s+/).filter(w => w.length > 0).length;
      if (firstWords >= 5 && secondWords >= 5) {
        result.push(first);
        result.push(second);
        split = true;
        break;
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

const RECAP_BRIDGES: FullLanguageRecord<string[]> = langRecord({
  en: [
    "So, to sum up what we just saw:",
    "Let me just go over that again, simply:",
    "In other words:",
    "The main thing here is:",
    "What I really wanted you to see is:",
    "Just to make sure that was clear:",
    "The key thing about this piece:",
    "So the simple version is:",
    "Let me say that one more time:",
    "The most important thing to remember is:",
    "If you take one thing from this, it's:",
    "Here's what that was really about:",
  ],
  es: [
    "Entonces, para resumir lo que acabamos de ver:",
    "Déjame repetir eso de forma sencilla:",
    "En otras palabras:",
    "Lo principal aquí es:",
    "Lo que realmente quería que vieras es:",
    "Solo para asegurarme de que quedó claro:",
    "Lo más importante de esta pieza:",
    "Dicho de manera más simple:",
    "Déjame decirlo una vez más:",
    "Lo más importante para recordar es:",
    "Si te llevas una sola cosa de esto, es:",
    "De eso se trataba realmente:",
  ],
  he: [
    "אז, לסכם מה שראינו:",
    "בואו נחזור על זה בפשטות:",
    "במילים אחרות:",
    "הדבר העיקרי כאן:",
    "מה שבאמת רציתי שתראה:",
  ],
});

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

const RUNNING_RECAP_BRIDGES: FullLanguageRecord<string[]> = langRecord({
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
    "Un recordatorio suave de nuestro camino hasta ahora.",
  ],
  he: [
    "עד כה, ראינו {count} דברים.",
    "בואו אזכיר לכם מה ראינו.",
    "לפני שנמשיך — הנה איפה אנחנו.",
  ],
});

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

  // Name the last 2-3 stops — use language-appropriate conjunctions
  const recentTitles = previousStopTitles.slice(-3);
  const conjunction = language === "es" ? " y " : language === "he" ? " ו" : " and ";
  const titleList = recentTitles.length <= 2
    ? recentTitles.join(conjunction)
    : `${recentTitles.slice(0, -1).join(", ")}${language === "es" ? ", y " : language === "he" ? ", ו" : ", and "}${recentTitles[recentTitles.length - 1]}`;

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

export const RELAXED_TRANSITIONS: FullLanguageRecord<string[]> = langRecord({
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
    "I'll wait for you. Take all the time you need.",
    "How are your legs? We can rest here, or we can walk slowly to the next one.",
    "The next one is just over there. See where I'm pointing? Just a few steps.",
    "There's a bench on the way. Want to sit? Or shall we keep going?",
  ],
  es: [
    "Tómate tu tiempo. La siguiente está muy cerca.",
    "No hay prisa. Cuando estés listo, seguimos.",
    "La siguiente parada está cerca. Camina a tu ritmo.",
    "Cuando quieras, sígueme. Está cerquita.",
    "Vamos despacio al siguiente. Está a la vuelta.",
    "¿Te gustaría sentarte un momento? No hay prisa.",
    "No hay apuro ninguno. La siguiente pieza nos espera justo ahí.",
    "¿Listo? La siguiente queda cerquita. Voy a tu paso.",
    "Vamos juntos, con calma. No queda lejos.",
    "Bien. Cuando te sientas cómodo, seguimos adelante.",
    "Te espero. Tómate todo el tiempo que necesites.",
    "¿Cómo van las piernas? Podemos descansar aquí o caminar despacio.",
    "La siguiente está ahí. ¿Ves donde señalo? Solo unos pasitos.",
    "Hay una banca en el camino. ¿Quieres sentarte? ¿O seguimos?",
  ],
  he: [
    "קח את הזמן. הבא ממש קרוב.",
    "אין לחץ בכלל. כשתהיה מוכן, נמשיך.",
    "התחנה הבאה קרובה. לך בקצב שנוח לך.",
    "כשנוח לך, בוא אחריי. זה ממש פה.",
    "בוא ניגש בנחת לבא. הוא ממש מעבר לפינה.",
    "רוצה לשבת רגע? אין בעיה בכלל.",
  ],
});

export function selectRelaxedTransition(language: Language, index: number): string {
  const pool = RELAXED_TRANSITIONS[language] || RELAXED_TRANSITIONS.en;
  return pool[index % pool.length];
}

// =============================================================================
// GENTLE CHECK-INS
// =============================================================================

export const RELAXED_CHECKINS: FullLanguageRecord<string[]> = langRecord({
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
    "Hay una banca cerca si necesitas sentarte.",
    "¿Quieres que repita lo más importante? Con gusto.",
    "Respira tranquilo. No hay examen al final. Solo estamos disfrutando.",
    "Dime si voy muy rápido. Puedo repetirlo.",
    "¿Quieres que repase el punto principal una vez más?",
    "¿Cómo van las piernas? ¿Necesitas un descanso? Hay tiempo de sobra.",
    "¿Sigues conmigo? Solo asiente y seguimos.",
  ],
  he: [
    "איך את/ה? רוצה שאחזור על משהו?",
    "נוח לך? אפשר לעצור כשתרצה.",
    "הקצב בסדר? אני יכול להאט.",
    "הכל ברור? רק תגיד ואני אסביר שוב.",
    "רוצה לשמוע את זה שוב? בכיף.",
    "רוצה לשבת? יש ספסל ממש פה.",
  ],
});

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
  const welcomes: FullLanguageRecord<string> = langRecord({
    en: `Welcome to ${museumName}. I'm your guide today. We're going to take our time. There's no rush at all. We'll look at just ${stopCount} things together — nice and easy. It should take about ${durationMinutes} minutes. But really, there's no clock. We go at your pace. If you need to stop and rest, just say so. If you want me to repeat something, that's fine too. If something isn't clear, tell me and I'll explain it differently. I'm here for you. Let's begin whenever you're ready.`,
    es: `Bienvenido ${museumName.match(/^[Ee]l\s/) ? "al" : "a"} ${museumName.replace(/^[Ee]l\s/, "")}. Soy tu guía hoy. Vamos con calma. No hay prisa. Veremos solo ${stopCount} cosas juntos — con calma. Debería tomar unos ${durationMinutes} minutos. Pero no hay reloj. Vamos a tu ritmo. Si necesitas parar y descansar, solo dime. Si quieres que repita algo, no hay problema. Si algo no queda claro, dime y lo explico de otra forma. Estoy aquí para ti. Empezamos cuando quieras.`,
    he: `ברוכים הבאים ל${museumName}. אני המדריך שלכם היום. הולכים לאט. אין לחץ בכלל. נסתכל על ${stopCount} דברים ביחד — בנחת. זה אמור לקחת בערך ${durationMinutes} דקות. אבל אין שעון. הולכים בקצב שלכם. אם תרצו לעצור ולנוח, רק תגידו. אם תרצו שאחזור על משהו, אין בעיה. אם משהו לא ברור, ספרו לי ואני אסביר אחרת. אני כאן בשבילכם. מתחילים כשנוח לכם.`,
  });
  return welcomes[language] || welcomes.en;
}

export function buildRelaxedClosing(language: Language): string {
  const closings: FullLanguageRecord<string> = langRecord({
    en: "And that's our tour. We did it. We took our time. We went slowly. And I hope it felt comfortable. Let me just say: every single thing we looked at today is still here. You can come back and see them again. They're not going anywhere. And you don't need to remember everything. The feelings you had — that's what matters. Thank you for walking with me today. It was a real pleasure. Take care of yourself.",
    es: "Y ese es nuestro recorrido. Lo hicimos. Fuimos despacio. Y espero que haya sido cómodo. Solo quiero decir: todo lo que vimos hoy sigue aquí. Puedes volver a verlo. No va a ningún lado. Y no necesitas recordar todo. Los sentimientos que tuviste — eso es lo que importa. Gracias por caminar conmigo. Fue un verdadero placer. Cuídate.",
    he: "וזה הסיור שלנו. עשינו את זה. הלכנו לאט. ואני מקווה שהיה נוח. רק רציתי להגיד: כל מה שראינו היום עדיין כאן. תמיד אפשר לחזור. הם לא הולכים לשום מקום. ולא צריך לזכור הכל. הרגשות שהיו לך — זה מה שחשוב. תודה שהלכת איתי היום. היה לי תענוג אמיתי. תשמור על עצמך.",
  });
  return closings[language] || closings.en;
}

// =============================================================================
// RELAXED Q&A
// =============================================================================

export const RELAXED_QA_ACKS: FullLanguageRecord<string[]> = langRecord({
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
    "Buena pregunta. Sin problema.",
    "Qué buena pregunta. Voy a explicarlo despacio.",
  ],
  he: [
    "שאלה יפה. בוא אסביר בפשטות.",
    "שאלה טובה. הנה תשובה ברורה.",
    "שמח שאת/ה שואל/ת. בוא נעבור על זה.",
  ],
});

export const RELAXED_NARRATIVE_RETURNS: FullLanguageRecord<string[]> = langRecord({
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
    "Espero que eso haya ayudado. Sin apuro.",
  ],
  he: [
    "טוב. בואו נמשיך בקצב שלנו.",
    "בסדר. חזרה למקום שהיינו.",
    "אין לחץ. בואו נמשיך.",
  ],
});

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
export const REPETITION_MARKERS: FullLanguageRecord<string[]> = langRecord({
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
    "Otra forma de pensarlo:",
    "La versión simple:",
    "O sea que en realidad,",
  ],
  he: [
    "במילים אחרות,",
    "בפשטות,",
    "מה שזה באמת אומר,",
    "בעצם,",
  ],
});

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

// =============================================================================
// CROSS-STOP REPETITION — Reference the previous stop's key idea
// =============================================================================

const CROSS_STOP_BRIDGES: FullLanguageRecord<string[]> = langRecord({
  en: [
    "Remember what we said about {prev}? Good. Now let's look at something different.",
    "So we just talked about {prev}. This next one is different, but just as interesting.",
    "You'll remember we looked at {prev}. Keep that in mind — this one connects to it.",
    "Before we start, recall what we said about {prev}. Now, here's something new.",
    "The last thing we saw was about {prev}. This one tells a different story.",
    "Coming from {prev}, let's see what this one shows us.",
  ],
  es: [
    "¿Recuerdas lo que dijimos sobre {prev}? Bien. Ahora veamos algo diferente.",
    "Acabamos de hablar de {prev}. Este es diferente, pero igual de interesante.",
    "Recuerda que vimos {prev}. Tenlo en mente — este se conecta.",
    "Antes de empezar, recuerda lo que dijimos sobre {prev}. Ahora, aquí hay algo nuevo.",
    "Lo último que vimos fue sobre {prev}. Este cuenta otra historia.",
    "Viniendo de {prev}, veamos qué nos muestra este.",
  ],
  he: [
    "זוכר/ת מה שאמרנו על {prev}? טוב. עכשיו בואו נראה משהו אחר.",
    "דיברנו על {prev}. הבא שונה, אבל לא פחות מעניין.",
    "תזכור/י שראינו {prev}. עכשיו, הנה משהו חדש.",
  ],
});

/**
 * Generate a cross-stop bridge that references the previous stop's key idea.
 * This gives the slow-walking visitor a familiar anchor before new content.
 */
export function generateCrossStopBridge(
  previousMainIdea: string,
  language: Language,
  stopIndex: number,
): string {
  const pool = CROSS_STOP_BRIDGES[language] || CROSS_STOP_BRIDGES.en;
  const template = pool[stopIndex % pool.length];

  // Shorten the previous idea to max 10 words, but cut at a natural boundary
  const words = previousMainIdea.split(/\s+/);
  let shortPrev: string;
  if (words.length <= 10) {
    shortPrev = previousMainIdea;
  } else {
    // Find a natural cut point: after a content word, not after a preposition/article
    const stopWords = new Set(["the", "a", "an", "of", "in", "at", "by", "to", "for", "with", "from", "on", "and", "or", "but", "about", "how", "that", "this", "was", "is"]);
    let cutAt = 10;
    for (let j = 9; j >= 6; j--) {
      if (!stopWords.has(words[j].toLowerCase().replace(/[.,;!?]$/, ""))) {
        cutAt = j + 1;
        break;
      }
    }
    shortPrev = words.slice(0, cutAt).join(" ");
  }

  return template.replace("{prev}", shortPrev.toLowerCase());
}

/**
 * SSML speech rate for relaxed mode.
 * 80% is noticeably calm without sounding artificially slow.
 * Was 85% — reduced after pacing audit for slow-walking visitors.
 */
export const RELAXED_SSML_RATE = "80%";

/**
 * SSML volume for relaxed mode — slightly below default, warm.
 */
export const RELAXED_SSML_VOLUME = "medium";

// =============================================================================
// BREATHING ROOM — Inject deliberate silence between ideas
// =============================================================================

/**
 * Insert gentle pauses between sentences in plain text.
 * For SSML, these become <break> tags. For plain text, they're marked
 * with the PAUSE_MARKER which the SSML enricher translates.
 *
 * Strategy:
 * - After every 2nd sentence: short pause (500ms)
 * - After a recap or re-statement: medium pause (800ms)
 * - Between major ideas: long pause (1200ms)
 */
export const PAUSE_MARKER_SHORT = "[PAUSE:500ms]";
export const PAUSE_MARKER_MEDIUM = "[PAUSE:800ms]";
export const PAUSE_MARKER_LONG = "[PAUSE:1200ms]";

/**
 * Inject breathing pauses between sentences.
 * Every 2 sentences get a short pause. After recap phrases, a medium pause.
 */
export function injectBreathingPauses(text: string): string {
  const sentences = text.split(/(?<=[.!?])\s+/);
  if (sentences.length <= 2) return text;

  const result: string[] = [];
  const recapPhrases = /so,?\s*to sum up|in other words|the main thing|what I really wanted|just to make sure|the key thing|the simple version|let me.*go over|put simply|basically|another way to think/i;

  for (let i = 0; i < sentences.length; i++) {
    result.push(sentences[i]);

    // After recap phrases: medium pause
    if (recapPhrases.test(sentences[i])) {
      result.push(PAUSE_MARKER_MEDIUM);
    }
    // Every 2nd sentence: short pause
    else if (i > 0 && i % 2 === 1 && i < sentences.length - 1) {
      result.push(PAUSE_MARKER_SHORT);
    }
  }

  return result.join(" ");
}

/**
 * Convert pause markers in plain text to SSML <break> tags.
 */
export function pauseMarkersToSSML(text: string): string {
  return text
    .replace(/\[PAUSE:500ms\]/g, '<break time="500ms"/>')
    .replace(/\[PAUSE:800ms\]/g, '<break time="800ms"/>')
    .replace(/\[PAUSE:1200ms\]/g, '<break time="1200ms"/>');
}

// =============================================================================
// PARAPHRASE REPETITION — Restate the key idea in different words
// =============================================================================

/**
 * Generate a paraphrase of the first sentence using a different phrasing.
 * This is NOT a recap (which summarises). This is re-statement —
 * the same idea expressed in simpler or different words, in the same stop.
 */
export function generateParaphraseRestatement(
  narrationText: string,
  language: Language,
): string {
  if (language !== "en") return "";

  // Extract the first complete sentence
  const firstSentenceMatch = narrationText.match(/^[^.!?]+[.!?]/);
  if (!firstSentenceMatch) return "";
  const firstSentence = firstSentenceMatch[0].replace(/[.!?]$/, "").trim();

  // If the sentence is already short (≤ 8 words), no need to re-state
  if (firstSentence.split(/\s+/).length <= 8) return "";

  const markers = REPETITION_MARKERS.en;
  const marker = markers[Math.floor(Math.random() * markers.length)];

  // Simplify the first sentence: drop prepositional phrases, keep subject + verb + core object
  const simplified = firstSentence
    .replace(/\b(?:which|that|who) [^,]+,?/gi, "")  // Drop relative clauses
    .replace(/\b(?:in|at|by|with|from|through|during|before|after) [\w\s]{3,20}(?=[,.]|$)/gi, "")  // Drop prepositional phrases
    .replace(/\s{2,}/g, " ")
    .trim();

  // Helper: ensure the restated text starts lowercase (the marker provides the capital)
  const lowercaseStart = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);

  // If simplification produced something meaningfully shorter, use it
  if (simplified.length < firstSentence.length * 0.8 && simplified.split(/\s+/).length >= 3) {
    return `${marker} ${lowercaseStart(simplified)}.`;
  }

  // Fallback: use the first 8 words
  const shortVersion = firstSentence.split(/\s+/).slice(0, 8).join(" ");
  return `${marker} ${lowercaseStart(shortVersion)}.`;
}

// =============================================================================
// ONE-MAIN-IDEA EXTRACTION — Ensure each stop has a clear takeaway
// =============================================================================

/**
 * Extract the single most important sentence from a narration.
 * Used to build the "main idea" that gets repeated.
 */
export function extractMainIdea(narrationText: string, _language: Language): string {
  const sentences = narrationText.split(/[.!?]\s+/).filter(s => s.trim().length > 5);
  if (sentences.length === 0) return narrationText.slice(0, 60);

  // Heuristic: the "main idea" is usually in the first 2 sentences.
  // Prefer sentences that contain meaning-words over factual detail.
  const meaningSignals = /\b(because|means|shows|reveals|tells us|important|matters|connects|story|why)\b/i;

  for (const s of sentences.slice(0, 3)) {
    if (meaningSignals.test(s)) {
      return s.replace(/[.!?]$/, "").trim();
    }
  }

  // Fallback: first sentence
  return sentences[0].replace(/[.!?]$/, "").trim();
}

// =============================================================================
// EXPANDED COMPLEX TERM LIST — Additional terms for thorough simplification
// =============================================================================

const ADDITIONAL_COMPLEX_TERMS: TermDefinition[] = [
  { pattern: /\battributed to\b/gi, replacement: "thought to be made by" },
  { pattern: /\battribution\b/gi, replacement: "deciding who made it" },
  { pattern: /\bretrospective\b/gi, replacement: "a look back at someone's work" },
  { pattern: /\bcontemporary art\b/gi, replacement: "art made today" },
  { pattern: /\bcontemporary\b/gi, replacement: "modern-day" },
  { pattern: /\bgenre painting\b/gi, replacement: "painting of everyday life" },
  { pattern: /\bgenre\b/gi, replacement: "type" },
  { pattern: /\bvernacular\b/gi, replacement: "local" },
  { pattern: /\bcorpus\b/gi, replacement: "collection of works" },
  { pattern: /\bcurated\b/gi, replacement: "chosen and arranged" },
  { pattern: /\bcurator\b/gi, replacement: "the person who looks after the collection" },
  { pattern: /\baesthetic\b/gi, replacement: "visual" },
  { pattern: /\baesthetics\b/gi, replacement: "ideas about beauty" },
  { pattern: /\bmedium\b/gi, replacement: "material" },
  { pattern: /\bmotif\b/gi, replacement: "repeated pattern" },
  { pattern: /\bperspective\b/gi, replacement: "way of showing depth" },
  { pattern: /\bforeshortening\b/gi, replacement: "making something look shorter to show depth" },
  { pattern: /\bvanishing point\b/gi, replacement: "the point where lines meet in the distance" },
  { pattern: /\bpentimento\b/gi, replacement: "a change the artist made that shows through" },
  { pattern: /\bunderdrawing\b/gi, replacement: "the sketch underneath the paint" },
  { pattern: /\bglaze\b/gi, replacement: "thin layer of colour" },
  { pattern: /\bgesso\b/gi, replacement: "white coating on the surface" },
  { pattern: /\bcanvas\b/gi, replacement: "cloth surface" },
  { pattern: /\bfigurative\b/gi, replacement: "showing real things" },
  { pattern: /\babstract\b/gi, replacement: "not showing real things" },
  { pattern: /\binstallation\b/gi, replacement: "artwork that fills a room" },
  { pattern: /\bsite-specific\b/gi, replacement: "made for this exact place" },
  { pattern: /\bephemeral\b/gi, replacement: "temporary" },
  { pattern: /\bmonumental\b/gi, replacement: "very large" },
  { pattern: /\bintimate\b/gi, replacement: "small and personal" },
  { pattern: /\bpigment\b/gi, replacement: "colour powder" },
  { pattern: /\bpalette\b/gi, replacement: "range of colours" },
  { pattern: /\bluminous\b/gi, replacement: "glowing" },
  { pattern: /\btranslucent\b/gi, replacement: "partly see-through" },
  { pattern: /\bopaque\b/gi, replacement: "solid, not see-through" },
  { pattern: /\bpatina\b/gi, replacement: "surface colour that comes with age" },
  { pattern: /\bgilded\b/gi, replacement: "covered in gold" },
  { pattern: /\bgilt\b/gi, replacement: "gold-covered" },
  { pattern: /\bencaustic\b/gi, replacement: "painting with hot wax" },
  { pattern: /\btempera\b/gi, replacement: "paint made with egg" },
  { pattern: /\bgouache\b/gi, replacement: "thick water paint" },
  { pattern: /\blithograph\b/gi, replacement: "print from a flat stone" },
  { pattern: /\betching\b/gi, replacement: "print made by scratching into metal" },
  { pattern: /\bwoodcut\b/gi, replacement: "print from carved wood" },
  { pattern: /\bacquisition\b/gi, replacement: "how the museum got it" },
];

/**
 * Extended vocabulary simplification — applies original + additional terms.
 */
export function simplifyVocabularyDeep(
  text: string,
  language: Language,
): { text: string; termsSimplified: string[] } {
  // First pass: original terms
  const firstPass = simplifyVocabulary(text, language);
  let result = firstPass.text;
  const termsSimplified = firstPass.termsSimplified;

  if (language !== "en") return { text: result, termsSimplified };

  // Second pass: additional terms
  for (const term of ADDITIONAL_COMPLEX_TERMS) {
    const freshRegex = new RegExp(term.pattern.source, term.pattern.flags);
    if (freshRegex.test(result)) {
      termsSimplified.push(term.pattern.source.replace(/\\b/g, "").replace(/[()]/g, ""));
      const replaceRegex = new RegExp(term.pattern.source, term.pattern.flags);
      result = result.replace(replaceRegex, term.replacement);
    }
  }

  // Fix sentence-initial lowercase
  result = result.replace(/(^|[.!?]\s+)([a-z])/g, (_, prefix, letter) => prefix + letter.toUpperCase());

  return { text: result, termsSimplified };
}

// =============================================================================
// RECURSIVE SENTENCE SPLITTING — for very long sentences
// =============================================================================

/**
 * Split sentences recursively — if a first split still leaves a long segment,
 * split again. Prevents 25+ word sentences from surviving.
 * Up to 3 passes, plus a hard-cap fallback for truly stubborn sentences.
 */
export function splitLongSentencesDeep(text: string, maxWords: number = 12): string {
  // Multi-pass splitting using the clause-aware splitter
  let result = text;
  for (let pass = 0; pass < 3; pass++) {
    const before = result;
    result = splitLongSentences(result, maxWords);
    if (result === before) break; // No further splits possible
  }

  // Hard fallback: any surviving sentence > maxWords+5 gets forcefully broken
  // at a word boundary, ensuring both halves are at least 4 words
  const sentences = result.split(/(?<=[.!?])\s+/);
  const final: string[] = [];
  for (const sentence of sentences) {
    const words = sentence.split(/\s+/);
    if (words.length > maxWords + 5) {
      // Find a conjunction or comma near the middle to split at
      let splitAt = -1;
      const mid = Math.floor(words.length / 2);
      // Search outward from midpoint for a conjunction
      for (let offset = 0; offset < mid; offset++) {
        for (const pos of [mid + offset, mid - offset]) {
          if (pos >= 4 && pos <= words.length - 4) {
            const word = words[pos].toLowerCase().replace(/[,;]/g, "");
            if (["and", "but", "or", "so", "which", "where", "because", "when", "while"].includes(word)) {
              splitAt = pos;
              break;
            }
          }
        }
        if (splitAt >= 0) break;
      }

      if (splitAt >= 0) {
        const first = words.slice(0, splitAt).join(" ").replace(/[,;]$/, "");
        const second = words.slice(splitAt).join(" ");
        final.push(first + ".");
        final.push(second.charAt(0).toUpperCase() + second.slice(1));
      } else {
        // No conjunction found — split at midpoint
        const first = words.slice(0, mid).join(" ").replace(/[,;]$/, "");
        const second = words.slice(mid).join(" ");
        final.push(first + ".");
        final.push(second.charAt(0).toUpperCase() + second.slice(1));
      }
    } else {
      final.push(sentence);
    }
  }

  return final.join(" ");
}

// =============================================================================
// MID-NARRATION CHECK-IN — Insert reassurance inside the narration
// =============================================================================

const MID_NARRATION_CHECKINS: FullLanguageRecord<string[]> = langRecord({
  en: [
    "Are you with me so far?",
    "Does that make sense?",
    "Want me to say that again?",
    "All clear? Good.",
    "Still with me? Great.",
    "Take a breath. No rush.",
    "Shall I slow down?",
    "Just checking — was that clear?",
    "Need me to repeat that?",
    "Comfortable? Good. Let me go on.",
  ],
  es: [
    "¿Me sigues hasta aquí?",
    "¿Tiene sentido?",
    "¿Quieres que lo repita?",
    "¿Todo claro? Bien.",
    "¿Sigues conmigo? Muy bien.",
    "Respira. Sin prisa.",
    "¿Quieres que vaya más despacio?",
    "Solo verifico — ¿quedó claro?",
    "¿Necesitas que lo repita?",
    "¿Cómodo? Bien. Sigo entonces.",
  ],
  he: [
    "את/ה איתי עד כאן?",
    "זה ברור?",
    "רוצה שאחזור על זה?",
    "הכל ברור? מצוין.",
  ],
});

/**
 * Insert a mid-narration check-in after the first main idea in a stop.
 * This gives the visitor a chance to ask for repetition before the guide
 * moves on to additional details.
 */
export function insertMidNarrationCheckIn(
  narrationText: string,
  language: Language,
  stopIndex: number,
): string {
  const pool = MID_NARRATION_CHECKINS[language] || MID_NARRATION_CHECKINS.en;
  const checkIn = pool[stopIndex % pool.length];

  // Find the end of the 2nd sentence (after the main idea)
  const sentenceEnds = [...narrationText.matchAll(/[.!?]\s+/g)];
  if (sentenceEnds.length >= 2) {
    const insertPos = (sentenceEnds[1].index ?? 0) + sentenceEnds[1][0].length;
    return (
      narrationText.slice(0, insertPos) +
      `${PAUSE_MARKER_SHORT} ${checkIn} ${PAUSE_MARKER_SHORT} ` +
      narrationText.slice(insertPos)
    );
  }

  // If only 1 sentence, append at end
  return `${narrationText} ${checkIn}`;
}
