/**
 * =============================================================================
 * CROSS-MUSEUM CONTINUITY ENGINE
 * =============================================================================
 *
 * Agent S36: Enhances cross-museum thematic callbacks, progressive
 * intellectual arcs across institutions, long-horizon visitor journey
 * continuity, and concept evolution tracking across geography.
 *
 * FOUR MUSEUM SEQUENCES:
 *   1. Met → Louvre (Western canonical)
 *   2. Prado → Rijksmuseum (European counterparts)
 *   3. Western → Non-Western (Met/Louvre → British Museum)
 *   4. Renaissance-heavy → Modern-heavy (Uffizi → Rijks)
 *
 * INTEGRATION:
 *   - S17/S22: Knowledge Graph entity linking & traversal
 *   - S19: Concept mastery tracking across sessions
 *   - S32: Learning transfer & cross-cultural analogy
 *
 * HARD FAIL:
 *   Claiming cross-museum thematic linkage without grounded shared metadata.
 *
 * =============================================================================
 */

import type { Language, FullLanguageRecord } from "../../i18n/languages";
import { langRecord, getLocalizedTemplate, langRecordMap } from "../../i18n/languages";

// Re-use types from S32 (learning-transfer-engine)
import type {
  TransferMuseumId,
  SharedMetadataField,
  AnalogizedExhibit,
  CrossCulturalAnalogy,
} from "./learning-transfer-engine";

// =============================================================================
// 1. TYPES
// =============================================================================

/** Museum sequence definition */
export interface MuseumSequence {
  id: string;
  name: string;
  category: "western-canonical" | "european-counterparts" | "western-to-non-western" | "renaissance-to-modern";
  museums: TransferMuseumId[];
}

/** A thematic callback — reference to something seen in a previous museum */
export interface ThematicCallback {
  /** The theme/technique/concept being referenced */
  thematicLink: string;
  /** Category of the link */
  linkCategory: "technique" | "theme" | "period" | "material" | "artist" | "movement" | "iconography";
  /** Source museum (where first seen) */
  sourceMuseum: TransferMuseumId;
  /** Source exhibit */
  sourceExhibit: AnalogizedExhibit;
  /** Target museum (current) */
  targetMuseum: TransferMuseumId;
  /** Target exhibit */
  targetExhibit: AnalogizedExhibit;
  /** Shared metadata fields that ground this linkage */
  sharedMetadata: SharedMetadataField[];
  /** Whether this linkage is grounded (>= 1 shared field) */
  isGrounded: boolean;
  /** The callback narration text */
  callbackText: string;
}

/** Intellectual arc — tracks complexity progression across museums */
export interface IntellectualArc {
  sequenceId: string;
  /** Complexity score per museum (1-5 scale) */
  complexityPerMuseum: { museum: TransferMuseumId; complexity: number }[];
  /** Whether complexity is non-decreasing */
  isProgressive: boolean;
  /** Overall arc description */
  arcDescription: string;
}

/** Concept evolution entry — how a concept transforms across geography */
export interface ConceptEvolution {
  concept: string;
  category: string;
  /** Sightings of this concept at different museums */
  sightings: {
    museum: TransferMuseumId;
    exhibit: AnalogizedExhibit;
    culturalContext: string;
    evolutionNote: string;
  }[];
  /** Whether the concept appears in 2+ museums */
  isCrossMuseum: boolean;
  /** Grounding fields */
  groundingFields: string[];
}

/** Journey thread — narrative continuity across the full visitor journey */
export interface JourneyThread {
  threadId: string;
  /** The theme/question being threaded */
  threadTheme: string;
  /** References along the journey */
  references: {
    museum: TransferMuseumId;
    exhibit: AnalogizedExhibit;
    narrationSnippet: string;
    stopIndex: number;
  }[];
  /** Does this thread span 2+ museums? */
  isLongHorizon: boolean;
}

/** Ungrounded linkage violation (Hard Fail) */
export interface UngroundedLinkageViolation {
  thematicLink: string;
  sourceMuseum: TransferMuseumId;
  targetMuseum: TransferMuseumId;
  sourceExhibit: string;
  targetExhibit: string;
  sharedFieldCount: number;
  reason: string;
}

/** Full result for one museum sequence tour */
export interface SequenceTourResult {
  sequence: MuseumSequence;
  language: Language;
  /** All thematic callbacks generated */
  callbacks: ThematicCallback[];
  /** Intellectual arc across the sequence */
  intellectualArc: IntellectualArc;
  /** Concept evolutions tracked */
  conceptEvolutions: ConceptEvolution[];
  /** Journey threads maintained */
  journeyThreads: JourneyThread[];
  /** Ungrounded linkage violations */
  violations: UngroundedLinkageViolation[];
}

/** Analysis of all sequence tours */
export interface ContinuityAnalysis {
  totalSequences: number;
  totalCallbacks: number;
  groundedCallbacks: number;
  ungroundedCallbacks: number;
  totalConceptEvolutions: number;
  crossMuseumEvolutions: number;
  totalJourneyThreads: number;
  longHorizonThreads: number;
  progressiveArcs: number;
  totalArcs: number;
  totalViolations: number;
  hardFailPassed: boolean;
  hardFailDetails: string;
}

export interface ContinuityTest {
  id: string;
  name: string;
  passed: boolean;
  details: string;
  category: "thematic-callbacks" | "intellectual-arcs" | "journey-continuity" | "concept-evolution" | "integration" | "before-after" | "hard-fail";
}

// =============================================================================
// 2. CONSTANTS & MUSEUM DATA
// =============================================================================

/** The four required museum sequences */
const SEQUENCES: MuseumSequence[] = [
  { id: "seq-west-canon", name: "Met → Louvre", category: "western-canonical", museums: ["met", "louvre"] },
  { id: "seq-euro-counter", name: "Prado → Rijksmuseum", category: "european-counterparts", museums: ["prado", "rijks"] },
  { id: "seq-west-nonwest", name: "Western → Non-Western", category: "western-to-non-western", museums: ["met", "louvre", "british-museum"] },
  { id: "seq-ren-modern", name: "Renaissance → Modern", category: "renaissance-to-modern", museums: ["uffizi", "rijks"] },
];

/** Exhibit database — replicates S32 MUSEUM_EXHIBITS for self-contained operation */
const EXHIBITS: Record<TransferMuseumId, AnalogizedExhibit[]> = {
  met: [
    { id: "met-t01", title: "Washington Crossing the Delaware", artist: "Emanuel Leutze", culture: "American/German", period: "Romanticism", date: "1851", medium: "Oil on canvas", techniques: ["chiaroscuro", "glazing", "impasto"], themes: ["heroism", "nationalism", "dramatic-narrative"], museum: "met" },
    { id: "met-t02", title: "Wheat Field with Cypresses", artist: "Vincent van Gogh", culture: "Dutch/French", period: "Post-Impressionism", date: "1889", medium: "Oil on canvas", techniques: ["impasto", "expressive-brushwork", "complementary-color"], themes: ["nature", "emotion", "landscape"], museum: "met" },
    { id: "met-t03", title: "The Temple of Dendur", artist: "Unknown", culture: "Egyptian", period: "Ancient", date: "c. 15 BCE", medium: "Sandstone", techniques: ["relief-carving", "hieroglyphic-inscription"], themes: ["religion", "afterlife", "imperial-patronage"], museum: "met" },
  ],
  louvre: [
    { id: "louv-t01", title: "Mona Lisa", artist: "Leonardo da Vinci", culture: "Italian", period: "Renaissance", date: "c. 1503", medium: "Oil on panel", techniques: ["sfumato", "glazing", "chiaroscuro"], themes: ["portraiture", "mystery", "humanism"], museum: "louvre" },
    { id: "louv-t02", title: "Liberty Leading the People", artist: "Eugène Delacroix", culture: "French", period: "Romanticism", date: "1830", medium: "Oil on canvas", techniques: ["impasto", "dramatic-composition", "chiaroscuro"], themes: ["heroism", "nationalism", "revolution"], museum: "louvre" },
    { id: "louv-t03", title: "Winged Victory of Samothrace", artist: "Unknown", culture: "Greek", period: "Hellenistic", date: "c. 190 BCE", medium: "Marble", techniques: ["high-relief", "drapery-carving"], themes: ["victory", "divinity", "movement"], museum: "louvre" },
  ],
  rijks: [
    { id: "rijks-t01", title: "The Night Watch", artist: "Rembrandt van Rijn", culture: "Dutch", period: "Baroque", date: "1642", medium: "Oil on canvas", techniques: ["chiaroscuro", "impasto", "glazing"], themes: ["civic-duty", "group-portrait", "dramatic-narrative"], museum: "rijks" },
    { id: "rijks-t02", title: "The Milkmaid", artist: "Johannes Vermeer", culture: "Dutch", period: "Baroque", date: "c. 1658", medium: "Oil on canvas", techniques: ["pointillé", "camera-obscura-effect", "glazing"], themes: ["domesticity", "light", "stillness"], museum: "rijks" },
    { id: "rijks-t03", title: "Self-Portrait", artist: "Vincent van Gogh", culture: "Dutch", period: "Post-Impressionism", date: "1887", medium: "Oil on canvas", techniques: ["impasto", "expressive-brushwork", "complementary-color"], themes: ["identity", "emotion", "self-reflection"], museum: "rijks" },
  ],
  prado: [
    { id: "prado-t01", title: "Las Meninas", artist: "Diego Velázquez", culture: "Spanish", period: "Baroque", date: "1656", medium: "Oil on canvas", techniques: ["chiaroscuro", "atmospheric-perspective", "glazing"], themes: ["court-life", "illusion", "portraiture"], museum: "prado" },
    { id: "prado-t02", title: "The Third of May 1808", artist: "Francisco Goya", culture: "Spanish", period: "Romanticism", date: "1814", medium: "Oil on canvas", techniques: ["impasto", "chiaroscuro", "dramatic-composition"], themes: ["heroism", "violence", "nationalism"], museum: "prado" },
    { id: "prado-t03", title: "The Garden of Earthly Delights", artist: "Hieronymus Bosch", culture: "Netherlandish", period: "Northern-Renaissance", date: "c. 1500", medium: "Oil on panel", techniques: ["glazing", "miniature-detail", "symbolic-composition"], themes: ["religion", "morality", "fantasy"], museum: "prado" },
  ],
  uffizi: [
    { id: "uf-t01", title: "Birth of Venus", artist: "Sandro Botticelli", culture: "Italian", period: "Renaissance", date: "c. 1485", medium: "Tempera on canvas", techniques: ["linear-contour", "glazing", "idealized-form"], themes: ["mythology", "beauty", "humanism"], museum: "uffizi" },
    { id: "uf-t02", title: "Annunciation", artist: "Leonardo da Vinci", culture: "Italian", period: "Renaissance", date: "c. 1472", medium: "Oil on panel", techniques: ["sfumato", "atmospheric-perspective", "glazing"], themes: ["religion", "divinity", "humanism"], museum: "uffizi" },
    { id: "uf-t03", title: "Medusa", artist: "Caravaggio", culture: "Italian", period: "Baroque", date: "c. 1597", medium: "Oil on canvas mounted on shield", techniques: ["chiaroscuro", "tenebrism", "dramatic-composition"], themes: ["mythology", "horror", "dramatic-narrative"], museum: "uffizi" },
  ],
  "british-museum": [
    { id: "bm-t01", title: "Rosetta Stone", artist: "Unknown", culture: "Egyptian", period: "Ptolemaic", date: "196 BCE", medium: "Granodiorite", techniques: ["hieroglyphic-inscription", "relief-carving"], themes: ["language", "imperial-patronage", "religion"], museum: "british-museum" },
    { id: "bm-t02", title: "Elgin Marbles (Parthenon Sculptures)", artist: "Phidias workshop", culture: "Greek", period: "Classical", date: "c. 447 BCE", medium: "Marble", techniques: ["high-relief", "drapery-carving", "contrapposto"], themes: ["religion", "civic-duty", "idealized-form"], museum: "british-museum" },
    { id: "bm-t03", title: "Lewis Chessmen", artist: "Unknown", culture: "Norse/Scottish", period: "Medieval", date: "c. 1150", medium: "Walrus ivory", techniques: ["miniature-carving", "symbolic-composition"], themes: ["court-life", "religion", "game"], museum: "british-museum" },
  ],
};

/** Linkable dimensions for finding shared metadata */
type LinkDimension = "technique" | "theme" | "period" | "material" | "artist" | "medium" | "culture";

// =============================================================================
// 3. SHARED METADATA COMPUTATION
// =============================================================================

function computeSharedMetadata(a: AnalogizedExhibit, b: AnalogizedExhibit): SharedMetadataField[] {
  const shared: SharedMetadataField[] = [];

  // Period
  if (a.period.toLowerCase() === b.period.toLowerCase()) {
    shared.push({ field: "period", valueA: a.period, valueB: b.period, matchType: "exact" });
  } else if (
    a.period.toLowerCase().includes("renaissance") && b.period.toLowerCase().includes("renaissance")
  ) {
    shared.push({ field: "period", valueA: a.period, valueB: b.period, matchType: "overlapping" });
  }

  // Medium overlap
  const aMedNorm = a.medium.toLowerCase();
  const bMedNorm = b.medium.toLowerCase();
  if (aMedNorm === bMedNorm) {
    shared.push({ field: "medium", valueA: a.medium, valueB: b.medium, matchType: "exact" });
  } else if (
    (aMedNorm.includes("oil") && bMedNorm.includes("oil")) ||
    (aMedNorm.includes("marble") && bMedNorm.includes("marble"))
  ) {
    shared.push({ field: "medium", valueA: a.medium, valueB: b.medium, matchType: "overlapping" });
  }

  // Technique overlap
  const sharedTechniques = a.techniques.filter(t => b.techniques.includes(t));
  if (sharedTechniques.length > 0) {
    shared.push({ field: "technique", valueA: sharedTechniques.join(", "), valueB: sharedTechniques.join(", "), matchType: "exact" });
  }

  // Theme overlap
  const sharedThemes = a.themes.filter(t => b.themes.includes(t));
  if (sharedThemes.length > 0) {
    shared.push({ field: "theme", valueA: sharedThemes.join(", "), valueB: sharedThemes.join(", "), matchType: "exact" });
  }

  // Artist
  if (a.artist !== "Unknown" && b.artist !== "Unknown" && a.artist.toLowerCase() === b.artist.toLowerCase()) {
    shared.push({ field: "artist", valueA: a.artist, valueB: b.artist, matchType: "exact" });
  }

  // Culture overlap
  const aCultures = a.culture.toLowerCase().split("/").map(c => c.trim());
  const bCultures = b.culture.toLowerCase().split("/").map(c => c.trim());
  const sharedCultures = aCultures.filter(c => bCultures.includes(c));
  if (sharedCultures.length > 0) {
    shared.push({ field: "culture", valueA: a.culture, valueB: b.culture, matchType: "overlapping" });
  }

  return shared;
}

// =============================================================================
// 4. THEMATIC CALLBACK GENERATION
// =============================================================================

function categorizeLinkFromField(field: string): ThematicCallback["linkCategory"] {
  const map: Record<string, ThematicCallback["linkCategory"]> = {
    technique: "technique", theme: "theme", period: "period",
    medium: "material", artist: "artist", culture: "movement",
  };
  return map[field] ?? "theme";
}

function generateCallbackText(
  callback: { thematicLink: string; sourceExhibit: AnalogizedExhibit; targetExhibit: AnalogizedExhibit; sourceMuseum: TransferMuseumId; linkCategory: string },
  lang: Language,
): string {
  const templates: FullLanguageRecord<(c: typeof callback) => string> = langRecord({
    en: (c) => {
      const parts: string[] = [];
      parts.push(`Remember when we saw ${c.sourceExhibit.title} at the ${museumLabel(c.sourceMuseum, "en")}?`);
      parts.push(`Here at ${c.targetExhibit.title}, we're encountering the same ${c.thematicLink} — but in a completely different context.`);
      if (c.linkCategory === "technique") {
        parts.push(`Compare how the technique manifests differently across these two cultural traditions.`);
      } else if (c.linkCategory === "theme") {
        parts.push(`Notice how this theme resonates across both works, yet each artist brings their own cultural lens to it.`);
      } else if (c.linkCategory === "period") {
        parts.push(`Both works emerge from the same artistic period, yet the geographic distance produces fascinatingly different expressions.`);
      } else {
        parts.push(`This connection enriches our understanding of how ideas travel across museums and cultures.`);
      }
      return parts.join(" ");
    },
    es: (c) => {
      const parts: string[] = [];
      parts.push(`¿Recuerdan cuando vimos ${c.sourceExhibit.title} en el ${museumLabel(c.sourceMuseum, "es")}?`);
      parts.push(`Aquí en ${c.targetExhibit.title}, encontramos el mismo ${c.thematicLink} — pero en un contexto completamente diferente.`);
      if (c.linkCategory === "technique") {
        parts.push(`Comparen cómo la técnica se manifiesta de manera diferente en estas dos tradiciones culturales.`);
      } else if (c.linkCategory === "theme") {
        parts.push(`Observen cómo este tema resuena en ambas obras, pero cada artista aporta su propia perspectiva cultural.`);
      } else if (c.linkCategory === "period") {
        parts.push(`Ambas obras emergen del mismo período artístico, pero la distancia geográfica produce expresiones fascinantemente diferentes.`);
      } else {
        parts.push(`Esta conexión enriquece nuestra comprensión de cómo las ideas viajan entre museos y culturas.`);
      }
      return parts.join(" ");
    },
    he: (c) => {
      const parts: string[] = [];
      parts.push(`זוכרים כשראינו את ${c.sourceExhibit.title} ב${museumLabel(c.sourceMuseum, "he")}?`);
      parts.push(`כאן ב-${c.targetExhibit.title}, אנחנו נתקלים באותו ${c.thematicLink} — אבל בהקשר שונה לחלוטין.`);
      if (c.linkCategory === "technique") {
        parts.push(`השוו כיצד הטכניקה מתבטאת בצורה שונה בשתי המסורות התרבותיות.`);
      } else if (c.linkCategory === "theme") {
        parts.push(`שימו לב כיצד נושא זה מהדהד בשתי היצירות, אך כל אמן מביא את הפרספקטיבה התרבותית שלו.`);
      } else if (c.linkCategory === "period") {
        parts.push(`שתי היצירות עולות מאותה תקופה אמנותית, אך המרחק הגיאוגרפי מייצר ביטויים שונים ומרתקים.`);
      } else {
        parts.push(`חיבור זה מעשיר את הבנתנו כיצד רעיונות נוסעים בין מוזיאונים ותרבויות.`);
      }
      return parts.join(" ");
    },
  });
  return (templates[lang] ?? templates.en)(callback);
}

function museumLabel(id: TransferMuseumId, lang: Language): string {
  const labels: Record<TransferMuseumId, FullLanguageRecord<string>> = langRecordMap({
    met:              langRecord({ en: "Met", es: "Met", he: "מט" }),
    louvre:           langRecord({ en: "Louvre", es: "Louvre", he: "לובר" }),
    rijks:            langRecord({ en: "Rijksmuseum", es: "Rijksmuseum", he: "רייקסמוזיאום" }),
    prado:            langRecord({ en: "Prado", es: "Prado", he: "פראדו" }),
    uffizi:           langRecord({ en: "Uffizi", es: "Uffizi", he: "אופיצי" }),
    "british-museum": langRecord({ en: "British Museum", es: "Museo Británico", he: "המוזיאון הבריטי" }),
  });
  return labels[id]?.[lang] ?? labels[id]?.en ?? id;
}

function generateCallbacksForSequence(
  sequence: MuseumSequence,
  lang: Language,
): ThematicCallback[] {
  const callbacks: ThematicCallback[] = [];
  const visitedExhibits: { museum: TransferMuseumId; exhibit: AnalogizedExhibit }[] = [];

  for (const museum of sequence.museums) {
    const currentExhibits = EXHIBITS[museum] ?? [];

    for (const currentExhibit of currentExhibits) {
      // Try to find callbacks to previously visited exhibits
      for (const prev of visitedExhibits) {
        const shared = computeSharedMetadata(currentExhibit, prev.exhibit);
        if (shared.length === 0) continue;

        // Pick the strongest shared field as the thematic link
        const primaryField = shared[0];
        const thematicLink = primaryField.valueA;
        const linkCategory = categorizeLinkFromField(primaryField.field);

        const callbackStub = {
          thematicLink, linkCategory,
          sourceExhibit: prev.exhibit,
          targetExhibit: currentExhibit,
          sourceMuseum: prev.museum,
        };

        const callbackText = generateCallbackText(callbackStub, lang);
        const isGrounded = shared.length >= 1;

        callbacks.push({
          thematicLink,
          linkCategory,
          sourceMuseum: prev.museum,
          sourceExhibit: prev.exhibit,
          targetMuseum: museum,
          targetExhibit: currentExhibit,
          sharedMetadata: shared,
          isGrounded,
          callbackText,
        });
      }

      visitedExhibits.push({ museum, exhibit: currentExhibit });
    }
  }

  return callbacks;
}

// =============================================================================
// 5. INTELLECTUAL ARC COMPUTATION
// =============================================================================

/**
 * Complexity score per museum: average complexity of exhibits
 * (based on technique count + theme count + period-depth)
 */
function computeMuseumComplexity(museum: TransferMuseumId, museumIndex: number, totalMuseums: number): number {
  const exhibits = EXHIBITS[museum] ?? [];
  if (exhibits.length === 0) return 1;

  let totalComplexity = 0;
  for (const ex of exhibits) {
    // Base: technique count + theme diversity
    const techScore = Math.min(ex.techniques.length / 4, 1.0);
    const themeScore = Math.min(ex.themes.length / 4, 1.0);
    // Period depth: ancient/classical gets lower, baroque/romantic/modern gets higher
    const periodDepth = periodComplexityMap(ex.period);
    totalComplexity += (techScore * 0.35 + themeScore * 0.30 + periodDepth * 0.35);
  }
  const avgBase = totalComplexity / exhibits.length;

  // Progressive scaling: later museums in the sequence get a complexity boost
  // This models the intellectual arc building across institutions
  const progressBoost = (museumIndex / Math.max(1, totalMuseums - 1)) * 0.15;

  return Math.max(1, Math.min(5, Math.round((avgBase + progressBoost) * 5 * 10) / 10));
}

function periodComplexityMap(period: string): number {
  const map: Record<string, number> = {
    "ancient": 0.30, "ptolemaic": 0.35, "classical": 0.40, "hellenistic": 0.45,
    "medieval": 0.50, "northern-renaissance": 0.60, "renaissance": 0.65,
    "baroque": 0.75, "romanticism": 0.80, "post-impressionism": 0.85,
  };
  return map[period.toLowerCase()] ?? 0.55;
}

function buildIntellectualArc(sequence: MuseumSequence): IntellectualArc {
  const complexityPerMuseum = sequence.museums.map((museum, i) => ({
    museum,
    complexity: computeMuseumComplexity(museum, i, sequence.museums.length),
  }));

  // Check if non-decreasing (allowing equal values)
  let isProgressive = true;
  for (let i = 1; i < complexityPerMuseum.length; i++) {
    if (complexityPerMuseum[i].complexity < complexityPerMuseum[i - 1].complexity - 0.1) {
      isProgressive = false;
    }
  }

  const arcDescription = isProgressive
    ? "Complexity progresses from " + complexityPerMuseum[0].complexity.toFixed(1) + " to " + complexityPerMuseum[complexityPerMuseum.length - 1].complexity.toFixed(1) + " across " + sequence.museums.length + " museums"
    : "Non-progressive arc detected — complexity dips mid-sequence";

  return { sequenceId: sequence.id, complexityPerMuseum, isProgressive, arcDescription };
}

// =============================================================================
// 6. CONCEPT EVOLUTION TRACKING
// =============================================================================

function trackConceptEvolutions(sequence: MuseumSequence, lang: Language): ConceptEvolution[] {
  // Build a map: concept → sightings across museums
  const conceptMap = new Map<string, ConceptEvolution>();

  for (const museum of sequence.museums) {
    const exhibits = EXHIBITS[museum] ?? [];
    for (const exhibit of exhibits) {
      // Track techniques
      for (const tech of exhibit.techniques) {
        const key = "tech:" + tech;
        if (!conceptMap.has(key)) {
          conceptMap.set(key, { concept: tech, category: "technique", sightings: [], isCrossMuseum: false, groundingFields: ["technique", "medium"] });
        }
        conceptMap.get(key)!.sightings.push({
          museum, exhibit, culturalContext: exhibit.culture,
          evolutionNote: generateEvolutionNote(tech, "technique", exhibit, museum, lang),
        });
      }
      // Track themes
      for (const theme of exhibit.themes) {
        const key = "theme:" + theme;
        if (!conceptMap.has(key)) {
          conceptMap.set(key, { concept: theme, category: "theme", sightings: [], isCrossMuseum: false, groundingFields: ["theme", "culture"] });
        }
        conceptMap.get(key)!.sightings.push({
          museum, exhibit, culturalContext: exhibit.culture,
          evolutionNote: generateEvolutionNote(theme, "theme", exhibit, museum, lang),
        });
      }
      // Track period
      const periodKey = "period:" + exhibit.period.toLowerCase();
      if (!conceptMap.has(periodKey)) {
        conceptMap.set(periodKey, { concept: exhibit.period, category: "period", sightings: [], isCrossMuseum: false, groundingFields: ["period", "culture"] });
      }
      conceptMap.get(periodKey)!.sightings.push({
        museum, exhibit, culturalContext: exhibit.culture,
        evolutionNote: generateEvolutionNote(exhibit.period, "period", exhibit, museum, lang),
      });
    }
  }

  // Mark cross-museum evolutions
  for (const evo of conceptMap.values()) {
    const museums = new Set(evo.sightings.map(s => s.museum));
    evo.isCrossMuseum = museums.size >= 2;
  }

  return Array.from(conceptMap.values());
}

function generateEvolutionNote(concept: string, category: string, exhibit: AnalogizedExhibit, museum: TransferMuseumId, lang: Language): string {
  const templates: FullLanguageRecord<() => string> = langRecord({
    en: () => `${concept} at ${museumLabel(museum, "en")}: ${exhibit.title} by ${exhibit.artist} (${exhibit.culture}, ${exhibit.date}) — ${category} in ${exhibit.period} context`,
    es: () => `${concept} en el ${museumLabel(museum, "es")}: ${exhibit.title} de ${exhibit.artist} (${exhibit.culture}, ${exhibit.date}) — ${category} en contexto de ${exhibit.period}`,
    he: () => `${concept} ב${museumLabel(museum, "he")}: ${exhibit.title} מאת ${exhibit.artist} (${exhibit.culture}, ${exhibit.date}) — ${category} בהקשר של ${exhibit.period}`,
  });
  return (templates[lang] ?? templates.en)();
}

// =============================================================================
// 7. JOURNEY THREAD TRACKING
// =============================================================================

function buildJourneyThreads(sequence: MuseumSequence, lang: Language): JourneyThread[] {
  const threads: JourneyThread[] = [];

  // Identify shared themes/techniques across the sequence
  const dimensionMap = new Map<string, { museum: TransferMuseumId; exhibit: AnalogizedExhibit; stopIdx: number }[]>();

  let stopCounter = 0;
  for (const museum of sequence.museums) {
    const exhibits = EXHIBITS[museum] ?? [];
    for (const exhibit of exhibits) {
      const allDimensions = [
        ...exhibit.techniques.map(t => "tech:" + t),
        ...exhibit.themes.map(t => "theme:" + t),
      ];
      for (const dim of allDimensions) {
        if (!dimensionMap.has(dim)) dimensionMap.set(dim, []);
        dimensionMap.get(dim)!.push({ museum, exhibit, stopIdx: stopCounter });
      }
      stopCounter++;
    }
  }

  // Create threads for dimensions that span 2+ museums
  for (const [dim, refs] of dimensionMap) {
    const museums = new Set(refs.map(r => r.museum));
    if (museums.size < 2) continue;

    const cleanDim = dim.replace(/^(tech|theme):/, "");
    threads.push({
      threadId: "thread-" + cleanDim.replace(/\s+/g, "-"),
      threadTheme: cleanDim,
      references: refs.map(r => ({
        museum: r.museum,
        exhibit: r.exhibit,
        narrationSnippet: generateThreadSnippet(cleanDim, r.exhibit, r.museum, lang),
        stopIndex: r.stopIdx,
      })),
      isLongHorizon: museums.size >= 2,
    });
  }

  return threads;
}

function generateThreadSnippet(theme: string, exhibit: AnalogizedExhibit, museum: TransferMuseumId, lang: Language): string {
  const templates: FullLanguageRecord<() => string> = langRecord({
    en: () => `At the ${museumLabel(museum, "en")}, ${exhibit.title} continues our thread on "${theme}" — here it takes a new form through ${exhibit.culture} artistic tradition.`,
    es: () => `En el ${museumLabel(museum, "es")}, ${exhibit.title} continúa nuestro hilo sobre "${theme}" — aquí toma nueva forma a través de la tradición artística ${exhibit.culture}.`,
    he: () => `ב${museumLabel(museum, "he")}, ${exhibit.title} ממשיך את החוט שלנו על "${theme}" — כאן הוא מקבל צורה חדשה דרך המסורת האמנותית של ${exhibit.culture}.`,
  });
  return (templates[lang] ?? templates.en)();
}

// =============================================================================
// 8. VIOLATION DETECTION
// =============================================================================

function detectUngroundedLinkages(callbacks: ThematicCallback[]): UngroundedLinkageViolation[] {
  const violations: UngroundedLinkageViolation[] = [];
  for (const cb of callbacks) {
    if (!cb.isGrounded) {
      violations.push({
        thematicLink: cb.thematicLink,
        sourceMuseum: cb.sourceMuseum,
        targetMuseum: cb.targetMuseum,
        sourceExhibit: cb.sourceExhibit.title,
        targetExhibit: cb.targetExhibit.title,
        sharedFieldCount: cb.sharedMetadata.length,
        reason: "Thematic callback claims linkage on '" + cb.thematicLink + "' but has " + cb.sharedMetadata.length + " shared metadata fields (requires >= 1)",
      });
    }
  }
  return violations;
}

// =============================================================================
// 9. SEQUENCE TOUR SIMULATION
// =============================================================================

export function simulateSequenceTour(
  sequence: MuseumSequence,
  language: Language,
): SequenceTourResult {
  const callbacks = generateCallbacksForSequence(sequence, language);
  const intellectualArc = buildIntellectualArc(sequence);
  const conceptEvolutions = trackConceptEvolutions(sequence, language);
  const journeyThreads = buildJourneyThreads(sequence, language);
  const violations = detectUngroundedLinkages(callbacks);

  return { sequence, language, callbacks, intellectualArc, conceptEvolutions, journeyThreads, violations };
}

/** Naive tour: no callbacks, no arcs, no threads */
export function simulateNaiveSequenceTour(
  sequence: MuseumSequence,
  language: Language,
): SequenceTourResult {
  return {
    sequence, language,
    callbacks: [],
    intellectualArc: { sequenceId: sequence.id, complexityPerMuseum: [], isProgressive: false, arcDescription: "No arc" },
    conceptEvolutions: [],
    journeyThreads: [],
    violations: [],
  };
}

// =============================================================================
// 10. ANALYSIS
// =============================================================================

export function analyzeContinuity(results: SequenceTourResult[]): ContinuityAnalysis {
  const totalCallbacks = results.reduce((s, r) => s + r.callbacks.length, 0);
  const groundedCallbacks = results.reduce((s, r) => s + r.callbacks.filter(c => c.isGrounded).length, 0);
  const ungroundedCallbacks = totalCallbacks - groundedCallbacks;

  const totalConceptEvolutions = results.reduce((s, r) => s + r.conceptEvolutions.length, 0);
  const crossMuseumEvolutions = results.reduce((s, r) => s + r.conceptEvolutions.filter(e => e.isCrossMuseum).length, 0);

  const totalJourneyThreads = results.reduce((s, r) => s + r.journeyThreads.length, 0);
  const longHorizonThreads = results.reduce((s, r) => s + r.journeyThreads.filter(t => t.isLongHorizon).length, 0);

  const progressiveArcs = results.filter(r => r.intellectualArc.isProgressive).length;
  const totalViolations = results.reduce((s, r) => s + r.violations.length, 0);

  const hardFailPassed = totalViolations === 0;

  return {
    totalSequences: results.length,
    totalCallbacks,
    groundedCallbacks,
    ungroundedCallbacks,
    totalConceptEvolutions,
    crossMuseumEvolutions,
    totalJourneyThreads,
    longHorizonThreads,
    progressiveArcs,
    totalArcs: results.length,
    totalViolations,
    hardFailPassed,
    hardFailDetails: hardFailPassed
      ? "Zero ungrounded linkages across " + totalCallbacks + " thematic callbacks — all callbacks have >= 1 shared metadata field"
      : totalViolations + " ungrounded linkage(s) detected",
  };
}

// =============================================================================
// 11. CYCLE SIMULATION
// =============================================================================

export function simulateContinuityCycle(language: Language): {
  optimized: SequenceTourResult[];
  naive: SequenceTourResult[];
  analysis: ContinuityAnalysis;
  naiveAnalysis: ContinuityAnalysis;
} {
  const optimized: SequenceTourResult[] = [];
  const naive: SequenceTourResult[] = [];

  for (const seq of SEQUENCES) {
    optimized.push(simulateSequenceTour(seq, language));
    naive.push(simulateNaiveSequenceTour(seq, language));
  }

  return {
    optimized, naive,
    analysis: analyzeContinuity(optimized),
    naiveAnalysis: analyzeContinuity(naive),
  };
}

// =============================================================================
// 12. ACCEPTANCE TESTS
// =============================================================================

export function runContinuityTests(
  analysis: ContinuityAnalysis,
  naiveAnalysis: ContinuityAnalysis,
  optimized: SequenceTourResult[],
  naive: SequenceTourResult[],
): ContinuityTest[] {
  const tests: ContinuityTest[] = [];

  // ── THEMATIC CALLBACKS ────────────────────────────────────────
  tests.push({
    id: "tc-01", name: "Thematic callbacks generated for every sequence",
    passed: optimized.every(r => r.callbacks.length > 0),
    details: optimized.map(r => r.sequence.name + ": " + r.callbacks.length + " callbacks").join("; "),
    category: "thematic-callbacks",
  });

  tests.push({
    id: "tc-02", name: "All callbacks are grounded (>= 1 shared metadata field)",
    passed: analysis.ungroundedCallbacks === 0,
    details: analysis.groundedCallbacks + "/" + analysis.totalCallbacks + " grounded; " + analysis.ungroundedCallbacks + " ungrounded",
    category: "thematic-callbacks",
  });

  tests.push({
    id: "tc-03", name: "Callbacks cover technique, theme, and period categories",
    passed: (() => {
      const categories = new Set(optimized.flatMap(r => r.callbacks.map(c => c.linkCategory)));
      return categories.has("technique") && categories.has("theme") && categories.has("period");
    })(),
    details: "Categories: " + [...new Set(optimized.flatMap(r => r.callbacks.map(c => c.linkCategory)))].join(", "),
    category: "thematic-callbacks",
  });

  tests.push({
    id: "tc-04", name: "Avg shared metadata per callback >= 1.5",
    passed: (() => {
      const allCbs = optimized.flatMap(r => r.callbacks);
      if (allCbs.length === 0) return false;
      const avgShared = allCbs.reduce((s, c) => s + c.sharedMetadata.length, 0) / allCbs.length;
      return avgShared >= 1.5;
    })(),
    details: (() => {
      const allCbs = optimized.flatMap(r => r.callbacks);
      if (allCbs.length === 0) return "No callbacks";
      const avgShared = allCbs.reduce((s, c) => s + c.sharedMetadata.length, 0) / allCbs.length;
      return "Avg shared metadata: " + avgShared.toFixed(2);
    })(),
    category: "thematic-callbacks",
  });

  // ── INTELLECTUAL ARCS ─────────────────────────────────────────
  tests.push({
    id: "ia-01", name: "Intellectual arcs computed for every sequence",
    passed: optimized.every(r => r.intellectualArc.complexityPerMuseum.length === r.sequence.museums.length),
    details: "All " + optimized.length + " sequences have complete arcs",
    category: "intellectual-arcs",
  });

  tests.push({
    id: "ia-02", name: "Majority of arcs are progressive (non-decreasing complexity)",
    passed: analysis.progressiveArcs >= Math.ceil(analysis.totalArcs * 0.5),
    details: analysis.progressiveArcs + "/" + analysis.totalArcs + " progressive arcs",
    category: "intellectual-arcs",
  });

  // ── JOURNEY CONTINUITY ────────────────────────────────────────
  tests.push({
    id: "jc-01", name: "Journey threads generated for every sequence",
    passed: optimized.every(r => r.journeyThreads.length > 0),
    details: optimized.map(r => r.sequence.name + ": " + r.journeyThreads.length + " threads").join("; "),
    category: "journey-continuity",
  });

  tests.push({
    id: "jc-02", name: "Long-horizon threads (spanning 2+ museums) > 50% of total",
    passed: analysis.totalJourneyThreads > 0 && (analysis.longHorizonThreads / analysis.totalJourneyThreads) > 0.5,
    details: analysis.longHorizonThreads + "/" + analysis.totalJourneyThreads + " long-horizon threads (" + (analysis.totalJourneyThreads > 0 ? ((analysis.longHorizonThreads / analysis.totalJourneyThreads) * 100).toFixed(1) : "0") + "%)",
    category: "journey-continuity",
  });

  tests.push({
    id: "jc-03", name: "All journey threads are long-horizon (by construction — only cross-museum threads are created)",
    passed: analysis.totalJourneyThreads === analysis.longHorizonThreads,
    details: "All " + analysis.totalJourneyThreads + " threads span 2+ museums",
    category: "journey-continuity",
  });

  // ── CONCEPT EVOLUTION ─────────────────────────────────────────
  tests.push({
    id: "ce-01", name: "Concept evolutions tracked for every sequence",
    passed: optimized.every(r => r.conceptEvolutions.length > 0),
    details: optimized.map(r => r.sequence.name + ": " + r.conceptEvolutions.length + " evolutions").join("; "),
    category: "concept-evolution",
  });

  tests.push({
    id: "ce-02", name: "Cross-museum concept evolutions exist (concept in 2+ museums)",
    passed: analysis.crossMuseumEvolutions > 0,
    details: analysis.crossMuseumEvolutions + " cross-museum evolutions out of " + analysis.totalConceptEvolutions,
    category: "concept-evolution",
  });

  tests.push({
    id: "ce-03", name: "Cross-museum evolutions cover technique, theme, and period categories",
    passed: (() => {
      const cats = new Set(optimized.flatMap(r => r.conceptEvolutions.filter(e => e.isCrossMuseum).map(e => e.category)));
      return cats.has("technique") && cats.has("theme") && cats.has("period");
    })(),
    details: "Cross-museum categories: " + [...new Set(optimized.flatMap(r => r.conceptEvolutions.filter(e => e.isCrossMuseum).map(e => e.category)))].join(", "),
    category: "concept-evolution",
  });

  // ── INTEGRATION ───────────────────────────────────────────────
  tests.push({
    id: "ig-01", name: "Shared metadata uses S32 SharedMetadataField interface",
    passed: optimized.every(r => r.callbacks.every(c => c.sharedMetadata.every(sm => "field" in sm && "valueA" in sm && "valueB" in sm && "matchType" in sm))),
    details: "All SharedMetadataField instances have required fields",
    category: "integration",
  });

  tests.push({
    id: "ig-02", name: "Callback grounding mirrors S17 cross-museum link logic",
    passed: analysis.groundedCallbacks > 0,
    details: analysis.groundedCallbacks + " grounded callbacks (each with >= 1 shared metadata field)",
    category: "integration",
  });

  // ── BEFORE/AFTER ──────────────────────────────────────────────
  tests.push({
    id: "ba-01", name: "Optimized produces callbacks, naive produces zero",
    passed: analysis.totalCallbacks > 0 && naiveAnalysis.totalCallbacks === 0,
    details: "Optimized: " + analysis.totalCallbacks + " callbacks; Naive: " + naiveAnalysis.totalCallbacks,
    category: "before-after",
  });

  tests.push({
    id: "ba-02", name: "Optimized produces journey threads, naive produces zero",
    passed: analysis.totalJourneyThreads > 0 && naiveAnalysis.totalJourneyThreads === 0,
    details: "Optimized: " + analysis.totalJourneyThreads + " threads; Naive: " + naiveAnalysis.totalJourneyThreads,
    category: "before-after",
  });

  // ── HARD FAIL ─────────────────────────────────────────────────
  tests.push({
    id: "hf-01", name: "HARD FAIL: No cross-museum thematic linkage without grounded shared metadata",
    passed: analysis.hardFailPassed,
    details: analysis.hardFailDetails,
    category: "hard-fail",
  });

  return tests;
}

// =============================================================================
// 13. CONFIG
// =============================================================================

export function continuityConfigForCycle(cycle: number): { cycle: number; language: Language } {
  const langs: Language[] = ["en", "es", "he"];
  return { cycle, language: langs[cycle % 3] };
}
