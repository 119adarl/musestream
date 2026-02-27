/**
 * Content Adapter
 * Adapts tour content based on audience type and preferences
 *
 * =============================================================================
 * VOICE RULES (enforced across all audience modes)
 * =============================================================================
 *
 * All modes share the MuseStream voice: calm, warm, human, non-marketing.
 * Audience adaptation changes REGISTER (formality, sentence length, vocabulary)
 * but never introduces hype, pressure, or fake authority.
 *
 * Banned regardless of mode:
 *   - Hype / superlatives ("amazing", "incredible", "must-see")
 *   - Pressure language ("you're going to love this", "don't miss")
 *   - Fake citations / invented scholars ("the scholarly consensus suggests")
 *   - Performative enthusiasm ("Okay kids, gather around!")
 *   - Influencer tone ("This is one of my favorites to share")
 *
 * See src/lib/copy-style.ts for the full ban list.
 * See src/lib/credibility.ts for authority/impersonation rules.
 * =============================================================================
 */

import type { Language, FullLanguageRecord } from "../i18n/languages";
import { langRecord, getLocalizedTemplate, langRecordMap } from "../i18n/languages";
import type { AudienceType, AudienceProfile, AudienceConfig, FamilyOptions } from "./types";
import { getAudienceProfile } from "./types";

// =============================================================================
// TYPES
// =============================================================================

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
 * Deterministic audience shaping configuration.
 *
 * Applied to any candidate text to make it sound appropriate for the audience
 * WITHOUT violating the shared voice (no hype, no fake authority, no cringe).
 */
export interface AudienceShapingConfig {
  /** Target average sentence length in words */
  sentenceLengthTarget: number;
  /** Hard cap on sentence length in words */
  sentenceLengthMax: number;
  /** Allow technical / domain-specific vocabulary */
  allowJargon: boolean;
  /** Level of uncertainty hedging (0 = direct, 1 = moderate, 2 = careful) */
  hedgingLevel: 0 | 1 | 2;
  /** Include interactive questions / prompts */
  includeQuestions: boolean;
  /** Include fun facts or surprising details */
  includeFunFacts: boolean;
  /** Include hands-on / physical activities */
  includeActivities: boolean;
  /** Include source references or technique notes */
  includeReferences: boolean;
  /** Preferred vocabulary register */
  register: "everyday" | "accessible-precise" | "precise" | "conversational";
  /** Whether to use "notice..." / "look at..." spatial prompts */
  useSpatialPrompts: boolean;
  /**
   * LOOK-FIRST PRINCIPLE: Every interpretive or emotional claim must be
   * preceded by a concrete visual instruction ("Look at...", "See how...",
   * "Notice the..."). Without this, first-timers feel confused and insecure.
   *
   * When true, adaptComplexity will flag (and attempt to fix) sentences that
   * make claims without first grounding the visitor in what to look at.
   */
  requireVisualGrounding: boolean;
}

/**
 * Get deterministic shaping config for an audience type.
 */
export function getAudienceShapingConfig(type: AudienceType): AudienceShapingConfig {
  const configs: Record<AudienceType, AudienceShapingConfig> = {
    family: {
      sentenceLengthTarget: 8,
      sentenceLengthMax: 14,
      allowJargon: false,
      hedgingLevel: 0,
      includeQuestions: true,
      includeFunFacts: true,
      includeActivities: true,
      includeReferences: false,
      register: "everyday",
      useSpatialPrompts: true,
      requireVisualGrounding: true,
    },
    expert: {
      sentenceLengthTarget: 16,
      sentenceLengthMax: 25,
      allowJargon: true,
      hedgingLevel: 2,
      includeQuestions: false,
      includeFunFacts: false,
      includeActivities: false,
      includeReferences: true,
      register: "precise",
      useSpatialPrompts: true,
      requireVisualGrounding: false,
    },
    casual: {
      sentenceLengthTarget: 11,
      sentenceLengthMax: 18,
      allowJargon: false,
      hedgingLevel: 1,
      includeQuestions: true,
      includeFunFacts: true,
      includeActivities: false,
      includeReferences: false,
      register: "conversational",
      useSpatialPrompts: true,
      requireVisualGrounding: true,
    },
    group: {
      sentenceLengthTarget: 10,
      sentenceLengthMax: 16,
      allowJargon: false,
      hedgingLevel: 1,
      includeQuestions: true,
      includeFunFacts: true,
      includeActivities: true,
      includeReferences: false,
      register: "accessible-precise",
      useSpatialPrompts: true,
      requireVisualGrounding: false,
    },
    student: {
      sentenceLengthTarget: 12,
      sentenceLengthMax: 18,
      allowJargon: false,
      hedgingLevel: 1,
      includeQuestions: true,
      includeFunFacts: true,
      includeActivities: true,
      includeReferences: true,
      register: "accessible-precise",
      useSpatialPrompts: true,
      requireVisualGrounding: false,
    },
    accessible: {
      sentenceLengthTarget: 10,
      sentenceLengthMax: 16,
      allowJargon: false,
      hedgingLevel: 0,
      includeQuestions: true,
      includeFunFacts: true,
      includeActivities: false,
      includeReferences: false,
      register: "everyday",
      useSpatialPrompts: true,
      // Visual grounding is DISABLED for accessible mode because
      // visually impaired visitors cannot follow "Look at..." directives.
      // Spatial prompts remain enabled — they describe WHERE things are,
      // not requiring vision to follow.
      requireVisualGrounding: false,
    },
  };
  return configs[type];
}

// =============================================================================
// OPENING PHRASES
// =============================================================================
//
// Rules:
//   - Never start with hype ("You're going to love this")
//   - Never performative enthusiasm ("Okay kids, gather around!")
//   - Never fake authority ("The scholarly consensus suggests...")
//   - Family: gentle, inviting, curiosity-driven (not condescending)
//   - Expert: direct, precise, observation-first (not stiff or fake-academic)
//   - Casual: warm, conversational, unhurried (not influencer-ish)
//   - Student: thoughtful, inquiry-based (not lecturing)
//   - Group: clear, inclusive (not tour-bus loud)
//   - Accessible: descriptive, patient, unhurried
//
// Translations: each language should be idiomatic, not word-for-word.
// =============================================================================

const OPENING_PHRASES: Record<AudienceType, FullLanguageRecord<string[]>> = langRecordMap({
  family: langRecord({
    en: [
      "Take a look at this together.",
      "Here's something worth a closer look.",
      "See if you can spot what makes this one different.",
      "There's a story here — let's find it.",
      "Something happened here a long time ago.",
    ],
    es: [
      "Miren esto juntos.",
      "Esto vale la pena verlo de cerca.",
      "A ver si notan qué tiene de especial.",
      "Aquí hay una historia — vamos a descubrirla.",
      "Algo pasó aquí hace mucho tiempo.",
    ],
    he: [
      "בואו נסתכל על זה ביחד.",
      "שווה להתקרב ולהסתכל.",
      "תראו אם אתם מזהים מה מיוחד כאן.",
      "יש כאן סיפור — בואו נגלה אותו.",
      "משהו קרה כאן לפני הרבה זמן.",
    ],
  }),
  expert: langRecord({
    en: [
      "There's something worth noting about the technique here.",
      "Look at how this was made.",
      "The material choices tell a story.",
      "Pay attention to the surface — it reveals the process.",
      "This one repays close looking.",
    ],
    es: [
      "Vale la pena notar algo sobre la técnica aquí.",
      "Mira cómo fue hecho esto.",
      "La elección de materiales cuenta una historia.",
      "Presta atención a la superficie — revela el proceso.",
      "Esta pieza recompensa una mirada atenta.",
    ],
    he: [
      "שווה לשים לב לטכניקה כאן.",
      "תסתכלו איך זה נעשה.",
      "בחירת החומרים מספרת סיפור.",
      "שימו לב למשטח — הוא חושף את התהליך.",
      "היצירה הזו שווה מבט ממושך.",
    ],
  }),
  casual: langRecord({
    en: [
      "Here's something interesting.",
      "There's a good story behind this one.",
      "Take a moment with this.",
      "This one's worth a pause.",
      "Let me tell you what happened here.",
    ],
    es: [
      "Esto es interesante.",
      "Hay una buena historia detrás de esto.",
      "Tómate un momento con esto.",
      "Esta pieza merece una pausa.",
      "Déjame contarte qué pasó aquí.",
    ],
    he: [
      "הנה משהו מעניין.",
      "יש סיפור טוב מאחורי זה.",
      "קחו רגע עם זה.",
      "שווה לעצור כאן.",
      "תנו לי לספר מה קרה פה.",
    ],
  }),
  group: langRecord({
    en: [
      "Let's take a moment with this one.",
      "Here we have something worth seeing together.",
      "This is a good place to pause.",
      "Let me walk you through what we're looking at.",
      "There's more to this than meets the eye.",
    ],
    es: [
      "Detengámonos un momento aquí.",
      "Aquí tenemos algo que vale la pena ver juntos.",
      "Este es un buen lugar para hacer una pausa.",
      "Les cuento qué estamos viendo.",
      "Esto tiene más de lo que parece.",
    ],
    he: [
      "בואו ניקח רגע עם זה.",
      "כאן יש משהו ששווה לראות יחד.",
      "זה מקום טוב לעצור.",
      "אני אסביר מה אנחנו רואים.",
      "יש כאן יותר ממה שנראה לעין.",
    ],
  }),
  student: langRecord({
    en: [
      "Look at this and think about how it was made.",
      "Here's a question to consider as you look.",
      "This connects to something larger.",
      "Notice the choices the artist made here.",
      "What do you think is happening in this piece?",
    ],
    es: [
      "Mira esto y piensa en cómo fue hecho.",
      "Aquí hay una pregunta para considerar mientras miras.",
      "Esto se conecta con algo más amplio.",
      "Noten las decisiones que tomó el artista aquí.",
      "¿Qué creen que está pasando en esta pieza?",
    ],
    he: [
      "תסתכלו על זה וחשבו איך זה נעשה.",
      "הנה שאלה לחשוב עליה בזמן שאתם מסתכלים.",
      "זה מתחבר למשהו רחב יותר.",
      "שימו לב לבחירות של האמן כאן.",
      "מה לדעתכם קורה ביצירה הזו?",
    ],
  }),
  accessible: langRecord({
    en: [
      "Let me describe what's in front of us.",
      "I'll walk you through this one.",
      "Here's what we have here.",
      "Take your time — I'll describe everything.",
      "Let me tell you about this piece.",
    ],
    es: [
      "Déjame describir lo que tenemos delante.",
      "Te voy a guiar por esta pieza.",
      "Esto es lo que tenemos aquí.",
      "Tómate tu tiempo — te describo todo.",
      "Déjame contarte sobre esta pieza.",
    ],
    he: [
      "אני אתאר מה לפנינו.",
      "אני אלווה אתכם דרך היצירה הזו.",
      "הנה מה שיש כאן.",
      "קחו את הזמן — אני מתאר הכל.",
      "תנו לי לספר על היצירה הזו.",
    ],
  }),
});

// =============================================================================
// INTERACTIVE QUESTIONS (families & students)
// =============================================================================
//
// Rules:
//   - Genuine curiosity, not performative ("Who can spot...?!" → too game-show)
//   - Respectful of intelligence — even young children
//   - Translations should feel natural in each language
// =============================================================================

const INTERACTIVE_QUESTIONS: FullLanguageRecord<{
  lookFor: string[];
  count: string[];
  imagine: string[];
  feel: string[];
}> = langRecord({
  en: {
    lookFor: [
      "Can you find something blue in this?",
      "What's the smallest detail you can spot?",
      "Do you see any animals hidden here?",
      "What part catches your eye first?",
      "Is there something here that surprises you?",
    ],
    count: [
      "How many different colors do you see?",
      "How many people are in this scene?",
      "What shapes can you recognize?",
    ],
    imagine: [
      "If you could step into this, where would you go?",
      "What do you think happens next?",
      "What sound would this scene make?",
      "If you made this, what would you change?",
    ],
    feel: [
      "How does this one make you feel?",
      "Does this feel calm or busy to you?",
      "Would you want to spend time in this place?",
    ],
  },
  es: {
    lookFor: [
      "¿Pueden encontrar algo azul aquí?",
      "¿Cuál es el detalle más pequeño que ven?",
      "¿Ven algún animal escondido?",
      "¿Qué parte les llama la atención primero?",
      "¿Hay algo aquí que les sorprenda?",
    ],
    count: [
      "¿Cuántos colores diferentes ven?",
      "¿Cuántas personas hay en esta escena?",
      "¿Qué formas reconocen?",
    ],
    imagine: [
      "Si pudieran entrar aquí, ¿adónde irían?",
      "¿Qué creen que pasa después?",
      "¿Qué sonido haría esta escena?",
      "Si ustedes hicieran esto, ¿qué cambiarían?",
    ],
    feel: [
      "¿Cómo les hace sentir esta pieza?",
      "¿Esto les parece tranquilo o movido?",
      "¿Les gustaría pasar tiempo en este lugar?",
    ],
  },
  he: {
    lookFor: [
      "אתם יכולים למצוא משהו כחול כאן?",
      "מה הפרט הכי קטן שאתם מזהים?",
      "רואים חיות מוסתרות כאן?",
      "מה הדבר הראשון שתופס לכם את העין?",
      "יש כאן משהו שמפתיע אתכם?",
    ],
    count: [
      "כמה צבעים שונים אתם רואים?",
      "כמה אנשים יש בסצנה?",
      "אילו צורות אתם מזהים?",
    ],
    imagine: [
      "אם הייתם יכולים להיכנס לכאן, לאן הייתם הולכים?",
      "מה לדעתכם קורה אחר כך?",
      "איזה צליל הייתה עושה הסצנה הזו?",
      "אם אתם הייתם יוצרים את זה, מה הייתם משנים?",
    ],
    feel: [
      "איך היצירה הזו גורמת לכם להרגיש?",
      "זה מרגיש לכם שקט או עמוס?",
      "הייתם רוצים לבלות זמן במקום הזה?",
    ],
  },
});

// =============================================================================
// ACADEMIC REFERENCE TEMPLATES (expert & student modes)
// =============================================================================
//
// CRITICAL:
//   - These provide scholarly FRAMING, not specific CITATIONS.
//   - NEVER imply citing a specific named scholar (no {scholar} placeholder).
//   - NEVER use "The scholarly consensus suggests" — implies fabricated agreement.
//   - Use hedged, honest framing: "published records indicate", "technique analysis
//     suggests", "based on catalogued records".
//   - See src/lib/credibility.ts for FORBIDDEN_AUTHORITY_PATTERNS.
// =============================================================================

const ACADEMIC_TEMPLATES: FullLanguageRecord<{
  attribution: string[];
  technique: string[];
  historical: string[];
  comparative: string[];
}> = langRecord({
  en: {
    attribution: [
      "According to the museum's collection records,",
      "Attribution research for this piece indicates",
      "The provenance documentation shows",
      "Based on catalogued records,",
    ],
    technique: [
      "The technique used here is known as",
      "Notice the brushwork —",
      "The materials and method reveal",
      "A closer look at the surface shows",
    ],
    historical: [
      "In the context of this period,",
      "This was made at a time when",
      "Contemporary accounts from that era describe",
      "The historical context matters:",
    ],
    comparative: [
      "Compare this with the artist's earlier work",
      "In contrast to the tradition it came from,",
      "This marks a shift from",
      "The influence here is visible in",
    ],
  },
  es: {
    attribution: [
      "Según los registros de la colección del museo,",
      "La investigación de atribución indica",
      "La documentación de procedencia muestra",
      "Según los registros catalogados,",
    ],
    technique: [
      "La técnica usada aquí se conoce como",
      "Nota el trabajo de pincel —",
      "Los materiales y el método revelan",
      "Una mirada más cercana a la superficie muestra",
    ],
    historical: [
      "En el contexto de este período,",
      "Esto se hizo en una época en que",
      "Los relatos contemporáneos de esa era describen",
      "El contexto histórico importa:",
    ],
    comparative: [
      "Compara esto con el trabajo anterior del artista",
      "En contraste con la tradición de la que surgió,",
      "Esto marca un cambio respecto a",
      "La influencia aquí es visible en",
    ],
  },
  he: {
    attribution: [
      "לפי רשומות האוסף של המוזיאון,",
      "מחקר הייחוס ליצירה זו מראה",
      "תיעוד המקור מראה",
      "לפי הרשומות המקוטלגות,",
    ],
    technique: [
      "הטכניקה שנעשה בה שימוש כאן ידועה כ",
      "שימו לב למשיכות המכחול —",
      "החומרים והשיטה חושפים",
      "מבט מקרוב על פני השטח מראה",
    ],
    historical: [
      "בהקשר של תקופה זו,",
      "זה נעשה בתקופה שבה",
      "עדויות בנות הזמן מתארות",
      "ההקשר ההיסטורי חשוב:",
    ],
    comparative: [
      "השוו זאת לעבודה המוקדמת של האמן",
      "בניגוד למסורת ממנה צמח,",
      "זה מסמן שינוי מ",
      "ההשפעה כאן נראית ב",
    ],
  },
});

// =============================================================================
// FUN FACT INTROS (casual, family, student)
// =============================================================================
//
// Rules:
//   - Warm curiosity, not hype ("Guess what?!" is too game-show)
//   - No pressure ("You might not know this, but..." is fine; "You won't believe"
//     is not)
// =============================================================================

const FUN_FACT_INTROS: FullLanguageRecord<string[]> = langRecord({
  en: [
    "Here's something you might not know:",
    "There's a detail here most people miss:",
    "One thing worth knowing:",
    "A small detail that changes how you see this:",
    "Something surprising about this one:",
  ],
  es: [
    "Algo que quizás no sabían:",
    "Hay un detalle aquí que la mayoría no nota:",
    "Algo que vale la pena saber:",
    "Un detalle que cambia cómo ves esto:",
    "Algo sorprendente de esta pieza:",
  ],
  he: [
    "הנה משהו שאולי לא ידעתם:",
    "יש פה פרט שרוב האנשים לא שמים לב אליו:",
    "דבר אחד ששווה לדעת:",
    "פרט קטן שמשנה את הדרך שבה רואים את זה:",
    "משהו מפתיע על היצירה הזו:",
  ],
});

// =============================================================================
// HANDS-ON ACTIVITIES (family mode)
// =============================================================================
//
// Rules:
//   - Respectful of the museum space (no running, no touching art)
//   - Genuine engagement, not forced fun
//   - Short, clear instructions
// =============================================================================

const ACTIVITIES: FullLanguageRecord<string[]> = langRecord({
  en: [
    "Try standing in the same pose as the figure here.",
    "Close your eyes for a moment, then look again. What do you notice now?",
    "Pick your favorite part and describe it to someone else.",
    "Look at this from a different angle — what changes?",
    "If you had to give this a new title, what would it be?",
  ],
  es: [
    "Intenta ponerte en la misma postura que la figura.",
    "Cierra los ojos un momento y después mira de nuevo. ¿Qué notas ahora?",
    "Elige tu parte favorita y descríbela a alguien.",
    "Míralo desde otro ángulo — ¿qué cambia?",
    "Si tuvieras que darle un nuevo título, ¿cuál sería?",
  ],
  he: [
    "נסו לעמוד באותה תנוחה כמו הדמות כאן.",
    "עצמו עיניים לרגע, ואז תסתכלו שוב. מה אתם שמים לב אליו עכשיו?",
    "בחרו את החלק האהוב עליכם ותארו אותו למישהו.",
    "תסתכלו מזווית אחרת — מה משתנה?",
    "אם הייתם צריכים לתת לזה שם חדש, מה הוא היה?",
  ],
});

// =============================================================================
// TRANSITION PHRASES
// =============================================================================
//
// Rules:
//   - No hype ("Race you to the next one!" — cringe)
//   - No pressure ("Who's excited?!" — performative)
//   - Family: gentle, warm
//   - Expert: direct, respectful of attention
//   - Casual: unhurried
//   - Accessible: patient, no rush
// =============================================================================

const TRANSITIONS: Record<AudienceType, FullLanguageRecord<string[]>> = langRecordMap({
  family: langRecord({
    en: [
      "When you're ready, there's something else nearby.",
      "Let's see what's next.",
      "Ready to keep going?",
      "There's more to see just ahead.",
    ],
    es: [
      "Cuando estén listos, hay algo más cerca.",
      "Veamos qué sigue.",
      "¿Listos para seguir?",
      "Hay más por ver justo adelante.",
    ],
    he: [
      "כשאתם מוכנים, יש עוד משהו בקרבת מקום.",
      "בואו נראה מה יש הלאה.",
      "מוכנים להמשיך?",
      "יש עוד מה לראות ממש כאן.",
    ],
  }),
  expert: langRecord({
    en: [
      "The next piece offers a useful contrast.",
      "There's a connection to something nearby.",
      "When you're ready, let's continue.",
      "Something just ahead builds on this.",
    ],
    es: [
      "La siguiente pieza ofrece un buen contraste.",
      "Hay una conexión con algo cercano.",
      "Cuando estés listo, continuemos.",
      "Algo adelante construye sobre esto.",
    ],
    he: [
      "היצירה הבאה מציעה ניגוד מועיל.",
      "יש קשר למשהו בקרבת מקום.",
      "כשאתם מוכנים, נמשיך.",
      "משהו ממש כאן מרחיב את הנושא.",
    ],
  }),
  casual: langRecord({
    en: [
      "Ready when you are.",
      "There's more to see this way.",
      "Take your time — I'll be here.",
      "On to the next one?",
    ],
    es: [
      "Cuando estés listo.",
      "Hay más por ver por aquí.",
      "Tómate tu tiempo — aquí estaré.",
      "¿Seguimos al próximo?",
    ],
    he: [
      "כשאתם מוכנים.",
      "יש עוד מה לראות לכאן.",
      "קחו את הזמן — אני כאן.",
      "נמשיך להבא?",
    ],
  }),
  group: langRecord({
    en: [
      "When everyone is ready, we'll continue.",
      "Take your time — we'll move together.",
      "The next stop is nearby.",
    ],
    es: [
      "Cuando todos estén listos, continuamos.",
      "Tómense su tiempo — seguimos juntos.",
      "La próxima parada está cerca.",
    ],
    he: [
      "כשכולם מוכנים, נמשיך.",
      "קחו את הזמן — נמשיך יחד.",
      "התחנה הבאה קרובה.",
    ],
  }),
  student: langRecord({
    en: [
      "Any thoughts before we move on?",
      "Keep that in mind as we continue.",
      "Let's carry this idea to the next piece.",
    ],
    es: [
      "¿Alguna idea antes de continuar?",
      "Tengan eso en mente mientras seguimos.",
      "Llevemos esta idea a la siguiente pieza.",
    ],
    he: [
      "יש מחשבות לפני שנמשיך?",
      "שמרו את זה בראש בזמן שממשיכים.",
      "ניקח את הרעיון הזה ליצירה הבאה.",
    ],
  }),
  accessible: langRecord({
    en: [
      "Take your time. I'll wait, then I'll tell you where we're going next.",
      "No rush — let me know when you're ready. The next piece is a short walk from here.",
      "When you're comfortable, we'll continue. I'll guide you step by step.",
      "Before we move on — any questions? When you're ready, I'll describe the path.",
      "Whenever you're ready. I'll tell you exactly where to go.",
    ],
    es: [
      "Tómate tu tiempo. Espero, y luego te digo a dónde vamos.",
      "Sin prisa — avísame cuando estés listo. La siguiente pieza está a poca distancia.",
      "Cuando estés cómodo, seguimos. Te guío paso a paso.",
    ],
    he: [
      "קחו את הזמן. אני אחכה, ואז אגיד לאן הולכים.",
      "בלי לחץ — תגידו לי כשאתם מוכנים. היצירה הבאה קרובה.",
      "כשנוח לכם, נמשיך. אנחה אתכם צעד אחרי צעד.",
    ],
  }),
});

// =============================================================================
// HELPERS
// =============================================================================

/**
 * Get a random item from an array
 */
function randomChoice<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

// =============================================================================
// ADAPTATION FUNCTIONS
// =============================================================================

/**
 * Adapt content complexity for audience.
 *
 * Uses AudienceShapingConfig for deterministic sentence-level adaptation:
 * - Family/accessible: short sentences, everyday vocabulary, no jargon
 * - Expert: longer sentences OK, technical terms OK, hedging present
 * - Casual: moderate length, conversational, no jargon
 * - Student: moderate length, accessible but precise, gentle hedging
 */
export function adaptComplexity(
  text: string,
  profile: AudienceProfile,
  language: Language
): string {
  const shaping = getAudienceShapingConfig(profile.type);

  // Split into sentences
  let sentences: string[] = text.match(/[^.!?]+[.!?]+/g) || [text];

  // For low-jargon modes: simplify parenthetical asides
  if (!shaping.allowJargon) {
    sentences = sentences.map((s) => s.replace(/\([^)]+\)/g, "").trim());
  }

  // For short-sentence modes: break long sentences at natural boundaries
  if (shaping.sentenceLengthMax <= 16) {
    const broken: string[] = [];
    for (const sentence of sentences) {
      const words = sentence.split(/\s+/);
      if (words.length > shaping.sentenceLengthMax) {
        // Split at "which", "that is", "and", "but" near the midpoint
        const breakPoints = /,?\s*(which|that is|and|but|however|although)\s+/gi;
        const parts = sentence.split(breakPoints).filter((p) => p.trim().length > 3);
        for (let part of parts) {
          part = part.trim();
          // Ensure part ends with punctuation
          if (!/[.!?]$/.test(part)) part += ".";
          // Capitalize first letter
          part = part.charAt(0).toUpperCase() + part.slice(1);
          broken.push(part);
        }
      } else {
        broken.push(sentence);
      }
    }
    sentences = broken;
  }

  // ── Visual grounding enforcement ──────────────────────────────────────
  // When requireVisualGrounding is true, check that interpretive claims
  // are preceded by visual instructions. If an abstract claim sentence
  // doesn't follow a "look at" / "notice" / "see how" sentence, prefix it
  // with a gentle visual anchor.
  if (shaping.requireVisualGrounding) {
    const VISUAL_INSTRUCTION_PATTERNS = /\b(look at|notice|see how|see the|look closely|step back|lean in|look up|look down|right in front of|what you're looking at)\b/i;
    const ABSTRACT_CLAIM_PATTERNS = /\b(tension|power|meaning|symboliz|represent|evok|embod|transcend|express|convey|signif|essence|duality|juxtapos|dichotomy)\b/i;

    const grounded: string[] = [];
    let lastWasVisual = false;

    for (const sentence of sentences) {
      const isVisual = VISUAL_INSTRUCTION_PATTERNS.test(sentence);
      const isAbstract = ABSTRACT_CLAIM_PATTERNS.test(sentence);

      if (isAbstract && !lastWasVisual && !isVisual) {
        // Abstract claim without visual grounding — add a gentle anchor
        grounded.push("Look at what's in front of you.");
      }
      grounded.push(sentence);
      lastWasVisual = isVisual;
    }
    sentences = grounded;
  }

  // Remove empty entries and rejoin
  return sentences
    .map((s) => s.trim())
    .filter((s) => s.length > 0)
    .join(" ");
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
 * Generate interactive question for families/students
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
  const shaping = getAudienceShapingConfig(audienceConfig.type);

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

  // Add interactive question for families/students
  if (shaping.includeQuestions && (audienceConfig.type === "family" || audienceConfig.type === "student")) {
    const questionTypes: Array<"lookFor" | "count" | "imagine" | "feel"> = ["lookFor", "count", "imagine", "feel"];
    result.interactiveQuestion = getInteractiveQuestion(randomChoice(questionTypes), language);
  }

  // Add fun fact for casual/family/student
  if (shaping.includeFunFacts) {
    result.funFact = getFunFactIntro(language);
  }

  // Add activity for families
  if (shaping.includeActivities && audienceConfig.type === "family") {
    result.activity = getActivity(language);
  }

  // Add academic reference for experts/students
  if (shaping.includeReferences && (audienceConfig.type === "expert" || audienceConfig.type === "student")) {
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

// =============================================================================
// BANNED PHRASE AUDIT
// =============================================================================
//
// These phrases must NEVER appear in any audience template output.
// Used by tests to verify adapter output quality.
// =============================================================================

/**
 * Phrases that violate audience adaptation tone goals.
 * Tested in audience-adapter.test.ts — if any template contains one, the test fails.
 */
export const BANNED_AUDIENCE_PHRASES: Array<{ pattern: RegExp; reason: string }> = [
  // Hype / pressure
  { pattern: /you're going to love/i, reason: "Pressure / hype" },
  { pattern: /must[- ]see/i, reason: "Pressure" },
  { pattern: /don't miss/i, reason: "Pressure" },
  { pattern: /you won't believe/i, reason: "Pressure" },
  { pattern: /prepare to be/i, reason: "Hype" },
  { pattern: /get ready for/i, reason: "Hype" },
  { pattern: /mind[- ]?blowing/i, reason: "Hype" },
  { pattern: /\b(amazing|incredible|awesome|spectacular)\b/i, reason: "Hype superlative" },

  // Performative / cringe
  { pattern: /okay kids,? gather around/i, reason: "Performative / condescending" },
  { pattern: /who's? excited/i, reason: "Performative enthusiasm" },
  { pattern: /race you to/i, reason: "Performative / cringe" },
  { pattern: /just kidding/i, reason: "Performative / cringe" },
  { pattern: /guess what\??/i, reason: "Game-show energy" },

  // Fake authority
  { pattern: /the scholarly consensus suggests/i, reason: "Fabricated academic authority" },
  { pattern: /art historians have long debated/i, reason: "Fabricated academic authority" },
  { pattern: /scholars have noted/i, reason: "Vague fabricated attribution" },

  // Influencer tone
  { pattern: /one of my favorites to share/i, reason: "Influencer tone" },
  { pattern: /this is a highlight of our collection/i, reason: "Implies institutional affiliation" },

  // Over-interpretation / opinion-as-authority (institutional risk)
  { pattern: /the real story is/i, reason: "Over-interpretation: claims exclusive knowledge" },
  { pattern: /what really matters is/i, reason: "Over-interpretation: imposes subjective value as fact" },
  { pattern: /the truth is/i, reason: "Over-interpretation: claims definitive truth" },
  { pattern: /my favou?rite/i, reason: "Personal preference reads as institutional ranking" },
  { pattern: /I love this/i, reason: "Personal opinion risks institutional endorsement reading" },
  { pattern: /the first time I saw this/i, reason: "Fabricated personal memory (AI)" },
  { pattern: /I shouldn't play favou?rites/i, reason: "Fabricated personal guilt" },
  { pattern: /stole ideas/i, reason: "Defamation risk: accusation of theft" },

  // Cringe multilingual (Spanish)
  { pattern: /¡Niños, vengan aquí!/i, reason: "Performative / condescending (es)" },
  { pattern: /Te va a encantar esto/i, reason: "Pressure / hype (es)" },
  { pattern: /¿Adivinen qué\?/i, reason: "Game-show energy (es)" },

  // Cringe multilingual (Hebrew)
  { pattern: /בואו הנה ילדים/i, reason: "Performative / condescending (he)" },
  { pattern: /אתם תאהבו את זה/i, reason: "Pressure / hype (he)" },
  { pattern: /נחשו מה\?/i, reason: "Game-show energy (he)" },
];

/**
 * Audit a text string against banned audience phrases.
 * Returns violations found; empty array = clean.
 */
export function auditAudiencePhrases(text: string): Array<{ match: string; reason: string }> {
  const violations: Array<{ match: string; reason: string }> = [];
  for (const rule of BANNED_AUDIENCE_PHRASES) {
    const matches = text.match(rule.pattern);
    if (matches) {
      for (const m of matches) {
        violations.push({ match: m, reason: rule.reason });
      }
    }
  }
  return violations;
}
