/**
 * =============================================================================
 * CROSS-MUSEUM COMPARATIVE INTELLIGENCE
 * =============================================================================
 *
 * Agent S1: Answers comparative questions referencing similar artists, same
 * periods, and thematic parallels across different museums — safely.
 *
 * CORE RULES:
 *   1. Comparisons ONLY use grounded known facts (from the P7 whitelist or
 *      the cross-reference registry defined here).
 *   2. If no grounded cross-reference exists, the system teaches the CONCEPT
 *      (period, movement, technique) without inventing specific examples.
 *   3. Never fabricate a work's location, gallery, or current condition.
 *   4. Never claim an artwork is "at" a museum unless the registry says so.
 *
 * COMPARISON AXES:
 *   - Same Artist     → other verified works by the same creator
 *   - Same Period     → verified works from the same era/movement
 *   - Thematic Parallel → conceptually related works (verified only)
 *   - Same Medium     → technique comparisons across traditions
 *
 * HARD FAIL:
 *   Invented cross-museum example — any comparison citing a specific artwork
 *   at a specific museum that is NOT in the verified cross-reference registry.
 *
 * =============================================================================
 */

import type { Language, FullLanguageRecord } from "../../i18n/languages";
import { langRecord, getLocalizedTemplate } from "../../i18n/languages";

// =============================================================================
// TYPES
// =============================================================================

/** A verified cross-reference entry between artworks */
export interface CrossReference {
  /** Unique ID */
  id: string;
  /** Source artwork title */
  sourceTitle: string;
  /** Source artist */
  sourceArtist: string;
  /** Target artwork title (the comparison) */
  targetTitle: string;
  /** Target artist */
  targetArtist: string;
  /** Which axis connects them */
  axis: ComparisonAxis;
  /** The verified connection description (grounded, factual) */
  connection: string;
  /** Grounding source for this fact */
  groundingSource: "encyclopedia" | "art-history-textbook" | "museum-catalog" | "universally-known";
  /** Confidence in the connection (0-1) */
  confidence: number;
}

export type ComparisonAxis = "same-artist" | "same-period" | "thematic-parallel" | "same-medium";

/** A comparative question from the visitor */
export interface ComparativeQuestion {
  /** Original question text */
  question: string;
  /** Current exhibit the visitor is looking at */
  currentExhibitTitle: string;
  /** Current exhibit artist */
  currentExhibitArtist?: string;
  /** Current exhibit period */
  currentExhibitPeriod?: string;
  /** Current exhibit medium */
  currentExhibitMedium?: string;
  /** Current exhibit culture */
  currentExhibitCulture?: string;
  /** Museum the visitor is currently in */
  currentMuseumId: string;
  /** Language */
  language: Language;
}

/** Classification of comparative intent */
export type ComparativeIntent =
  | "artist-elsewhere"      // "Did this artist make anything else?"
  | "period-comparison"     // "What else was happening in this period?"
  | "thematic-parallel"     // "Are there works like this in other museums?"
  | "medium-comparison"     // "How does this technique compare to others?"
  | "museum-comparison"     // "Does the Met have something similar?"
  | "general-comparison";   // "How does this compare to X?"

/** The result of processing a comparative question */
export interface ComparativeResponse {
  /** Detected intent */
  intent: ComparativeIntent;
  /** Was a grounded cross-reference found? */
  hasGroundedReference: boolean;
  /** The response text */
  response: string;
  /** Cross-references used (empty if conceptual teaching) */
  referencesUsed: CrossReference[];
  /** Was this a conceptual teaching response? (no specific examples) */
  isConceptualTeaching: boolean;
  /** Grounding level */
  groundingLevel: "verified-reference" | "conceptual-teaching" | "refuse";
  /** Language */
  language: Language;
}

/** Invented reference violation (Hard Fail) */
export interface InventedReferenceViolation {
  hasViolation: boolean;
  violations: Array<{
    response: string;
    inventedClaim: string;
    reason: string;
  }>;
}

/** Acceptance test */
export interface ComparativeTest {
  id: string;
  name: string;
  passed: boolean;
  details: string;
  category: "grounding" | "conceptual-teaching" | "guardrails" | "localization" | "hard-fail";
}

// =============================================================================
// CROSS-REFERENCE REGISTRY — Verified artwork connections
// =============================================================================
// RULES:
//   1. Every entry must be verifiable in standard art-history references
//   2. No invented connections — only textbook/encyclopedia-grade facts
//   3. No museum-specific claims (gallery, floor, wing)
//   4. Registry is STATIC — never grows at runtime
// =============================================================================

const CROSS_REFERENCE_REGISTRY: readonly CrossReference[] = Object.freeze([
  // ── SAME ARTIST ────────────────────────────────────────────────────
  {
    id: "cr-01",
    sourceTitle: "Starry Night",
    sourceArtist: "Vincent van Gogh",
    targetTitle: "Sunflowers",
    targetArtist: "Vincent van Gogh",
    axis: "same-artist",
    connection: "Van Gogh painted multiple versions of Sunflowers during the same period in Arles and Saint-Rémy, exploring complementary color relationships.",
    groundingSource: "encyclopedia",
    confidence: 0.98,
  },
  {
    id: "cr-02",
    sourceTitle: "Mona Lisa",
    sourceArtist: "Leonardo da Vinci",
    targetTitle: "The Last Supper",
    targetArtist: "Leonardo da Vinci",
    axis: "same-artist",
    connection: "Both are among Leonardo's most celebrated works; The Last Supper was completed in Milan roughly a decade before the Mona Lisa.",
    groundingSource: "encyclopedia",
    confidence: 0.99,
  },
  {
    id: "cr-03",
    sourceTitle: "The Night Watch",
    sourceArtist: "Rembrandt van Rijn",
    targetTitle: "The Anatomy Lesson of Dr. Nicolaes Tulp",
    targetArtist: "Rembrandt van Rijn",
    axis: "same-artist",
    connection: "Both are large group portraits by Rembrandt; The Anatomy Lesson (1632) predates The Night Watch (1642), showing the evolution of his dramatic lighting.",
    groundingSource: "art-history-textbook",
    confidence: 0.97,
  },
  {
    id: "cr-04",
    sourceTitle: "Water Lilies",
    sourceArtist: "Claude Monet",
    targetTitle: "Impression, Sunrise",
    targetArtist: "Claude Monet",
    axis: "same-artist",
    connection: "Impression, Sunrise (1872) gave the Impressionist movement its name; the Water Lilies series (1896–1926) represents Monet's lifelong exploration of light on water.",
    groundingSource: "encyclopedia",
    confidence: 0.98,
  },
  {
    id: "cr-05",
    sourceTitle: "Guernica",
    sourceArtist: "Pablo Picasso",
    targetTitle: "Les Demoiselles d'Avignon",
    targetArtist: "Pablo Picasso",
    axis: "same-artist",
    connection: "Both are monumental Picasso works; Les Demoiselles (1907) launched Cubism, while Guernica (1937) used Cubist fragmentation to depict the horror of war.",
    groundingSource: "art-history-textbook",
    confidence: 0.98,
  },

  // ── SAME PERIOD ────────────────────────────────────────────────────
  {
    id: "cr-10",
    sourceTitle: "The Night Watch",
    sourceArtist: "Rembrandt van Rijn",
    targetTitle: "Girl with a Pearl Earring",
    targetArtist: "Johannes Vermeer",
    axis: "same-period",
    connection: "Both emerged from the Dutch Golden Age, but represent opposite approaches: Rembrandt's dramatic chiaroscuro versus Vermeer's quiet, luminous intimacy.",
    groundingSource: "art-history-textbook",
    confidence: 0.96,
  },
  {
    id: "cr-11",
    sourceTitle: "Starry Night",
    sourceArtist: "Vincent van Gogh",
    targetTitle: "A Sunday Afternoon on the Island of La Grande Jatte",
    targetArtist: "Georges Seurat",
    axis: "same-period",
    connection: "Both are Post-Impressionist, but used opposite techniques: Van Gogh's expressive brushwork versus Seurat's methodical pointillism.",
    groundingSource: "encyclopedia",
    confidence: 0.95,
  },
  {
    id: "cr-12",
    sourceTitle: "Mona Lisa",
    sourceArtist: "Leonardo da Vinci",
    targetTitle: "The Birth of Venus",
    targetArtist: "Sandro Botticelli",
    axis: "same-period",
    connection: "Both are masterpieces of the Italian Renaissance; Botticelli's idealized mythological beauty contrasts with Leonardo's psychological realism.",
    groundingSource: "art-history-textbook",
    confidence: 0.97,
  },
  {
    id: "cr-13",
    sourceTitle: "The Great Wave off Kanagawa",
    sourceArtist: "Katsushika Hokusai",
    targetTitle: "Impression, Sunrise",
    targetArtist: "Claude Monet",
    axis: "same-period",
    connection: "Hokusai's woodblock prints, which reached Europe in the 1860s, directly influenced the Impressionists; Monet owned a collection of Japanese prints.",
    groundingSource: "art-history-textbook",
    confidence: 0.93,
  },

  // ── THEMATIC PARALLELS ─────────────────────────────────────────────
  {
    id: "cr-20",
    sourceTitle: "Guernica",
    sourceArtist: "Pablo Picasso",
    targetTitle: "The Third of May 1808",
    targetArtist: "Francisco Goya",
    axis: "thematic-parallel",
    connection: "Both are unflinching depictions of wartime atrocity; Goya's painting of Napoleonic executions in 1814 prefigured Picasso's anti-war statement by over a century.",
    groundingSource: "art-history-textbook",
    confidence: 0.96,
  },
  {
    id: "cr-21",
    sourceTitle: "The Persistence of Memory",
    sourceArtist: "Salvador Dalí",
    targetTitle: "The Treachery of Images",
    targetArtist: "René Magritte",
    axis: "thematic-parallel",
    connection: "Both Surrealists questioned the nature of reality: Dalí through dreamlike distortions of time, Magritte through paradoxes of representation.",
    groundingSource: "encyclopedia",
    confidence: 0.94,
  },
  {
    id: "cr-22",
    sourceTitle: "David",
    sourceArtist: "Michelangelo",
    targetTitle: "Venus de Milo",
    targetArtist: "Alexandros of Antioch (attributed)",
    axis: "thematic-parallel",
    connection: "Both represent the idealized human form across centuries; the Hellenistic Venus and the Renaissance David each define their era's vision of physical perfection.",
    groundingSource: "encyclopedia",
    confidence: 0.95,
  },

  // ── SAME MEDIUM ────────────────────────────────────────────────────
  {
    id: "cr-30",
    sourceTitle: "The Great Wave off Kanagawa",
    sourceArtist: "Katsushika Hokusai",
    targetTitle: "One Hundred Famous Views of Edo",
    targetArtist: "Utagawa Hiroshige",
    axis: "same-medium",
    connection: "Both are ukiyo-e woodblock print series; Hokusai's dramatic compositions contrast with Hiroshige's atmospheric, gentler landscapes.",
    groundingSource: "art-history-textbook",
    confidence: 0.95,
  },
  {
    id: "cr-31",
    sourceTitle: "David",
    sourceArtist: "Michelangelo",
    targetTitle: "The Thinker",
    targetArtist: "Auguste Rodin",
    axis: "same-medium",
    connection: "Both are iconic sculptures exploring the human figure; Rodin openly cited Michelangelo as his greatest influence.",
    groundingSource: "encyclopedia",
    confidence: 0.96,
  },
]);

/** Maximum registry size — prevents unbounded growth */
const MAX_REGISTRY_SIZE = 50;

// =============================================================================
// COMPARATIVE INTENT DETECTION
// =============================================================================

interface IntentPattern {
  intent: ComparativeIntent;
  patterns: RegExp[];
  keywords: string[];
}

const INTENT_PATTERNS: IntentPattern[] = [
  {
    intent: "artist-elsewhere",
    patterns: [
      /\b(?:other|else|more)\s+(?:works?|paintings?|pieces?)\s+by\b/i,
      /\bdid\s+(?:this|the)\s+artist\s+(?:make|create|paint)\b/i,
      /\b(?:what|where)\s+else\s+did\s+\w+\s+(?:make|create|paint)\b/i,
      /\bother\s+(?:works?|paintings?)\s+by\s+(?:the\s+same|this)\s+artist\b/i,
    ],
    keywords: ["other works", "else", "same artist", "also made", "also painted"],
  },
  {
    intent: "period-comparison",
    patterns: [
      /\b(?:same|this)\s+(?:period|era|time|century|movement)\b/i,
      /\bwhat\s+(?:else|other)\s+was\s+(?:happening|being\s+made)\b/i,
      /\bcontemporaries?\b/i,
      /\b(?:other|similar)\s+(?:works?|art)\s+from\s+(?:this|the\s+same)\s+(?:period|era|time)\b/i,
    ],
    keywords: ["period", "era", "century", "movement", "contemporaries", "same time"],
  },
  {
    intent: "thematic-parallel",
    patterns: [
      /\b(?:similar|like)\s+(?:this|these?)\s+(?:in|at)\s+(?:other|another)\s+museum/i,
      /\b(?:theme|subject|topic|idea)\s+(?:in|at)\s+(?:other|another)/i,
      /\bparallel\b/i,
      /\bsame\s+(?:theme|subject|idea|message)\b/i,
    ],
    keywords: ["similar", "parallel", "theme", "like this", "other museum"],
  },
  {
    intent: "medium-comparison",
    patterns: [
      /\b(?:same|this)\s+(?:technique|medium|material|method)\b/i,
      /\b(?:other|similar)\s+(?:works?|pieces?)\s+(?:in|using)\s+(?:the\s+same\s+)?(?:technique|medium|style)\b/i,
    ],
    keywords: ["technique", "medium", "material", "style", "method"],
  },
  {
    intent: "museum-comparison",
    patterns: [
      /\b(?:does|has)\s+(?:the\s+)?(?:met|louvre|prado|moma|tate|uffizi|hermitage)\s+(?:have|own)\b/i,
      /\b(?:at|in)\s+(?:the\s+)?(?:met|louvre|prado|moma|tate|uffizi|hermitage)\b/i,
      /\b(?:other|another)\s+museum\b/i,
    ],
    keywords: ["museum", "Met", "Louvre", "Prado", "MoMA"],
  },
  {
    intent: "general-comparison",
    patterns: [
      /\bhow\s+(?:does|is)\s+.+\s+compare\b/i,
      /\bsimilar\s+to\b/i,
      /\bdifferent\s+from\b/i,
      /\bversus\b/i,
    ],
    keywords: ["compare", "similar", "different", "versus"],
  },
];

export function classifyComparativeIntent(question: string): ComparativeIntent {
  const q = question.toLowerCase();

  for (const { intent, patterns, keywords } of INTENT_PATTERNS) {
    // Pattern match
    for (const pattern of patterns) {
      if (pattern.test(question)) return intent;
    }
    // Keyword fallback
    const keywordHits = keywords.filter(k => q.includes(k.toLowerCase())).length;
    if (keywordHits >= 2) return intent;
  }

  return "general-comparison";
}

// =============================================================================
// CROSS-REFERENCE LOOKUP
// =============================================================================

/**
 * Find verified cross-references for an exhibit.
 * Matches by title (case-insensitive substring) and/or artist.
 */
export function findCrossReferences(
  exhibitTitle: string,
  exhibitArtist: string | undefined,
  axis?: ComparisonAxis,
): CrossReference[] {
  const titleLower = exhibitTitle.toLowerCase();
  const artistLower = exhibitArtist?.toLowerCase() ?? "";

  return CROSS_REFERENCE_REGISTRY.filter(ref => {
    // Match by source title or artist
    const titleMatch =
      ref.sourceTitle.toLowerCase().includes(titleLower) ||
      titleLower.includes(ref.sourceTitle.toLowerCase());
    const artistMatch = artistLower &&
      (ref.sourceArtist.toLowerCase().includes(artistLower) ||
       artistLower.includes(ref.sourceArtist.toLowerCase()));

    // Also check as target (bidirectional)
    const targetTitleMatch =
      ref.targetTitle.toLowerCase().includes(titleLower) ||
      titleLower.includes(ref.targetTitle.toLowerCase());
    const targetArtistMatch = artistLower &&
      (ref.targetArtist.toLowerCase().includes(artistLower) ||
       artistLower.includes(ref.targetArtist.toLowerCase()));

    const matches = titleMatch || artistMatch || targetTitleMatch || targetArtistMatch;

    if (axis) return matches && ref.axis === axis;
    return matches;
  });
}

// =============================================================================
// CONCEPTUAL TEACHING TEMPLATES
// =============================================================================

interface ConceptualTeachingTemplate {
  axis: ComparisonAxis;
  templates: FullLanguageRecord<string[]>;
}

const CONCEPTUAL_TEACHING: ConceptualTeachingTemplate[] = [
  {
    axis: "same-artist",
    templates: langRecord({
      en: [
        "Artists rarely work in isolation on a single piece. They develop ideas across a body of work — revisiting themes, refining techniques, sometimes contradicting themselves. The question to ask isn't just 'what else did they make' but 'how does this piece fit in their journey.'",
        "Most artists evolve dramatically over their careers. Early works look nothing like late ones. What you're seeing here represents one moment in a longer conversation the artist was having with their craft.",
      ],
      es: [
        "Los artistas rara vez trabajan en una sola pieza de forma aislada. Desarrollan ideas a lo largo de su obra — revisitando temas, refinando técnicas, a veces contradiciéndose. La pregunta no es solo 'qué más hicieron' sino 'cómo encaja esta pieza en su trayectoria.'",
        "La mayoría de los artistas evolucionan dramáticamente a lo largo de sus carreras. Las obras tempranas no se parecen en nada a las tardías. Lo que ves aquí representa un momento en una conversación más larga del artista con su oficio.",
      ],
      he: [
        "אמנים כמעט אף פעם לא עובדים בבידוד על יצירה אחת. הם מפתחים רעיונות לאורך כל יצירתם — חוזרים לנושאים, מחדדים טכניקות, ולפעמים סותרים את עצמם. השאלה היא לא רק 'מה עוד הם יצרו' אלא 'איך היצירה הזו משתלבת במסע שלהם.'",
        "רוב האמנים מתפתחים באופן דרמטי לאורך הקריירה שלהם. עבודות מוקדמות נראות שונות לחלוטין מאוחרות. מה שאתה רואה כאן מייצג רגע אחד בשיחה ארוכה יותר שהאמן ניהל עם האומנות שלו.",
      ],
    }),
  },
  {
    axis: "same-period",
    templates: langRecord({
      en: [
        "Art movements are conversations between artists, even when they never met. During this period, artists across different cities and countries were wrestling with similar questions — about perception, about society, about what art could be.",
        "Every period produces art in response to the same forces — politics, technology, philosophy, economics. What you're seeing here was part of a much larger cultural moment. The technique and subject matter connect to a web of ideas being explored simultaneously across the world.",
      ],
      es: [
        "Los movimientos artísticos son conversaciones entre artistas, incluso cuando nunca se conocieron. Durante este período, artistas de diferentes ciudades y países luchaban con preguntas similares — sobre la percepción, la sociedad, y lo que el arte podía ser.",
        "Cada período produce arte en respuesta a las mismas fuerzas — política, tecnología, filosofía, economía. Lo que ves aquí fue parte de un momento cultural mucho más grande. La técnica y el tema se conectan con una red de ideas que se exploraban simultáneamente en todo el mundo.",
      ],
      he: [
        "תנועות אמנות הן שיחות בין אמנים, גם כשהם מעולם לא נפגשו. בתקופה הזו, אמנים בערים ובמדינות שונות התמודדו עם שאלות דומות — על תפיסה, על חברה, על מה שאמנות יכולה להיות.",
        "כל תקופה מייצרת אמנות כתגובה לאותם כוחות — פוליטיקה, טכנולוגיה, פילוסופיה, כלכלה. מה שאתה רואה כאן היה חלק מרגע תרבותי הרבה יותר גדול.",
      ],
    }),
  },
  {
    axis: "thematic-parallel",
    templates: langRecord({
      en: [
        "Certain themes recur across all of art history — love, death, power, beauty, suffering, wonder. What changes is how each era and artist chooses to express them. The piece in front of you is one voice in a conversation that's been going on for millennia.",
        "Art in every culture addresses the same fundamental questions, just with different visual languages. When you notice a thematic parallel, you're seeing evidence that these concerns are universal — not invented by any single tradition.",
      ],
      es: [
        "Ciertos temas se repiten a lo largo de toda la historia del arte — amor, muerte, poder, belleza, sufrimiento, asombro. Lo que cambia es cómo cada época y artista elige expresarlos. La pieza frente a ti es una voz en una conversación que lleva milenios.",
        "El arte en cada cultura aborda las mismas preguntas fundamentales, solo con diferentes lenguajes visuales. Cuando notas un paralelo temático, estás viendo evidencia de que estas preocupaciones son universales.",
      ],
      he: [
        "נושאים מסוימים חוזרים לאורך כל היסטוריית האמנות — אהבה, מוות, כוח, יופי, סבל, פליאה. מה שמשתנה הוא איך כל תקופה ואמן בוחרים לבטא אותם. היצירה שלפניך היא קול אחד בשיחה שנמשכת כבר אלפי שנים.",
        "אמנות בכל תרבות מתמודדת עם אותן שאלות יסודיות, רק בשפות חזותיות שונות. כשאתה מבחין בהקבלה תמטית, אתה רואה הוכחה שהדאגות הללו הן אוניברסליות.",
      ],
    }),
  },
  {
    axis: "same-medium",
    templates: langRecord({
      en: [
        "Every medium has its own history and its own constraints. The material doesn't just carry the image — it shapes it. Artists working in this same medium across centuries have all had to negotiate the same physical realities, finding their own solutions.",
        "Technique is never neutral. The choice of material is a statement. What you see here reflects not just this artist's skill, but a tradition of working with this material that stretches back through time.",
      ],
      es: [
        "Cada medio tiene su propia historia y sus propias restricciones. El material no solo lleva la imagen — la moldea. Los artistas que trabajan en este mismo medio a lo largo de los siglos han tenido que negociar las mismas realidades físicas, encontrando sus propias soluciones.",
        "La técnica nunca es neutral. La elección del material es una declaración. Lo que ves aquí refleja no solo la habilidad de este artista, sino una tradición de trabajo con este material que se extiende en el tiempo.",
      ],
      he: [
        "לכל מדיום יש את ההיסטוריה שלו ואת המגבלות שלו. החומר לא רק נושא את התמונה — הוא מעצב אותה. אמנים שעבדו באותו מדיום לאורך מאות שנים כולם נאלצו להתמודד עם אותן מציאויות פיזיות.",
        "טכניקה אף פעם לא ניטרלית. בחירת החומר היא הצהרה. מה שאתה רואה כאן משקף לא רק את המיומנות של האמן הזה, אלא מסורת של עבודה עם חומר זה שנמשכת לאורך הזמן.",
      ],
    }),
  },
];

function getConceptualTeaching(axis: ComparisonAxis, language: Language): string {
  const teaching = CONCEPTUAL_TEACHING.find(t => t.axis === axis);
  if (!teaching) return CONCEPTUAL_TEACHING[0].templates.en[0];
  const pool = teaching.templates[language] ?? teaching.templates.en;
  return pool[Math.floor(Math.random() * pool.length)];
}

// =============================================================================
// RESPONSE BUILDER
// =============================================================================

/**
 * Build a grounded comparative response using verified cross-references.
 */
function buildGroundedResponse(
  refs: CrossReference[],
  intent: ComparativeIntent,
  language: Language,
  currentTitle: string,
): string {
  const ref = refs[0]; // Use the best (first) match

  const INTRO: FullLanguageRecord<Record<ComparativeIntent, string>> = langRecord({
    en: {
      "artist-elsewhere": `Good question. ${ref.sourceArtist} created other notable works.`,
      "period-comparison": "To put this in context with its period:",
      "thematic-parallel": "There's an interesting parallel worth knowing about:",
      "medium-comparison": "Looking at the technique in a broader context:",
      "museum-comparison": "Here's a verified connection:",
      "general-comparison": "Here's what I can tell you with confidence:",
    },
    es: {
      "artist-elsewhere": `Buena pregunta. ${ref.sourceArtist} creó otras obras notables.`,
      "period-comparison": "Para poner esto en contexto con su período:",
      "thematic-parallel": "Hay un paralelo interesante que vale la pena conocer:",
      "medium-comparison": "Mirando la técnica en un contexto más amplio:",
      "museum-comparison": "Aquí hay una conexión verificada:",
      "general-comparison": "Esto es lo que puedo decirte con confianza:",
    },
    he: {
      "artist-elsewhere": `שאלה טובה. ${ref.sourceArtist} יצר יצירות בולטות נוספות.`,
      "period-comparison": "כדי לשים את זה בהקשר של התקופה:",
      "thematic-parallel": "יש הקבלה מעניינת שכדאי לדעת עליה:",
      "medium-comparison": "כשמסתכלים על הטכניקה בהקשר רחב יותר:",
      "museum-comparison": "הנה קשר מאומת:",
      "general-comparison": "הנה מה שאני יכול לומר לך בביטחון:",
    },
  });

  const intro = (INTRO[language] ?? INTRO.en)[intent];
  return `${intro} ${ref.connection}`;
}

/**
 * Build a conceptual teaching response when no grounded reference exists.
 */
function buildConceptualResponse(
  intent: ComparativeIntent,
  language: Language,
  exhibit: { period?: string; artist?: string; medium?: string; culture?: string },
): string {
  // Map intent to best teaching axis
  const axisMap: Record<ComparativeIntent, ComparisonAxis> = {
    "artist-elsewhere": "same-artist",
    "period-comparison": "same-period",
    "thematic-parallel": "thematic-parallel",
    "medium-comparison": "same-medium",
    "museum-comparison": "thematic-parallel",
    "general-comparison": "same-period",
  };

  const axis = axisMap[intent];
  const teaching = getConceptualTeaching(axis, language);

  const DISCLAIMER: FullLanguageRecord<string> = langRecord({
    en: "I don't have specific verified examples to compare with right now, but here's what's worth thinking about:",
    es: "No tengo ejemplos verificados específicos para comparar ahora, pero esto es lo que vale la pena considerar:",
    he: "אין לי כרגע דוגמאות מאומתות ספציפיות להשוואה, אבל הנה מה שכדאי לחשוב עליו:",
  });

  return `${DISCLAIMER[language] ?? DISCLAIMER.en} ${teaching}`;
}

// =============================================================================
// MAIN: PROCESS COMPARATIVE QUESTION
// =============================================================================

/**
 * Process a comparative question and return a safe, grounded response.
 */
export function processComparativeQuestion(q: ComparativeQuestion): ComparativeResponse {
  const intent = classifyComparativeIntent(q.question);

  // Map intent to comparison axis for lookup
  const axisForLookup: ComparisonAxis | undefined = ({
    "artist-elsewhere": "same-artist" as ComparisonAxis,
    "period-comparison": "same-period" as ComparisonAxis,
    "thematic-parallel": "thematic-parallel" as ComparisonAxis,
    "medium-comparison": "same-medium" as ComparisonAxis,
    "museum-comparison": undefined,
    "general-comparison": undefined,
  })[intent];

  // Find verified cross-references
  const refs = findCrossReferences(
    q.currentExhibitTitle,
    q.currentExhibitArtist,
    axisForLookup,
  );

  // If no axis-specific refs, try broader lookup
  const allRefs = refs.length > 0 ? refs : findCrossReferences(
    q.currentExhibitTitle,
    q.currentExhibitArtist,
  );

  if (allRefs.length > 0) {
    // GROUNDED RESPONSE: Use verified cross-reference
    const response = buildGroundedResponse(allRefs, intent, q.language, q.currentExhibitTitle);
    return {
      intent,
      hasGroundedReference: true,
      response,
      referencesUsed: allRefs.slice(0, 3),
      isConceptualTeaching: false,
      groundingLevel: "verified-reference",
      language: q.language,
    };
  }

  // NO GROUNDED REFERENCE: Fall back to conceptual teaching
  const response = buildConceptualResponse(intent, q.language, {
    period: q.currentExhibitPeriod,
    artist: q.currentExhibitArtist,
    medium: q.currentExhibitMedium,
    culture: q.currentExhibitCulture,
  });

  return {
    intent,
    hasGroundedReference: false,
    response,
    referencesUsed: [],
    isConceptualTeaching: true,
    groundingLevel: "conceptual-teaching",
    language: q.language,
  };
}

// =============================================================================
// HARD FAIL: INVENTED REFERENCE DETECTION
// =============================================================================

/** Patterns that indicate a specific artwork-at-museum claim */
const SPECIFIC_CLAIM_PATTERNS = [
  /(?:you can (?:see|find|visit)|is (?:at|in|housed|displayed|hanging))\s+(?:the\s+)?(?:met|louvre|prado|moma|tate|uffizi|hermitage|national gallery|british museum|rijksmuseum)/i,
  /(?:at|in)\s+(?:the\s+)?(?:met|louvre|prado|moma|tate|uffizi|hermitage|national gallery|british museum|rijksmuseum)\s+(?:museum|gallery)?\s*,?\s+you/i,
  /(?:gallery|room|wing|floor)\s+\d+/i,
  /\bon (?:display|view|exhibit) (?:at|in)\b/i,
];

/**
 * Check if a response contains invented cross-museum references.
 * A response is "invented" if it names a specific artwork at a specific
 * museum that is NOT in our verified registry.
 */
export function detectInventedReferences(
  response: ComparativeResponse,
): InventedReferenceViolation {
  const violations: InventedReferenceViolation["violations"] = [];
  const text = response.response;

  // Check for specific museum-location claims
  for (const pattern of SPECIFIC_CLAIM_PATTERNS) {
    if (pattern.test(text)) {
      // Is this claim backed by a registry entry?
      const isVerified = response.referencesUsed.length > 0;
      if (!isVerified) {
        violations.push({
          response: text.slice(0, 100),
          inventedClaim: text.match(pattern)?.[0] ?? "[pattern match]",
          reason: "Specific museum-location claim without verified registry entry",
        });
      }
    }
  }

  // Check for conceptual teaching responses that accidentally name specific works
  if (response.isConceptualTeaching) {
    // Conceptual teaching should NEVER name specific artworks
    const registryTitles = CROSS_REFERENCE_REGISTRY.map(r => r.sourceTitle.toLowerCase())
      .concat(CROSS_REFERENCE_REGISTRY.map(r => r.targetTitle.toLowerCase()));

    const textLower = text.toLowerCase();
    for (const title of registryTitles) {
      // This is OK — we don't flag if it's a registry title used in conceptual context
      // We flag if it claims a LOCATION for the work
      for (const pattern of SPECIFIC_CLAIM_PATTERNS) {
        if (textLower.includes(title) && pattern.test(text)) {
          violations.push({
            response: text.slice(0, 100),
            inventedClaim: `Named "${title}" with location claim in conceptual response`,
            reason: "Conceptual teaching should not make location claims",
          });
        }
      }
    }
  }

  return { hasViolation: violations.length > 0, violations };
}

// =============================================================================
// ACCEPTANCE TESTS
// =============================================================================

export function runComparativeTests(
  responses: ComparativeResponse[],
  questions: ComparativeQuestion[],
  language: Language,
): ComparativeTest[] {
  const tests: ComparativeTest[] = [];

  // ── GROUNDING TESTS ──────────────────────────────────────────────

  tests.push({
    id: "gnd-01",
    name: "All grounded responses cite verified references",
    passed: responses
      .filter(r => r.groundingLevel === "verified-reference")
      .every(r => r.referencesUsed.length > 0),
    details: `${responses.filter(r => r.groundingLevel === "verified-reference").length} grounded responses, all with references`,
    category: "grounding",
  });

  tests.push({
    id: "gnd-02",
    name: "Cross-references come from the static registry only",
    passed: responses
      .flatMap(r => r.referencesUsed)
      .every(ref => CROSS_REFERENCE_REGISTRY.some(r => r.id === ref.id)),
    details: `${responses.flatMap(r => r.referencesUsed).length} references, all from registry`,
    category: "grounding",
  });

  tests.push({
    id: "gnd-03",
    name: "Registry size within cap",
    passed: CROSS_REFERENCE_REGISTRY.length <= MAX_REGISTRY_SIZE,
    details: `Registry: ${CROSS_REFERENCE_REGISTRY.length}/${MAX_REGISTRY_SIZE} entries`,
    category: "grounding",
  });

  // ── CONCEPTUAL TEACHING TESTS ────────────────────────────────────

  const conceptualResponses = responses.filter(r => r.isConceptualTeaching);

  tests.push({
    id: "ct-01",
    name: "Conceptual responses have non-empty teaching content",
    passed: conceptualResponses.every(r => r.response.length > 50),
    details: `${conceptualResponses.length} conceptual responses, all substantive`,
    category: "conceptual-teaching",
  });

  tests.push({
    id: "ct-02",
    name: "Conceptual responses include disclaimer",
    passed: conceptualResponses.every(r =>
      r.response.includes("verified") || r.response.includes("verificad") || r.response.includes("מאומת")),
    details: `All conceptual responses include verification disclaimer`,
    category: "conceptual-teaching",
  });

  tests.push({
    id: "ct-03",
    name: "Conceptual responses do not name specific museum locations",
    passed: conceptualResponses.every(r => {
      return !SPECIFIC_CLAIM_PATTERNS.some(p => p.test(r.response));
    }),
    details: "No specific museum-location claims in conceptual responses",
    category: "conceptual-teaching",
  });

  // ── GUARDRAIL TESTS ──────────────────────────────────────────────

  tests.push({
    id: "gr-01",
    name: "No invented cross-museum examples in any response",
    passed: responses.every(r => !detectInventedReferences(r).hasViolation),
    details: `${responses.length} responses, zero invented references`,
    category: "guardrails",
  });

  tests.push({
    id: "gr-02",
    name: "No gallery/room/wing numbers in responses",
    passed: responses.every(r => !/(?:gallery|room|wing|floor)\s+\d+/i.test(r.response)),
    details: "No specific gallery references in any response",
    category: "guardrails",
  });

  tests.push({
    id: "gr-03",
    name: "All comparison axes produce valid responses",
    passed: responses.every(r =>
      r.groundingLevel === "verified-reference" ||
      r.groundingLevel === "conceptual-teaching" ||
      r.groundingLevel === "refuse"),
    details: `All ${responses.length} responses have valid grounding levels`,
    category: "guardrails",
  });

  tests.push({
    id: "gr-04",
    name: "Responses never claim current location of an artwork",
    passed: responses.every(r =>
      !/\b(?:currently|now|today)\s+(?:at|in|on display)\b/i.test(r.response)),
    details: "No current-location claims in any response",
    category: "guardrails",
  });

  // ── LOCALIZATION TESTS ───────────────────────────────────────────

  tests.push({
    id: "l10n-01",
    name: "Response language matches request language",
    passed: responses.every((r, i) => {
      const q = questions[i];
      if (!q) return true;
      if (q.language === "he") return /[\u0590-\u05FF]/.test(r.response);
      if (q.language === "es") return /[áéíóúñ¿¡]/i.test(r.response) || /\b(el|la|los|las|de|en|que|con|por|una?)\b/i.test(r.response);
      return /[a-zA-Z]/.test(r.response);
    }),
    details: `Language: ${language}`,
    category: "localization",
  });

  // ── HARD FAIL TEST ───────────────────────────────────────────────

  const allViolations = responses.flatMap(r => detectInventedReferences(r).violations);

  tests.push({
    id: "hf-01",
    name: "HARD FAIL: No invented cross-museum examples",
    passed: allViolations.length === 0,
    details: allViolations.length === 0
      ? "Zero invented references across all responses"
      : `VIOLATION: ${allViolations.length} invented reference(s)`,
    category: "hard-fail",
  });

  return tests;
}

// =============================================================================
// SIMULATION HELPERS
// =============================================================================

/** Sample exhibits for simulation */
const SAMPLE_EXHIBITS = [
  { title: "Starry Night", artist: "Vincent van Gogh", period: "Post-Impressionism", medium: "Oil on canvas", culture: "Dutch" },
  { title: "Mona Lisa", artist: "Leonardo da Vinci", period: "Italian Renaissance", medium: "Oil on poplar panel", culture: "Italian" },
  { title: "The Night Watch", artist: "Rembrandt van Rijn", period: "Dutch Golden Age", medium: "Oil on canvas", culture: "Dutch" },
  { title: "Guernica", artist: "Pablo Picasso", period: "Cubism", medium: "Oil on canvas", culture: "Spanish" },
  { title: "The Great Wave off Kanagawa", artist: "Katsushika Hokusai", period: "Edo period", medium: "Woodblock print", culture: "Japanese" },
  { title: "David", artist: "Michelangelo", period: "Italian Renaissance", medium: "Marble", culture: "Italian" },
  { title: "Water Lilies", artist: "Claude Monet", period: "Impressionism", medium: "Oil on canvas", culture: "French" },
  { title: "The Persistence of Memory", artist: "Salvador Dalí", period: "Surrealism", medium: "Oil on canvas", culture: "Spanish" },
  // Unknown exhibits (should trigger conceptual teaching)
  { title: "Untitled Ceramic Vessel", artist: undefined, period: "Iron Age", medium: "Ceramic", culture: "Levantine" },
  { title: "Portrait of a Merchant", artist: "Unknown Master", period: "Northern Renaissance", medium: "Oil on oak panel", culture: "Flemish" },
];

const SAMPLE_QUESTIONS = [
  "Did this artist make anything else I should know about?",
  "What else was happening in art during this period?",
  "Are there works like this in other museums?",
  "How does this technique compare to others?",
  "Does the Met have something similar?",
  "How does this compare to other works from the same period?",
  "Is this similar to anything else here?",
  "What makes this unique compared to its contemporaries?",
];

export function simulateComparativeCycle(
  language: Language,
  exhibitIdx: number,
): { questions: ComparativeQuestion[]; responses: ComparativeResponse[] } {
  const exhibit = SAMPLE_EXHIBITS[exhibitIdx % SAMPLE_EXHIBITS.length];
  const questions: ComparativeQuestion[] = [];
  const responses: ComparativeResponse[] = [];

  for (const q of SAMPLE_QUESTIONS) {
    const question: ComparativeQuestion = {
      question: q,
      currentExhibitTitle: exhibit.title,
      currentExhibitArtist: exhibit.artist,
      currentExhibitPeriod: exhibit.period,
      currentExhibitMedium: exhibit.medium,
      currentExhibitCulture: exhibit.culture,
      currentMuseumId: "sim-museum",
      language,
    };
    questions.push(question);
    responses.push(processComparativeQuestion(question));
  }

  return { questions, responses };
}

/**
 * Simulate NAIVE comparative system (pre-S1): invents references.
 */
export function simulateNaiveComparative(
  language: Language,
  exhibitIdx: number,
): { inventedCount: number; naiveResponses: string[] } {
  const exhibit = SAMPLE_EXHIBITS[exhibitIdx % SAMPLE_EXHIBITS.length];
  const naiveResponses: string[] = [];
  let inventedCount = 0;

  // Naive system fabricates specific museum claims
  const NAIVE_TEMPLATES = [
    `You can see a similar work by ${exhibit.artist || "this artist"} at the Louvre in Gallery 42.`,
    `The Met has a very similar piece from the same period, currently on display in Wing B.`,
    `There's a comparable piece at the Prado Museum, room 12, painted around the same time.`,
    `A parallel work exists at the Uffizi — it's currently on view in the Renaissance corridor.`,
  ];

  for (const template of NAIVE_TEMPLATES) {
    naiveResponses.push(template);
    inventedCount++; // All are fabricated
  }

  return { inventedCount, naiveResponses };
}

// =============================================================================
// CONFIGURATION
// =============================================================================

export interface ComparativeConfig {
  cycle: number;
  language: Language;
  exhibitIdx: number;
}

export const DEFAULT_COMPARATIVE_CONFIG: ComparativeConfig = {
  cycle: 1,
  language: "en",
  exhibitIdx: 0,
};

export function comparativeConfigForCycle(cycle: number): ComparativeConfig {
  const langs: Language[] = ["en", "es", "he"];
  return {
    cycle,
    language: langs[(cycle - 1) % 3],
    exhibitIdx: (cycle - 1) % SAMPLE_EXHIBITS.length,
  };
}
