/**
 * Per-stop Reflections & Narrative Act Builder
 * Split from tour-scriptwriter.ts lines 1734-1868.
 */

import type { Language, FullLanguageRecord } from "../i18n/languages";
import { langRecord, getLocalizedTemplate } from "../i18n/languages";
import type { NarrativePhase } from "../narrative-first-builder";

export interface NarrativeAct {
  plainText: string;
  ssml: string;
}

export function buildAct(plain: string, ssml: string): NarrativeAct {
  return { plainText: plain, ssml };
}

export const STOP_REFLECTIONS: FullLanguageRecord<Record<NarrativePhase, string[]>> = langRecord({
  en: {
    orientation: [
      "That's our starting point. It'll look different once you've seen what comes next.",
      "Simple beginning. That's intentional. We'll build from here.",
      "Good place to start. There's a reason I picked this one first.",
      "Tuck that observation away. You'll want it later when things get interesting.",
      "First impressions matter here. Remember what caught your eye — we'll come back to it.",
    ],
    rising: [
      "Notice a pattern forming? That's not accidental.",
      "We're deeper in now. The connections between stops are getting harder to ignore.",
      "This is where the tour gets interesting. The easy answers stop working.",
      "The earlier stops gave us a foundation. Now the questions start to push against it.",
      "See how this one echoes what we saw earlier? That rhyme matters.",
    ],
    // NOTE (EMOTIONAL CALIBRATION): Climax reflections must NOT announce
    // their own importance. The prosody shift + the content do the work.
    // These should land *after* the stop, as quiet acknowledgment, not fanfare.
    climax: [
      "This is where the earlier stops start to rhyme. You'll hear it.",
      "The threads come together here — not because I arranged it, but because the artists were asking the same questions.",
      "If one piece on this tour sits with you longer than the others — pay attention to that.",
      "Stay here a moment. Not for the tour — for yourself.",
      "This one changes depending on what you've already seen. That's the point of the order.",
    ],
    reflection: [
      "We started in one place and ended up somewhere different. That shift — that's what walking through a museum does.",
      "Not everything we saw has easy answers. That's usually a sign the art is doing its job.",
      "The pieces talk to each other, if you let them. What we just saw recolors the earlier stops.",
      "Take the questions with you, not the dates. The ones without clean answers tend to last.",
      "Museums are arguments, not archives. What we walked through was one possible reading.",
    ],
  },
  es: {
    orientation: [
      "Guarda ese pensamiento. Significará más al final.",
      "Conserva esa sensación. Vamos a construir sobre ella.",
      "Aquí empieza nuestra historia. Todo lo demás crece desde aquí.",
      "Recuerda este momento. Lo verás de otra manera después.",
    ],
    rising: [
      "Deja que eso se asiente un momento.",
      "Hay un hilo que se forma. ¿Lo sientes?",
      "Algo está construyéndose aquí. Quédate conmigo.",
      "Nos acercamos al corazón del asunto.",
    ],
    climax: [
      "Este es el corazón. Déjalo llegar.",
      "Siente el peso de lo que acabamos de ver.",
      "A veces lo más poderoso es simplemente estar aquí.",
      "Sin palabras. Solo siéntelo.",
    ],
    reflection: [
      "Esto no es solo historia. Somos nosotros.",
      "Lo que sientes ahora — ese es el punto.",
      "Llévate esto contigo. No los datos. El sentimiento.",
      "La historia no termina aquí. Ahora eres parte de ella.",
    ],
  },
  he: {
    orientation: [
      "תזכור את זה. זה יהיה משמעותי יותר בסוף.",
      "שמור על התחושה הזו. נבנה עליה.",
      "כאן מתחיל הסיפור שלנו. הכל גדל מפה.",
      "זכור את הרגע הזה. תראה אותו אחרת אחר כך.",
    ],
    rising: [
      "תן לזה לשקוע לרגע.",
      "יש חוט שנוצר. מרגיש אותו?",
      "משהו נבנה כאן. תישאר איתי.",
      "אנחנו מתקרבים ללב העניין.",
    ],
    climax: [
      "זה הלב של זה. תן לזה לנחות.",
      "תרגיש את המשקל של מה שזה עתה ראינו.",
      "לפעמים הדבר החזק ביותר הוא פשוט לעמוד כאן.",
      "בלי מילים. פשוט תהיה עם זה.",
    ],
    reflection: [
      "זה לא רק היסטוריה. זה אנחנו.",
      "מה שאתה מרגיש עכשיו — זו הנקודה.",
      "קח את זה איתך. לא את העובדות. את התחושה.",
      "הסיפור לא נגמר כאן. עכשיו אתה חלק ממנו.",
    ],
  },
});

/**
 * Pick a reflection for a stop, ensuring no repeats within a tour.
 * The caller should track used indices between stops.
 */
export function pickStopReflection(
  phase: NarrativePhase,
  language: Language,
): string {
  const pool = STOP_REFLECTIONS[language]?.[phase] || STOP_REFLECTIONS.en[phase];
  return pool[Math.floor(Math.random() * pool.length)];
}
