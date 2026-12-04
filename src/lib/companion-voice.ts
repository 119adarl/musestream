/**
 * Companion Voice System
 * Transforms guide language to feel like a friend walking alongside
 * Uses inclusive language, avoids system-speak, expresses genuine appreciation
 */

import type { Language, FullLanguageRecord } from "./i18n/languages";
import { langRecord, getLocalizedTemplate } from "./i18n/languages";

/**
 * Types of companion expressions
 */
export type CompanionTone =
  | "inclusive"       // "Let's...", "We..."
  | "appreciation"    // "I'm glad we stopped here"
  | "shared-wonder"   // "Isn't this something?"
  | "gentle-guidance" // Soft directions without commands
  | "personal"        // "I love this one"
  | "encouraging";    // "You're doing great"

/**
 * Inclusive openers - replace "You will see" with "Let's..."
 */
const INCLUSIVE_OPENERS: FullLanguageRecord<string[]> = langRecord({
  en: [
    "Let's take a look at this together.",
    "Come stand here with me.",
    "Let's pause here for a moment.",
    "We're about to see something special.",
    "Let's explore this one.",
    "Come, let me show you this.",
    "Let's step over here.",
    "We should spend a moment with this.",
    "Let's see what we have here.",
    "Come with me to this one.",
  ],
  es: [
    "Vamos a ver esto juntos.",
    "Ven a pararte aquí conmigo.",
    "Hagamos una pausa aquí por un momento.",
    "Estamos a punto de ver algo especial.",
    "Exploremos este.",
    "Ven, déjame mostrarte esto.",
    "Vamos a pasar por aquí.",
    "Deberíamos pasar un momento con esto.",
  ],
  he: [
    "בואו נסתכל על זה ביחד.",
    "בוא תעמוד כאן איתי.",
    "בואו נעצור כאן לרגע.",
    "אנחנו עומדים לראות משהו מיוחד.",
    "בואו נחקור את זה.",
    "בוא, תן לי להראות לך את זה.",
    "בואו נעבור לכאן.",
    "כדאי שנבלה רגע עם זה.",
  ],
});

/**
 * Inclusive transitions - replace "Next you will go to" with "Let's head to..."
 */
const INCLUSIVE_TRANSITIONS: FullLanguageRecord<string[]> = langRecord({
  en: [
    "Let's move on when you're ready.",
    "Shall we continue?",
    "Ready to see what's next?",
    "Let's head over to the next one.",
    "When you're ready, we'll move on.",
    "Come on, there's more to see.",
    "Let's keep going.",
    "Whenever you're ready, we can continue.",
    "Let's see what else we can find.",
    "Ready? Let's go.",
  ],
  es: [
    "Sigamos cuando estés listo.",
    "¿Continuamos?",
    "¿Listo para ver qué sigue?",
    "Vamos al siguiente.",
    "Cuando estés listo, seguimos.",
    "Vamos, hay más que ver.",
    "Sigamos adelante.",
  ],
  he: [
    "בואו נמשיך כשאתה מוכן.",
    "נמשיך?",
    "מוכן לראות מה הבא?",
    "בואו נלך לבא.",
    "כשתהיה מוכן, נמשיך.",
    "בוא, יש עוד מה לראות.",
    "בואו נמשיך.",
  ],
});

/**
 * Appreciation expressions - genuine moments of connection
 */
const APPRECIATION_PHRASES: FullLanguageRecord<string[]> = langRecord({
  en: [
    "I'm glad we stopped here.",
    "I always love this one.",
    "This is one of my favorites, actually.",
    "I'm happy we're seeing this together.",
    "I never get tired of this one.",
    "Every time I come here, I notice something new.",
    "This one means a lot to me.",
    "I was hoping we'd have time for this.",
    "I'm glad you get to see this.",
    "There's something about this one that always gets me.",
  ],
  es: [
    "Me alegra que nos hayamos detenido aquí.",
    "Siempre me encanta este.",
    "Este es uno de mis favoritos, en realidad.",
    "Me alegra que estemos viendo esto juntos.",
    "Nunca me canso de este.",
    "Cada vez que vengo aquí, noto algo nuevo.",
  ],
  he: [
    "אני שמח שעצרנו כאן.",
    "אני תמיד אוהב את זה.",
    "זה אחד האהובים עליי, בעצם.",
    "אני שמח שאנחנו רואים את זה ביחד.",
    "אני אף פעם לא מתעייף מזה.",
    "כל פעם שאני בא לכאן, אני שם לב למשהו חדש.",
  ],
});

/**
 * Shared wonder expressions - "Isn't this something?"
 */
const SHARED_WONDER: FullLanguageRecord<string[]> = langRecord({
  en: [
    "Isn't this something?",
    "Can you believe this?",
    "Look at that.",
    "Worth a closer look, isn't it?",
    "Wild, isn't it?",
    "I know, right?",
    "Makes you think, doesn't it?",
    "How about that?",
    "Something else, huh?",
    "See what I mean?",
  ],
  es: [
    "¿No es increíble?",
    "¿Puedes creer esto?",
    "Mira eso.",
    "Bastante increíble, ¿verdad?",
    "Loco, ¿no?",
    "Te hace pensar, ¿no?",
  ],
  he: [
    "זה לא משהו?",
    "אתה מאמין לזה?",
    "תראה את זה.",
    "די מדהים, נכון?",
    "פרוע, לא?",
    "גורם לך לחשוב, לא?",
  ],
});

/**
 * Personal opinions - "I think...", "I love..."
 */
const PERSONAL_OPINIONS: FullLanguageRecord<string[]> = langRecord({
  en: [
    "I think this is one of the best pieces here.",
    "Personally, I find this really moving.",
    "I always feel something when I see this.",
    "To me, this captures something special.",
    "I have to admit, this one always gets to me.",
    "In my experience, people really connect with this.",
    "I think you'll like this one.",
    "This is the kind of thing that stays with you.",
    "I find myself coming back to this one.",
    "For what it's worth, I think this is beautiful.",
  ],
  es: [
    "Creo que esta es una de las mejores piezas aquí.",
    "Personalmente, esto me parece muy conmovedor.",
    "Siempre siento algo cuando veo esto.",
    "Para mí, esto captura algo especial.",
    "Tengo que admitir, este siempre me afecta.",
  ],
  he: [
    "אני חושב שזו אחת היצירות הטובות כאן.",
    "באופן אישי, אני מוצא את זה ממש מרגש.",
    "אני תמיד מרגיש משהו כשאני רואה את זה.",
    "מבחינתי, זה תופס משהו מיוחד.",
    "אני חייב להודות, זה תמיד משפיע עליי.",
  ],
});

/**
 * Encouraging phrases - gentle support
 */
const ENCOURAGING_PHRASES: FullLanguageRecord<string[]> = langRecord({
  en: [
    "Take your time.",
    "No rush at all.",
    "Stay as long as you like.",
    "You're doing great.",
    "This is your pace.",
    "Trust your instincts.",
    "Your reaction is valid.",
    "There's no right way to see this.",
    "Whatever you're feeling is okay.",
    "Just enjoy the moment.",
  ],
  es: [
    "Toma tu tiempo.",
    "Sin prisa.",
    "Quédate el tiempo que quieras.",
    "Lo estás haciendo bien.",
    "Este es tu ritmo.",
    "Confía en tus instintos.",
  ],
  he: [
    "קח את הזמן שלך.",
    "בלי לחץ בכלל.",
    "תישאר כמה שאתה רוצה.",
    "אתה עושה מעולה.",
    "זה הקצב שלך.",
    "סמוך על האינסטינקטים שלך.",
  ],
});

/**
 * Gentle guidance - replace commands with invitations
 */
const GENTLE_GUIDANCE: FullLanguageRecord<string[]> = langRecord({
  en: [
    "If you look closely, you might notice...",
    "You might want to step back a bit to see...",
    "See if you can spot...",
    "Try looking at it from this angle.",
    "When you're ready, notice how...",
    "If you have a moment, check out...",
    "It helps to really look at...",
    "Pay attention to how the light...",
  ],
  es: [
    "Si miras de cerca, podrías notar...",
    "Quizás quieras dar un paso atrás para ver...",
    "Mira si puedes encontrar...",
    "Intenta verlo desde este ángulo.",
  ],
  he: [
    "אם תסתכל מקרוב, אולי תשים לב...",
    "אולי תרצה לצעוד אחורה קצת כדי לראות...",
    "תראה אם אתה יכול למצוא...",
    "נסה להסתכל על זה מהזווית הזו.",
  ],
});

/**
 * System phrases to avoid and their companion replacements
 */
const SYSTEM_PHRASE_REPLACEMENTS: Record<string, Record<string, string>> = langRecord<Record<string, string>>({
  en: {
    "You will now see": "Let's take a look at",
    "You will now": "Let's",
    "You should": "You might want to",
    "You must": "It's worth",
    "You need to": "You might",
    "Please proceed to": "Let's head over to",
    "Navigate to": "Let's go to",
    "The next stop is": "Let's head to",
    "Proceed to": "Let's move to",
    "Continue to": "Let's continue to",
    "Go to": "Let's go to",
    "Look at": "Take a look at",
    "Observe": "Notice",
    "Note that": "You might notice that",
    "It is important to": "It's worth noting that",
    "You are about to": "We're about to",
    "The tour continues": "Let's continue",
    "Moving on": "Let's move on",
    "The next item": "Next up",
    "This exhibit shows": "This shows us",
    "This artwork depicts": "This piece captures",
    "This piece represents": "This captures",
    "The artist intended": "The artist seems to have wanted",
    "This was created": "This came to life",
    "You can see": "We can see",
    "You will notice": "You might notice",
    "As you can see": "As we can see",
    "I will now explain": "Let me tell you about",
    "I am going to": "Let me",
    "I will show you": "Let me show you",
  },
  es: {
    "Usted verá": "Vamos a ver",
    "Debe": "Podría querer",
    "Necesita": "Podría",
    "Por favor proceda a": "Vamos a",
    "Navegue a": "Vamos a",
    "La próxima parada es": "Vamos a",
    "Observe": "Note",
    "Mire": "Mira",
  },
  he: {
    "עכשיו תראה": "בואו נסתכל על",
    "אתה צריך": "אולי תרצה",
    "אתה חייב": "שווה",
    "אנא המשך ל": "בואו נלך ל",
    "נווט ל": "בואו נלך ל",
    "התחנה הבאה היא": "בואו נלך ל",
    "תסתכל על": "קח מבט על",
    "שים לב": "אולי תשים לב",
  },
});

/**
 * Warm closers for interactions
 */
const WARM_CLOSERS: FullLanguageRecord<string[]> = langRecord({
  en: [
    "Thanks for sharing this with me.",
    "I enjoyed that.",
    "That was a good one.",
    "Glad we saw that together.",
    "That was worth it, wasn't it?",
    "I hope you felt something there.",
    "That's what I love about this place.",
  ],
  es: [
    "Gracias por compartir esto conmigo.",
    "Disfruté eso.",
    "Ese fue bueno.",
    "Me alegra que lo viéramos juntos.",
  ],
  he: [
    "תודה שחלקת את זה איתי.",
    "נהניתי מזה.",
    "זה היה טוב.",
    "שמח שראינו את זה ביחד.",
  ],
});

/**
 * Get random item from array
 */
function randomFrom<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

/**
 * Get an inclusive opener
 */
export function getInclusiveOpener(language: Language): string {
  return randomFrom(INCLUSIVE_OPENERS[language]);
}

/**
 * Get an inclusive transition
 */
export function getInclusiveTransition(language: Language): string {
  return randomFrom(INCLUSIVE_TRANSITIONS[language]);
}

/**
 * Get an appreciation phrase
 */
export function getAppreciationPhrase(language: Language): string {
  return randomFrom(APPRECIATION_PHRASES[language]);
}

/**
 * Get a shared wonder phrase
 */
export function getSharedWonder(language: Language): string {
  return randomFrom(SHARED_WONDER[language]);
}

/**
 * Get a personal opinion phrase
 */
export function getPersonalOpinion(language: Language): string {
  return randomFrom(PERSONAL_OPINIONS[language]);
}

/**
 * Get an encouraging phrase
 */
export function getEncouragingPhrase(language: Language): string {
  return randomFrom(ENCOURAGING_PHRASES[language]);
}

/**
 * Get a gentle guidance phrase
 */
export function getGentleGuidance(language: Language): string {
  return randomFrom(GENTLE_GUIDANCE[language]);
}

/**
 * Get a warm closer
 */
export function getWarmCloser(language: Language): string {
  return randomFrom(WARM_CLOSERS[language]);
}

/**
 * Should we add appreciation at this stop?
 * Adds appreciation roughly every 3-4 stops to feel natural
 */
export function shouldAddAppreciation(stopIndex: number, totalStops: number): boolean {
  // Add at highlights (roughly 25% and 75% through)
  const progress = stopIndex / totalStops;
  if (progress > 0.2 && progress < 0.3) return true;
  if (progress > 0.7 && progress < 0.8) return true;
  
  // Random chance otherwise (about 20%)
  return Math.random() < 0.2;
}

/**
 * Replace system phrases with companion language
 */
export function replaceSystemPhrases(text: string, language: Language): string {
  const replacements = SYSTEM_PHRASE_REPLACEMENTS[language];
  let result = text;
  
  for (const [system, companion] of Object.entries(replacements)) {
    // Case-insensitive replacement
    const regex = new RegExp(system, "gi");
    result = result.replace(regex, (match) => {
      // Preserve capitalization of first letter
      if (match[0] === match[0].toUpperCase()) {
        return companion.charAt(0).toUpperCase() + companion.slice(1);
      }
      return companion;
    });
  }
  
  return result;
}

/**
 * Transform content to companion voice
 */
export function transformToCompanionVoice(
  content: string,
  language: Language,
  options?: {
    addAppreciation?: boolean;
    addWonder?: boolean;
    addEncouragement?: boolean;
  }
): string {
  // First, replace system phrases
  let result = replaceSystemPhrases(content, language);
  
  // Add appreciation if requested
  if (options?.addAppreciation) {
    const appreciation = getAppreciationPhrase(language);
    // Add after first sentence or two
    const sentences = result.match(/[^.!?]+[.!?]+/g) || [result];
    if (sentences.length >= 2) {
      result = `${sentences[0]} ${appreciation} ${sentences.slice(1).join(" ")}`;
    } else {
      result = `${appreciation} ${result}`;
    }
  }
  
  // Add shared wonder if requested
  if (options?.addWonder) {
    const wonder = getSharedWonder(language);
    result = `${result} ${wonder}`;
  }
  
  // Add encouragement if requested
  if (options?.addEncouragement) {
    const encouragement = getEncouragingPhrase(language);
    result = `${result} ${encouragement}`;
  }
  
  return result;
}

/**
 * Generate a companion-style opening for a stop
 */
export function generateCompanionOpening(
  language: Language,
  isHighlight: boolean = false,
  stopIndex: number = 0,
  totalStops: number = 1
): string {
  const opener = getInclusiveOpener(language);
  
  // Add appreciation at certain stops
  if (shouldAddAppreciation(stopIndex, totalStops) || isHighlight) {
    const appreciation = getAppreciationPhrase(language);
    return `${opener}... ${appreciation}`;
  }
  
  return opener;
}

/**
 * Generate a companion-style transition
 */
export function generateCompanionTransition(
  language: Language,
  isLastStop: boolean = false
): string {
  if (isLastStop) {
    return getWarmCloser(language);
  }
  return getInclusiveTransition(language);
}

/**
 * Generate a companion-style observation prompt
 */
export function generateCompanionObservation(language: Language): string {
  const guidance = getGentleGuidance(language);
  // Sometimes add wonder
  if (Math.random() < 0.3) {
    return `${guidance}... ${getSharedWonder(language)}`;
  }
  return guidance;
}

/**
 * Add personal touch to content
 */
export function addPersonalTouch(
  content: string,
  language: Language,
  intensity: "subtle" | "moderate" | "warm" = "moderate"
): string {
  const additionsMap = {
    subtle: 0.15,
    moderate: 0.3,
    warm: 0.5,
  };
  
  const chance = additionsMap[intensity];
  let result = content;
  
  // Maybe add personal opinion
  if (Math.random() < chance) {
    const opinion = getPersonalOpinion(language);
    result = `${result}... ${opinion}`;
  }
  
  // Maybe add shared wonder
  if (Math.random() < chance * 0.5) {
    const wonder = getSharedWonder(language);
    result = `${result} ${wonder}`;
  }
  
  return result;
}
