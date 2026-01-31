/**
 * Discovery Mode System
 * Transforms lecture-style content into discovery-oriented experiences
 * Replaces facts with observations, comparisons, and relatable analogies
 */

import type { Language } from "./i18n/languages";

/**
 * Discovery content types
 */
export type DiscoveryType =
  | "observation"    // "Notice how..." 
  | "comparison"     // "It's like..."
  | "analogy"        // Relatable modern comparison
  | "question"       // Inviting curiosity
  | "sensation"      // How it feels
  | "story"          // Mini narrative
  | "secret";        // Hidden detail

/**
 * Observation starters - invite looking
 */
const OBSERVATION_STARTERS: Record<Language, string[]> = {
  en: [
    "Notice how",
    "Look at the way",
    "See how",
    "Pay attention to",
    "Check out",
    "Look closely at",
    "Can you spot",
    "Watch how",
    "Take a moment to see",
    "Your eye is probably drawn to",
  ],
  es: [
    "Fíjate cómo",
    "Mira la manera en que",
    "Ve cómo",
    "Presta atención a",
    "Observa",
    "Mira de cerca",
    "¿Puedes ver",
    "Observa cómo",
    "Toma un momento para ver",
    "Tu ojo probablemente se dirige a",
  ],
  he: [
    "שימו לב איך",
    "תסתכלו על הדרך ש",
    "ראו איך",
    "שימו לב ל",
    "תבדקו את",
    "תסתכלו מקרוב על",
    "אתם יכולים לראות",
    "תראו איך",
    "קחו רגע לראות",
    "העין שלכם כנראה נמשכת ל",
  ],
};

/**
 * Comparison phrases
 */
const COMPARISON_PHRASES: Record<Language, string[]> = {
  en: [
    "It's almost like",
    "Think of it as",
    "Imagine",
    "It's a bit like",
    "You know how",
    "It reminds me of",
    "Picture",
    "It's the equivalent of",
    "Kind of like when",
    "Similar to how",
  ],
  es: [
    "Es casi como",
    "Piensa en ello como",
    "Imagina",
    "Es un poco como",
    "Sabes cómo",
    "Me recuerda a",
    "Imagina",
    "Es el equivalente de",
    "Como cuando",
    "Similar a cómo",
  ],
  he: [
    "זה כמעט כמו",
    "תחשבו על זה כ",
    "תדמיינו",
    "זה קצת כמו",
    "אתם יודעים איך",
    "זה מזכיר לי",
    "תדמיינו",
    "זה המקבילה ל",
    "קצת כמו כש",
    "דומה לאיך ש",
  ],
};

/**
 * Curiosity questions that invite discovery
 */
const CURIOSITY_QUESTIONS: Record<Language, string[]> = {
  en: [
    "What do you think is happening here?",
    "What catches your eye first?",
    "Does this remind you of anything?",
    "What mood does this create?",
    "What would you title this?",
    "How does this make you feel?",
    "What story do you see?",
    "What's the first word that comes to mind?",
    "If you could step into this, where would you go?",
    "What would this sound like?",
  ],
  es: [
    "¿Qué crees que está pasando aquí?",
    "¿Qué es lo primero que te llama la atención?",
    "¿Te recuerda algo esto?",
    "¿Qué estado de ánimo crea esto?",
    "¿Cómo titularías esto?",
    "¿Cómo te hace sentir esto?",
    "¿Qué historia ves?",
    "¿Cuál es la primera palabra que te viene a la mente?",
  ],
  he: [
    "מה לדעתכם קורה כאן?",
    "מה תופס את העין שלכם קודם?",
    "האם זה מזכיר לכם משהו?",
    "איזה מצב רוח זה יוצר?",
    "איך הייתם קוראים לזה?",
    "איך זה גורם לכם להרגיש?",
    "איזה סיפור אתם רואים?",
    "מה המילה הראשונה שעולה לכם?",
  ],
};

/**
 * Sensation descriptions - how art feels
 */
const SENSATION_PHRASES: Record<Language, string[]> = {
  en: [
    "There's a feeling of",
    "You can almost sense",
    "It has this quality of",
    "There's something",
    "It feels like",
    "The whole thing has this",
    "You get this sense of",
    "There's an energy here that's",
  ],
  es: [
    "Hay una sensación de",
    "Casi puedes sentir",
    "Tiene esta cualidad de",
    "Hay algo",
    "Se siente como",
    "Todo esto tiene este",
    "Tienes esta sensación de",
  ],
  he: [
    "יש פה תחושה של",
    "אתם כמעט יכולים להרגיש",
    "יש לזה איכות של",
    "יש משהו",
    "זה מרגיש כמו",
    "לכל זה יש את ה",
    "יש לכם תחושה של",
  ],
};

/**
 * Secret/hidden detail phrases
 */
const SECRET_PHRASES: Record<Language, string[]> = {
  en: [
    "Here's something most people miss:",
    "If you look closely,",
    "There's a hidden detail here —",
    "Not many people notice, but",
    "Here's a secret:",
    "The thing that really gets me is",
    "What's amazing is this small thing:",
    "Tucked away in the corner,",
  ],
  es: [
    "Aquí hay algo que la mayoría no ve:",
    "Si miras de cerca,",
    "Hay un detalle oculto aquí —",
    "No mucha gente nota, pero",
    "Aquí hay un secreto:",
    "Lo que realmente me impresiona es",
  ],
  he: [
    "הנה משהו שרוב האנשים מפספסים:",
    "אם תסתכלו מקרוב,",
    "יש פה פרט נסתר —",
    "לא הרבה אנשים שמים לב, אבל",
    "הנה סוד:",
    "מה שבאמת תופס אותי זה",
  ],
};

/**
 * Optional detail offers (for dates, names, etc.)
 */
const OPTIONAL_DETAIL_OFFERS: Record<Language, string[]> = {
  en: [
    "If you're curious about the specifics,",
    "For the history buffs:",
    "The nerdy details, if you want them:",
    "Want the backstory?",
    "If you like the facts:",
    "For those who want to know:",
    "The official story is:",
    "If dates matter to you:",
  ],
  es: [
    "Si tienes curiosidad por los detalles,",
    "Para los aficionados a la historia:",
    "Los detalles técnicos, si los quieres:",
    "¿Quieres la historia?",
    "Si te gustan los datos:",
    "Para los que quieren saber:",
  ],
  he: [
    "אם אתם סקרנים לגבי הפרטים,",
    "לחובבי ההיסטוריה:",
    "הפרטים הטכניים, אם אתם רוצים:",
    "רוצים את הסיפור?",
    "אם אתם אוהבים עובדות:",
    "למי שרוצה לדעת:",
  ],
};

/**
 * Relatable modern analogies for art concepts
 */
const MODERN_ANALOGIES: Record<string, Record<Language, string>> = {
  impressionism: {
    en: "It's like the difference between a sharp photo and one that captures the feeling of a moment — blurry, but somehow more true.",
    es: "Es como la diferencia entre una foto nítida y una que captura la sensación del momento — borrosa, pero de alguna manera más verdadera.",
    he: "זה כמו ההבדל בין תמונה חדה לכזו שתופסת את התחושה של הרגע — מטושטשת, אבל איכשהו יותר אמיתית.",
  },
  abstract: {
    en: "Think of it like music — you don't need to 'understand' it to feel something.",
    es: "Piénsalo como la música — no necesitas 'entenderla' para sentir algo.",
    he: "תחשבו על זה כמו מוזיקה — אתם לא צריכים 'להבין' אותה כדי להרגיש משהו.",
  },
  renaissance: {
    en: "These artists were basically the special effects wizards of their time — people couldn't believe what they were seeing.",
    es: "Estos artistas eran básicamente los magos de efectos especiales de su época.",
    he: "האמנים האלה היו בעצם קוסמי האפקטים המיוחדים של הזמן שלהם — אנשים לא האמינו למה שהם רואים.",
  },
  baroque: {
    en: "It's the IMAX of the 1600s — drama turned up to eleven.",
    es: "Es el IMAX del siglo XVII — drama al máximo.",
    he: "זה ה-IMAX של שנות ה-1600 — דרמה במקסימום.",
  },
  portrait: {
    en: "This was their Instagram profile picture — except it took months and cost a fortune.",
    es: "Esta era su foto de perfil de Instagram — excepto que tomó meses y costó una fortuna.",
    he: "זו הייתה תמונת הפרופיל שלהם באינסטגרם — רק שזה לקח חודשים ועלה הון.",
  },
  landscape: {
    en: "Before photography, this was how you showed people what you'd seen — you had to paint it.",
    es: "Antes de la fotografía, así es como mostrabas a la gente lo que habías visto — tenías que pintarlo.",
    he: "לפני הצילום, ככה הראית לאנשים מה ראית — היית צריך לצייר את זה.",
  },
  sculpture: {
    en: "Imagine carving this from a single block — one wrong move and you're starting over. There's no undo.",
    es: "Imagina tallar esto de un solo bloque — un movimiento en falso y empiezas de nuevo. No hay deshacer.",
    he: "תדמיינו לפסל את זה מגוש אחד — תנועה לא נכונה ואתם מתחילים מחדש. אין ביטול.",
  },
  modernArt: {
    en: "It's less about 'what is it' and more about 'what does it do to you'.",
    es: "Se trata menos de 'qué es' y más de 'qué te hace sentir'.",
    he: "זה פחות על 'מה זה' ויותר על 'מה זה עושה לכם'.",
  },
  religious: {
    en: "In a time when most people couldn't read, art was how you told the stories that mattered.",
    es: "En una época en que la mayoría no podía leer, el arte era cómo contabas las historias importantes.",
    he: "בתקופה שרוב האנשים לא יכלו לקרוא, אמנות הייתה הדרך לספר את הסיפורים החשובים.",
  },
  stillLife: {
    en: "Everything here means something — the wilted flower, the half-empty glass. It's all coded messages about life and time.",
    es: "Todo aquí significa algo — la flor marchita, el vaso medio vacío. Son mensajes codificados sobre la vida y el tiempo.",
    he: "הכל פה אומר משהו — הפרח הכמוש, הכוס החצי ריקה. כל זה מסרים מוצפנים על החיים והזמן.",
  },
};

/**
 * Get a random item from an array
 */
function randomFrom<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

/**
 * Get an observation starter
 */
export function getObservationStarter(language: Language): string {
  return randomFrom(OBSERVATION_STARTERS[language]);
}

/**
 * Get a comparison phrase
 */
export function getComparisonPhrase(language: Language): string {
  return randomFrom(COMPARISON_PHRASES[language]);
}

/**
 * Get a curiosity question
 */
export function getCuriosityQuestion(language: Language): string {
  return randomFrom(CURIOSITY_QUESTIONS[language]);
}

/**
 * Get a sensation phrase
 */
export function getSensationPhrase(language: Language): string {
  return randomFrom(SENSATION_PHRASES[language]);
}

/**
 * Get a secret phrase
 */
export function getSecretPhrase(language: Language): string {
  return randomFrom(SECRET_PHRASES[language]);
}

/**
 * Get an optional detail offer
 */
export function getOptionalDetailOffer(language: Language): string {
  return randomFrom(OPTIONAL_DETAIL_OFFERS[language]);
}

/**
 * Get a modern analogy for an art style
 */
export function getModernAnalogy(artStyle: string, language: Language): string | null {
  const analogy = MODERN_ANALOGIES[artStyle.toLowerCase()];
  return analogy ? analogy[language] : null;
}

/**
 * Detect art style from text
 */
export function detectArtStyle(text: string): string | null {
  const lowerText = text.toLowerCase();
  
  if (lowerText.includes("impressionist") || lowerText.includes("monet") || lowerText.includes("renoir")) {
    return "impressionism";
  }
  if (lowerText.includes("abstract") || lowerText.includes("kandinsky") || lowerText.includes("mondrian")) {
    return "abstract";
  }
  if (lowerText.includes("renaissance") || lowerText.includes("leonardo") || lowerText.includes("michelangelo")) {
    return "renaissance";
  }
  if (lowerText.includes("baroque") || lowerText.includes("caravaggio") || lowerText.includes("rembrandt")) {
    return "baroque";
  }
  if (lowerText.includes("portrait")) {
    return "portrait";
  }
  if (lowerText.includes("landscape") || lowerText.includes("nature") || lowerText.includes("scenery")) {
    return "landscape";
  }
  if (lowerText.includes("sculpture") || lowerText.includes("statue") || lowerText.includes("bronze") || lowerText.includes("marble")) {
    return "sculpture";
  }
  if (lowerText.includes("modern") || lowerText.includes("contemporary") || lowerText.includes("20th century")) {
    return "modernArt";
  }
  if (lowerText.includes("religious") || lowerText.includes("biblical") || lowerText.includes("madonna") || lowerText.includes("christ")) {
    return "religious";
  }
  if (lowerText.includes("still life") || lowerText.includes("flowers") || lowerText.includes("fruit") || lowerText.includes("table")) {
    return "stillLife";
  }
  
  return null;
}

/**
 * Transform a fact into a discovery
 */
export function transformToDiscovery(
  factText: string,
  language: Language,
  type: DiscoveryType = "observation"
): string {
  switch (type) {
    case "observation":
      return `${getObservationStarter(language)} ${factText.toLowerCase()}`;
    case "comparison":
      return `${getComparisonPhrase(language)} ${factText.toLowerCase()}`;
    case "question":
      return getCuriosityQuestion(language);
    case "sensation":
      return `${getSensationPhrase(language)} ${factText.toLowerCase()}`;
    case "secret":
      return `${getSecretPhrase(language)} ${factText}`;
    default:
      return factText;
  }
}

/**
 * Extract optional details (dates, names) from text
 */
export function extractOptionalDetails(text: string): {
  mainText: string;
  optionalDetails: string[];
} {
  const optionalDetails: string[] = [];
  let mainText = text;
  
  // Extract year patterns like "1503" or "in 1503" or "from 1503"
  const yearPattern = /(?:in |from |around |circa |c\. ?)?\b(1[0-9]{3}|20[0-2][0-9])\b(?:\s?[-–]\s?\d{4})?/gi;
  const years = mainText.match(yearPattern);
  if (years) {
    optionalDetails.push(...years);
    // Remove years from main text but keep flow
    mainText = mainText.replace(yearPattern, "").replace(/\s+/g, " ").trim();
  }
  
  // Extract "by [Artist Name]" patterns
  const byArtistPattern = /by ([A-Z][a-z]+ (?:[A-Z][a-z]+ )*[A-Z][a-z]+)/g;
  const artists = [...mainText.matchAll(byArtistPattern)];
  if (artists.length > 0) {
    for (const match of artists) {
      optionalDetails.push(`by ${match[1]}`);
    }
  }
  
  return { mainText, optionalDetails };
}

/**
 * Wrap optional details with an offer
 */
export function wrapOptionalDetails(
  details: string[],
  language: Language
): string {
  if (details.length === 0) return "";
  
  const offer = getOptionalDetailOffer(language);
  return `${offer} ${details.join(", ")}.`;
}

/**
 * Transform lecture-style content into discovery content
 */
export function transformToDiscoveryMode(
  content: string,
  language: Language,
  includeAnalogy: boolean = true
): {
  discoveryContent: string;
  optionalDetails: string;
  analogy: string | null;
} {
  // Extract optional details
  const { mainText, optionalDetails } = extractOptionalDetails(content);
  
  // Detect art style for potential analogy
  const artStyle = detectArtStyle(content);
  const analogy = includeAnalogy && artStyle ? getModernAnalogy(artStyle, language) : null;
  
  // Transform the main text
  let discoveryContent = mainText;
  
  // Replace "This is" with observation starters
  discoveryContent = discoveryContent.replace(
    /^This is /i,
    `${getObservationStarter(language)} `
  );
  
  // Replace "was created" with more active language
  discoveryContent = discoveryContent.replace(
    /was created/gi,
    "came to life"
  );
  
  // Replace "depicts" with more engaging language
  discoveryContent = discoveryContent.replace(
    /depicts/gi,
    "shows us"
  );
  
  // Replace "represents" 
  discoveryContent = discoveryContent.replace(
    /represents/gi,
    "captures"
  );
  
  // Format optional details
  const optionalDetailsText = wrapOptionalDetails(optionalDetails, language);
  
  return {
    discoveryContent,
    optionalDetails: optionalDetailsText,
    analogy,
  };
}

/**
 * Generate a discovery-focused hook for a stop
 */
export function generateDiscoveryHook(
  title: string,
  description: string,
  language: Language
): string {
  const hooks: Record<Language, string[]> = {
    en: [
      `Look at this and just... take it in for a second.`,
      `Something about this always stops people.`,
      `Here's one that tends to surprise people.`,
      `Stand here with me for a moment.`,
      `This one has a secret. Can you find it?`,
      `What's the first thing you notice?`,
    ],
    es: [
      `Mira esto y simplemente... absórbelo por un segundo.`,
      `Algo sobre esto siempre detiene a la gente.`,
      `Aquí hay uno que tiende a sorprender.`,
      `Quédate aquí conmigo un momento.`,
      `Este tiene un secreto. ¿Puedes encontrarlo?`,
      `¿Qué es lo primero que notas?`,
    ],
    he: [
      `תסתכלו על זה ופשוט... תספגו את זה לרגע.`,
      `משהו בזה תמיד עוצר אנשים.`,
      `הנה אחד שנוטה להפתיע.`,
      `עמדו כאן איתי לרגע.`,
      `לזה יש סוד. אתם יכולים למצוא אותו?`,
      `מה הדבר הראשון שאתם שמים לב אליו?`,
    ],
  };
  
  return randomFrom(hooks[language]);
}

/**
 * Generate an observation about visual elements
 */
export function generateVisualObservation(
  language: Language
): string {
  const observations: Record<Language, string[]> = {
    en: [
      "the light hits this section differently",
      "the colors seem to vibrate against each other",
      "there's more going on in the background than you'd think",
      "the texture is actually visible from here",
      "the eyes seem to follow you",
      "this part is deliberately unfinished",
      "the proportions are slightly off — on purpose",
      "there's movement frozen in a single moment",
    ],
    es: [
      "la luz golpea esta sección de manera diferente",
      "los colores parecen vibrar entre sí",
      "hay más sucediendo en el fondo de lo que pensarías",
      "la textura es visible desde aquí",
      "los ojos parecen seguirte",
      "esta parte está deliberadamente sin terminar",
    ],
    he: [
      "האור פוגע בחלק הזה אחרת",
      "הצבעים נראים רוטטים אחד מול השני",
      "יש יותר קורה ברקע ממה שהייתם חושבים",
      "המרקם בעצם נראה מכאן",
      "העיניים נראות כאילו הן עוקבות אחריכם",
      "החלק הזה לא גמור בכוונה",
    ],
  };
  
  return `${getObservationStarter(language)} ${randomFrom(observations[language])}.`;
}
