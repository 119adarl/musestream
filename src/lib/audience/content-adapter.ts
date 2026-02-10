/**
 * Content Adapter
 * Adapts tour content based on audience type and preferences
 */

import type { Language } from "../i18n/languages";
import type { AudienceType, AudienceProfile, AudienceConfig, FamilyOptions } from "./types";
import { getAudienceProfile } from "./types";

/**
 * Content adaptation result
 */
export interface AdaptedContent {
  /** Main narrative text */
  narrative: string;
  /** Optional interactive question */
  interactiveQuestion?: string;
  /** Optional fun fact */
  funFact?: string;
  /** Optional academic reference */
  reference?: string;
  /** Optional hands-on activity */
  activity?: string;
  /** Transition phrase */
  transition: string;
}

/**
 * Opening phrases by audience type and language
 */
const OPENING_PHRASES: Record<AudienceType, Record<Language, string[]>> = {
  family: {
    en: [
      "Hey everyone, look at this!",
      "Okay kids, gather around!",
      "Who can spot something special here?",
      "Ready for a cool discovery?",
      "Let's play a little game...",
    ],
    es: [
      "¡Miren todos esto!",
      "¡Niños, vengan aquí!",
      "¿Quién puede ver algo especial aquí?",
      "¿Listos para un descubrimiento genial?",
      "Vamos a jugar un juego...",
    ],
    he: [
      "היי כולם, תסתכלו על זה!",
      "בואו הנה ילדים!",
      "מי יכול למצוא משהו מיוחד כאן?",
      "מוכנים לגילוי מגניב?",
      "בואו נשחק משחק קטן...",
    ],
  },
  expert: {
    en: [
      "This piece presents a particularly interesting case study.",
      "Art historians have long debated...",
      "The provenance of this work reveals...",
      "From a technical standpoint, we observe...",
      "The scholarly consensus suggests...",
    ],
    es: [
      "Esta pieza presenta un caso de estudio particularmente interesante.",
      "Los historiadores del arte han debatido durante mucho tiempo...",
      "La procedencia de esta obra revela...",
      "Desde un punto de vista técnico, observamos...",
      "El consenso académico sugiere...",
    ],
    he: [
      "יצירה זו מציגה מקרה מחקר מעניין במיוחד.",
      "היסטוריונים של אמנות דנו רבות...",
      "מקור היצירה מגלה...",
      "מבחינה טכנית, אנו רואים...",
      "הקונצנזוס האקדמי מציע...",
    ],
  },
  casual: {
    en: [
      "So here's something really interesting...",
      "You're going to love this one.",
      "Let me tell you the story behind this...",
      "This is one of my favorites to share.",
      "Here's a piece with a fascinating history.",
    ],
    es: [
      "Aquí hay algo realmente interesante...",
      "Te va a encantar esto.",
      "Déjame contarte la historia detrás de esto...",
      "Este es uno de mis favoritos para compartir.",
      "Aquí hay una pieza con una historia fascinante.",
    ],
    he: [
      "אז הנה משהו ממש מעניין...",
      "אתם תאהבו את זה.",
      "תנו לי לספר לכם את הסיפור מאחורי זה...",
      "זה אחד האהובים עליי לשתף.",
      "הנה יצירה עם היסטוריה מרתקת.",
    ],
  },
  group: {
    en: [
      "Everyone, let's take a moment to appreciate...",
      "For those joining us, here we have...",
      "This is a highlight of our collection...",
      "Please gather around as we explore...",
      "Let me share something remarkable with you all.",
    ],
    es: [
      "Todos, tomemos un momento para apreciar...",
      "Para los que se nos unen, aquí tenemos...",
      "Este es un punto destacado de nuestra colección...",
      "Por favor, acérquense mientras exploramos...",
      "Déjenme compartir algo notable con todos ustedes.",
    ],
    he: [
      "כולם, בואו ניקח רגע להעריך...",
      "למצטרפים אלינו, כאן יש לנו...",
      "זו נקודת דגש באוסף שלנו...",
      "אנא התקבצו בזמן שנחקור...",
      "הרשו לי לשתף אתכם במשהו יוצא דופן.",
    ],
  },
  student: {
    en: [
      "Let's analyze this together...",
      "Think about this as you look...",
      "Here's a learning moment...",
      "Consider how the artist...",
      "This connects to what we discussed about...",
    ],
    es: [
      "Analicemos esto juntos...",
      "Piensa en esto mientras miras...",
      "Aquí hay un momento de aprendizaje...",
      "Considera cómo el artista...",
      "Esto se conecta con lo que discutimos sobre...",
    ],
    he: [
      "בואו ננתח את זה יחד...",
      "חשבו על זה בזמן שאתם מסתכלים...",
      "הנה רגע למידה...",
      "חשבו איך האמן...",
      "זה מתחבר למה שדיברנו על...",
    ],
  },
  accessible: {
    en: [
      "Now I'll describe what's in front of us...",
      "Taking our time, let me walk you through...",
      "Here's a detailed look at...",
      "I'll paint a picture for you...",
      "Let me share what we're experiencing...",
    ],
    es: [
      "Ahora describiré lo que tenemos delante...",
      "Tomando nuestro tiempo, déjame guiarte...",
      "Aquí hay una mirada detallada a...",
      "Te pintaré una imagen...",
      "Déjame compartir lo que estamos experimentando...",
    ],
    he: [
      "עכשיו אתאר מה לפנינו...",
      "לאט לאט, תנו לי להדריך אתכם...",
      "הנה מבט מפורט על...",
      "אצייר לכם תמונה...",
      "הרשו לי לשתף מה שאנחנו חווים...",
    ],
  },
};

/**
 * Interactive questions for kids/families
 */
const INTERACTIVE_QUESTIONS: Record<Language, {
  lookFor: string[];
  count: string[];
  imagine: string[];
  feel: string[];
}> = {
  en: {
    lookFor: [
      "Can you find something blue in this painting?",
      "How many animals can you spot?",
      "Who can find the hidden symbol?",
      "Look for the smallest detail you can find!",
      "Can you spot what doesn't belong?",
    ],
    count: [
      "Let's count how many people are in this scene.",
      "How many different colors can you see?",
      "Count the shapes you recognize!",
    ],
    imagine: [
      "If you could step into this painting, what would you do?",
      "What do you think happens next in this story?",
      "Imagine you're the artist - what would you add?",
      "What sound do you think this scene would make?",
    ],
    feel: [
      "How does this artwork make you feel?",
      "Is this a happy or sad picture? Why?",
      "Would you want to visit this place?",
    ],
  },
  es: {
    lookFor: [
      "¿Pueden encontrar algo azul en esta pintura?",
      "¿Cuántos animales pueden ver?",
      "¿Quién puede encontrar el símbolo escondido?",
      "¡Busquen el detalle más pequeño que puedan encontrar!",
    ],
    count: [
      "Contemos cuántas personas hay en esta escena.",
      "¿Cuántos colores diferentes pueden ver?",
    ],
    imagine: [
      "Si pudieran entrar en esta pintura, ¿qué harían?",
      "¿Qué creen que pasa después en esta historia?",
    ],
    feel: [
      "¿Cómo les hace sentir esta obra de arte?",
      "¿Es una imagen feliz o triste? ¿Por qué?",
    ],
  },
  he: {
    lookFor: [
      "האם אתם יכולים למצוא משהו כחול בציור הזה?",
      "כמה חיות אתם יכולים לזהות?",
      "מי יכול למצוא את הסמל המוסתר?",
      "חפשו את הפרט הכי קטן שאתם יכולים למצוא!",
    ],
    count: [
      "בואו נספור כמה אנשים יש בסצנה הזו.",
      "כמה צבעים שונים אתם רואים?",
    ],
    imagine: [
      "אם הייתם יכולים להיכנס לציור הזה, מה הייתם עושים?",
      "מה לדעתכם קורה אחר כך בסיפור הזה?",
    ],
    feel: [
      "איך היצירה הזו גורמת לכם להרגיש?",
      "האם זו תמונה עצובה או שמחה? למה?",
    ],
  },
};

/**
 * Academic references templates
 *
 * IMPORTANT: These templates provide scholarly FRAMING, not specific CITATIONS.
 * The system does NOT have access to specific journal articles, DOIs, or page
 * numbers. Templates MUST NOT imply they cite a specific named scholar (the
 * {scholar} placeholder was removed — it would be filled with an invented name).
 *
 * Art History Professors flagged the previous "{scholar}" template as
 * intellectually dishonest: it created the appearance of citing a real
 * publication when no specific publication was actually referenced.
 */
const ACADEMIC_TEMPLATES: Record<Language, {
  attribution: string[];
  technique: string[];
  historical: string[];
  comparative: string[];
}> = {
  en: {
    attribution: [
      "According to the museum's collection records,",
      "Attribution research for this piece indicates",
      "The provenance documentation indicates",
      "Based on catalogued records,",
    ],
    technique: [
      "The artist employed a technique known as",
      "Note the distinctive brushwork characteristic of",
      "The medium and materials reveal",
      "Technical analysis has shown",
    ],
    historical: [
      "In the context of the {period} period,",
      "This work was created during a pivotal moment when",
      "Contemporary accounts from the era describe",
      "The historical significance lies in",
    ],
    comparative: [
      "Compare this with the artist's earlier work",
      "In contrast to the {school} tradition,",
      "This represents a departure from",
      "Notice the stylistic influence of {influence}",
    ],
  },
  es: {
    attribution: [
      "Según las notas curatoriales del museo,",
      "La atribución fue confirmada por",
      "La investigación académica sugiere",
    ],
    technique: [
      "El artista empleó una técnica conocida como",
      "Note el trabajo de pincel distintivo",
      "El medio y los materiales revelan",
    ],
    historical: [
      "En el contexto del período {period},",
      "Esta obra fue creada durante un momento crucial cuando",
    ],
    comparative: [
      "Compare esto con el trabajo anterior del artista",
      "En contraste con la tradición {school},",
    ],
  },
  he: {
    attribution: [
      "לפי הערות האוצר של המוזיאון,",
      "הייחוס אושר על ידי",
      "מחקר אקדמי מציע",
    ],
    technique: [
      "האמן השתמש בטכניקה הידועה כ",
      "שימו לב למשיכות המכחול האופייניות",
      "החומרים והמדיום מגלים",
    ],
    historical: [
      "בהקשר של תקופת {period},",
      "יצירה זו נוצרה ברגע מכריע כאשר",
    ],
    comparative: [
      "השוו זאת לעבודה המוקדמת של האמן",
      "בניגוד למסורת {school},",
    ],
  },
};

/**
 * Fun facts templates for casual/family audiences
 */
const FUN_FACT_INTROS: Record<Language, string[]> = {
  en: [
    "Here's a fun fact:",
    "You might not know this, but...",
    "Here's something surprising:",
    "A little secret about this piece:",
    "Guess what?",
  ],
  es: [
    "Un dato curioso:",
    "Quizás no sepan esto, pero...",
    "Algo sorprendente:",
    "Un pequeño secreto sobre esta pieza:",
    "¿Adivinen qué?",
  ],
  he: [
    "הנה עובדה מעניינת:",
    "אולי לא ידעתם את זה, אבל...",
    "הנה משהו מפתיע:",
    "סוד קטן על היצירה הזו:",
    "נחשו מה?",
  ],
};

/**
 * Hands-on activities for families
 */
const ACTIVITIES: Record<Language, string[]> = {
  en: [
    "Try striking the same pose as the figure in the painting!",
    "Close your eyes and describe what you remember.",
    "Draw a quick sketch of your favorite part.",
    "Find three things in this artwork that start with the same letter.",
    "Take turns being the tour guide - what would YOU say about this?",
  ],
  es: [
    "¡Intenten hacer la misma pose que la figura en la pintura!",
    "Cierren los ojos y describan lo que recuerdan.",
    "Hagan un boceto rápido de su parte favorita.",
    "Encuentren tres cosas que empiecen con la misma letra.",
  ],
  he: [
    "נסו להעמיד את אותה תנוחה כמו הדמות בציור!",
    "עצמו עיניים ותארו מה אתם זוכרים.",
    "צרו סקיצה מהירה של החלק האהוב עליכם.",
    "מצאו שלושה דברים שמתחילים באותה אות.",
  ],
};

/**
 * Transition phrases by audience
 */
const TRANSITIONS: Record<AudienceType, Record<Language, string[]>> = {
  family: {
    en: [
      "Ready for the next adventure?",
      "Let's go see what's next!",
      "Who's excited for the next stop?",
      "Race you to the next one! (Just kidding, walk please!)",
    ],
    es: [
      "¿Listos para la próxima aventura?",
      "¡Vamos a ver qué sigue!",
      "¿Quién está emocionado por la próxima parada?",
    ],
    he: [
      "מוכנים להרפתקה הבאה?",
      "בואו נראה מה הבא!",
      "מי מתרגש לתחנה הבאה?",
    ],
  },
  expert: {
    en: [
      "Shall we proceed to the next work?",
      "The following piece provides an interesting contrast.",
      "Moving on to examine...",
    ],
    es: [
      "¿Procedemos a la siguiente obra?",
      "La siguiente pieza proporciona un contraste interesante.",
    ],
    he: [
      "נמשיך ליצירה הבאה?",
      "היצירה הבאה מספקת ניגוד מעניין.",
    ],
  },
  casual: {
    en: [
      "Ready when you are!",
      "On to the next one?",
      "There's more to see this way.",
      "Follow me!",
    ],
    es: [
      "¡Cuando estén listos!",
      "¿Al siguiente?",
      "Hay más por ver por aquí.",
    ],
    he: [
      "מוכנים כשאתם מוכנים!",
      "נמשיך להבא?",
      "יש עוד מה לראות לכאן.",
    ],
  },
  group: {
    en: [
      "When everyone is ready, we'll continue.",
      "Please follow along to our next stop.",
      "Take your time, and we'll move on together.",
    ],
    es: [
      "Cuando todos estén listos, continuaremos.",
      "Por favor sígannos a nuestra próxima parada.",
    ],
    he: [
      "כשכולם מוכנים, נמשיך.",
      "אנא עקבו אחרינו לתחנה הבאה.",
    ],
  },
  student: {
    en: [
      "Any questions before we move on?",
      "Think about what we learned as we continue.",
      "Let's take these insights to the next piece.",
    ],
    es: [
      "¿Alguna pregunta antes de continuar?",
      "Piensen en lo que aprendimos mientras continuamos.",
    ],
    he: [
      "שאלות לפני שנמשיך?",
      "חשבו על מה שלמדנו בזמן שממשיכים.",
    ],
  },
  accessible: {
    en: [
      "Take your time. I'll wait until you're ready to continue.",
      "No rush. Let me know when you're ready to move on.",
      "When you're comfortable, we'll head to the next piece.",
    ],
    es: [
      "Tómate tu tiempo. Esperaré hasta que estés listo para continuar.",
      "Sin prisa. Avísame cuando estés listo para seguir.",
    ],
    he: [
      "קחו את הזמן. אני אחכה עד שתהיו מוכנים להמשיך.",
      "אין לחץ. ספרו לי כשאתם מוכנים להמשיך.",
    ],
  },
};

/**
 * Get a random item from an array
 */
function randomChoice<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

/**
 * Adapt content complexity for audience
 */
export function adaptComplexity(
  text: string,
  profile: AudienceProfile,
  language: Language
): string {
  // For low complexity (kids/family), simplify language
  if (profile.content.complexity <= 2) {
    // Remove parenthetical asides
    text = text.replace(/\([^)]+\)/g, "");
    // Shorten long sentences by splitting at "which" and "that"
    if (text.length > 150) {
      text = text.replace(/,?\s*which\s+/gi, ". It ");
      text = text.replace(/,?\s*that\s+is\s+/gi, ". This is ");
    }
  }
  
  // For high complexity (expert), keep as-is or enhance
  return text;
}

/**
 * Generate opening phrase for audience
 */
export function getOpeningPhrase(
  audienceType: AudienceType,
  language: Language
): string {
  const phrases = OPENING_PHRASES[audienceType]?.[language] || OPENING_PHRASES.casual[language];
  return randomChoice(phrases);
}

/**
 * Generate interactive question for kids/families
 */
export function getInteractiveQuestion(
  type: "lookFor" | "count" | "imagine" | "feel",
  language: Language
): string {
  const questions = INTERACTIVE_QUESTIONS[language]?.[type] || [];
  return questions.length > 0 ? randomChoice(questions) : "";
}

/**
 * Get fun fact intro
 */
export function getFunFactIntro(language: Language): string {
  return randomChoice(FUN_FACT_INTROS[language] || FUN_FACT_INTROS.en);
}

/**
 * Get hands-on activity suggestion
 */
export function getActivity(language: Language): string {
  return randomChoice(ACTIVITIES[language] || ACTIVITIES.en);
}

/**
 * Get academic reference template
 */
export function getAcademicTemplate(
  type: "attribution" | "technique" | "historical" | "comparative",
  language: Language
): string {
  const templates = ACADEMIC_TEMPLATES[language]?.[type] || [];
  return templates.length > 0 ? randomChoice(templates) : "";
}

/**
 * Get transition phrase
 */
export function getTransition(
  audienceType: AudienceType,
  language: Language
): string {
  const transitions = TRANSITIONS[audienceType]?.[language] || TRANSITIONS.casual[language];
  return randomChoice(transitions);
}

/**
 * Adapt content for a specific audience
 */
export function adaptContentForAudience(
  baseNarrative: string,
  artworkTitle: string,
  artworkArtist: string | undefined,
  audienceConfig: AudienceConfig,
  language: Language
): AdaptedContent {
  const profile = getAudienceProfile(audienceConfig.type);
  
  // Build adapted content
  const result: AdaptedContent = {
    narrative: "",
    transition: getTransition(audienceConfig.type, language),
  };
  
  // Add opening phrase
  const opening = getOpeningPhrase(audienceConfig.type, language);
  
  // Adapt base narrative complexity
  const adaptedNarrative = adaptComplexity(baseNarrative, profile, language);
  
  // Combine opening and narrative
  result.narrative = `${opening} ${adaptedNarrative}`;
  
  // Add interactive question for families
  if (profile.content.includeQuestions && (audienceConfig.type === "family" || audienceConfig.type === "student")) {
    const questionTypes: Array<"lookFor" | "count" | "imagine" | "feel"> = ["lookFor", "count", "imagine", "feel"];
    result.interactiveQuestion = getInteractiveQuestion(randomChoice(questionTypes), language);
  }
  
  // Add fun fact for casual/family
  if (profile.content.includeFunFacts) {
    result.funFact = getFunFactIntro(language);
    // The actual fun fact would be generated/provided separately
  }
  
  // Add activity for families
  if (profile.content.includeInteractive && audienceConfig.type === "family") {
    result.activity = getActivity(language);
  }
  
  // Add academic reference for experts
  if (profile.content.includeReferences && audienceConfig.type === "expert") {
    result.reference = getAcademicTemplate("attribution", language);
  }
  
  return result;
}

/**
 * Get age-appropriate content adjustments for families
 */
export function getFamilyContentAdjustments(options: FamilyOptions): {
  maxSentenceLength: number;
  useSimpleWords: boolean;
  addVisualPrompts: boolean;
  addPhysicalActivities: boolean;
} {
  // Determine based on youngest child
  const hasToddlers = options.childAgeRanges.includes("toddler");
  const hasYoungKids = options.childAgeRanges.includes("young");
  
  return {
    maxSentenceLength: hasToddlers ? 10 : hasYoungKids ? 15 : 20,
    useSimpleWords: hasToddlers || hasYoungKids,
    addVisualPrompts: true, // Always good for families
    addPhysicalActivities: !options.hasStroller, // Skip if pushing stroller
  };
}
