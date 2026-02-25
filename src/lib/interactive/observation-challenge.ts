/**
 * =============================================================================
 * OBSERVATION CHALLENGE — "Can you find [specific detail]?"
 * =============================================================================
 *
 * Turns passive viewers into active detectives. The guide directs the
 * visitor to find a specific hidden detail in the artwork, with a
 * gentle countdown and a celebratory reveal.
 *
 * Flow:
 *   1. Guide challenges: "I want you to find something specific..."
 *   2. Directional hint: "Look at the bottom left corner..."
 *   3. Countdown timer (10 seconds) with gentle pulses
 *   4. Reveal + celebration: "See it? Most people never notice that."
 *   5. Why it matters: context that makes the detail significant
 */

import type { Language, FullLanguageRecord } from "../i18n/languages";
import { langRecord, getLocalizedTemplate } from "../i18n/languages";

// =============================================================================
// TYPES
// =============================================================================

export interface ObservationChallenge {
  id: string;
  /** The challenge setup (builds excitement) */
  challenge: string;
  /** Directional hint — where to look */
  hint: string;
  /** What they're looking for */
  targetDescription: string;
  /** Duration of the search countdown (seconds) */
  searchDurationSec: number;
  /** Celebration text if they find it */
  celebrationText: string;
  /** Comfort text if they didn't find it */
  comfortText: string;
  /** Why this detail matters (context) */
  significanceText: string;
  /** Full spoken text for the sequence */
  fullSpokenSequence: string;
}

export interface ObservationResult {
  challengeId: string;
  stopIndex: number;
  found: boolean | null;
  searchTimeSec: number;
  timestamp: number;
}

// =============================================================================
// CHALLENGE TEMPLATES
// =============================================================================

const CHALLENGE_SETUPS: FullLanguageRecord<string[]> = langRecord({
  en: [
    "I want you to find something specific. Most people walk right past this.",
    "Okay, detective mode. I'm going to challenge you to spot something.",
    "Here's a game. There's something hidden in plain sight here.",
    "I've got a challenge for you. There's a detail in this piece that changes its entire meaning.",
    "Let's test those eyes. I'll give you a clue and ten seconds.",
  ],
  es: [
    "Quiero que encuentren algo específico. La mayoría pasa de largo.",
    "Modo detective. Les voy a desafiar a encontrar algo.",
    "Un juego. Hay algo escondido a plena vista aquí.",
    "Tengo un desafío. Hay un detalle que cambia todo el significado.",
    "Probemos esos ojos. Les doy una pista y diez segundos.",
  ],
  he: [
    "אני רוצה שתמצאו משהו ספציפי. רוב האנשים עוברים ליד בלי לשים לב.",
    "מצב בלשי. אני הולך לאתגר אתכם למצוא משהו.",
    "הנה משחק. יש פה משהו מוסתר לעין.",
    "יש לי אתגר. יש פרט ביצירה שמשנה את כל המשמעות שלה.",
    "בואו נבדוק את העיניים. אני נותן רמז ועשר שניות.",
  ],
});

const HINT_TEMPLATES: FullLanguageRecord<string[]> = langRecord({
  en: [
    "Look at the {direction}. There's a {detail}. See it?",
    "Focus on the {direction}. Something there doesn't quite belong. Can you find it?",
    "Start at the {direction} and scan carefully. The {detail} is hiding there.",
    "The {direction} holds the key. Look for the {detail}.",
    "Zoom in mentally on the {direction}. The {detail} is waiting for you.",
  ],
  es: [
    "Miren en la {direction}. Hay un/a {detail}. ¿Lo ven?",
    "Enfóquense en la {direction}. Algo ahí no pertenece del todo. ¿Pueden encontrarlo?",
    "Empiecen por la {direction} y escaneen con cuidado. El/La {detail} se esconde ahí.",
    "La {direction} tiene la clave. Busquen el/la {detail}.",
    "Acérquense mentalmente a la {direction}. El/La {detail} los espera.",
  ],
  he: [
    "תסתכלו ב{direction}. יש שם {detail}. רואים?",
    "התמקדו ב{direction}. משהו שם לא ממש שייך. מצליחים למצוא?",
    "התחילו ב{direction} וסרקו בזהירות. ה{detail} מתחבא שם.",
    "ה{direction} מחזיק את המפתח. חפשו את ה{detail}.",
    "תתקרבו מנטלית ל{direction}. ה{detail} מחכה לכם.",
  ],
});

const CELEBRATIONS: FullLanguageRecord<string[]> = langRecord({
  en: [
    "You found it! Most people never notice that. You've got a great eye.",
    "There it is! Took you less time than most. I'm impressed.",
    "Spotted! Seriously, that's rare. Most visitors need me to point right at it.",
    "You got it. And now that you've seen it, you can't unsee it, right?",
    "Found it! That puts you in the top ten percent of observers here.",
  ],
  es: [
    "¡Lo encontraron! La mayoría nunca lo nota. Tienen buen ojo.",
    "¡Ahí está! Les tomó menos tiempo que a la mayoría. Impresionante.",
    "¡Encontrado! En serio, eso es raro. La mayoría necesita que señale directamente.",
    "Lo tienen. Y ahora que lo vieron, no pueden dejar de verlo, ¿verdad?",
    "¡Encontrado! Eso los pone en el diez por ciento superior de observadores aquí.",
  ],
  he: [
    "מצאתם! רוב האנשים אף פעם לא שמים לב לזה. יש לכם עין טובה.",
    "הנה זה! לקח לכם פחות זמן מרוב האנשים. אני מתרשם.",
    "נמצא! ברצינות, זה נדיר. רוב המבקרים צריכים שאצביע ישירות.",
    "תפסתם. ועכשיו שראיתם את זה, אי אפשר לא לראות, נכון?",
    "נמצא! זה שם אתכם בעשרת האחוזים העליונים של הצופים כאן.",
  ],
});

const COMFORTS: FullLanguageRecord<string[]> = langRecord({
  en: [
    "Don't worry — this one's tricky. Here, let me show you...",
    "Hard to spot, right? That's exactly the point. Here it is...",
    "No? That's okay. Even experienced art lovers miss this one. Look here...",
    "It's subtle. The artist wanted it that way. Let me point it out...",
  ],
  es: [
    "No se preocupen — este es difícil. Déjenme mostrárselo...",
    "Difícil de ver, ¿no? Ese es exactamente el punto. Aquí está...",
    "¿No? Está bien. Hasta los amantes del arte experimentados lo pasan por alto. Miren aquí...",
    "Es sutil. El artista lo quiso así. Déjenme señalarlo...",
  ],
  he: [
    "אל תדאגו — זה מסובך. הנה, תנו לי להראות...",
    "קשה לראות, נכון? זו בדיוק הנקודה. הנה זה...",
    "לא? זה בסדר. גם חובבי אמנות מנוסים מפספסים את זה. תסתכלו פה...",
    "זה עדין. האמן רצה את זה ככה. תנו לי להצביע...",
  ],
});

// =============================================================================
// PUBLIC API
// =============================================================================

export function generateObservationChallenge(
  stopIndex: number,
  direction: string,
  detail: string,
  significance: string,
  language: Language,
): ObservationChallenge {
  const challenges = CHALLENGE_SETUPS[language] ?? CHALLENGE_SETUPS.en;
  const hints = HINT_TEMPLATES[language] ?? HINT_TEMPLATES.en;
  const celebrations = CELEBRATIONS[language] ?? CELEBRATIONS.en;
  const comforts = COMFORTS[language] ?? COMFORTS.en;

  const challenge = challenges[stopIndex % challenges.length];
  const hint = hints[stopIndex % hints.length]
    .replace(/\{direction\}/g, direction)
    .replace(/\{detail\}/g, detail);
  const celebrationText = celebrations[stopIndex % celebrations.length];
  const comfortText = comforts[stopIndex % comforts.length];

  return {
    id: `observation-${stopIndex}`,
    challenge,
    hint,
    targetDescription: detail,
    searchDurationSec: 10,
    celebrationText,
    comfortText,
    significanceText: significance,
    fullSpokenSequence: `${challenge} ${hint} ... ${celebrationText} ${significance}`,
  };
}
