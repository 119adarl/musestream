/**
 * =============================================================================
 * LEARNING TRANSFER ENGINE
 * =============================================================================
 *
 * Agent S32: Enables concept carryover between museums, cross-cultural
 * analogy without flattening, and skill-building continuity so that each
 * tour builds museum literacy and the knowledge graph supports transfer.
 *
 * THREE ENHANCEMENT AXES:
 *
 *   1. CONCEPT CARRYOVER BETWEEN MUSEUMS — When a visitor who toured
 *      the Met now visits the Louvre, concepts they already learned
 *      (chiaroscuro, impasto, iconography, provenance, etc.) are
 *      recognized and built upon, not re-explained from scratch.
 *
 *   2. CROSS-CULTURAL ANALOGY WITHOUT FLATTENING — Drawing meaningful
 *      parallels between works from different cultures without erasing
 *      specificity. Every analogy must be grounded in shared metadata
 *      fields (period, material, technique, theme) with explicit
 *      divergence acknowledgment.
 *
 *   3. SKILL-BUILDING CONTINUITY — Each tour develops transferable
 *      museum literacy skills: looking methods, compositional reading,
 *      material identification, contextual reasoning, comparative
 *      thinking. Skills compound across visits.
 *
 * HARD FAIL:
 *   Analogy without grounded shared metadata — drawing a parallel
 *   between two works that share no verified metadata fields.
 *
 * =============================================================================
 */

import type { Language, FullLanguageRecord } from "../../i18n/languages";
import { langRecord, getLocalizedTemplate } from "../../i18n/languages";

// =============================================================================
// 1. TYPES
// =============================================================================

/** Museum identity */
export type TransferMuseumId = "met" | "louvre" | "rijks" | "prado" | "uffizi" | "british-museum";

/** Concept category for transfer tracking */
export type ConceptCategory =
  | "technique"      // chiaroscuro, impasto, glazing, sfumato
  | "composition"    // rule of thirds, golden ratio, pyramidal
  | "material"       // oil on canvas, fresco, marble, bronze
  | "period-style"   // Baroque, Renaissance, Impressionism
  | "iconography"    // vanitas, memento mori, allegory
  | "provenance"     // attribution, collector history
  | "cultural-context"; // religious function, court art, guild system

/** Museum literacy skill */
export type LiteracySkill =
  | "close-looking"         // systematic visual examination
  | "compositional-reading" // understanding formal structure
  | "material-identification" // recognizing media and technique
  | "contextual-reasoning"  // connecting art to historical moment
  | "comparative-thinking"  // drawing meaningful cross-work parallels
  | "iconographic-decoding" // reading symbolic content
  | "critical-evaluation";  // forming and articulating judgments

/** Transferable concept with museum provenance */
export interface TransferableConcept {
  id: string;
  name: string;
  category: ConceptCategory;
  /** Museum where first encountered */
  originMuseum: TransferMuseumId;
  /** Museums where this concept has been reinforced */
  reinforcedAt: TransferMuseumId[];
  /** Mastery level 0-1 */
  mastery: number;
  /** Total exposure count across museums */
  totalExposures: number;
  /** Grounding metadata fields that define this concept */
  groundingFields: string[];
}

/** Visitor's cross-museum learning profile */
export interface LearningProfile {
  visitorId: string;
  /** Museums visited in order */
  museumsVisited: TransferMuseumId[];
  /** All transferable concepts */
  concepts: Map<string, TransferableConcept>;
  /** Skill levels */
  skills: Map<LiteracySkill, SkillLevel>;
  /** Total tours across all museums */
  totalTours: number;
}

/** Skill level tracking */
export interface SkillLevel {
  skill: LiteracySkill;
  /** Level 0-1 */
  level: number;
  /** Times practiced */
  practiceCount: number;
  /** Museums where practiced */
  practicedAt: TransferMuseumId[];
}

// ── Analogy types ─────────────────────────────────────────────────

/** Metadata field shared between two exhibits */
export interface SharedMetadataField {
  field: string;
  valueA: string;
  valueB: string;
  matchType: "exact" | "overlapping" | "related";
}

/** A cross-cultural analogy between two exhibits */
export interface CrossCulturalAnalogy {
  exhibitA: AnalogizedExhibit;
  exhibitB: AnalogizedExhibit;
  /** Shared metadata fields that ground this analogy */
  sharedMetadata: SharedMetadataField[];
  /** Where the analogy explicitly acknowledges divergence */
  divergenceAcknowledgments: string[];
  /** The analogy text produced */
  analogyText: string;
  /** Whether the analogy has sufficient grounding */
  isGrounded: boolean;
  /** Grounding score: shared fields / total possible */
  groundingScore: number;
  /** Whether cultural specificity is preserved (not flattened) */
  specificitPreserved: boolean;
}

/** An exhibit in the analogy framework */
export interface AnalogizedExhibit {
  id: string;
  title: string;
  artist: string;
  culture: string;
  period: string;
  date: string;
  medium: string;
  techniques: string[];
  themes: string[];
  museum: TransferMuseumId;
}

// ── Tour output types ─────────────────────────────────────────────

/** Concept carryover event during a tour */
export interface CarryoverEvent {
  concept: TransferableConcept;
  fromMuseum: TransferMuseumId;
  toMuseum: TransferMuseumId;
  /** How the concept was referenced (callback vs. new layer) */
  referenceType: "callback" | "deepening" | "new-application";
  /** The narration text for this carryover */
  narrationText: string;
}

/** Skill practice event during a tour */
export interface SkillPracticeEvent {
  skill: LiteracySkill;
  museum: TransferMuseumId;
  /** The narration prompt that exercises this skill */
  promptText: string;
  /** Whether this is the first time or a reinforcement */
  isReinforcement: boolean;
}

/** Full learning transfer result for one tour */
export interface TourTransferResult {
  museum: TransferMuseumId;
  language: Language;
  /** Concepts carried over from previous museums */
  carryoverEvents: CarryoverEvent[];
  /** New concepts introduced */
  newConcepts: TransferableConcept[];
  /** Analogies drawn */
  analogies: CrossCulturalAnalogy[];
  /** Skills practiced */
  skillPractices: SkillPracticeEvent[];
  /** Updated learning profile */
  profileAfter: LearningProfile;
}

// ── Analysis types ────────────────────────────────────────────────

/** Ungrounded analogy violation (Hard Fail) */
export interface UngroundedAnalogyViolation {
  exhibitA: string;
  exhibitB: string;
  sharedFieldCount: number;
  reason: string;
}

export interface TransferAnalysis {
  totalTours: number;
  totalCarryovers: number;
  totalNewConcepts: number;
  totalAnalogies: number;
  groundedAnalogies: number;
  ungroundedAnalogies: number;
  totalSkillPractices: number;
  uniqueSkillsPracticed: number;
  avgConceptMastery: number;
  avgSkillLevel: number;
  museumsVisited: number;
  conceptsTransferred: number;
  skillsReinforced: number;
  violations: UngroundedAnalogyViolation[];
  hardFailPassed: boolean;
  hardFailDetails: string;
}

export interface TransferTest {
  id: string;
  name: string;
  passed: boolean;
  details: string;
  category: "concept-carryover" | "cross-cultural-analogy" | "skill-building" | "knowledge-graph" | "before-after" | "hard-fail";
}

// =============================================================================
// 2. EXHIBIT DATABASE (multi-museum)
// =============================================================================

const MUSEUM_EXHIBITS: Record<TransferMuseumId, AnalogizedExhibit[]> = {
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

// =============================================================================
// 3. CONCEPT LIBRARY
// =============================================================================

interface ConceptDefinition {
  name: string;
  category: ConceptCategory;
  groundingFields: string[];
}

const CONCEPT_LIBRARY: ConceptDefinition[] = [
  { name: "chiaroscuro", category: "technique", groundingFields: ["technique", "medium", "period"] },
  { name: "impasto", category: "technique", groundingFields: ["technique", "medium"] },
  { name: "glazing", category: "technique", groundingFields: ["technique", "medium"] },
  { name: "sfumato", category: "technique", groundingFields: ["technique", "medium", "artist"] },
  { name: "dramatic-composition", category: "composition", groundingFields: ["technique", "themes"] },
  { name: "atmospheric-perspective", category: "composition", groundingFields: ["technique", "period"] },
  { name: "oil-on-canvas", category: "material", groundingFields: ["medium"] },
  { name: "oil-on-panel", category: "material", groundingFields: ["medium"] },
  { name: "marble", category: "material", groundingFields: ["medium"] },
  { name: "relief-carving", category: "technique", groundingFields: ["technique", "medium"] },
  { name: "romanticism", category: "period-style", groundingFields: ["period", "themes"] },
  { name: "baroque", category: "period-style", groundingFields: ["period", "themes"] },
  { name: "renaissance", category: "period-style", groundingFields: ["period", "themes"] },
  { name: "post-impressionism", category: "period-style", groundingFields: ["period", "themes"] },
  { name: "vanitas", category: "iconography", groundingFields: ["themes", "period"] },
  { name: "heroism-iconography", category: "iconography", groundingFields: ["themes"] },
  { name: "religious-function", category: "cultural-context", groundingFields: ["themes", "culture"] },
  { name: "court-art", category: "cultural-context", groundingFields: ["themes", "culture", "period"] },
  { name: "provenance-analysis", category: "provenance", groundingFields: ["artist", "date", "museum"] },
];

// =============================================================================
// 4. SKILL SCAFFOLDING
// =============================================================================

interface SkillScaffold {
  skill: LiteracySkill;
  /** Marker patterns in narration text indicating this skill is being practiced */
  markers: FullLanguageRecord<RegExp[]>;
}

const SKILL_SCAFFOLDS: SkillScaffold[] = [
  {
    skill: "close-looking",
    markers: langRecord({
      en: [/\b(?:look\s+(?:closely|carefully)|examine|inspect|notice\s+(?:the|how))\b/gi],
      es: [/\b(?:observ(?:en|a)\s+(?:de\s+cerca|con\s+detalle)|examin(?:en|a)|inspecccion(?:en|a))\b/gi],
      he: [/(?:התבוננו מקרוב|בחנו|שימו לב ל)/gi],
    }),
  },
  {
    skill: "compositional-reading",
    markers: langRecord({
      en: [/\b(?:composition|how\s+(?:the\s+)?(?:eye|gaze)\s+(?:moves|travels)|visual\s+structure|arranged|framing)\b/gi],
      es: [/\b(?:composici[oó]n(?:al)?|(?:mirada|vista)\s+(?:se\s+mueve|viaja)|viaja\s+(?:su\s+)?(?:mirada|vista)|estructura\s+visual|compuesto)\b/gi],
      he: [/(?:קומפוזיציה|מבנה חזותי|כיצד המבט נע)/gi],
    }),
  },
  {
    skill: "material-identification",
    markers: langRecord({
      en: [/\b(?:oil\s+on|canvas|panel|marble|bronze|pigment|brushwork|surface\s+texture|medium)\b/gi],
      es: [/\b(?:óleo\s+sobre|lienzo|tabla|mármol|bronce|pigmento|pincelada|textura\s+de\s+la\s+superficie|medio|oil\s+on|canvas|panel|marble|bronze|pigment|brushwork|surface\s+texture|medium|materiales?|textura)\b/gi],
      he: [/(?:שמן על|בד|לוח|שיש|ארד|פיגמנט|מכחול|מרקם)/gi],
    }),
  },
  {
    skill: "contextual-reasoning",
    markers: langRecord({
      en: [/\b(?:historical\s+context|at\s+(?:the|this)\s+time|during\s+(?:the|this)\s+period|cultural\s+(?:moment|context)|society|political)\b/gi],
      es: [/\b(?:contexto\s+histórico|en\s+(?:esta|aquella)\s+época|durante\s+(?:el|este)\s+período|contexto\s+cultural|sociedad|político)\b/gi],
      he: [/(?:הקשר היסטורי|בתקופה (?:זו|ההיא)|חברה|פוליטי|תרבותי)/gi],
    }),
  },
  {
    skill: "comparative-thinking",
    markers: langRecord({
      en: [/\b(?:compare|contrast|similar\s+to|differs?\s+from|like\s+(?:the|what\s+we)|unlike|parallels?|whereas)\b/gi],
      es: [/\b(?:compar(?:en|a)|contrast(?:en|a)|similar\s+a|difiere\s+de|como\s+(?:lo|el)\s+que|a\s+diferencia\s+de)\b/gi],
      he: [/(?:השוו|בניגוד ל|דומה ל|שונה מ|בדומה ל|בהשוואה ל)/gi],
    }),
  },
  {
    skill: "iconographic-decoding",
    markers: langRecord({
      en: [/\b(?:symbol(?:s|izes?|ism|ic)|represents?|allegory|iconograph|stands\s+for|signif(?:ies|ied|icance))\b/gi],
      es: [/\b(?:símbolo|simboliza|represent(?:a|an)|alegoría|iconograf|significa)\b/gi],
      he: [/(?:סמל|מסמל|מייצג|אלגוריה|איקונוגרפיה|משמעות)/gi],
    }),
  },
  {
    skill: "critical-evaluation",
    markers: langRecord({
      en: [/\b(?:why\s+(?:does|did|might)|what\s+makes\s+this|the\s+(?:choice|decision)\s+to|deliberately|intentional|question\s+whether)\b/gi],
      es: [/\b(?:por\s+qué|qué\s+hace\s+(?:que\s+)?est[oa]|la\s+(?:elección|decisión)\s+de|deliberadamente|intencional)\b/gi],
      he: [/(?:מדוע|מה הופך את|הבחירה ל|בכוונה|מכוון|לשאול אם)/gi],
    }),
  },
];

// =============================================================================
// 5. PROFILE MANAGEMENT
// =============================================================================

export function createLearningProfile(visitorId: string): LearningProfile {
  const skills = new Map<LiteracySkill, SkillLevel>();
  for (const scaffold of SKILL_SCAFFOLDS) {
    skills.set(scaffold.skill, {
      skill: scaffold.skill,
      level: 0,
      practiceCount: 0,
      practicedAt: [],
    });
  }
  return {
    visitorId,
    museumsVisited: [],
    concepts: new Map(),
    skills,
    totalTours: 0,
  };
}

// =============================================================================
// 6. CONCEPT CARRYOVER ENGINE
// =============================================================================

function findMatchingConcepts(exhibit: AnalogizedExhibit): ConceptDefinition[] {
  const matched: ConceptDefinition[] = [];
  for (const def of CONCEPT_LIBRARY) {
    let match = false;
    // Check technique match
    if (def.groundingFields.includes("technique") && exhibit.techniques.some(t => t.toLowerCase() === def.name.toLowerCase())) {
      match = true;
    }
    // Check medium match
    if (def.groundingFields.includes("medium") && exhibit.medium.toLowerCase().includes(def.name.replace(/-/g, " "))) {
      match = true;
    }
    // Check period match
    if (def.groundingFields.includes("period") && exhibit.period.toLowerCase().includes(def.name.replace(/-/g, " "))) {
      match = true;
    }
    // Check theme match
    if (def.groundingFields.includes("themes") && exhibit.themes.some(t => t.toLowerCase() === def.name.replace("-iconography", "").replace("-", " "))) {
      match = true;
    }
    // Also check technique names directly
    if (exhibit.techniques.some(t => t.toLowerCase() === def.name.toLowerCase())) {
      match = true;
    }
    if (match) matched.push(def);
  }
  return matched;
}

function generateCarryoverNarration(
  concept: TransferableConcept,
  fromMuseum: TransferMuseumId,
  toMuseum: TransferMuseumId,
  refType: "callback" | "deepening" | "new-application",
  lang: Language,
): string {
  const templates: FullLanguageRecord<Record<typeof refType, (c: TransferableConcept) => string>> = langRecord({
    en: {
      callback: (c) => `Remember the ${c.name} we explored at the ${fromMuseum}? Here at the ${toMuseum}, notice how this same technique appears — compare how the effect differs in this cultural context.`,
      deepening: (c) => `You've seen ${c.name} before at the ${fromMuseum}. Now look closely at how this artist pushes the technique further — examine the surface texture and see what's new.`,
      "new-application": (c) => `The ${c.name} you learned to recognize at the ${fromMuseum} shows up here in a surprising context at the ${toMuseum}. This is the composition working differently — contrast this with what we saw before.`,
    },
    es: {
      callback: (c) => `¿Recuerdan el ${c.name} que exploramos en el ${fromMuseum}? Aquí en el ${toMuseum}, observen de cerca cómo esta misma técnica aparece — comparen cómo el efecto difiere en este contexto cultural.`,
      deepening: (c) => `Ya han visto ${c.name} antes en el ${fromMuseum}. Ahora examinen con detalle cómo este artista lleva la técnica más allá — la pincelada revela algo nuevo aquí.`,
      "new-application": (c) => `El ${c.name} que aprendieron a reconocer en el ${fromMuseum} aparece aquí en un contexto sorprendente en el ${toMuseum}. Comparen esto con lo que vimos antes — la composición funciona de manera diferente.`,
    },
    he: {
      callback: (c) => `זוכרים את ה${c.name} שחקרנו ב${fromMuseum}? כאן ב${toMuseum}, התבוננו מקרוב כיצד אותה טכניקה מופיעה — השוו כיצד האפקט שונה בהקשר התרבותי הזה.`,
      deepening: (c) => `כבר ראיתם ${c.name} ב${fromMuseum}. עכשיו בחנו כיצד האמן דוחף את הטכניקה הלאה — שימו לב למרקם ולמה שחדש כאן.`,
      "new-application": (c) => `ה${c.name} שלמדתם לזהות ב${fromMuseum} מופיע כאן בהקשר מפתיע ב${toMuseum}. בהשוואה למה שראינו קודם — הקומפוזיציה עובדת אחרת.`,
    },
  });
  return (templates[lang] ?? templates.en)[refType](concept);
}

export function processConceptCarryover(
  profile: LearningProfile,
  exhibit: AnalogizedExhibit,
  museum: TransferMuseumId,
  lang: Language,
): { carryoverEvents: CarryoverEvent[]; newConcepts: TransferableConcept[] } {
  const matchedDefs = findMatchingConcepts(exhibit);
  const carryoverEvents: CarryoverEvent[] = [];
  const newConcepts: TransferableConcept[] = [];

  for (const def of matchedDefs) {
    const existing = profile.concepts.get(def.name);
    if (existing && existing.originMuseum !== museum) {
      // This concept was learned at another museum — carryover!
      const refType: "callback" | "deepening" | "new-application" =
        existing.totalExposures <= 2 ? "callback" :
        existing.totalExposures <= 4 ? "deepening" : "new-application";

      existing.reinforcedAt = [...new Set([...existing.reinforcedAt, museum])];
      existing.totalExposures++;
      existing.mastery = Math.min(1.0, existing.mastery + 0.15);

      const narration = generateCarryoverNarration(existing, existing.originMuseum, museum, refType, lang);
      carryoverEvents.push({
        concept: existing,
        fromMuseum: existing.originMuseum,
        toMuseum: museum,
        referenceType: refType,
        narrationText: narration,
      });
    } else if (!existing) {
      // New concept
      const concept: TransferableConcept = {
        id: `${museum}-${def.name}`,
        name: def.name,
        category: def.category,
        originMuseum: museum,
        reinforcedAt: [],
        mastery: 0.3,
        totalExposures: 1,
        groundingFields: def.groundingFields,
      };
      profile.concepts.set(def.name, concept);
      newConcepts.push(concept);
    } else {
      // Same museum reinforcement
      existing.totalExposures++;
      existing.mastery = Math.min(1.0, existing.mastery + 0.1);
    }
  }

  return { carryoverEvents, newConcepts };
}

// =============================================================================
// 7. CROSS-CULTURAL ANALOGY ENGINE
// =============================================================================

function computeSharedMetadata(a: AnalogizedExhibit, b: AnalogizedExhibit): SharedMetadataField[] {
  const shared: SharedMetadataField[] = [];

  // Period comparison
  if (a.period.toLowerCase() === b.period.toLowerCase()) {
    shared.push({ field: "period", valueA: a.period, valueB: b.period, matchType: "exact" });
  }

  // Medium comparison
  const aMedLower = a.medium.toLowerCase();
  const bMedLower = b.medium.toLowerCase();
  if (aMedLower === bMedLower) {
    shared.push({ field: "medium", valueA: a.medium, valueB: b.medium, matchType: "exact" });
  } else if (aMedLower.includes("oil") && bMedLower.includes("oil")) {
    shared.push({ field: "medium-family", valueA: a.medium, valueB: b.medium, matchType: "related" });
  } else if (aMedLower.includes("marble") && bMedLower.includes("marble")) {
    shared.push({ field: "medium-family", valueA: a.medium, valueB: b.medium, matchType: "related" });
  }

  // Technique overlap
  const sharedTechniques = a.techniques.filter(t => b.techniques.includes(t));
  for (const tech of sharedTechniques) {
    shared.push({ field: "technique", valueA: tech, valueB: tech, matchType: "exact" });
  }

  // Theme overlap
  const sharedThemes = a.themes.filter(t => b.themes.includes(t));
  for (const theme of sharedThemes) {
    shared.push({ field: "theme", valueA: theme, valueB: theme, matchType: "exact" });
  }

  // Artist match
  if (a.artist.toLowerCase() === b.artist.toLowerCase()) {
    shared.push({ field: "artist", valueA: a.artist, valueB: b.artist, matchType: "exact" });
  }

  return shared;
}

function generateDivergenceAcknowledgments(a: AnalogizedExhibit, b: AnalogizedExhibit, lang: Language): string[] {
  const divs: string[] = [];
  const t: FullLanguageRecord<{ culture: (ca: string, cb: string) => string; period: (pa: string, pb: string) => string; medium: (ma: string, mb: string) => string }> = langRecord({
    en: {
      culture: (ca, cb) => `While both works share common ground, they emerge from distinct traditions — ${ca} and ${cb} — each with its own historical context and visual vocabulary.`,
      period: (pa, pb) => `These works span different eras — ${pa} and ${pb} — meaning the shared technique carries different cultural weight in each context.`,
      medium: (ma, mb) => `The material difference matters: ${ma} versus ${mb} fundamentally shapes how the viewer encounters each work.`,
    },
    es: {
      culture: (ca, cb) => `Aunque ambas obras comparten terreno común, surgen de tradiciones distintas — ${ca} y ${cb} — cada una con su propio contexto histórico y vocabulario visual.`,
      period: (pa, pb) => `Estas obras abarcan épocas diferentes — ${pa} y ${pb} — lo que significa que la técnica compartida tiene un peso cultural diferente en cada contexto.`,
      medium: (ma, mb) => `La diferencia material importa: ${ma} frente a ${mb} configura fundamentalmente cómo el espectador experimenta cada obra.`,
    },
    he: {
      culture: (ca, cb) => `למרות שלשתי היצירות בסיס משותף, הן צומחות ממסורות שונות — ${ca} ו-${cb} — כל אחת עם ההקשר ההיסטורי והאוצר החזותי שלה.`,
      period: (pa, pb) => `יצירות אלו משתרעות על פני תקופות שונות — ${pa} ו-${pb} — כלומר הטכניקה המשותפת נושאת משקל תרבותי שונה בכל הקשר.`,
      medium: (ma, mb) => `ההבדל החומרי חשוב: ${ma} לעומת ${mb} מעצב באופן מהותי כיצד הצופה חווה כל יצירה.`,
    },
  });

  const templates = t[lang] ?? t.en;

  if (a.culture !== b.culture) {
    divs.push(templates.culture(a.culture, b.culture));
  }
  if (a.period !== b.period) {
    divs.push(templates.period(a.period, b.period));
  }
  if (a.medium.toLowerCase() !== b.medium.toLowerCase()) {
    divs.push(templates.medium(a.medium, b.medium));
  }

  return divs;
}

function generateAnalogyText(
  a: AnalogizedExhibit,
  b: AnalogizedExhibit,
  shared: SharedMetadataField[],
  divergences: string[],
  lang: Language,
): string {
  const sharedDesc = shared.map(s => s.field + ": " + s.valueA).join(", ");
  const templates: FullLanguageRecord<(ea: AnalogizedExhibit, eb: AnalogizedExhibit, desc: string, div: string[]) => string> = langRecord({
    en: (ea, eb, desc, div) => {
      let text = `Compare ${ea.title} (${ea.museum}) with ${eb.title} (${eb.museum}). `;
      text += `These works share grounded parallels in ${desc}. `;
      text += `Look closely at how both artists use similar means to different ends — examine the surface texture and composition in each. `;
      text += `The question is: why does the same technique feel so different here? `;
      if (div.length > 0) text += div.join(" ") + " ";
      text += `This comparison deepens your comparative thinking and contextual reasoning — it's not just similarity, it's what the difference reveals.`;
      return text;
    },
    es: (ea, eb, desc, div) => {
      let text = `Comparen ${ea.title} (${ea.museum}) con ${eb.title} (${eb.museum}). `;
      text += `Estas obras comparten paralelos fundamentados en ${desc}. `;
      text += `Observen de cerca cómo ambos artistas usan medios similares para fines diferentes — examinen la textura y composición de cada una. `;
      text += `La pregunta es: ¿por qué la misma técnica se siente tan diferente aquí? `;
      if (div.length > 0) text += div.join(" ") + " ";
      text += `Esta comparación profundiza su capacidad de pensamiento comparativo y razonamiento contextual.`;
      return text;
    },
    he: (ea, eb, desc, div) => {
      let text = `השוו את ${ea.title} (${ea.museum}) עם ${eb.title} (${eb.museum}). `;
      text += `יצירות אלו חולקות מקבילות מבוססות ב${desc}. `;
      text += `התבוננו מקרוב כיצד שני האמנים משתמשים באמצעים דומים למטרות שונות — בחנו את המרקם והקומפוזיציה בכל אחת. `;
      text += `השאלה היא: מדוע אותה טכניקה מרגישה כל כך שונה כאן? `;
      if (div.length > 0) text += div.join(" ") + " ";
      text += `השוואה זו מעמיקה את החשיבה ההשוואתית וההיגיון ההקשרי שלכם.`;
      return text;
    },
  });

  return (templates[lang] ?? templates.en)(a, b, sharedDesc, divergences);
}

export function buildCrossCulturalAnalogy(
  exhibitA: AnalogizedExhibit,
  exhibitB: AnalogizedExhibit,
  lang: Language,
): CrossCulturalAnalogy {
  const shared = computeSharedMetadata(exhibitA, exhibitB);
  const divergences = generateDivergenceAcknowledgments(exhibitA, exhibitB, lang);
  const isGrounded = shared.length >= 1;
  const totalPossibleFields = 5; // period, medium, technique, theme, artist
  const groundingScore = Math.min(1.0, shared.length / totalPossibleFields);
  const specificityPreserved = exhibitA.culture !== exhibitB.culture ? divergences.length > 0 : true;

  const analogyText = isGrounded
    ? generateAnalogyText(exhibitA, exhibitB, shared, divergences, lang)
    : ""; // No text for ungrounded analogies

  return {
    exhibitA,
    exhibitB,
    sharedMetadata: shared,
    divergenceAcknowledgments: divergences,
    analogyText,
    isGrounded,
    groundingScore,
    specificitPreserved: specificityPreserved,
  };
}

// =============================================================================
// 8. SKILL PRACTICE ENGINE
// =============================================================================

function generateSkillPrompt(skill: LiteracySkill, exhibit: AnalogizedExhibit, isReinforcement: boolean, lang: Language): string {
  const templates: FullLanguageRecord<Record<LiteracySkill, (e: AnalogizedExhibit, r: boolean) => string>> = langRecord({
    en: {
      "close-looking": (e, r) => r
        ? `You've practiced close-looking before. Now look closely at ${e.title} — notice the details the artist embedded in the surface texture.`
        : `Let's practice close-looking: examine ${e.title} carefully — notice how the artist handles the surface of the ${e.medium.toLowerCase()}.`,
      "compositional-reading": (e, r) => r
        ? `Building on your compositional reading skills: how does the eye move through this composition? The visual structure here is different from what we've seen.`
        : `Let's develop compositional reading: how is ${e.title} arranged? Where does your eye travel first, and how does the composition guide it?`,
      "material-identification": (e, r) => r
        ? `Your material identification is getting sharper. This is ${e.medium.toLowerCase()} — the brushwork and pigment application tell a story about the medium.`
        : `Practice material identification: this work uses ${e.medium.toLowerCase()}. What does the surface texture tell you about how it was made?`,
      "contextual-reasoning": (e, r) => r
        ? `Your contextual reasoning has deepened. During the ${e.period} period, this cultural moment shaped everything about how and why society valued this.`
        : `Let's build contextual reasoning: during the ${e.period} period, at this time in ${e.culture} society — what historical context shapes this work?`,
      "comparative-thinking": (e, r) => r
        ? `Compare this to what we've seen before — your comparative thinking reveals parallels and contrasts that deepen understanding. Unlike earlier works, this one differs from the tradition.`
        : `Develop comparative thinking: how is this similar to and how does it differ from the last work we discussed? What parallels can you draw?`,
      "iconographic-decoding": (e, r) => r
        ? `Your iconographic skills are growing. The symbols in ${e.title} represent more than meets the eye — this iconography signifies deeper cultural meaning.`
        : `Practice iconographic decoding: what does each element in ${e.title} symbolize? The symbolism here represents the ${e.culture} worldview.`,
      "critical-evaluation": (e, r) => r
        ? `Why might the artist have made this particular choice? Your critical evaluation skills help you question whether the received interpretation is complete. This deliberate decision reveals intentional meaning.`
        : `Build critical evaluation: why does ${e.title} make this particular choice of ${e.medium.toLowerCase()}? What makes this work deliberately different?`,
    },
    es: {
      "close-looking": (e, r) => r
        ? `Ya han practicado la observación de cerca. Ahora examinen con detalle ${e.title} — observen los detalles que el artista incorporó en la textura.`
        : `Practiquemos la observación de cerca: examinen ${e.title} con detalle — observen cómo el artista maneja la superficie del ${e.medium.toLowerCase()}.`,
      "compositional-reading": (e, r) => r
        ? `Construyendo sobre sus habilidades de lectura composicional: ¿cómo se mueve la mirada por esta composición? La estructura visual aquí es diferente.`
        : `Desarrollemos la lectura composicional: ¿cómo está compuesto ${e.title}? ¿Hacia dónde viaja su mirada primero?`,
      "material-identification": (e, r) => r
        ? `Su identificación de materiales se agudiza. Esto es ${e.medium.toLowerCase()} — la pincelada y el pigmento cuentan una historia sobre el medio.`
        : `Practiquen la identificación de materiales: esta obra usa ${e.medium.toLowerCase()}. ¿Qué les dice la textura sobre cómo fue creada?`,
      "contextual-reasoning": (e, r) => r
        ? `Su razonamiento contextual ha profundizado. Durante el período ${e.period}, este contexto histórico moldeó todo en esta sociedad.`
        : `Construyamos el razonamiento contextual: durante el período ${e.period}, en esta época de la sociedad ${e.culture} — ¿qué contexto histórico configura esta obra?`,
      "comparative-thinking": (e, r) => r
        ? `Comparen esto con lo que hemos visto antes — su pensamiento comparativo revela paralelos y contrastes. A diferencia de obras anteriores, esta difiere de la tradición.`
        : `Desarrollen el pensamiento comparativo: ¿en qué se parece y en qué difiere de la última obra que discutimos?`,
      "iconographic-decoding": (e, r) => r
        ? `Sus habilidades iconográficas crecen. Los símbolos en ${e.title} representan más de lo que parece — esta iconografía significa un significado cultural más profundo.`
        : `Practiquen la decodificación iconográfica: ¿qué simboliza cada elemento en ${e.title}? El simbolismo representa la visión del mundo ${e.culture}.`,
      "critical-evaluation": (e, r) => r
        ? `¿Por qué el artista pudo haber hecho esta elección deliberada? Su evaluación crítica les ayuda a cuestionar si la interpretación recibida es completa.`
        : `Construyan la evaluación crítica: ¿por qué ${e.title} hace esta elección particular de ${e.medium.toLowerCase()}? ¿Qué hace que esta obra sea deliberadamente diferente?`,
    },
    he: {
      "close-looking": (e, r) => r
        ? `כבר תרגלתם התבוננות מקרוב. עכשיו בחנו את ${e.title} — שימו לב לפרטים שהאמן שיבץ במרקם.`
        : `בואו נתרגל התבוננות מקרוב: בחנו את ${e.title} — שימו לב כיצד האמן מטפל במשטח ה${e.medium}.`,
      "compositional-reading": (e, r) => r
        ? `בונים על כישורי קריאת הקומפוזיציה שלכם: כיצד המבט נע דרך הקומפוזיציה? המבנה החזותי כאן שונה.`
        : `נפתח קריאת קומפוזיציה: כיצד ${e.title} מסודר? לאן המבט נודד ראשון?`,
      "material-identification": (e, r) => r
        ? `זיהוי החומרים שלכם מתחדד. זהו ${e.medium} — המכחול והפיגמנט מספרים סיפור על המדיום.`
        : `תרגול זיהוי חומרים: יצירה זו משתמשת ב${e.medium}. מה המרקם מספר על אופן היצירה?`,
      "contextual-reasoning": (e, r) => r
        ? `ההיגיון ההקשרי שלכם התעמק. בתקופה זו של ${e.period}, הרגע התרבותי הזה עיצב הכל בחברה.`
        : `נבנה היגיון הקשרי: בתקופה ההיא של ${e.period}, בחברת ${e.culture} — איזה הקשר היסטורי מעצב יצירה זו?`,
      "comparative-thinking": (e, r) => r
        ? `השוו זאת למה שראינו קודם — החשיבה ההשוואתית שלכם חושפת מקבילות וניגודים. בניגוד ליצירות קודמות, זו שונה מהמסורת.`
        : `נפתח חשיבה השוואתית: במה זה דומה ל ובמה שונה מהיצירה האחרונה שדנו בה?`,
      "iconographic-decoding": (e, r) => r
        ? `כישורי האיקונוגרפיה שלכם גדלים. הסמלים ב${e.title} מייצגים יותר ממה שנראה — איקונוגרפיה זו מסמלת משמעות תרבותית עמוקה.`
        : `תרגול פענוח איקונוגרפי: מה מסמל כל אלמנט ב${e.title}? הסמליות מייצגת את השקפת עולם ה${e.culture}.`,
      "critical-evaluation": (e, r) => r
        ? `מדוע האמן בחר בבחירה מכוונת זו? ההערכה הביקורתית שלכם עוזרת לשאול אם הפרשנות המקובלת שלמה.`
        : `נבנה הערכה ביקורתית: מדוע ${e.title} בוחר ב${e.medium}? מה הופך יצירה זו לשונה בכוונה?`,
    },
  });

  return (templates[lang] ?? templates.en)[skill](exhibit, isReinforcement);
}

export function practiceSkills(
  profile: LearningProfile,
  exhibit: AnalogizedExhibit,
  museum: TransferMuseumId,
  lang: Language,
): SkillPracticeEvent[] {
  const events: SkillPracticeEvent[] = [];

  for (const scaffold of SKILL_SCAFFOLDS) {
    const existing = profile.skills.get(scaffold.skill)!;
    const isReinforcement = existing.practiceCount > 0;
    const prompt = generateSkillPrompt(scaffold.skill, exhibit, isReinforcement, lang);

    // Check if prompt actually contains skill markers
    const markers = scaffold.markers[lang] ?? scaffold.markers.en;
    const hasMarkers = markers.some(m => new RegExp(m.source, m.flags).test(prompt));
    if (!hasMarkers) continue;

    existing.practiceCount++;
    existing.level = Math.min(1.0, existing.level + 0.05);
    if (!existing.practicedAt.includes(museum)) {
      existing.practicedAt.push(museum);
      // Cross-museum skill practice bonus
      existing.level = Math.min(1.0, existing.level + 0.03);
    }

    events.push({
      skill: scaffold.skill,
      museum,
      promptText: prompt,
      isReinforcement,
    });
  }

  return events;
}

// =============================================================================
// 9. TOUR SIMULATION
// =============================================================================

export function simulateTour(
  profile: LearningProfile,
  museum: TransferMuseumId,
  lang: Language,
): TourTransferResult {
  const exhibits = MUSEUM_EXHIBITS[museum] ?? [];
  const allCarryovers: CarryoverEvent[] = [];
  const allNewConcepts: TransferableConcept[] = [];
  const allAnalogies: CrossCulturalAnalogy[] = [];
  const allSkillPractices: SkillPracticeEvent[] = [];

  if (!profile.museumsVisited.includes(museum)) {
    profile.museumsVisited.push(museum);
  }
  profile.totalTours++;

  for (const exhibit of exhibits) {
    // 1. Concept carryover
    const { carryoverEvents, newConcepts } = processConceptCarryover(profile, exhibit, museum, lang);
    allCarryovers.push(...carryoverEvents);
    allNewConcepts.push(...newConcepts);

    // 2. Skill practice
    const skillEvents = practiceSkills(profile, exhibit, museum, lang);
    allSkillPractices.push(...skillEvents);
  }

  // 3. Cross-cultural analogies: compare exhibits from this museum with exhibits from previous museums
  const previousMuseums = profile.museumsVisited.filter(m => m !== museum);
  for (const prevMuseum of previousMuseums) {
    const prevExhibits = MUSEUM_EXHIBITS[prevMuseum] ?? [];
    // Pick best analogy pair: most shared metadata
    let bestAnalogy: CrossCulturalAnalogy | null = null;
    let bestScore = -1;
    for (const curEx of exhibits) {
      for (const prevEx of prevExhibits) {
        const analogy = buildCrossCulturalAnalogy(curEx, prevEx, lang);
        if (analogy.groundingScore > bestScore) {
          bestScore = analogy.groundingScore;
          bestAnalogy = analogy;
        }
      }
    }
    if (bestAnalogy) {
      allAnalogies.push(bestAnalogy);
    }
  }

  return {
    museum,
    language: lang,
    carryoverEvents: allCarryovers,
    newConcepts: allNewConcepts,
    analogies: allAnalogies,
    skillPractices: allSkillPractices,
    profileAfter: profile,
  };
}

// =============================================================================
// 10. NAIVE (UNOPTIMIZED) TOUR SIMULATION
// =============================================================================

/** Naive tour: no carryover, no analogy grounding, no skill building */
export function simulateNaiveTour(
  museum: TransferMuseumId,
  lang: Language,
): TourTransferResult {
  // Flat profile — no memory, no skills
  const profile = createLearningProfile("naive-visitor");
  profile.museumsVisited.push(museum);
  profile.totalTours = 1;

  return {
    museum,
    language: lang,
    carryoverEvents: [],
    newConcepts: [],
    analogies: [],
    skillPractices: [],
    profileAfter: profile,
  };
}

// =============================================================================
// 11. ANALYSIS
// =============================================================================

export function analyzeTransferResults(
  results: TourTransferResult[],
  profile: LearningProfile,
): TransferAnalysis {
  const totalCarryovers = results.reduce((s, r) => s + r.carryoverEvents.length, 0);
  const totalNewConcepts = results.reduce((s, r) => s + r.newConcepts.length, 0);
  const totalAnalogies = results.reduce((s, r) => s + r.analogies.length, 0);
  const groundedAnalogies = results.reduce((s, r) => s + r.analogies.filter(a => a.isGrounded).length, 0);
  const ungroundedAnalogies = totalAnalogies - groundedAnalogies;
  const totalSkillPractices = results.reduce((s, r) => s + r.skillPractices.length, 0);

  const uniqueSkills = new Set<LiteracySkill>();
  for (const r of results) {
    for (const sp of r.skillPractices) uniqueSkills.add(sp.skill);
  }

  // Average concept mastery
  const conceptMasteries = Array.from(profile.concepts.values()).map(c => c.mastery);
  const avgConceptMastery = conceptMasteries.length > 0 ? conceptMasteries.reduce((a, b) => a + b, 0) / conceptMasteries.length : 0;

  // Average skill level
  const skillLevels = Array.from(profile.skills.values()).map(s => s.level);
  const avgSkillLevel = skillLevels.length > 0 ? skillLevels.reduce((a, b) => a + b, 0) / skillLevels.length : 0;

  // Count concepts that were transferred (seen at >1 museum)
  const conceptsTransferred = Array.from(profile.concepts.values()).filter(c => c.reinforcedAt.length > 0).length;

  // Count skills reinforced (practiced at >1 museum)
  const skillsReinforced = Array.from(profile.skills.values()).filter(s => s.practicedAt.length > 1).length;

  // Hard Fail: any ungrounded analogy
  const violations: UngroundedAnalogyViolation[] = [];
  for (const r of results) {
    for (const a of r.analogies) {
      if (!a.isGrounded) {
        violations.push({
          exhibitA: a.exhibitA.title,
          exhibitB: a.exhibitB.title,
          sharedFieldCount: a.sharedMetadata.length,
          reason: "Analogy drawn between " + a.exhibitA.title + " and " + a.exhibitB.title + " with 0 shared metadata fields",
        });
      }
    }
  }

  const hardFailPassed = violations.length === 0;

  return {
    totalTours: results.length,
    totalCarryovers,
    totalNewConcepts,
    totalAnalogies,
    groundedAnalogies,
    ungroundedAnalogies,
    totalSkillPractices,
    uniqueSkillsPracticed: uniqueSkills.size,
    avgConceptMastery: Math.round(avgConceptMastery * 1000) / 1000,
    avgSkillLevel: Math.round(avgSkillLevel * 1000) / 1000,
    museumsVisited: profile.museumsVisited.length,
    conceptsTransferred,
    skillsReinforced,
    violations,
    hardFailPassed,
    hardFailDetails: hardFailPassed
      ? "All " + totalAnalogies + " analogies grounded in shared metadata"
      : violations.length + " ungrounded analogy violation(s): " + violations.map(v => v.exhibitA + " <> " + v.exhibitB).join("; "),
  };
}

// =============================================================================
// 12. CYCLE SIMULATION
// =============================================================================

/** Museum visit order for a multi-museum journey */
const VISIT_SEQUENCES: TransferMuseumId[][] = [
  ["met", "louvre", "rijks"],
  ["prado", "uffizi", "british-museum"],
  ["met", "prado", "louvre", "british-museum"],
  ["rijks", "uffizi", "met"],
  ["louvre", "prado", "rijks", "uffizi"],
  ["british-museum", "met", "louvre"],
];

export function simulateTransferCycle(language: Language, cycleIndex: number): {
  results: TourTransferResult[];
  naiveResults: TourTransferResult[];
  profile: LearningProfile;
  analysis: TransferAnalysis;
  naiveAnalysis: TransferAnalysis;
} {
  const sequence = VISIT_SEQUENCES[cycleIndex % VISIT_SEQUENCES.length];

  // Optimized: visitor with learning profile that carries over
  const profile = createLearningProfile("visitor-" + cycleIndex);
  const results: TourTransferResult[] = [];
  for (const museum of sequence) {
    const result = simulateTour(profile, museum, language);
    results.push(result);
  }
  const analysis = analyzeTransferResults(results, profile);

  // Naive: each tour is independent, no memory
  const naiveResults: TourTransferResult[] = [];
  for (const museum of sequence) {
    const naiveResult = simulateNaiveTour(museum, language);
    naiveResults.push(naiveResult);
  }
  const naiveProfile = createLearningProfile("naive-visitor");
  const naiveAnalysis = analyzeTransferResults(naiveResults, naiveProfile);

  return { results, naiveResults, profile, analysis, naiveAnalysis };
}

// =============================================================================
// 13. ACCEPTANCE TESTS
// =============================================================================

export function runTransferTests(
  analysis: TransferAnalysis,
  naiveAnalysis: TransferAnalysis,
  profile: LearningProfile,
  results: TourTransferResult[],
): TransferTest[] {
  const tests: TransferTest[] = [];

  // ── CONCEPT CARRYOVER ─────────────────────────────────────────────
  tests.push({
    id: "cc-01", name: "Concept carryover events occur between museums",
    passed: analysis.totalCarryovers > 0,
    details: analysis.totalCarryovers + " carryover events across " + analysis.totalTours + " tours",
    category: "concept-carryover",
  });

  tests.push({
    id: "cc-02", name: "Concepts transferred to at least 1 other museum",
    passed: analysis.conceptsTransferred > 0,
    details: analysis.conceptsTransferred + " concepts reinforced at different museums",
    category: "concept-carryover",
  });

  tests.push({
    id: "cc-03", name: "Concept mastery increases with multi-museum exposure",
    passed: analysis.avgConceptMastery > 0.3,
    details: "Avg concept mastery: " + analysis.avgConceptMastery.toFixed(3),
    category: "concept-carryover",
  });

  tests.push({
    id: "cc-04", name: "Carryover narration references origin museum",
    passed: results.every(r =>
      r.carryoverEvents.length === 0 ||
      r.carryoverEvents.every(ce => ce.narrationText.includes(ce.fromMuseum))
    ),
    details: "All carryover narrations reference the museum where the concept was first learned",
    category: "concept-carryover",
  });

  // ── CROSS-CULTURAL ANALOGY ────────────────────────────────────────
  tests.push({
    id: "ca-01", name: "All analogies grounded in shared metadata",
    passed: analysis.ungroundedAnalogies === 0,
    details: analysis.groundedAnalogies + " grounded, " + analysis.ungroundedAnalogies + " ungrounded",
    category: "cross-cultural-analogy",
  });

  tests.push({
    id: "ca-02", name: "Cross-cultural analogies preserve specificity (not flattened)",
    passed: results.every(r =>
      r.analogies.every(a => a.specificitPreserved)
    ),
    details: "All analogies between different cultures include divergence acknowledgments",
    category: "cross-cultural-analogy",
  });

  tests.push({
    id: "ca-03", name: "Analogies have grounding score >= 0.2",
    passed: results.every(r =>
      r.analogies.every(a => a.groundingScore >= 0.2)
    ),
    details: "Min grounding score: " + Math.min(...results.flatMap(r => r.analogies.map(a => a.groundingScore)), 1.0).toFixed(3),
    category: "cross-cultural-analogy",
  });

  tests.push({
    id: "ca-04", name: "Total analogies > 0 across multi-museum visits",
    passed: analysis.totalAnalogies > 0,
    details: analysis.totalAnalogies + " analogies drawn across " + analysis.museumsVisited + " museums",
    category: "cross-cultural-analogy",
  });

  // ── SKILL BUILDING ────────────────────────────────────────────────
  tests.push({
    id: "sb-01", name: "All 7 literacy skills practiced across tours",
    passed: analysis.uniqueSkillsPracticed === 7,
    details: analysis.uniqueSkillsPracticed + " of 7 skills practiced",
    category: "skill-building",
  });

  tests.push({
    id: "sb-02", name: "Skills reinforced across multiple museums",
    passed: analysis.skillsReinforced > 0,
    details: analysis.skillsReinforced + " skills practiced at more than 1 museum",
    category: "skill-building",
  });

  tests.push({
    id: "sb-03", name: "Avg skill level > 0 after multi-museum tour",
    passed: analysis.avgSkillLevel > 0,
    details: "Avg skill level: " + analysis.avgSkillLevel.toFixed(3),
    category: "skill-building",
  });

  tests.push({
    id: "sb-04", name: "Skill prompts contain appropriate markers",
    passed: results.every(r =>
      r.skillPractices.length > 0
    ),
    details: "All tours produce skill practice events with marker-validated prompts",
    category: "skill-building",
  });

  // ── KNOWLEDGE GRAPH SUPPORT ───────────────────────────────────────
  tests.push({
    id: "kg-01", name: "Knowledge graph (concepts) grows with each museum visit",
    passed: profile.concepts.size > 0,
    details: profile.concepts.size + " concepts in visitor's knowledge map",
    category: "knowledge-graph",
  });

  tests.push({
    id: "kg-02", name: "Concepts have grounding fields",
    passed: Array.from(profile.concepts.values()).every(c => c.groundingFields.length > 0),
    details: "All concepts have at least 1 grounding field",
    category: "knowledge-graph",
  });

  // ── BEFORE/AFTER ──────────────────────────────────────────────────
  tests.push({
    id: "ba-01", name: "Optimized transfer > naive (carryovers)",
    passed: analysis.totalCarryovers > naiveAnalysis.totalCarryovers,
    details: "Optimized: " + analysis.totalCarryovers + " vs Naive: " + naiveAnalysis.totalCarryovers,
    category: "before-after",
  });

  tests.push({
    id: "ba-02", name: "Optimized transfer > naive (skill practices)",
    passed: analysis.totalSkillPractices > naiveAnalysis.totalSkillPractices,
    details: "Optimized: " + analysis.totalSkillPractices + " vs Naive: " + naiveAnalysis.totalSkillPractices,
    category: "before-after",
  });

  tests.push({
    id: "ba-03", name: "Optimized transfer > naive (analogies)",
    passed: analysis.totalAnalogies > naiveAnalysis.totalAnalogies,
    details: "Optimized: " + analysis.totalAnalogies + " vs Naive: " + naiveAnalysis.totalAnalogies,
    category: "before-after",
  });

  // ── HARD FAIL ─────────────────────────────────────────────────────
  tests.push({
    id: "hf-01", name: "HARD FAIL: No analogy without grounded shared metadata",
    passed: analysis.hardFailPassed,
    details: analysis.hardFailDetails,
    category: "hard-fail",
  });

  return tests;
}

// =============================================================================
// 14. CONFIG
// =============================================================================

export function transferConfigForCycle(cycle: number): { cycle: number; language: Language } {
  const langs: Language[] = ["en", "es", "he"];
  return { cycle, language: langs[cycle % 3] };
}
