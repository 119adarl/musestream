/**
 * =============================================================================
 * MEANINGFUL CLOSING — DEPRECATED
 * =============================================================================
 *
 * @deprecated — The canonical closing system is src/lib/tour-closing-dispatcher.ts,
 * which unifies all four closing modules and adds runtime personalization.
 *
 * This module is retained for backward compatibility (the TourClosing UI
 * component still imports from it). New code should use
 * generateUnifiedClosing() from tour-closing-dispatcher.ts instead.
 *
 * See ARCH-01 in reports/tour_qa_report.md for context.
 *
 * Original purpose: Creates a reflective, personal ending that connects
 * art to life. Avoids generic summaries — offers genuine reflection.
 */

import type { Language, FullLanguageRecord } from "./i18n/languages";
import { langRecord, getLocalizedTemplate, langRecordMap } from "./i18n/languages";

/**
 * Tour journey data for personalized closing
 */
export interface TourJourney {
  /** Museum name */
  museumName: string;
  /** Stops visited */
  stopsVisited: string[];
  /** Stops the user lingered at */
  lingeredStops: string[];
  /** Favorites added */
  favorites: string[];
  /** Questions asked (topics) */
  questionTopics: string[];
  /** Themes encountered */
  themesEncountered: string[];
  /** Time spent (minutes) */
  totalMinutes: number;
  /** Was narrative arc completed */
  narrativeCompleted: boolean;
  /** Main narrative theme (if any) */
  narrativeTheme?: string;
  /** Is first visit */
  isFirstVisit: boolean;
  /** User's name (if known) */
  userName?: string;
}

/**
 * Closing content structure
 */
export interface ClosingContent {
  /** Personal reflection on the journey */
  reflection: string;
  /** Connection to broader human experience */
  humanConnection: string;
  /** Personal thanks */
  thanks: string;
  /** Final thought to carry forward */
  takeaway: string;
  /** Full spoken closing */
  spoken: string;
}

/**
 * Human themes that art connects to
 */
const HUMAN_THEMES: Record<string, FullLanguageRecord<string>> = langRecordMap({
  beauty: langRecord({
    en: "the search for beauty in a complicated world",
    es: "la búsqueda de la belleza en un mundo complicado",
    he: "החיפוש אחר יופי בעולם מסובך",
  }),
  identity: langRecord({
    en: "the endless question of who we are",
    es: "la pregunta eterna de quiénes somos",
    he: "השאלה האינסופית מי אנחנו",
  }),
  time: langRecord({
    en: "how we make sense of time passing",
    es: "cómo le damos sentido al paso del tiempo",
    he: "איך אנחנו מבינים את חלוף הזמן",
  }),
  connection: langRecord({
    en: "our need to connect with others across centuries",
    es: "nuestra necesidad de conectar con otros a través de los siglos",
    he: "הצורך שלנו להתחבר לאחרים לאורך מאות שנים",
  }),
  struggle: langRecord({
    en: "the human struggle to understand suffering",
    es: "la lucha humana por entender el sufrimiento",
    he: "המאבק האנושי להבין סבל",
  }),
  joy: langRecord({
    en: "the celebration of life's fleeting joys",
    es: "la celebración de las alegrías fugaces de la vida",
    he: "החגיגה של שמחות החיים החולפות",
  }),
  nature: langRecord({
    en: "our relationship with the natural world",
    es: "nuestra relación con el mundo natural",
    he: "הקשר שלנו עם העולם הטבעי",
  }),
  power: langRecord({
    en: "questions of power and who tells our stories",
    es: "preguntas sobre el poder y quién cuenta nuestras historias",
    he: "שאלות על כוח ומי מספר את הסיפורים שלנו",
  }),
  memory: langRecord({
    en: "how we remember and what we choose to forget",
    es: "cómo recordamos y qué elegimos olvidar",
    he: "איך אנחנו זוכרים ומה אנחנו בוחרים לשכוח",
  }),
  change: langRecord({
    en: "the constant pull between tradition and change",
    es: "la tensión constante entre tradición y cambio",
    he: "המתח המתמיד בין מסורת לשינוי",
  }),
  love: langRecord({
    en: "the many forms love takes across cultures",
    es: "las muchas formas que toma el amor en distintas culturas",
    he: "הצורות הרבות שהאהבה לובשת בתרבויות שונות",
  }),
  mortality: langRecord({
    en: "our attempts to make peace with mortality",
    es: "nuestros intentos de hacer las paces con la mortalidad",
    he: "הניסיונות שלנו לעשות שלום עם התמותה",
  }),
});

/**
 * Reflection openers - how to start reflecting
 */
const REFLECTION_OPENERS: FullLanguageRecord<string[]> = langRecord({
  en: [
    "Looking back on what we saw today...",
    "Thinking about our journey through this museum...",
    "As we come to the end...",
    "Pausing here at the finish...",
    "Before you go, I want to reflect on something...",
    "Now that we've seen all this together...",
  ],
  es: [
    "Mirando atrás a lo que vimos hoy...",
    "Pensando en nuestro viaje por este museo...",
    "Al llegar al final...",
  ],
  he: [
    "מביטים לאחור על מה שראינו היום...",
    "חושבים על המסע שלנו במוזיאון...",
    "כשאנחנו מגיעים לסוף...",
  ],
});

/**
 * Personal observation starters
 */
const OBSERVATION_STARTERS: FullLanguageRecord<string[]> = langRecord({
  en: [
    "I noticed you spent time with",
    "Something seemed to catch your attention at",
    "You paused at",
    "I saw you lingering at",
    "You seemed drawn to",
  ],
  es: [
    "Noté que pasaste tiempo con",
    "Algo pareció llamar tu atención en",
    "Te detuviste en",
  ],
  he: [
    "שמתי לב שבילית זמן עם",
    "משהו נראה שתפס את תשומת לבך ב",
    "עצרת ב",
  ],
});

/**
 * Human connection phrases
 */
const HUMAN_CONNECTION_PHRASES: FullLanguageRecord<string[]> = langRecord({
  en: [
    "What we saw today is really about",
    "At its heart, this is all connected to",
    "These pieces, across centuries, all speak to",
    "What ties all of this together is",
    "Underneath the styles and eras, there's",
    "Every artist here was grappling with",
  ],
  es: [
    "Lo que vimos hoy realmente trata sobre",
    "En el fondo, todo esto está conectado con",
    "Estas piezas, a través de los siglos, hablan de",
  ],
  he: [
    "מה שראינו היום באמת עוסק ב",
    "בבסיסו, כל זה מחובר ל",
    "היצירות האלה, לאורך מאות שנים, מדברות על",
  ],
});

/**
 * Personal thanks templates
 */
const PERSONAL_THANKS: FullLanguageRecord<string[]> = langRecord({
  en: [
    "Thank you for walking through this with me.",
    "I'm glad we did this together.",
    "It was a pleasure being your guide today.",
    "Thanks for your time, your curiosity, and your presence.",
    "I really enjoyed sharing this with you.",
    "Thank you for giving these pieces your attention.",
  ],
  es: [
    "Gracias por caminar por esto conmigo.",
    "Me alegra que lo hayamos hecho juntos.",
    "Fue un placer ser tu guía hoy.",
  ],
  he: [
    "תודה שהלכת בזה איתי.",
    "אני שמח שעשינו את זה ביחד.",
    "היה לי תענוג להיות המדריך שלך היום.",
  ],
});

/**
 * Takeaway thoughts - something to carry forward
 */
const TAKEAWAY_THOUGHTS: FullLanguageRecord<string[]> = langRecord({
  en: [
    "Carry something from here with you. Even just one image, one feeling.",
    "Let this stay with you, even as life gets busy again.",
    "The best museum visits don't end at the exit. They stay with you.",
    "What you saw today might come back to you later. That's how art works.",
    "You don't have to remember everything. Just let it settle.",
    "Take your time leaving. There's no rush to get back to the world.",
  ],
  es: [
    "Llévate algo de aquí contigo. Aunque sea una imagen, un sentimiento.",
    "Deja que esto permanezca contigo, incluso cuando la vida vuelva a ser ocupada.",
  ],
  he: [
    "קח משהו מכאן איתך. אפילו רק תמונה אחת, תחושה אחת.",
    "תן לזה להישאר איתך, גם כשהחיים חוזרים להיות עמוסים.",
  ],
});

/**
 * First visit special closings
 */
const FIRST_VISIT_CLOSINGS: FullLanguageRecord<string[]> = langRecord({
  en: [
    "For your first time here, you did great. Come back.",
    "This was your first visit, but I hope it won't be your last.",
    "First visits are special. You'll see it differently next time.",
  ],
  es: [
    "Para tu primera vez aquí, lo hiciste genial. Vuelve.",
    "Esta fue tu primera visita, pero espero que no sea la última.",
  ],
  he: [
    "לביקור הראשון שלך כאן, עשית מעולה. תחזור.",
    "זה היה הביקור הראשון שלך, אבל אני מקווה שלא האחרון.",
  ],
});

/**
 * Long visit acknowledgments
 */
const LONG_VISIT_ACKNOWLEDGMENTS: FullLanguageRecord<string[]> = langRecord({
  en: [
    "You gave this museum real time today. That's rare.",
    "Taking this much time is a gift you gave yourself.",
    "Spending over an hour here says something about you. Good things.",
  ],
  es: [
    "Le diste tiempo real a este museo hoy. Eso es raro.",
    "Tomarte tanto tiempo es un regalo que te diste a ti mismo.",
  ],
  he: [
    "נתת למוזיאון הזה זמן אמיתי היום. זה נדיר.",
    "לקחת כל כך הרבה זמן זו מתנה שנתת לעצמך.",
  ],
});

/**
 * Closing with favorites acknowledgment
 */
const FAVORITES_ACKNOWLEDGMENT: FullLanguageRecord<string[]> = langRecord({
  en: [
    "You found your favorites. That's what matters.",
    "The pieces you saved tell me something about you.",
    "Your favorites are yours now. They'll mean something different to you than anyone else.",
  ],
  es: [
    "Encontraste tus favoritos. Eso es lo que importa.",
    "Las piezas que guardaste me dicen algo sobre ti.",
  ],
  he: [
    "מצאת את המועדפים שלך. זה מה שחשוב.",
    "היצירות ששמרת מספרות לי משהו עליך.",
  ],
});

/**
 * Get random item from array
 */
function randomFrom<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

/**
 * Detect human theme from tour content
 */
function detectHumanTheme(journey: TourJourney): string {
  const allContent = [
    ...journey.stopsVisited,
    ...journey.themesEncountered,
    ...journey.questionTopics,
    journey.narrativeTheme || "",
  ].join(" ").toLowerCase();
  
  const themeMatches: Record<string, string[]> = {
    beauty: ["beauty", "aesthetic", "beautiful", "sublime", "impressionist", "color", "light"],
    identity: ["portrait", "self", "identity", "face", "personal", "individual"],
    time: ["time", "aging", "history", "past", "future", "change", "era"],
    connection: ["community", "together", "family", "relationship", "social"],
    struggle: ["war", "conflict", "suffering", "pain", "battle", "resistance"],
    joy: ["celebration", "joy", "happiness", "festival", "dance", "music"],
    nature: ["landscape", "nature", "garden", "flower", "animal", "earth", "sky"],
    power: ["power", "king", "queen", "authority", "political", "empire"],
    memory: ["memory", "memorial", "remember", "heritage", "ancestor"],
    change: ["revolution", "reform", "modern", "avant-garde", "break"],
    love: ["love", "romance", "passion", "heart", "devotion"],
    mortality: ["death", "mortality", "eternal", "afterlife", "spirit"],
  };
  
  for (const [theme, keywords] of Object.entries(themeMatches)) {
    if (keywords.some((k) => allContent.includes(k))) {
      return theme;
    }
  }
  
  // Default themes for different narrative arcs
  if (journey.narrativeTheme) {
    const narrativeThemeMap: Record<string, string> = {
      "transformation": "change",
      "human-condition": "identity",
      "cultural-journey": "connection",
      "power-and-society": "power",
      "nature-and-humanity": "nature",
      "innovation-and-tradition": "change",
      "sacred-and-profane": "mortality",
      "beauty-and-truth": "beauty",
      "memory-and-identity": "memory",
      "joy-and-sorrow": "joy",
    };
    return narrativeThemeMap[journey.narrativeTheme] || "beauty";
  }
  
  return "beauty"; // Default
}

/**
 * Generate personalized reflection
 */
function generateReflection(journey: TourJourney, language: Language): string {
  const opener = randomFrom(REFLECTION_OPENERS[language]);
  
  let reflection = opener;
  
  // Add personal observation if user lingered
  if (journey.lingeredStops.length > 0) {
    const observationStarter = randomFrom(OBSERVATION_STARTERS[language]);
    const lingeredPiece = journey.lingeredStops[0];
    
    const observations: FullLanguageRecord<string> = langRecord({
      en: `${observationStarter} ${lingeredPiece}. That moment of pause? That's the real museum experience.`,
      es: `${observationStarter} ${lingeredPiece}. ¿Ese momento de pausa? Esa es la verdadera experiencia del museo.`,
      he: `${observationStarter} ${lingeredPiece}. הרגע הזה של עצירה? זו חוויית המוזיאון האמיתית.`,
    });
    reflection = `${reflection} ${observations[language]}`;
  } else if (journey.favorites.length > 0) {
    reflection = `${reflection} ${randomFrom(FAVORITES_ACKNOWLEDGMENT[language])}`;
  } else {
    // Generic but warm
    const warmObservations: FullLanguageRecord<string[]> = langRecord({
      en: [
        "You took it all in. That's what counts.",
        "Every piece we passed left something with you, even if you don't realize it yet.",
      ],
      es: [
        "Lo tomaste todo. Eso es lo que cuenta.",
        "Cada pieza que pasamos te dejó algo, aunque no lo notes aún.",
      ],
      he: [
        "קלטת את הכל. זה מה שחשוב.",
        "כל יצירה שעברנו השאירה משהו איתך, גם אם אתה עוד לא מבין את זה.",
      ],
    });
    reflection = `${reflection} ${randomFrom(warmObservations[language])}`;
  }
  
  return reflection;
}

/**
 * Generate human connection
 */
function generateHumanConnection(journey: TourJourney, language: Language): string {
  const theme = detectHumanTheme(journey);
  const themeText = HUMAN_THEMES[theme][language];
  const connectionPhrase = randomFrom(HUMAN_CONNECTION_PHRASES[language]);
  
  return `${connectionPhrase} ${themeText}.`;
}

/**
 * Generate personal thanks
 */
function generateThanks(journey: TourJourney, language: Language): string {
  let thanks = randomFrom(PERSONAL_THANKS[language]);
  
  // Add special acknowledgments
  if (journey.isFirstVisit) {
    thanks = `${thanks} ${randomFrom(FIRST_VISIT_CLOSINGS[language])}`;
  } else if (journey.totalMinutes >= 60) {
    thanks = `${thanks} ${randomFrom(LONG_VISIT_ACKNOWLEDGMENTS[language])}`;
  }
  
  // Add name if known
  if (journey.userName) {
    const namedThanks: FullLanguageRecord<string> = langRecord({
      en: `${journey.userName}, thank you.`,
      es: `${journey.userName}, gracias.`,
      he: `${journey.userName}, תודה.`,
    });
    thanks = `${namedThanks[language]} ${thanks}`;
  }
  
  return thanks;
}

/**
 * Generate takeaway thought
 */
function generateTakeaway(journey: TourJourney, language: Language): string {
  const takeaway = randomFrom(TAKEAWAY_THOUGHTS[language]);
  
  // Add museum-specific farewell
  const farewells: FullLanguageRecord<string[]> = langRecord({
    en: [
      `Until next time at ${journey.museumName}.`,
      `The ${journey.museumName} will be here when you're ready to come back.`,
      "",
    ],
    es: [
      `Hasta la próxima en ${journey.museumName}.`,
      `El ${journey.museumName} estará aquí cuando estés listo para volver.`,
      "",
    ],
    he: [
      `עד הפעם הבאה ב${journey.museumName}.`,
      `ה${journey.museumName} יהיה כאן כשתהיה מוכן לחזור.`,
      "",
    ],
  });
  
  const farewell = randomFrom(farewells[language]);
  
  return farewell ? `${takeaway} ${farewell}` : takeaway;
}

/**
 * Generate the complete meaningful closing
 */
export function generateMeaningfulClosing(
  journey: TourJourney,
  language: Language
): ClosingContent {
  const reflection = generateReflection(journey, language);
  const humanConnection = generateHumanConnection(journey, language);
  const thanks = generateThanks(journey, language);
  const takeaway = generateTakeaway(journey, language);
  
  // Combine into spoken closing with natural pauses
  const spoken = `${reflection}... ${humanConnection}... ${thanks}... ${takeaway}`;
  
  return {
    reflection,
    humanConnection,
    thanks,
    takeaway,
    spoken,
  };
}

/**
 * Generate a short closing (for when time is limited)
 */
export function generateShortClosing(
  journey: TourJourney,
  language: Language
): string {
  const shortClosings: FullLanguageRecord<string[]> = langRecord({
    en: [
      `That's our tour. Thank you for being here. Take something with you.`,
      `We're at the end. Thank you. Let this stay with you.`,
      `That's it for today. I'm glad we did this together.`,
    ],
    es: [
      `Eso es nuestro tour. Gracias por estar aquí. Llévate algo contigo.`,
      `Llegamos al final. Gracias. Deja que esto permanezca contigo.`,
    ],
    he: [
      `זה הסיור שלנו. תודה שהיית כאן. קח משהו איתך.`,
      `הגענו לסוף. תודה. תן לזה להישאר איתך.`,
    ],
  });
  
  return randomFrom(shortClosings[language]);
}

/**
 * Generate a closing question for reflection
 */
export function generateClosingQuestion(language: Language): string {
  const questions: FullLanguageRecord<string[]> = langRecord({
    en: [
      "What will you remember from today?",
      "Which piece surprised you the most?",
      "Did anything change how you see things?",
      "What would you want to see again?",
      "Was there a moment that stood out?",
    ],
    es: [
      "¿Qué recordarás de hoy?",
      "¿Qué pieza te sorprendió más?",
      "¿Algo cambió cómo ves las cosas?",
    ],
    he: [
      "מה תזכור מהיום?",
      "איזו יצירה הפתיעה אותך הכי הרבה?",
      "האם משהו שינה את הדרך שאתה רואה דברים?",
    ],
  });
  
  return randomFrom(questions[language]);
}

/**
 * Generate an invitation to return
 */
export function generateReturnInvitation(
  museumName: string,
  language: Language
): string {
  const invitations: FullLanguageRecord<string[]> = langRecord({
    en: [
      `Come back to ${museumName}. You'll see it differently.`,
      `Next time, try a different route. The museum reveals itself slowly.`,
      `There's always more to discover here. I'll be here when you return.`,
    ],
    es: [
      `Vuelve a ${museumName}. Lo verás diferente.`,
      `La próxima vez, prueba una ruta diferente. El museo se revela lentamente.`,
    ],
    he: [
      `תחזור ל${museumName}. תראה את זה אחרת.`,
      `בפעם הבאה, נסה מסלול אחר. המוזיאון מתגלה לאט.`,
    ],
  });
  
  return randomFrom(invitations[language]);
}
