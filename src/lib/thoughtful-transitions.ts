/**
 * Thoughtful Transitions System
 * Creates flowing, continuous connections between tour stops
 * Summarizes what was seen, hints at what's next, avoids abrupt jumps
 */

import type { Language, FullLanguageRecord } from "./i18n/languages";
import { langRecord, getLocalizedTemplate, langRecordMap } from "./i18n/languages";

/**
 * Types of thematic connections between stops
 */
export type ConnectionType =
  | "continuation"    // Same theme continues
  | "contrast"        // Opposite approach/style
  | "evolution"       // Shows progression/change
  | "influence"       // One influenced the other
  | "response"        // Reaction to previous
  | "complement"      // Different perspective on same idea
  | "bridge"          // Linking different themes
  | "chronological"   // Time-based connection
  | "spatial";        // Physical proximity connection

/**
 * Transition content
 */
export interface TransitionContent {
  /** Brief summary of what was just seen */
  summary: string;
  /** Connection to next stop */
  bridge: string;
  /** Hint about next stop */
  hint: string;
  /** Full spoken transition */
  spoken: string;
}

/**
 * Flow phrases that suggest continuity
 */
const FLOW_PHRASES: Record<ConnectionType, FullLanguageRecord<string[]>> = langRecordMap({
  continuation: langRecord({
    en: [
      "Building on that...",
      "In the same spirit...",
      "Continuing with that theme...",
      "Along those same lines...",
      "Staying with that idea...",
      "Following that thread...",
    ],
    es: [
      "Continuando con eso...",
      "En el mismo espíritu...",
      "Siguiendo con ese tema...",
      "En la misma línea...",
    ],
    he: [
      "בהמשך לזה...",
      "באותה רוח...",
      "ממשיכים עם הנושא הזה...",
      "באותו קו...",
    ],
  }),
  contrast: langRecord({
    en: [
      "Now, for something completely different...",
      "On the other hand...",
      "In stark contrast...",
      "Here's the opposite approach...",
      "But look at how differently...",
      "This takes a completely different path...",
    ],
    es: [
      "Ahora, algo completamente diferente...",
      "Por otro lado...",
      "En contraste...",
      "Aquí está el enfoque opuesto...",
    ],
    he: [
      "עכשיו, משהו לגמרי שונה...",
      "מצד שני...",
      "בניגוד גמור...",
      "הנה הגישה ההפוכה...",
    ],
  }),
  evolution: langRecord({
    en: [
      "Now watch how this evolved...",
      "See how this idea grew...",
      "This leads naturally to what came next...",
      "And then something shifted...",
      "Here's where things changed...",
      "Fast forward a bit...",
    ],
    es: [
      "Ahora mira cómo evolucionó...",
      "Ve cómo creció esta idea...",
      "Esto lleva naturalmente a lo que vino después...",
    ],
    he: [
      "עכשיו ראו איך זה התפתח...",
      "ראו איך הרעיון הזה גדל...",
      "זה מוביל באופן טבעי למה שבא אחרי...",
    ],
  }),
  influence: langRecord({
    en: [
      "This directly inspired what's next...",
      "You can see the influence here...",
      "This made what we're about to see possible...",
      "Without this, the next one wouldn't exist...",
      "The ripple effect of this...",
    ],
    es: [
      "Esto inspiró directamente lo que sigue...",
      "Puedes ver la influencia aquí...",
      "Esto hizo posible lo que vamos a ver...",
    ],
    he: [
      "זה השפיע ישירות על מה שבא...",
      "אתם יכולים לראות את ההשפעה כאן...",
      "זה עשה אפשרי את מה שנראה עכשיו...",
    ],
  }),
  response: langRecord({
    en: [
      "And then someone said, 'What if...'",
      "This sparked a response...",
      "Not everyone agreed. Look what happened next...",
      "The reaction to this was remarkable...",
      "This challenged the next artist to...",
    ],
    es: [
      "Y entonces alguien dijo, '¿Y si...'",
      "Esto provocó una respuesta...",
      "No todos estaban de acuerdo. Mira lo que pasó...",
    ],
    he: [
      "ואז מישהו אמר, 'מה אם...'",
      "זה עורר תגובה...",
      "לא כולם הסכימו. תראו מה קרה אחרי...",
    ],
  }),
  complement: langRecord({
    en: [
      "Here's another angle on the same idea...",
      "A different take on that theme...",
      "Same question, different answer...",
      "Let's look at this from another side...",
      "This explores the same territory, but...",
    ],
    es: [
      "Aquí hay otro ángulo de la misma idea...",
      "Una perspectiva diferente del mismo tema...",
      "Misma pregunta, respuesta diferente...",
    ],
    he: [
      "הנה זווית אחרת על אותו רעיון...",
      "גישה שונה לאותו נושא...",
      "אותה שאלה, תשובה אחרת...",
    ],
  }),
  bridge: langRecord({
    en: [
      "This connects to something unexpected...",
      "Now, here's where it gets interesting...",
      "There's a hidden link here...",
      "This brings us to...",
      "Which leads us naturally to...",
      "And that brings me to...",
    ],
    es: [
      "Esto conecta con algo inesperado...",
      "Ahora, aquí es donde se pone interesante...",
      "Hay un vínculo oculto aquí...",
    ],
    he: [
      "זה מתחבר למשהו לא צפוי...",
      "עכשיו, פה זה נהיה מעניין...",
      "יש כאן קשר נסתר...",
    ],
  }),
  chronological: langRecord({
    en: [
      "Moving forward in time...",
      "A few years later...",
      "Meanwhile, across the century...",
      "Let's jump ahead...",
      "Back in time now...",
      "Around the same period...",
    ],
    es: [
      "Avanzando en el tiempo...",
      "Unos años después...",
      "Mientras tanto, a través del siglo...",
    ],
    he: [
      "מתקדמים בזמן...",
      "כמה שנים אחר כך...",
      "בינתיים, לאורך המאה...",
    ],
  }),
  spatial: langRecord({
    en: [
      "Just around the corner...",
      "Right next to us...",
      "In the same room...",
      "As we walk this way...",
      "A few steps over...",
      "While we're here...",
    ],
    es: [
      "Justo a la vuelta de la esquina...",
      "Justo al lado nuestro...",
      "En la misma sala...",
    ],
    he: [
      "ממש מעבר לפינה...",
      "ממש לידנו...",
      "באותו חדר...",
    ],
  }),
});

/**
 * Summary starters - how to begin summarizing what was seen
 */
const SUMMARY_STARTERS: FullLanguageRecord<string[]> = langRecord({
  en: [
    "So what we just saw was",
    "That was",
    "We just experienced",
    "What you just witnessed",
    "That piece showed us",
    "There we had",
    "That was an example of",
    "We just explored",
  ],
  es: [
    "Entonces lo que acabamos de ver fue",
    "Eso fue",
    "Acabamos de experimentar",
    "Lo que acabas de presenciar",
  ],
  he: [
    "אז מה שראינו עכשיו היה",
    "זה היה",
    "חווינו עכשיו",
    "מה שראיתם הרגע",
  ],
});

/**
 * Hint starters - how to tease what's coming
 */
const HINT_STARTERS: FullLanguageRecord<string[]> = langRecord({
  en: [
    "Next, you'll see",
    "Coming up",
    "What's ahead is",
    "You're about to meet",
    "Wait until you see",
    "Let me show you",
    "There's something special waiting",
    "The next one will show you",
  ],
  es: [
    "A continuación, verás",
    "Lo que viene",
    "Lo que está adelante es",
    "Estás a punto de conocer",
  ],
  he: [
    "בהמשך, תראו",
    "מה שבא",
    "מה שמחכה הוא",
    "אתם עומדים לפגוש",
  ],
});

/**
 * Connection phrases that link summary to hint
 */
const CONNECTION_PHRASES: FullLanguageRecord<string[]> = langRecord({
  en: [
    "And that connects to",
    "Which brings us to",
    "This sets up perfectly for",
    "And now, naturally",
    "From there, we go to",
    "That leads us to",
    "With that in mind",
    "Carrying that forward",
  ],
  es: [
    "Y eso conecta con",
    "Lo cual nos lleva a",
    "Esto prepara perfectamente para",
  ],
  he: [
    "וזה מתחבר ל",
    "מה שמביא אותנו ל",
    "זה מכין בצורה מושלמת ל",
  ],
});

/**
 * Warm transition endings
 */
const WARM_ENDINGS: FullLanguageRecord<string[]> = langRecord({
  en: [
    "Let's take a look.",
    "Come see.",
    "You're going to like this.",
    "It's worth the walk.",
    "Trust me on this one.",
    "Ready?",
    "Here we go.",
    "This way.",
  ],
  es: [
    "Vamos a ver.",
    "Ven a ver.",
    "Te va a gustar esto.",
    "Vale la pena caminar.",
  ],
  he: [
    "בואו נראה.",
    "בוא לראות.",
    "אתה הולך לאהוב את זה.",
    "שווה את ההליכה.",
  ],
});

/**
 * Get random item from array
 */
function randomFrom<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

/**
 * Detect connection type between two stops
 */
export function detectConnectionType(
  currentTitle: string,
  currentDescription: string,
  currentArtist: string | undefined,
  currentYear: string | undefined,
  nextTitle: string,
  nextDescription: string,
  nextArtist: string | undefined,
  nextYear: string | undefined
): ConnectionType {
  const currentText = `${currentTitle} ${currentDescription} ${currentArtist || ""} ${currentYear || ""}`.toLowerCase();
  const nextText = `${nextTitle} ${nextDescription} ${nextArtist || ""} ${nextYear || ""}`.toLowerCase();
  
  // Same artist = continuation or evolution
  if (currentArtist && nextArtist && currentArtist.toLowerCase() === nextArtist.toLowerCase()) {
    return "evolution";
  }
  
  // Check for similar themes
  const themes = [
    ["war", "battle", "conflict", "soldier"],
    ["love", "romance", "passion", "heart"],
    ["nature", "landscape", "garden", "flower"],
    ["religion", "sacred", "divine", "spiritual"],
    ["portrait", "face", "person", "figure"],
    ["abstract", "geometric", "form", "shape"],
    ["impressionist", "light", "color", "moment"],
    ["modern", "contemporary", "avant-garde"],
  ];
  
  for (const themeWords of themes) {
    const currentHasTheme = themeWords.some((w) => currentText.includes(w));
    const nextHasTheme = themeWords.some((w) => nextText.includes(w));
    
    if (currentHasTheme && nextHasTheme) {
      return "continuation";
    }
    if (currentHasTheme && !nextHasTheme) {
      return "contrast";
    }
  }
  
  // Check for time-based connection
  if (currentYear && nextYear) {
    const currentYearNum = parseInt(currentYear.match(/\d{4}/)?.[0] || "0");
    const nextYearNum = parseInt(nextYear.match(/\d{4}/)?.[0] || "0");
    
    if (Math.abs(nextYearNum - currentYearNum) < 50) {
      return "chronological";
    }
    if (nextYearNum > currentYearNum) {
      return "evolution";
    }
  }
  
  // Check for style words that suggest influence
  const influenceWords = ["inspired", "influenced", "followed", "student", "teacher", "school"];
  if (influenceWords.some((w) => nextText.includes(w))) {
    return "influence";
  }
  
  // Default to bridge for unrelated items
  return "bridge";
}

/**
 * Generate a brief summary of what was just seen
 */
export function generateSummary(
  title: string,
  artist: string | undefined,
  keyTakeaway: string | undefined,
  language: Language
): string {
  const starter = randomFrom(SUMMARY_STARTERS[language]);
  
  if (keyTakeaway) {
    return `${starter} ${keyTakeaway}`;
  }
  
  if (artist) {
    const artistPhrases: FullLanguageRecord<string> = langRecord({
      en: `${artist}'s incredible ${title.toLowerCase()}`,
      es: `la increíble ${title.toLowerCase()} de ${artist}`,
      he: `ה${title.toLowerCase()} המדהימה של ${artist}`,
    });
    return `${starter} ${artistPhrases[language]}`;
  }
  
  return `${starter} ${title}`;
}

/**
 * Generate a hint about what's coming next
 */
export function generateHint(
  nextTitle: string,
  nextArtist: string | undefined,
  connectionType: ConnectionType,
  language: Language
): string {
  const flowPhrase = randomFrom(FLOW_PHRASES[connectionType][language]);
  const hintStarter = randomFrom(HINT_STARTERS[language]);
  
  if (nextArtist) {
    const nextPhrases: FullLanguageRecord<string> = langRecord({
      en: `something by ${nextArtist} that will ${getExcitement(language)}`,
      es: `algo de ${nextArtist} que te va a ${getExcitement(language)}`,
      he: `משהו של ${nextArtist} ש${getExcitement(language)}`,
    });
    return `${flowPhrase} ${hintStarter} ${nextPhrases[language]}`;
  }
  
  return `${flowPhrase} ${hintStarter} ${nextTitle}`;
}

/**
 * Get an excitement phrase
 */
function getExcitement(language: Language): string {
  const excitements: FullLanguageRecord<string[]> = langRecord({
    en: ["surprise you", "make you think", "change your perspective", "stay with you"],
    es: ["sorprenderte", "hacerte pensar", "cambiar tu perspectiva"],
    he: ["להפתיע אותך", "לגרום לך לחשוב", "לשנות את הפרספקטיבה שלך"],
  });
  return randomFrom(excitements[language]);
}

/**
 * Generate a full transition between stops
 */
export function generateTransition(
  currentStop: {
    title: string;
    artist?: string;
    year?: string;
    description: string;
    keyTakeaway?: string;
  },
  nextStop: {
    title: string;
    artist?: string;
    year?: string;
    description: string;
  },
  language: Language
): TransitionContent {
  // Detect the type of connection
  const connectionType = detectConnectionType(
    currentStop.title,
    currentStop.description,
    currentStop.artist,
    currentStop.year,
    nextStop.title,
    nextStop.description,
    nextStop.artist,
    nextStop.year
  );
  
  // Generate components
  const summary = generateSummary(
    currentStop.title,
    currentStop.artist,
    currentStop.keyTakeaway,
    language
  );
  
  const bridge = randomFrom(CONNECTION_PHRASES[language]);
  
  const hint = generateHint(
    nextStop.title,
    nextStop.artist,
    connectionType,
    language
  );
  
  const ending = randomFrom(WARM_ENDINGS[language]);
  
  // Combine into spoken transition
  const spoken = `${summary}... ${hint}... ${ending}`;
  
  return {
    summary,
    bridge,
    hint,
    spoken,
  };
}

/**
 * Generate a short transition (for faster-paced tours)
 */
export function generateShortTransition(
  currentTitle: string,
  nextTitle: string,
  connectionType: ConnectionType,
  language: Language
): string {
  const flowPhrase = randomFrom(FLOW_PHRASES[connectionType][language]);
  const ending = randomFrom(WARM_ENDINGS[language]);
  
  return `${flowPhrase} ${ending}`;
}

/**
 * Generate a transition that acknowledges a theme across multiple stops
 */
export function generateThematicTransition(
  theme: string,
  stopsInTheme: number,
  isEnteringTheme: boolean,
  language: Language
): string {
  if (isEnteringTheme) {
    const entering: FullLanguageRecord<string[]> = langRecord({
      en: [
        `Now we're entering a section about ${theme}. The next few pieces all explore this.`,
        `For the next little while, we'll be looking at ${theme}.`,
        `Here's where we dive into ${theme}. Several pieces ahead share this focus.`,
      ],
      es: [
        `Ahora entramos en una sección sobre ${theme}. Las próximas piezas exploran esto.`,
        `Por los próximos minutos, veremos ${theme}.`,
      ],
      he: [
        `עכשיו אנחנו נכנסים לחלק על ${theme}. היצירות הבאות חוקרות את זה.`,
        `בהמשך הקרוב, נסתכל על ${theme}.`,
      ],
    });
    return randomFrom(entering[language]);
  } else {
    const exiting: FullLanguageRecord<string[]> = langRecord({
      en: [
        `That was our journey through ${theme}. Now for something different.`,
        `We've explored ${theme} through ${stopsInTheme} pieces. Time to shift gears.`,
        `Leaving ${theme} behind now. Let's see what else is here.`,
      ],
      es: [
        `Ese fue nuestro viaje por ${theme}. Ahora algo diferente.`,
        `Hemos explorado ${theme} a través de ${stopsInTheme} piezas. Es hora de cambiar.`,
      ],
      he: [
        `זה היה המסע שלנו דרך ${theme}. עכשיו משהו אחר.`,
        `חקרנו את ${theme} דרך ${stopsInTheme} יצירות. הגיע הזמן לשינוי.`,
      ],
    });
    return randomFrom(exiting[language]);
  }
}

/**
 * Generate a tour section transition (moving between galleries/floors)
 */
export function generateSectionTransition(
  fromSection: string,
  toSection: string,
  language: Language
): string {
  const templates: FullLanguageRecord<string[]> = langRecord({
    en: [
      `We're leaving ${fromSection} now and heading into ${toSection}. Totally different vibe here.`,
      `Say goodbye to ${fromSection}. ${toSection} is going to feel like a different world.`,
      `From ${fromSection} to ${toSection}. Notice how the atmosphere changes.`,
      `Let's move from ${fromSection} into ${toSection}. The shift is part of the experience.`,
    ],
    es: [
      `Dejamos ${fromSection} ahora y vamos a ${toSection}. Ambiente totalmente diferente.`,
      `Despídete de ${fromSection}. ${toSection} se sentirá como otro mundo.`,
    ],
    he: [
      `עוזבים עכשיו את ${fromSection} ונכנסים ל${toSection}. אווירה לגמרי אחרת.`,
      `תגידו שלום ל${fromSection}. ${toSection} ירגיש כמו עולם אחר.`,
    ],
  });
  
  return randomFrom(templates[language]);
}

/**
 * Generate a pause transition (for natural breaks)
 */
export function generatePauseTransition(
  language: Language,
  isLongPause: boolean = false
): string {
  if (isLongPause) {
    const longPause: FullLanguageRecord<string[]> = langRecord({
      en: [
        "Let's take a moment to breathe before we continue.",
        "Good spot for a quick mental reset.",
        "Before we move on, just pause and let that settle.",
      ],
      es: [
        "Tomemos un momento para respirar antes de continuar.",
        "Buen lugar para un reinicio mental rápido.",
      ],
      he: [
        "בואו ניקח רגע לנשום לפני שנמשיך.",
        "מקום טוב לאיפוס מנטלי מהיר.",
      ],
    });
    return randomFrom(longPause[language]);
  }
  
  const shortPause: FullLanguageRecord<string[]> = langRecord({
    en: [
      "Okay.",
      "Right.",
      "So.",
      "Moving on.",
      "And now.",
    ],
    es: [
      "Bien.",
      "Así.",
      "Entonces.",
      "Continuando.",
    ],
    he: [
      "אוקיי.",
      "טוב.",
      "אז.",
      "ממשיכים.",
    ],
  });
  return randomFrom(shortPause[language]);
}
