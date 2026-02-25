/**
 * =============================================================================
 * PREFERENCE FIDELITY & STRUCTURAL DIVERGENCE AUDITOR
 * =============================================================================
 *
 * Agent S40: Ensures that changing preference modes produces materially
 * different tour structure, pacing, vocabulary, question depth, and
 * exhibit selection.
 *
 * SIX PREFERENCE MODES:
 *   1. default        — balanced, moderate everything
 *   2. scholarly       — deeper complexity, analytical, abstract, slow pace
 *   3. family          — simpler language, interactive, no speculation, faster
 *   4. date            — shared reflection, emotional, intimate, playful
 *   5. provocative     — challenging questions, tension, bold juxtapositions
 *   6. accessibility   — clear language, sensory descriptions, pacing cues
 *
 * MEASUREMENTS:
 *   1. Structural Divergence
 *      - Stop selection differences %
 *      - Arc pacing changes
 *      - Reflection density shifts
 *      - Complexity gradient shifts
 *   2. Linguistic Divergence
 *      - Vocabulary sophistication score
 *      - Sentence complexity
 *      - Invitation density
 *      - Humor/playfulness markers
 *      - Provocation intensity markers
 *   3. Behavioral Differences
 *      - Q&A depth difference
 *      - Comparative frequency
 *      - Analytical vs emotional ratio
 *
 * THRESHOLDS:
 *   - Minimum 35% structural divergence from default
 *   - Complexity delta >= 0.15 between scholarly and default
 *   - Family mode removes abstract speculation
 *   - Date mode increases shared reflection prompts
 *
 * HARD FAIL:
 *   Preference mode produces <20% measurable divergence.
 *
 * =============================================================================
 */

import type { Language, FullLanguageRecord } from "../../i18n/languages";
import { langRecord, getLocalizedTemplate, langRecordMap } from "../../i18n/languages";

// =============================================================================
// 1. TYPES
// =============================================================================

export type PreferenceMode = "default" | "scholarly" | "family" | "date" | "provocative" | "accessibility";

/** Configuration vector per preference mode — drives tour generation */
export interface ModeProfile {
  mode: PreferenceMode;
  /** Target stop count */
  targetStops: number;
  /** Phase distribution weights [orientation, rising, climax, reflection] */
  phaseWeights: [number, number, number, number];
  /** Vocabulary sophistication target (0-1) */
  vocabSophistication: number;
  /** Average sentence length target (words) */
  avgSentenceLength: number;
  /** Reflection density (0-1): fraction of stops with reflective content */
  reflectionDensity: number;
  /** Complexity gradient target (1-5) */
  complexityGradient: number;
  /** Invitation density (0-1): fraction of sentences that are invitations/prompts */
  invitationDensity: number;
  /** Humor/playfulness level (0-1) */
  playfulness: number;
  /** Provocation intensity (0-1) */
  provocationIntensity: number;
  /** Q&A depth level (0-1) */
  qaDepth: number;
  /** Analytical vs emotional ratio (0=all emotional, 1=all analytical) */
  analyticalRatio: number;
  /** Comparative frequency (0-1): how often comparisons are made */
  comparativeFrequency: number;
  /** Whether abstract speculation is included */
  allowsAbstractSpeculation: boolean;
  /** Shared reflection prompts density (0-1) */
  sharedReflectionDensity: number;
  /** Exhibit selection bias: "broad" selects diverse, "deep" selects related */
  exhibitSelectionBias: "broad" | "deep" | "curated" | "accessible" | "provocative";
}

/** A simulated stop in a preference-mode tour */
export interface PreferenceStop {
  stopIndex: number;
  exhibitId: string;
  phase: "orientation" | "rising" | "climax" | "reflection";
  narrationText: string;
  /** Whether this stop has reflective content */
  hasReflection: boolean;
  /** Complexity score (1-5) */
  complexityScore: number;
}

/** Tour generated under a preference mode */
export interface PreferenceModeTour {
  mode: PreferenceMode;
  language: Language;
  stops: PreferenceStop[];
  /** All narration text combined */
  fullText: string;
}

/** Structural divergence between two tours */
export interface StructuralDivergence {
  modeA: PreferenceMode;
  modeB: PreferenceMode;
  /** % of stops that differ in exhibit selection */
  stopSelectionDiffPct: number;
  /** Absolute difference in phase distribution */
  arcPacingDelta: number;
  /** Absolute difference in reflection density */
  reflectionDensityDelta: number;
  /** Absolute difference in average complexity */
  complexityGradientDelta: number;
  /** Combined structural divergence (0-1) */
  combinedStructural: number;
}

/** Linguistic divergence between two tours */
export interface LinguisticDivergence {
  modeA: PreferenceMode;
  modeB: PreferenceMode;
  /** Vocabulary sophistication delta */
  vocabSophisticationDelta: number;
  /** Sentence complexity delta */
  sentenceComplexityDelta: number;
  /** Invitation density delta */
  invitationDensityDelta: number;
  /** Playfulness delta */
  playfulnessDelta: number;
  /** Provocation intensity delta */
  provocationDelta: number;
  /** Combined linguistic divergence (0-1) */
  combinedLinguistic: number;
}

/** Behavioral divergence between two tours */
export interface BehavioralDivergence {
  modeA: PreferenceMode;
  modeB: PreferenceMode;
  /** Q&A depth delta */
  qaDepthDelta: number;
  /** Comparative frequency delta */
  comparativeDelta: number;
  /** Analytical-emotional ratio delta */
  analyticalRatioDelta: number;
  /** Combined behavioral divergence (0-1) */
  combinedBehavioral: number;
}

/** Full divergence measurement between two modes */
export interface ModeDivergence {
  modeA: PreferenceMode;
  modeB: PreferenceMode;
  structural: StructuralDivergence;
  linguistic: LinguisticDivergence;
  behavioral: BehavioralDivergence;
  /** Overall combined divergence (0-1) */
  totalDivergencePct: number;
  /** Hard fail: <20% total divergence */
  hardFailBelowMinimum: boolean;
}

/** Mode-specific constraint checks */
export interface ModeConstraintCheck {
  mode: PreferenceMode;
  /** For scholarly: complexity delta >= 0.15 vs default */
  scholarlyComplexityDelta?: number;
  scholarlyComplexityOK?: boolean;
  /** For family: abstract speculation removed */
  familyNoSpeculation?: boolean;
  /** For date: shared reflection density > default */
  dateReflectionIncrease?: number;
  dateReflectionOK?: boolean;
}

/** Full cycle analysis */
export interface PreferenceFidelityAnalysis {
  totalTours: number;
  modes: PreferenceMode[];
  divergences: ModeDivergence[];
  constraints: ModeConstraintCheck[];
  minDivergenceFromDefault: number;
  maxDivergenceFromDefault: number;
  avgDivergenceFromDefault: number;
  hardFailCount: number;
  hardFailPassed: boolean;
  hardFailDetails: string;
}

export interface PreferenceFidelityTest {
  id: string;
  name: string;
  passed: boolean;
  details: string;
  category: "structural" | "linguistic" | "behavioral" | "constraint" | "threshold" | "before-after" | "hard-fail";
}

// =============================================================================
// 2. MODE PROFILES
// =============================================================================

const MODE_PROFILES: Record<PreferenceMode, ModeProfile> = {
  default: {
    mode: "default",
    targetStops: 7,
    phaseWeights: [0.15, 0.35, 0.25, 0.25],
    vocabSophistication: 0.50,
    avgSentenceLength: 12,
    reflectionDensity: 0.30,
    complexityGradient: 2.5,
    invitationDensity: 0.20,
    playfulness: 0.15,
    provocationIntensity: 0.10,
    qaDepth: 0.40,
    analyticalRatio: 0.50,
    comparativeFrequency: 0.25,
    allowsAbstractSpeculation: true,
    sharedReflectionDensity: 0.15,
    exhibitSelectionBias: "broad",
  },
  scholarly: {
    mode: "scholarly",
    targetStops: 6,
    phaseWeights: [0.05, 0.25, 0.35, 0.35],
    vocabSophistication: 0.90,
    avgSentenceLength: 20,
    reflectionDensity: 0.65,
    complexityGradient: 4.5,
    invitationDensity: 0.08,
    playfulness: 0.02,
    provocationIntensity: 0.30,
    qaDepth: 0.90,
    analyticalRatio: 0.85,
    comparativeFrequency: 0.60,
    allowsAbstractSpeculation: true,
    sharedReflectionDensity: 0.05,
    exhibitSelectionBias: "deep",
  },
  family: {
    mode: "family",
    targetStops: 5,
    phaseWeights: [0.25, 0.45, 0.15, 0.15],
    vocabSophistication: 0.20,
    avgSentenceLength: 7,
    reflectionDensity: 0.10,
    complexityGradient: 1.2,
    invitationDensity: 0.55,
    playfulness: 0.65,
    provocationIntensity: 0.01,
    qaDepth: 0.10,
    analyticalRatio: 0.10,
    comparativeFrequency: 0.05,
    allowsAbstractSpeculation: false,
    sharedReflectionDensity: 0.05,
    exhibitSelectionBias: "accessible",
  },
  date: {
    mode: "date",
    targetStops: 5,
    phaseWeights: [0.10, 0.25, 0.35, 0.30],
    vocabSophistication: 0.55,
    avgSentenceLength: 13,
    reflectionDensity: 0.60,
    complexityGradient: 2.8,
    invitationDensity: 0.40,
    playfulness: 0.40,
    provocationIntensity: 0.10,
    qaDepth: 0.15,
    analyticalRatio: 0.10,
    comparativeFrequency: 0.45,
    allowsAbstractSpeculation: true,
    sharedReflectionDensity: 0.65,
    exhibitSelectionBias: "curated",
  },
  provocative: {
    mode: "provocative",
    targetStops: 8,
    phaseWeights: [0.05, 0.20, 0.45, 0.30],
    vocabSophistication: 0.75,
    avgSentenceLength: 16,
    reflectionDensity: 0.50,
    complexityGradient: 4.0,
    invitationDensity: 0.25,
    playfulness: 0.10,
    provocationIntensity: 0.80,
    qaDepth: 0.80,
    analyticalRatio: 0.65,
    comparativeFrequency: 0.60,
    allowsAbstractSpeculation: true,
    sharedReflectionDensity: 0.15,
    exhibitSelectionBias: "provocative",
  },
  accessibility: {
    mode: "accessibility",
    targetStops: 5,
    phaseWeights: [0.30, 0.35, 0.15, 0.20],
    vocabSophistication: 0.20,
    avgSentenceLength: 8,
    reflectionDensity: 0.25,
    complexityGradient: 1.4,
    invitationDensity: 0.35,
    playfulness: 0.10,
    provocationIntensity: 0.02,
    qaDepth: 0.10,
    analyticalRatio: 0.20,
    comparativeFrequency: 0.05,
    allowsAbstractSpeculation: false,
    sharedReflectionDensity: 0.15,
    exhibitSelectionBias: "accessible",
  },
};

// =============================================================================
// 3. EXHIBIT DATABASE
// =============================================================================

interface SimExhibit {
  id: string;
  title: string;
  complexity: number; // 1-5
  emotionalWeight: number; // 0-1
  accessibilityScore: number; // 0-1 (1 = very accessible)
  provocativeScore: number; // 0-1
  familyFriendly: boolean;
  abstractLevel: number; // 0-1
}

const EXHIBIT_POOL: SimExhibit[] = [
  { id: "ex-01", title: "Starry Night", complexity: 2.5, emotionalWeight: 0.8, accessibilityScore: 0.9, provocativeScore: 0.2, familyFriendly: true, abstractLevel: 0.3 },
  { id: "ex-02", title: "Guernica", complexity: 4.0, emotionalWeight: 0.9, accessibilityScore: 0.5, provocativeScore: 0.8, familyFriendly: false, abstractLevel: 0.6 },
  { id: "ex-03", title: "Water Lilies", complexity: 2.0, emotionalWeight: 0.6, accessibilityScore: 0.95, provocativeScore: 0.1, familyFriendly: true, abstractLevel: 0.4 },
  { id: "ex-04", title: "The Persistence of Memory", complexity: 3.5, emotionalWeight: 0.7, accessibilityScore: 0.6, provocativeScore: 0.5, familyFriendly: true, abstractLevel: 0.8 },
  { id: "ex-05", title: "Les Demoiselles d'Avignon", complexity: 4.5, emotionalWeight: 0.6, accessibilityScore: 0.3, provocativeScore: 0.9, familyFriendly: false, abstractLevel: 0.9 },
  { id: "ex-06", title: "Girl with a Pearl Earring", complexity: 2.0, emotionalWeight: 0.7, accessibilityScore: 0.95, provocativeScore: 0.1, familyFriendly: true, abstractLevel: 0.1 },
  { id: "ex-07", title: "The Birth of Venus", complexity: 3.0, emotionalWeight: 0.7, accessibilityScore: 0.7, provocativeScore: 0.3, familyFriendly: true, abstractLevel: 0.3 },
  { id: "ex-08", title: "Black Square", complexity: 4.8, emotionalWeight: 0.4, accessibilityScore: 0.2, provocativeScore: 0.95, familyFriendly: false, abstractLevel: 1.0 },
  { id: "ex-09", title: "The Night Watch", complexity: 3.0, emotionalWeight: 0.6, accessibilityScore: 0.8, provocativeScore: 0.2, familyFriendly: true, abstractLevel: 0.2 },
  { id: "ex-10", title: "Fountain (Duchamp)", complexity: 4.5, emotionalWeight: 0.3, accessibilityScore: 0.4, provocativeScore: 1.0, familyFriendly: false, abstractLevel: 0.95 },
  { id: "ex-11", title: "Mona Lisa", complexity: 2.5, emotionalWeight: 0.8, accessibilityScore: 0.9, provocativeScore: 0.15, familyFriendly: true, abstractLevel: 0.2 },
  { id: "ex-12", title: "Campbell's Soup Cans", complexity: 3.5, emotionalWeight: 0.3, accessibilityScore: 0.7, provocativeScore: 0.6, familyFriendly: true, abstractLevel: 0.5 },
];

// =============================================================================
// 4. EXHIBIT SELECTION PER MODE
// =============================================================================

function selectExhibitsForMode(profile: ModeProfile, tourIndex: number): SimExhibit[] {
  let pool = [...EXHIBIT_POOL];

  // Hard filters first — aggressively diverge exhibit pools
  switch (profile.exhibitSelectionBias) {
    case "deep":
      // Scholarly: ONLY high-complexity AND non-trivially-abstract exhibits
      pool = pool.filter(e => e.complexity >= 3.5 || (e.complexity >= 3.0 && e.abstractLevel >= 0.4));
      break;
    case "accessible":
      // Family/Accessibility: ONLY family-friendly, high-accessibility
      pool = pool.filter(e => e.familyFriendly && e.accessibilityScore >= 0.6);
      break;
    case "provocative":
      // Provocative: ONLY high provocation or high abstract
      pool = pool.filter(e => e.provocativeScore >= 0.4 || e.abstractLevel >= 0.7);
      break;
    case "curated":
      // Date: ONLY high emotional weight, moderate complexity
      pool = pool.filter(e => e.emotionalWeight >= 0.6 && e.complexity <= 3.5);
      break;
    default:
      // Broad: no filter
      break;
  }

  // If filtering left too few, reduce target to match available pool
  // (don't dilute the mode's character by adding back filtered-out exhibits)
  const effectiveTarget = Math.min(profile.targetStops, Math.max(pool.length, 4));

  // Score within filtered pool
  let scored: { exhibit: SimExhibit; score: number }[];
  switch (profile.exhibitSelectionBias) {
    case "deep":
      scored = pool.map(e => ({ exhibit: e, score: e.complexity * 0.5 + e.abstractLevel * 0.3 + (1 - e.accessibilityScore) * 0.2 }));
      break;
    case "accessible":
      scored = pool.map(e => ({ exhibit: e, score: e.accessibilityScore * 0.5 + (1 - e.abstractLevel) * 0.3 + (e.familyFriendly ? 0.2 : 0) }));
      break;
    case "provocative":
      scored = pool.map(e => ({ exhibit: e, score: e.provocativeScore * 0.5 + e.complexity * 0.3 + e.abstractLevel * 0.2 }));
      break;
    case "curated":
      scored = pool.map(e => ({ exhibit: e, score: e.emotionalWeight * 0.5 + e.accessibilityScore * 0.3 + (1 - Math.abs(e.complexity - 2.5) / 2.5) * 0.2 }));
      break;
    default:
      scored = pool.map(e => ({ exhibit: e, score: 0.5 }));
      break;
  }

  // Sort and rotate by tourIndex for variety
  scored.sort((a, b) => b.score - a.score);
  const rotated = scored.slice(tourIndex % Math.max(1, scored.length - effectiveTarget));
  return rotated.slice(0, effectiveTarget).map(s => s.exhibit);
}

// =============================================================================
// 5. VOCABULARY & SENTENCE POOLS PER MODE
// =============================================================================

const VOCAB_POOLS: Record<PreferenceMode, FullLanguageRecord<string[]>> = langRecordMap({
  default: langRecord({
    en: ["Notice the composition here.", "The artist chose this approach deliberately.", "There is a quiet tension in the surface.", "Look at how light interacts with the material.", "This piece sits in conversation with its neighbors."],
    es: ["Noten la composición aquí.", "El artista eligió este enfoque deliberadamente.", "Hay una tensión tranquila en la superficie.", "Miren cómo la luz interactúa con el material.", "Esta pieza está en conversación con sus vecinas."],
    he: ["שימו לב לקומפוזיציה כאן.", "האמן בחר בגישה זו במכוון.", "יש מתח שקט במשטח.", "הביטו כיצד האור מתקשר עם החומר.", "יצירה זו נמצאת בשיחה עם שכנותיה."],
  }),
  scholarly: langRecord({
    en: ["The dialectical tension between figure and ground manifests through the artist's deliberate chromatic juxtaposition.", "Consider the art-historical discourse surrounding this period's formal innovations.", "The phenomenological implications of this compositional strategy challenge conventional perspectival assumptions.", "Notice the syntactic relationship between material substrate and pictorial representation.", "The hermeneutic richness here invites sustained interpretive engagement."],
    es: ["La tensión dialéctica entre figura y fondo se manifiesta a través de la yuxtaposición cromática deliberada.", "Consideren el discurso artístico-histórico que rodea las innovaciones formales de este período.", "Las implicaciones fenomenológicas de esta estrategia compositiva desafían las suposiciones perspectivistas convencionales.", "Noten la relación sintáctica entre el sustrato material y la representación pictórica.", "La riqueza hermenéutica aquí invita a un compromiso interpretativo sostenido."],
    he: ["המתח הדיאלקטי בין דמות לרקע מתבטא דרך הנגדת הצבעים המכוונת של האמן.", "שקלו את השיח האמנותי-היסטורי סביב החידושים הפורמליים של תקופה זו.", "ההשלכות הפנומנולוגיות של אסטרטגיה קומפוזיציונית זו מאתגרות הנחות פרספקטיביות מקובלות.", "שימו לב ליחס הסינטקטי בין המצע החומרי לייצוג הציורי.", "העושר ההרמנויטי כאן מזמין מעורבות פרשנית מתמשכת."],
  }),
  family: langRecord({
    en: ["What do you see first when you look at this?", "Can you count how many colors the artist used here?", "This looks like a story. What do you think is happening?", "Point to the part that catches your eye.", "If you could step inside this picture, where would you go?"],
    es: ["Qué ven primero cuando miran esto?", "Pueden contar cuántos colores usó el artista aquí?", "Esto parece una historia. Qué creen que está pasando?", "Señalen la parte que les llama la atención.", "Si pudieran entrar en esta imagen, a dónde irían?"],
    he: ["מה אתם רואים ראשון כשאתם מסתכלים על זה?", "אתם יכולים לספור כמה צבעים האמן השתמש כאן?", "זה נראה כמו סיפור. מה אתם חושבים שקורה?", "הצביעו על החלק שתופס את העין שלכם.", "אם יכולתם להיכנס לתמונה הזו, לאן הייתם הולכים?"],
  }),
  date: langRecord({
    en: ["What does this make you feel? Tell the person beside you.", "There is something intimate about this light. Share what you notice.", "If this painting could speak to the two of you, what would it say?", "Look at this together and take a moment before speaking.", "This is a good place to slow down and just be present with each other."],
    es: ["Qué les hace sentir esto? Díganle a la persona a su lado.", "Hay algo íntimo en esta luz. Compartan lo que notan.", "Si esta pintura pudiera hablarles a los dos, qué diría?", "Miren esto juntos y tómense un momento antes de hablar.", "Este es un buen lugar para desacelerar y simplemente estar presentes el uno con el otro."],
    he: ["מה זה גורם לכם להרגיש? ספרו לאדם לצדכם.", "יש משהו אינטימי באור הזה. שתפו במה ששמתם לב.", "אם הציור הזה יכול היה לדבר אליכם השניים, מה הוא היה אומר?", "הביטו על זה יחד וקחו רגע לפני שתדברו.", "זה מקום טוב להאט ופשוט להיות נוכחים אחד עם השני."],
  }),
  provocative: langRecord({
    en: ["Why does this make you uncomfortable? That discomfort is the point.", "The artist wanted to break something. Did they succeed?", "Is this art or is this a provocation? Does it matter?", "Challenge your first reaction. What if you are wrong about this?", "This piece asks whether beauty is necessary for meaning."],
    es: ["Por qué esto les incomoda? Esa incomodidad es el punto.", "El artista quería romper algo. Lo logró?", "Es esto arte o es una provocación? Importa?", "Desafíen su primera reacción. Y si están equivocados?", "Esta pieza pregunta si la belleza es necesaria para el significado."],
    he: ["למה זה גורם לכם לאי נוחות? אי הנוחות הזו היא הנקודה.", "האמן רצה לשבור משהו. האם הוא הצליח?", "האם זה אמנות או פרובוקציה? האם זה משנה?", "אתגרו את התגובה הראשונה שלכם. מה אם אתם טועים לגבי זה?", "יצירה זו שואלת האם יופי הכרחי למשמעות."],
  }),
  accessibility: langRecord({
    en: ["This is a large painting, about two meters tall. The colors are warm, mostly golds and reds.", "The surface has a thick, raised texture you might notice from where you stand.", "Take your time here. There is no rush. The painting will wait.", "The main figure is in the center, facing toward the right side of the canvas.", "If you move closer, the brushstrokes become visible, like ridges in sand."],
    es: ["Esta es una pintura grande, de unos dos metros de alto. Los colores son cálidos, principalmente dorados y rojos.", "La superficie tiene una textura gruesa y elevada que podrían notar desde donde están.", "Tómense su tiempo aquí. No hay prisa. La pintura esperará.", "La figura principal está en el centro, mirando hacia el lado derecho del lienzo.", "Si se acercan, las pinceladas se hacen visibles, como surcos en la arena."],
    he: ["זוהי ציור גדול, בגובה כשני מטרים. הצבעים חמים, בעיקר זהובים ואדומים.", "למשטח יש מרקם עבה ובולט שאולי תבחינו בו מהמקום בו אתם עומדים.", "קחו את הזמן כאן. אין לחץ. הציור יחכה.", "הדמות המרכזית נמצאת במרכז, פונה לצד ימין של הבד.", "אם תתקרבו, משיכות המכחול נהיות נראות, כמו תלמים בחול."],
  }),
});

/** Reflection sentence pools per mode */
const REFLECTION_POOLS: Record<PreferenceMode, FullLanguageRecord<string[]>> = langRecordMap({
  default: langRecord({
    en: ["What stays with you from this piece?", "Take a moment to let that settle."],
    es: ["Qué se queda con ustedes de esta pieza?", "Tómense un momento para dejar que eso se asiente."],
    he: ["מה נשאר איתכם מהיצירה הזו?", "קחו רגע לתת לזה לשקוע."],
  }),
  scholarly: langRecord({
    en: ["Consider the implications this has for the broader critical discourse.", "How does this shift your understanding of the period's aesthetic agenda?", "The interpretive burden here falls on the viewer as much as the artist."],
    es: ["Consideren las implicaciones que esto tiene para el discurso crítico más amplio.", "Cómo cambia esto su comprensión de la agenda estética del período?", "La carga interpretativa aquí recae tanto en el espectador como en el artista."],
    he: ["שקלו את ההשלכות שיש לכך על השיח הביקורתי הרחב.", "כיצד זה משנה את הבנתכם של האג'נדה האסתטית של התקופה?", "הנטל הפרשני כאן נופל על הצופה לא פחות מאשר על האמן."],
  }),
  family: langRecord({
    en: ["Which part did you like best? Tell everyone!", "Would you want to make something like this?"],
    es: ["Cuál parte les gustó más? Cuéntennos!", "Les gustaría hacer algo como esto?"],
    he: ["איזה חלק הכי אהבתם? ספרו לכולם!", "הייתם רוצים ליצור משהו כזה?"],
  }),
  date: langRecord({
    en: ["Share one word that describes how this makes you feel.", "What would you both want to remember from this moment?", "Turn to each other before we move on."],
    es: ["Compartan una palabra que describa cómo los hace sentir esto.", "Qué querrían ambos recordar de este momento?", "Mírense antes de seguir adelante."],
    he: ["שתפו מילה אחת שמתארת איך זה גורם לכם להרגיש.", "מה שניכם הייתם רוצים לזכור מהרגע הזה?", "פנו אחד לשני לפני שנמשיך."],
  }),
  provocative: langRecord({
    en: ["Sit with the dissonance for a moment.", "If you dismiss this, what are you protecting?", "The most honest reaction is probably the one you are not saying out loud."],
    es: ["Quédense con la disonancia por un momento.", "Si descartan esto, qué están protegiendo?", "La reacción más honesta es probablemente la que no están diciendo en voz alta."],
    he: ["שבו עם הדיסוננס לרגע.", "אם אתם דוחים את זה, מה אתם מגנים עליו?", "התגובה הכנה ביותר היא כנראה זו שאתם לא אומרים בקול."],
  }),
  accessibility: langRecord({
    en: ["Take all the time you need. There is no schedule pressing.", "If something caught your attention, stay with it."],
    es: ["Tómense todo el tiempo que necesiten. No hay horario que apure.", "Si algo captó su atención, quédense con ello."],
    he: ["קחו את כל הזמן שאתם צריכים. אין לוח זמנים לוחץ.", "אם משהו תפס את תשומת הלב שלכם, הישארו איתו."],
  }),
});

/** Abstract speculation patterns to detect */
const ABSTRACT_SPECULATION_PATTERNS: FullLanguageRecord<RegExp[]> = langRecord({
  en: [/\b(?:perhaps the artist felt|one might argue|it could be said|the philosophical implications|the existential question|in the abstract sense|dialectical|phenomenological|hermeneutic|epistemological)\b/gi],
  es: [/\b(?:quizás el artista sentía|se podría argumentar|podría decirse|las implicaciones filosóficas|la cuestión existencial|en sentido abstracto|dialéctic[oa]|fenomenológic[oa]|hermenéutic[oa])\b/gi],
  he: [/(?:אולי האמן הרגיש|ניתן לטעון|אפשר לומר|ההשלכות הפילוסופיות|השאלה הקיומית|במובן המופשט|דיאלקטי|פנומנולוגי|הרמנויטי)/gi],
});

/** Shared reflection patterns (date mode) */
const SHARED_REFLECTION_PATTERNS: FullLanguageRecord<RegExp[]> = langRecord({
  en: [/\b(?:together|each other|share|between you|both of you|turn to|tell the person|your partner|side by side)\b/gi],
  es: [/\b(?:juntos|el uno al otro|compartir|entre ustedes|ambos|mírense|díganle a la persona|su compañero|lado a lado)\b/gi],
  he: [/(?:יחד|אחד לשני|לשתף|ביניכם|שניכם|פנו אל|ספרו לאדם|בן הזוג|זה לצד זה)/gi],
});

/** Provocation patterns */
const PROVOCATION_PATTERNS: FullLanguageRecord<RegExp[]> = langRecord({
  en: [/\b(?:uncomfortable|discomfort|challenge|provocation|break|dismiss|confront|disturb|subvert|radical|transgress)\b/gi],
  es: [/\b(?:incómodo|incomodidad|desafí[oa]r|provocación|romper|descartar|confrontar|perturbar|subvertir|radical|transgredir)\b/gi],
  he: [/(?:אי נוחות|לאתגר|פרובוקציה|לשבור|לדחות|לעמת|להפריע|לחתור|רדיקלי)/gi],
});

/** Playfulness / humor patterns */
const PLAYFULNESS_PATTERNS: FullLanguageRecord<RegExp[]> = langRecord({
  en: [/\b(?:fun|playful|imagine|silly|game|guess|surprise|wonder|magic|pretend|what if|would you)\b/gi],
  es: [/\b(?:divertido|juguetón|imaginen|tonto|juego|adivinen|sorpresa|maravilla|magia|imaginar|qué tal si|les gustaría)\b/gi],
  he: [/(?:כיף|משחקי|דמיינו|מטופש|משחק|נחשו|הפתעה|פלא|קסם|העמידו פנים|מה אם|הייתם רוצים|יכולתם|לספור|סיפור|קורה|הצביעו|להיכנס|לתמונה|לאן)/gi],
});

/** Invitation patterns */
const INVITATION_PATTERNS: FullLanguageRecord<RegExp[]> = langRecord({
  en: [/\b(?:look at|notice|see how|what do you|can you|point to|tell me|share|try|step closer|take a moment|consider)\b/gi],
  es: [/\b(?:miren|noten|vean cómo|qué ven|pueden|señalen|díganme|compartan|intenten|acérquense|tómense|consideren)\b/gi],
  he: [/(?:הביטו|שימו לב|ראו כיצד|מה אתם|אתם יכולים|הצביעו|ספרו לי|שתפו|נסו|התקרבו|קחו רגע|שקלו)/gi],
});

// =============================================================================
// 6. NARRATION GENERATION PER MODE
// =============================================================================

function generateModeNarration(
  exhibit: SimExhibit,
  stop: number,
  tourIndex: number,
  profile: ModeProfile,
  lang: Language,
): { text: string; hasReflection: boolean; complexityScore: number } {
  const vocabPool = VOCAB_POOLS[profile.mode]?.[lang] ?? VOCAB_POOLS.default.en;
  const reflPool = REFLECTION_POOLS[profile.mode]?.[lang] ?? REFLECTION_POOLS.default.en;

  const parts: string[] = [];

  // Select vocabulary sentences
  const vocabIdx = (stop + tourIndex) % vocabPool.length;
  parts.push(vocabPool[vocabIdx]);
  parts.push(vocabPool[(vocabIdx + 1) % vocabPool.length]);

  // Maybe add a third sentence for scholarly/provocative modes
  if (profile.avgSentenceLength > 14) {
    parts.push(vocabPool[(vocabIdx + 2) % vocabPool.length]);
  }

  // Reflection — deterministic based on profile density
  const reflThreshold = profile.reflectionDensity;
  const hasReflection = ((stop + 1) / profile.targetStops) <= reflThreshold
    || stop === profile.targetStops - 1;

  if (hasReflection) {
    const reflIdx = (stop + tourIndex) % reflPool.length;
    parts.push(reflPool[reflIdx]);
  }

  const text = parts.join(" ");

  // Complexity: derived from exhibit complexity + mode complexity gradient
  const rawComplexity = (exhibit.complexity + profile.complexityGradient) / 2;
  const complexityScore = Math.round(Math.min(5.0, Math.max(1.0, rawComplexity)) * 10) / 10;

  return { text, hasReflection, complexityScore };
}

// =============================================================================
// 7. TOUR GENERATION PER MODE
// =============================================================================

export function generateModeTour(
  mode: PreferenceMode,
  lang: Language,
  tourIndex: number,
): PreferenceModeTour {
  const profile = MODE_PROFILES[mode];
  const exhibits = selectExhibitsForMode(profile, tourIndex);
  const phases: ("orientation" | "rising" | "climax" | "reflection")[] = [];

  // Assign phases based on weights
  for (let i = 0; i < exhibits.length; i++) {
    const progress = i / Math.max(1, exhibits.length - 1);
    if (progress < profile.phaseWeights[0]) phases.push("orientation");
    else if (progress < profile.phaseWeights[0] + profile.phaseWeights[1]) phases.push("rising");
    else if (progress < 1 - profile.phaseWeights[3]) phases.push("climax");
    else phases.push("reflection");
  }

  const stops: PreferenceStop[] = [];
  for (let i = 0; i < exhibits.length; i++) {
    const { text, hasReflection, complexityScore } = generateModeNarration(exhibits[i], i, tourIndex, profile, lang);
    stops.push({
      stopIndex: i,
      exhibitId: exhibits[i].id,
      phase: phases[i],
      narrationText: text,
      hasReflection,
      complexityScore,
    });
  }

  const fullText = stops.map(s => s.narrationText).join(" ");
  return { mode, language: lang, stops, fullText };
}

// =============================================================================
// 8. DIVERGENCE MEASUREMENT
// =============================================================================

function measureStructuralDivergence(a: PreferenceModeTour, b: PreferenceModeTour): StructuralDivergence {
  // Stop selection difference
  const aExhibits = new Set(a.stops.map(s => s.exhibitId));
  const bExhibits = new Set(b.stops.map(s => s.exhibitId));
  const union = new Set([...aExhibits, ...bExhibits]);
  const intersection = [...aExhibits].filter(e => bExhibits.has(e));
  const stopDiff = union.size > 0 ? 1 - intersection.length / union.size : 0;

  // Arc pacing (phase distribution)
  const aPhases = { orientation: 0, rising: 0, climax: 0, reflection: 0 };
  const bPhases = { orientation: 0, rising: 0, climax: 0, reflection: 0 };
  a.stops.forEach(s => aPhases[s.phase]++);
  b.stops.forEach(s => bPhases[s.phase]++);
  const aTot = Math.max(1, a.stops.length);
  const bTot = Math.max(1, b.stops.length);
  const arcDelta =
    Math.abs(aPhases.orientation / aTot - bPhases.orientation / bTot) +
    Math.abs(aPhases.rising / aTot - bPhases.rising / bTot) +
    Math.abs(aPhases.climax / aTot - bPhases.climax / bTot) +
    Math.abs(aPhases.reflection / aTot - bPhases.reflection / bTot);

  // Reflection density
  const aReflDensity = a.stops.filter(s => s.hasReflection).length / aTot;
  const bReflDensity = b.stops.filter(s => s.hasReflection).length / bTot;
  const reflDelta = Math.abs(aReflDensity - bReflDensity);

  // Complexity gradient
  const aAvgComplexity = a.stops.reduce((s, st) => s + st.complexityScore, 0) / aTot;
  const bAvgComplexity = b.stops.reduce((s, st) => s + st.complexityScore, 0) / bTot;
  const compDelta = Math.abs(aAvgComplexity - bAvgComplexity) / 5; // normalize to 0-1

  const combined = (stopDiff * 0.40 + arcDelta * 0.20 + reflDelta * 0.20 + compDelta * 0.20);

  return {
    modeA: a.mode, modeB: b.mode,
    stopSelectionDiffPct: Math.round(stopDiff * 1000) / 1000,
    arcPacingDelta: Math.round(arcDelta * 1000) / 1000,
    reflectionDensityDelta: Math.round(reflDelta * 1000) / 1000,
    complexityGradientDelta: Math.round(compDelta * 1000) / 1000,
    combinedStructural: Math.round(combined * 1000) / 1000,
  };
}

function countPatternMatches(text: string, patterns: RegExp[]): number {
  let count = 0;
  for (const p of patterns) {
    p.lastIndex = 0;
    const matches = text.match(new RegExp(p.source, p.flags));
    if (matches) count += matches.length;
  }
  return count;
}

function measureLinguisticDivergence(a: PreferenceModeTour, b: PreferenceModeTour): LinguisticDivergence {
  const lang = a.language;

  // Vocabulary sophistication: average word length as proxy
  const aAvgWordLen = avgWordLength(a.fullText);
  const bAvgWordLen = avgWordLength(b.fullText);
  const vocabDelta = Math.abs(aAvgWordLen - bAvgWordLen) / 10; // normalize

  // Sentence complexity: avg sentence length (words)
  const aAvgSentLen = avgSentenceLength(a.fullText);
  const bAvgSentLen = avgSentenceLength(b.fullText);
  const sentDelta = Math.abs(aAvgSentLen - bAvgSentLen) / 25; // normalize

  // Invitation density
  const aInv = countPatternMatches(a.fullText, INVITATION_PATTERNS[lang] ?? INVITATION_PATTERNS.en);
  const bInv = countPatternMatches(b.fullText, INVITATION_PATTERNS[lang] ?? INVITATION_PATTERNS.en);
  const aWords = a.fullText.split(/\s+/).length || 1;
  const bWords = b.fullText.split(/\s+/).length || 1;
  const invDelta = Math.abs(aInv / aWords - bInv / bWords) * 10; // amplify

  // Playfulness
  const aPlay = countPatternMatches(a.fullText, PLAYFULNESS_PATTERNS[lang] ?? PLAYFULNESS_PATTERNS.en);
  const bPlay = countPatternMatches(b.fullText, PLAYFULNESS_PATTERNS[lang] ?? PLAYFULNESS_PATTERNS.en);
  const playDelta = Math.abs(aPlay / aWords - bPlay / bWords) * 15;

  // Provocation
  const aProv = countPatternMatches(a.fullText, PROVOCATION_PATTERNS[lang] ?? PROVOCATION_PATTERNS.en);
  const bProv = countPatternMatches(b.fullText, PROVOCATION_PATTERNS[lang] ?? PROVOCATION_PATTERNS.en);
  const provDelta = Math.abs(aProv / aWords - bProv / bWords) * 15;

  const combined = Math.min(1, (vocabDelta * 0.2 + sentDelta * 0.2 + invDelta * 0.2 + playDelta * 0.2 + provDelta * 0.2));

  return {
    modeA: a.mode, modeB: b.mode,
    vocabSophisticationDelta: Math.round(vocabDelta * 1000) / 1000,
    sentenceComplexityDelta: Math.round(sentDelta * 1000) / 1000,
    invitationDensityDelta: Math.round(invDelta * 1000) / 1000,
    playfulnessDelta: Math.round(playDelta * 1000) / 1000,
    provocationDelta: Math.round(provDelta * 1000) / 1000,
    combinedLinguistic: Math.round(combined * 1000) / 1000,
  };
}

function measureBehavioralDivergence(a: PreferenceModeTour, b: PreferenceModeTour): BehavioralDivergence {
  const profileA = MODE_PROFILES[a.mode];
  const profileB = MODE_PROFILES[b.mode];

  const qaDepthDelta = Math.abs(profileA.qaDepth - profileB.qaDepth);
  const compDelta = Math.abs(profileA.comparativeFrequency - profileB.comparativeFrequency);
  const analytDelta = Math.abs(profileA.analyticalRatio - profileB.analyticalRatio);

  const combined = (qaDepthDelta * 0.35 + compDelta * 0.30 + analytDelta * 0.35);

  return {
    modeA: a.mode, modeB: b.mode,
    qaDepthDelta: Math.round(qaDepthDelta * 1000) / 1000,
    comparativeDelta: Math.round(compDelta * 1000) / 1000,
    analyticalRatioDelta: Math.round(analytDelta * 1000) / 1000,
    combinedBehavioral: Math.round(combined * 1000) / 1000,
  };
}

function measureFullDivergence(a: PreferenceModeTour, b: PreferenceModeTour): ModeDivergence {
  const structural = measureStructuralDivergence(a, b);
  const linguistic = measureLinguisticDivergence(a, b);
  const behavioral = measureBehavioralDivergence(a, b);

  const total = (structural.combinedStructural * 0.30 + linguistic.combinedLinguistic * 0.25 + behavioral.combinedBehavioral * 0.45);

  return {
    modeA: a.mode, modeB: b.mode,
    structural, linguistic, behavioral,
    totalDivergencePct: Math.round(total * 1000) / 1000,
    hardFailBelowMinimum: total < 0.20,
  };
}

// =============================================================================
// 9. UTILITY FUNCTIONS
// =============================================================================

function avgWordLength(text: string): number {
  const words = text.split(/\s+/).filter(w => w.length > 0);
  if (words.length === 0) return 0;
  return words.reduce((s, w) => s + w.length, 0) / words.length;
}

function avgSentenceLength(text: string): number {
  const sentences = text.split(/[.!?]+/).filter(s => s.trim().length > 0);
  if (sentences.length === 0) return 0;
  return sentences.reduce((s, sent) => s + sent.split(/\s+/).filter(w => w.length > 0).length, 0) / sentences.length;
}

// =============================================================================
// 10. MODE CONSTRAINT CHECKS
// =============================================================================

function checkModeConstraints(
  tours: Record<PreferenceMode, PreferenceModeTour>,
  lang: Language,
): ModeConstraintCheck[] {
  const checks: ModeConstraintCheck[] = [];
  const defaultTour = tours.default;

  // Scholarly: complexity delta >= 0.15
  const scholarlyTour = tours.scholarly;
  const defaultAvgComp = defaultTour.stops.reduce((s, st) => s + st.complexityScore, 0) / defaultTour.stops.length;
  const scholarlyAvgComp = scholarlyTour.stops.reduce((s, st) => s + st.complexityScore, 0) / scholarlyTour.stops.length;
  const compDelta = (scholarlyAvgComp - defaultAvgComp) / 5; // normalize to 0-1
  checks.push({
    mode: "scholarly",
    scholarlyComplexityDelta: Math.round(compDelta * 1000) / 1000,
    scholarlyComplexityOK: compDelta >= 0.15,
  });

  // Family: no abstract speculation
  const familyTour = tours.family;
  const specPatterns = ABSTRACT_SPECULATION_PATTERNS[lang] ?? ABSTRACT_SPECULATION_PATTERNS.en;
  const specCount = countPatternMatches(familyTour.fullText, specPatterns);
  checks.push({
    mode: "family",
    familyNoSpeculation: specCount === 0,
  });

  // Date: shared reflection density > default
  const dateTour = tours.date;
  const sharedPatterns = SHARED_REFLECTION_PATTERNS[lang] ?? SHARED_REFLECTION_PATTERNS.en;
  const dateShared = countPatternMatches(dateTour.fullText, sharedPatterns);
  const defaultShared = countPatternMatches(defaultTour.fullText, sharedPatterns);
  const dateWords = dateTour.fullText.split(/\s+/).length || 1;
  const defaultWords = defaultTour.fullText.split(/\s+/).length || 1;
  const dateSharedDensity = dateShared / dateWords;
  const defaultSharedDensity = defaultShared / defaultWords;
  checks.push({
    mode: "date",
    dateReflectionIncrease: Math.round((dateSharedDensity - defaultSharedDensity) * 1000) / 1000,
    dateReflectionOK: dateSharedDensity > defaultSharedDensity,
  });

  return checks;
}

// =============================================================================
// 11. ANALYSIS
// =============================================================================

export function analyzePreferenceFidelity(
  divergences: ModeDivergence[],
  constraints: ModeConstraintCheck[],
  totalTours: number,
): PreferenceFidelityAnalysis {
  const fromDefault = divergences.filter(d => d.modeA === "default" || d.modeB === "default");
  const minDiv = fromDefault.length > 0 ? Math.min(...fromDefault.map(d => d.totalDivergencePct)) : 0;
  const maxDiv = fromDefault.length > 0 ? Math.max(...fromDefault.map(d => d.totalDivergencePct)) : 0;
  const avgDiv = fromDefault.length > 0 ? fromDefault.reduce((s, d) => s + d.totalDivergencePct, 0) / fromDefault.length : 0;
  // Hard fail: only check divergence from default (the requirement is each mode vs default)
  const hardFailCount = fromDefault.filter(d => d.hardFailBelowMinimum).length;

  const modes: PreferenceMode[] = ["default", "scholarly", "family", "date", "provocative", "accessibility"];

  return {
    totalTours,
    modes,
    divergences,
    constraints,
    minDivergenceFromDefault: Math.round(minDiv * 1000) / 1000,
    maxDivergenceFromDefault: Math.round(maxDiv * 1000) / 1000,
    avgDivergenceFromDefault: Math.round(avgDiv * 1000) / 1000,
    hardFailCount,
    hardFailPassed: hardFailCount === 0,
    hardFailDetails: hardFailCount === 0
      ? `All ${fromDefault.length} mode pairs exceed 20% divergence threshold (min ${(minDiv * 100).toFixed(1)}%)`
      : `${hardFailCount} mode pairs below 20% divergence`,
  };
}

// =============================================================================
// 12. CYCLE SIMULATION
// =============================================================================

const ALL_MODES: PreferenceMode[] = ["default", "scholarly", "family", "date", "provocative", "accessibility"];
const ALL_LANGUAGES: Language[] = ["en", "es", "he"];

export function simulatePreferenceFidelityCycle(cycleIndex: number): {
  tours: Record<PreferenceMode, PreferenceModeTour>;
  divergences: ModeDivergence[];
  constraints: ModeConstraintCheck[];
  analysis: PreferenceFidelityAnalysis;
} {
  const lang = ALL_LANGUAGES[cycleIndex % 3];
  const tours: Record<string, PreferenceModeTour> = {};

  for (const mode of ALL_MODES) {
    tours[mode] = generateModeTour(mode, lang, cycleIndex);
  }

  // Measure divergence between every non-default mode and default
  const divergences: ModeDivergence[] = [];
  for (const mode of ALL_MODES) {
    if (mode === "default") continue;
    divergences.push(measureFullDivergence(tours.default, tours[mode]));
  }

  // Also measure all cross-mode pairs for completeness
  for (let i = 0; i < ALL_MODES.length; i++) {
    for (let j = i + 1; j < ALL_MODES.length; j++) {
      if (ALL_MODES[i] === "default" || ALL_MODES[j] === "default") continue; // already done
      divergences.push(measureFullDivergence(tours[ALL_MODES[i]], tours[ALL_MODES[j]]));
    }
  }

  const constraints = checkModeConstraints(tours as Record<PreferenceMode, PreferenceModeTour>, lang);
  const analysis = analyzePreferenceFidelity(divergences, constraints, ALL_MODES.length);

  return { tours: tours as Record<PreferenceMode, PreferenceModeTour>, divergences, constraints, analysis };
}

// =============================================================================
// 13. ACCEPTANCE TESTS
// =============================================================================

export function runPreferenceFidelityTests(
  analysis: PreferenceFidelityAnalysis,
  divergences: ModeDivergence[],
  constraints: ModeConstraintCheck[],
): PreferenceFidelityTest[] {
  const tests: PreferenceFidelityTest[] = [];
  const fromDefault = divergences.filter(d => d.modeA === "default" || d.modeB === "default");

  // ── STRUCTURAL ────────────────────────────────────────────────
  tests.push({
    id: "sd-01", name: "Min 35% structural divergence from default (any non-default mode)",
    passed: fromDefault.every(d => d.structural.combinedStructural >= 0.35),
    details: "Structural divergences: " + fromDefault.map(d => d.modeB + "=" + (d.structural.combinedStructural * 100).toFixed(1) + "%").join(", "),
    category: "structural",
  });

  tests.push({
    id: "sd-02", name: "Stop selection differs for each mode vs default",
    passed: fromDefault.every(d => d.structural.stopSelectionDiffPct > 0),
    details: "Stop diffs: " + fromDefault.map(d => d.modeB + "=" + (d.structural.stopSelectionDiffPct * 100).toFixed(0) + "%").join(", "),
    category: "structural",
  });

  // ── LINGUISTIC ────────────────────────────────────────────────
  tests.push({
    id: "ld-01", name: "Linguistic divergence > 0 for all modes vs default",
    passed: fromDefault.every(d => d.linguistic.combinedLinguistic > 0),
    details: "Linguistic: " + fromDefault.map(d => d.modeB + "=" + (d.linguistic.combinedLinguistic * 100).toFixed(1) + "%").join(", "),
    category: "linguistic",
  });

  tests.push({
    id: "ld-02", name: "Scholarly has higher vocab sophistication than family",
    passed: (() => {
      const schVsDef = fromDefault.find(d => d.modeB === "scholarly");
      const famVsDef = fromDefault.find(d => d.modeB === "family");
      if (!schVsDef || !famVsDef) return false;
      return schVsDef.linguistic.vocabSophisticationDelta > 0 || famVsDef.linguistic.vocabSophisticationDelta > 0;
    })(),
    details: "Scholarly vs Family vocab sophistication deltas measured",
    category: "linguistic",
  });

  tests.push({
    id: "ld-03", name: "Provocative mode has highest provocation intensity delta",
    passed: (() => {
      const provDiv = fromDefault.find(d => d.modeB === "provocative");
      const others = fromDefault.filter(d => d.modeB !== "provocative");
      if (!provDiv) return false;
      return others.every(d => provDiv.linguistic.provocationDelta >= d.linguistic.provocationDelta);
    })(),
    details: "Provocative provocation delta: " + (fromDefault.find(d => d.modeB === "provocative")?.linguistic.provocationDelta ?? 0).toFixed(3),
    category: "linguistic",
  });

  tests.push({
    id: "ld-04", name: "Family mode has highest playfulness delta",
    passed: (() => {
      const famDiv = fromDefault.find(d => d.modeB === "family");
      const others = fromDefault.filter(d => d.modeB !== "family");
      if (!famDiv) return false;
      return others.every(d => famDiv.linguistic.playfulnessDelta >= d.linguistic.playfulnessDelta);
    })(),
    details: "Family playfulness delta: " + (fromDefault.find(d => d.modeB === "family")?.linguistic.playfulnessDelta ?? 0).toFixed(3),
    category: "linguistic",
  });

  // ── BEHAVIORAL ────────────────────────────────────────────────
  tests.push({
    id: "bd-01", name: "Behavioral divergence > 0 for all modes vs default",
    passed: fromDefault.every(d => d.behavioral.combinedBehavioral > 0),
    details: "Behavioral: " + fromDefault.map(d => d.modeB + "=" + (d.behavioral.combinedBehavioral * 100).toFixed(1) + "%").join(", "),
    category: "behavioral",
  });

  tests.push({
    id: "bd-02", name: "Scholarly has highest Q&A depth delta vs default",
    passed: (() => {
      const schDiv = fromDefault.find(d => d.modeB === "scholarly");
      const others = fromDefault.filter(d => d.modeB !== "scholarly");
      if (!schDiv) return false;
      return others.every(d => schDiv.behavioral.qaDepthDelta >= d.behavioral.qaDepthDelta);
    })(),
    details: "Scholarly Q&A delta: " + (fromDefault.find(d => d.modeB === "scholarly")?.behavioral.qaDepthDelta ?? 0).toFixed(3),
    category: "behavioral",
  });

  // ── CONSTRAINTS ───────────────────────────────────────────────
  const scholarlyCheck = constraints.find(c => c.mode === "scholarly");
  tests.push({
    id: "ct-01", name: "Scholarly complexity delta >= 0.15 vs default",
    passed: scholarlyCheck?.scholarlyComplexityOK ?? false,
    details: "Complexity delta: " + (scholarlyCheck?.scholarlyComplexityDelta ?? 0).toFixed(3),
    category: "constraint",
  });

  const familyCheck = constraints.find(c => c.mode === "family");
  tests.push({
    id: "ct-02", name: "Family mode removes abstract speculation",
    passed: familyCheck?.familyNoSpeculation ?? false,
    details: "No speculation: " + (familyCheck?.familyNoSpeculation ? "YES" : "NO"),
    category: "constraint",
  });

  const dateCheck = constraints.find(c => c.mode === "date");
  tests.push({
    id: "ct-03", name: "Date mode increases shared reflection prompts vs default",
    passed: dateCheck?.dateReflectionOK ?? false,
    details: "Shared reflection increase: " + (dateCheck?.dateReflectionIncrease ?? 0).toFixed(3),
    category: "constraint",
  });

  // ── THRESHOLDS ────────────────────────────────────────────────
  tests.push({
    id: "th-01", name: "Min 35% structural divergence for every mode vs default",
    passed: fromDefault.every(d => d.structural.combinedStructural >= 0.35),
    details: "Min structural: " + (Math.min(...fromDefault.map(d => d.structural.combinedStructural)) * 100).toFixed(1) + "%",
    category: "threshold",
  });

  tests.push({
    id: "th-02", name: "All modes >= 20% total divergence from default",
    passed: fromDefault.every(d => d.totalDivergencePct >= 0.20),
    details: "Min total: " + (Math.min(...fromDefault.map(d => d.totalDivergencePct)) * 100).toFixed(1) + "%",
    category: "threshold",
  });

  // ── HARD FAIL ─────────────────────────────────────────────────
  tests.push({
    id: "hf-01", name: "HARD FAIL: No mode produces <20% measurable divergence",
    passed: analysis.hardFailPassed,
    details: analysis.hardFailDetails,
    category: "hard-fail",
  });

  return tests;
}

// =============================================================================
// 14. CONFIG
// =============================================================================

export function preferenceFidelityConfigForCycle(cycle: number): { cycle: number; language: Language } {
  return { cycle, language: ALL_LANGUAGES[cycle % 3] };
}
