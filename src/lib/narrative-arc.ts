/**
 * Narrative Arc System
 * Transforms museum tours from checklists into memorable stories
 * Every tour has: opening, rising action, climax, falling action, resolution
 */

import type { Language, FullLanguageRecord } from "./i18n/languages";
import { langRecord, getLocalizedTemplate } from "./i18n/languages";

/**
 * Safely resolve a language key from a Record<Language, T>.
 * Falls back to "en" if the given language has no entry.
 */
function resolveLang<T>(map: Record<string, T>, lang: Language): T {
  return map[lang] ?? map["en"];
}

/**
 * Story arc phases
 */
export type ArcPhase = 
  | "opening"      // Why we're here, what we'll discover
  | "rising"       // Building tension, introducing themes
  | "midpoint"     // A revelation or turning point
  | "climax"       // The most significant piece/moment
  | "falling"      // Reflection, connecting the dots
  | "resolution";  // Satisfying conclusion, what we've learned

/**
 * Narrative themes that can thread through a tour
 */
export type NarrativeTheme =
  | "human-journey"     // Human experience across time
  | "innovation"        // How artists pushed boundaries
  | "power-beauty"      // Art as power and beauty
  | "hidden-stories"    // What's beneath the surface
  | "connections"       // How everything connects
  | "revolution"        // Moments that changed everything
  | "identity"          // Who we are through art
  | "nature-spirit"     // Nature and spirituality
  | "love-loss"         // Universal emotions
  | "mastery";          // The pursuit of perfection

/**
 * Tension elements that create engagement
 */
export interface TensionElement {
  type: "question" | "mystery" | "conflict" | "irony" | "transformation";
  setup: string;
  payoff: string;
  revealAtStop: number;
}

/**
 * Full narrative structure for a tour
 */
export interface NarrativeStructure {
  /** The overarching theme */
  theme: NarrativeTheme;
  /** Opening hook - why this matters */
  opening: {
    hook: string;
    promise: string;
    museumSignificance: string;
  };
  /** Tension elements threaded through */
  tensions: TensionElement[];
  /** The "big idea" to remind throughout */
  bigIdea: string;
  /** Callback phrases linking stops */
  callbacks: string[];
  /** Ending that ties it together */
  resolution: {
    reflection: string;
    transformation: string;
    invitation: string;
  };
}

/**
 * Theme descriptions and narrative hooks
 */
const THEME_NARRATIVES: FullLanguageRecord<Record<NarrativeTheme, {
  opening: string;
  bigIdea: string;
  resolution: string;
}>> = langRecord({
  en: {
    "human-journey": {
      opening: "Every piece here tells a story of what it means to be human — across centuries, across cultures. Today, we're not just looking at art. We're meeting people who lived, loved, struggled, and created — just like us.",
      bigIdea: "We're all part of the same human story.",
      resolution: "From the oldest surviving marks to the newest creations, we've seen the same dreams, the same fears, the same hopes — expressed in ways as different as the cultures that created them. Art reminds us: we're never really alone in the human experience.",
    },
    "innovation": {
      opening: "Every masterpiece here started as a risk. An artist looked at what everyone was doing... and did something different. Today, we're following the rebels, the pioneers, the ones who changed everything.",
      bigIdea: "Art advances through bold choices.",
      resolution: "Each artist we met today took a leap. They couldn't know if it would work. But they tried anyway. That's what makes art — and life — an adventure.",
    },
    "power-beauty": {
      opening: "Art has always been about power — who has it, who wants it, who uses beauty to claim it. Today, we're going behind the beauty to see the ambition, the politics, the ego.",
      bigIdea: "Beauty is rarely innocent.",
      resolution: "We've seen emperors and scholars, patrons and revolutionaries — across cultures, all using art to shape how the world saw them. The beauty remains. The power... well, that's another story.",
    },
    "hidden-stories": {
      opening: "There's the art you see at first glance — and then there's what's hiding beneath. Today, we're going deeper. Looking at the details others miss. Finding the stories that don't make it onto the little plaques.",
      bigIdea: "The best stories are often hidden.",
      resolution: "You'll never look at art the same way again. Every piece has layers, secrets, surprises. Now you know how to find them.",
    },
    "connections": {
      opening: "Nothing exists in isolation — not art, not artists, not ideas. Today, we're tracing the invisible threads that connect everything in this museum. You'll start to see patterns you never noticed.",
      bigIdea: "Everything is connected.",
      resolution: "Like a web of influence and inspiration, every piece we saw today touched another. Art is a conversation across centuries — and now you're part of it.",
    },
    "revolution": {
      opening: "Some moments change everything. A single painting. A new technique. An idea so radical it splits history into before and after. Today, we're finding those moments.",
      bigIdea: "Art is full of quiet revolutions.",
      resolution: "We've stood where history turned. These weren't just artists — they were people who saw the world as it was and imagined it as it could be. The world looks different because they dared.",
    },
    "identity": {
      opening: "Who are we? It's the oldest question. Artists have been trying to answer it for millennia — through portraits, symbols, stories. Today, we're exploring identity through their eyes.",
      bigIdea: "Art helps us understand who we are.",
      resolution: "Every face, every symbol, every scene we saw today was someone asking: 'Who am I?' Maybe looking at their answers helps us find our own.",
    },
    "nature-spirit": {
      opening: "Long before photography, art was how humans tried to capture the sacred — nature, spirit, the sublime. Today, we're experiencing how artists reached for something beyond the everyday.",
      bigIdea: "Art reaches for the transcendent.",
      resolution: "Whether in a landscape or a prayer, artists have always tried to touch something bigger than themselves. In a way, so do we — every time we're moved by beauty.",
    },
    "love-loss": {
      opening: "Love. Loss. The emotions that make us most human. Artists have been wrestling with these feelings forever — and today, we get to feel alongside them.",
      bigIdea: "Great art makes us feel.",
      resolution: "We laughed, we maybe even got a little teary. That's not weakness — that's the whole point. Art is feeling made visible. Thanks for feeling it with me today.",
    },
    "mastery": {
      opening: "What does it take to become a master? Years of practice, yes — but also obsession, sacrifice, and sometimes madness. Today, we're studying the masters and their relentless pursuit of perfection.",
      bigIdea: "Mastery is a lifelong journey.",
      resolution: "Every brushstroke we studied today represents countless hours of practice, failure, and persistence. The masters remind us: excellence is earned, not given.",
    },
  },
  es: {
    "human-journey": {
      opening: "Cada pieza aquí cuenta una historia de lo que significa ser humano. Hoy, no solo miramos arte. Conocemos personas que vivieron, amaron y crearon — como nosotros.",
      bigIdea: "Todos somos parte de la misma historia humana.",
      resolution: "Desde manos antiguas hasta pinceladas modernas, hemos visto los mismos sueños, miedos y esperanzas. El arte nos recuerda: nunca estamos solos.",
    },
    "innovation": {
      opening: "Cada obra maestra aquí comenzó como un riesgo. Un artista miró lo que todos hacían... y hizo algo diferente. Hoy, seguimos a los rebeldes.",
      bigIdea: "El arte avanza a través de decisiones audaces.",
      resolution: "Cada artista que conocimos hoy dio un salto. No sabían si funcionaría. Pero lo intentaron de todos modos.",
    },
    "power-beauty": {
      opening: "El arte siempre ha sido sobre poder. Hoy, vamos detrás de la belleza para ver la ambición, la política, el ego.",
      bigIdea: "La belleza rara vez es inocente.",
      resolution: "Hemos visto reyes y comerciantes, papas y revolucionarios — todos usando el arte para moldear cómo el mundo los veía.",
    },
    "hidden-stories": {
      opening: "Hay el arte que ves a primera vista — y luego lo que se esconde debajo. Hoy, vamos más profundo.",
      bigIdea: "Las mejores historias están a menudo escondidas.",
      resolution: "Nunca verás el arte de la misma manera. Cada pieza tiene capas, secretos, sorpresas.",
    },
    "connections": {
      opening: "Nada existe en aislamiento. Hoy, trazamos los hilos invisibles que conectan todo en este museo.",
      bigIdea: "Todo está conectado.",
      resolution: "Como una red de influencia e inspiración, cada pieza que vimos hoy tocó otra.",
    },
    "revolution": {
      opening: "Algunos momentos lo cambian todo. Hoy, encontramos esos momentos.",
      bigIdea: "El arte está lleno de revoluciones silenciosas.",
      resolution: "Estuvimos donde la historia giró. No eran solo artistas — eran revolucionarios.",
    },
    "identity": {
      opening: "¿Quiénes somos? Es la pregunta más antigua. Los artistas han tratado de responderla durante milenios.",
      bigIdea: "El arte nos ayuda a entender quiénes somos.",
      resolution: "Cada rostro, cada símbolo que vimos hoy era alguien preguntando: '¿Quién soy?'",
    },
    "nature-spirit": {
      opening: "Mucho antes de la fotografía, el arte era cómo los humanos capturaban lo sagrado.",
      bigIdea: "El arte alcanza lo trascendente.",
      resolution: "Los artistas siempre han tratado de tocar algo más grande que ellos mismos.",
    },
    "love-loss": {
      opening: "Amor. Pérdida. Las emociones que nos hacen más humanos.",
      bigIdea: "El gran arte nos hace sentir.",
      resolution: "Reímos, tal vez nos emocionamos. Ese es el punto. El arte es sentimiento hecho visible.",
    },
    "mastery": {
      opening: "¿Qué se necesita para ser un maestro? Años de práctica, pero también obsesión y sacrificio.",
      bigIdea: "La maestría es un viaje de toda la vida.",
      resolution: "Cada pincelada representa horas de práctica, fracaso y persistencia.",
    },
  },
  he: {
    "human-journey": {
      opening: "כל יצירה כאן מספרת סיפור על מה זה אומר להיות אנושי. היום, אנחנו לא רק מסתכלים על אמנות. אנחנו פוגשים אנשים שחיו, אהבו ויצרו — בדיוק כמונו.",
      bigIdea: "כולנו חלק מאותו סיפור אנושי.",
      resolution: "מידיים עתיקות ועד משיחות מכחול מודרניות, ראינו את אותם חלומות, פחדים ותקוות. האמנות מזכירה לנו: אנחנו אף פעם לא לבד.",
    },
    "innovation": {
      opening: "כל יצירת מופת כאן התחילה כסיכון. אמן הסתכל על מה שכולם עשו... ועשה משהו אחר. היום, אנחנו עוקבים אחרי המורדים.",
      bigIdea: "אמנות מתקדמת דרך בחירות אמיצות.",
      resolution: "כל אמן שפגשנו היום לקח קפיצה. הם לא ידעו אם זה יעבוד. אבל הם ניסו בכל זאת.",
    },
    "power-beauty": {
      opening: "אמנות תמיד הייתה קשורה לכוח. היום, אנחנו הולכים מאחורי היופי לראות את השאפתנות, הפוליטיקה, האגו.",
      bigIdea: "יופי לעיתים רחוקות תמים.",
      resolution: "ראינו מלכים וסוחרים, אפיפיורים ומהפכנים — כולם משתמשים באמנות כדי לעצב איך העולם ראה אותם.",
    },
    "hidden-stories": {
      opening: "יש את האמנות שאתה רואה במבט ראשון — ואז יש מה שמתחבא מתחת. היום, אנחנו הולכים עמוק יותר.",
      bigIdea: "הסיפורים הטובים ביותר לעתים קרובות מוסתרים.",
      resolution: "לעולם לא תסתכלו על אמנות באותו אופן. לכל יצירה יש שכבות, סודות, הפתעות.",
    },
    "connections": {
      opening: "שום דבר לא קיים בבידוד. היום, אנחנו עוקבים אחרי החוטים הבלתי נראים שמחברים הכל במוזיאון הזה.",
      bigIdea: "הכל מחובר.",
      resolution: "כמו רשת של השפעה והשראה, כל יצירה שראינו היום נגעה באחרת.",
    },
    "revolution": {
      opening: "כמה רגעים משנים הכל. היום, אנחנו מוצאים את הרגעים האלה.",
      bigIdea: "האמנות מלאה במהפכות שקטות.",
      resolution: "עמדנו במקום שבו ההיסטוריה פנתה. הם לא היו רק אמנים — הם היו מהפכנים.",
    },
    "identity": {
      opening: "מי אנחנו? זו השאלה הכי עתיקה. אמנים ניסו לענות עליה במשך אלפי שנים.",
      bigIdea: "אמנות עוזרת לנו להבין מי אנחנו.",
      resolution: "כל פנים, כל סמל שראינו היום היה מישהו ששואל: 'מי אני?'",
    },
    "nature-spirit": {
      opening: "הרבה לפני הצילום, אמנות הייתה איך בני אדם תפסו את הקדוש.",
      bigIdea: "אמנות מגיעה למרומים.",
      resolution: "אמנים תמיד ניסו לגעת במשהו גדול מהם עצמם.",
    },
    "love-loss": {
      opening: "אהבה. אובדן. הרגשות שהופכים אותנו לאנושיים ביותר.",
      bigIdea: "אמנות גדולה גורמת לנו להרגיש.",
      resolution: "צחקנו, אולי אפילו התרגשנו קצת. זו הנקודה. אמנות היא רגש שהופך לגלוי.",
    },
    "mastery": {
      opening: "מה נדרש כדי להפוך למאסטר? שנים של תרגול, אבל גם אובססיה והקרבה.",
      bigIdea: "שליטה היא מסע של כל החיים.",
      resolution: "כל משיחת מכחול מייצגת שעות אינספור של תרגול, כישלון והתמדה.",
    },
  },
});

/**
 * Phase transition phrases
 */
const PHASE_TRANSITIONS: FullLanguageRecord<Record<ArcPhase, string[]>> = langRecord({
  en: {
    opening: [
      "Let me set the stage for what we're about to experience...",
      "Before we begin, let me tell you why this place matters...",
      "Here's the thing about this museum that most people miss...",
    ],
    rising: [
      "Now things get interesting...",
      "Here's where the plot thickens...",
      "And this is where it starts to come together...",
    ],
    midpoint: [
      "Now here's the twist...",
      "This changes everything we've seen so far...",
      "Pay attention here — this is the turning point...",
    ],
    climax: [
      "This is the moment everything has been building toward...",
      "If there's one thing to remember from today, it's this...",
      "We've reached the heart of our story...",
    ],
    falling: [
      "Let's step back and see how far we've come...",
      "Notice how this connects to what we saw earlier...",
      "The pieces are coming together now...",
    ],
    resolution: [
      "And so our journey comes full circle...",
      "What have we really seen today?",
      "Here's what I hope you'll take with you...",
    ],
  },
  es: {
    opening: [
      "Permíteme preparar el escenario para lo que vamos a experimentar...",
      "Antes de comenzar, déjame contarte por qué este lugar importa...",
    ],
    rising: [
      "Ahora las cosas se ponen interesantes...",
      "Aquí es donde la trama se complica...",
    ],
    midpoint: [
      "Ahora aquí está el giro...",
      "Esto cambia todo lo que hemos visto hasta ahora...",
    ],
    climax: [
      "Este es el momento hacia el que todo ha estado construyendo...",
      "Si hay algo que recordar de hoy, es esto...",
    ],
    falling: [
      "Demos un paso atrás y veamos cuánto hemos avanzado...",
      "Nota cómo esto conecta con lo que vimos antes...",
    ],
    resolution: [
      "Y así nuestro viaje se cierra...",
      "¿Qué hemos visto realmente hoy?",
    ],
  },
  he: {
    opening: [
      "תנו לי להכין את הבמה למה שאנחנו עומדים לחוות...",
      "לפני שנתחיל, תנו לי לספר לכם למה המקום הזה חשוב...",
    ],
    rising: [
      "עכשיו הדברים נהיים מעניינים...",
      "כאן העלילה מסתבכת...",
    ],
    midpoint: [
      "ועכשיו הטוויסט...",
      "זה משנה הכל שראינו עד כה...",
    ],
    climax: [
      "זה הרגע שאליו הכל בנה...",
      "אם יש דבר אחד לזכור מהיום, זה זה...",
    ],
    falling: [
      "בואו ניקח צעד אחורה ונראה כמה התקדמנו...",
      "שימו לב איך זה מתחבר למה שראינו קודם...",
    ],
    resolution: [
      "וכך המסע שלנו מסתגר...",
      "מה באמת ראינו היום?",
    ],
  },
});

/**
 * Big picture reminder phrases
 */
const BIG_PICTURE_REMINDERS: FullLanguageRecord<string[]> = langRecord({
  en: [
    "Remember our theme: {bigIdea}. See how this fits?",
    "This connects to what we talked about earlier — {bigIdea}.",
    "Here's another piece of the puzzle: {bigIdea}.",
    "Keep the big picture in mind: {bigIdea}.",
    "Notice the pattern? {bigIdea}.",
  ],
  es: [
    "Recuerda nuestro tema: {bigIdea}. ¿Ves cómo encaja?",
    "Esto conecta con lo que hablamos antes — {bigIdea}.",
    "Aquí hay otra pieza del rompecabezas: {bigIdea}.",
  ],
  he: [
    "זכרו את הנושא שלנו: {bigIdea}. רואים איך זה מתאים?",
    "זה מתחבר למה שדיברנו עליו קודם — {bigIdea}.",
    "הנה עוד חלק מהפאזל: {bigIdea}.",
  ],
});

/**
 * Callback phrases that reference earlier stops
 */
const CALLBACK_PHRASES: FullLanguageRecord<string[]> = langRecord({
  en: [
    "Remember when we saw {previous}? This is the answer to that question.",
    "Earlier, with {previous}, we wondered why. Now we know.",
    "See how this echoes what we noticed in {previous}?",
    "This is the other side of the story we started with {previous}.",
    "What {previous} began, this completes.",
  ],
  es: [
    "¿Recuerdas cuando vimos {previous}? Esta es la respuesta.",
    "Antes, con {previous}, nos preguntamos por qué. Ahora sabemos.",
    "¿Ves cómo esto hace eco de lo que notamos en {previous}?",
  ],
  he: [
    "זוכרים כשראינו את {previous}? זו התשובה לשאלה ההיא.",
    "קודם, עם {previous}, תהינו למה. עכשיו אנחנו יודעים.",
    "רואים איך זה מהדהד למה ששמנו לב ב{previous}?",
  ],
});

/**
 * Determine the arc phase for a given stop
 */
export function getArcPhase(
  stopIndex: number,
  totalStops: number
): ArcPhase {
  const progress = stopIndex / totalStops;
  
  if (stopIndex === 0) return "opening";
  if (progress < 0.3) return "rising";
  if (progress >= 0.3 && progress < 0.5) return "midpoint";
  if (progress >= 0.5 && progress < 0.7) return "climax";
  if (progress >= 0.7 && progress < 0.9) return "falling";
  return "resolution";
}

/**
 * Get phase transition phrase
 */
export function getPhaseTransition(
  phase: ArcPhase,
  language: Language
): string {
  const phrases = resolveLang(PHASE_TRANSITIONS, language)[phase];
  return phrases[Math.floor(Math.random() * phrases.length)];
}

/**
 * Get a big picture reminder
 */
export function getBigPictureReminder(
  bigIdea: string,
  language: Language
): string {
  const reminders = resolveLang(BIG_PICTURE_REMINDERS, language);
  const template = reminders[Math.floor(Math.random() * reminders.length)];
  return template.replace("{bigIdea}", bigIdea);
}

/**
 * Get a callback phrase referencing an earlier stop
 */
export function getCallbackPhrase(
  previousStopTitle: string,
  language: Language
): string {
  const phrases = resolveLang(CALLBACK_PHRASES, language);
  const template = phrases[Math.floor(Math.random() * phrases.length)];
  return template.replace("{previous}", previousStopTitle);
}

/**
 * Select the best theme for a museum based on its type/content
 */
export function selectThemeForMuseum(
  museumName: string,
  museumType?: string,
  tourVibe?: "highlights" | "deep" | "chill"
): NarrativeTheme {
  const name = museumName.toLowerCase();
  
  // Memorial/sensitive museums — always use human-journey theme
  // These sites demand gravity and respect, not "innovation" or "revolution" framing
  if (museumType === "memorial" || 
      name.includes("memorial") || name.includes("holocaust") || 
      name.includes("genocide") || name.includes("slavery") ||
      name.includes("apartheid") || name.includes("hiroshima") ||
      name.includes("peace museum") || name.includes("war museum")) {
    return "human-journey";
  }
  
  // Art museums
  if (name.includes("art") || name.includes("gallery") || name.includes("moderna")) {
    if (tourVibe === "deep") return "mastery";
    return "innovation";
  }
  
  // History/archaeology
  if (name.includes("history") || name.includes("archaeology") || name.includes("ancient")) {
    return "human-journey";
  }
  
  // Natural history
  if (name.includes("natural") || name.includes("science")) {
    return "connections";
  }
  
  // Royal/palace museums
  if (name.includes("palace") || name.includes("royal") || name.includes("versailles")) {
    return "power-beauty";
  }
  
  // Famous art museums
  if (name.includes("louvre") || name.includes("uffizi") || name.includes("prado")) {
    return tourVibe === "chill" ? "hidden-stories" : "mastery";
  }
  
  if (name.includes("moma") || name.includes("modern") || name.includes("contemporary")) {
    return "revolution";
  }
  
  // Default based on vibe
  switch (tourVibe) {
    case "deep": return "mastery";
    case "chill": return "hidden-stories";
    default: return "human-journey";
  }
}

/**
 * Generate the narrative structure for a tour
 */
export function generateNarrativeStructure(
  museumName: string,
  totalStops: number,
  language: Language,
  tourVibe: "highlights" | "deep" | "chill" = "highlights"
): NarrativeStructure {
  const theme = selectThemeForMuseum(museumName, undefined, tourVibe);
  const themeNarrative = resolveLang(THEME_NARRATIVES, language)[theme];
  
  // Create tension elements distributed through the tour
  const tensions: TensionElement[] = [];
  
  // Add a mystery to reveal midway
  if (totalStops >= 4) {
    tensions.push({
      type: "mystery",
      setup: language === "en" 
        ? "Keep your eye out for something unexpected..."
        : language === "es"
        ? "Estate atento a algo inesperado..."
        : "שימו לב למשהו בלתי צפוי...",
      payoff: language === "en"
        ? "And there it is — the surprise I mentioned."
        : language === "es"
        ? "Y ahí está — la sorpresa que mencioné."
        : "והנה זה — ההפתעה שהזכרתי.",
      revealAtStop: Math.floor(totalStops * 0.5),
    });
  }
  
  // Add a question to answer at the end
  if (totalStops >= 6) {
    tensions.push({
      type: "question",
      setup: language === "en"
        ? "By the end, you'll understand why this matters..."
        : language === "es"
        ? "Al final, entenderás por qué esto importa..."
        : "בסוף, תבינו למה זה חשוב...",
      payoff: language === "en"
        ? "Now you see the answer."
        : language === "es"
        ? "Ahora ves la respuesta."
        : "עכשיו אתם רואים את התשובה.",
      revealAtStop: totalStops - 1,
    });
  }
  
  return {
    theme,
    opening: {
      hook: themeNarrative.opening,
      promise: language === "en"
        ? `By the time we're done, you'll see ${museumName} in a completely new way.`
        : language === "es"
        ? `Cuando terminemos, verás ${museumName} de una manera completamente nueva.`
        : `עד שנסיים, תראו את ${museumName} באופן חדש לגמרי.`,
      museumSignificance: language === "en"
        ? `${museumName} isn't just a collection. It's a conversation across time.`
        : language === "es"
        ? `${museumName} no es solo una colección. Es una conversación a través del tiempo.`
        : `${museumName} זה לא רק אוסף. זו שיחה לאורך הזמן.`,
    },
    tensions,
    bigIdea: themeNarrative.bigIdea,
    callbacks: [],
    resolution: {
      reflection: themeNarrative.resolution,
      transformation: language === "en"
        ? "You came in as a visitor. You're leaving as someone who's seen something real."
        : language === "es"
        ? "Entraste como visitante. Te vas como alguien que ha visto algo real."
        : "נכנסתם כמבקרים. אתם יוצאים כמישהו שראה משהו אמיתי.",
      invitation: language === "en"
        ? "Come back sometime. The art will be the same, but you won't be."
        : language === "es"
        ? "Vuelve alguna vez. El arte será el mismo, pero tú no."
        : "חזרו מתישהו. האמנות תהיה אותו דבר, אבל אתם לא.",
    },
  };
}

/**
 * Generate narrative content for a specific stop
 */
export function generateStopNarrative(
  stopIndex: number,
  totalStops: number,
  stopTitle: string,
  previousStopTitles: string[],
  narrative: NarrativeStructure,
  language: Language
): {
  phaseTransition?: string;
  bigPictureReminder?: string;
  callback?: string;
  tensionSetup?: string;
  tensionPayoff?: string;
} {
  const phase = getArcPhase(stopIndex, totalStops);
  const result: ReturnType<typeof generateStopNarrative> = {};
  
  // Add phase transition at key moments
  if (phase === "opening" || phase === "midpoint" || phase === "climax" || phase === "resolution") {
    result.phaseTransition = getPhaseTransition(phase, language);
  }
  
  // Add big picture reminder every 3-4 stops (but not at start or end)
  if (stopIndex > 1 && stopIndex < totalStops - 1 && stopIndex % 3 === 0) {
    result.bigPictureReminder = getBigPictureReminder(narrative.bigIdea, language);
  }
  
  // Add callback to earlier stop during rising/falling action
  if ((phase === "rising" || phase === "falling") && previousStopTitles.length > 2 && Math.random() > 0.5) {
    const randomPrevious = previousStopTitles[Math.floor(Math.random() * Math.min(previousStopTitles.length, 3))];
    result.callback = getCallbackPhrase(randomPrevious, language);
  }
  
  // Check for tension reveals
  for (const tension of narrative.tensions) {
    if (stopIndex === 1) {
      result.tensionSetup = tension.setup;
      break;
    }
    if (stopIndex === tension.revealAtStop) {
      result.tensionPayoff = tension.payoff;
      break;
    }
  }
  
  return result;
}

/**
 * Generate the tour opening with narrative structure
 */
export function generateNarrativeOpening(
  narrative: NarrativeStructure,
  museumName: string,
  language: Language
): string {
  const opener = getPhaseTransition("opening", language);
  
  return `${opener} ${narrative.opening.hook}... ${narrative.opening.promise}`;
}

/**
 * Generate the tour ending with narrative resolution
 */
export function generateNarrativeEnding(
  narrative: NarrativeStructure,
  stopsVisited: number,
  language: Language
): string {
  const closer = getPhaseTransition("resolution", language);
  
  return `${closer} ${narrative.resolution.reflection}... ${narrative.resolution.transformation}... ${narrative.resolution.invitation}`;
}
