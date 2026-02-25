/**
 * =============================================================================
 * PREDICTION PROMPT — "What do you think happens next?"
 * =============================================================================
 *
 * Before revealing a surprising fact about an artwork or artist, the guide
 * asks visitors to PREDICT what happened. This creates anticipation and
 * makes the reveal more impactful.
 *
 * Flow:
 *   1. Guide sets up the question ("Before I tell you...")
 *   2. Brief pause (5 seconds) for thinking
 *   3. Reveal with a satisfying payoff ("Actually, they...")
 *   4. Bridge that connects the surprise to the artwork
 */

import type { Language, FullLanguageRecord } from "../i18n/languages";
import { langRecord, getLocalizedTemplate } from "../i18n/languages";

// =============================================================================
// TYPES
// =============================================================================

export interface PredictionPrompt {
  id: string;
  /** The setup that asks for a prediction */
  setup: string;
  /** Pause duration for thinking (seconds) */
  pauseDurationSec: number;
  /** The surprising reveal */
  reveal: string;
  /** Bridge back to the artwork after the reveal */
  bridge: string;
  /** Full spoken text (setup + reveal + bridge) */
  fullSpokenSequence: string;
}

export interface PredictionResult {
  promptId: string;
  stopIndex: number;
  /** Whether the visitor engaged (waited for the reveal) */
  engaged: boolean;
  timestamp: number;
}

// =============================================================================
// SETUP TEMPLATES
// =============================================================================

const PREDICTION_SETUPS: FullLanguageRecord<string[]> = langRecord({
  en: [
    "Before I tell you — what do you think this artist did NEXT in their career?",
    "Here's the question. Given everything you see in this piece... what do you think happened after this was finished?",
    "I'm going to pause here. Look at this piece. What do you think the artist's life was like when they made this?",
    "Don't look at the label. What do you think this piece is ABOUT? Take five seconds.",
    "Here's a question most guides won't ask. What do you think happened to this piece between then and now?",
    "Before I reveal the story — look at the details. What do you think was going on in the world when this was created?",
  ],
  es: [
    "Antes de que les diga — ¿qué creen que hizo este artista DESPUÉS en su carrera?",
    "La pregunta es. Dado todo lo que ven en esta pieza... ¿qué creen que pasó después de que se terminó?",
    "Voy a hacer una pausa. Miren esta pieza. ¿Cómo creen que era la vida del artista cuando la hizo?",
    "No miren la etiqueta. ¿De qué creen que trata esta pieza? Cinco segundos.",
    "Una pregunta que la mayoría de los guías no hacen. ¿Qué creen que le pasó a esta pieza desde entonces?",
    "Antes de revelar la historia — miren los detalles. ¿Qué creen que pasaba en el mundo cuando se creó?",
  ],
  he: [
    "לפני שאני מספר — מה לדעתכם האמן עשה אחר כך בקריירה שלו?",
    "הנה השאלה. בהתחשב בכל מה שאתם רואים ביצירה... מה לדעתכם קרה אחרי שהיא הושלמה?",
    "אני עוצר כאן. תסתכלו על היצירה. מה לדעתכם היה מצב חייו של האמן כשיצר את זה?",
    "אל תסתכלו על השלט. על מה לדעתכם היצירה? קחו חמש שניות.",
    "הנה שאלה שרוב המדריכים לא שואלים. מה לדעתכם קרה ליצירה מאז ועד היום?",
    "לפני שאני חושף את הסיפור — תסתכלו על הפרטים. מה לדעתכם קרה בעולם כשזה נוצר?",
  ],
});

const REVEAL_OPENERS: FullLanguageRecord<string[]> = langRecord({
  en: [
    "Actually...",
    "Here's the surprise...",
    "The real story is more interesting than you'd guess...",
    "Ready? Because this is the part nobody expects...",
    "The truth? It's better than fiction...",
  ],
  es: [
    "En realidad...",
    "Aquí viene la sorpresa...",
    "La historia real es más interesante de lo que adivinarían...",
    "¿Listos? Porque esta es la parte que nadie espera...",
    "¿La verdad? Es mejor que la ficción...",
  ],
  he: [
    "למעשה...",
    "הנה ההפתעה...",
    "הסיפור האמיתי יותר מעניין ממה שהייתם מנחשים...",
    "מוכנים? כי זה החלק שאף אחד לא מצפה לו...",
    "האמת? היא טובה יותר מבדיון...",
  ],
});

const BRIDGES: FullLanguageRecord<string[]> = langRecord({
  en: [
    "And when you look at this piece knowing that... it changes everything, doesn't it?",
    "Now look at this piece again with that context. See it differently?",
    "That story is in every brushstroke, if you know where to look.",
    "And that's exactly why this piece matters. Not just what it shows — but what it carries.",
  ],
  es: [
    "Y cuando miran esta pieza sabiendo eso... lo cambia todo, ¿no?",
    "Ahora miren esta pieza otra vez con ese contexto. ¿La ven diferente?",
    "Esa historia está en cada pincelada, si saben dónde mirar.",
    "Y por eso esta pieza importa. No solo por lo que muestra — sino por lo que carga.",
  ],
  he: [
    "וכשמסתכלים על היצירה בידיעה הזו... זה משנה הכל, נכון?",
    "עכשיו תסתכלו על היצירה שוב עם ההקשר הזה. רואים אותה אחרת?",
    "הסיפור הזה בכל משיכת מכחול, אם יודעים היכן לחפש.",
    "ובדיוק בגלל זה היצירה חשובה. לא רק מה שהיא מראה — אלא מה שהיא נושאת.",
  ],
});

// =============================================================================
// PUBLIC API
// =============================================================================

export function generatePredictionPrompt(
  stopIndex: number,
  revealFact: string,
  language: Language,
): PredictionPrompt {
  const setups = PREDICTION_SETUPS[language] ?? PREDICTION_SETUPS.en;
  const openers = REVEAL_OPENERS[language] ?? REVEAL_OPENERS.en;
  const bridges = BRIDGES[language] ?? BRIDGES.en;

  const setup = setups[stopIndex % setups.length];
  const opener = openers[stopIndex % openers.length];
  const bridge = bridges[stopIndex % bridges.length];
  const reveal = `${opener} ${revealFact}`;

  return {
    id: `prediction-${stopIndex}`,
    setup,
    pauseDurationSec: 5,
    reveal,
    bridge,
    fullSpokenSequence: `${setup} ... ${reveal} ${bridge}`,
  };
}
