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
  language: "en" | "es" | "he" = "en"
): string[] {
  const questions: string[] = [];

  if (language === "he") {
    questions.push(
      `מה אתה רואה ביצירה הזו?`,
      `אילו צבעים אתה יכול למצוא?`,
      `אתה אוהב את היצירה הזו? למה?`,
      `מה לדעתך קורה כאן?`,
      `אם יכולת לגעת בזה, איך לדעתך זה היה מרגיש?`
    );
  } else if (language === "es") {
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
  language: "en" | "es" | "he" = "en"
): string[] {
  const starters: string[] = [];

  if (language === "he") {
    starters.push(
      `מה אתה חושב על היצירה הזו?`,
      `מעניין איך האמן תפס את זה. מה מושך את עינך?`,
      `אני תוהה איזה סיפור מאחורי זה. מה אתה חושב?`,
      `ליצירה הזו יש משהו מיוחד. אתה גם מרגיש את זה?`
    );
  } else if (language === "es") {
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
  language: "en" | "es" | "he" = "en"
): string[] {
  const questions: string[] = [];

  if (language === "he") {
    questions.push(
      `אתם חושבים שזה באמת אמנות?`,
      `מה אתם חושבים? האם זה שווה את כל הזמן שלקח ליצור את זה?`,
      `אם יכולתם לקחת יצירה אחת הביתה, איזו הייתם בוחרים?`,
      `מה לדעתכם האמן ניסה לומר כאן?`
    );
  } else if (language === "es") {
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
  language: "en" | "es" | "he" = "en"
): string[] {
  const text = `${title} ${description} ${artist || ""}`.toLowerCase();
  const facts: string[] = [];

  const factTranslations = {
    monet: {
      en: "Did you know Monet painted over 250 water lily paintings? That's a lot!",
      es: "¿Sabías que Monet pintó más de 250 obras de nenúfares? ¡Eso es muchísimo!",
      he: "האם ידעת שמונה צייר יותר מ-250 ציורי שושני מים? זה הרבה!",
    },
    vanGogh: {
      en: "Van Gogh only sold one painting while he was alive. Now his works are worth millions!",
      es: "Van Gogh solo vendió una pintura mientras estaba vivo. ¡Ahora sus obras valen millones!",
      he: "ואן גוך מכר רק ציור אחד כשהיה בחיים. עכשיו היצירות שלו שוות מיליונים!",
    },
    picasso: {
      en: "Picasso created over 50,000 works of art in his lifetime. That's more than one per day!",
      es: "Picasso creó más de 50,000 obras de arte en su vida. ¡Eso es más de una por día!",
      he: "פיקאסו יצר יותר מ-50,000 יצירות אמנות בחייו. זה יותר מאחת ביום!",
    },
    ancient: {
      en: "Some of these pieces are over 3,000 years old. Imagine all the stories they've seen!",
      es: "Algunas de estas piezas tienen más de 3,000 años. ¡Imagínate todas las historias que han visto!",
      he: "חלק מהיצירות האלה בנות יותר מ-3,000 שנה. דמיינו את כל הסיפורים שהן ראו!",
    },
    sculpture: {
      en: "Ancient sculptors sometimes worked for years on a single piece. That's a lot of patience!",
      es: "Los escultores antiguos a veces trabajaban durante años en una sola pieza. ¡Eso es mucha paciencia!",
      he: "פסלים עתיקים עבדו לפעמים שנים על יצירה אחת. זה הרבה סבלנות!",
    },
    generic: {
      en: "Did you know many artworks have secret stories that curators discover over time?",
      es: "¿Sabías que muchas obras de arte tienen historias secretas que los curadores descubren con el tiempo?",
      he: "האם ידעת שליצירות אמנות רבות יש סיפורים סודיים שאוצרים מגלים לאורך זמן?",
    },
  };

  if (text.includes("monet") || text.includes("water lilies")) {
    facts.push(factTranslations.monet[language]);
  }

  if (text.includes("van gogh") || text.includes("ואן גוך")) {
    facts.push(factTranslations.vanGogh[language]);
  }

  if (text.includes("picasso") || text.includes("פיקאסו")) {
    facts.push(factTranslations.picasso[language]);
  }

  if (text.includes("ancient") || text.includes("egypt") || text.includes("עתיק") || text.includes("מצרים")) {
    facts.push(factTranslations.ancient[language]);
  }

  if (text.includes("sculpture") || text.includes("marble") || text.includes("פסל") || text.includes("שיש")) {
    facts.push(factTranslations.sculpture[language]);
  }

  // Generic fun facts if no specific match
  if (facts.length === 0) {
    facts.push(factTranslations.generic[language]);
  }

  return facts;
}

/**
 * Shorten sentences for kids mode
 */
export function shortenForKids(text: string, language: "en" | "es" | "he" = "en"): string {
  // Split into sentences
  const sentences = text.match(/[^.!?]+[.!?]+/g) || [text];
  
  // For kids, keep sentences under 15 words
  const shortened: string[] = [];
  
  // Hebrew and Arabic conjunctions
  const hebrewConjunctions = /,|ו|אבל|או/;
  const englishConjunctions = /,|and|but|or/;
  const spanishConjunctions = /,|y|pero|o/;
  
  const conjunctions = language === "he" 
    ? hebrewConjunctions 
    : language === "es" 
      ? spanishConjunctions 
      : englishConjunctions;
  
  for (const sentence of sentences) {
    const words = sentence.trim().split(/\s+/);
    
    if (words.length <= 15) {
      shortened.push(sentence.trim());
    } else {
      // Split long sentences at commas or conjunctions
      const parts = sentence.split(conjunctions);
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
  language: "en" | "es" | "he" = "en"
): string {
  if (mode === "kids") {
    // Make it more playful and direct
    if (language === "he") {
      return text
        .replace(/בואו נ/g, "בוא נ")
        .replace(/הנה/g, "תראה")
        .replace(/זה/g, "זה");
    }
    return text
      .replace(/Let's/g, language === "es" ? "Vamos a" : "Let's")
      .replace(/I'll/g, language === "es" ? "Voy a" : "I'll")
      .replace(/Here's/g, language === "es" ? "Mira" : "Look")
      .replace(/This is/g, language === "es" ? "Esto es" : "This is");
  }

  if (mode === "date") {
    // Make it lighter, more conversational
    if (language === "he") {
      return text
        .replace(/שים לב/g, "שים לב ל")
        .replace(/חשוב על/g, "חשבו על");
    }
    return text
      .replace(/Notice/g, language === "es" ? "Observa" : "Notice")
      .replace(/Consider/g, language === "es" ? "Piensa en" : "Think about");
  }

  if (mode === "friends") {
    // Make it more engaging, less formal
    if (language === "he") {
      return text
        .replace(/שימו לב איך/g, "תראו איך")
        .replace(/חשבו על/g, "חשבו על");
    }
    return text
      .replace(/Notice how/g, language === "es" ? "Mira cómo" : "Check out how")
      .replace(/Consider the/g, language === "es" ? "Piensa en el" : "Think about the");
  }

  return text;
}
