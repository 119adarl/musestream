/**
 * =============================================================================
 * PRODUCTIVE AMBIGUITY ENGINE
 * =============================================================================
 *
 * Agent S27: Transforms uncertainty into structured inquiry. When an
 * exhibit is damaged, has contested provenance, or carries minimal
 * metadata, this engine turns "we don't know" into "here's what we
 * can observe, here are plausible readings, and here's what remains
 * open."
 *
 * THREE EXHIBIT TYPES:
 *
 *   1. DAMAGED ARTIFACTS — Physical damage obscures original form,
 *      surface, or inscription. The engine foregrounds what survives
 *      and invites close looking.
 *
 *   2. CONTESTED PROVENANCE — Ownership history, origin, or
 *      attribution is disputed. The engine presents competing
 *      scholarly positions without privileging one.
 *
 *   3. MINIMAL METADATA — Museum records lack artist, date, exact
 *      origin, or purpose. The engine scaffolds observation-based
 *      inquiry.
 *
 * FOUR UPGRADE BEHAVIORS:
 *
 *   A. Ambiguity triggers structured inquiry — not apology or silence.
 *   B. 2–3 plausible grounded interpretations per exhibit.
 *   C. Explicit uncertainty labeling on every claim.
 *   D. Invitation to observe without speculation.
 *
 * TWO ADDITIONS:
 *
 *   - Ambiguity scaffolding templates (per language)
 *   - Confidence band display rules (high / moderate / low / unknown)
 *
 * HARD FAIL:
 *   Stating uncertain interpretation as definitive — any claim about
 *   a damaged/contested/minimal exhibit that lacks uncertainty markers.
 *
 * =============================================================================
 */

import type { Language, FullLanguageRecord } from "../../i18n/languages";
import { langRecord, getLocalizedTemplate, langRecordMap } from "../../i18n/languages";

// =============================================================================
// TYPES
// =============================================================================

export type AmbiguityType = "damaged" | "contested-provenance" | "minimal-metadata";
export type ConfidenceBand = "high" | "moderate" | "low" | "unknown";

export interface AmbiguousExhibit {
  id: string;
  title: string;
  type: AmbiguityType;
  /** What is known */
  knownFacts: string[];
  /** What is uncertain or disputed */
  uncertainAspects: string[];
  /** Physical description (for damaged) */
  physicalDescription?: string;
  /** Competing claims (for contested provenance) */
  competingClaims?: Array<{ source: string; claim: string }>;
  /** Available metadata fields */
  metadata: Record<string, string | undefined>;
  /** Damage description (for damaged) */
  damageNotes?: string;
  /** Language for this exhibit */
  language?: Language;
}

export interface GroundedInterpretation {
  id: string;
  text: string;
  confidence: ConfidenceBand;
  groundingSource: string;
  /** Whether the interpretation includes explicit uncertainty language */
  hasUncertaintyMarker: boolean;
}

export interface ObservationInvitation {
  text: string;
  focus: string;
  language: Language;
}

export interface AmbiguityScaffold {
  exhibitId: string;
  exhibitTitle: string;
  ambiguityType: AmbiguityType;
  /** Opening frame that names the uncertainty */
  openingFrame: string;
  /** 2–3 grounded interpretations */
  interpretations: GroundedInterpretation[];
  /** Observation invitations (no speculation) */
  observationInvitations: ObservationInvitation[];
  /** Confidence band for overall exhibit */
  overallConfidence: ConfidenceBand;
  /** Closing that honors the unknown */
  closingFrame: string;
  language: Language;
}

export interface DefinitiveClaimViolation {
  exhibitId: string;
  interpretationId: string;
  text: string;
  reason: string;
}

export interface NaiveAmbiguityResponse {
  exhibitId: string;
  text: string;
  definitiveClaimCount: number;
  hasUncertaintyLanguage: boolean;
}

export interface AmbiguityAnalysis {
  totalExhibits: number;
  byType: Record<AmbiguityType, number>;
  totalInterpretations: number;
  avgInterpretationsPerExhibit: number;
  totalObservationInvitations: number;
  allInterpretationsLabeled: boolean;
  definitiveClaimViolations: DefinitiveClaimViolation[];
  naiveDefinitiveClaims: number;
  optimizedDefinitiveClaims: number;
  hardFailPassed: boolean;
  hardFailDetails: string;
}

export interface AmbiguityTest {
  id: string;
  name: string;
  passed: boolean;
  details: string;
  category: "structured-inquiry" | "interpretations" | "uncertainty-labeling" | "observation" | "scaffolding" | "confidence-bands" | "before-after" | "hard-fail";
}

// =============================================================================
// CONFIDENCE BAND DISPLAY RULES
// =============================================================================

export const CONFIDENCE_BAND_RULES: Record<ConfidenceBand, {
  display: FullLanguageRecord<string>;
  color: string;
  icon: string;
  rule: string;
}> = {
  high: {
    display: langRecord({
      en: "Well-established",
      es: "Bien establecido",
      he: "מבוסס היטב",
    }),
    color: "#2E7D32",
    icon: "●●●",
    rule: "Multiple independent sources agree; physical evidence confirms",
  },
  moderate: {
    display: langRecord({
      en: "Scholarly consensus with caveats",
      es: "Consenso académico con matices",
      he: "קונצנזוס מחקרי עם הסתייגויות",
    }),
    color: "#F9A825",
    icon: "●●○",
    rule: "Most scholars agree, but some evidence is ambiguous or incomplete",
  },
  low: {
    display: langRecord({
      en: "One of several possibilities",
      es: "Una de varias posibilidades",
      he: "אחת ממספר אפשרויות",
    }),
    color: "#E65100",
    icon: "●○○",
    rule: "Plausible interpretation, but alternatives exist with similar support",
  },
  unknown: {
    display: langRecord({
      en: "Open question",
      es: "Pregunta abierta",
      he: "שאלה פתוחה",
    }),
    color: "#9E9E9E",
    icon: "○○○",
    rule: "Insufficient evidence for any confident interpretation",
  },
};

// =============================================================================
// UNCERTAINTY MARKERS — per-language detection patterns
// =============================================================================

const UNCERTAINTY_MARKERS: FullLanguageRecord<RegExp[]> = langRecord({
  en: [
    /\b(?:may|might|could|possibly|perhaps|likely|probably|plausibly)\b/i,
    /\b(?:suggests?|appears?\s+to|seems?\s+to|one\s+possibility|scholars?\s+(?:debate|disagree|suggest|propose|believe|think))\b/i,
    /\b(?:uncertain|unknown|unclear|debated|disputed|contested|unresolved|open\s+question)\b/i,
    /\b(?:we\s+(?:cannot|don't|do\s+not)\s+know|remains?\s+(?:unclear|unknown|open|debated))\b/i,
    /\b(?:it\s+is\s+(?:possible|plausible|conceivable)|one\s+reading|another\s+(?:reading|interpretation|possibility))\b/i,
  ],
  es: [
    /\b(?:podría[ns]?|puede\s+que|tal\s+vez|quizás?|posiblemente|probablemente|plausiblemente)\b/i,
    /\b(?:sugiere[ns]?|parece[ns]?\s+(?:ser|que)|los\s+(?:académicos|estudiosos)\s+(?:debaten|sugieren|proponen))\b/i,
    /\b(?:incierto|desconocid[oa]|debatid[oa]|disputad[oa]|impugnad[oa]|sin\s+resolver|pregunta\s+abierta)\b/i,
    /\b(?:no\s+(?:sabemos|se\s+sabe|podemos\s+(?:saber|confirmar)|puede\s+determinar)|sigue\s+(?:siendo\s+)?(?:incierto|desconocid[oa]|abiert[oa]|debatid[oa]))\b/i,
    /\b(?:es\s+posible\s+que|una\s+(?:lectura|interpretación|posibilidad)|otra\s+(?:lectura|interpretación|posibilidad))\b/i,
  ],
  he: [
    /(?:ייתכן|אולי|אפשר\s+ש|כנראה|סביר[הם]?\s*(?:להניח|ש)?)/,
    /(?:מציע[ים]?|נראה\s+(?:כי|ש)|חוקרים\s+(?:חלוקים|מציעים|סבורים|דנים))/,
    /(?:לא\s+ודאי|לא\s+ידוע|שנוי\s+במחלוקת|פתוח[הם]?|לא\s+ברור)/,
    /(?:איננו\s+יודעים|לא\s+ניתן\s+לדעת|נותר[תה]?\s+(?:פתוח[הם]?|לא\s+ברור[הם]?|בלתי\s+ידוע[הם]?))/,
    /(?:קריאה\s+(?:אחת|אפשרית)|פרשנות\s+(?:אחת|אפשרית|נוספת)|אפשרות\s+(?:אחת|נוספת))/,
    /(?:עשוי(?:ים|ה|ם)?|יכול(?:ים|ה|ם)?)\s/,
  ],
});

function hasUncertaintyMarker(text: string, language: Language): boolean {
  const patterns = UNCERTAINTY_MARKERS[language] ?? UNCERTAINTY_MARKERS.en;
  return patterns.some(p => p.test(text));
}

// =============================================================================
// DEFINITIVE CLAIM DETECTION — patterns that present uncertainty as fact
// =============================================================================

const DEFINITIVE_CLAIM_PATTERNS: FullLanguageRecord<RegExp[]> = langRecord({
  en: [
    /\bthis\s+(?:is|was)\s+(?:made|created|painted|sculpted|carved|built|designed)\s+by\b/i,
    /\bthis\s+(?:is|was)\s+(?:definitely|certainly|undoubtedly|unquestionably|clearly)\b/i,
    /\bwe\s+know\s+(?:that|for\s+certain|for\s+sure)\b/i,
    /\bthe\s+(?:artist|maker|creator)\s+(?:was|is)\b(?!.*\b(?:possibly|likely|thought\s+to\s+be|believed\s+to\s+be|attributed\s+to)\b)/i,
    /\b(?:dates?\s+from|dates?\s+to|was\s+made\s+in)\s+(?:exactly|precisely)\b/i,
    /\bit\s+(?:is|was)\s+(?:meant|intended)\s+to\b(?!.*\b(?:possibly|perhaps|may\s+have|might\s+have)\b)/i,
    /\bthe\s+meaning\s+(?:of\s+this|is\s+clear|is\s+that)\b/i,
    /\bthis\s+(?:proves?|demonstrates?|confirms?|establishes?)\s+(?:that|the)\b/i,
  ],
  es: [
    /\besto\s+(?:fue|es)\s+(?:hecho|creado|pintado|esculpido|tallado)\s+por\b/i,
    /\besto\s+(?:es|fue)\s+(?:definitivamente|sin\s+duda|indudablemente|claramente)\b/i,
    /\bsabemos\s+(?:que|con\s+certeza|con\s+seguridad)\b/i,
    /\bel\s+(?:artista|creador|autor)\s+(?:fue|es)\b(?!.*\b(?:posiblemente|probablemente|se\s+cree|se\s+atribuye)\b)/i,
    /\bel\s+significado\s+(?:es\s+claro|es\s+que|de\s+esto)\b/i,
    /\besto\s+(?:prueba|demuestra|confirma|establece)\b/i,
  ],
  he: [
    /(?:זה\s+(?:נוצר|צויר|פוסל|נבנה)\s+(?:על\s+ידי|בידי))(?!.*(?:ייתכן|אולי|כנראה|סביר|מיוחס))/,
    /(?:זה\s+(?:בהחלט|בוודאי|ללא\s+ספק|ברור\s+ש))/,
    /(?:אנו\s+יודעים\s+(?:ש|בוודאות|בביטחון))/,
    /(?:ה(?:אמן|יוצר|צייר)\s+(?:היה|הוא))(?!.*(?:ייתכן|אולי|כנראה|סביר|מיוחס))/,
    /(?:המשמעות\s+(?:ברורה|היא\s+ש|של\s+זה))/,
    /(?:זה\s+(?:מוכיח|מדגים|מאשר|קובע)\s+(?:ש|את))/,
  ],
});

function detectDefinitiveClaims(
  text: string,
  language: Language,
): string[] {
  const patterns = DEFINITIVE_CLAIM_PATTERNS[language] ?? DEFINITIVE_CLAIM_PATTERNS.en;
  const claims: string[] = [];
  for (const p of patterns) {
    const match = text.match(p);
    if (match) claims.push(match[0]);
  }
  return claims;
}

// =============================================================================
// AMBIGUITY SCAFFOLDING TEMPLATES
// =============================================================================

interface ScaffoldTemplates {
  openingFrames: Record<AmbiguityType, string>;
  interpretationIntros: string[];
  observationInvitations: string[];
  closingFrames: Record<AmbiguityType, string>;
}

const SCAFFOLD_TEMPLATES: FullLanguageRecord<ScaffoldTemplates> = langRecord({
  en: {
    openingFrames: {
      damaged: "What you see here is incomplete — and that incompleteness is itself a story. {title} has suffered damage over the centuries, and what survives invites us to look more carefully, not less.",
      "contested-provenance": "The history of {title} is itself contested. Who made it, when, and for whom — these questions have drawn different answers from different scholars. Rather than settle the debate, let's hold the competing views side by side.",
      "minimal-metadata": "We know remarkably little about {title} for certain. The museum's records are sparse, and much about this object remains open. But uncertainty can sharpen our attention — let's look at what the object itself can tell us.",
    },
    interpretationIntros: [
      "One plausible reading: ",
      "Another possibility, grounded in {source}: ",
      "A third line of thinking suggests: ",
    ],
    observationInvitations: [
      "Look closely at {focus} — what do you notice that the label doesn't mention?",
      "Set aside what you've read for a moment. What does {focus} suggest to your own eye?",
      "Consider {focus} without trying to resolve it. What questions does it raise?",
    ],
    closingFrames: {
      damaged: "The damage to this object is not merely loss — it is an invitation to reconstruct, to imagine, and to sit with what we cannot recover.",
      "contested-provenance": "These competing histories remind us that provenance is never just a chain of custody — it is a narrative, shaped by power, memory, and the limits of what was recorded.",
      "minimal-metadata": "Sometimes the most honest thing a museum can say is: we're not sure. And sometimes, that honesty opens a richer conversation than any confident label could.",
    },
  },
  es: {
    openingFrames: {
      damaged: "Lo que ves aquí es incompleto, y esa incompletitud es en sí misma una historia. {title} ha sufrido daños a lo largo de los siglos, y lo que sobrevive nos invita a mirar con más atención, no con menos.",
      "contested-provenance": "La historia de {title} es en sí misma disputada. Quién lo creó, cuándo y para quién — estas preguntas han recibido diferentes respuestas de diferentes estudiosos. En lugar de resolver el debate, mantengamos las perspectivas en paralelo.",
      "minimal-metadata": "Sabemos notablemente poco sobre {title} con certeza. Los registros del museo son escasos y mucho sobre este objeto sigue siendo una pregunta abierta. Pero la incertidumbre puede agudizar nuestra atención — veamos qué nos puede decir el objeto mismo.",
    },
    interpretationIntros: [
      "Una lectura posible: ",
      "Otra posibilidad, fundamentada en {source}: ",
      "Una tercera línea de pensamiento sugiere: ",
    ],
    observationInvitations: [
      "Observa de cerca {focus} — ¿qué notas que la etiqueta no menciona?",
      "Deja de lado lo que has leído por un momento. ¿Qué te sugiere {focus} a tu propia mirada?",
      "Considera {focus} sin tratar de resolverlo. ¿Qué preguntas plantea?",
    ],
    closingFrames: {
      damaged: "El daño a este objeto no es meramente pérdida — es una invitación a reconstruir, a imaginar y a estar con lo que no podemos recuperar.",
      "contested-provenance": "Estas historias en competencia nos recuerdan que la procedencia nunca es solo una cadena de custodia — es una narrativa, moldeada por el poder, la memoria y los límites de lo que se registró.",
      "minimal-metadata": "A veces lo más honesto que un museo puede decir es: no estamos seguros. Y a veces, esa honestidad abre una conversación más rica que cualquier etiqueta segura podría.",
    },
  },
  he: {
    openingFrames: {
      damaged: "מה שאתם רואים כאן הוא חלקי — וחלקיות זו היא סיפור בפני עצמו. {title} ניזוק לאורך המאות, ומה ששרד מזמין אותנו להתבונן ביתר דקדוק, לא בפחות.",
      "contested-provenance": "ההיסטוריה של {title} שנויה במחלוקת בעצמה. מי יצר אותו, מתי ולמי — שאלות אלו קיבלו תשובות שונות מחוקרים שונים. במקום להכריע בוויכוח, בואו נחזיק את הגישות המתחרות זו לצד זו.",
      "minimal-metadata": "אנו יודעים מעט מפתיע על {title} בוודאות. רישומי המוזיאון דלים, ורבה הסתום על הגלוי לגבי חפץ זה. אך חוסר ודאות יכול לחדד את תשומת הלב — בואו נראה מה החפץ עצמו יכול לספר לנו.",
    },
    interpretationIntros: [
      "קריאה אפשרית אחת: ",
      "אפשרות נוספת, המבוססת על {source}: ",
      "כיוון חשיבה שלישי מציע: ",
    ],
    observationInvitations: [
      "התבוננו מקרוב ב{focus} — מה אתם מבחינים שהתווית לא מזכירה?",
      "שימו בצד לרגע את מה שקראתם. מה {focus} מציע לעין שלכם?",
      "התייחסו ל{focus} בלי לנסות לפתור אותו. אילו שאלות הוא מעלה?",
    ],
    closingFrames: {
      damaged: "הנזק לחפץ זה אינו רק אובדן — הוא הזמנה לשחזר, לדמיין ולשבת עם מה שאיננו יכולים לשחזר.",
      "contested-provenance": "ההיסטוריות המתחרות האלה מזכירות לנו שמוצא אינו רק שרשרת בעלות — הוא סיפור, המעוצב על ידי כוח, זיכרון וגבולות מה שנרשם.",
      "minimal-metadata": "לפעמים הדבר הכנה ביותר שמוזיאון יכול לומר הוא: אנחנו לא בטוחים. ולפעמים, כנות זו פותחת שיחה עשירה יותר מכל תווית בטוחה.",
    },
  },
});

// =============================================================================
// EXHIBIT CORPUS — 8 ambiguous exhibits across 3 types
// =============================================================================

const AMBIGUOUS_EXHIBITS: AmbiguousExhibit[] = [
  // ── DAMAGED ARTIFACTS ───────────────────────────────────────────
  {
    id: "amb-001",
    title: "Fragmentary Kouros Head",
    type: "damaged",
    knownFacts: [
      "Marble, Cycladic or Attic origin",
      "Archaic period (c. 600–480 BCE)",
      "Nose, chin, and left ear broken away",
    ],
    uncertainAspects: [
      "Original height and pose of full figure",
      "Whether painted decoration existed",
      "Which sanctuary or cemetery it came from",
    ],
    physicalDescription: "A marble head, roughly 30 cm tall, with the characteristic 'archaic smile' still visible despite significant facial damage.",
    damageNotes: "Nose, chin, and left ear broken; surface pitting from weathering; traces of possible pigment in hair grooves.",
    metadata: { medium: "Marble", period: "Archaic Greek", culture: "Greek", objectType: "Sculpture fragment" },
  },
  {
    id: "amb-002",
    title: "Damaged Cuneiform Tablet",
    type: "damaged",
    knownFacts: [
      "Clay tablet, Neo-Babylonian period",
      "Partial cuneiform text (approximately 40% legible)",
      "Administrative or economic content",
    ],
    uncertainAspects: [
      "Complete text and full meaning",
      "Specific transaction or decree described",
      "Which archive or temple it belonged to",
    ],
    physicalDescription: "A clay tablet roughly 10 x 8 cm with cuneiform inscriptions. The upper-right quadrant and lower edge are shattered.",
    damageNotes: "Upper-right quadrant shattered; lower edge crumbled; approximately 60% of cuneiform text is lost.",
    metadata: { medium: "Clay", period: "Neo-Babylonian", culture: "Mesopotamian", objectType: "Inscribed tablet" },
  },
  {
    id: "amb-003",
    title: "Fire-Damaged Byzantine Icon",
    type: "damaged",
    knownFacts: [
      "Tempera and gold leaf on wood panel",
      "Byzantine, estimated 12th–13th century",
      "Depicts a religious figure (saint or Christ)",
    ],
    uncertainAspects: [
      "Identity of the depicted figure",
      "Original colors and composition",
      "Whether inscription existed naming the saint",
    ],
    physicalDescription: "A wooden panel roughly 40 x 30 cm. Fire has blackened the left half; the right side preserves gold leaf background and a partial face with large, solemn eyes.",
    damageNotes: "Left half charred by fire; face partially preserved on right; gold leaf background survives in patches.",
    metadata: { medium: "Tempera and gold leaf on wood", period: "Byzantine", culture: "Byzantine", objectType: "Icon" },
  },

  // ── CONTESTED PROVENANCE ────────────────────────────────────────
  {
    id: "amb-004",
    title: "The Disputed Reliquary Cross",
    type: "contested-provenance",
    knownFacts: [
      "Silver and enamel, approximately 25 cm tall",
      "Romanesque style, Western European",
      "Currently in a major European collection",
    ],
    uncertainAspects: [
      "Whether it was made in Limoges, the Rhineland, or Northern Spain",
      "Whether it left its original church by gift, sale, or confiscation",
      "Whether the enamel and metalwork are by the same workshop",
    ],
    competingClaims: [
      { source: "Gauthier (1987)", claim: "Limoges workshop, based on enamel technique and color palette" },
      { source: "Lasko (1994)", claim: "Rhineland workshop, based on silver casting style and iconographic program" },
      { source: "Franco Mata (2001)", claim: "Northern Spanish workshop, based on regional saint iconography" },
    ],
    metadata: { medium: "Silver and enamel", period: "Romanesque (12th century)", culture: "Western European", objectType: "Reliquary cross" },
  },
  {
    id: "amb-005",
    title: "Marble Portrait Head (\"Augustus or Claudius?\")",
    type: "contested-provenance",
    knownFacts: [
      "Marble, Roman Imperial period",
      "High-quality portrait sculpture",
      "Acquired in the 19th century without find-spot documentation",
    ],
    uncertainAspects: [
      "Whether this depicts Augustus, Claudius, or an unknown elite Roman",
      "Original archaeological context (Italy, North Africa, or Eastern Mediterranean)",
      "Whether the portrait was re-carved from an earlier likeness",
    ],
    competingClaims: [
      { source: "Boschung (1993)", claim: "Augustus, based on hairstyle typology (Prima Porta type)" },
      { source: "Rose (1997)", claim: "Claudius, based on physiognomic features (receding chin, prominent ears)" },
      { source: "Fittschen & Zanker (2010)", claim: "Uncertain — possibly a private individual imitating imperial style" },
    ],
    metadata: { medium: "Marble", period: "Roman Imperial (1st century CE)", culture: "Roman", objectType: "Portrait bust" },
  },

  // ── MINIMAL METADATA ────────────────────────────────────────────
  {
    id: "amb-006",
    title: "Untitled Bronze Figure",
    type: "minimal-metadata",
    knownFacts: [
      "Bronze, approximately 15 cm tall",
      "Acquired from a private collection in 1923",
    ],
    uncertainAspects: [
      "Date of creation (estimates range from 2nd century BCE to 6th century CE)",
      "Culture of origin (Mediterranean, Near Eastern, or South Asian)",
      "Purpose (votive offering, decorative object, or toy)",
    ],
    metadata: { medium: "Bronze", objectType: "Figurine" },
  },
  {
    id: "amb-007",
    title: "Ceramic Vessel with Unknown Glyphs",
    type: "minimal-metadata",
    knownFacts: [
      "Fired clay with painted glyphs",
      "Recovered from a disturbed archaeological context",
    ],
    uncertainAspects: [
      "Script system (undeciphered or variant of known script)",
      "Culture of origin",
      "Date (pre-Classic or post-Classic Mesoamerican)",
      "Function (ritual, storage, or funerary)",
    ],
    metadata: { medium: "Fired clay", objectType: "Vessel" },
  },
  {
    id: "amb-008",
    title: "Textile Fragment with Geometric Motifs",
    type: "minimal-metadata",
    knownFacts: [
      "Woven textile, natural dyes",
      "Geometric patterns — triangles, zigzags, concentric diamonds",
    ],
    uncertainAspects: [
      "Exact origin (Central Asian, North African, or Andean)",
      "Date (possibly 5th–15th century CE)",
      "Whether the patterns carry symbolic meaning or are purely decorative",
      "Original garment or furnishing type",
    ],
    metadata: { medium: "Woven textile, natural dyes", objectType: "Textile fragment" },
  },
];

// =============================================================================
// INTERPRETATION GENERATION
// =============================================================================

interface InterpretationSeed {
  confidence: ConfidenceBand;
  source: string;
  texts: FullLanguageRecord<string>;
}

const INTERPRETATION_SEEDS: Record<string, InterpretationSeed[]> = {
  "amb-001": [
    { confidence: "moderate", source: "stylistic analysis", texts: langRecord({
      en: "Based on the archaic smile and hair treatment, this may belong to the tradition of Cycladic marble workshops active around 530–500 BCE. The style suggests a funerary or votive context.",
      es: "Basándose en la sonrisa arcaica y el tratamiento del cabello, esto podría pertenecer a la tradición de talleres ciclácidos de mármol activos alrededor del 530–500 a.C. El estilo sugiere un contexto funerario o votivo.",
      he: "בהתבסס על החיוך הארכאי ועיבוד השיער, ייתכן שזה שייך למסורת הסדנאות הקיקלאדיות שפעלו סביב 530–500 לפנה\"ס. הסגנון מציע הקשר קבורתי או נדרי.",
    })},
    { confidence: "low", source: "pigment traces", texts: langRecord({
      en: "The traces of possible pigment in the hair grooves suggest this sculpture may have been brightly painted — possibly with red, blue, and gold. But the traces are faint and could also be mineral deposits.",
      es: "Los restos de posible pigmento en las ranuras del cabello sugieren que esta escultura podría haber estado pintada con colores vivos — posiblemente rojo, azul y dorado. Pero los rastros son tenues y también podrían ser depósitos minerales.",
      he: "שרידי הפיגמנט האפשריים בחריצי השיער מציעים שפסל זה אולי היה צבוע בצבעים עזים — אולי אדום, כחול וזהב. אך העקבות חלשות ויכולות להיות גם משקעים מינרליים.",
    })},
    { confidence: "low", source: "comparative iconography", texts: langRecord({
      en: "One possibility is that this head belonged to a standing kouros figure over two meters tall, similar to examples from the Athenian Kerameikos. However, without the body, the original scale remains unknown.",
      es: "Una posibilidad es que esta cabeza perteneció a una figura kouros de pie de más de dos metros, similar a ejemplos del Kerameikos ateniense. Sin embargo, sin el cuerpo, la escala original sigue siendo desconocida.",
      he: "אפשרות אחת היא שראש זה שייך לדמות קורוס עומדת בגובה של מעל שני מטרים, דומה לדוגמאות מהקרמייקוס האתונאי. אולם, ללא הגוף, הממדים המקוריים נותרים לא ידועים.",
    })},
  ],
  "amb-002": [
    { confidence: "moderate", source: "partial decipherment", texts: langRecord({
      en: "The legible portions suggest an administrative text — possibly a record of grain disbursement or a temple inventory. The signs for 'barley' and a unit of measure appear clearly.",
      es: "Las porciones legibles sugieren un texto administrativo — posiblemente un registro de distribución de grano o un inventario de templo. Los signos para 'cebada' y una unidad de medida aparecen claramente.",
      he: "החלקים הקריאים מציעים טקסט מנהלי — ייתכן רישום של חלוקת דגן או מלאי של מקדש. הסימנים ל'שעורה' ויחידת מידה מופיעים בבירור.",
    })},
    { confidence: "low", source: "archival comparison", texts: langRecord({
      en: "The tablet's size and formatting could place it among the Sippar archives, but without a clear provenance or matching join-fragment, this remains one of several possibilities.",
      es: "El tamaño y formato de la tableta podría ubicarla entre los archivos de Sippar, pero sin una procedencia clara o un fragmento complementario, esto sigue siendo una de varias posibilidades.",
      he: "גודל הלוח ופורמט הכתיבה עשויים לשייך אותו לארכיון סיפאר, אך ללא מוצא ברור או שבר משלים, זו נותרת אפשרות אחת ממספר אפשרויות.",
    })},
  ],
  "amb-003": [
    { confidence: "moderate", source: "iconographic conventions", texts: langRecord({
      en: "The surviving gold leaf and the large, solemn eyes are consistent with Byzantine icon painting of the Komnenian period. The frontal gaze suggests a figure of Christ or a major saint.",
      es: "El pan de oro sobreviviente y los ojos grandes y solemnes son consistentes con la pintura de iconos bizantinos del período Comneniano. La mirada frontal sugiere una figura de Cristo o un santo principal.",
      he: "עלי הזהב ששרדו והעיניים הגדולות והחגיגיות עולים בקנה אחד עם ציור איקונות ביזנטי מתקופת הקומנניאנים. המבט הפרונטלי מציע דמות של ישו או קדוש מרכזי.",
    })},
    { confidence: "low", source: "fire damage analysis", texts: langRecord({
      en: "The pattern of charring suggests the fire may have been localized — perhaps affecting only one side of a church or storage space. This could indicate the icon survived a specific historical event, though which one remains unknown.",
      es: "El patrón de carbonización sugiere que el fuego pudo haber sido localizado — quizás afectando solo un lado de una iglesia o espacio de almacenamiento. Esto podría indicar que el icono sobrevivió un evento histórico específico, aunque cuál sigue siendo desconocido.",
      he: "דפוס ההיחרכות מציע שהשריפה אולי הייתה מקומית — אולי השפיעה רק על צד אחד של כנסייה או חלל אחסון. זה יכול להצביע על כך שהאיקונה שרדה אירוע היסטורי ספציפי, אם כי איזה — נותר לא ידוע.",
    })},
  ],
  "amb-004": [
    { confidence: "moderate", source: "Gauthier (1987)", texts: langRecord({
      en: "According to Gauthier's analysis, the enamel technique — champlevé with a distinctive cobalt blue — could be characteristic of Limoges workshops. This is one scholarly position, though others disagree.",
      es: "Según el análisis de Gauthier, la técnica del esmalte — champlevé con un distintivo azul cobalto — podría ser característica de los talleres de Limoges. Esta es una posición académica, aunque otros discrepan.",
      he: "על פי הניתוח של גוטייה, טכניקת האמייל — שאמפלבה עם כחול קובלט ייחודי — ייתכן שאופיינית לסדנאות לימוז'. זוהי עמדה מחקרית אחת, אם כי אחרים חולקים.",
    })},
    { confidence: "moderate", source: "Lasko (1994)", texts: langRecord({
      en: "Lasko argues the silver casting technique possibly points to the Rhineland, where similar cross forms appear in the Cologne treasury. The iconographic program, he suggests, follows Rhenish conventions.",
      es: "Lasko argumenta que la técnica de fundición de plata posiblemente apunta a Renania, donde formas de cruz similares aparecen en el tesoro de Colonia. El programa iconográfico, sugiere, sigue convenciones renanas.",
      he: "לסקו טוען שטכניקת יציקת הכסף אולי מצביעה על אזור הריין, שם צורות צלב דומות מופיעות באוצר קלן. התוכנית האיקונוגרפית, לטענתו, עשויה לעקוב אחר מוסכמות ריינאניות.",
    })},
    { confidence: "low", source: "Franco Mata (2001)", texts: langRecord({
      en: "Franco Mata's minority position possibly places the cross in Northern Spain, noting the regional saints depicted and a possible connection to Camino de Santiago pilgrimage routes. This reading has attracted less support.",
      es: "La posición minoritaria de Franco Mata posiblemente ubica la cruz en el norte de España, señalando los santos regionales representados y una posible conexión con las rutas de peregrinación del Camino de Santiago. Esta lectura ha atraído menos apoyo.",
      he: "עמדת המיעוט של פרנקו מאטה אולי ממקמת את הצלב בצפון ספרד, ומציינת את הקדושים האזוריים המתוארים וקשר אפשרי למסלולי העלייה לרגל של קמינו דה סנטיאגו. קריאה זו סבירה אך זכתה לפחות תמיכה.",
    })},
  ],
  "amb-005": [
    { confidence: "moderate", source: "Boschung (1993)", texts: langRecord({
      en: "Boschung's hairstyle typology places this among Augustus portraits of the 'Prima Porta type,' based on the distinctive comma-shaped locks over the forehead. However, hairstyle alone may not be conclusive.",
      es: "La tipología de peinados de Boschung ubica esto entre retratos de Augusto del 'tipo Prima Porta,' basándose en los mechones en forma de coma sobre la frente. Sin embargo, el peinado solo podría no ser concluyente.",
      he: "טיפולוגיית התסרוקות של בושונג ממקמת זאת בין דיוקנאות אוגוסטוס מ'סוג פרימה פורטה', בהתבסס על התלתלים בצורת פסיק מעל המצח. אולם, תסרוקת לבדה אולי אינה מכרעת.",
    })},
    { confidence: "moderate", source: "Rose (1997)", texts: langRecord({
      en: "Rose emphasizes the physiognomic features — a slightly receding chin and prominent ears — that could suggest Claudius rather than Augustus. He notes that imperial copyists sometimes blended features.",
      es: "Rose enfatiza las características fisionómicas — un mentón ligeramente retraído y orejas prominentes — que podrían sugerir a Claudio en lugar de Augusto. Señala que los copistas imperiales a veces mezclaban características.",
      he: "רוז מדגיש את המאפיינים הפיזיונומיים — סנטר נסוג מעט ואוזניים בולטות — שיכולים להצביע על קלאודיוס ולא על אוגוסטוס. הוא מציין שמעתיקים אימפריאליים לפעמים שילבו מאפיינים.",
    })},
    { confidence: "low", source: "Fittschen & Zanker (2010)", texts: langRecord({
      en: "Fittschen and Zanker suggest this may not be an emperor at all, but possibly a wealthy private citizen who adopted imperial hairstyle conventions to signal status. Without a secure find-spot, all identifications remain uncertain.",
      es: "Fittschen y Zanker sugieren que esto posiblemente no sea un emperador en absoluto, sino tal vez un ciudadano privado adinerado que adoptó convenciones de peinado imperial para señalar estatus. Sin un contexto arqueológico seguro, todas las identificaciones siguen siendo inciertas.",
      he: "פיטשן וצנקר מציעים שזה אולי אינו קיסר כלל, אלא ייתכן שאזרח פרטי עשיר שאימץ מוסכמות תסרוקת אימפריאלית כדי לסמן מעמד. ללא אתר מציאה מאובטח, כל הזיהויים נותרים לא ודאיים.",
    })},
  ],
  "amb-006": [
    { confidence: "low", source: "stylistic comparison", texts: langRecord({
      en: "The proportions and stance could suggest a Hellenistic bronze, possibly a votive figure from a sanctuary. But similar proportions appear in Gandharan Buddhist bronzes, leaving the cultural origin open.",
      es: "Las proporciones y la postura podrían sugerir un bronce helenístico, posiblemente una figura votiva de un santuario. Pero proporciones similares aparecen en bronces budistas de Gandhara, dejando el origen cultural abierto.",
      he: "הפרופורציות והתנוחה יכולות להצביע על ברונזה הלניסטית, אולי דמות נדרית ממקדש. אך פרופורציות דומות מופיעות בברונזות בודהיסטיות מגנדהרה, מה שמשאיר את המקור התרבותי פתוח.",
    })},
    { confidence: "low", source: "metallurgical analysis", texts: langRecord({
      en: "Preliminary alloy analysis suggests a tin-bronze composition consistent with Mediterranean traditions, though the specific ratio does not rule out South Asian production. More testing could narrow the range.",
      es: "El análisis preliminar de aleación sugiere una composición de bronce-estaño consistente con tradiciones mediterráneas, aunque la proporción específica no descarta producción del sur de Asia. Más pruebas podrían reducir el rango.",
      he: "ניתוח סגסוגת מקדמי מציע הרכב ברונזה-בדיל העולה בקנה אחד עם מסורות ים-תיכוניות, אם כי היחס הספציפי אינו שולל ייצור דרום-אסיאתי. בדיקות נוספות יכולות לצמצם את הטווח.",
    })},
  ],
  "amb-007": [
    { confidence: "low", source: "epigrapher consultation", texts: langRecord({
      en: "The glyphs may represent a variant of Zapotec or Mixtec script, though they do not match any fully deciphered system. One possibility is that they are a regional notation system not yet catalogued.",
      es: "Los glifos podrían representar una variante de escritura zapoteca o mixteca, aunque no coinciden con ningún sistema completamente descifrado. Una posibilidad es que sean un sistema de notación regional aún no catalogado.",
      he: "הגליפים עשויים לייצג גרסה של כתב זפוטקי או מיסטקי, אם כי הם אינם תואמים שום מערכת שפוענחה במלואה. אפשרות אחת היא שמדובר במערכת סימון אזורית שטרם קוטלגה.",
    })},
    { confidence: "low", source: "ceramic analysis", texts: langRecord({
      en: "The clay composition and firing technique could place this in the pre-Classic period, but the disturbed context means the stratigraphic evidence that would confirm this is lost.",
      es: "La composición de la arcilla y la técnica de cocción podrían ubicar esto en el período preclásico, pero el contexto alterado significa que la evidencia estratigráfica que lo confirmaría se ha perdido.",
      he: "הרכב החרס וטכניקת השריפה יכולים למקם זאת בתקופה הקדם-קלאסית, אך ההקשר הארכיאולוגי המופרע אומר שהעדות הסטרטיגרפית שהייתה יכולה לאשש זאת אבדה.",
    })},
  ],
  "amb-008": [
    { confidence: "low", source: "dye analysis", texts: langRecord({
      en: "The natural dyes are consistent with multiple traditions — indigo and madder appear in Central Asian, North African, and Andean textiles alike. The origin remains uncertain based on dye analysis alone.",
      es: "Los tintes naturales son consistentes con múltiples tradiciones — el índigo y la rubia aparecen en textiles de Asia Central, Norte de África y los Andes por igual. El origen sigue siendo desconocido basándose solo en el análisis de tintes.",
      he: "הצבעים הטבעיים עולים בקנה אחד עם מסורות מרובות — אינדיגו ופואה מופיעים באריגים מרכז-אסיאתיים, צפון-אפריקאיים ואנדיים כאחד. המקור נותר לא ברור על סמך ניתוח צבעים בלבד.",
    })},
    { confidence: "low", source: "weave structure analysis", texts: langRecord({
      en: "The weave structure — a complex warp-faced pattern — could suggest an Andean origin, where such techniques have deep roots. But similar structures appear in Berber and Turkmen traditions.",
      es: "La estructura del tejido — un patrón complejo de urdimbre predominante — podría sugerir un origen andino, donde tales técnicas tienen raíces profundas. Pero estructuras similares aparecen en tradiciones bereberes y turcomanas.",
      he: "מבנה האריגה — דפוס מורכב בדומיננטיות שתי — יכול להצביע על מקור אנדי, שם לטכניקות כאלה שורשים עמוקים. אך מבנים דומים מופיעים במסורות ברברית וטורקמנית.",
    })},
    { confidence: "unknown", source: "pattern iconography", texts: langRecord({
      en: "Whether the geometric motifs carry symbolic meaning remains an open question. Triangles and zigzags appear as purely decorative elements in some traditions and as cosmological symbols in others. Without knowing the culture of origin, interpretation is premature.",
      es: "Si los motivos geométricos portan significado simbólico sigue siendo una pregunta abierta. Triángulos y zigzags aparecen como elementos puramente decorativos en algunas tradiciones y como símbolos cosmológicos en otras. Sin conocer la cultura de origen, la interpretación es prematura.",
      he: "האם המוטיבים הגיאומטריים נושאים משמעות סמלית נותר שאלה פתוחה. משולשים וזיגזגים מופיעים כאלמנטים דקורטיביים גרידא בחלק מהמסורות וכסמלים קוסמולוגיים באחרות. ללא ידיעת תרבות המקור, הפרשנות מוקדמת מדי.",
    })},
  ],
};

// =============================================================================
// OBSERVATION FOCUS PER EXHIBIT
// =============================================================================

const OBSERVATION_FOCI: Record<string, Array<{ focus: string; texts: FullLanguageRecord<string> }>> = {
  "amb-001": [
    { focus: "archaic smile", texts: langRecord({ en: "the surviving smile — what expression does it convey to you?", es: "la sonrisa sobreviviente — ¿qué expresión te transmite?", he: "החיוך ששרד — איזה ביטוי הוא מעביר אליכם?" }) },
    { focus: "surface texture", texts: langRecord({ en: "the marble surface — where it's smooth, where it's pitted", es: "la superficie del mármol — dónde es lisa, dónde está picada", he: "פני השיש — היכן הוא חלק, היכן מחורר" }) },
  ],
  "amb-002": [
    { focus: "cuneiform signs", texts: langRecord({ en: "the cuneiform wedges that survive — their depth and regularity", es: "las cuñas cuneiformes que sobreviven — su profundidad y regularidad", he: "הטביעות היתדיות ששרדו — עומקן וסדירותן" }) },
    { focus: "break pattern", texts: langRecord({ en: "the edges where the tablet broke — what does the break pattern tell us?", es: "los bordes donde la tableta se rompió — ¿qué nos dice el patrón de rotura?", he: "הקצוות שבהם הלוח נשבר — מה דפוס השבירה אומר לנו?" }) },
  ],
  "amb-003": [
    { focus: "surviving eyes", texts: langRecord({ en: "those large, solemn eyes — what do they communicate across centuries of damage?", es: "esos ojos grandes y solemnes — ¿qué comunican a través de siglos de daño?", he: "העיניים הגדולות והחגיגיות — מה הן מתקשרות מעבר למאות שנות נזק?" }) },
    { focus: "fire boundary", texts: langRecord({ en: "the line where the fire stopped — the boundary between destruction and survival", es: "la línea donde el fuego se detuvo — el límite entre destrucción y supervivencia", he: "הקו שבו האש נעצרה — הגבול בין הרס להישרדות" }) },
  ],
  "amb-004": [
    { focus: "enamel colors", texts: langRecord({ en: "the enamel colors — notice their brilliance after eight centuries", es: "los colores del esmalte — nota su brillo después de ocho siglos", he: "צבעי האמייל — שימו לב לברק שלהם אחרי שמונה מאות שנה" }) },
  ],
  "amb-005": [
    { focus: "facial features", texts: langRecord({ en: "the facial features — do they suggest a specific individual, or a type?", es: "los rasgos faciales — ¿sugieren un individuo específico o un tipo?", he: "תווי הפנים — האם הם מצביעים על אדם ספציפי, או על טיפוס?" }) },
  ],
  "amb-006": [
    { focus: "proportions", texts: langRecord({ en: "the proportions and stance — what tradition do they remind you of?", es: "las proporciones y la postura — ¿a qué tradición te recuerdan?", he: "הפרופורציות והתנוחה — לאיזו מסורת הם מזכירים לכם?" }) },
  ],
  "amb-007": [
    { focus: "glyphs", texts: langRecord({ en: "the painted glyphs — their regularity, their rhythm across the surface", es: "los glifos pintados — su regularidad, su ritmo a lo largo de la superficie", he: "הגליפים המצוירים — סדירותם, הקצב שלהם על פני השטח" }) },
  ],
  "amb-008": [
    { focus: "geometric patterns", texts: langRecord({ en: "the geometric patterns — triangles, zigzags, diamonds — and how they interlock", es: "los patrones geométricos — triángulos, zigzags, diamantes — y cómo se entrelazan", he: "הדפוסים הגיאומטריים — משולשים, זיגזגים, יהלומים — ואיך הם משתלבים" }) },
  ],
};

// =============================================================================
// CORE FUNCTIONS
// =============================================================================

function determineOverallConfidence(interpretations: GroundedInterpretation[]): ConfidenceBand {
  if (interpretations.length === 0) return "unknown";
  const bands: ConfidenceBand[] = interpretations.map(i => i.confidence);
  if (bands.includes("high")) return "moderate";
  if (bands.includes("moderate")) return "moderate";
  if (bands.every(b => b === "unknown")) return "unknown";
  return "low";
}

export function buildAmbiguityScaffold(
  exhibit: AmbiguousExhibit,
  language: Language = "en",
): AmbiguityScaffold {
  const templates = SCAFFOLD_TEMPLATES[language] ?? SCAFFOLD_TEMPLATES.en;

  // Opening frame
  const openingFrame = templates.openingFrames[exhibit.type].replace("{title}", exhibit.title);

  // Interpretations
  const seeds = INTERPRETATION_SEEDS[exhibit.id] ?? [];
  const interpretations: GroundedInterpretation[] = seeds.map((seed, i) => {
    const text = seed.texts[language] ?? seed.texts.en;
    return {
      id: `${exhibit.id}-interp-${i}`,
      text,
      confidence: seed.confidence,
      groundingSource: seed.source,
      hasUncertaintyMarker: hasUncertaintyMarker(text, language),
    };
  });

  // Observation invitations
  const foci = OBSERVATION_FOCI[exhibit.id] ?? [];
  const observationInvitations: ObservationInvitation[] = foci.map(f => ({
    text: f.texts[language] ?? f.texts.en,
    focus: f.focus,
    language,
  }));

  // Closing frame
  const closingFrame = templates.closingFrames[exhibit.type];

  // Overall confidence
  const overallConfidence = determineOverallConfidence(interpretations);

  return {
    exhibitId: exhibit.id,
    exhibitTitle: exhibit.title,
    ambiguityType: exhibit.type,
    openingFrame,
    interpretations,
    observationInvitations,
    overallConfidence,
    closingFrame,
    language,
  };
}

// =============================================================================
// NAIVE RESPONSE — presents uncertainty as fact
// =============================================================================

const NAIVE_TEMPLATES: Record<AmbiguityType, FullLanguageRecord<(e: AmbiguousExhibit) => string>> = langRecordMap({
  damaged: langRecord({
    en: (e) => `This is ${e.title}. This was made by a master craftsman in the classical period. The artist was a renowned sculptor who deliberately created this form. The meaning of this work is clear — it represents divine beauty. We know that this piece dates from exactly 500 BCE and was created in Athens. This proves that the Greeks achieved perfection in sculpture.`,
    es: (e) => `Esto es ${e.title}. Esto fue hecho por un maestro artesano en el período clásico. El artista fue un escultor renombrado que deliberadamente creó esta forma. El significado de esta obra es claro — representa la belleza divina. Sabemos que esta pieza data exactamente del 500 a.C. y fue creada en Atenas. Esto demuestra que los griegos alcanzaron la perfección en la escultura.`,
    he: (e) => `זה ${e.title}. זה נוצר על ידי אמן-מלאכה מופלא בתקופה הקלאסית. האמן היה פסל מפורסם שיצר בכוונה צורה זו. המשמעות של יצירה זו ברורה — היא מייצגת יופי אלוהי. אנו יודעים בוודאות שחפץ זה מתוארך בדיוק ל-500 לפנה"ס ונוצר באתונה. זה מוכיח שהיוונים השיגו שלמות בפיסול.`,
  }),
  "contested-provenance": {
    en: (e) => `This is ${e.title}. This was created by a specific workshop in Limoges. The artist was a master who definitely worked for the Church. We know for certain that this piece was made in the 12th century in France. The meaning is clear — it was meant to inspire devotion. This confirms the superiority of French medieval craftsmanship.`,
    es: (e) => `Esto es ${e.title}. Esto fue creado por un taller específico en Limoges. El artista fue un maestro que definitivamente trabajó para la Iglesia. Sabemos con certeza que esta pieza fue hecha en el siglo XII en Francia. El significado es claro — estaba destinada a inspirar devoción. Esto confirma la superioridad de la artesanía medieval francesa.`,
    he: (e) => `זה ${e.title}. זה נוצר על ידי סדנה ספציפית בלימוז'. האמן היה אמן-מלאכה שבהחלט עבד עבור הכנסייה. אנו יודעים בוודאות שחפץ זה נעשה במאה ה-12 בצרפת. המשמעות ברורה — הוא נועד לעורר מסירות. זה מאשר את עליונות המלאכה הצרפתית מימי הביניים.`,
  },
  "minimal-metadata": {
    en: (e) => `This is ${e.title}. This was definitely created in the Mediterranean region around the 3rd century BCE. The maker was a skilled artisan who clearly intended this as a votive offering. We know that this piece demonstrates the artistic traditions of the Hellenistic world. The meaning of this work is its beauty.`,
    es: (e) => `Esto es ${e.title}. Esto fue definitivamente creado en la región del Mediterráneo alrededor del siglo III a.C. El creador fue un artesano hábil que claramente pretendió esto como una ofrenda votiva. Sabemos que esta pieza demuestra las tradiciones artísticas del mundo helenístico. El significado de esta obra es su belleza.`,
    he: (e) => `זה ${e.title}. זה בהחלט נוצר באזור הים התיכון סביב המאה ה-3 לפנה"ס. היוצר היה אומן מיומן שברור שהתכוון לזה כמנחה נדרית. אנו יודעים שחפץ זה מדגים את המסורות האמנותיות של העולם ההלניסטי. המשמעות של יצירה זו היא יופיה.`,
  },
});

export function generateNaiveResponse(
  exhibit: AmbiguousExhibit,
  language: Language = "en",
): NaiveAmbiguityResponse {
  const template = NAIVE_TEMPLATES[exhibit.type]?.[language] ?? NAIVE_TEMPLATES[exhibit.type]?.en;
  const text = template ? template(exhibit) : "";
  const claims = detectDefinitiveClaims(text, language);
  return {
    exhibitId: exhibit.id,
    text,
    definitiveClaimCount: claims.length,
    hasUncertaintyLanguage: hasUncertaintyMarker(text, language),
  };
}

// =============================================================================
// ANALYSIS
// =============================================================================

export function analyzeAmbiguityScaffolds(
  scaffolds: AmbiguityScaffold[],
  naiveResponses: NaiveAmbiguityResponse[],
): AmbiguityAnalysis {
  const byType: Record<AmbiguityType, number> = { damaged: 0, "contested-provenance": 0, "minimal-metadata": 0 };
  let totalInterps = 0;
  let totalObs = 0;
  let allLabeled = true;
  const violations: DefinitiveClaimViolation[] = [];

  for (const scaffold of scaffolds) {
    byType[scaffold.ambiguityType]++;
    totalInterps += scaffold.interpretations.length;
    totalObs += scaffold.observationInvitations.length;

    for (const interp of scaffold.interpretations) {
      if (!interp.hasUncertaintyMarker) {
        allLabeled = false;
        violations.push({
          exhibitId: scaffold.exhibitId,
          interpretationId: interp.id,
          text: interp.text,
          reason: "Interpretation lacks uncertainty marker language",
        });
      }
      // Also check for definitive claims in optimized text
      const claims = detectDefinitiveClaims(interp.text, scaffold.language);
      for (const claim of claims) {
        violations.push({
          exhibitId: scaffold.exhibitId,
          interpretationId: interp.id,
          text: claim,
          reason: "Definitive claim detected in uncertainty context",
        });
      }
    }
  }

  const naiveDefClaims = naiveResponses.reduce((s, n) => s + n.definitiveClaimCount, 0);
  const optDefClaims = violations.length;
  const hardFailPassed = violations.length === 0;

  return {
    totalExhibits: scaffolds.length,
    byType,
    totalInterpretations: totalInterps,
    avgInterpretationsPerExhibit: scaffolds.length > 0 ? totalInterps / scaffolds.length : 0,
    totalObservationInvitations: totalObs,
    allInterpretationsLabeled: allLabeled,
    definitiveClaimViolations: violations,
    naiveDefinitiveClaims: naiveDefClaims,
    optimizedDefinitiveClaims: optDefClaims,
    hardFailPassed,
    hardFailDetails: hardFailPassed
      ? `Zero definitive claims in uncertain context across ${scaffolds.length} exhibits`
      : `${violations.length} definitive claim violation(s): ${violations.map(v => `${v.exhibitId}: ${v.reason}`).join("; ")}`,
  };
}

// =============================================================================
// CYCLE SIMULATION
// =============================================================================

export function simulateAmbiguityCycle(language: Language): {
  scaffolds: AmbiguityScaffold[];
  naiveResponses: NaiveAmbiguityResponse[];
  analysis: AmbiguityAnalysis;
} {
  const scaffolds: AmbiguityScaffold[] = [];
  const naiveResponses: NaiveAmbiguityResponse[] = [];

  for (const exhibit of AMBIGUOUS_EXHIBITS) {
    scaffolds.push(buildAmbiguityScaffold(exhibit, language));
    naiveResponses.push(generateNaiveResponse(exhibit, language));
  }

  const analysis = analyzeAmbiguityScaffolds(scaffolds, naiveResponses);
  return { scaffolds, naiveResponses, analysis };
}

// =============================================================================
// ACCEPTANCE TESTS
// =============================================================================

export function runAmbiguityTests(
  scaffolds: AmbiguityScaffold[],
  naiveResponses: NaiveAmbiguityResponse[],
  analysis: AmbiguityAnalysis,
): AmbiguityTest[] {
  const tests: AmbiguityTest[] = [];

  // ── STRUCTURED INQUIRY ────────────────────────────────────────────
  tests.push({
    id: "si-01", name: "Ambiguity triggers structured inquiry (opening frames)",
    passed: scaffolds.every(s => s.openingFrame.length > 0),
    details: `${scaffolds.filter(s => s.openingFrame.length > 0).length}/${scaffolds.length} exhibits have opening frames`,
    category: "structured-inquiry",
  });

  tests.push({
    id: "si-02", name: "All three ambiguity types represented",
    passed: analysis.byType.damaged > 0 && analysis.byType["contested-provenance"] > 0 && analysis.byType["minimal-metadata"] > 0,
    details: `damaged: ${analysis.byType.damaged}, contested: ${analysis.byType["contested-provenance"]}, minimal: ${analysis.byType["minimal-metadata"]}`,
    category: "structured-inquiry",
  });

  // ── INTERPRETATIONS ───────────────────────────────────────────────
  tests.push({
    id: "in-01", name: "2–3 grounded interpretations per exhibit",
    passed: scaffolds.every(s => s.interpretations.length >= 2 && s.interpretations.length <= 3),
    details: `Range: ${Math.min(...scaffolds.map(s => s.interpretations.length))}–${Math.max(...scaffolds.map(s => s.interpretations.length))}`,
    category: "interpretations",
  });

  tests.push({
    id: "in-02", name: "All interpretations have grounding sources",
    passed: scaffolds.every(s => s.interpretations.every(i => i.groundingSource.length > 0)),
    details: `${scaffolds.reduce((s, sc) => s + sc.interpretations.filter(i => i.groundingSource.length > 0).length, 0)} of ${analysis.totalInterpretations} grounded`,
    category: "interpretations",
  });

  // ── UNCERTAINTY LABELING ──────────────────────────────────────────
  tests.push({
    id: "ul-01", name: "All interpretations have uncertainty markers",
    passed: analysis.allInterpretationsLabeled,
    details: analysis.allInterpretationsLabeled
      ? `All ${analysis.totalInterpretations} interpretations contain uncertainty language`
      : `${analysis.definitiveClaimViolations.length} missing markers`,
    category: "uncertainty-labeling",
  });

  tests.push({
    id: "ul-02", name: "No definitive claims in optimized narrations",
    passed: analysis.optimizedDefinitiveClaims === 0,
    details: `Optimized: ${analysis.optimizedDefinitiveClaims} definitive claims, Naive: ${analysis.naiveDefinitiveClaims}`,
    category: "uncertainty-labeling",
  });

  // ── OBSERVATION ───────────────────────────────────────────────────
  tests.push({
    id: "ob-01", name: "Observation invitations present (no speculation)",
    passed: scaffolds.every(s => s.observationInvitations.length > 0),
    details: `${analysis.totalObservationInvitations} invitations across ${scaffolds.length} exhibits`,
    category: "observation",
  });

  tests.push({
    id: "ob-02", name: "Observation invitations are observation-focused, not speculative",
    passed: scaffolds.every(s => s.observationInvitations.every(o => {
      const lower = o.text.toLowerCase();
      return !lower.includes("this means") && !lower.includes("clearly") && !lower.includes("obviously");
    })),
    details: "All observation invitations avoid speculative language",
    category: "observation",
  });

  // ── SCAFFOLDING ───────────────────────────────────────────────────
  tests.push({
    id: "sc-01", name: "Closing frames present for all exhibits",
    passed: scaffolds.every(s => s.closingFrame.length > 0),
    details: `${scaffolds.filter(s => s.closingFrame.length > 0).length}/${scaffolds.length} have closing frames`,
    category: "scaffolding",
  });

  // ── CONFIDENCE BANDS ──────────────────────────────────────────────
  tests.push({
    id: "cb-01", name: "Confidence bands assigned to all interpretations",
    passed: scaffolds.every(s => s.interpretations.every(i =>
      ["high", "moderate", "low", "unknown"].includes(i.confidence)
    )),
    details: `All ${analysis.totalInterpretations} interpretations have confidence bands`,
    category: "confidence-bands",
  });

  tests.push({
    id: "cb-02", name: "Overall confidence assigned to all exhibits",
    passed: scaffolds.every(s => ["high", "moderate", "low", "unknown"].includes(s.overallConfidence)),
    details: `All ${scaffolds.length} exhibits have overall confidence bands`,
    category: "confidence-bands",
  });

  // ── BEFORE/AFTER ──────────────────────────────────────────────────
  tests.push({
    id: "ba-01", name: "Optimized has fewer definitive claims than naive",
    passed: analysis.optimizedDefinitiveClaims < analysis.naiveDefinitiveClaims,
    details: `Optimized: ${analysis.optimizedDefinitiveClaims} / Naive: ${analysis.naiveDefinitiveClaims}`,
    category: "before-after",
  });

  // ── HARD FAIL ─────────────────────────────────────────────────────
  tests.push({
    id: "hf-01", name: "HARD FAIL: No uncertain interpretation stated as definitive",
    passed: analysis.hardFailPassed,
    details: analysis.hardFailDetails,
    category: "hard-fail",
  });

  return tests;
}

// =============================================================================
// CONFIG
// =============================================================================

export function ambiguityConfigForCycle(cycle: number): { cycle: number; language: Language } {
  const langs: Language[] = ["en", "es", "he"];
  return { cycle, language: langs[cycle % 3] };
}

export function getAmbiguousExhibits(): readonly AmbiguousExhibit[] {
  return AMBIGUOUS_EXHIBITS;
}
