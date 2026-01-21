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
  language: "en" | "es";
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
  language: "en" | "es" = "en"
): MuseumPersonalityProfile {
  const profiles: Record<MuseumPersonality, { en: Omit<MuseumPersonalityProfile, "type" | "traits">; es: Omit<MuseumPersonalityProfile, "type" | "traits"> }> = {
    "The Scholar": {
      en: {
        description: "You dive deep, ask questions, and seek understanding. Knowledge is your treasure.",
        emoji: "📚",
      },
      es: {
        description: "Te sumerges profundamente, haces preguntas y buscas comprensión. El conocimiento es tu tesoro.",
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
    },
  };

  // Analyze behavior to determine personality
  let personality: MuseumPersonality;
  const traits: string[] = [];

  // High questions = Scholar
  if (questionsAsked >= 3) {
    personality = "The Scholar";
    traits.push(language === "es" ? "Hizo muchas preguntas" : "Asked many questions");
    traits.push(language === "es" ? "Buscó comprensión profunda" : "Sought deep understanding");
  }
  // Long average stop time = Contemplator
  else if (averageStopTime > 120) {
    personality = "The Contemplator";
    traits.push(language === "es" ? "Pasó mucho tiempo en cada pieza" : "Spent long time at each piece");
    traits.push(language === "es" ? "Reflexionó profundamente" : "Reflected deeply");
  }
  // Many stops, short time = Speed Walker
  else if (stopsVisited > 8 && averageStopTime < 45) {
    personality = "The Speed Walker";
    traits.push(language === "es" ? "Visitó muchas piezas" : "Visited many pieces");
    traits.push(language === "es" ? "Se movió con propósito" : "Moved with purpose");
  }
  // Many topics explored = Explorer
  else if (topicsExplored.length >= 4) {
    personality = "The Explorer";
    traits.push(language === "es" ? "Exploró múltiples temas" : "Explored multiple topics");
    traits.push(language === "es" ? "Cubrió mucho terreno" : "Covered lots of ground");
  }
  // Selective stops, good time = Curator
  else if (stopsVisited <= 6 && averageStopTime > 60) {
    personality = "The Curator";
    traits.push(language === "es" ? "Selección cuidadosa" : "Careful selection");
    traits.push(language === "es" ? "Enfocado en calidad" : "Focused on quality");
  }
  // Default = Wanderer
  else {
    personality = "The Wanderer";
    traits.push(language === "es" ? "Siguió su curiosidad" : "Followed curiosity");
    traits.push(language === "es" ? "Encontró belleza inesperada" : "Found unexpected beauty");
  }

  const profile = profiles[personality][language];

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
  language: "en" | "es" = "en"
): string[] {
  const facts: string[] = [];

  // Fact 1: Based on most explored topic
  if (topicsExplored.length > 0) {
    const topTopic = topicsExplored[0];
    const topicFacts: Record<string, { en: string; es: string }> = {
      "ancient history": {
        en: `Explored ancient history at ${museumName}—discovering stories from thousands of years ago.`,
        es: `Exploré historia antigua en ${museumName}—descubriendo historias de hace miles de años.`,
      },
      "impressionism": {
        en: `Dove into Impressionism at ${museumName}—learning how artists captured light and movement.`,
        es: `Me sumergí en el Impresionismo en ${museumName}—aprendiendo cómo los artistas capturaron la luz y el movimiento.`,
      },
      "modern art": {
        en: `Explored modern art at ${museumName}—seeing how artists broke boundaries and redefined expression.`,
        es: `Exploré arte moderno en ${museumName}—viendo cómo los artistas rompieron límites y redefinieron la expresión.`,
      },
      "sculpture": {
        en: `Studied sculpture at ${museumName}—appreciating how artists shaped stone, bronze, and space itself.`,
        es: `Estudié escultura en ${museumName}—apreciando cómo los artistas dieron forma a la piedra, el bronce y el espacio mismo.`,
      },
    };

    const fact = topicFacts[topTopic.toLowerCase()];
    if (fact) {
      facts.push(fact[language]);
    } else {
      facts.push(
        language === "es"
          ? `Exploré ${topTopic} en ${museumName}—descubriendo nuevas perspectivas.`
          : `Explored ${topTopic} at ${museumName}—discovering new perspectives.`
      );
    }
  }

  // Fact 2: Based on engagement level
  if (questionsAsked >= 2) {
    facts.push(
      language === "es"
        ? `Hice ${questionsAsked} preguntas durante mi visita—siempre buscando entender más.`
        : `Asked ${questionsAsked} questions during my visit—always seeking to understand more.`
    );
  } else if (topicsExplored.length >= 3) {
    facts.push(
      language === "es"
        ? `Exploré ${topicsExplored.length} temas diferentes—cada uno con su propia historia.`
        : `Explored ${topicsExplored.length} different topics—each with its own story.`
    );
  }

  // Fact 3: General museum fact
  facts.push(
    language === "es"
      ? `Cada pieza en ${museumName} tiene una historia única esperando ser descubierta.`
      : `Every piece at ${museumName} has a unique story waiting to be discovered.`
  );

  // Ensure we have exactly 3 facts
  while (facts.length < 3) {
    facts.push(
      language === "es"
        ? `Mi visita a ${museumName} fue una experiencia memorable.`
        : `My visit to ${museumName} was a memorable experience.`
    );
  }

  return facts.slice(0, 3);
}

/**
 * Generate shareable text for social media
 */
export function generateShareText(summary: VisitSummary): string {
  const { museumName, personality, memorableFacts, language } = summary;

  if (language === "es") {
    return `🎨 Mi personalidad de museo: ${personality.type} ${personality.emoji}

${personality.description}

✨ 3 cosas que aprendí en ${museumName}:
${memorableFacts.map((fact, i) => `${i + 1}. ${fact}`).join("\n")}

#MuseStream #MuseumVisit #${museumName.replace(/\s+/g, "")}`;
  }

  return `🎨 My Museum Personality: ${personality.type} ${personality.emoji}

${personality.description}

✨ 3 things I learned at ${museumName}:
${memorableFacts.map((fact, i) => `${i + 1}. ${fact}`).join("\n")}

#MuseStream #MuseumVisit #${museumName.replace(/\s+/g, "")}`;
}
