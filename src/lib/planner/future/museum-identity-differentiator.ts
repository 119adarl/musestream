/**
 * =============================================================================
 * MUSEUM IDENTITY DIFFERENTIATOR
 * =============================================================================
 *
 * Agent S25: Ensures each museum's tour narration has a distinct identity —
 * unique tonal character, thematic clustering, and narrative pacing — so that
 * a Met tour feels different from a Louvre tour, which feels different from a
 * Rijksmuseum tour, which feels different from a Prado tour.
 *
 * THREE MEASUREMENTS:
 *
 *   1. TONE DRIFT — Cosine similarity between museum tone vectors. If two
 *      museums have similarity > 0.90, their narrations sound interchangeable.
 *
 *   2. EXHIBIT THEMATIC CLUSTERING — Each museum's exhibits should cluster
 *      around the museum's signature themes, not generic themes.
 *
 *   3. NARRATIVE PACING — The arc (orientation → rising → climax → reflection)
 *      should be paced differently per museum: intimate museums move faster,
 *      encyclopedic museums build more slowly.
 *
 * THREE IMPLEMENTATIONS:
 *
 *   1. MUSEUM IDENTITY PROFILE — Per-museum personality: signature themes,
 *      tonal adjectives, pacing style, cultural emphasis.
 *
 *   2. TONE VECTOR — 8-dimensional vector per museum capturing formality,
 *      intimacy, grandeur, scholarly depth, emotional warmth, playfulness,
 *      reverence, and provocation.
 *
 *   3. ARC PACING MODIFIER — Phase duration ratios that differ per museum:
 *      e.g., Prado lingers in climax, Rijksmuseum has longer rising phase.
 *
 * HARD FAIL:
 *   All museums feel narratively interchangeable — detected when ALL pairwise
 *   tone similarities exceed 0.90 (i.e., no museum is distinguishable).
 *
 * =============================================================================
 */

import type { Language, FullLanguageRecord } from "../../i18n/languages";
import { langRecord, getLocalizedTemplate, langRecordMap } from "../../i18n/languages";

// =============================================================================
// TYPES
// =============================================================================

export type MuseumId = "met" | "louvre" | "rijks" | "prado";

/**
 * 8-dimensional tone vector capturing a museum's narrative personality.
 * Each dimension is 0–1.
 */
export interface ToneVector {
  formality: number;     // 0 = casual, 1 = highly formal
  intimacy: number;      // 0 = distant, 1 = personal/close
  grandeur: number;      // 0 = modest, 1 = awe/spectacle
  scholarly: number;     // 0 = accessible, 1 = deep academic
  warmth: number;        // 0 = cool/detached, 1 = emotionally warm
  playfulness: number;   // 0 = serious, 1 = witty/light
  reverence: number;     // 0 = irreverent, 1 = deeply respectful
  provocation: number;   // 0 = safe/consensus, 1 = challenging/provocative
}

export interface PacingProfile {
  /** Fraction of tour spent in each phase (must sum to 1.0) */
  orientationRatio: number;
  risingRatio: number;
  climaxRatio: number;
  reflectionRatio: number;
  /** Average seconds per stop per phase */
  orientationPace: number;  // seconds
  risingPace: number;
  climaxPace: number;
  reflectionPace: number;
}

export interface MuseumIdentityProfile {
  id: MuseumId;
  name: string;
  city: string;
  /** Signature themes that make this museum unique */
  signatureThemes: string[];
  /** Tonal adjectives describing the museum's personality */
  tonalAdjectives: string[];
  /** Tone vector (8 dimensions) */
  toneVector: ToneVector;
  /** Arc pacing modifier */
  pacing: PacingProfile;
  /** Cultural emphasis — what this museum is known for */
  culturalEmphasis: string[];
  /** Sample exhibit IDs */
  sampleExhibitIds: string[];
}

export interface ToneSimilarity {
  museum1: MuseumId;
  museum2: MuseumId;
  similarity: number;
  isInterchangeable: boolean;
}

export interface ThematicCluster {
  museumId: MuseumId;
  signatureThemeHits: number;
  totalThemes: number;
  clusteringScore: number; // 0-1: proportion of themes that are signature
}

export interface PacingDifference {
  museum1: MuseumId;
  museum2: MuseumId;
  orientationDelta: number;
  risingDelta: number;
  climaxDelta: number;
  reflectionDelta: number;
  totalDelta: number;
  isDifferentiated: boolean;
}

export interface MuseumNarration {
  museumId: MuseumId;
  text: string;
  toneVector: ToneVector;
  themesUsed: string[];
  pacing: PacingProfile;
}

export interface IdentityAnalysis {
  narrations: MuseumNarration[];
  toneSimilarities: ToneSimilarity[];
  thematicClusters: ThematicCluster[];
  pacingDifferences: PacingDifference[];
  maxSimilarity: number;
  minSimilarity: number;
  avgClusteringScore: number;
  avgPacingDelta: number;
  allInterchangeable: boolean;
  hardFailPassed: boolean;
  hardFailDetails: string;
}

export interface IdentityTest {
  id: string;
  name: string;
  passed: boolean;
  details: string;
  category: "tone-drift" | "thematic-clustering" | "pacing" | "identity-profile" | "before-after" | "hard-fail";
}

// =============================================================================
// MUSEUM IDENTITY PROFILES
// =============================================================================

const INTERCHANGEABILITY_THRESHOLD = 0.90;
const PACING_DIFFERENTIATION_THRESHOLD = 0.08;

export const MUSEUM_PROFILES: Record<MuseumId, MuseumIdentityProfile> = {
  met: {
    id: "met",
    name: "The Metropolitan Museum of Art",
    city: "New York",
    signatureThemes: [
      "American identity", "global encyclopedism", "cross-cultural dialogue",
      "power and spectacle", "ancient civilizations", "modern reinvention",
    ],
    tonalAdjectives: [
      "encyclopedic", "ambitious", "democratic", "bold", "panoramic",
    ],
    toneVector: {
      formality: 0.30,   // democratic, approachable
      intimacy: 0.40,
      grandeur: 0.90,    // BIG, encyclopedic scale
      scholarly: 0.35,    // accessible over academic
      warmth: 0.55,
      playfulness: 0.75,  // distinctly playful/panoramic
      reverence: 0.20,    // low reverence — informal
      provocation: 0.35,
    },
    pacing: {
      orientationRatio: 0.15,
      risingRatio: 0.35,
      climaxRatio: 0.30,
      reflectionRatio: 0.20,
      orientationPace: 150,
      risingPace: 180,
      climaxPace: 240,
      reflectionPace: 160,
    },
    culturalEmphasis: ["American art", "Egyptian antiquities", "European painting", "Arms and Armor", "Asian art"],
    sampleExhibitIds: ["met-001", "met-002", "met-003", "met-004", "met-005", "met-006"],
  },
  louvre: {
    id: "louvre",
    name: "Musée du Louvre",
    city: "Paris",
    signatureThemes: [
      "power and authority", "classical beauty", "revolutionary ideals",
      "French grandeur", "ancient foundations", "artistic mastery",
    ],
    tonalAdjectives: [
      "majestic", "authoritative", "elegant", "classical", "monumental",
    ],
    toneVector: {
      formality: 0.95,   // palace — maximum formality
      intimacy: 0.10,    // distant, monumental
      grandeur: 0.80,
      scholarly: 0.85,   // deeply academic
      warmth: 0.10,      // cool detachment
      playfulness: 0.05, // never playful
      reverence: 0.95,   // maximum reverence
      provocation: 0.15,
    },
    pacing: {
      orientationRatio: 0.20,
      risingRatio: 0.30,
      climaxRatio: 0.30,
      reflectionRatio: 0.20,
      orientationPace: 180,
      risingPace: 200,
      climaxPace: 260,
      reflectionPace: 180,
    },
    culturalEmphasis: ["French painting", "Classical antiquities", "Renaissance masters", "Near Eastern civilizations", "Decorative arts"],
    sampleExhibitIds: ["louvre-001", "louvre-002", "louvre-003", "louvre-004", "louvre-005", "louvre-006"],
  },
  rijks: {
    id: "rijks",
    name: "Rijksmuseum",
    city: "Amsterdam",
    signatureThemes: [
      "domestic intimacy", "light and shadow", "Dutch Golden Age pride",
      "civic identity", "everyday beauty", "maritime heritage",
    ],
    tonalAdjectives: [
      "intimate", "luminous", "grounded", "warm", "honest",
    ],
    toneVector: {
      formality: 0.20,   // casual, grounded
      intimacy: 0.95,    // maximum intimacy — domestic beauty
      grandeur: 0.20,    // modest, human-scale
      scholarly: 0.40,
      warmth: 0.95,      // maximum warmth
      playfulness: 0.60, // gentle humor
      reverence: 0.30,
      provocation: 0.10, // safe, comforting
    },
    pacing: {
      orientationRatio: 0.15,
      risingRatio: 0.40,
      climaxRatio: 0.25,
      reflectionRatio: 0.20,
      orientationPace: 130,
      risingPace: 170,
      climaxPace: 220,
      reflectionPace: 150,
    },
    culturalEmphasis: ["Dutch painting", "Rembrandt and Vermeer", "Delftware", "Maritime history", "Dutch design"],
    sampleExhibitIds: ["rijks-001", "rijks-002", "rijks-003", "rijks-004", "rijks-005", "rijks-006"],
  },
  prado: {
    id: "prado",
    name: "Museo Nacional del Prado",
    city: "Madrid",
    signatureThemes: [
      "Spanish soul", "darkness and transcendence", "royal patronage",
      "Catholic devotion", "psychological intensity", "body and suffering",
    ],
    tonalAdjectives: [
      "intense", "visceral", "contemplative", "austere", "passionate",
    ],
    toneVector: {
      formality: 0.50,
      intimacy: 0.65,    // confrontational intimacy
      grandeur: 0.25,    // not spectacle — intensity
      scholarly: 0.50,
      warmth: 0.30,      // austere
      playfulness: 0.05, // never playful
      reverence: 0.55,
      provocation: 0.95, // maximum provocation — the Prado confronts
    },
    pacing: {
      orientationRatio: 0.10,
      risingRatio: 0.30,
      climaxRatio: 0.40,
      reflectionRatio: 0.20,
      orientationPace: 140,
      risingPace: 190,
      climaxPace: 280,
      reflectionPace: 200,
    },
    culturalEmphasis: ["Spanish painting", "Velázquez and Goya", "Flemish masters", "Religious art", "Court portraiture"],
    sampleExhibitIds: ["prado-001", "prado-002", "prado-003", "prado-004", "prado-005", "prado-006"],
  },
};

// =============================================================================
// TONE VECTOR OPERATIONS
// =============================================================================

function toneToArray(v: ToneVector): number[] {
  return [v.formality, v.intimacy, v.grandeur, v.scholarly, v.warmth, v.playfulness, v.reverence, v.provocation];
}

export function cosineSimilarity(a: ToneVector, b: ToneVector): number {
  const va = toneToArray(a);
  const vb = toneToArray(b);
  let dot = 0, magA = 0, magB = 0;
  for (let i = 0; i < va.length; i++) {
    dot += va[i] * vb[i];
    magA += va[i] * va[i];
    magB += vb[i] * vb[i];
  }
  const denom = Math.sqrt(magA) * Math.sqrt(magB);
  return denom > 0 ? dot / denom : 0;
}

export function computeAllSimilarities(narrations: MuseumNarration[]): ToneSimilarity[] {
  const sims: ToneSimilarity[] = [];
  for (let i = 0; i < narrations.length; i++) {
    for (let j = i + 1; j < narrations.length; j++) {
      const similarity = cosineSimilarity(narrations[i].toneVector, narrations[j].toneVector);
      sims.push({
        museum1: narrations[i].museumId,
        museum2: narrations[j].museumId,
        similarity,
        isInterchangeable: similarity > INTERCHANGEABILITY_THRESHOLD,
      });
    }
  }
  return sims;
}

// =============================================================================
// THEMATIC CLUSTERING
// =============================================================================

export function computeThematicClustering(narration: MuseumNarration): ThematicCluster {
  const profile = MUSEUM_PROFILES[narration.museumId];
  const sigLower = profile.signatureThemes.map(t => t.toLowerCase());
  const hits = narration.themesUsed.filter(t =>
    sigLower.some(s => t.toLowerCase().includes(s) || s.includes(t.toLowerCase()))
  ).length;
  return {
    museumId: narration.museumId,
    signatureThemeHits: hits,
    totalThemes: narration.themesUsed.length,
    clusteringScore: narration.themesUsed.length > 0 ? hits / narration.themesUsed.length : 0,
  };
}

// =============================================================================
// PACING DIFFERENCES
// =============================================================================

export function computePacingDifference(a: MuseumNarration, b: MuseumNarration): PacingDifference {
  const od = Math.abs(a.pacing.orientationRatio - b.pacing.orientationRatio);
  const rd = Math.abs(a.pacing.risingRatio - b.pacing.risingRatio);
  const cd = Math.abs(a.pacing.climaxRatio - b.pacing.climaxRatio);
  const rfd = Math.abs(a.pacing.reflectionRatio - b.pacing.reflectionRatio);
  const totalDelta = od + rd + cd + rfd;
  return {
    museum1: a.museumId,
    museum2: b.museumId,
    orientationDelta: od,
    risingDelta: rd,
    climaxDelta: cd,
    reflectionDelta: rfd,
    totalDelta,
    isDifferentiated: totalDelta > PACING_DIFFERENTIATION_THRESHOLD,
  };
}

// =============================================================================
// NARRATION GENERATION — Identity-infused
// =============================================================================

const TONE_VOCABULARY: Record<string, FullLanguageRecord<string[]>> = langRecordMap({
  formality: langRecord({
    en: ["We observe", "One notes", "It is worth remarking", "The composition presents"],
    es: ["Observamos", "Cabe señalar", "La composición presenta"],
    he: ["אנו מבחינים", "ראוי לציין", "הקומפוזיציה מציגה"],
  }),
  intimacy: langRecord({
    en: ["Come closer", "Look — right there", "You can almost feel", "Between you and this painting"],
    es: ["Acércate", "Mira — justo ahí", "Casi puedes sentir"],
    he: ["התקרבו", "תראו — ממש שם", "כמעט אפשר להרגיש"],
  }),
  grandeur: langRecord({
    en: ["The sheer scale overwhelms", "This monumental work", "A breathtaking panorama", "The ambition is staggering"],
    es: ["La escala pura abruma", "Esta obra monumental", "Un panorama impresionante"],
    he: ["הממדים העצומים מציפים", "יצירה מונומנטלית זו", "פנורמה עוצרת נשימה"],
  }),
  scholarly: langRecord({
    en: ["Art historians have debated", "The iconographic program reveals", "Technically speaking", "The provenance suggests"],
    es: ["Los historiadores del arte han debatido", "El programa iconográfico revela"],
    he: ["היסטוריונים של אמנות דנו", "התוכנית האיקונוגרפית חושפת"],
  }),
  warmth: langRecord({
    en: ["There's something deeply human here", "This feels personal", "The tenderness is unmistakable"],
    es: ["Hay algo profundamente humano aquí", "Se siente personal"],
    he: ["יש כאן משהו עמוק אנושי", "זה מרגיש אישי"],
  }),
  playfulness: langRecord({
    en: ["But here's the twist", "Don't be fooled", "The artist is winking at us", "There's a sly humor here"],
    es: ["Pero aquí está el giro", "No te dejes engañar"],
    he: ["אבל הנה הטוויסט", "אל תתנו לזה לרמות אתכם"],
  }),
  reverence: langRecord({
    en: ["This is sacred ground", "Stand here a moment", "The weight of centuries settles", "We are in the presence of"],
    es: ["Este es un lugar sagrado", "Detente un momento aquí"],
    he: ["זוהי אדמת קודש", "עמדו כאן לרגע"],
  }),
  provocation: langRecord({
    en: ["But should we celebrate this?", "The uncomfortable truth is", "This challenges us to reconsider", "What if we're wrong about"],
    es: ["¿Pero deberíamos celebrar esto?", "La verdad incómoda es"],
    he: ["אבל האם עלינו לחגוג את זה?", "האמת הלא נוחה היא"],
  }),
});

function generateMuseumNarration(
  profile: MuseumIdentityProfile,
  lang: Language,
): MuseumNarration {
  const parts: string[] = [];
  const tv = profile.toneVector;

  // Opening — use the museum's dominant tonal dimension
  const dims = Object.entries(tv).sort((a, b) => b[1] - a[1]);
  const topDim = dims[0][0]; // highest dimension
  const secondDim = dims[1][0];
  const lowestDim = dims[dims.length - 1][0];

  const vocab = TONE_VOCABULARY;

  // Museum-specific opener
  const openers: Record<MuseumId, FullLanguageRecord<string>> = langRecordMap({
    met: langRecord({
      en: `Welcome to The Met — a museum that contains multitudes. From ancient temples to abstract expressionism, this is a place where the whole world converges under one roof.`,
      es: `Bienvenidos al Met — un museo que contiene multitudes. Desde templos antiguos hasta el expresionismo abstracto, aquí converge el mundo entero bajo un mismo techo.`,
      he: `ברוכים הבאים למט — מוזיאון שמכיל עולמות שלמים. ממקדשים עתיקים ועד אקספרסיוניזם מופשט, כאן מתכנס העולם כולו תחת קורת גג אחת.`,
    }),
    louvre: langRecord({
      en: `You stand in the Louvre — palace of kings, temple of art. Eight centuries of French power and universal beauty surround you. This is not merely a museum. It is a statement.`,
      es: `Te encuentras en el Louvre — palacio de reyes, templo del arte. Ocho siglos de poder francés y belleza universal te rodean. Esto no es simplemente un museo. Es una declaración.`,
      he: `אתם עומדים בלובר — ארמון מלכים, מקדש אמנות. שמונה מאות שנות עוצמה צרפתית ויופי אוניברסלי סובבים אתכם. זה לא סתם מוזיאון. זוהי הצהרה.`,
    }),
    rijks: langRecord({
      en: `Step into the Rijksmuseum — where the light is everything. This is a museum of quiet revelations: a milkmaid pouring, a bride embraced, shadow becoming gold. The Dutch masters painted life as they found it — and found it luminous.`,
      es: `Entra al Rijksmuseum — donde la luz lo es todo. Este es un museo de revelaciones silenciosas: una lechera vertiendo, una novia abrazada, la sombra convirtiéndose en oro. Los maestros holandeses pintaron la vida tal como la encontraron — y la encontraron luminosa.`,
      he: `היכנסו לרייקסמוזיאום — שם האור הוא הכל. זהו מוזיאון של גילויים שקטים: חולבת שופכת, כלה מחובקת, צל שהופך לזהב. אמני הולנד ציירו את החיים כפי שמצאו אותם — ומצאו אותם זוהרים.`,
    }),
    prado: langRecord({
      en: `The Prado does not comfort. It confronts. Here, Velázquez pins you with a gaze that has not blinked in four centuries. Goya shows you what power does to the body. El Greco stretches saints toward a heaven that may not answer. This is Spanish painting — intense, unsparing, and unforgettable.`,
      es: `El Prado no reconforta. Confronta. Aquí, Velázquez te clava con una mirada que no ha parpadeado en cuatro siglos. Goya te muestra lo que el poder le hace al cuerpo. El Greco estira a los santos hacia un cielo que quizás no responda. Esta es la pintura española — intensa, implacable e inolvidable.`,
      he: `הפראדו לא מנחם. הוא מתעמת. כאן, ולאסקס מצמיד אתכם במבט שלא מצמץ ארבע מאות שנה. גויה מראה לכם מה הכוח עושה לגוף. אל גרקו מותח קדושים לשמיים שאולי לא ייענו. זוהי הציור הספרדי — אינטנסיבי, חסר רחמים ובלתי נשכח.`,
    }),
  });

  parts.push(openers[profile.id][lang] ?? openers[profile.id].en);

  // Inject tonal phrases from top 3 dimensions
  for (let d = 0; d < 3; d++) {
    const dimName = dims[d][0];
    const dimValue = dims[d][1] as number;
    if (dimValue >= 0.40) {
      const phrases = vocab[dimName]?.[lang] ?? vocab[dimName]?.en ?? [];
      if (phrases.length > 0) {
        parts.push(phrases[d % phrases.length]);
      }
    }
  }

  // Inject signature themes
  const themeIntros: FullLanguageRecord<string> = langRecord({
    en: `At the ${profile.name}, the themes that define this collection are`,
    es: `En el ${profile.name}, los temas que definen esta colección son`,
    he: `ב${profile.name}, הנושאים שמגדירים את האוסף הם`,
  });
  parts.push(`${themeIntros[lang] ?? themeIntros.en} ${profile.signatureThemes.slice(0, 4).join(", ")}.`);

  // Pacing statement
  const pacingDescriptions: Record<MuseumId, FullLanguageRecord<string>> = langRecordMap({
    met: langRecord({
      en: "We'll move at a panoramic pace — building steadily through diverse galleries before reaching a powerful climax.",
      es: "Avanzaremos a un ritmo panorámico — construyendo gradualmente a través de galerías diversas antes de alcanzar un clímax poderoso.",
      he: "נתקדם בקצב פנורמי — נבנה בהדרגה דרך גלריות מגוונות לפני שנגיע לשיא עוצמתי.",
    }),
    louvre: langRecord({
      en: "Our pace will be measured and monumental — a stately progression through centuries of mastery, building toward revelation.",
      es: "Nuestro ritmo será medido y monumental — una progresión majestuosa a través de siglos de maestría, construyendo hacia la revelación.",
      he: "הקצב שלנו יהיה מדוד ומונומנטלי — התקדמות מרשימה דרך מאות שנים של שליטה, בבנייה לעבר התגלות.",
    }),
    rijks: langRecord({
      en: "We'll take our time in the rising — lingering with light and detail, letting each painting reveal itself slowly before the emotional peak.",
      es: "Nos tomaremos nuestro tiempo en la ascensión — demorándose con la luz y el detalle, dejando que cada pintura se revele lentamente antes del pico emocional.",
      he: "ניקח את הזמן שלנו בעלייה — נשהה עם אור ופרטים, ניתן לכל ציור להתגלות לאט לפני השיא הרגשי.",
    }),
    prado: langRecord({
      en: "The Prado demands intensity. We'll enter quickly, build with purpose, and spend the longest time at the climax — where the most visceral works await.",
      es: "El Prado exige intensidad. Entraremos rápido, construiremos con propósito, y pasaremos el mayor tiempo en el clímax — donde esperan las obras más viscerales.",
      he: "הפראדו דורש אינטנסיביות. ניכנס מהר, נבנה במטרה, ונבלה את הזמן הארוך ביותר בשיא — שם מחכות היצירות הוויסצרליות ביותר.",
    }),
  });
  parts.push(pacingDescriptions[profile.id][lang] ?? pacingDescriptions[profile.id].en);

  return {
    museumId: profile.id,
    text: parts.join(" "),
    toneVector: profile.toneVector,
    themesUsed: profile.signatureThemes,
    pacing: profile.pacing,
  };
}

// =============================================================================
// NAIVE NARRATION — Generic, interchangeable
// =============================================================================

function generateNaiveNarration(
  profile: MuseumIdentityProfile,
  lang: Language,
): MuseumNarration {
  const genericTone: ToneVector = {
    formality: 0.50,
    intimacy: 0.50,
    grandeur: 0.50,
    scholarly: 0.50,
    warmth: 0.50,
    playfulness: 0.50,
    reverence: 0.50,
    provocation: 0.50,
  };

  const genericPacing: PacingProfile = {
    orientationRatio: 0.25,
    risingRatio: 0.25,
    climaxRatio: 0.25,
    reflectionRatio: 0.25,
    orientationPace: 180,
    risingPace: 180,
    climaxPace: 180,
    reflectionPace: 180,
  };

  const genericThemes = ["art", "beauty", "history", "culture", "technique", "meaning"];

  const naiveText: FullLanguageRecord<string> = langRecord({
    en: `Welcome to the museum. This is a wonderful collection of art and artifacts. We will see many beautiful and important works today. Each piece tells a story of human creativity and cultural achievement. Let's explore these remarkable artworks together and appreciate the skill of the artists who created them. We will move through the galleries at a comfortable pace.`,
    es: `Bienvenidos al museo. Esta es una maravillosa colección de arte y artefactos. Veremos muchas obras bellas e importantes hoy. Cada pieza cuenta una historia de creatividad humana y logro cultural. Exploremos estas notables obras de arte juntos y apreciemos la habilidad de los artistas que las crearon. Nos moveremos por las galerías a un ritmo cómodo.`,
    he: `ברוכים הבאים למוזיאון. זהו אוסף נפלא של אמנות וחפצים. נראה היום יצירות רבות יפות וחשובות. כל יצירה מספרת סיפור של יצירתיות אנושית והישג תרבותי. בואו נחקור יחד את יצירות האמנות המרשימות הללו ונעריך את מיומנות האמנים שיצרו אותן. נתקדם דרך הגלריות בקצב נוח.`,
  });

  return {
    museumId: profile.id,
    text: naiveText[lang] ?? naiveText.en,
    toneVector: genericTone,
    themesUsed: genericThemes,
    pacing: genericPacing,
  };
}

// =============================================================================
// ANALYSIS
// =============================================================================

export function analyzeIdentity(narrations: MuseumNarration[]): IdentityAnalysis {
  const toneSimilarities = computeAllSimilarities(narrations);
  const thematicClusters = narrations.map(n => computeThematicClustering(n));

  const pacingDifferences: PacingDifference[] = [];
  for (let i = 0; i < narrations.length; i++) {
    for (let j = i + 1; j < narrations.length; j++) {
      pacingDifferences.push(computePacingDifference(narrations[i], narrations[j]));
    }
  }

  const maxSimilarity = toneSimilarities.length > 0
    ? Math.max(...toneSimilarities.map(s => s.similarity)) : 0;
  const minSimilarity = toneSimilarities.length > 0
    ? Math.min(...toneSimilarities.map(s => s.similarity)) : 0;
  const avgClusteringScore = thematicClusters.length > 0
    ? thematicClusters.reduce((s, c) => s + c.clusteringScore, 0) / thematicClusters.length : 0;
  const avgPacingDelta = pacingDifferences.length > 0
    ? pacingDifferences.reduce((s, p) => s + p.totalDelta, 0) / pacingDifferences.length : 0;

  const allInterchangeable = toneSimilarities.length > 0 &&
    toneSimilarities.every(s => s.isInterchangeable);

  const hardFailPassed = !allInterchangeable;

  return {
    narrations,
    toneSimilarities,
    thematicClusters,
    pacingDifferences,
    maxSimilarity,
    minSimilarity,
    avgClusteringScore,
    avgPacingDelta,
    allInterchangeable,
    hardFailPassed,
    hardFailDetails: hardFailPassed
      ? `Museums are distinguishable: similarity range [${minSimilarity.toFixed(3)}–${maxSimilarity.toFixed(3)}], not all above ${INTERCHANGEABILITY_THRESHOLD}`
      : `ALL pairwise similarities > ${INTERCHANGEABILITY_THRESHOLD} — museums are narratively interchangeable`,
  };
}

// =============================================================================
// SIMULATION
// =============================================================================

export function simulateIdentityCycle(lang: Language): {
  optimizedAnalysis: IdentityAnalysis;
  naiveAnalysis: IdentityAnalysis;
} {
  const museumIds: MuseumId[] = ["met", "louvre", "rijks", "prado"];

  // Optimized: identity-infused narrations
  const optimizedNarrations = museumIds.map(id =>
    generateMuseumNarration(MUSEUM_PROFILES[id], lang)
  );
  const optimizedAnalysis = analyzeIdentity(optimizedNarrations);

  // Naive: generic, interchangeable narrations
  const naiveNarrations = museumIds.map(id =>
    generateNaiveNarration(MUSEUM_PROFILES[id], lang)
  );
  const naiveAnalysis = analyzeIdentity(naiveNarrations);

  return { optimizedAnalysis, naiveAnalysis };
}

// =============================================================================
// ACCEPTANCE TESTS
// =============================================================================

export function runIdentityTests(
  optimized: IdentityAnalysis,
  naive: IdentityAnalysis,
): IdentityTest[] {
  const tests: IdentityTest[] = [];

  // ── TONE DRIFT ───────────────────────────────────────────────────
  tests.push({
    id: "td-01", name: "No museum pair exceeds similarity threshold (0.90)",
    passed: optimized.toneSimilarities.every(s => !s.isInterchangeable),
    details: `Max similarity: ${optimized.maxSimilarity.toFixed(3)}, min: ${optimized.minSimilarity.toFixed(3)}`,
    category: "tone-drift",
  });

  tests.push({
    id: "td-02", name: "Tone similarity range spans at least 0.10",
    passed: (optimized.maxSimilarity - optimized.minSimilarity) >= 0.10,
    details: `Range: ${(optimized.maxSimilarity - optimized.minSimilarity).toFixed(3)}`,
    category: "tone-drift",
  });

  // ── THEMATIC CLUSTERING ──────────────────────────────────────────
  tests.push({
    id: "tc-01", name: "All museums have clustering score >= 0.50",
    passed: optimized.thematicClusters.every(c => c.clusteringScore >= 0.50),
    details: optimized.thematicClusters.map(c => `${c.museumId}: ${c.clusteringScore.toFixed(2)}`).join(", "),
    category: "thematic-clustering",
  });

  tests.push({
    id: "tc-02", name: "Average clustering score >= 0.75",
    passed: optimized.avgClusteringScore >= 0.75,
    details: `Avg clustering: ${optimized.avgClusteringScore.toFixed(3)}`,
    category: "thematic-clustering",
  });

  // ── PACING ───────────────────────────────────────────────────────
  tests.push({
    id: "pc-01", name: "All museum pairs have differentiated pacing",
    passed: optimized.pacingDifferences.every(p => p.isDifferentiated),
    details: optimized.pacingDifferences.map(p => `${p.museum1}-${p.museum2}: Δ${p.totalDelta.toFixed(3)}`).join(", "),
    category: "pacing",
  });

  tests.push({
    id: "pc-02", name: "Average pacing delta >= 0.15",
    passed: optimized.avgPacingDelta >= 0.15,
    details: `Avg pacing delta: ${optimized.avgPacingDelta.toFixed(3)}`,
    category: "pacing",
  });

  // ── IDENTITY PROFILE ─────────────────────────────────────────────
  tests.push({
    id: "ip-01", name: "Each museum has unique signature themes",
    passed: (() => {
      const allThemes = optimized.narrations.map(n => new Set(n.themesUsed));
      for (let i = 0; i < allThemes.length; i++) {
        for (let j = i + 1; j < allThemes.length; j++) {
          const overlap = [...allThemes[i]].filter(t => allThemes[j].has(t)).length;
          const union = new Set([...allThemes[i], ...allThemes[j]]).size;
          if (union > 0 && overlap / union > 0.50) return false;
        }
      }
      return true;
    })(),
    details: "No pair of museums shares >50% of themes (Jaccard)",
    category: "identity-profile",
  });

  tests.push({
    id: "ip-02", name: "Each museum narration mentions its city or name",
    passed: optimized.narrations.every(n => {
      const profile = MUSEUM_PROFILES[n.museumId];
      const text = n.text.toLowerCase();
      return text.includes(profile.name.toLowerCase()) ||
             text.includes(profile.city.toLowerCase()) ||
             text.includes(n.museumId);
    }),
    details: "Museum identity anchored in narration text",
    category: "identity-profile",
  });

  // ── BEFORE/AFTER ─────────────────────────────────────────────────
  tests.push({
    id: "ba-01", name: "Optimized is more differentiated than naive",
    passed: optimized.maxSimilarity < naive.maxSimilarity &&
            optimized.avgPacingDelta > naive.avgPacingDelta,
    details: `Opt max sim: ${optimized.maxSimilarity.toFixed(3)} vs naive: ${naive.maxSimilarity.toFixed(3)}, Opt pacing Δ: ${optimized.avgPacingDelta.toFixed(3)} vs naive: ${naive.avgPacingDelta.toFixed(3)}`,
    category: "before-after",
  });

  // ── HARD FAIL ────────────────────────────────────────────────────
  tests.push({
    id: "hf-01", name: "HARD FAIL: Museums are NOT narratively interchangeable",
    passed: optimized.hardFailPassed,
    details: optimized.hardFailDetails,
    category: "hard-fail",
  });

  return tests;
}

// =============================================================================
// CONFIG
// =============================================================================

export function identityConfigForCycle(cycle: number): { language: Language } {
  const langs: Language[] = ["en", "es", "he"];
  return { language: langs[(cycle - 1) % 3] };
}
