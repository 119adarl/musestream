/**
 * Discovery Mode System
 * Transforms lecture-style content into discovery-oriented experiences
 * Replaces facts with observations, comparisons, and relatable analogies
 */

import type { Language, FullLanguageRecord } from "./i18n/languages";
import { langRecord, getLocalizedTemplate, langRecordMap } from "./i18n/languages";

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
 * FIRST-PERSON GUIDE VOICE: Speaking as if physically pointing things out
 */
const OBSERVATION_STARTERS: FullLanguageRecord<string[]> = langRecord({
  en: [
    "Come look at this with me —",
    "Let me show you something here —",
    "See what I mean when you look at",
    "Here's what I want you to notice —",
    "Stand here with me and look at",
    "Most people miss this, but check out",
    "Right here — can you see",
    "This is what gets me every time —",
    "Look at this part with me —",
    "I love pointing this out —",
  ],
  es: [
    "Ven a mirar esto conmigo —",
    "Déjame mostrarte algo aquí —",
    "¿Ves lo que quiero decir cuando miras",
    "Esto es lo que quiero que notes —",
    "Párate aquí conmigo y mira",
    "La mayoría no ve esto, pero mira",
    "Justo aquí — ¿puedes ver",
    "Esto es lo que me impacta cada vez —",
    "Mira esta parte conmigo —",
    "Me encanta señalar esto —",
  ],
  he: [
    "בואו להסתכל על זה איתי —",
    "תנו לי להראות לכם משהו כאן —",
    "תראו למה אני מתכוון כשאתם מסתכלים על",
    "הנה מה שאני רוצה שתשימו לב אליו —",
    "עמדו כאן איתי והסתכלו על",
    "רוב האנשים מפספסים את זה, אבל תסתכלו על",
    "ממש כאן — אתם רואים",
    "זה מה שתופס אותי כל פעם —",
    "הסתכלו על החלק הזה איתי —",
    "אני אוהב להצביע על זה —",
  ],
});

/**
 * Comparison phrases
 */
const COMPARISON_PHRASES: FullLanguageRecord<string[]> = langRecord({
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
});

/**
 * Curiosity questions that invite discovery
 * FIRST-PERSON GUIDE VOICE: Conversational, curious together
 */
const CURIOSITY_QUESTIONS: FullLanguageRecord<string[]> = langRecord({
  en: [
    "I'm curious — what do you think is happening here?",
    "Tell me — what catches your eye first?",
    "Does this remind you of anything? I always see something different.",
    "What mood does this put you in? I'd love to know.",
    "If you had to give this a title, what would you call it?",
    "How does this make you feel? I'm genuinely curious.",
    "What story do you see here? Everyone sees something different.",
    "What's the first word that pops into your head?",
    "If you could step into this, where would you go first?",
    "What do you think this would sound like? I always wonder.",
  ],
  es: [
    "Tengo curiosidad — ¿qué crees que está pasando aquí?",
    "Dime — ¿qué te llama la atención primero?",
    "¿Te recuerda algo? Yo siempre veo algo diferente.",
    "¿Qué estado de ánimo te produce? Me encantaría saber.",
    "Si tuvieras que darle un título, ¿cómo lo llamarías?",
    "¿Cómo te hace sentir? Tengo curiosidad genuina.",
    "¿Qué historia ves aquí? Cada persona ve algo diferente.",
    "¿Cuál es la primera palabra que te viene a la mente?",
  ],
  he: [
    "אני סקרן — מה לדעתכם קורה כאן?",
    "ספרו לי — מה תופס את העין שלכם קודם?",
    "זה מזכיר לכם משהו? אני תמיד רואה משהו אחר.",
    "איזה מצב רוח זה מעלה לכם? אני באמת רוצה לדעת.",
    "אם הייתם צריכים לתת לזה שם, איך הייתם קוראים לזה?",
    "איך זה גורם לכם להרגיש? אני באמת סקרן.",
    "איזה סיפור אתם רואים כאן? כל אחד רואה משהו אחר.",
    "מה המילה הראשונה שקופצת לכם לראש?",
  ],
});

/**
 * Sensation descriptions - how art feels
 * FIRST-PERSON GUIDE VOICE: Sharing personal experience
 */
const SENSATION_PHRASES: FullLanguageRecord<string[]> = langRecord({
  en: [
    "I always get this feeling of",
    "Can you sense that? There's this",
    "What strikes me is this quality of",
    "Here's what I feel when I look at this —",
    "Every time I stand here, I feel",
    "The whole thing gives me this sense of",
    "Do you feel that? That",
    "There's an energy here that always gets me —",
  ],
  es: [
    "Siempre tengo esta sensación de",
    "¿Puedes sentir eso? Hay este",
    "Lo que me impacta es esta cualidad de",
    "Esto es lo que siento cuando miro esto —",
    "Cada vez que estoy aquí, siento",
    "Todo me da esta sensación de",
    "¿Sientes eso? Ese",
  ],
  he: [
    "תמיד יש לי את התחושה הזו של",
    "אתם מרגישים את זה? יש את ה",
    "מה שפוגע בי זה האיכות הזו של",
    "הנה מה שאני מרגיש כשאני מסתכל על זה —",
    "כל פעם שאני עומד כאן, אני מרגיש",
    "הכל נותן לי את התחושה הזו של",
    "מרגישים את זה? את ה",
  ],
});

/**
 * Secret/hidden detail phrases
 * FIRST-PERSON GUIDE VOICE: Sharing insider knowledge
 */
const SECRET_PHRASES: FullLanguageRecord<string[]> = langRecord({
  en: [
    "Okay, let me show you something most people miss:",
    "Come closer with me. If you look right here,",
    "Here's my favorite hidden detail —",
    "I love pointing this out — not many people notice, but",
    "Let me tell you a secret about this one:",
    "Here's the thing that really gets me —",
    "This little detail amazes me every time:",
    "Look here, tucked away in the corner —",
  ],
  es: [
    "Bien, déjame mostrarte algo que la mayoría no ve:",
    "Acércate conmigo. Si miras justo aquí,",
    "Este es mi detalle oculto favorito —",
    "Me encanta señalar esto — no mucha gente lo nota, pero",
    "Déjame contarte un secreto sobre esto:",
    "Esto es lo que realmente me impacta —",
  ],
  he: [
    "אוקיי, תנו לי להראות לכם משהו שרוב האנשים מפספסים:",
    "התקרבו איתי. אם תסתכלו ממש כאן,",
    "הנה הפרט הנסתר האהוב עליי —",
    "אני אוהב להצביע על זה — לא הרבה אנשים שמים לב, אבל",
    "תנו לי לספר לכם סוד על זה:",
    "הנה הדבר שבאמת תופס אותי —",
  ],
});

/**
 * Optional detail offers (for dates, names, etc.)
 * FIRST-PERSON GUIDE VOICE: Offering to share more
 */
const OPTIONAL_DETAIL_OFFERS: FullLanguageRecord<string[]> = langRecord({
  en: [
    "If you want the specifics, I can tell you —",
    "For my fellow history nerds out there —",
    "I'll give you the nerdy details if you want them:",
    "Want me to tell you the backstory?",
    "If you're into the facts, here's the deal:",
    "For those who want to know more, I've got you:",
    "The official story goes like this:",
    "If dates and names matter to you, here they are:",
  ],
  es: [
    "Si quieres los detalles específicos, puedo contarte —",
    "Para mis compañeros aficionados a la historia —",
    "Te doy los detalles técnicos si los quieres:",
    "¿Quieres que te cuente la historia completa?",
    "Si te gustan los datos, aquí va:",
    "Para los que quieren saber más, aquí tienen:",
  ],
  he: [
    "אם אתם רוצים את הפרטים הספציפיים, אני יכול לספר —",
    "לחובבי ההיסטוריה שביניכם —",
    "אני אתן לכם את הפרטים הטכניים אם אתם רוצים:",
    "רוצים שאספר לכם את הסיפור המלא?",
    "אם אתם אוהבים עובדות, הנה העניין:",
    "למי שרוצה לדעת עוד, הנה:",
  ],
});

/**
 * Relatable modern analogies for art concepts
 */
const MODERN_ANALOGIES: Record<string, FullLanguageRecord<string>> = langRecordMap({
  impressionism: langRecord({
    en: "It's like the difference between a sharp photo and one that captures the feeling of a moment — blurry, but somehow more true.",
    es: "Es como la diferencia entre una foto nítida y una que captura la sensación del momento — borrosa, pero de alguna manera más verdadera.",
    he: "זה כמו ההבדל בין תמונה חדה לכזו שתופסת את התחושה של הרגע — מטושטשת, אבל איכשהו יותר אמיתית.",
  }),
  abstract: langRecord({
    en: "Think of it like music — you don't need to 'understand' it to feel something.",
    es: "Piénsalo como la música — no necesitas 'entenderla' para sentir algo.",
    he: "תחשבו על זה כמו מוזיקה — אתם לא צריכים 'להבין' אותה כדי להרגיש משהו.",
  }),
  renaissance: langRecord({
    en: "These artists were basically the special effects wizards of their time — people couldn't believe what they were seeing.",
    es: "Estos artistas eran básicamente los magos de efectos especiales de su época.",
    he: "האמנים האלה היו בעצם קוסמי האפקטים המיוחדים של הזמן שלהם — אנשים לא האמינו למה שהם רואים.",
  }),
  baroque: langRecord({
    en: "It's the IMAX of the 1600s — drama turned up to eleven.",
    es: "Es el IMAX del siglo XVII — drama al máximo.",
    he: "זה ה-IMAX של שנות ה-1600 — דרמה במקסימום.",
  }),
  portrait: langRecord({
    en: "This was their Instagram profile picture — except it took months and cost a fortune.",
    es: "Esta era su foto de perfil de Instagram — excepto que tomó meses y costó una fortuna.",
    he: "זו הייתה תמונת הפרופיל שלהם באינסטגרם — רק שזה לקח חודשים ועלה הון.",
  }),
  landscape: langRecord({
    en: "Before photography, this was how you showed people what you'd seen — you had to paint it.",
    es: "Antes de la fotografía, así es como mostrabas a la gente lo que habías visto — tenías que pintarlo.",
    he: "לפני הצילום, ככה הראית לאנשים מה ראית — היית צריך לצייר את זה.",
  }),
  sculpture: langRecord({
    en: "Imagine carving this from a single block — one wrong move and you're starting over. There's no undo.",
    es: "Imagina tallar esto de un solo bloque — un movimiento en falso y empiezas de nuevo. No hay deshacer.",
    he: "תדמיינו לפסל את זה מגוש אחד — תנועה לא נכונה ואתם מתחילים מחדש. אין ביטול.",
  }),
  modernArt: langRecord({
    en: "It's less about 'what is it' and more about 'what does it do to you'.",
    es: "Se trata menos de 'qué es' y más de 'qué te hace sentir'.",
    he: "זה פחות על 'מה זה' ויותר על 'מה זה עושה לכם'.",
  }),
  religious: langRecord({
    en: "In a time when most people couldn't read, art was how you told the stories that mattered.",
    es: "En una época en que la mayoría no podía leer, el arte era cómo contabas las historias importantes.",
    he: "בתקופה שרוב האנשים לא יכלו לקרוא, אמנות הייתה הדרך לספר את הסיפורים החשובים.",
  }),
  stillLife: langRecord({
    en: "Everything here means something — the wilted flower, the half-empty glass. It's all coded messages about life and time.",
    es: "Todo aquí significa algo — la flor marchita, el vaso medio vacío. Son mensajes codificados sobre la vida y el tiempo.",
    he: "הכל פה אומר משהו — הפרח הכמוש, הכוס החצי ריקה. כל זה מסרים מוצפנים על החיים והזמן.",
  }),
});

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
  const hooks: FullLanguageRecord<string[]> = langRecord({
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
  });
  
  return randomFrom(hooks[language]);
}

/**
 * Generate an observation about visual elements
 */
export function generateVisualObservation(
  language: Language
): string {
  const observations: FullLanguageRecord<string[]> = langRecord({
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
  });
  
  return `${getObservationStarter(language)} ${randomFrom(observations[language])}.`;
}
