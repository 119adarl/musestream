import type { Language } from "./i18n/languages";
import { getLocalizedTemplate } from "./i18n/languages";
/**
 * Museum Personality System
 * Generates a personality type based on visit behavior
 * Creates shareable, viral-friendly content
 */

export type MuseumPersonality =
  | "The Scholar"
  | "The Explorer"
  | "The Contemplator"
  | "The Speed Walker"
  | "The Curator"
  | "The Wanderer";

export interface MuseumPersonalityProfile {
  type: MuseumPersonality;
  description: string;
  emoji: string;
  /** Traits that led to this personality */
  traits: string[];
}

export interface VisitSummary {
  museumName: string;
  duration: number; // minutes
  stopsVisited: number;
  totalStops: number;
  averageStopTime: number; // seconds
  questionsAsked: number;
  topicsExplored: string[];
  personality: MuseumPersonalityProfile;
  memorableFacts: string[];
  language: Language;
  /** Social mode for couple / group text */
  socialMode?: "solo" | "date" | "kids" | "friends" | "scholarly";
  /** Couple's favorite stop (from loved ratings) */
  favoriteStopTitle?: string;
}

/**
 * Determine museum personality based on visit behavior
 */
export function determineMuseumPersonality(
  duration: number,
  stopsVisited: number,
  averageStopTime: number,
  questionsAsked: number,
  topicsExplored: string[],
  language: Language = "en"
): MuseumPersonalityProfile {
  const profiles: Record<MuseumPersonality, { en: Omit<MuseumPersonalityProfile, "type" | "traits">; es: Omit<MuseumPersonalityProfile, "type" | "traits">; he: Omit<MuseumPersonalityProfile, "type" | "traits"> }> = {
    "The Scholar": {
      en: {
        description: "You dive deep, ask questions, and seek understanding. Knowledge is your treasure.",
        emoji: "📚",
      },
      es: {
        description: "Te sumerges profundamente, haces preguntas y buscas comprensión. El conocimiento es tu tesoro.",
        emoji: "📚",
      },
      he: {
        description: "אתה צולל לעומק, שואל שאלות ומחפש הבנה. הידע הוא האוצר שלך.",
        emoji: "📚",
      },
    },
    "The Explorer": {
      en: {
        description: "You cover ground, see it all, and discover connections others miss. Adventure awaits!",
        emoji: "🗺️",
      },
      es: {
        description: "Cubres terreno, lo ves todo y descubres conexiones que otros pasan por alto. ¡La aventura te espera!",
        emoji: "🗺️",
      },
      he: {
        description: "אתה מכסה שטח, רואה הכול ומגלה קשרים שאחרים מפספסים. הרפתקה מחכה!",
        emoji: "🗺️",
      },
    },
    "The Contemplator": {
      en: {
        description: "You take your time, reflect deeply, and find meaning in every detail. Patience is your gift.",
        emoji: "🧘",
      },
      es: {
        description: "Te tomas tu tiempo, reflexionas profundamente y encuentras significado en cada detalle. La paciencia es tu don.",
        emoji: "🧘",
      },
      he: {
        description: "אתה לוקח את הזמן, מהרהר לעומק ומוצא משמעות בכל פרט. הסבלנות היא המתנה שלך.",
        emoji: "🧘",
      },
    },
    "The Speed Walker": {
      en: {
        description: "You move with purpose, see the highlights, and make the most of your time. Efficiency is key!",
        emoji: "⚡",
      },
      es: {
        description: "Te mueves con propósito, ves lo más destacado y aprovechas al máximo tu tiempo. ¡La eficiencia es clave!",
        emoji: "⚡",
      },
      he: {
        description: "אתה נע עם מטרה, רואה את הדגשים ומנצל את הזמן שלך. יעילות היא המפתח!",
        emoji: "⚡",
      },
    },
    "The Curator": {
      en: {
        description: "You have discerning taste, focus on quality over quantity, and appreciate the art of curation itself.",
        emoji: "🎨",
      },
      es: {
        description: "Tienes un gusto exquisito, te enfocas en la calidad sobre la cantidad y aprecias el arte de la curaduría en sí.",
        emoji: "🎨",
      },
      he: {
        description: "יש לך טעם מבחין, אתה מתמקד באיכות על פני כמות ומעריך את אמנות האוצרות עצמה.",
        emoji: "🎨",
      },
    },
    "The Wanderer": {
      en: {
        description: "You follow your curiosity, let serendipity guide you, and find beauty in unexpected places.",
        emoji: "🌸",
      },
      es: {
        description: "Sigues tu curiosidad, dejas que la serendipidad te guíe y encuentras belleza en lugares inesperados.",
        emoji: "🌸",
      },
      he: {
        description: "אתה עוקב אחרי הסקרנות שלך, נותן למזל להנחות אותך ומוצא יופי במקומות בלתי צפויים.",
        emoji: "🌸",
      },
    },
  };

  // Analyze behavior to determine personality
  let personality: MuseumPersonality;
  const traits: string[] = [];

  // Helper for trilingual traits
  const getTrait = (en: string, es: string, he: string): string => {
    if (language === "he") return he;
    if (language === "es") return es;
    return en;
  };

  // High questions = Scholar
  if (questionsAsked >= 3) {
    personality = "The Scholar";
    traits.push(getTrait("Asked many questions", "Hizo muchas preguntas", "שאל שאלות רבות"));
    traits.push(getTrait("Sought deep understanding", "Buscó comprensión profunda", "חיפש הבנה עמוקה"));
  }
  // Long average stop time = Contemplator
  else if (averageStopTime > 120) {
    personality = "The Contemplator";
    traits.push(getTrait("Spent long time at each piece", "Pasó mucho tiempo en cada pieza", "בילה זמן רב בכל יצירה"));
    traits.push(getTrait("Reflected deeply", "Reflexionó profundamente", "הרהר לעומק"));
  }
  // Many stops, short time = Speed Walker
  else if (stopsVisited > 8 && averageStopTime < 45) {
    personality = "The Speed Walker";
    traits.push(getTrait("Visited many pieces", "Visitó muchas piezas", "ביקר ביצירות רבות"));
    traits.push(getTrait("Moved with purpose", "Se movió con propósito", "נע עם מטרה"));
  }
  // Many topics explored = Explorer
  else if (topicsExplored.length >= 4) {
    personality = "The Explorer";
    traits.push(getTrait("Explored multiple topics", "Exploró múltiples temas", "חקר נושאים מרובים"));
    traits.push(getTrait("Covered lots of ground", "Cubrió mucho terreno", "כיסה שטח רב"));
  }
  // Selective stops, good time = Curator
  else if (stopsVisited <= 6 && averageStopTime > 60) {
    personality = "The Curator";
    traits.push(getTrait("Careful selection", "Selección cuidadosa", "בחירה קפדנית"));
    traits.push(getTrait("Focused on quality", "Enfocado en calidad", "מתמקד באיכות"));
  }
  // Default = Wanderer
  else {
    personality = "The Wanderer";
    traits.push(getTrait("Followed curiosity", "Siguió su curiosidad", "עקב אחרי הסקרנות"));
    traits.push(getTrait("Found unexpected beauty", "Encontró belleza inesperada", "מצא יופי בלתי צפוי"));
  }

  const profile = getLocalizedTemplate(profiles[personality], language);

  return {
    type: personality,
    description: profile.description,
    emoji: profile.emoji,
    traits,
  };
}

/**
 * Extract memorable facts from visit
 * Based on topics explored, questions asked, and interesting insights
 */
export function extractMemorableFacts(
  topicsExplored: string[],
  questionsAsked: number,
  museumName: string,
  language: Language = "en"
): string[] {
  const facts: string[] = [];

  // Helper for trilingual text
  const getText = (en: string, es: string, he: string): string => {
    if (language === "he") return he;
    if (language === "es") return es;
    return en;
  };

  // Fact 1: Based on most explored topic
  if (topicsExplored.length > 0) {
    const topTopic = topicsExplored[0];
    const topicFacts: Record<string, { en: string; es: string; he: string }> = {
      "ancient history": {
        en: `Explored ancient history at ${museumName}—discovering stories from thousands of years ago.`,
        es: `Exploré historia antigua en ${museumName}—descubriendo historias de hace miles de años.`,
        he: `חקרתי היסטוריה עתיקה ב${museumName}—גיליתי סיפורים מלפני אלפי שנים.`,
      },
      "impressionism": {
        en: `Dove into Impressionism at ${museumName}—learning how artists captured light and movement.`,
        es: `Me sumergí en el Impresionismo en ${museumName}—aprendiendo cómo los artistas capturaron la luz y el movimiento.`,
        he: `צללתי לאימפרסיוניזם ב${museumName}—למדתי איך אמנים לכדו אור ותנועה.`,
      },
      "modern art": {
        en: `Explored modern art at ${museumName}—seeing how artists broke boundaries and redefined expression.`,
        es: `Exploré arte moderno en ${museumName}—viendo cómo los artistas rompieron límites y redefinieron la expresión.`,
        he: `חקרתי אמנות מודרנית ב${museumName}—ראיתי איך אמנים שברו גבולות והגדירו מחדש ביטוי.`,
      },
      "sculpture": {
        en: `Studied sculpture at ${museumName}—appreciating how artists shaped stone, bronze, and space itself.`,
        es: `Estudié escultura en ${museumName}—apreciando cómo los artistas dieron forma a la piedra, el bronce y el espacio mismo.`,
        he: `למדתי פיסול ב${museumName}—הערכתי איך אמנים עיצבו אבן, ברונזה והחלל עצמו.`,
      },
    };

    const fact = topicFacts[topTopic.toLowerCase()];
    if (fact) {
      facts.push(getLocalizedTemplate(fact, language) || fact["en"]);
    } else {
      facts.push(getText(
        `Explored ${topTopic} at ${museumName}—discovering new perspectives.`,
        `Exploré ${topTopic} en ${museumName}—descubriendo nuevas perspectivas.`,
        `חקרתי ${topTopic} ב${museumName}—גיליתי פרספקטיבות חדשות.`
      ));
    }
  }

  // Fact 2: Based on engagement level
  if (questionsAsked >= 2) {
    facts.push(getText(
      `Asked ${questionsAsked} questions during my visit—always seeking to understand more.`,
      `Hice ${questionsAsked} preguntas durante mi visita—siempre buscando entender más.`,
      `שאלתי ${questionsAsked} שאלות במהלך הביקור—תמיד מחפש להבין יותר.`
    ));
  } else if (topicsExplored.length >= 3) {
    facts.push(getText(
      `Explored ${topicsExplored.length} different topics—each with its own story.`,
      `Exploré ${topicsExplored.length} temas diferentes—cada uno con su propia historia.`,
      `חקרתי ${topicsExplored.length} נושאים שונים—לכל אחד הסיפור שלו.`
    ));
  }

  // Fact 3: General museum fact
  facts.push(getText(
    `Every piece at ${museumName} has a unique story waiting to be discovered.`,
    `Cada pieza en ${museumName} tiene una historia única esperando ser descubierta.`,
    `לכל יצירה ב${museumName} יש סיפור ייחודי שמחכה להתגלות.`
  ));

  // Ensure we have exactly 3 facts
  while (facts.length < 3) {
    facts.push(getText(
      `My visit to ${museumName} was a memorable experience.`,
      `Mi visita a ${museumName} fue una experiencia memorable.`,
      `הביקור שלי ב${museumName} היה חוויה בלתי נשכחת.`
    ));
  }

  return facts.slice(0, 3);
}

/**
 * Generate shareable text for social media
 */
export function generateShareText(summary: VisitSummary): string {
  const { museumName, personality, memorableFacts, language, socialMode, favoriteStopTitle } = summary;
  const isCouple = socialMode === "date";
  const hashtag = `#MuseStream #MuseumVisit #${museumName.replace(/\s+/g, "")}`;

  // Couple-centric share text: "We explored…" instead of "My…"
  if (isCouple) {
    const favLine = favoriteStopTitle
      ? language === "es"
        ? `\n❤️ Nuestra parada favorita: ${favoriteStopTitle}`
        : language === "he"
          ? `\n❤️ התחנה האהובה עלינו: ${favoriteStopTitle}`
          : `\n❤️ Our favorite stop: ${favoriteStopTitle}`
      : "";

    if (language === "he") {
      return `🎨 גילינו ביחד את ${museumName} ${personality.emoji}

${personality.description}

✨ 3 דברים שלמדנו:
${memorableFacts.map((fact, i) => `${i + 1}. ${fact}`).join("\n")}${favLine}

${hashtag}`;
    }
    if (language === "es") {
      return `🎨 Exploramos juntos ${museumName} ${personality.emoji}

${personality.description}

✨ 3 cosas que descubrimos:
${memorableFacts.map((fact, i) => `${i + 1}. ${fact}`).join("\n")}${favLine}

${hashtag}`;
    }
    return `🎨 We explored ${museumName} together ${personality.emoji}

${personality.description}

✨ 3 things we discovered:
${memorableFacts.map((fact, i) => `${i + 1}. ${fact}`).join("\n")}${favLine}

${hashtag}`;
  }

  // Kids mode share text: upbeat, family-oriented
  if (socialMode === "kids") {
    const favLine = favoriteStopTitle
      ? language === "es" ? `\n\u2B50 Lo m\u00e1s cool: ${favoriteStopTitle}`
        : language === "he" ? `\n\u2B50 \u05d4\u05d3\u05d1\u05e8 \u05d4\u05db\u05d9 \u05de\u05d2\u05e0\u05d9\u05d1: ${favoriteStopTitle}`
        : `\n\u2B50 Coolest thing we saw: ${favoriteStopTitle}`
      : "";

    if (language === "he") {
      return `\uD83C\uDFA8 \u05d1\u05d9\u05e7\u05e8\u05e0\u05d5 \u05d1${museumName} \u05d5\u05d4\u05d9\u05d4 \u05de\u05d3\u05d4\u05d9\u05dd! ${personality.emoji}\n\n\u2728 3 \u05d3\u05d1\u05e8\u05d9\u05dd \u05de\u05d2\u05e0\u05d9\u05d1\u05d9\u05dd \u05e9\u05d2\u05d9\u05dc\u05d9\u05e0\u05d5:\n${memorableFacts.map((f, i) => `${i + 1}. ${f}`).join("\n")}${favLine}\n\n${hashtag}`;
    }
    if (language === "es") {
      return `\uD83C\uDFA8 \u00a1Visitamos ${museumName} y fue incre\u00edble! ${personality.emoji}\n\n\u2728 3 cosas cool que descubrimos:\n${memorableFacts.map((f, i) => `${i + 1}. ${f}`).join("\n")}${favLine}\n\n${hashtag}`;
    }
    return `\uD83C\uDFA8 We visited ${museumName} and it was awesome! ${personality.emoji}\n\n\u2728 3 cool things we discovered:\n${memorableFacts.map((f, i) => `${i + 1}. ${f}`).join("\n")}${favLine}\n\n${hashtag}`;
  }

  // Friends mode share text: group energy
  if (socialMode === "friends") {
    if (language === "he") {
      return `\uD83C\uDFA8 \u05d1\u05d9\u05e7\u05e8\u05e0\u05d5 \u05e2\u05dd \u05d7\u05d1\u05e8\u05d9\u05dd \u05d1${museumName} ${personality.emoji}\n\n\u2728 3 \u05d3\u05d1\u05e8\u05d9\u05dd \u05e9\u05d4\u05ea\u05d5\u05d5\u05db\u05d7\u05e0\u05d5 \u05e2\u05dc\u05d9\u05d4\u05dd:\n${memorableFacts.map((f, i) => `${i + 1}. ${f}`).join("\n")}\n\n${hashtag}`;
    }
    if (language === "es") {
      return `\uD83C\uDFA8 Exploramos ${museumName} con amigos ${personality.emoji}\n\n\u2728 3 cosas de las que debatimos:\n${memorableFacts.map((f, i) => `${i + 1}. ${f}`).join("\n")}\n\n${hashtag}`;
    }
    return `\uD83C\uDFA8 Museum day with friends at ${museumName} ${personality.emoji}\n\n\u2728 3 things we debated:\n${memorableFacts.map((f, i) => `${i + 1}. ${f}`).join("\n")}\n\n${hashtag}`;
  }

  // Scholarly mode share text: restrained, substance-focused
  if (socialMode === "scholarly") {
    if (language === "he") {
      return `\uD83C\uDFA8 \u05d1\u05d9\u05e7\u05d5\u05e8 \u05de\u05e2\u05de\u05d9\u05e7 \u05d1${museumName}\n\n\u05ea\u05d5\u05d1\u05e0\u05d5\u05ea \u05de\u05e8\u05db\u05d6\u05d9\u05d5\u05ea:\n${memorableFacts.map((f, i) => `${i + 1}. ${f}`).join("\n")}\n\n${hashtag}`;
    }
    if (language === "es") {
      return `\uD83C\uDFA8 Visita acad\u00e9mica a ${museumName}\n\nObservaciones clave:\n${memorableFacts.map((f, i) => `${i + 1}. ${f}`).join("\n")}\n\n${hashtag}`;
    }
    return `\uD83C\uDFA8 A close look at ${museumName}\n\nKey observations:\n${memorableFacts.map((f, i) => `${i + 1}. ${f}`).join("\n")}\n\n${hashtag}`;
  }

  // Solo / other modes
  if (language === "he") {
    return `🎨 אישיות המוזיאון שלי: ${personality.type} ${personality.emoji}

${personality.description}

✨ 3 דברים שלמדתי ב${museumName}:
${memorableFacts.map((fact, i) => `${i + 1}. ${fact}`).join("\n")}

${hashtag}`;
  }

  if (language === "es") {
    return `🎨 Mi personalidad de museo: ${personality.type} ${personality.emoji}

${personality.description}

✨ 3 cosas que aprendí en ${museumName}:
${memorableFacts.map((fact, i) => `${i + 1}. ${fact}`).join("\n")}

${hashtag}`;
  }

  return `🎨 My Museum Personality: ${personality.type} ${personality.emoji}

${personality.description}

✨ 3 things I learned at ${museumName}:
${memorableFacts.map((fact, i) => `${i + 1}. ${fact}`).join("\n")}

${hashtag}`;
}
