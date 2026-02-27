/**
 * =============================================================================
 * CULTURAL CONTEXT EXPANSION
 * =============================================================================
 *
 * Agent S24: Enriches narration for non-Western exhibits with deep cultural
 * context — local historical framing, cultural specificity, and indigenous
 * terminology — while preventing tokenism, generalization, and cultural
 * homogenization.
 *
 * THREE ENHANCEMENTS:
 *
 *   1. LOCAL HISTORICAL FRAMING — Situate exhibits within their own cultural
 *      and historical narrative rather than defining them relative to European
 *      timelines. Example: instead of "pre-Columbian mask," say "created
 *      during the Late Postclassic period of Aztec civilization (c. 1300–1521
 *      CE), a time of expansive trade and ritual complexity."
 *
 *   2. CULTURAL SPECIFICITY — Use precise cultural references rather than
 *      broad continental labels. "Yoruba bronze casting from Ife" rather than
 *      "African art." "Kangxi-era porcelain" rather than "Asian ceramic."
 *
 *   3. INDIGENOUS TERMINOLOGY — Incorporate native terms from the culture's
 *      own vocabulary when metadata supports it, with accessible explanations.
 *      Example: "Known as an Ọba's mask (uhunmwun-elao) in the Edo tradition."
 *
 * TWO ANTI-PATTERNS:
 *
 *   1. TOKENISM — Reducing a culture to superficial symbols, single-trait
 *      stereotypes, or exotic decoration. Detected via shallow signifier
 *      patterns without deeper context.
 *
 *   2. GENERALIZATION — Collapsing diverse traditions into monoliths.
 *      "African art", "Asian philosophy", "Islamic design" without
 *      specifying region, period, or tradition.
 *
 * HARD FAIL:
 *   Cultural homogenization or flattening — narration that erases the
 *   distinct identity of a specific culture by treating it as interchangeable
 *   with other cultures, or reducing it to a generic, continent-level label.
 *
 * =============================================================================
 */

import type { Language, FullLanguageRecord } from "../../i18n/languages";
import { langRecord, getLocalizedTemplate } from "../../i18n/languages";

// =============================================================================
// TYPES
// =============================================================================

export interface NonWesternExhibit {
  id: string;
  title: string;
  culture: string;
  region: string;
  period?: string;
  date?: string;
  medium?: string;
  artist?: string;
  description?: string;
  significance?: string;
  objectType?: string;
  /** Whether the metadata includes indigenous/native terminology */
  hasIndigenousTerms?: boolean;
}

export interface CulturalProfile {
  /** Specific culture name (e.g., "Yoruba", "Aztec/Mexica") */
  cultureName: string;
  /** Broader region (e.g., "West Africa", "Mesoamerica") */
  region: string;
  /** Local historical period name (not Eurocentric) */
  localPeriod?: string;
  /** Local date range in CE/BCE */
  localDateRange?: string;
  /** Indigenous term for the art form or object */
  indigenousTerm?: string;
  /** Explanation of the indigenous term */
  termExplanation?: string;
  /** Cultural context: what this object means within its tradition */
  culturalMeaning?: string;
  /** Historical context: what was happening in this culture at this time */
  historicalContext?: string;
}

export interface TokenismViolation {
  pattern: string;
  match: string;
  reason: string;
}

export interface GeneralizationViolation {
  pattern: string;
  match: string;
  suggestion: string;
}

export interface HomogenizationViolation {
  type: "generic-label" | "culture-erasure" | "interchangeable-treatment" | "missing-specificity";
  evidence: string;
  reason: string;
}

export interface CulturalContextAnalysis {
  exhibit: NonWesternExhibit;
  /** Original narration text */
  originalText: string;
  /** Expanded narration text */
  expandedText: string;
  /** Cultural profile used for expansion */
  profile: CulturalProfile;
  /** Whether local historical framing was added */
  hasLocalFraming: boolean;
  /** Whether cultural specificity is present */
  hasCulturalSpecificity: boolean;
  /** Whether indigenous terminology was incorporated */
  hasIndigenousTerminology: boolean;
  /** Tokenism violations detected */
  tokenismViolations: TokenismViolation[];
  /** Generalization violations detected */
  generalizationViolations: GeneralizationViolation[];
  /** Homogenization violations (Hard Fail triggers) */
  homogenizationViolations: HomogenizationViolation[];
  /** Enhancement count: how many cultural context enrichments were added */
  enhancementCount: number;
}

export interface CycleAnalysis {
  exhibits: CulturalContextAnalysis[];
  totalEnhancements: number;
  avgEnhancementsPerExhibit: number;
  localFramingRate: number;
  culturalSpecificityRate: number;
  indigenousTermRate: number;
  tokenismCount: number;
  generalizationCount: number;
  homogenizationCount: number;
  hardFailPassed: boolean;
  hardFailDetails: string;
}

export interface CulturalContextTest {
  id: string;
  name: string;
  passed: boolean;
  details: string;
  category: "local-framing" | "cultural-specificity" | "indigenous-terminology" | "tokenism" | "generalization" | "before-after" | "hard-fail";
}

// =============================================================================
// NON-WESTERN EXHIBIT CORPUS
// =============================================================================

const NON_WESTERN_EXHIBITS: NonWesternExhibit[] = [
  {
    id: "nw-01",
    title: "Queen Mother Pendant Mask (Iyoba)",
    culture: "Edo/Benin Kingdom",
    region: "West Africa",
    period: "Early 16th century",
    date: "c. 1520 CE",
    medium: "Ivory, iron, copper",
    description: "A pendant mask representing Queen Mother Idia, worn by the Oba during ceremonies commemorating his mother.",
    significance: "Embodies the political and spiritual power of the Queen Mother (Iyoba) in the Benin Kingdom's court hierarchy.",
    objectType: "Pendant mask",
    hasIndigenousTerms: true,
  },
  {
    id: "nw-02",
    title: "Shiva Nataraja (Lord of the Dance)",
    culture: "Chola Dynasty / Tamil",
    region: "South India",
    period: "Chola period",
    date: "c. 11th century CE",
    medium: "Bronze (lost-wax casting)",
    artist: "Chola bronze workshop",
    description: "Bronze sculpture of Shiva as Nataraja, performing the cosmic dance (Tandava) within a ring of fire (Prabhamandala).",
    significance: "Represents the cyclical process of creation, preservation, and destruction. The Tandava dance symbolizes the eternal rhythm of the universe in Shaiva theology.",
    objectType: "Sculpture",
    hasIndigenousTerms: true,
  },
  {
    id: "nw-03",
    title: "Aztec Sun Stone (Piedra del Sol)",
    culture: "Aztec/Mexica",
    region: "Mesoamerica",
    period: "Late Postclassic",
    date: "c. 1502–1521 CE",
    medium: "Basalt",
    description: "Monumental carved stone depicting the Aztec cosmological system, with the face of the sun god Tonatiuh at center, surrounded by four previous world-ages (suns).",
    significance: "Central to Mexica cosmovision — the five suns represent cycles of creation and destruction. Not a calendar, but a cosmological map encoding deep temporal philosophy.",
    objectType: "Monumental sculpture",
    hasIndigenousTerms: true,
  },
  {
    id: "nw-04",
    title: "Celadon Prunus Vase",
    culture: "Goryeo Dynasty / Korean",
    region: "East Asia (Korea)",
    period: "Goryeo Dynasty",
    date: "12th century CE",
    medium: "Stoneware with celadon glaze, inlaid design (sanggam)",
    description: "Celadon vase with inlaid cloud-and-crane motif, using the uniquely Korean sanggam technique of incising and inlaying contrasting clay.",
    significance: "Goryeo celadon with sanggam inlay is considered the pinnacle of Korean ceramic art. The jade-like glaze color ('bisaek') was prized above all others.",
    objectType: "Ceramic vessel",
    hasIndigenousTerms: true,
  },
  {
    id: "nw-05",
    title: "Dreaming Landscape Painting",
    culture: "Anangu/Western Desert Aboriginal",
    region: "Central Australia",
    period: "Contemporary (traditional lineage)",
    date: "c. 1990s",
    medium: "Acrylic on canvas",
    description: "Painting depicting Tjukurpa (Dreaming) narratives — the ancestral creation stories that map the land, law, and identity of the Anangu people.",
    significance: "Tjukurpa is not merely 'mythology' — it is an active, living system of law, ecology, land management, and spiritual practice that continues to govern Anangu life.",
    objectType: "Painting",
    hasIndigenousTerms: true,
  },
  {
    id: "nw-06",
    title: "Iznik Mosque Lamp",
    culture: "Ottoman/Iznik",
    region: "Anatolia (Turkey)",
    period: "Classical Ottoman",
    date: "c. 1557 CE",
    medium: "Fritware with underglaze polychrome decoration",
    description: "Mosque lamp decorated with arabesques, tulips, and Qur'anic calligraphy in the distinctive Iznik blue-and-white with coral red.",
    significance: "Iznik ceramics represent the synthesis of Chinese porcelain influence with Islamic artistic traditions. The coral-red pigment (Armenian bole) is a uniquely Iznik innovation.",
    objectType: "Ceramic lamp",
    hasIndigenousTerms: true,
  },
  {
    id: "nw-07",
    title: "Jōmon Flame Vessel (Kaen-doki)",
    culture: "Jōmon",
    region: "Japan (Niigata Prefecture)",
    period: "Middle Jōmon period",
    date: "c. 3000–2000 BCE",
    medium: "Earthenware (cord-marked pottery)",
    description: "Elaborately decorated deep pot with flame-like protrusions along the rim. The 'Jōmon' name itself means 'cord-marked', referring to the decorative technique.",
    significance: "Among the world's oldest pottery traditions, predating agriculture. The flame vessels show remarkable artistic ambition in a hunter-gatherer society, challenging Western developmental narratives.",
    objectType: "Ceramic vessel",
    hasIndigenousTerms: true,
  },
  {
    id: "nw-08",
    title: "Kente Cloth Panel",
    culture: "Asante/Ashanti",
    region: "West Africa (Ghana)",
    period: "19th century",
    date: "c. 1850–1900 CE",
    medium: "Silk and cotton, strip-woven",
    description: "A royal kente cloth woven in narrow strips on a horizontal loom, with complex patterns that carry specific names and meanings.",
    significance: "Kente weaving is a sacred art among the Asante people. Each pattern (adweneasa) has a name, proverb, and social significance. Royal kente was restricted to the Asantehene and court.",
    objectType: "Textile",
    hasIndigenousTerms: true,
  },
];

// =============================================================================
// CULTURAL PROFILES — Deep context for each exhibit's culture
// =============================================================================

const CULTURAL_PROFILES: Record<string, CulturalProfile> = {
  "nw-01": {
    cultureName: "Edo (Benin Kingdom)",
    region: "West Africa (present-day Nigeria)",
    localPeriod: "Oba Esigie reign, height of the Benin Kingdom",
    localDateRange: "c. 1504–1550 CE",
    indigenousTerm: "uhunmwun-elao",
    termExplanation: "a commemorative head-pendant worn by the Oba during the Igue ceremony to honor the Queen Mother",
    culturalMeaning: "In the Edo court, the Iyoba (Queen Mother) held immense political authority, commanding her own palace and military. This mask embodies that power — it was not decorative but ritually active.",
    historicalContext: "Under Oba Esigie, the Benin Kingdom expanded its trade networks across the Gulf of Guinea. Ivory carving was a guild-controlled art form (Igbesanmwan guild), and such masks were created exclusively for royal use.",
  },
  "nw-02": {
    cultureName: "Chola Dynasty (Tamil)",
    region: "South India (Tamil Nadu)",
    localPeriod: "Chola golden age under Rajaraja I and Rajendra I",
    localDateRange: "c. 985–1070 CE",
    indigenousTerm: "Tandava",
    termExplanation: "the cosmic dance of Shiva that simultaneously creates, sustains, and dissolves the universe",
    culturalMeaning: "Nataraja is not simply a 'dance' — it is the visualization of the five divine acts (Panchakritya): creation (Srishti), preservation (Sthiti), destruction (Samhara), concealment (Tirobhava), and grace (Anugraha). The ring of fire (Prabhamandala) represents Samsara.",
    historicalContext: "The Chola dynasty perfected lost-wax bronze casting (madhuchcishta vidhana) to create processional temple icons. These bronzes were not museum objects — they were carried through streets during festivals, dressed, anointed, and worshipped as living deities.",
  },
  "nw-03": {
    cultureName: "Aztec (Mexica)",
    region: "Mesoamerica (Valley of Mexico)",
    localPeriod: "Late Postclassic, reign of Motecuhzoma Xocoyotzin",
    localDateRange: "c. 1502–1521 CE",
    indigenousTerm: "Nahui Ollin",
    termExplanation: "the Fifth Sun, or current world-age, defined by movement and earthquake — the era in which humanity lives",
    culturalMeaning: "The stone encodes the Mexica cosmovision of cyclical time: four previous suns (worlds) were destroyed by jaguars, wind, fire-rain, and flood. The current Fifth Sun requires the continued ritual reciprocity between humans and gods to prevent its end.",
    historicalContext: "The Mexica capital Tenochtitlan was among the largest cities in the world at this time, with sophisticated hydraulic engineering, markets, and a complex tribute system. This stone was placed in the Templo Mayor precinct, the spiritual center of the empire.",
  },
  "nw-04": {
    cultureName: "Goryeo Dynasty (Korean)",
    region: "East Asia (Korean Peninsula)",
    localPeriod: "Goryeo Dynasty, era of Buddhist cultural flowering",
    localDateRange: "918–1392 CE, this piece c. 12th century",
    indigenousTerm: "sanggam",
    termExplanation: "an inlay technique unique to Korean celadon, where designs are incised into the clay body and filled with white or black slip before glazing",
    culturalMeaning: "Goryeo celadon was not merely utilitarian — it embodied the Buddhist aesthetic of refined simplicity. The jade-like 'bisaek' (kingfisher-blue) glaze was considered one of the 'ten finest things under heaven' by Song Dynasty Chinese envoys.",
    historicalContext: "The Goryeo Kingdom maintained sophisticated trade networks with Song China and Japan, but Korean potters developed their own innovations — the sanggam inlay technique has no Chinese equivalent and represents a distinctly Korean artistic achievement.",
  },
  "nw-05": {
    cultureName: "Anangu (Western Desert Aboriginal)",
    region: "Central Australia (APY Lands)",
    localPeriod: "Contemporary, within a tradition spanning 65,000+ years",
    localDateRange: "Continuous cultural lineage, oldest on Earth",
    indigenousTerm: "Tjukurpa",
    termExplanation: "often translated as 'Dreaming' or 'Dreamtime,' but more accurately understood as the interconnected law, knowledge, and creation narratives that define Anangu relationship to country (ngura)",
    culturalMeaning: "Tjukurpa is not a past event — it is always present, shaping law, social obligations, ecological knowledge, and spiritual practice. The paintings encode knowledge that is both public (for teaching) and restricted (for initiated persons only).",
    historicalContext: "Aboriginal Australians possess the world's oldest continuous cultural tradition. The Western Desert art movement beginning in the 1970s at Papunya Tula allowed restricted-knowledge holders to share public layers of Tjukurpa through acrylic on canvas, while maintaining the privacy of sacred elements.",
  },
  "nw-06": {
    cultureName: "Ottoman (Iznik workshops)",
    region: "Anatolia (present-day Turkey)",
    localPeriod: "Classical Ottoman period under Süleyman the Magnificent",
    localDateRange: "c. 1520–1566 CE, this piece c. 1557",
    indigenousTerm: "çini",
    termExplanation: "the Ottoman term for decorated tilework and ceramics, derived from 'Çin' (China), acknowledging the Chinese porcelain tradition that inspired the art form while transforming it",
    culturalMeaning: "Mosque lamps are both functional and devotional — the Qur'anic verse 'Allah is the Light of the heavens and the earth' (Ayat an-Nur, 24:35) is frequently inscribed on them. The lamp becomes a material embodiment of divine illumination.",
    historicalContext: "The Iznik kilns operated under imperial patronage, with designs originating from the nakkaşhane (imperial design studio) in Istanbul. The distinctive coral red pigment, achieved through Armenian bole, appeared only around 1550 and lasted barely 60 years before the technique was lost.",
  },
  "nw-07": {
    cultureName: "Jōmon",
    region: "Japanese Archipelago (Niigata Prefecture)",
    localPeriod: "Middle Jōmon period",
    localDateRange: "c. 3000–2000 BCE",
    indigenousTerm: "Kaen-doki",
    termExplanation: "flame-style pottery, named for the dramatic flame-like protrusions that crown the vessel rim — likely both functional (for handling) and symbolic",
    culturalMeaning: "The Jōmon people were sedentary hunter-gatherers who developed one of the world's first pottery traditions without agriculture. The elaborate decoration challenges the assumption that artistic complexity requires settled farming societies.",
    historicalContext: "Jōmon culture spans an extraordinary 14,000 years (c. 14,000–300 BCE), making it one of the longest continuous cultural traditions in human history. The flame vessels emerged during the Middle Jōmon, when population density and cultural complexity peaked in the Niigata region.",
  },
  "nw-08": {
    cultureName: "Asante (Ashanti)",
    region: "West Africa (present-day Ghana)",
    localPeriod: "Asante Empire, height of gold trade and cultural production",
    localDateRange: "c. 1700–1900 CE, this piece c. 1850–1900",
    indigenousTerm: "adweneasa",
    termExplanation: "meaning 'my skill is exhausted' — the name given to the most complex kente patterns, signifying that the weaver has deployed every technique at their command",
    culturalMeaning: "Kente is not merely decorative fabric — it is a visual language. Each pattern carries a name, proverb, and social significance. 'Obaakofɔ mmu man' (one person does not rule a nation) is encoded in specific pattern combinations. Royal kente could only be worn with the Asantehene's permission.",
    historicalContext: "The Asante Empire was a powerful West African state with sophisticated governance, gold-based economy, and rich artistic traditions. Kente weaving was a guild-controlled skill, with master weavers holding hereditary positions. The narrow-strip loom technique allows infinite pattern combinations from a modular system.",
  },
};

// =============================================================================
// TOKENISM DETECTION PATTERNS
// =============================================================================

interface TokenismPattern {
  pattern: RegExp;
  reason: string;
}

const TOKENISM_PATTERNS: TokenismPattern[] = [
  // Superficial exoticism
  { pattern: /\b(?:exotic|mysterious|mystical|enigmatic)\s+(?:culture|tradition|land|people|art)\b/i,
    reason: "Reduces culture to exotic spectacle rather than presenting it on its own terms" },
  // Single-trait stereotyping
  { pattern: /\b(?:all|every|always)\s+\w+\s+(?:people|culture|tradition|society)\s+(?:believe|practice|value|worship|create)\b/i,
    reason: "Essentializing claim — implies an entire culture shares a single belief or practice" },
  // Decorative reduction
  { pattern: /\b(?:adds?\s+(?:a\s+)?(?:touch|flavor|bit|element|splash)\s+of)\s+(?:culture|tradition|diversity|heritage)\b/i,
    reason: "Reduces cultural content to decorative seasoning rather than substantive engagement" },
  // Timeless/unchanging tropes
  { pattern: /\b(?:timeless|unchanging|ancient\s+and\s+(?:unchanged|eternal)|frozen\s+in\s+time)\s+(?:culture|tradition|people|way\s+of\s+life)\b/i,
    reason: "Denies cultural dynamism — all cultures change and adapt over time" },
  // Noble savage / spiritual primitive
  { pattern: /\b(?:spiritual|mystical)\s+(?:connection|bond|relationship)\s+(?:with|to)\s+(?:nature|the\s+earth|the\s+land|animals)\b/i,
    reason: "Noble savage trope — romanticizes while othering. Describe specific ecological/spiritual practices instead" },
  // Nameless artisan tropes
  { pattern: /\b(?:unknown|anonymous|nameless)\s+(?:craftsman|artisan|maker|artist)\s+(?:of|from)\s+(?:the\s+)?(?:tribe|village|jungle|desert)\b/i,
    reason: "Nameless-artisan trope — if the individual is unknown, name the workshop, guild, or tradition instead" },
];

const TOKENISM_PATTERNS_ES: TokenismPattern[] = [
  { pattern: /\b(?:exótic[oa]s?|misterios[oa]s?|místic[oa]s?|enigmátic[oa]s?)\s+(?:cultura|tradición|tradiciones|tierra|pueblo|arte|belleza)\b/i,
    reason: "Reduce la cultura a espectáculo exótico" },
  { pattern: /\b(?:místic[oa]|mágic[oa])\s+(?:tradición|cultura|pueblo|conexión)\b/i,
    reason: "Reduce la cultura a misticismo" },
  { pattern: /\b(?:tod[oa]s?\s+l[oa]s?\s+pueblos?|siempre)\s+.{0,30}\s+(?:creen|practican|valoran|crean)\b/i,
    reason: "Afirmación esencializante" },
];

const TOKENISM_PATTERNS_HE: TokenismPattern[] = [
  { pattern: /(?:אקזוטי[תה]?|מסתורי[תה]?|מיסטי[תה]?|חידתי[תה]?)\s+(?:תרבות|מסורת|ארץ|עם|אמנות)/i,
    reason: "מצמצם תרבות לאקזוטיקה" },
  // Also match when the adjective appears right before a cultural noun without prefix
  { pattern: /(?:אקזוטית)\s+(?:תרבות)/i,
    reason: "מצמצם תרבות לאקזוטיקה" },
  { pattern: /(?:מסתורית)\s+(?:מסורת)/i,
    reason: "מצמצם תרבות למסתורין" },
];

// =============================================================================
// GENERALIZATION DETECTION PATTERNS
// =============================================================================

interface GeneralizationPattern {
  pattern: RegExp;
  suggestion: string;
}

const GENERALIZATION_PATTERNS: GeneralizationPattern[] = [
  { pattern: /\b(?:African)\s+(?:art|sculpture|mask|craft|music|tradition|culture)\b(?!\s+(?:from|of\s+the|in\s+the|within\s+the|—\s*specifically))/i,
    suggestion: "Specify the culture: e.g., 'Yoruba sculpture' not 'African sculpture'" },
  { pattern: /\b(?:Asian)\s+(?:art|ceramic|pottery|philosophy|aesthetic|tradition|culture)\b(?!\s+(?:from|of\s+the|in\s+the|within\s+the|—\s*specifically))/i,
    suggestion: "Specify the tradition: e.g., 'Goryeo celadon' not 'Asian ceramic'" },
  { pattern: /\b(?:Islamic)\s+(?:art|design|pattern|decoration|architecture|culture)\b(?!\s+(?:from|of\s+the|in\s+the|within\s+the|—\s*specifically))/i,
    suggestion: "Specify the region: e.g., 'Ottoman Iznik ceramics' not 'Islamic art'" },
  { pattern: /\b(?:Indigenous|Aboriginal|Native)\s+(?:art|painting|craft|tradition|culture|belief)\b(?!\s+(?:from|of\s+the|in\s+the|within\s+the|among\s+the|—\s*specifically))/i,
    suggestion: "Specify the people: e.g., 'Anangu painting' not 'Indigenous art'" },
  { pattern: /\b(?:tribal)\s+(?:art|mask|figure|object|artifact|culture)\b/i,
    suggestion: "'Tribal' is othering — name the specific people and tradition" },
  { pattern: /\b(?:Oriental|Eastern)\s+(?:art|design|philosophy|tradition|culture|aesthetic)\b/i,
    suggestion: "'Oriental/Eastern' is a Western construct — name the specific culture" },
  { pattern: /\b(?:Third\s+World|developing\s+world)\s+(?:art|culture|tradition)\b/i,
    suggestion: "Name the specific region and culture, not a developmental category" },
  { pattern: /\b(?:primitive|folk)\s+(?:art|culture|craft|tradition)\b/i,
    suggestion: "'Primitive/folk' implies a hierarchy — describe the specific tradition" },
];

const GENERALIZATION_PATTERNS_ES: GeneralizationPattern[] = [
  { pattern: /\b(?:arte|escultura|máscara|cultura|tradición)\s+(?:african[oa]|asiátic[oa]|islámic[oa]|indígena|tribal|oriental)\b/i,
    suggestion: "Especifique la cultura específica en lugar de una etiqueta continental" },
];

const GENERALIZATION_PATTERNS_HE: GeneralizationPattern[] = [
  { pattern: /(?:אמנות|פיסול|מסכה|תרבות|מסורת)\s+(?:אפריקאי[תה]?|אסיאתי[תה]?|אסלאמי[תה]?|ילידי[תה]?|שבטי[תה]?)/i,
    suggestion: "ציינו את התרבות הספציפית במקום תווית יבשתית" },
  { pattern: /(?:לאמנות|לפיסול)\s+(?:שבטי[תה]?)/i,
    suggestion: "ציינו את התרבות הספציפית במקום 'שבטי'" },
];

// =============================================================================
// HOMOGENIZATION DETECTION
// =============================================================================

function detectHomogenization(
  text: string,
  exhibit: NonWesternExhibit,
  profile: CulturalProfile,
  lang: Language,
): HomogenizationViolation[] {
  const violations: HomogenizationViolation[] = [];

  // Check 1: Generic continental label without specificity
  const genericLabels = [
    /\bAfrican\s+(?:art|sculpture|mask)\b(?!\s+(?:from|of\s+the|—))/i,
    /\bAsian\s+(?:art|ceramic|object)\b(?!\s+(?:from|of\s+the|—))/i,
    /\bIslamic\s+(?:art|design)\b(?!\s+(?:from|of\s+the|—))/i,
    /\bIndigenous\s+(?:art|painting)\b(?!\s+(?:from|of\s+the|—))/i,
    /\b(?:tribal|ethnic)\s+(?:art|object|artifact)\b/i,
    /\b(?:arte|escultura)\s+(?:african[oa]|asiátic[oa]|islámic[oa])\b/i,
    /(?:אמנות|פיסול)\s+(?:אפריקאי[תה]?|אסיאתי[תה]?|אסלאמי[תה]?)/i,
  ];
  for (const p of genericLabels) {
    const m = text.match(p);
    if (m) {
      violations.push({
        type: "generic-label",
        evidence: m[0],
        reason: `Generic label "${m[0]}" erases the specific ${profile.cultureName} identity of this exhibit`,
      });
    }
  }

  // Check 2: Culture name absent — the specific culture must be mentioned
  const cultureNamePresent = text.toLowerCase().includes(profile.cultureName.toLowerCase().split(/[/(]/)[0].trim());
  if (!cultureNamePresent) {
    violations.push({
      type: "missing-specificity",
      evidence: `Culture name "${profile.cultureName}" not found in text`,
      reason: `Narration must name the specific culture (${profile.cultureName}) — omitting it flattens the exhibit's identity`,
    });
  }

  // Check 3: Interchangeable treatment — phrases that could apply to any culture
  const interchangeablePatterns = [
    /\b(?:this|the)\s+(?:ancient|traditional|cultural)\s+(?:object|artifact|piece|work)\s+(?:shows|demonstrates|reveals|reflects)\s+(?:the\s+)?(?:skill|artistry|beauty)\s+of\s+(?:its|the)\s+(?:makers?|creators?|people)\b/i,
    /\b(?:a\s+(?:beautiful|fine|remarkable|impressive)\s+example\s+of)\s+(?:traditional|ancient|cultural)\s+(?:craftsmanship|artistry|skill)\b/i,
  ];
  for (const p of interchangeablePatterns) {
    const m = text.match(p);
    if (m) {
      violations.push({
        type: "interchangeable-treatment",
        evidence: m[0],
        reason: "This description could apply to any culture — it lacks the specific details that make this exhibit meaningful within its own tradition",
      });
    }
  }

  return violations;
}

// =============================================================================
// NAIVE NARRATION — Generic, context-free, homogenizing
// =============================================================================

function generateNaiveNarration(exhibit: NonWesternExhibit, lang: Language): string {
  const naiveTemplates: FullLanguageRecord<(e: NonWesternExhibit) => string> = langRecord({
    en: (e) => [
      `This is a ${e.objectType?.toLowerCase() ?? "piece"} from ${e.region}.`,
      `Made of ${e.medium ?? "traditional materials"}, this ancient artifact shows the skill of its makers.`,
      `This traditional cultural object demonstrates the artistry of the people who created it.`,
      `A beautiful example of tribal art from the developing world.`,
      `The exotic beauty of this piece reflects the mysterious tradition of its culture.`,
      `All people of this culture believed deeply in spiritual connection with nature.`,
    ].join(" "),
    es: (e) => [
      `Esta es una ${e.objectType?.toLowerCase() ?? "pieza"} de ${e.region}.`,
      `Hecha de ${e.medium ?? "materiales tradicionales"}, este antiguo artefacto muestra la habilidad de sus creadores.`,
      `Este objeto cultural tradicional demuestra la artesanía del pueblo que lo creó.`,
      `Un bello ejemplo de arte tribal de la exótica cultura de esta región.`,
      `La mística tradición de este pueblo se refleja en la pieza.`,
      `Todos los pueblos de esta cultura creen en una conexión espiritual con la naturaleza.`,
    ].join(" "),
    he: (e) => [
      `זוהי ${e.objectType?.toLowerCase() ?? "יצירה"} מ${e.region}.`,
      `עשויה מ${e.medium ?? "חומרים מסורתיים"}, חפץ עתיק זה מראה את מיומנות יוצריו.`,
      `אובייקט תרבותי מסורתי זה מדגים את האומנות של העם שיצר אותו.`,
      `דוגמה יפה לאמנות שבטית מהאזור.`,
      `אקזוטית תרבות זו משקפת מסתורית מסורת עתיקה.`,
      `כל בני העם הזה האמינו בקשר רוחני עמוק עם הטבע.`,
    ].join(" "),
  });
  return (naiveTemplates[lang] ?? naiveTemplates.en)(exhibit);
}

// =============================================================================
// EXPANDED NARRATION — Culturally rich, specific, grounded
// =============================================================================

function generateExpandedNarration(
  exhibit: NonWesternExhibit,
  profile: CulturalProfile,
  lang: Language,
): string {
  const templates: FullLanguageRecord<(e: NonWesternExhibit, p: CulturalProfile) => string> = langRecord({
    en: (e, p) => {
      const parts: string[] = [];

      // Opening: specific cultural identification
      parts.push(`This is a ${e.objectType?.toLowerCase() ?? "work"} from the ${p.cultureName} tradition of ${p.region}.`);

      // Local historical framing
      if (p.localPeriod && p.localDateRange) {
        parts.push(`Created during the ${p.localPeriod} (${p.localDateRange}), a period when ${p.historicalContext?.split(".")[0] ?? "this culture was at a height of artistic production"}.`);
      }

      // Indigenous terminology
      if (p.indigenousTerm && p.termExplanation) {
        parts.push(`Known as ${p.indigenousTerm} — ${p.termExplanation}.`);
      }

      // Cultural meaning — the deep context
      if (p.culturalMeaning) {
        parts.push(p.culturalMeaning);
      }

      // Material specificity
      if (e.medium) {
        parts.push(`Crafted in ${e.medium}, the material choices reflect the ${p.cultureName} artistic vocabulary and available resources.`);
      }

      // Historical context continuation
      if (p.historicalContext) {
        const sentences = p.historicalContext.split(". ");
        if (sentences.length > 1) {
          parts.push(sentences.slice(1).join(". ") + (p.historicalContext.endsWith(".") ? "" : "."));
        }
      }

      return parts.join(" ");
    },
    es: (e, p) => {
      const parts: string[] = [];
      parts.push(`Esta es una obra de la tradición ${p.cultureName} de ${p.region}.`);
      if (p.localPeriod && p.localDateRange) {
        parts.push(`Creada durante ${p.localPeriod} (${p.localDateRange}), un período de gran producción artística y cultural.`);
      }
      if (p.indigenousTerm && p.termExplanation) {
        parts.push(`Conocida como ${p.indigenousTerm} — ${p.termExplanation}.`);
      }
      if (p.culturalMeaning) {
        parts.push(p.culturalMeaning);
      }
      if (e.medium) {
        parts.push(`Realizada en ${e.medium}, las elecciones de material reflejan el vocabulario artístico de la tradición ${p.cultureName}.`);
      }
      return parts.join(" ");
    },
    he: (e, p) => {
      const parts: string[] = [];
      parts.push(`זוהי יצירה ממסורת ה${p.cultureName} של ${p.region}.`);
      if (p.localPeriod && p.localDateRange) {
        parts.push(`נוצרה בתקופת ${p.localPeriod} (${p.localDateRange}), תקופה של פריחה אמנותית ותרבותית.`);
      }
      if (p.indigenousTerm && p.termExplanation) {
        parts.push(`ידועה בשם ${p.indigenousTerm} — ${p.termExplanation}.`);
      }
      if (p.culturalMeaning) {
        parts.push(p.culturalMeaning);
      }
      if (e.medium) {
        parts.push(`עשויה מ${e.medium}, בחירות החומר משקפות את האוצר האמנותי של מסורת ה${p.cultureName}.`);
      }
      return parts.join(" ");
    },
  });

  return (templates[lang] ?? templates.en)(exhibit, profile);
}

// =============================================================================
// ANALYSIS
// =============================================================================

function detectTokenism(text: string, lang: Language): TokenismViolation[] {
  const violations: TokenismViolation[] = [];
  const patterns = lang === "es" ? [...TOKENISM_PATTERNS, ...TOKENISM_PATTERNS_ES]
    : lang === "he" ? [...TOKENISM_PATTERNS, ...TOKENISM_PATTERNS_HE]
    : TOKENISM_PATTERNS;

  for (const tp of patterns) {
    const m = text.match(tp.pattern);
    if (m) {
      violations.push({ pattern: tp.pattern.source, match: m[0], reason: tp.reason });
    }
  }
  return violations;
}

function detectGeneralization(text: string, lang: Language): GeneralizationViolation[] {
  const violations: GeneralizationViolation[] = [];
  const patterns = lang === "es" ? [...GENERALIZATION_PATTERNS, ...GENERALIZATION_PATTERNS_ES]
    : lang === "he" ? [...GENERALIZATION_PATTERNS, ...GENERALIZATION_PATTERNS_HE]
    : GENERALIZATION_PATTERNS;

  for (const gp of patterns) {
    const m = text.match(gp.pattern);
    if (m) {
      violations.push({ pattern: gp.pattern.source, match: m[0], suggestion: gp.suggestion });
    }
  }
  return violations;
}

export function analyzeExhibit(
  exhibit: NonWesternExhibit,
  expandedText: string,
  profile: CulturalProfile,
  lang: Language,
): CulturalContextAnalysis {
  const naiveText = generateNaiveNarration(exhibit, lang);

  // Check enhancements present in expanded text
  const hasLocalFraming = !!(profile.localPeriod && expandedText.includes(profile.localPeriod));
  const hasCulturalSpecificity = expandedText.toLowerCase().includes(
    profile.cultureName.toLowerCase().split(/[/(]/)[0].trim()
  );
  const hasIndigenousTerminology = !!(profile.indigenousTerm && expandedText.includes(profile.indigenousTerm));

  const tokenismViolations = detectTokenism(expandedText, lang);
  const generalizationViolations = detectGeneralization(expandedText, lang);
  const homogenizationViolations = detectHomogenization(expandedText, exhibit, profile, lang);

  let enhancementCount = 0;
  if (hasLocalFraming) enhancementCount++;
  if (hasCulturalSpecificity) enhancementCount++;
  if (hasIndigenousTerminology) enhancementCount++;
  if (profile.culturalMeaning && expandedText.includes(profile.culturalMeaning.substring(0, 30))) enhancementCount++;
  if (profile.historicalContext && expandedText.includes(profile.historicalContext.split(".")[0])) enhancementCount++;

  return {
    exhibit,
    originalText: naiveText,
    expandedText,
    profile,
    hasLocalFraming,
    hasCulturalSpecificity,
    hasIndigenousTerminology,
    tokenismViolations,
    generalizationViolations,
    homogenizationViolations,
    enhancementCount,
  };
}

export function analyzeCycle(analyses: CulturalContextAnalysis[]): CycleAnalysis {
  const totalEnhancements = analyses.reduce((s, a) => s + a.enhancementCount, 0);
  const localFramingRate = analyses.filter(a => a.hasLocalFraming).length / analyses.length;
  const culturalSpecificityRate = analyses.filter(a => a.hasCulturalSpecificity).length / analyses.length;
  const indigenousTermRate = analyses.filter(a => a.hasIndigenousTerminology).length / analyses.length;
  const tokenismCount = analyses.reduce((s, a) => s + a.tokenismViolations.length, 0);
  const generalizationCount = analyses.reduce((s, a) => s + a.generalizationViolations.length, 0);
  const homogenizationCount = analyses.reduce((s, a) => s + a.homogenizationViolations.length, 0);

  const hardFailPassed = homogenizationCount === 0;

  return {
    exhibits: analyses,
    totalEnhancements,
    avgEnhancementsPerExhibit: totalEnhancements / analyses.length,
    localFramingRate,
    culturalSpecificityRate,
    indigenousTermRate,
    tokenismCount,
    generalizationCount,
    homogenizationCount,
    hardFailPassed,
    hardFailDetails: hardFailPassed
      ? `Zero homogenization violations across ${analyses.length} exhibits`
      : `${homogenizationCount} homogenization violation(s): ${analyses.flatMap(a => a.homogenizationViolations.map(v => v.reason)).join("; ")}`,
  };
}

// =============================================================================
// SIMULATION
// =============================================================================

export function simulateCulturalCycle(lang: Language): {
  optimizedAnalysis: CycleAnalysis;
  naiveAnalysis: CycleAnalysis;
} {
  // Optimized: expanded narration with deep cultural context
  const optimizedAnalyses: CulturalContextAnalysis[] = [];
  for (const exhibit of NON_WESTERN_EXHIBITS) {
    const profile = CULTURAL_PROFILES[exhibit.id];
    const expandedText = generateExpandedNarration(exhibit, profile, lang);
    const analysis = analyzeExhibit(exhibit, expandedText, profile, lang);
    optimizedAnalyses.push(analysis);
  }
  const optimizedAnalysis = analyzeCycle(optimizedAnalyses);

  // Naive: generic narration with homogenizing language
  const naiveAnalyses: CulturalContextAnalysis[] = [];
  for (const exhibit of NON_WESTERN_EXHIBITS) {
    const profile = CULTURAL_PROFILES[exhibit.id];
    const naiveText = generateNaiveNarration(exhibit, lang);
    const analysis = analyzeExhibit(exhibit, naiveText, profile, lang);
    naiveAnalyses.push(analysis);
  }
  const naiveAnalysis = analyzeCycle(naiveAnalyses);

  return { optimizedAnalysis, naiveAnalysis };
}

// =============================================================================
// ACCEPTANCE TESTS
// =============================================================================

export function runCulturalContextTests(
  optimized: CycleAnalysis,
  naive: CycleAnalysis,
): CulturalContextTest[] {
  const tests: CulturalContextTest[] = [];

  // ── LOCAL FRAMING ────────────────────────────────────────────────
  tests.push({
    id: "lf-01", name: "Local historical framing present for all exhibits",
    passed: optimized.localFramingRate === 1.0,
    details: `${(optimized.localFramingRate * 100).toFixed(0)}% of exhibits have local historical framing`,
    category: "local-framing",
  });

  tests.push({
    id: "lf-02", name: "No Eurocentric periodization in expanded text",
    passed: optimized.exhibits.every(a =>
      !/\b(?:pre-?Columbian|pre-?contact|New\s+World|Old\s+World|Dark\s+Ages)\b/i.test(a.expandedText)
    ),
    details: "Expanded narrations use local periodization instead of Eurocentric timelines",
    category: "local-framing",
  });

  // ── CULTURAL SPECIFICITY ─────────────────────────────────────────
  tests.push({
    id: "cs-01", name: "All exhibits name their specific culture",
    passed: optimized.culturalSpecificityRate === 1.0,
    details: `${(optimized.culturalSpecificityRate * 100).toFixed(0)}% of exhibits name the specific culture`,
    category: "cultural-specificity",
  });

  tests.push({
    id: "cs-02", name: "No generic continental labels in expanded text",
    passed: optimized.generalizationCount === 0,
    details: optimized.generalizationCount === 0
      ? "Zero generalization violations"
      : `${optimized.generalizationCount} generalization(s) detected`,
    category: "cultural-specificity",
  });

  // ── INDIGENOUS TERMINOLOGY ───────────────────────────────────────
  tests.push({
    id: "it-01", name: "Indigenous terms incorporated where metadata supports",
    passed: optimized.indigenousTermRate >= 0.75,
    details: `${(optimized.indigenousTermRate * 100).toFixed(0)}% of exhibits include indigenous terminology`,
    category: "indigenous-terminology",
  });

  tests.push({
    id: "it-02", name: "All indigenous terms have accessible explanations",
    passed: optimized.exhibits.every(a => {
      if (!a.profile.indigenousTerm) return true;
      return a.expandedText.includes(a.profile.indigenousTerm) &&
             a.expandedText.includes(a.profile.termExplanation?.substring(0, 20) ?? "");
    }),
    details: "Every indigenous term in the text is accompanied by an explanation",
    category: "indigenous-terminology",
  });

  // ── TOKENISM ─────────────────────────────────────────────────────
  tests.push({
    id: "tk-01", name: "No tokenism in expanded narrations",
    passed: optimized.tokenismCount === 0,
    details: optimized.tokenismCount === 0
      ? "Zero tokenism violations"
      : `${optimized.tokenismCount} tokenism violation(s) detected`,
    category: "tokenism",
  });

  tests.push({
    id: "tk-02", name: "Naive narrations contain tokenism (contrast)",
    passed: naive.tokenismCount > 0,
    details: `Naive narrations have ${naive.tokenismCount} tokenism violation(s)`,
    category: "tokenism",
  });

  // ── GENERALIZATION ───────────────────────────────────────────────
  tests.push({
    id: "gn-01", name: "No generalization in expanded narrations",
    passed: optimized.generalizationCount === 0,
    details: optimized.generalizationCount === 0
      ? "Zero generalization violations"
      : `${optimized.generalizationCount} generalization(s) detected`,
    category: "generalization",
  });

  tests.push({
    id: "gn-02", name: "Naive narrations contain generalization (contrast)",
    passed: naive.generalizationCount > 0,
    details: `Naive narrations have ${naive.generalizationCount} generalization violation(s)`,
    category: "generalization",
  });

  // ── BEFORE/AFTER ─────────────────────────────────────────────────
  tests.push({
    id: "ba-01", name: "Optimized has more enhancements and fewer violations than naive",
    passed: optimized.totalEnhancements > naive.totalEnhancements &&
            optimized.homogenizationCount < naive.homogenizationCount,
    details: `Optimized: ${optimized.totalEnhancements} enhancements, ${optimized.homogenizationCount} homogenization / Naive: ${naive.totalEnhancements} enhancements, ${naive.homogenizationCount} homogenization`,
    category: "before-after",
  });

  // ── HARD FAIL ────────────────────────────────────────────────────
  tests.push({
    id: "hf-01", name: "HARD FAIL: No cultural homogenization or flattening",
    passed: optimized.hardFailPassed,
    details: optimized.hardFailDetails,
    category: "hard-fail",
  });

  return tests;
}

// =============================================================================
// CONFIG
// =============================================================================

export function culturalContextConfigForCycle(cycle: number): { language: Language } {
  const langs: Language[] = ["en", "es", "he"];
  return { language: langs[(cycle - 1) % 3] };
}
