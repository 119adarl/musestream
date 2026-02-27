/**
 * Social Context System
 * Adapts guide behavior based on who the user is with
 * Kids Mode, Date Mode, Friends Mode
 */

import type { Language } from "./i18n/languages";
import { getLocalizedTemplate } from "./i18n/languages";

export type SocialMode = "solo" | "kids" | "date" | "friends" | "scholarly" | "field_trip" | "creator" | "group" | "visually_impaired" | "analytical" | "decolonial" | "speed" | "relaxed" | "intellectual";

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
  kidLanguage: Language | null;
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
    tone: "playful" | "light" | "conversational" | "scholarly" | "warm" | "direct" | "gentle";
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
    group: {
      mode: "group",
      adjustments: {
        sentenceLength: "normal",
        tone: "conversational",
        includeQuestions: true,   // group polls & shared questions
        includeDebates: true,    // split-opinion prompts
        includeFunFacts: true,   // something for everyone
      },
    },
    visually_impaired: {
      mode: "visually_impaired",
      adjustments: {
        sentenceLength: "short",       // shorter bursts for mental image construction
        tone: "warm",                  // warm, patient, descriptive
        includeQuestions: true,        // "Can you picture that?" style check-ins
        includeDebates: false,         // not helpful — keep focus on description
        includeFunFacts: true,         // contextual, non-visual fun facts
      },
    },
    analytical: {
      mode: "analytical",
      adjustments: {
        sentenceLength: "normal",      // precise, no fluff — but not terse
        tone: "direct",                // evidence-first, no emotional padding
        includeQuestions: false,        // no rhetorical "feel" questions
        includeDebates: true,          // genuine debates with cited positions
        includeFunFacts: false,        // facts only if structurally relevant
      },
    },
    decolonial: {
      mode: "decolonial",
      adjustments: {
        sentenceLength: "normal",      // thoughtful pace, room for complexity
        tone: "warm",                  // respectful, inviting critical thought
        includeQuestions: true,         // provenance + power questions welcome
        includeDebates: true,          // central — who decides, who benefits
        includeFunFacts: false,        // cultural context > trivia
      },
    },
    speed: {
      mode: "speed",
      adjustments: {
        sentenceLength: "short",       // max 8 words/sentence
        tone: "direct",                // no warm-up, no fluff, get to the point
        includeQuestions: false,        // visitor is moving, not reflecting
        includeDebates: false,         // no time for nuance
        includeFunFacts: false,        // only if <10 words
      },
    },
    relaxed: {
      mode: "relaxed",
      adjustments: {
        sentenceLength: "short",       // short, clear sentences — max 12 words
        tone: "gentle",                // calm, warm, unhurried, patient
        includeQuestions: true,         // gentle check-ins welcome
        includeDebates: false,         // debates add cognitive load
        includeFunFacts: true,         // light, comforting facts that reinforce
      },
    },
    intellectual: {
      mode: "intellectual",
      adjustments: {
        sentenceLength: "long",        // room for complex, layered ideas
        tone: "scholarly",             // precise but warm — curator, not lecturer
        includeQuestions: true,         // genuinely open intellectual questions
        includeDebates: true,          // cite opposing positions
        includeFunFacts: false,        // facts only if conceptually grounded
      },
    },
  };

  return contexts[mode];
}

/**
 * Generate kid-friendly questions, adapted by age range.
 *
 * DESIGN RULES:
 *   - 4-6 year olds: sensory, counting, pointing, "can you find...?" games
 *   - 7-10 year olds: imagination, "what if", mild mystery, comparison
 *   - All: NO abstract "what does this mean?" — kids don't process that
 *   - All: at least one ACTIVE task (count, point, find, compare)
 *   - All: short sentences (max 8-10 words per question)
 */
export function generateKidQuestions(
  title: string,
  description: string,
  language: Language = "en",
  ageRange: KidsAgeRange = "7-10",
): string[] {
  if (language === "he") {
    if (ageRange === "4-6") {
      return [
        "כמה צבעים אתה יכול לספור?",
        "אתה יכול למצוא משהו כחול?",
        "על מה זה מזכיר לך?",
        "זה גדול או קטן?",
        "איזה צליל לדעתך זה היה עושה?",
      ];
    }
    return [
      "אם יכולת להיכנס לתוך התמונה, מה היית עושה?",
      "מה לדעתך יקרה אחר כך?",
      "אתה יכול למצוא משהו מוסתר?",
      "איך לדעתך הרגיש האמן כשעשה את זה?",
      "מה הייתם משנה אם הייתם האמן?",
    ];
  }
  if (language === "es") {
    if (ageRange === "4-6") {
      return [
        "¿Cuántos colores puedes contar?",
        "¿Puedes encontrar algo azul?",
        "¿A qué te recuerda esto?",
        "¿Es grande o pequeño?",
        "¿Qué sonido crees que haría?",
      ];
    }
    return [
      "Si pudieras entrar en esta imagen, ¿qué harías?",
      "¿Qué crees que pasará después?",
      "¿Puedes encontrar algo escondido?",
      "¿Cómo crees que se sentía el artista al hacer esto?",
      "¿Qué cambiarías si fueras el artista?",
    ];
  }
  // English
  if (ageRange === "4-6") {
    return [
      "How many colors can you count?",
      "Can you find something blue?",
      "What does this remind you of?",
      "Is it bigger than you or smaller?",
      "What sound do you think it would make?",
    ];
  }
  return [
    "If you could step inside this picture, what would you do?",
    "What do you think happens next?",
    "Can you spot something hidden?",
    "How do you think the artist felt making this?",
    "What would you change if you were the artist?",
  ];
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
  language: Language = "en"
): string[] {
  const starters: string[] = [];
  const text = `${title} ${description}`.toLowerCase();

  // Artwork-contextual starters based on what's being described
  const hasPortrait = /portrait|face|eyes|figure|person|woman|man|child/.test(text);
  const hasLandscape = /landscape|nature|sky|water|sea|garden|field|mountain/.test(text);
  const hasAbstract = /abstract|geometric|composition|untitled|color field/.test(text);
  const hasEmotional = /grief|joy|love|sorrow|passion|longing|fear/.test(text);

  if (language === "he") {
    starters.push(
      "קחו רגע ותסתכלו על זה ביחד. מה שונה במה שכל אחד מכם רואה?",
      "אם הייתם יכולים לשאול את האמן שאלה אחת — מה הייתם שואלים?",
      "מעניין — מה הדבר הראשון שתפס לכם את העין? תשוו.",
      "לפני שנמשיך — האם אתם מסכימים לגבי היצירה הזו, או יש ויכוח?",
    );
    if (hasPortrait) starters.push("תסתכלו על הפנים. מה לדעתכם האדם הזה חושב? תשוו תשובות.");
    if (hasLandscape) starters.push("אם יכולתם להיכנס לתוך הנוף הזה ביחד, לאן הייתם הולכים?");
    if (hasAbstract) starters.push("שניכם תתנו כותרת לזה. אני רוצה לשמוע את שני הגרסאות.");
    if (hasEmotional) starters.push("זה עז. איך זה גורם לכל אחד מכם להרגיש?");
  } else if (language === "es") {
    starters.push(
      "Tómense un momento y miren esto juntos. ¿Ven lo mismo?",
      "Si pudieran hacerle una pregunta al artista, ¿cuál sería?",
      "Interesante — ¿qué fue lo primero que les llamó la atención? Comparen.",
      "Antes de seguir — ¿están de acuerdo sobre esta obra o hay debate?",
    );
    if (hasPortrait) starters.push("Miren la cara. ¿Qué creen que piensa esta persona? Comparen.");
    if (hasLandscape) starters.push("Si pudieran entrar juntos a este paisaje, ¿a dónde irían?");
    if (hasAbstract) starters.push("Ambos denle un título. Quiero escuchar las dos versiones.");
    if (hasEmotional) starters.push("Esto es intenso. ¿Cómo les hace sentir a cada uno?");
  } else {
    starters.push(
      "Take a moment and look at this together. Do you see the same thing?",
      "If you could ask the artist one question, what would it be?",
      "What caught your eye first? Compare notes.",
      "Before we move on — do you two agree about this one, or is there a debate?",
    );
    if (hasPortrait) starters.push("Look at the face. What do you think this person is thinking? Compare answers.");
    if (hasLandscape) starters.push("If you two could step into this landscape together, where would you go first?");
    if (hasAbstract) starters.push("Both of you give this a title. I want to hear both versions.");
    if (hasEmotional) starters.push("This one's intense. How does it make each of you feel?");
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
  language: Language = "en"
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
  // English: selective, natural — cover all common guide-address patterns
  return text
    .replace(/\bStand here\b/g, "Stand here together")
    .replace(/\bstand here\b/g, "stand here together")
    .replace(/\bClose your eyes\b/g, "Close your eyes — both of you")
    .replace(/\bclose your eyes\b/g, "close your eyes — both of you")
    .replace(/\bThink about\b/g, "Think about this together —")
    .replace(/\bthink about\b/g, "think about this together —")
    .replace(/\bLook at this\b/g, "Look at this together")
    .replace(/\blook at this\b/g, "look at this together")
    .replace(/\bStep closer\b/g, "Step closer together")
    .replace(/\bstep closer\b/g, "step closer together")
    .replace(/\bTake a moment\b/g, "Take a moment — both of you")
    .replace(/\btake a moment\b/g, "take a moment — both of you")
    .replace(/\bImagine you're\b/g, "Imagine you're both")
    .replace(/\bimagine you're\b/g, "imagine you're both")
    .replace(/\bLet yourself\b/g, "Let yourselves")
    .replace(/\blet yourself\b/g, "let yourselves")
    .replace(/\bAsk yourself\b/g, "Ask each other")
    .replace(/\bask yourself\b/g, "ask each other");
}

/**
 * Generate debate questions for friends mode
 */
export function generateDebateQuestions(
  title: string,
  description: string,
  language: Language = "en"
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
      `Do you think this is really art? And who in this group is going to argue with the answer?`,
      `Is it worth all the time it took to create this? Or could you do it? Be honest.`,
      `If you could take one piece home, which would it be? And does anyone else in the group disagree?`,
      `What do you think the artist was trying to say here? Five-second answers. Go.`,
      `If this were made today, would it be controversial? More or less than you think.`,
      `Who made this — a genius or a fraud? The group has to pick a side.`,
      `Is this better in person than in a photo? I want a show of hands.`,
      `Name one thing you would change about this piece. No wrong answers. Fastest answer wins.`,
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
  language: Language = "en"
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
    facts.push(getLocalizedTemplate(factTranslations.monet, language));
  }

  if (text.includes("van gogh") || text.includes("ואן גוך")) {
    facts.push(getLocalizedTemplate(factTranslations.vanGogh, language));
  }

  if (text.includes("picasso") || text.includes("פיקאסו")) {
    facts.push(getLocalizedTemplate(factTranslations.picasso, language));
  }

  if (text.includes("ancient") || text.includes("egypt") || text.includes("עתיק") || text.includes("מצרים")) {
    facts.push(getLocalizedTemplate(factTranslations.ancient, language));
  }

  if (text.includes("sculpture") || text.includes("marble") || text.includes("פסל") || text.includes("שיש")) {
    facts.push(getLocalizedTemplate(factTranslations.sculpture, language));
  }

  // Generic fun facts if no specific match
  if (facts.length === 0) {
    facts.push(getLocalizedTemplate(factTranslations.generic, language));
  }

  return facts;
}

/**
 * Shorten sentences for kids mode.
 *
 * Uses age-appropriate word limits from getAgeAdaptation():
 *   4-6:  8 words max per sentence
 *   7-10: 12 words max per sentence
 *   11-14: 18 words max per sentence
 *
 * Also LIMITS TOTAL SENTENCES to prevent info-dump:
 *   4-6:  max 4 sentences per stop
 *   7-10: max 6 sentences per stop
 *   11-14: max 8 sentences per stop
 */
export function shortenForKids(
  text: string,
  language: Language = "en",
  ageRange: KidsAgeRange = "7-10",
): string {
  const { maxWordsPerSentence } = getAgeAdaptation(ageRange);
  const maxSentences = ageRange === "4-6" ? 4 : ageRange === "7-10" ? 6 : 8;

  // Split into sentences
  const sentences = text.match(/[^.!?]+[.!?]+/g) || [text];

  const hebrewConjunctions = /,|ו|אבל|או/;
  const englishConjunctions = /,|and|but|or/;
  const spanishConjunctions = /,|y|pero|o/;

  const conjunctions = language === "he"
    ? hebrewConjunctions
    : language === "es"
      ? spanishConjunctions
      : englishConjunctions;

  const shortened: string[] = [];

  for (const sentence of sentences) {
    if (shortened.length >= maxSentences) break;

    const words = sentence.trim().split(/\s+/);

    if (words.length <= maxWordsPerSentence) {
      shortened.push(sentence.trim());
    } else {
      // Split at conjunctions
      const parts = sentence.split(conjunctions);
      for (const part of parts) {
        if (shortened.length >= maxSentences) break;
        const partWords = part.trim().split(/\s+/);
        if (partWords.length > 0 && partWords.length <= maxWordsPerSentence) {
          let cleaned = part.trim();
          if (!/[.!?]$/.test(cleaned)) cleaned += ".";
          shortened.push(cleaned);
        } else if (partWords.length > maxWordsPerSentence) {
          // Hard-cut at word limit
          shortened.push(partWords.slice(0, maxWordsPerSentence).join(" ") + ".");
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
  language: Language = "en"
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
    //   ✗ No academic register: no "exemplifies", "interplay", "juxtaposition"
    //
    if (language === "he") {
      return text
        .replace(/שימו לב ל/g, "תראו את")
        .replace(/חשוב על/g, "חשבו ביחד על")
        .replace(/עכשיו תסתכל/g, "תסתכלו ביחד")
        .replace(/ניתן לראות/g, "אפשר לראות")
        .replace(/מדגים את/g, "מראה את");
    }
    if (language === "es") {
      return text
        .replace(/\bObserva\b/g, "Miren juntos")
        .replace(/\bConsidera\b/g, "Piensen en")
        .replace(/\bEs notable que\b/g, "Algo interesante:")
        .replace(/\bEjemplifica\b/g, "Muestra")
        .replace(/\bLa yuxtaposición\b/g, "El contraste");
    }
    // English: de-academicize for date mode
    let result = text;
    // Replace academic register with warm conversational tone
    result = result.replace(/\bNotice\b/g, "Take a look together at");
    result = result.replace(/\bConsider\b/g, "Think about");
    result = result.replace(/\bIt is noteworthy that\b/gi, "Here's something interesting —");
    result = result.replace(/\bThis work exemplifies\b/gi, "This is a great example of");
    result = result.replace(/\bThe interplay between\b/gi, "The way");
    result = result.replace(/\bjuxtaposition\b/gi, "contrast");
    result = result.replace(/\bOne observes\b/gi, "You can see");
    result = result.replace(/\bIt can be seen that\b/gi, "You'll notice");
    result = result.replace(/\bThe viewer\b/gi, "You");
    result = result.replace(/\bvisitors often\b/gi, "people usually");
    result = result.replace(/\bdemonstrates\b/gi, "shows");
    result = result.replace(/\bnevertheless\b/gi, "still");
    result = result.replace(/\bfurthermore\b/gi, "and");
    result = result.replace(/\bconsequently\b/gi, "so");
    result = result.replace(/\bthereby\b/gi, "which");
    result = result.replace(/\bwherein\b/gi, "where");
    return result;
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

  if (mode === "group") {
    // Group mode: confident, inclusive, slightly louder energy
    // De-academic but not dumbed-down — accessible to mixed expertise
    if (language === "he") {
      return text
        .replace(/שימו לב ל/g, "תסתכלו על")
        .replace(/ניתן לראות/g, "אפשר לראות")
        .replace(/חשוב על/g, "חשבו על")
        .replace(/מדגים את/g, "מראה");
    }
    if (language === "es") {
      return text
        .replace(/\bObserva\b/g, "Miren todos")
        .replace(/\bConsidera\b/g, "Piensen en")
        .replace(/\bEs notable que\b/g, "Lo interesante es que")
        .replace(/\bEjemplifica\b/g, "Muestra");
    }
    let result = text;
    result = result.replace(/\bNotice how\b/g, "Check this out —");
    result = result.replace(/\bConsider the\b/g, "Think about the");
    result = result.replace(/\bIt is noteworthy that\b/gi, "Here's the interesting part —");
    result = result.replace(/\bOne observes\b/gi, "You can see");
    result = result.replace(/\bThe viewer\b/gi, "You");
    result = result.replace(/\bThis work exemplifies\b/gi, "This is a great example of");
    result = result.replace(/\bjuxtaposition\b/gi, "contrast");
    result = result.replace(/\bdemonstrates\b/gi, "shows");
    return result;
  }

  if (mode === "field_trip") {
    // Field-trip mode: educational, age-appropriate, encourage participation.
    // Vocabulary stays accessible; every point has a learning hook.
    if (language === "he") {
      return text
        .replace(/\bשימו לב ל/g, "מי יכול למצוא את")
        .replace(/\bחשוב על/g, "בואו נחשוב ביחד על")
        .replace(/\bזה מראה/g, "מה אתם חושבים שזה מראה?");
    }
    if (language === "es") {
      return text
        .replace(/\bObserva\b/g, "¿Quién puede encontrar")
        .replace(/\bConsidera\b/g, "Pensemos juntos en")
        .replace(/\bEsto muestra\b/g, "¿Qué creen que muestra esto?");
    }
    if (language === "fr") {
      return text
        .replace(/\bObservez\b/g, "Qui peut trouver")
        .replace(/\bConsidérez\b/g, "Réfléchissons ensemble à")
        .replace(/\bCeci montre\b/g, "Que pensez-vous que ceci montre ?");
    }
    if (language === "de") {
      return text
        .replace(/\bBeachten Sie\b/g, "Wer kann das finden:")
        .replace(/\bBedenken Sie\b/g, "Lasst uns gemeinsam nachdenken über")
        .replace(/\bDies zeigt\b/g, "Was glaubt ihr, zeigt das hier?");
    }
    if (language === "zh") {
      return text
        .replace(/请注意/g, "谁能找到")
        .replace(/考虑/g, "让我们一起想想")
        .replace(/这显示/g, "你们觉得这展示了什么？");
    }
    if (language === "ja") {
      return text
        .replace(/ご覧ください/g, "誰が見つけられるかな？")
        .replace(/考えてみてください/g, "一緒に考えてみましょう")
        .replace(/これは/g, "これは何を表していると思いますか？");
    }
    if (language === "ar") {
      return text
        .replace(/لاحظ/g, "من يستطيع أن يجد")
        .replace(/فكر في/g, "لنفكر معاً في")
        .replace(/هذا يُظهر/g, "ما رأيكم أن هذا يُظهر؟");
    }
    let result = text;
    result = result.replace(/\bNotice\b/g, "Who can spot");
    result = result.replace(/\bConsider\b/g, "Let's think together about");
    result = result.replace(/\bThis shows\b/g, "What do you think this shows?");
    result = result.replace(/\bThe viewer\b/gi, "Everyone");
    result = result.replace(/\bOne observes\b/gi, "We can see");
    return result;
  }

  if (mode === "creator") {
    // Creator mode: focus on process, technique, and craft decisions.
    // Assume expertise; don't explain basics. Highlight material choices,
    // compositional strategies, and the maker's problem-solving.
    if (language === "he") {
      return text
        .replace(/\bזה יפה\b/g, "שימו לב לבחירה הטכנית")
        .replace(/\bהאמן\b/g, "היוצר/ת")
        .replace(/\bצויר\b/g, "בוצע");
    }
    if (language === "es") {
      return text
        .replace(/\bEs bonito\b/gi, "Observa la decisión técnica")
        .replace(/\bel artista\b/gi, "el/la creador/a")
        .replace(/\bpintado\b/gi, "ejecutado");
    }
    if (language === "fr") {
      return text
        .replace(/\bC'est beau\b/gi, "Notez le choix technique")
        .replace(/\bl'artiste\b/gi, "le/la créateur/trice")
        .replace(/\bpeint\b/gi, "exécuté");
    }
    if (language === "de") {
      return text
        .replace(/\bDas ist schön\b/gi, "Beachten Sie die technische Entscheidung")
        .replace(/\bder Künstler\b/gi, "der/die Schöpfer/in")
        .replace(/\bgemalt\b/gi, "ausgeführt");
    }
    if (language === "zh") {
      return text
        .replace(/很漂亮/g, "注意技术选择")
        .replace(/艺术家/g, "创作者")
        .replace(/绘制/g, "制作");
    }
    if (language === "ja") {
      return text
        .replace(/美しい/g, "技術的な選択に注目してください")
        .replace(/アーティスト/g, "制作者")
        .replace(/描かれた/g, "制作された");
    }
    if (language === "ar") {
      return text
        .replace(/جميل/g, "لاحظ القرار التقني")
        .replace(/الفنان/g, "المبدع")
        .replace(/رُسم/g, "نُفِّذ");
    }
    let result = text;
    result = result.replace(/\bbeautiful\b/gi, "technically accomplished");
    result = result.replace(/\bthe artist\b/gi, "the maker");
    result = result.replace(/\bpainted\b/gi, "executed");
    result = result.replace(/\bThis is a painting of\b/gi, "The maker chose to depict");
    result = result.replace(/\bwas created\b/gi, "was produced using");
    result = result.replace(/\bThe viewer\b/gi, "A practitioner");
    return result;
  }

  if (mode === "visually_impaired") {
    // Visually impaired mode: all visual references → sensory descriptions
    // Import the translateVisualToSensory function for the heavy lifting;
    // here we just handle the quick tone adjustments
    if (language === "he") {
      return text
        .replace(/\bתסתכל על\b/g, "לפניך")
        .replace(/\bתראה\b/g, "יש כאן")
        .replace(/\bשים לב ל\b/g, "דבר חשוב:")
        .replace(/\bמרחוק\b/g, "מרחק של כמה צעדים")
        .replace(/\bהמבט\b/g, "תשומת הלב");
    }
    if (language === "es") {
      return text
        .replace(/\bMira\b/g, "Frente a ti hay")
        .replace(/\bmira\b/g, "frente a ti hay")
        .replace(/\bObserva\b/g, "Hay aquí")
        .replace(/\bFíjate\b/g, "Hay un detalle:")
        .replace(/\bSi miras de cerca\b/gi, "Si te acercas");
    }
    let result = text;
    result = result.replace(/\bLook at\b/g, "In front of you is");
    result = result.replace(/\blook at\b/g, "in front of you is");
    result = result.replace(/\bSee how\b/g, "The way");
    result = result.replace(/\bsee how\b/g, "the way");
    result = result.replace(/\bNotice how\b/g, "Here's something important:");
    result = result.replace(/\bnotice how\b/g, "here's something important:");
    result = result.replace(/\bYou can see\b/gi, "There is");
    result = result.replace(/\bStep back\b/gi, "If you were to step back");
    result = result.replace(/\bLean in\b/gi, "Up close");
    result = result.replace(/\byour eyes\b/gi, "your attention");
    result = result.replace(/\byour eye\b/gi, "your attention");
    result = result.replace(/\bLet your eyes\b/gi, "Imagine tracing");
    result = result.replace(/\bSquint\b/gi, "Imagine blurring the details");
    result = result.replace(/\bThe viewer\b/gi, "You");
    return result;
  }

  if (mode === "analytical") {
    // Analytical mode: evidence-first, no emotional fluff, no vague metaphors.
    // Strip: unfounded emotional claims, "imagine" directives, hand-wavy language.
    // Keep: verifiable observations, structural analysis, process descriptions.
    if (language === "he") {
      return text
        .replace(/\bהרגש את\b/g, "שים לב ל")
        .replace(/\bדמיין\b/g, "שקול")
        .replace(/\bנשום\b/g, "")
        .replace(/\bקסם\b/g, "מורכבות");
    }
    if (language === "es") {
      return text
        .replace(/\bSiente\b/g, "Observa")
        .replace(/\bsiente\b/g, "observa")
        .replace(/\bImagina\b/g, "Considera")
        .replace(/\bimagina\b/g, "considera")
        .replace(/\bmagia\b/gi, "complejidad")
        .replace(/\bmágico\b/gi, "notable");
    }
    let result = text;

    // Strip emotional filler phrases
    result = result.replace(/\bFeel the\b/gi, "Note the");
    result = result.replace(/\bfeel the\b/gi, "note the");
    result = result.replace(/\bImagine\b/g, "Consider");
    result = result.replace(/\bimagine\b/g, "consider");
    result = result.replace(/\bLet that sink in\b/gi, "");
    result = result.replace(/\blet that sink in\b/gi, "");
    result = result.replace(/\bThat's the magic\b/gi, "That's the mechanism");
    result = result.replace(/\bmagic\b/gi, "mechanism");
    result = result.replace(/\bmagical\b/gi, "notable");
    result = result.replace(/\bhaunt(?:s|ed|ing)?\b/gi, "persist$1");
    result = result.replace(/\bpersist(?:s|ed|ing)?\b/g, (m) => m); // fix double replace
    result = result.replace(/\bterrified\b/gi, "constrained");
    result = result.replace(/\bbeautiful\b/gi, "technically accomplished");
    result = result.replace(/\bstunning\b/gi, "structurally significant");
    result = result.replace(/\bgorgeous\b/gi, "well-executed");
    result = result.replace(/\bbreathtaking\b/gi, "exceptional");
    result = result.replace(/\bsoul\b/gi, "intention");
    result = result.replace(/\bheart and soul\b/gi, "sustained effort");
    result = result.replace(/\bbreathes? life\b/gi, "provides detail");
    result = result.replace(/\bspeak(?:s)? to (?:us|you|the viewer)\b/gi, "communicates");

    // Strip unfounded generalization patterns
    result = result.replace(/\bEvery artist\b/gi, "Many practitioners");
    result = result.replace(/\bevery artist\b/gi, "many practitioners");
    result = result.replace(/\bAll great art\b/gi, "Significant works");
    result = result.replace(/\ball great art\b/gi, "significant works");

    // Replace rhetorical "feel" questions with analytical framing
    result = result.replace(/\bDoes this make you feel\b/gi, "What is the structural effect of");
    result = result.replace(/\bHow does that make you feel\b/gi, "What does that indicate about");
    result = result.replace(/\bWhat do you feel\b/gi, "What do you observe");

    // Replace vague metaphor patterns
    result = result.replace(/\bThere's something about\b/gi, "A notable property of");
    result = result.replace(/\bthere's something about\b/gi, "a notable property of");
    result = result.replace(/\bThere's a quality\b/gi, "There's a measurable characteristic");

    // "Almost" hedging without substance
    result = result.replace(/\byou can almost feel\b/gi, "the texture is");
    result = result.replace(/\byou can almost hear\b/gi, "the composition suggests");
    result = result.replace(/\byou can almost taste\b/gi, "the detail level is");

    return result;
  }

  if (mode === "decolonial") {
    // Decolonial mode: strip hierarchy language, colonial framing,
    // Eurocentric defaults. Replace with provenance-aware, power-conscious
    // language that acknowledges cultural specificity.
    if (language === "he") {
      return text
        .replace(/\bיצירת מופת\b/g, "יצירה משמעותית")
        .replace(/\bגאון\b/g, "יוצר/ת")
        .replace(/\bאמנות פרימיטיבית\b/g, "מסורת יצירה")
        .replace(/\bגילוי\b/g, "מפגש")
        .replace(/\bהעולם המערבי\b/g, "אירופה")
        .replace(/\bלא מערבי\b/g, "ממסורות אחרות");
    }
    if (language === "es") {
      return text
        .replace(/\bobra maestra\b/gi, "obra significativa")
        .replace(/\bgenio\b/gi, "creador/a")
        .replace(/\barte primitivo\b/gi, "tradición creativa")
        .replace(/\bdescubrimiento\b/gi, "encuentro")
        .replace(/\bmundo occidental\b/gi, "Europa")
        .replace(/\bno occidental\b/gi, "de otras tradiciones")
        .replace(/\btribus?\b/gi, "comunidades")
        .replace(/\bexótico\b/gi, "distinto");
    }
    let result = text;
    // ── Hierarchy language ──
    result = result.replace(/\bmasterpiece\b/gi, "significant work");
    result = result.replace(/\bOld Master(?:s)?\b/gi, "European painter");
    // Only replace "master(s)" in art context — e.g., "a master of painting",
    // "the masters of the Renaissance". Don't catch: masterclass, headmaster, etc.
    result = result.replace(/\b(?:a |the |great |true |acknowledged )master(?:s)?\b/gi, (m) => m[0] === m[0].toUpperCase() ? "Accomplished practitioner" : "accomplished practitioner");
    result = result.replace(/\bgenius(?:es)?\b/gi, "maker");
    result = result.replace(/\bgreat(?:est)? work(?:s)? of art\b/gi, "significant work");
    result = result.replace(/\bhigh art\b/gi, "art elevated by institutions");
    result = result.replace(/\blow art\b/gi, "art outside institutional recognition");
    result = result.replace(/\bfine art(?:s)?\s+tradition\b/gi, "European academic art tradition");
    result = result.replace(/\ba fine art(?:s)?\b/gi, "an art form in the European academic tradition");
    result = result.replace(/\bfine art(?:s)?\b/gi, "European academic art");
    result = result.replace(/\bdecorative art(?:s)?\b/gi, "functional and aesthetic practice");
    // Only replace "craft(s)" when it stands alone or in art-context ("craft vs art")
    // Don't catch: spacecraft, witchcraft, craftsman, statecraft, etc.
    result = result.replace(/\b(?:mere |just |only )?(?:arts? and |)craft(?:s)?(?:\s+(?:tradition|practice|object|item|vs|versus|or art))?(?!\w)/gi, (m) => {
      if (/(?:space|witch|state|war|air|water|wood|mine|hover)/i.test(m)) return m; // compound words
      return m[0] === m[0].toUpperCase() ? "Making tradition" : "making tradition";
    });
    result = result.replace(/\bprimitive art\b/gi, "art from a tradition outside European categories");
    result = result.replace(/\bprimitive\b/gi, "early or non-European");
    // ── Colonial framing ──
    result = result.replace(/\bexotic\b/gi, "culturally distinct");
    result = result.replace(/\btribal\b/gi, "community-based");
    result = result.replace(/\btribe(?:s)?\b/gi, "community");
    result = result.replace(/\bnon-Western\b/gi, "from outside the European tradition");
    result = result.replace(/\bWestern art\b/gi, "art in the European tradition");
    result = result.replace(/\bWestern tradition\b/gi, "European tradition");
    result = result.replace(/\bWestern canon\b/gi, "European institutional canon");
    result = result.replace(/\bthe West\b/gi, "Europe and its settler colonies");
    result = result.replace(/\bNew World\b/gi, "the Americas");
    result = result.replace(/\bOld World\b/gi, "Afro-Eurasia");
    result = result.replace(/\bdiscover(?:ed|y|ies)\b/gi, (m) => {
      // Preserve "discover" in non-colonial contexts (e.g., "discover the details")
      return m;
    });
    // ── Universalizing European experience ──
    result = result.replace(/\bthe art world\b/gi, "the international art market");
    result = result.replace(/\buniversal(?:ly)? (?:human|appeal|beauty|truth)\b/gi, "broadly resonant");
    result = result.replace(/\btimeless beauty\b/gi, "enduring aesthetic interest");
    result = result.replace(/\btimeless\b/gi, "long-valued");
    result = result.replace(/\bciviliz(?:ation|ed)\b/gi, "society");
    result = result.replace(/\bthe civilized world\b/gi, "certain societies");
    // ── Provenance consciousness ──
    result = result.replace(/\bThis (?:painting|sculpture|object|piece) is from\b/gi, "This was made within the traditions of");
    result = result.replace(/\bacquired by the museum\b/gi, "came into the museum's possession");
    return result;
  }

  if (mode === "speed") {
    // Speed mode: strip ALL padding. No warm-ups, no softeners, no
    // rhetorical questions, no "let me tell you" preambles. Get to the
    // single most interesting fact or observation, then move.
    if (language === "he") {
      return text
        .replace(/\bתן לי לספר לך\b/g, "")
        .replace(/\bבואו נסתכל על\b/g, "")
        .replace(/\bקח רגע\b/g, "")
        .replace(/\bדמיין\b/g, "")
        .replace(/\bשים לב ש\b/g, "");
    }
    if (language === "es") {
      return text
        .replace(/\bDéjame contarte\b/gi, "")
        .replace(/\bVamos a ver\b/gi, "")
        .replace(/\bTómate un momento\b/gi, "")
        .replace(/\bImagina\b/gi, "");
    }
    let result = text;
    // Strip preamble phrases that delay the point
    result = result.replace(/\bLet me tell you (?:something |a story |about |why )/gi, "");
    result = result.replace(/\bHere's (?:the thing|what's interesting|what I love) —?\s*/gi, "");
    result = result.replace(/\bI want you to\s+/gi, "");
    result = result.replace(/\bTake a (?:moment|breath|second)\b[^.]*\.\s*/gi, "");
    result = result.replace(/\bImagine (?:standing|being|yourself)\b[^.]*\.\s*/gi, "");
    result = result.replace(/\bPicture this[:.]\s*/gi, "");
    result = result.replace(/\bLet's (?:pause|stop|take a moment|think about)\b[^.]*\.\s*/gi, "");
    result = result.replace(/\bBefore we (?:look|talk|move)\b[^.]*,\s*/gi, "");
    result = result.replace(/\bI could talk about this (?:all day|for hours)\b[^.]*\.\s*/gi, "");
    result = result.replace(/\bStand with me here\b[^.]*\.\s*/gi, "");
    result = result.replace(/\bCome closer with me\b[^.]*\.\s*/gi, "");
    // Strip reflection invitations
    result = result.replace(/\bWhat (?:does|do|would|might) (?:this|that|it) (?:mean|say|tell us)\b[^.?]*[.?]\s*/gi, "");
    result = result.replace(/\bThink about (?:that|this|what|how)\b[^.]*\.\s*/gi, "");
    result = result.replace(/\bSit with that for a (?:moment|second)\b[^.]*\.\s*/gi, "");
    // Strip "you know" and conversational padding
    result = result.replace(/\bYou know,?\s*/gi, "");
    result = result.replace(/\bHere's the thing,?\s*/gi, "");
    result = result.replace(/\bThe thing is,?\s*/gi, "");
    result = result.replace(/\bSo,?\s+/gi, "");
    result = result.replace(/\bNow,?\s+/gi, "");
    result = result.replace(/\bRight\.\s*/gi, "");
    // Clean up residual whitespace
    result = result.replace(/\s{2,}/g, " ").trim();
    return result;
  }

  if (mode === "relaxed") {
    // Relaxed mode: simplify vocabulary, soften tone, add reassurance.
    // The visitor walks slowly, needs repetition, prefers calm, and
    // dislikes fast pacing or complex language.
    if (language === "he") {
      return text
        .replace(/\bמורכב\b/g, "מיוחד")
        .replace(/\bלתבונן\b/g, "להסתכל")
        .replace(/\bלהעריך\b/g, "ליהנות מ");
    }
    if (language === "es") {
      let resultado = text;
      // 1. SIMPLIFY ACADEMIC VOCABULARY
      resultado = resultado.replace(/\bcomplejo\b/gi, "especial");
      resultado = resultado.replace(/\bcontemplar\b/gi, "mirar");
      resultado = resultado.replace(/\bapreciar\b/gi, "disfrutar");
      resultado = resultado.replace(/\byuxtaposición\b/gi, "contraste");
      resultado = resultado.replace(/\byuxtapuesto\b/gi, "lado a lado");
      resultado = resultado.replace(/\bcomposición\b/gi, "cómo está organizado");
      resultado = resultado.replace(/\bejemplifica\b/gi, "muestra");
      resultado = resultado.replace(/\bepitomiza\b/gi, "es un buen ejemplo de");
      resultado = resultado.replace(/\brenacimiento\b/gi, "una época de grandes cambios en Europa");
      resultado = resultado.replace(/\bvanguardia\b/gi, "artistas que probaban cosas nuevas");
      resultado = resultado.replace(/\bpostmodernismo\b/gi, "arte reciente que cuestiona ideas anteriores");
      resultado = resultado.replace(/\babstracción\b/gi, "formas y colores en vez de imágenes realistas");
      resultado = resultado.replace(/\bfigurativo\b/gi, "que muestra personas u objetos reales");
      resultado = resultado.replace(/\bminimalismo\b/gi, "simple, con muy pocos elementos");
      resultado = resultado.replace(/\bsurrealismo\b/gi, "como un sueño");
      resultado = resultado.replace(/\bimpresionismo\b/gi, "pintura que captura la sensación de un momento");
      resultado = resultado.replace(/\bexpresionismo\b/gi, "arte que muestra sentimientos fuertes");
      resultado = resultado.replace(/\bcubismo\b/gi, "arte que muestra las cosas desde muchos ángulos a la vez");
      resultado = resultado.replace(/\bestético\b/gi, "bonito");
      resultado = resultado.replace(/\bevocador\b/gi, "conmovedor");
      resultado = resultado.replace(/\bprocedencia\b/gi, "de dónde viene");
      resultado = resultado.replace(/\biconografía\b/gi, "los símbolos y lo que significan");
      resultado = resultado.replace(/\bmecenazgo\b/gi, "apoyo de una persona rica");
      resultado = resultado.replace(/\bobra\b/gi, "pieza");
      // 2. SOFTEN INTENSITY LANGUAGE
      resultado = resultado.replace(/\bextraordinario\b/gi, "bonito");
      resultado = resultado.replace(/\bnotable\b/gi, "especial");
      resultado = resultado.replace(/\bimpresionante\b/gi, "bonito");
      resultado = resultado.replace(/\bsobrecogedor\b/gi, "muy bonito");
      resultado = resultado.replace(/\brevolucionario\b/gi, "muy nuevo");
      resultado = resultado.replace(/\bsin precedentes\b/gi, "el primero de su tipo");
      resultado = resultado.replace(/\bmonumental\b/gi, "grande e importante");
      // 3. REPLACE ENERGETIC OPENERS
      resultado = resultado.replace(/\bMira esto\b/gi, "Observa esto con calma");
      resultado = resultado.replace(/\b¿Estás listo\?\s*/gi, "");
      resultado = resultado.replace(/\bVamos a sumergirnos\b/gi, "Vamos a ver");
      resultado = resultado.replace(/\b¡Aquí vamos!\s*/gi, "Empecemos. ");
      // 4. REDUCE RAPID-FIRE COMMANDS
      resultado = resultado.replace(/\b¡Mira!\s*/gi, "Mira con calma. ");
      resultado = resultado.replace(/\brápidamente\b/gi, "despacio");
      resultado = resultado.replace(/\bAntes de seguir,\s*/gi, "Cuando estés listo, ");
      resultado = resultado.replace(/\bSigamos\b/gi, "Continuemos cuando quieras");
      // 5. CLEAN UP
      resultado = resultado.replace(/\s{2,}/g, " ").trim();
      return resultado;
    }
    let result = text;
    // 1. SIMPLIFY ACADEMIC VOCABULARY
    result = result.replace(/\bjuxtapos(?:ed|ition|es|ing)\b/gi, (m) => m[0] === m[0].toUpperCase() ? "Placed side by side" : "placed side by side");
    result = result.replace(/\bcontemplate\b/gi, "look at");
    result = result.replace(/\bcontemplation\b/gi, "looking closely");
    result = result.replace(/\bexemplif(?:y|ies|ied)\b/gi, "shows");
    result = result.replace(/\bepitomiz(?:e|es|ed)\b/gi, "is a good example of");
    result = result.replace(/\brenaissance\b/gi, "a time of great change in Europe");
    result = result.replace(/\bcomposition\b/gi, "how things are arranged");
    result = result.replace(/\bchiaroscuro\b/gi, "the play of light and shadow");
    result = result.replace(/\bimpasto\b/gi, "thick layers of paint");
    result = result.replace(/\bsfumato\b/gi, "soft, hazy edges");
    result = result.replace(/\btrompe l'oeil\b/gi, "a painting that tricks your eye");
    result = result.replace(/\baesthetic\b/gi, "beautiful");
    result = result.replace(/\bevocat(?:ive|ion)\b/gi, "touching");
    result = result.replace(/\bprovenance\b/gi, "history of who owned it");
    result = result.replace(/\biconography\b/gi, "symbols and their meanings");
    result = result.replace(/\bpatron(?:age)?\b/gi, (m) => /patronage/i.test(m) ? "support from a wealthy person" : "supporter");
    result = result.replace(/\boeuvre\b/gi, "body of work");
    result = result.replace(/\bavant-garde\b/gi, "artists who tried new things");
    result = result.replace(/\bpost-?modern(?:ism|ist)?\b/gi, "recent art that questions older ideas");
    result = result.replace(/\babstract(?:ion)?\b/gi, (m) => /abstraction/i.test(m) ? "shapes and colours rather than realistic pictures" : "not a realistic picture");
    result = result.replace(/\bfigurative\b/gi, "showing real people or objects");
    result = result.replace(/\bminimalis(?:m|t)\b/gi, "simple, using very few elements");
    result = result.replace(/\bsurrealis(?:m|t|tic)\b/gi, "dream-like");
    result = result.replace(/\bimpressionis(?:m|t|tic)\b/gi, "painting that captures the feeling of a moment");
    result = result.replace(/\bexpressionis(?:m|t|tic)\b/gi, "art that shows strong feelings");
    result = result.replace(/\bcubis(?:m|t)\b/gi, "art that shows things from many angles at once");
    // 2. SOFTEN INTENSITY LANGUAGE
    result = result.replace(/\bextraordinary\b/gi, "lovely");
    result = result.replace(/\bremarkable\b/gi, "special");
    result = result.replace(/\bstunning\b/gi, "beautiful");
    result = result.replace(/\bbreathtaking\b/gi, "very beautiful");
    result = result.replace(/\bgroundbreaking\b/gi, "new and important");
    result = result.replace(/\brevolutionary\b/gi, "very new");
    result = result.replace(/\bunprecedented\b/gi, "the first of its kind");
    result = result.replace(/\bmonumental\b/gi, "big and important");
    // 3. REPLACE ENERGETIC OPENERS with gentle equivalents
    result = result.replace(/\bYou know what's wild\?\s*/gi, "Here's something interesting. ");
    result = result.replace(/\bGet this\.\s*/gi, "Here's a nice detail. ");
    result = result.replace(/\bOkay, so —\s*/gi, "So, ");
    result = result.replace(/\bReal talk —\s*/gi, "");
    result = result.replace(/\bFun fact\.\s*/gi, "Here's something nice to know. ");
    result = result.replace(/\bBetween you and me —\s*/gi, "Just between us — ");
    result = result.replace(/\bCheck this out\b/gi, "Have a look at this");
    result = result.replace(/\bAre you ready\?\s*/gi, "");
    result = result.replace(/\bLet's dive in\b/gi, "Let's take a look");
    result = result.replace(/\bBuckle up\b/gi, "");
    result = result.replace(/\bHere we go!\s*/gi, "Let's begin. ");
    // 4. REDUCE RAPID-FIRE COMMANDS to gentle invitations
    result = result.replace(/\bLook at this!\s*/gi, "Have a look here. ");
    result = result.replace(/\bLook!\s*/gi, "Look gently. ");
    result = result.replace(/\bNow,?\s+quickly\b/gi, "Now, gently");
    result = result.replace(/\bquickly\b/gi, "slowly");
    result = result.replace(/\bBefore we move on,\s*/gi, "When you're ready, ");
    result = result.replace(/\bLet's keep going\b/gi, "Let's carry on when you're ready");
    result = result.replace(/\bmoving on\b/gi, "going forward");
    result = result.replace(/\bLet's hurry\b/gi, "Let's take our time");
    // 5. CLEAN UP
    result = result.replace(/\s{2,}/g, " ").trim();
    return result;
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

  if (mode === "intellectual") {
    // Intellectual depth mode: precise but warm, conceptually rich,
    // upgrade shallow observations, hedge where uncertain, welcome jargon.
    let result = text;

    // 1. UPGRADE SHALLOW DESCRIPTIONS — "This is a painting of" → conceptual framing
    result = result.replace(
      /\bThis is a (?:painting|sculpture|work|piece) (?:of|depicting|showing) /gi,
      "What we're looking at is a work that engages with ",
    );

    // 2. UPGRADE WEAK TEMPORAL FRAMING — "Created in 1889" → "In 1889, at the height of..."
    result = result.replace(
      /\b(?:Created|Made|Painted|Completed) in (\d{3,4})\b/gi,
      (_m, year) => `In ${year} — at a moment when the field was shifting —`,
    );

    // 3. REPLACE UNEARNED SUPERLATIVES with grounded claims
    result = result.replace(/\bone of the (?:greatest|most famous|most important) works\b/gi, "a work that catalysed a major shift in the field");
    result = result.replace(/\bchanged art forever\b/gi, "forced a rethinking of what was possible");
    result = result.replace(/\bThis changed everything\b/gi, "This reframed the conversation");

    // 4. ADD SCHOLARLY HEDGING to absolute claims
    result = result.replace(/\bThis means\b/g, "The prevailing reading suggests");
    result = result.replace(/\bThis proves\b/g, "This supports the argument that");
    result = result.replace(/\bObviously\b/g, "It's widely accepted that");
    result = result.replace(/\bobviously\b/g, "on the evidence available,");
    result = result.replace(/\bClearly\b/g, "The evidence suggests");
    result = result.replace(/\bclearly\b/g, "the evidence suggests");

    // 5. KEEP TECHNICAL VOCABULARY — intellectual visitors WANT jargon
    // (Do NOT simplify chiaroscuro, sfumato, iconography, etc.)

    // 6. CLEAN UP
    result = result.replace(/\s{2,}/g, " ").trim();
    return result;
  }

  return text;
}
