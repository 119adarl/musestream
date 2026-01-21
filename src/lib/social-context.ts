/**
 * Social Context System
 * Adapts guide behavior based on who the user is with
 * Kids Mode, Date Mode, Friends Mode
 */

export type SocialMode = "solo" | "kids" | "date" | "friends";

export interface SocialContext {
  mode: SocialMode;
  /** Adjustments to apply based on mode */
  adjustments: {
    sentenceLength: "short" | "normal" | "long";
    tone: "playful" | "light" | "conversational" | "scholarly";
    includeQuestions: boolean;
    includeDebates: boolean;
    includeFunFacts: boolean;
  };
}

/**
 * Get social context adjustments for a mode
 */
export function getSocialContext(mode: SocialMode): SocialContext {
  const contexts: Record<SocialMode, SocialContext> = {
    solo: {
      mode: "solo",
      adjustments: {
        sentenceLength: "normal",
        tone: "conversational",
        includeQuestions: false,
        includeDebates: false,
        includeFunFacts: false,
      },
    },
    kids: {
      mode: "kids",
      adjustments: {
        sentenceLength: "short",
        tone: "playful",
        includeQuestions: true,
        includeDebates: false,
        includeFunFacts: true,
      },
    },
    date: {
      mode: "date",
      adjustments: {
        sentenceLength: "normal",
        tone: "light",
        includeQuestions: false,
        includeDebates: false,
        includeFunFacts: false,
      },
    },
    friends: {
      mode: "friends",
      adjustments: {
        sentenceLength: "normal",
        tone: "conversational",
        includeQuestions: false,
        includeDebates: true,
        includeFunFacts: true,
      },
    },
  };

  return contexts[mode];
}

/**
 * Generate kid-friendly questions
 */
export function generateKidQuestions(
  title: string,
  description: string,
  language: "en" | "es" = "en"
): string[] {
  const questions: string[] = [];

  if (language === "es") {
    questions.push(
      `¿Qué ves en esta pieza?`,
      `¿Qué colores puedes encontrar?`,
      `¿Te gusta esta obra? ¿Por qué?`,
      `¿Qué crees que está pasando aquí?`,
      `Si pudieras tocar esto, ¿cómo crees que se sentiría?`
    );
  } else {
    questions.push(
      `What do you see in this piece?`,
      `What colors can you find?`,
      `Do you like this artwork? Why?`,
      `What do you think is happening here?`,
      `If you could touch this, what do you think it would feel like?`
    );
  }

  return questions;
}

/**
 * Generate conversation starters for date mode
 */
export function generateDateConversationStarters(
  title: string,
  description: string,
  language: "en" | "es" = "en"
): string[] {
  const starters: string[] = [];

  if (language === "es") {
    starters.push(
      `¿Qué opinas de esta pieza?`,
      `Es interesante cómo el artista capturó esto. ¿Qué te llama la atención?`,
      `Me pregunto qué historia hay detrás de esto. ¿Qué crees tú?`,
      `Esta obra tiene algo especial. ¿Lo sientes también?`
    );
  } else {
    starters.push(
      `What do you think of this piece?`,
      `It's interesting how the artist captured this. What catches your eye?`,
      `I wonder what story is behind this. What do you think?`,
      `This work has something special. Do you feel it too?`
    );
  }

  return starters;
}

/**
 * Generate debate questions for friends mode
 */
export function generateDebateQuestions(
  title: string,
  description: string,
  language: "en" | "es" = "en"
): string[] {
  const questions: string[] = [];

  if (language === "es") {
    questions.push(
      `¿Creen que esto es realmente arte?`,
      `¿Qué opinan? ¿Vale la pena todo el tiempo que tomó crear esto?`,
      `Si pudieran llevarse una pieza a casa, ¿cuál sería?`,
      `¿Qué creen que el artista estaba tratando de decir aquí?`
    );
  } else {
    questions.push(
      `Do you think this is really art?`,
      `What do you all think? Is it worth all the time it took to create this?`,
      `If you could take one piece home, which would it be?`,
      `What do you think the artist was trying to say here?`
    );
  }

  return questions;
}

/**
 * Generate fun facts for kids/friends modes
 */
export function generateFunFacts(
  title: string,
  description: string,
  artist?: string,
  language: "en" | "es" = "en"
): string[] {
  const text = `${title} ${description} ${artist || ""}`.toLowerCase();
  const facts: string[] = [];

  if (text.includes("monet") || text.includes("water lilies")) {
    facts.push(
      language === "es"
        ? "¿Sabías que Monet pintó más de 250 obras de nenúfares? ¡Eso es muchísimo!"
        : "Did you know Monet painted over 250 water lily paintings? That's a lot!"
    );
  }

  if (text.includes("van gogh")) {
    facts.push(
      language === "es"
        ? "Van Gogh solo vendió una pintura mientras estaba vivo. ¡Ahora sus obras valen millones!"
        : "Van Gogh only sold one painting while he was alive. Now his works are worth millions!"
    );
  }

  if (text.includes("picasso")) {
    facts.push(
      language === "es"
        ? "Picasso creó más de 50,000 obras de arte en su vida. ¡Eso es más de una por día!"
        : "Picasso created over 50,000 works of art in his lifetime. That's more than one per day!"
    );
  }

  if (text.includes("ancient") || text.includes("egypt")) {
    facts.push(
      language === "es"
        ? "Algunas de estas piezas tienen más de 3,000 años. ¡Imagínate todas las historias que han visto!"
        : "Some of these pieces are over 3,000 years old. Imagine all the stories they've seen!"
    );
  }

  if (text.includes("sculpture") || text.includes("marble")) {
    facts.push(
      language === "es"
        ? "Los escultores antiguos a veces trabajaban durante años en una sola pieza. ¡Eso es mucha paciencia!"
        : "Ancient sculptors sometimes worked for years on a single piece. That's a lot of patience!"
    );
  }

  // Generic fun facts if no specific match
  if (facts.length === 0) {
    facts.push(
      language === "es"
        ? "¿Sabías que muchas obras de arte tienen historias secretas que los curadores descubren con el tiempo?"
        : "Did you know many artworks have secret stories that curators discover over time?"
    );
  }

  return facts;
}

/**
 * Shorten sentences for kids mode
 */
export function shortenForKids(text: string, language: "en" | "es" = "en"): string {
  // Split into sentences
  const sentences = text.match(/[^.!?]+[.!?]+/g) || [text];
  
  // For kids, keep sentences under 15 words
  const shortened: string[] = [];
  
  for (const sentence of sentences) {
    const words = sentence.trim().split(/\s+/);
    
    if (words.length <= 15) {
      shortened.push(sentence.trim());
    } else {
      // Split long sentences at commas or conjunctions
      const parts = sentence.split(/,|and|but|or|y|pero|o/);
      for (const part of parts) {
        const partWords = part.trim().split(/\s+/);
        if (partWords.length > 0 && partWords.length <= 15) {
          shortened.push(part.trim() + ".");
        } else if (partWords.length > 15) {
          // Further split if still too long
          const midPoint = Math.floor(partWords.length / 2);
          shortened.push(partWords.slice(0, midPoint).join(" ") + ".");
          shortened.push(partWords.slice(midPoint).join(" ") + ".");
        }
      }
    }
  }
  
  return shortened.join(" ");
}

/**
 * Adjust tone for social mode
 */
export function adjustToneForSocialMode(
  text: string,
  mode: SocialMode,
  language: "en" | "es" = "en"
): string {
  if (mode === "kids") {
    // Make it more playful and direct
    return text
      .replace(/Let's/g, language === "es" ? "Vamos a" : "Let's")
      .replace(/I'll/g, language === "es" ? "Voy a" : "I'll")
      .replace(/Here's/g, language === "es" ? "Mira" : "Look")
      .replace(/This is/g, language === "es" ? "Esto es" : "This is");
  }

  if (mode === "date") {
    // Make it lighter, more conversational
    return text
      .replace(/Notice/g, language === "es" ? "Observa" : "Notice")
      .replace(/Consider/g, language === "es" ? "Piensa en" : "Think about");
  }

  if (mode === "friends") {
    // Make it more engaging, less formal
    return text
      .replace(/Notice how/g, language === "es" ? "Mira cómo" : "Check out how")
      .replace(/Consider the/g, language === "es" ? "Piensa en el" : "Think about the");
  }

  return text;
}
