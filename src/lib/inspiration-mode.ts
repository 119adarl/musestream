/**
 * Inspiration Mode System
 * "Why Go?" content that motivates users before visiting
 * Short, emotional, visual - no academic language
 */

import type { Language, FullLanguageRecord } from "./i18n/languages";
import { langRecord, getLocalizedTemplate, langRecordMap } from "./i18n/languages";

/**
 * Types of inspiration content
 */
export type InspirationCategory =
  | "emotional"       // How it makes you feel
  | "unique"          // What makes it special
  | "moment"          // A specific moment to look forward to
  | "secret"          // Something unexpected
  | "people"          // Why people love it
  | "unforgettable";  // The one thing you won't forget

/**
 * Inspiration content for a museum
 */
export interface MuseumInspiration {
  museumId: string;
  museumName: string;
  /** The big emotional hook */
  headline: string;
  /** One sentence that captures it */
  tagline: string;
  /** Why people love this place */
  whyPeopleLove: string[];
  /** One thing worth seeing */
  mustSee: {
    title: string;
    teaser: string;
    emotionalHook: string;
  };
  /** The feeling you'll leave with */
  afterglow: string;
  /** Visual mood words */
  vibes: string[];
  /** Hero image hint (for UI) */
  imageHint: string;
}

/**
 * Generic inspiration templates for museums without custom content
 */
const GENERIC_HEADLINES: FullLanguageRecord<string[]> = langRecord({
  en: [
    "This isn't just a museum. It's a time machine.",
    "The kind of place that changes how you see things.",
    "You'll leave seeing the world differently.",
    "Some places just hit different. This is one of them.",
    "Not a museum. An experience.",
    "Where beauty lives.",
    "The real thing. Up close. No filter.",
    "Walk in curious. Walk out inspired.",
  ],
  es: [
    "Esto no es solo un museo. Es una máquina del tiempo.",
    "El tipo de lugar que cambia cómo ves las cosas.",
    "Saldrás viendo el mundo diferente.",
    "Algunos lugares son especiales. Este es uno de ellos.",
    "No es un museo. Es una experiencia.",
    "Donde vive la belleza.",
  ],
  he: [
    "זה לא סתם מוזיאון. זה מכונת זמן.",
    "סוג המקום שמשנה את הדרך שבה אתה רואה דברים.",
    "תצא ותראה את העולם אחרת.",
    "יש מקומות שפשוט שונים. זה אחד מהם.",
    "לא מוזיאון. חוויה.",
    "איפה שהיופי חי.",
  ],
});

const GENERIC_TAGLINES: FullLanguageRecord<string[]> = langRecord({
  en: [
    "The real thing. Right in front of you.",
    "No screens. No filters. Just you and centuries of human creativity.",
    "Step away from your phone. Step into something real.",
    "The antidote to a noisy world.",
    "Slow down. Look up. Feel something.",
    "Your brain needs this.",
  ],
  es: [
    "Lo real. Justo frente a ti.",
    "Sin pantallas. Sin filtros. Solo tú y siglos de creatividad humana.",
    "Aléjate del teléfono. Entra en algo real.",
    "El antídoto a un mundo ruidoso.",
  ],
  he: [
    "הדבר האמיתי. ממש מולך.",
    "בלי מסכים. בלי פילטרים. רק אתה ומאות שנים של יצירתיות אנושית.",
    "תעזוב את הטלפון. תיכנס למשהו אמיתי.",
    "התרופה לעולם רועש.",
  ],
});

const GENERIC_WHY_PEOPLE_LOVE: FullLanguageRecord<string[]> = langRecord({
  en: [
    "It's quieter than you think. The perfect escape.",
    "You can take your time. No one's rushing you.",
    "There's always something new to notice.",
    "It's one of those rare places where time slows down.",
    "You don't need to know anything. Just show up curious.",
    "It's free therapy. Seriously.",
    "The lighting is perfect. So is the silence.",
    "You'll probably find your new favorite thing.",
    "It makes you feel something. That's rare these days.",
    "Great for solo visits. Even better with someone you like.",
  ],
  es: [
    "Es más tranquilo de lo que piensas. El escape perfecto.",
    "Puedes tomarte tu tiempo. Nadie te apura.",
    "Siempre hay algo nuevo que notar.",
    "Es uno de esos raros lugares donde el tiempo se ralentiza.",
    "No necesitas saber nada. Solo ven con curiosidad.",
    "Es terapia gratis. En serio.",
  ],
  he: [
    "זה שקט יותר ממה שחשבת. הבריחה המושלמת.",
    "אתה יכול לקחת את הזמן שלך. אף אחד לא ממהר אותך.",
    "תמיד יש משהו חדש לשים לב אליו.",
    "זה אחד מהמקומות הנדירים שבהם הזמן מאט.",
    "אתה לא צריך לדעת כלום. רק תבוא סקרן.",
    "זו טיפול בחינם. ברצינות.",
  ],
});

const GENERIC_MUST_SEE_TEASERS: FullLanguageRecord<string[]> = langRecord({
  en: [
    "This one stops people in their tracks.",
    "You'll understand when you see it.",
    "People come from all over the world for this.",
    "Some things you just have to see in person.",
    "This is the one everyone talks about.",
    "Words don't do it justice. You have to be there.",
  ],
  es: [
    "Este detiene a la gente en seco.",
    "Entenderás cuando lo veas.",
    "La gente viene de todo el mundo por esto.",
    "Algunas cosas hay que verlas en persona.",
  ],
  he: [
    "זה עוצר אנשים במקומם.",
    "תבין כשתראה את זה.",
    "אנשים באים מכל העולם בשביל זה.",
    "יש דברים שפשוט צריך לראות בעצמך.",
  ],
});

const GENERIC_EMOTIONAL_HOOKS: FullLanguageRecord<string[]> = langRecord({
  en: [
    "You'll feel something you didn't expect.",
    "It's smaller than you imagined. Somehow that makes it more real.",
    "The colors are unreal. Photos don't capture it.",
    "You'll want to come back.",
    "Time stops for a second. That's the feeling.",
    "It's the kind of thing that shows what people are capable of.",
  ],
  es: [
    "Sentirás algo que no esperabas.",
    "Es más pequeño de lo que imaginabas. De alguna manera eso lo hace más real.",
    "Los colores son increíbles. Las fotos no lo capturan.",
  ],
  he: [
    "תרגיש משהו שלא ציפית לו.",
    "זה קטן יותר ממה שדמיינת. איכשהו זה עושה את זה יותר אמיתי.",
    "הצבעים לא אמיתיים. תמונות לא תופסות את זה.",
  ],
});

const GENERIC_AFTERGLOW: FullLanguageRecord<string[]> = langRecord({
  en: [
    "You'll leave wanting to create something.",
    "The world looks a little different after.",
    "You'll think about it on the way home.",
    "It stays with you. That's how you know it was worth it.",
    "You'll be glad you went.",
    "The kind of day that recharges you.",
  ],
  es: [
    "Saldrás queriendo crear algo.",
    "El mundo se ve un poco diferente después.",
    "Lo pensarás en el camino a casa.",
  ],
  he: [
    "תצא עם רצון ליצור משהו.",
    "העולם נראה קצת אחרת אחרי.",
    "תחשוב על זה בדרך הביתה.",
  ],
});

const VIBE_WORDS: FullLanguageRecord<string[]> = langRecord({
  en: [
    "peaceful", "inspiring", "beautiful", "calm", "surprising",
    "intimate", "grand", "quiet", "timeless", "magical",
    "thought-provoking", "moving", "serene", "awe-inspiring", "unforgettable",
  ],
  es: [
    "pacífico", "inspirador", "hermoso", "tranquilo", "sorprendente",
    "íntimo", "grandioso", "silencioso", "atemporal", "mágico",
  ],
  he: [
    "שליו", "מעורר השראה", "יפה", "רגוע", "מפתיע",
    "אינטימי", "מרשים", "שקט", "נצחי", "קסום",
  ],
});

/**
 * Pre-built inspiration for major museums
 */
const MUSEUM_INSPIRATIONS: Record<string, Partial<FullLanguageRecord<Partial<MuseumInspiration>>>> = langRecordMap({
  "louvre": {
    en: {
      headline: "Where humanity's greatest hits live under one roof.",
      tagline: "Three thousand years of creativity. One unforgettable afternoon.",
      whyPeopleLove: [
        "The building itself is a masterpiece.",
        "You can get lost here — and you should.",
        "Even the floors are beautiful.",
        "It makes you feel small in the best way.",
        "You'll see things that changed history.",
      ],
      mustSee: {
        title: "The Mona Lisa",
        teaser: "Smaller than you think. More powerful than you expect.",
        emotionalHook: "She's been watching visitors for 500 years. Now it's your turn.",
      },
      afterglow: "You'll walk out feeling like you just traveled through time.",
      vibes: ["grand", "overwhelming", "magical", "historic"],
    },
    es: {
      headline: "Donde viven los mejores éxitos de la humanidad bajo un solo techo.",
      tagline: "Tres mil años de creatividad. Una tarde inolvidable.",
    },
    he: {
      headline: "איפה שההיטים הגדולים של האנושות חיים תחת קורת גג אחת.",
      tagline: "שלושת אלפים שנה של יצירתיות. אחר צהריים בלתי נשכח.",
    },
  },
  "met": {
    en: {
      headline: "Cultures across time. All under one roof.",
      tagline: "From Egyptian temples to modern masters — and everything in between.",
      whyPeopleLove: [
        "You could spend a week and still not see everything.",
        "The roof garden has the best views in Manhattan.",
        "NY, NJ, and CT residents can pay what they wish. Check the website for current pricing.",
        "The Temple of Dendur is in a glass room. Yes, a whole Egyptian temple.",
        "Every visit is different.",
      ],
      mustSee: {
        title: "The Temple of Dendur",
        teaser: "A 2,000-year-old Egyptian temple. In New York City.",
        emotionalHook: "When the Aswan High Dam threatened to flood Nubian monuments in the 1960s, Egypt relocated several temples and offered this one to the U.S. in 1965. Standing inside it is extraordinary — and raises real questions about where ancient things belong.",
      },
      afterglow: "You'll feel like you've traveled the world.",
      vibes: ["epic", "diverse", "surprising", "endless"],
    },
  },
  "moma": {
    en: {
      headline: "Where modern art makes sense. Or doesn't. And that's okay.",
      tagline: "Picasso. Warhol. Van Gogh. And things that will make you think.",
      whyPeopleLove: [
        "It's approachable. Art for humans, not critics.",
        "The sculpture garden is perfect for a break.",
        "You'll finally understand why modern art matters.",
        "Great gift shop. Just saying.",
        "The cafe overlooks the garden.",
      ],
      mustSee: {
        title: "Starry Night",
        teaser: "One of the most recognized paintings in the world, by an artist whose life story is just as powerful.",
        emotionalHook: "Van Gogh painted this while staying at an asylum in Saint-Rémy-de-Provence in 1889. The view from his window inspired it — though much of it came from imagination and memory.",
      },
      afterglow: "You'll see art everywhere — on buildings, in ads. And you'll get it.",
      vibes: ["bold", "playful", "thought-provoking", "colorful"],
    },
  },
  "british-museum": {
    en: {
      headline: "Millions of objects. Thousands of cultures. Complicated histories.",
      tagline: "Mummies. The Rosetta Stone. Objects from across human history — and real questions about how they got here.",
      whyPeopleLove: [
        "The permanent collection is free to visit — check the website for any special exhibitions.",
        "You'll see things you read about in history class.",
        "The great court is architecturally stunning.",
        "There's something from almost every culture on Earth.",
        "It raises fascinating questions about who owns the past.",
      ],
      mustSee: {
        title: "The Rosetta Stone",
        teaser: "The key that unlocked Egyptian hieroglyphics.",
        emotionalHook: "Found by a French soldier during Napoleon's campaign in Egypt, later taken by British forces. It changed everything we know about ancient Egypt — and its journey here is a story in itself.",
      },
      afterglow: "You'll think about human history differently — who tells it, who keeps it, who it belongs to.",
      vibes: ["massive", "fascinating", "thought-provoking", "complex"],
    },
  },
  "uffizi": {
    en: {
      headline: "The birthplace of the Renaissance. Still delivering.",
      tagline: "Botticelli. Michelangelo. Da Vinci. All in one building.",
      whyPeopleLove: [
        "The building is a work of art itself.",
        "You're walking through the Renaissance.",
        "The views of the Arno River from the corridors.",
        "It's smaller than you'd think — you can actually see everything.",
        "You'll fall in love with at least one painting.",
      ],
      mustSee: {
        title: "The Birth of Venus",
        teaser: "The goddess emerging from the sea. Pure Renaissance magic.",
        emotionalHook: "Botticelli painted this around 1485 — over five centuries ago. She's still captivating.",
      },
      afterglow: "You'll want to learn to paint.",
      vibes: ["romantic", "golden", "classical", "intimate"],
    },
  },
  "rijksmuseum": {
    en: {
      headline: "The best of the Dutch Golden Age. Under a really nice ceiling.",
      tagline: "Rembrandt. Vermeer. And the most famous group portrait ever made.",
      whyPeopleLove: [
        "The Night Watch has its own room.",
        "The building feels like a cathedral for art.",
        "Vermeer's light is something you have to see in person.",
        "Great café. Great gardens.",
        "It's perfectly curated. Not overwhelming.",
      ],
      mustSee: {
        title: "The Night Watch",
        teaser: "Rembrandt's masterpiece. It's huge. It's dramatic. It's everything.",
        emotionalHook: "He painted it in 1642. It's been controversial ever since. You'll see why.",
      },
      afterglow: "You'll notice light differently. Vermeer does that to you.",
      vibes: ["elegant", "dramatic", "golden", "intimate"],
    },
  },
  "vatican-museums": {
    en: {
      headline: "Michelangelo painted the ceiling. You're about to stand under it.",
      tagline: "Two thousand years of art. One very famous chapel.",
      whyPeopleLove: [
        "The Sistine Chapel. Obviously.",
        "You'll see works that shaped centuries of art and architecture.",
        "The map room is unexpectedly amazing.",
        "It's a journey through time.",
        "You'll feel connected to something bigger.",
      ],
      mustSee: {
        title: "The Sistine Chapel Ceiling",
        teaser: "Michelangelo painted this standing on scaffolding, reaching overhead. It took about four years (1508–1512).",
        emotionalHook: "When you look up, you're seeing his figures — though the colors are now brighter after a major restoration completed in 1994.",
      },
      afterglow: "You'll feel like you witnessed something sacred.",
      vibes: ["sacred", "overwhelming", "beautiful", "historic"],
    },
  },
  "prado": {
    en: {
      headline: "Spain's treasures. Dark, dramatic, unforgettable.",
      tagline: "Velázquez. Goya. El Greco. Masters of shadow and light.",
      whyPeopleLove: [
        "Las Meninas alone is worth the trip.",
        "Goya's Black Paintings are haunting.",
        "It's not as crowded as other major museums.",
        "The gardens outside are perfect for a break.",
        "You'll discover Spanish art you never knew existed.",
      ],
      mustSee: {
        title: "Las Meninas",
        teaser: "One of the most analyzed paintings in art history. And still a mystery.",
        emotionalHook: "Velázquez put himself in it. He's watching you watch them. It messes with your head.",
      },
      afterglow: "You'll think about perspective differently. Literally and figuratively.",
      vibes: ["dramatic", "dark", "powerful", "mysterious"],
    },
  },
  "israel-museum": {
    en: {
      headline: "Five thousand years of history. Many stories. One museum.",
      tagline: "The Dead Sea Scrolls live here. So does a remarkable art collection.",
      whyPeopleLove: [
        "The Shrine of the Book is architecturally stunning.",
        "You'll see ancient manuscripts connected to biblical traditions.",
        "The model of ancient Jerusalem is surprisingly moving.",
        "Israeli art you won't find anywhere else.",
        "The sculpture garden has amazing views.",
      ],
      mustSee: {
        title: "The Dead Sea Scrolls",
        teaser: "Among the oldest known biblical manuscripts. Two thousand years old.",
        emotionalHook: "Someone hid these in a cave. They waited two millennia to be found. Now you can read them.",
      },
      afterglow: "History feels very personal after this.",
      vibes: ["sacred", "ancient", "surprising", "meaningful"],
    },
    he: {
      headline: "חמשת אלפים שנה של היסטוריה. סיפורים רבים. מוזיאון אחד.",
      tagline: "מגילות ים המלח חיות כאן. וגם אוסף אמנות מרשים.",
      whyPeopleLove: [
        "היכל הספר מרהיב מבחינה ארכיטקטונית.",
        "תראה כתבי יד עתיקים הקשורים למסורות המקראיות.",
        "הדגם של ירושלים העתיקה מרגש באופן מפתיע.",
        "אמנות ישראלית שלא תמצא בשום מקום אחר.",
        "גן הפסלים עם נופים מדהימים.",
      ],
      mustSee: {
        title: "מגילות ים המלח",
        teaser: "מבין כתבי היד המקראיים העתיקים ביותר שידועים לנו. בני אלפיים שנה.",
        emotionalHook: "מישהו החביא את אלה במערה. הם חיכו אלפיים שנה שימצאו אותם. עכשיו אתה יכול לקרוא אותם.",
      },
      afterglow: "ההיסטוריה מרגישה מאוד אישית אחרי זה.",
      vibes: ["קדוש", "עתיק", "מפתיע", "משמעותי"],
    },
  },
});

/**
 * Get random items from array
 */
function randomFrom<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function randomN<T>(arr: T[], n: number): T[] {
  const shuffled = [...arr].sort(() => 0.5 - Math.random());
  return shuffled.slice(0, Math.min(n, arr.length));
}

/**
 * Generate inspiration content for a museum
 */
export function generateMuseumInspiration(
  museumId: string,
  museumName: string,
  language: Language,
  highlights?: Array<{ title: string; description?: string }>
): MuseumInspiration {
  // Check for pre-built content
  const prebuilt = MUSEUM_INSPIRATIONS[museumId.toLowerCase()]?.[language];
  
  // Generate or use pre-built content
  const headline = prebuilt?.headline || randomFrom(GENERIC_HEADLINES[language]);
  const tagline = prebuilt?.tagline || randomFrom(GENERIC_TAGLINES[language]);
  
  const whyPeopleLove = prebuilt?.whyPeopleLove || randomN(GENERIC_WHY_PEOPLE_LOVE[language], 5);
  
  // Must-see content
  let mustSee: MuseumInspiration["mustSee"];
  if (prebuilt?.mustSee) {
    mustSee = prebuilt.mustSee;
  } else if (highlights && highlights.length > 0) {
    const highlight = highlights[0];
    mustSee = {
      title: highlight.title,
      teaser: randomFrom(GENERIC_MUST_SEE_TEASERS[language]),
      emotionalHook: randomFrom(GENERIC_EMOTIONAL_HOOKS[language]),
    };
  } else {
    mustSee = {
      title: getGenericMustSeeTitle(language),
      teaser: randomFrom(GENERIC_MUST_SEE_TEASERS[language]),
      emotionalHook: randomFrom(GENERIC_EMOTIONAL_HOOKS[language]),
    };
  }
  
  const afterglow = prebuilt?.afterglow || randomFrom(GENERIC_AFTERGLOW[language]);
  const vibes = prebuilt?.vibes || randomN(VIBE_WORDS[language], 4);
  
  return {
    museumId,
    museumName,
    headline,
    tagline,
    whyPeopleLove,
    mustSee,
    afterglow,
    vibes,
    imageHint: `${museumName.toLowerCase().replace(/\s+/g, "-")}-hero`,
  };
}

/**
 * Get generic must-see title
 */
function getGenericMustSeeTitle(language: Language): string {
  const titles: FullLanguageRecord<string[]> = langRecord({
    en: ["The Highlight", "The Must-See", "The One Everyone Talks About", "The Showstopper"],
    es: ["Lo Destacado", "Lo Imperdible", "Del Que Todos Hablan"],
    he: ["הדגש", "החובה לראות", "זה שכולם מדברים עליו"],
  });
  return randomFrom(titles[language]);
}

/**
 * Get inspiration card content (short version for UI cards)
 */
export function getInspirationCard(
  inspiration: MuseumInspiration,
  language: Language
): {
  title: string;
  subtitle: string;
  highlight: string;
  vibeText: string;
  ctaText: string;
} {
  const ctaTexts: FullLanguageRecord<string[]> = langRecord({
    en: ["See why →", "Discover more", "Start exploring", "Let's go"],
    es: ["Descubre por qué →", "Explora más", "Empezar a explorar", "Vamos"],
    he: ["תראה למה →", "גלה עוד", "התחל לחקור", "בוא נלך"],
  });
  
  return {
    title: inspiration.headline,
    subtitle: inspiration.tagline,
    highlight: `${inspiration.mustSee.title}: ${inspiration.mustSee.teaser}`,
    vibeText: inspiration.vibes.join(" • "),
    ctaText: randomFrom(ctaTexts[language]),
  };
}

/**
 * Generate spoken inspiration intro (for voice)
 */
export function generateSpokenInspiration(
  inspiration: MuseumInspiration,
  language: Language
): string {
  const intros: FullLanguageRecord<string[]> = langRecord({
    en: [
      "Let me tell you why this place is special.",
      "Here's the thing about this museum.",
      "Before we go in, let me get you excited.",
      "Here's what makes this place unforgettable.",
    ],
    es: [
      "Déjame contarte por qué este lugar es especial.",
      "Esto es lo que hace a este museo especial.",
      "Antes de entrar, déjame emocionarte.",
    ],
    he: [
      "תן לי לספר לך למה המקום הזה מיוחד.",
      "הנה מה שמיוחד במוזיאון הזה.",
      "לפני שנכנס, תן לי להתלהב אותך.",
    ],
  });
  
  const intro = randomFrom(intros[language]);
  const whyLove = inspiration.whyPeopleLove[0];
  const mustSee = `And there's one thing you have to see: ${inspiration.mustSee.title}. ${inspiration.mustSee.emotionalHook}`;
  const closing = inspiration.afterglow;
  
  return `${intro}... ${whyLove}... ${mustSee}... ${closing}`;
}
