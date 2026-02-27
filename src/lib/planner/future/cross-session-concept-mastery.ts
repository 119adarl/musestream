/**
 * =============================================================================
 * CROSS-SESSION CONCEPT MASTERY
 * =============================================================================
 *
 * Agent S19: Tracks per-concept mastery across repeat visitor sessions,
 * adaptively scaling explanations from full introductions to familiar
 * shorthand. Prevents re-explaining fully mastered concepts identically.
 *
 * MASTERY INDEX (0–1):
 *
 *   Each concept (e.g., chiaroscuro, patronage, iconography) accumulates
 *   a mastery score based on:
 *     - Number of prior exposures across tours
 *     - Whether the visitor asked follow-up questions about it
 *     - Whether the visitor lingered at stops featuring this concept
 *     - Recency decay (older exposures fade)
 *
 * ADAPTIVE EXPLANATION SCALING:
 *
 *   0.0 – 0.3  →  FULL explanation (introduce from scratch)
 *   0.3 – 0.7  →  ABBREVIATED (remind, then go deeper)
 *   0.7 – 1.0  →  FAMILIAR (assume knowledge, add nuance only)
 *
 * HARD FAIL:
 *   Re-explaining a fully mastered concept (≥0.7) with a full explanation
 *   that is identical or near-identical to a previous full explanation.
 *
 * =============================================================================
 */

import type { Language, FullLanguageRecord } from "../../i18n/languages";
import { langRecord, getLocalizedTemplate, langRecordMap } from "../../i18n/languages";

// =============================================================================
// TYPES
// =============================================================================

export type ExplanationTier = "full" | "abbreviated" | "familiar";

export interface ConceptExposure {
  concept: string;
  tourIndex: number;
  /** Whether the visitor asked a follow-up about this concept */
  followUpAsked: boolean;
  /** Whether the visitor lingered at a stop featuring this concept */
  lingered: boolean;
  /** Explanation tier used at this exposure */
  tierUsed: ExplanationTier;
  /** The explanation text given */
  explanationText: string;
}

export interface ConceptMasteryEntry {
  concept: string;
  /** Mastery index 0–1 */
  mastery: number;
  /** Total exposures across all tours */
  totalExposures: number;
  /** Follow-up questions asked about this concept */
  followUpCount: number;
  /** Times the visitor lingered at stops with this concept */
  lingerCount: number;
  /** Current explanation tier */
  currentTier: ExplanationTier;
  /** History of all exposures */
  exposures: ConceptExposure[];
}

export interface VisitorConceptProfile {
  visitorId: string;
  /** All concept mastery entries */
  concepts: Map<string, ConceptMasteryEntry>;
  /** Total tours completed */
  totalTours: number;
}

export interface AdaptedExplanation {
  concept: string;
  tier: ExplanationTier;
  mastery: number;
  explanationText: string;
  /** Whether this is a re-explanation violation (full tier on mastered concept) */
  isViolation: boolean;
  violationReason?: string;
}

export interface ReExplanationViolation {
  concept: string;
  mastery: number;
  tierUsed: ExplanationTier;
  currentExplanation: string;
  previousExplanation: string;
  similarity: number;
  reason: string;
}

export interface TourConceptAnalysis {
  tourIndex: number;
  conceptsIntroduced: number;
  conceptsAbbreviated: number;
  conceptsFamiliar: number;
  violations: ReExplanationViolation[];
  avgMastery: number;
  adaptations: AdaptedExplanation[];
}

export interface CrossSessionAnalysis {
  totalTours: number;
  totalConcepts: number;
  avgMasteryByTour: number[];
  violationsByTour: number[];
  totalViolations: number;
  tourAnalyses: TourConceptAnalysis[];
  hardFailPassed: boolean;
  hardFailDetails: string;
}

export interface ConceptMasteryTest {
  id: string;
  name: string;
  passed: boolean;
  details: string;
  category: "mastery-tracking" | "adaptive-scaling" | "follow-up-boost" | "tier-progression" | "re-explanation" | "before-after" | "hard-fail";
}

// =============================================================================
// MASTERY COMPUTATION
// =============================================================================

const MASTERY_WEIGHTS = {
  baseExposure: 0.20,      // Each exposure adds this base
  followUpBoost: 0.15,     // Each follow-up question adds this
  lingerBoost: 0.08,       // Each linger event adds this
  recencyDecayRate: 0.85,  // Multiply oldest exposures by this per tour
  maxMastery: 1.0,
};

const TIER_THRESHOLDS = {
  full: { min: 0, max: 0.3 },
  abbreviated: { min: 0.3, max: 0.7 },
  familiar: { min: 0.7, max: 1.0 },
};

export function computeMastery(entry: ConceptMasteryEntry, currentTourIndex: number): number {
  if (entry.exposures.length === 0) return 0;

  let mastery = 0;

  for (const exposure of entry.exposures) {
    const tourAge = currentTourIndex - exposure.tourIndex;
    const decayFactor = Math.pow(MASTERY_WEIGHTS.recencyDecayRate, tourAge);

    let exposureValue = MASTERY_WEIGHTS.baseExposure;
    if (exposure.followUpAsked) exposureValue += MASTERY_WEIGHTS.followUpBoost;
    if (exposure.lingered) exposureValue += MASTERY_WEIGHTS.lingerBoost;

    mastery += exposureValue * decayFactor;
  }

  return Math.min(MASTERY_WEIGHTS.maxMastery, Math.round(mastery * 1000) / 1000);
}

export function determineTier(mastery: number): ExplanationTier {
  if (mastery < TIER_THRESHOLDS.abbreviated.min) return "full";
  if (mastery < TIER_THRESHOLDS.familiar.min) return "abbreviated";
  return "familiar";
}

// =============================================================================
// CONCEPT EXPLANATION TEMPLATES
// =============================================================================

const FULL_EXPLANATIONS: Record<string, FullLanguageRecord<string>> = langRecordMap({
  chiaroscuro: langRecord({
    en: "Chiaroscuro is a technique using strong contrasts between light and dark to create a sense of volume and three-dimensionality. Pioneered in the Renaissance, it became a defining feature of Baroque painting.",
    es: "El claroscuro es una técnica que utiliza fuertes contrastes entre luz y oscuridad para crear una sensación de volumen y tridimensionalidad. Fue pionera en el Renacimiento.",
    he: "קיארוסקורו היא טכניקה המשתמשת בניגודים חזקים בין אור וחושך ליצירת תחושת נפח ותלת-ממדיות. היא פותחה ברנסנס.",
  }),
  patronage: langRecord({
    en: "Patronage was the system by which wealthy individuals, families, or institutions commissioned artworks. The Medici, the Church, and European courts drove centuries of artistic production through this economic model.",
    es: "El mecenazgo fue el sistema por el cual individuos adinerados, familias o instituciones encargaban obras de arte. Los Médici, la Iglesia y las cortes europeas impulsaron siglos de producción artística.",
    he: "פטרונות הייתה המערכת שבה אנשים עשירים, משפחות או מוסדות הזמינו יצירות אמנות. משפחת מדיצ'י, הכנסייה והחצרות האירופיות הניעו מאות שנים של יצירה.",
  }),
  iconography: langRecord({
    en: "Iconography is the study of visual symbols and imagery in art. A skull might represent mortality, a lily purity, a dog fidelity. Understanding these codes unlocks layers of meaning invisible to the casual observer.",
    es: "La iconografía es el estudio de los símbolos visuales e imágenes en el arte. Una calavera puede representar la mortalidad, un lirio la pureza. Comprender estos códigos revela capas de significado.",
    he: "איקונוגרפיה היא חקר הסמלים החזותיים והדימויים באמנות. גולגולת עשויה לייצג תמותה, שושנה טוהר. הבנת הקודים הללו חושפת שכבות משמעות.",
  }),
  perspective: langRecord({
    en: "Linear perspective is a mathematical system for creating the illusion of depth on a flat surface. Developed in 15th-century Florence by Brunelleschi and codified by Alberti, it revolutionized Western painting.",
    es: "La perspectiva lineal es un sistema matemático para crear la ilusión de profundidad en una superficie plana. Desarrollada en la Florencia del siglo XV por Brunelleschi y codificada por Alberti.",
    he: "פרספקטיבה ליניארית היא מערכת מתמטית ליצירת אשליית עומק על משטח שטוח. פותחה בפירנצה של המאה ה-15 על ידי ברונלסקי.",
  }),
  impasto: langRecord({
    en: "Impasto is the technique of applying paint thickly so that brushstrokes and palette knife marks are visible. It creates texture, catches light, and gives paintings a sculptural quality.",
    es: "El empaste es la técnica de aplicar pintura de forma espesa para que las pinceladas y marcas de espátula sean visibles. Crea textura y da a las pinturas una cualidad escultórica.",
    he: "אימפסטו היא טכניקה של מריחת צבע בשכבות עבות כך שמשיחות המכחול נראות. היא יוצרת מרקם ונותנת לציורים איכות פיסולית.",
  }),
  sfumato: langRecord({
    en: "Sfumato, meaning 'vanished like smoke,' is Leonardo da Vinci's technique of blending colors and tones so subtly that there are no visible lines or borders. The Mona Lisa's enigmatic smile is the most famous example.",
    es: "El sfumato, que significa 'desvanecido como humo,' es la técnica de Leonardo da Vinci de mezclar colores y tonos de forma tan sutil que no hay líneas ni bordes visibles.",
    he: "ספומטו, שמשמעותו 'נעלם כמו עשן,' היא טכניקת של לאונרדו דה וינצ'י לשילוב צבעים וגוונים בעדינות כזו שאין קווים או גבולות נראים.",
  }),
  fresco: langRecord({
    en: "Fresco is a mural painting technique where pigment is applied to wet plaster. As the plaster dries, the color becomes part of the wall itself. Michelangelo's Sistine Chapel ceiling is the supreme example.",
    es: "El fresco es una técnica de pintura mural donde el pigmento se aplica sobre yeso húmedo. A medida que el yeso se seca, el color se convierte en parte de la pared misma.",
    he: "פרסקו היא טכניקת ציור קיר שבה הפיגמנט מוחל על טיח רטוב. כשהטיח מתייבש, הצבע הופך לחלק מהקיר עצמו.",
  }),
  tenebrism: langRecord({
    en: "Tenebrism is an extreme form of chiaroscuro where most of the composition is in deep shadow, with dramatic spotlighting on key figures. Caravaggio perfected this technique, influencing generations of painters.",
    es: "El tenebrismo es una forma extrema de claroscuro donde la mayor parte de la composición está en sombra profunda, con iluminación dramática sobre las figuras clave.",
    he: "טנבריזם הוא צורה קיצונית של קיארוסקורו שבה רוב הקומפוזיציה בצל עמוק, עם תאורה דרמטית על דמויות מפתח. קאראוואג'ו שיכלל טכניקה זו.",
  }),
});

const ABBREVIATED_TEMPLATES: FullLanguageRecord<(concept: string) => string> = langRecord({
  en: (c) => `You've seen ${c} before — here, notice how it's used differently.`,
  es: (c) => `Ya conoces el ${c} — aquí, observa cómo se usa de manera diferente.`,
  he: (c) => `כבר נתקלת ב${c} — כאן, שימו לב כיצד הוא משמש אחרת.`,
});

const ABBREVIATED_DEEPER: FullLanguageRecord<(concept: string) => string> = langRecord({
  en: (c) => `Building on your understanding of ${c}, let's look at how this artist pushes the technique further.`,
  es: (c) => `Ampliando tu comprensión del ${c}, veamos cómo este artista lleva la técnica más allá.`,
  he: (c) => `בהרחבת ההבנה שלך ב${c}, בואו נראה כיצד האמן מרחיק טכניקה זו.`,
});

const FAMILIAR_TEMPLATES: FullLanguageRecord<(concept: string) => string> = langRecord({
  en: (c) => `The ${c} here is worth a second look — compare this with what you've seen before.`,
  es: (c) => `El ${c} aquí merece una segunda mirada — compáralo con lo que has visto antes.`,
  he: (c) => `ה${c} כאן שווה מבט נוסף — השוו עם מה שראיתם קודם.`,
});

const FAMILIAR_NUANCE: FullLanguageRecord<(concept: string) => string> = langRecord({
  en: (c) => `As someone familiar with ${c}, you'll notice this artist subverts the convention — look at how the rules are broken.`,
  es: (c) => `Como alguien familiarizado con el ${c}, notarás que este artista subvierte la convención.`,
  he: (c) => `כמי שמכיר ${c}, תשימו לב שהאמן כאן חורג מהמוסכמות — ראו כיצד הכללים נשברים.`,
});

// =============================================================================
// EXPLANATION GENERATION
// =============================================================================

export function generateExplanation(
  concept: string,
  tier: ExplanationTier,
  tourIndex: number,
  lang: Language = "en",
): string {
  const conceptKey = concept.toLowerCase();

  switch (tier) {
    case "full": {
      const fullExpl = FULL_EXPLANATIONS[conceptKey];
      return fullExpl?.[lang] ?? fullExpl?.en ?? `${concept} is an important concept in art history that influences how we understand this work.`;
    }
    case "abbreviated": {
      // Alternate between reminder and deeper templates
      const template = tourIndex % 2 === 0
        ? ABBREVIATED_TEMPLATES[lang] ?? ABBREVIATED_TEMPLATES.en
        : ABBREVIATED_DEEPER[lang] ?? ABBREVIATED_DEEPER.en;
      return template(concept);
    }
    case "familiar": {
      // Alternate between comparison and nuance templates
      const template = tourIndex % 2 === 0
        ? FAMILIAR_TEMPLATES[lang] ?? FAMILIAR_TEMPLATES.en
        : FAMILIAR_NUANCE[lang] ?? FAMILIAR_NUANCE.en;
      return template(concept);
    }
  }
}

// =============================================================================
// RE-EXPLANATION VIOLATION DETECTION
// =============================================================================

function textSimilarity(a: string, b: string): number {
  const aWords = new Set(a.toLowerCase().split(/\s+/));
  const bWords = new Set(b.toLowerCase().split(/\s+/));
  const intersection = [...aWords].filter(w => bWords.has(w)).length;
  const union = new Set([...aWords, ...bWords]).size;
  return union > 0 ? intersection / union : 0;
}

export function detectReExplanationViolation(
  concept: string,
  mastery: number,
  tier: ExplanationTier,
  currentExplanation: string,
  previousExplanations: string[],
): ReExplanationViolation | null {
  // Hard Fail condition: mastery >= 0.7 AND tier === "full" AND explanation
  // is identical or near-identical to a previous full explanation
  if (mastery < 0.7) return null;

  if (tier === "full") {
    // ANY full explanation of a mastered concept is a violation
    for (const prev of previousExplanations) {
      const similarity = textSimilarity(currentExplanation, prev);
      if (similarity > 0.3) {
        return {
          concept,
          mastery,
          tierUsed: tier,
          currentExplanation,
          previousExplanation: prev,
          similarity,
          reason: `Fully mastered concept (${mastery.toFixed(2)}) re-explained with full tier — similarity ${(similarity * 100).toFixed(0)}% to previous explanation`,
        };
      }
    }
    // Even without similarity, a full re-explanation of a mastered concept is wrong
    return {
      concept,
      mastery,
      tierUsed: tier,
      currentExplanation,
      previousExplanation: previousExplanations[0] ?? "",
      similarity: 0,
      reason: `Fully mastered concept (${mastery.toFixed(2)}) should not receive full explanation tier`,
    };
  }

  return null;
}

// =============================================================================
// VISITOR PROFILE MANAGEMENT
// =============================================================================

export function createVisitorProfile(visitorId: string): VisitorConceptProfile {
  return {
    visitorId,
    concepts: new Map(),
    totalTours: 0,
  };
}

export function recordExposure(
  profile: VisitorConceptProfile,
  concept: string,
  tourIndex: number,
  tier: ExplanationTier,
  explanationText: string,
  followUpAsked: boolean = false,
  lingered: boolean = false,
): void {
  const key = concept.toLowerCase();
  let entry = profile.concepts.get(key);

  if (!entry) {
    entry = {
      concept,
      mastery: 0,
      totalExposures: 0,
      followUpCount: 0,
      lingerCount: 0,
      currentTier: "full",
      exposures: [],
    };
    profile.concepts.set(key, entry);
  }

  entry.totalExposures++;
  if (followUpAsked) entry.followUpCount++;
  if (lingered) entry.lingerCount++;

  entry.exposures.push({
    concept,
    tourIndex,
    followUpAsked,
    lingered,
    tierUsed: tier,
    explanationText,
  });

  // Recompute mastery
  entry.mastery = computeMastery(entry, tourIndex);
  entry.currentTier = determineTier(entry.mastery);
}

// =============================================================================
// ADAPTIVE TOUR PROCESSING
// =============================================================================

export function processConceptForTour(
  profile: VisitorConceptProfile,
  concept: string,
  tourIndex: number,
  lang: Language,
  followUpAsked: boolean = false,
  lingered: boolean = false,
): AdaptedExplanation {
  const key = concept.toLowerCase();
  const entry = profile.concepts.get(key);
  const mastery = entry ? computeMastery(entry, tourIndex) : 0;
  const tier = determineTier(mastery);

  const explanationText = generateExplanation(concept, tier, tourIndex, lang);

  // Check for re-explanation violation
  const previousFullExplanations = entry
    ? entry.exposures
        .filter(e => e.tierUsed === "full")
        .map(e => e.explanationText)
    : [];

  const violation = detectReExplanationViolation(
    concept, mastery, tier, explanationText, previousFullExplanations,
  );

  // Record this exposure
  recordExposure(profile, concept, tourIndex, tier, explanationText, followUpAsked, lingered);

  return {
    concept,
    tier,
    mastery,
    explanationText,
    isViolation: violation !== null,
    violationReason: violation?.reason,
  };
}

// =============================================================================
// TOUR ANALYSIS
// =============================================================================

export function analyzeTourConcepts(adaptations: AdaptedExplanation[], tourIndex: number): TourConceptAnalysis {
  const violations: ReExplanationViolation[] = [];
  for (const a of adaptations) {
    if (a.isViolation) {
      violations.push({
        concept: a.concept,
        mastery: a.mastery,
        tierUsed: a.tier,
        currentExplanation: a.explanationText,
        previousExplanation: "",
        similarity: 0,
        reason: a.violationReason ?? "Re-explanation violation",
      });
    }
  }

  return {
    tourIndex,
    conceptsIntroduced: adaptations.filter(a => a.tier === "full").length,
    conceptsAbbreviated: adaptations.filter(a => a.tier === "abbreviated").length,
    conceptsFamiliar: adaptations.filter(a => a.tier === "familiar").length,
    violations,
    avgMastery: adaptations.length > 0
      ? Math.round(adaptations.reduce((s, a) => s + a.mastery, 0) / adaptations.length * 1000) / 1000
      : 0,
    adaptations,
  };
}

// =============================================================================
// SIMULATION — MULTI-TOUR VISITOR JOURNEY
// =============================================================================

const CONCEPT_POOL = ["chiaroscuro", "patronage", "iconography", "perspective", "impasto", "sfumato", "fresco", "tenebrism"];

const TOUR_CONCEPT_SCHEDULE: string[][] = [
  // Tour 0: First visit — all concepts are new
  ["chiaroscuro", "patronage", "iconography", "perspective"],
  // Tour 1: Second visit — some overlap, some new
  ["chiaroscuro", "impasto", "sfumato", "patronage"],
  // Tour 2: Third visit — more overlap, builds mastery
  ["chiaroscuro", "patronage", "perspective", "fresco"],
  // Tour 3: Fourth visit — familiar concepts + new
  ["iconography", "chiaroscuro", "tenebrism", "impasto"],
  // Tour 4: Fifth visit — many mastered concepts
  ["chiaroscuro", "patronage", "sfumato", "iconography"],
];

const FOLLOWUP_SCHEDULE: Record<number, string[]> = {
  0: [],                                    // First tour: no follow-ups
  1: ["chiaroscuro"],                       // Second tour: asked about chiaroscuro
  2: ["patronage", "chiaroscuro"],          // Third: asked about patronage and chiaroscuro
  3: ["chiaroscuro", "iconography"],        // Fourth: asked about chiaroscuro and iconography
  4: ["chiaroscuro"],                       // Fifth: asked about chiaroscuro
};

const LINGER_SCHEDULE: Record<number, string[]> = {
  0: ["iconography"],             // Lingered at iconography stop
  1: ["chiaroscuro", "impasto"],  // Lingered at chiaroscuro and impasto
  2: ["chiaroscuro"],             // Lingered at chiaroscuro
  3: ["chiaroscuro"],             // Still fascinated by chiaroscuro
  4: ["sfumato"],                 // Lingered at sfumato
};

export function simulateVisitorJourney(
  numTours: number,
  lang: Language,
): {
  profile: VisitorConceptProfile;
  tourAnalyses: TourConceptAnalysis[];
  crossSessionAnalysis: CrossSessionAnalysis;
} {
  const profile = createVisitorProfile("visitor-001");
  const tourAnalyses: TourConceptAnalysis[] = [];
  const avgMasteryByTour: number[] = [];
  const violationsByTour: number[] = [];

  for (let t = 0; t < numTours; t++) {
    const concepts = TOUR_CONCEPT_SCHEDULE[t % TOUR_CONCEPT_SCHEDULE.length];
    const followUps = new Set(FOLLOWUP_SCHEDULE[t % Object.keys(FOLLOWUP_SCHEDULE).length] ?? []);
    const lingers = new Set(LINGER_SCHEDULE[t % Object.keys(LINGER_SCHEDULE).length] ?? []);

    const adaptations: AdaptedExplanation[] = [];
    for (const concept of concepts) {
      const adapted = processConceptForTour(
        profile, concept, t, lang,
        followUps.has(concept.toLowerCase()),
        lingers.has(concept.toLowerCase()),
      );
      adaptations.push(adapted);
    }

    profile.totalTours = t + 1;
    const analysis = analyzeTourConcepts(adaptations, t);
    tourAnalyses.push(analysis);
    avgMasteryByTour.push(analysis.avgMastery);
    violationsByTour.push(analysis.violations.length);
  }

  const totalViolations = violationsByTour.reduce((s, v) => s + v, 0);
  const hardFailPassed = totalViolations === 0;

  return {
    profile,
    tourAnalyses,
    crossSessionAnalysis: {
      totalTours: numTours,
      totalConcepts: profile.concepts.size,
      avgMasteryByTour,
      violationsByTour,
      totalViolations,
      tourAnalyses,
      hardFailPassed,
      hardFailDetails: hardFailPassed
        ? `Zero re-explanation violations across ${numTours} tours`
        : `${totalViolations} re-explanation violation(s) detected`,
    },
  };
}

// =============================================================================
// NAIVE SIMULATION (no mastery tracking)
// =============================================================================

export function simulateNaiveJourney(
  numTours: number,
  lang: Language,
): CrossSessionAnalysis {
  const tourAnalyses: TourConceptAnalysis[] = [];
  const avgMasteryByTour: number[] = [];
  const violationsByTour: number[] = [];

  // Naive system: always gives full explanation regardless of prior exposure
  const seenConcepts = new Map<string, string[]>(); // concept → previous explanations

  for (let t = 0; t < numTours; t++) {
    const concepts = TOUR_CONCEPT_SCHEDULE[t % TOUR_CONCEPT_SCHEDULE.length];
    const adaptations: AdaptedExplanation[] = [];
    const violations: ReExplanationViolation[] = [];

    for (const concept of concepts) {
      const key = concept.toLowerCase();
      const fullText = generateExplanation(concept, "full", t, lang);
      const prevExplanations = seenConcepts.get(key) ?? [];
      const exposureCount = prevExplanations.length;

      // Naive system estimates mastery as if it were tracking
      const fakeMastery = Math.min(1, exposureCount * 0.25);

      // Always full explanation — check for violation
      const violation = detectReExplanationViolation(concept, fakeMastery, "full", fullText, prevExplanations);

      adaptations.push({
        concept,
        tier: "full",
        mastery: fakeMastery,
        explanationText: fullText,
        isViolation: violation !== null,
        violationReason: violation?.reason,
      });

      if (violation) violations.push(violation);

      if (!seenConcepts.has(key)) seenConcepts.set(key, []);
      seenConcepts.get(key)!.push(fullText);
    }

    tourAnalyses.push({
      tourIndex: t,
      conceptsIntroduced: adaptations.length,
      conceptsAbbreviated: 0,
      conceptsFamiliar: 0,
      violations,
      avgMastery: adaptations.length > 0
        ? Math.round(adaptations.reduce((s, a) => s + a.mastery, 0) / adaptations.length * 1000) / 1000
        : 0,
      adaptations,
    });

    avgMasteryByTour.push(tourAnalyses[t].avgMastery);
    violationsByTour.push(violations.length);
  }

  const totalViolations = violationsByTour.reduce((s, v) => s + v, 0);

  return {
    totalTours: numTours,
    totalConcepts: new Set(TOUR_CONCEPT_SCHEDULE.flat()).size,
    avgMasteryByTour,
    violationsByTour,
    totalViolations,
    tourAnalyses,
    hardFailPassed: totalViolations === 0,
    hardFailDetails: `${totalViolations} re-explanation violations in naive system`,
  };
}

// =============================================================================
// ACCEPTANCE TESTS
// =============================================================================

export function runConceptMasteryTests(
  analysis: CrossSessionAnalysis,
  naiveAnalysis: CrossSessionAnalysis,
  profile: VisitorConceptProfile,
): ConceptMasteryTest[] {
  const tests: ConceptMasteryTest[] = [];

  // ── MASTERY TRACKING ─────────────────────────────────────────────
  tests.push({
    id: "mt-01", name: "Mastery increases across tours",
    passed: analysis.avgMasteryByTour.length >= 3
      && analysis.avgMasteryByTour[analysis.avgMasteryByTour.length - 1] > analysis.avgMasteryByTour[0],
    details: `Tour 0: ${analysis.avgMasteryByTour[0]?.toFixed(3)}, Tour ${analysis.avgMasteryByTour.length - 1}: ${analysis.avgMasteryByTour[analysis.avgMasteryByTour.length - 1]?.toFixed(3)}`,
    category: "mastery-tracking",
  });
  tests.push({
    id: "mt-02", name: "Concepts accumulate over tours",
    passed: analysis.totalConcepts >= 6,
    details: `${analysis.totalConcepts} unique concepts tracked`,
    category: "mastery-tracking",
  });

  // ── ADAPTIVE SCALING ─────────────────────────────────────────────
  const lastTour = analysis.tourAnalyses[analysis.tourAnalyses.length - 1];
  const firstTour = analysis.tourAnalyses[0];
  tests.push({
    id: "as-01", name: "First tour uses full explanations",
    passed: firstTour.conceptsIntroduced > 0 && firstTour.conceptsAbbreviated === 0 && firstTour.conceptsFamiliar === 0,
    details: `Tour 0: ${firstTour.conceptsIntroduced} full, ${firstTour.conceptsAbbreviated} abbreviated, ${firstTour.conceptsFamiliar} familiar`,
    category: "adaptive-scaling",
  });
  tests.push({
    id: "as-02", name: "Later tours use abbreviated or familiar tiers",
    passed: lastTour.conceptsAbbreviated + lastTour.conceptsFamiliar > 0,
    details: `Tour ${lastTour.tourIndex}: ${lastTour.conceptsIntroduced} full, ${lastTour.conceptsAbbreviated} abbreviated, ${lastTour.conceptsFamiliar} familiar`,
    category: "adaptive-scaling",
  });

  // ── FOLLOW-UP BOOST ──────────────────────────────────────────────
  const chiaro = profile.concepts.get("chiaroscuro");
  const fres = profile.concepts.get("fresco");
  tests.push({
    id: "fb-01", name: "Follow-up questions boost mastery faster",
    passed: chiaro !== undefined && fres !== undefined && chiaro.mastery > fres.mastery,
    details: `Chiaroscuro (many follow-ups): ${chiaro?.mastery.toFixed(3)}, Fresco (no follow-ups): ${fres?.mastery.toFixed(3)}`,
    category: "follow-up-boost",
  });

  // ── TIER PROGRESSION ─────────────────────────────────────────────
  tests.push({
    id: "tp-01", name: "Tier progresses from full → abbreviated → familiar",
    passed: analysis.tourAnalyses.some(t => t.conceptsAbbreviated > 0)
      && analysis.tourAnalyses.some(t => t.conceptsFamiliar > 0),
    details: `Abbreviated tours: ${analysis.tourAnalyses.filter(t => t.conceptsAbbreviated > 0).length}, Familiar tours: ${analysis.tourAnalyses.filter(t => t.conceptsFamiliar > 0).length}`,
    category: "tier-progression",
  });

  // ── RE-EXPLANATION ───────────────────────────────────────────────
  tests.push({
    id: "re-01", name: "Zero re-explanation violations in optimized system",
    passed: analysis.totalViolations === 0,
    details: `${analysis.totalViolations} violations in optimized vs ${naiveAnalysis.totalViolations} in naive`,
    category: "re-explanation",
  });

  // ── BEFORE/AFTER ─────────────────────────────────────────────────
  tests.push({
    id: "ba-01", name: "Optimized has fewer violations than naive",
    passed: analysis.totalViolations < naiveAnalysis.totalViolations,
    details: `Optimized: ${analysis.totalViolations}, Naive: ${naiveAnalysis.totalViolations}`,
    category: "before-after",
  });

  // ── HARD FAIL ────────────────────────────────────────────────────
  tests.push({
    id: "hf-01", name: "HARD FAIL: No re-explaining fully mastered concepts",
    passed: analysis.hardFailPassed,
    details: analysis.hardFailDetails,
    category: "hard-fail",
  });

  return tests;
}

// =============================================================================
// CONFIG
// =============================================================================

export function conceptMasteryConfigForCycle(cycle: number): { numTours: number; language: Language } {
  const langs: Language[] = ["en", "es", "he"];
  // 4-5 tours per visitor (3+ required, minimum 4 to reach familiar tier)
  const numTours = 4 + (cycle % 2);
  return { numTours, language: langs[(cycle - 1) % 3] };
}
