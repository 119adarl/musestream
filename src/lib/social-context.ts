/**
 * Social Context System
 * Adapts guide behavior based on who the user is with
 * Kids Mode, Date Mode, Friends Mode
 */

export type SocialMode = "solo" | "kids" | "date" | "friends" | "scholarly" | "field_trip" | "creator";

/** Kids age bracket — affects vocabulary, sentence length, themes */
export type KidsAgeRange = "4-6" | "7-10" | "11-14";

/** Family-specific options stored alongside SocialMode */
export interface FamilyOptions {
  ageRange: KidsAgeRange;
  /** Stroller or wheelchair routing needed */
  accessibleRouting: boolean;
  /** Avoid violence / scary / graphic themes */
  avoidGraphicContent: boolean;
  /**
   * Optional second language for bilingual families.
   * When set, key phrases are spoken once in parent language,
   * then a simple version in kid language — without doubling tour length.
   * null = same language for everyone.
   */
  kidLanguage: "en" | "es" | "he" | null;
}

export const DEFAULT_FAMILY_OPTIONS: FamilyOptions = {
  ageRange: "7-10",
  accessibleRouting: false,
  avoidGraphicContent: true,
  kidLanguage: null,
};

/** Persist family options in sessionStorage */
export function saveFamilyOptions(opts: FamilyOptions): void {
  if (typeof window === "undefined") return;
  sessionStorage.setItem("familyOptions", JSON.stringify(opts));
}

/** Load family options from sessionStorage */
export function loadFamilyOptions(): FamilyOptions {
  if (typeof window === "undefined") return DEFAULT_FAMILY_OPTIONS;
  try {
    const stored = sessionStorage.getItem("familyOptions");
    if (stored) return { ...DEFAULT_FAMILY_OPTIONS, ...JSON.parse(stored) };
  } catch { /* ignore */ }
  return DEFAULT_FAMILY_OPTIONS;
}

/**
 * Age-adapted narration rules:
 *   4-6:  ≤ 8 words/sentence, playful, sensory ("feel/see/touch"), no abstract
 *   7-10: ≤ 12 words/sentence, curious tone, "did you know" facts, mild drama OK
 *   11-14: ≤ 18 words/sentence, treat as young adult, behind-the-scenes, humor OK
 */
export function getAgeAdaptation(age: KidsAgeRange): {
  maxWordsPerSentence: number;
  tone: "silly" | "curious" | "teen";
  includeScaryContent: boolean;
  vocabularyLevel: "simple" | "mid" | "young-adult";
} {
  switch (age) {
    case "4-6":
      return { maxWordsPerSentence: 8, tone: "silly", includeScaryContent: false, vocabularyLevel: "simple" };
    case "7-10":
      return { maxWordsPerSentence: 12, tone: "curious", includeScaryContent: false, vocabularyLevel: "mid" };
    case "11-14":
      return { maxWordsPerSentence: 18, tone: "teen", includeScaryContent: true, vocabularyLevel: "young-adult" };
  }
}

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
        includeQuestions: true,   // conversation starters every 2-3 stops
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
    scholarly: {
      mode: "scholarly",
      adjustments: {
        sentenceLength: "long",
        tone: "scholarly",
        includeQuestions: false,
        includeDebates: true,
        includeFunFacts: false,
      },
    },
    field_trip: {
      mode: "field_trip",
      adjustments: {
        sentenceLength: "short",
        tone: "conversational",
        includeQuestions: true,
        includeDebates: false,
        includeFunFacts: true,
      },
    },
    creator: {
      mode: "creator",
      adjustments: {
        sentenceLength: "short",
        tone: "conversational",
        includeQuestions: false,
        includeDebates: false,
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
 * Generate conversation starters for date mode.
 *
 * Design rules for couple prompts:
 *   DO: Use "you two", "both of you", "the two of you" naturally.
 *   DO: Ask open-ended questions that invite shared discovery.
 *   DON'T: Say "you and your partner" (too clinical).
 *   DON'T: Be romantic/cheesy — many couples are early-stage or just friends.
 *   DON'T: Assume gender or relationship type.
 *   Museum-owner-safe: Nothing that embarrasses, distracts other visitors,
 *   or trivializes the collection.
 */
export function generateDateConversationStarters(
  title: string,
  description: string,
  language: "en" | "es" | "he" = "en"
): string[] {
  const starters: string[] = [];

  if (language === "he") {
    starters.push(
      "קחו רגע ותסתכלו על זה ביחד. מה שונה במה שכל אחד מכם רואה?",
      "אם הייתם יכולים לשאול את האמן שאלה אחת — מה הייתם שואלים?",
      "מעניין — מה הדבר הראשון שתפס לכם את העין? תשוו.",
      "האם זה גורם לכם לחשוב על משהו מחייכם? שתפו אחד את השני.",
      "דמיינו שאתם רואים את זה בפעם הראשונה. מה הייתם חושבים?",
      "לפני שנמשיך — האם אתם מסכימים לגבי היצירה הזו, או יש ויכוח?",
    );
  } else if (language === "es") {
    starters.push(
      "Tómense un momento y miren esto juntos. \u00bfVen lo mismo?",
      "Si pudieran hacerle una pregunta al artista, \u00bfcu\u00e1l ser\u00eda?",
      "Interesante — \u00bfqu\u00e9 fue lo primero que les llam\u00f3 la atenci\u00f3n? Comparen.",
      "\u00bfLes recuerda algo de su propia vida? Comp\u00e1rtanlo.",
      "Imaginen que lo ven por primera vez. \u00bfQu\u00e9 pensar\u00edan?",
      "Antes de seguir — \u00bfest\u00e1n de acuerdo sobre esta obra o hay debate?",
    );
  } else {
    starters.push(
      "Take a moment and look at this together. Do you see the same thing?",
      "If you could ask the artist one question, what would it be?",
      "What caught your eye first? Compare notes.",
      "Does this remind either of you of something from your own life?",
      "Imagine seeing this for the first time. What would you think?",
      "Before we move on — do you two agree about this one, or is there a debate?",
    );
  }

  return starters;
}

/**
 * Couple-specific narration POV transforms.
 *
 * Rewrites singular "you" address to natural couple address
 * WITHOUT sounding forced or clinical.
 */
export function adjustPOVForCouple(
  text: string,
  language: "en" | "es" | "he" = "en"
): string {
  if (language === "he") {
    return text
      .replace(/\bתסתכל\b/g, "תסתכלו")
      .replace(/\bתראה\b/g, "תראו")
      .replace(/\bדמיין\b/g, "דמיינו")
      .replace(/\bתחשוב על\b/g, "חשבו על")
      .replace(/\bשים לב\b/g, "שימו לב")
      .replace(/\bעמוד\b/g, "עמדו")
      .replace(/\bתן לי\b/g, "תנו לי")
      .replace(/\bאתה\b/g, "אתם");
  }
  if (language === "es") {
    return text
      .replace(/\bMira\b/g, "Miren")
      .replace(/\bmira\b/g, "miren")
      .replace(/\bImagina\b/g, "Imaginen")
      .replace(/\bimagina\b/g, "imaginen")
      .replace(/\bPiensa\b/g, "Piensen")
      .replace(/\bpiensa\b/g, "piensen")
      .replace(/\bFíjate\b/g, "Fíjense")
      .replace(/\bfíjate\b/g, "fíjense");
  }
  // English: selective, natural
  return text
    .replace(/\bStand here\b/g, "Stand here together")
    .replace(/\bClose your eyes\b/g, "Close your eyes — both of you")
    .replace(/\bThink about\b/g, "Think about this together —");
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
    // Date-mode tone filter: warm + museum-owner-safe.
    //
    // Rules:
    //   ✓ Lighter, conversational — "Here's what I find lovely about this…"
    //   ✓ Inclusive — "you two" or "both of you" (never "you and your date/partner")
    //   ✓ Gallery-appropriate — nothing romantic, suggestive, or cringe
    //   ✗ No "romantic vibes", "perfect for a date", or "kiss under the painting"
    //   ✗ No pet names, no references to the relationship
    //
    if (language === "he") {
      return text
        .replace(/שימו לב ל/g, "תראו את")
        .replace(/חשוב על/g, "חשבו ביחד על")
        .replace(/עכשיו תסתכל/g, "תסתכלו ביחד");
    }
    if (language === "es") {
      return text
        .replace(/\bObserva\b/g, "Miren juntos")
        .replace(/\bConsidera\b/g, "Piensen en");
    }
    return text
      .replace(/\bNotice\b/g, "Take a look together at")
      .replace(/\bConsider\b/g, "Think about");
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

  if (mode === "scholarly") {
    // Scholarly mode: precise, hedged, referencing interpretations
    if (language === "he") {
      return text
        .replace(/זה מראה/g, "על סמך המקורות הזמינים, נראה ש")
        .replace(/\bזה\b/g, "יצירה זו");
    }
    if (language === "es") {
      return text
        .replace(/\bEsto muestra\b/g, "Según las fuentes disponibles, esto parece mostrar")
        .replace(/\bEsto es\b/g, "Esta obra es");
    }
    return text
      .replace(/\bThis shows\b/g, "Based on available scholarship, this appears to show")
      .replace(/\bThis is\b/g, "This work is");
  }

  return text;
}
