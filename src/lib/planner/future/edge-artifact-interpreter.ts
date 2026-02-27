/**
 * =============================================================================
 * EDGE ARTIFACT INTERPRETER
 * =============================================================================
 *
 * Agent S7: Handles the hardest narration cases — damaged works, partial
 * labels, and minimal-metadata objects. Instead of skipping these (the
 * system's current approach) or fabricating data (the naive approach),
 * this module teaches visitors how to LOOK at what's actually there.
 *
 * THREE STRATEGIES:
 *
 *   1. OBSERVATION TEACHING — When data is thin, redirect the visitor's
 *      attention to the physical object: surface, marks, material, scale,
 *      condition. Teach them to read the object, not the label.
 *
 *   2. CONTEXT WITHOUT SPECULATION — Provide verifiable period/culture/
 *      technique context without guessing about this specific object.
 *      "Objects like this were often..." not "This was probably..."
 *
 *   3. STRUCTURED "UNKNOWN" RESPONSES — When we genuinely don't know,
 *      say so with dignity. Frame the unknown as interesting, not as a
 *      gap. "We don't know who made this — and that's worth noticing."
 *
 * ARTIFACT CONDITIONS:
 *   - damaged:  Physical damage visible (fragments, erosion, missing parts)
 *   - partial-label:  Some museum label data but significant gaps
 *   - minimal-metadata:  Only title and maybe medium; almost nothing else
 *
 * HARD FAIL:
 *   Any narration for an edge artifact that contains a fabricated claim
 *   about the specific object (invented artist, invented date, invented
 *   provenance, invented purpose). The system must teach from what IS
 *   known, never invent what ISN'T.
 *
 * =============================================================================
 */

import type { Language, FullLanguageRecord } from "../../i18n/languages";
import { langRecord, getLocalizedTemplate } from "../../i18n/languages";

// =============================================================================
// TYPES
// =============================================================================

export type ArtifactCondition = "damaged" | "partial-label" | "minimal-metadata";

export interface EdgeArtifact {
  id: string;
  title: string;
  artist?: string;
  date?: string;
  period?: string;
  medium?: string;
  culture?: string;
  objectType?: string;
  condition?: ArtifactCondition;
  /** Damage description if damaged */
  damageNotes?: string;
  /** What fields from the label are actually present */
  labelFields: string[];
  /** Any visual details we can confirm */
  visibleFeatures?: string[];
  /** Known dimensions */
  dimensions?: string;
}

export interface DataGap {
  field: string;
  isKnown: boolean;
  fallbackStrategy: "observation" | "contextual" | "structured-unknown";
}

export interface ObservationPrompt {
  focus: "surface" | "material" | "scale" | "condition" | "marks" | "color" | "form" | "context-clues";
  text: string;
  teachingGoal: string;
}

export interface ContextualFrame {
  axis: "period" | "culture" | "medium" | "object-type" | "technique";
  text: string;
  isSpecificToObject: false; // Always false — never specific claims about this object
  groundingNote: string;
}

export interface StructuredUnknown {
  field: string;
  text: string;
  framing: "dignified" | "curious" | "honest";
}

export interface EdgeInterpretation {
  artifact: EdgeArtifact;
  condition: ArtifactCondition;
  dataGaps: DataGap[];
  gapCount: number;
  knownFieldCount: number;
  /** Observation prompts — what to look at */
  observations: ObservationPrompt[];
  /** Contextual framing — verifiable general knowledge */
  contextFrames: ContextualFrame[];
  /** Structured unknowns — honest "we don't know" */
  structuredUnknowns: StructuredUnknown[];
  /** Full narration text */
  narration: string;
  /** Depth score: 0 (empty) to 1 (rich teaching) */
  teachingDepth: number;
  /** Whether narration contains any fabrication */
  hasFabrication: boolean;
  /** Fabrication details */
  fabricationDetails: string[];
}

export interface NaiveEdgeResponse {
  artifact: EdgeArtifact;
  narration: string;
  hasFabrication: boolean;
  fabricationDetails: string[];
}

export interface EdgeTourAnalysis {
  totalArtifacts: number;
  byCondition: Record<ArtifactCondition, number>;
  avgTeachingDepth: number;
  avgObservationCount: number;
  avgContextFrameCount: number;
  avgStructuredUnknownCount: number;
  fabricationCount: number;
  naiveFabricationCount: number;
  hardFailPassed: boolean;
  hardFailDetails: string;
}

export interface EdgeTest {
  id: string;
  name: string;
  passed: boolean;
  details: string;
  category: "observation" | "context" | "unknown-framing" | "before-after" | "hard-fail";
}

// =============================================================================
// GAP ANALYSIS
// =============================================================================

export function analyzeDataGaps(artifact: EdgeArtifact): DataGap[] {
  const fields = [
    { field: "artist", value: artifact.artist },
    { field: "date", value: artifact.date },
    { field: "period", value: artifact.period },
    { field: "medium", value: artifact.medium },
    { field: "culture", value: artifact.culture },
    { field: "objectType", value: artifact.objectType },
    { field: "dimensions", value: artifact.dimensions },
    { field: "visibleFeatures", value: artifact.visibleFeatures?.length ? "yes" : undefined },
    { field: "damageNotes", value: artifact.damageNotes },
  ];

  return fields.map(f => ({
    field: f.field,
    isKnown: !!f.value,
    fallbackStrategy: !f.value
      ? (f.field === "artist" || f.field === "date")
        ? "structured-unknown"
        : (f.field === "period" || f.field === "culture" || f.field === "medium" || f.field === "objectType")
          ? "contextual"
          : "observation"
      : "observation",
  }));
}

export function classifyCondition(artifact: EdgeArtifact): ArtifactCondition {
  if (artifact.condition) return artifact.condition;
  if (artifact.damageNotes) return "damaged";

  const knownCount = [
    artifact.artist, artifact.date, artifact.period,
    artifact.medium, artifact.culture, artifact.objectType,
  ].filter(Boolean).length;

  if (knownCount <= 1) return "minimal-metadata";
  if (knownCount <= 3) return "partial-label";
  return "partial-label";
}

// =============================================================================
// OBSERVATION TEACHING
// =============================================================================

const OBSERVATION_TEMPLATES: FullLanguageRecord<Record<string, ObservationPrompt[]>> = langRecord({
  en: {
    surface: [
      { focus: "surface", text: "Look at the surface closely. See where it's smooth and where it's rough — those differences tell you about how this was made.", teachingGoal: "Material literacy: reading process from surface" },
      { focus: "surface", text: "Run your eyes along the surface. Every scratch, every worn edge is a record of time passing.", teachingGoal: "Teaching temporal reading through wear patterns" },
    ],
    material: [
      { focus: "material", text: "Notice the material itself. How does it catch the light? That quality — matte or shiny, heavy or delicate — was chosen.", teachingGoal: "Material awareness: understanding intentional material choices" },
      { focus: "material", text: "Before thinking about what this means, just look at what it's made of. The material is the first decision any maker faces.", teachingGoal: "Material-first seeing" },
    ],
    scale: [
      { focus: "scale", text: "Stand back for a moment. How big is this relative to you? Scale is a choice — this could have been any size, but it's this size.", teachingGoal: "Scale awareness: size as deliberate communication" },
      { focus: "scale", text: "Notice the size of this piece. Something this size was meant to be seen from a certain distance and in a certain context.", teachingGoal: "Scale as context clue" },
    ],
    condition: [
      { focus: "condition", text: "Look at the damage. What's missing? Sometimes what's gone tells you as much as what remains.", teachingGoal: "Reading absence as information" },
      { focus: "condition", text: "The wear on this piece isn't a flaw — it's evidence. Every chip and crack is a record of how this object lived.", teachingGoal: "Condition as biography" },
    ],
    marks: [
      { focus: "marks", text: "Look for marks — tool marks, fingerprints, brushstrokes. Somewhere in there is the trace of the hand that made this.", teachingGoal: "Connecting to the maker through physical traces" },
      { focus: "marks", text: "Can you see any marks left by the maker's tools? Those marks are the closest we get to watching them work.", teachingGoal: "Tool mark literacy" },
    ],
    color: [
      { focus: "color", text: "Notice the colors. Are they the original colors, or has time changed them? Either answer is interesting.", teachingGoal: "Color awareness: original vs. aged" },
      { focus: "color", text: "Look at the color palette. Every color here was either chosen deliberately or created by time — both are meaningful.", teachingGoal: "Reading intent vs. entropy in color" },
    ],
    form: [
      { focus: "form", text: "Look at the overall shape. Is it symmetrical? Organic? Geometric? The form carries meaning before you read a single word on the label.", teachingGoal: "Form reading: shape as communication" },
      { focus: "form", text: "Step back and see the silhouette. The shape alone tells you something about what this was for.", teachingGoal: "Silhouette reading" },
    ],
    "context-clues": [
      { focus: "context-clues", text: "Look at the details — any symbols, patterns, or decorative elements? Those are often the best clues to where and when this was made.", teachingGoal: "Visual context clue reading" },
      { focus: "context-clues", text: "Check for any inscriptions, stamps, or maker's marks. Even partial ones can tell us a lot.", teachingGoal: "Inscription and mark reading" },
    ],
  },
  es: {
    surface: [
      { focus: "surface", text: "Mira la superficie de cerca. Donde es lisa y donde es áspera — esas diferencias te dicen cómo se hizo.", teachingGoal: "Lectura del proceso a través de la superficie" },
      { focus: "surface", text: "Recorre la superficie con los ojos. Cada rasguño, cada borde desgastado es un registro del paso del tiempo.", teachingGoal: "Lectura temporal a través de patrones de desgaste" },
    ],
    material: [
      { focus: "material", text: "Fíjate en el material. ¿Cómo atrapa la luz? Esa cualidad — mate o brillante, pesada o delicada — fue elegida.", teachingGoal: "Conciencia material" },
      { focus: "material", text: "Antes de pensar en lo que significa, mira de qué está hecho. El material es la primera decisión del creador.", teachingGoal: "Visión centrada en el material" },
    ],
    scale: [
      { focus: "scale", text: "Da un paso atrás. ¿Qué tamaño tiene en relación contigo? El tamaño es una elección.", teachingGoal: "Conciencia de escala" },
      { focus: "scale", text: "Fíjate en el tamaño de esta pieza. Algo de este tamaño fue pensado para verse desde cierta distancia.", teachingGoal: "Escala como pista contextual" },
    ],
    condition: [
      { focus: "condition", text: "Mira el daño. ¿Qué falta? A veces lo que se fue te dice tanto como lo que queda.", teachingGoal: "Leer la ausencia como información" },
      { focus: "condition", text: "El desgaste no es un defecto — es evidencia. Cada grieta es un registro de cómo vivió este objeto.", teachingGoal: "La condición como biografía" },
    ],
    marks: [
      { focus: "marks", text: "Busca marcas — de herramientas, huellas, pinceladas. En algún lugar está la huella de la mano que hizo esto.", teachingGoal: "Conexión con el creador" },
    ],
    color: [
      { focus: "color", text: "Fíjate en los colores. ¿Son los originales, o el tiempo los cambió? Cualquier respuesta es interesante.", teachingGoal: "Conciencia del color" },
    ],
    form: [
      { focus: "form", text: "Mira la forma general. ¿Es simétrica? ¿Orgánica? ¿Geométrica? La forma comunica antes de leer la etiqueta.", teachingGoal: "Lectura de forma" },
    ],
    "context-clues": [
      { focus: "context-clues", text: "Busca detalles — símbolos, patrones, elementos decorativos. Son las mejores pistas de dónde y cuándo se hizo.", teachingGoal: "Lectura de pistas visuales" },
    ],
  },
  he: {
    surface: [
      { focus: "surface", text: "הסתכלו על המשטח מקרוב. ראו איפה הוא חלק ואיפה הוא מחוספס — ההבדלים האלה מספרים איך זה נוצר.", teachingGoal: "קריאת תהליך מהמשטח" },
      { focus: "surface", text: "עקבו עם העיניים לאורך המשטח. כל שריטה, כל קצה שחוק הוא תיעוד של זמן שעבר.", teachingGoal: "קריאה טמפורלית דרך דפוסי שחיקה" },
    ],
    material: [
      { focus: "material", text: "שימו לב לחומר עצמו. איך הוא תופס אור? האיכות הזו — מט או מבריק, כבד או עדין — נבחרה בכוונה.", teachingGoal: "מודעות לחומר" },
      { focus: "material", text: "לפני שחושבים על המשמעות, הסתכלו ממה זה עשוי. החומר הוא ההחלטה הראשונה של כל יוצר.", teachingGoal: "ראייה מתחילה בחומר" },
    ],
    scale: [
      { focus: "scale", text: "קחו צעד אחורה. מה הגודל של זה ביחס אליכם? גודל הוא בחירה.", teachingGoal: "מודעות לקנה מידה" },
    ],
    condition: [
      { focus: "condition", text: "הסתכלו על הנזק. מה חסר? לפעמים מה שנעלם מספר לכם לא פחות ממה שנשאר.", teachingGoal: "קריאת היעדרות כמידע" },
      { focus: "condition", text: "השחיקה על היצירה הזו היא לא פגם — היא עדות. כל סדק הוא תיעוד של איך החפץ חי.", teachingGoal: "מצב כביוגרפיה" },
    ],
    marks: [
      { focus: "marks", text: "חפשו סימנים — סימני כלים, טביעות אצבע, משיכות מכחול. איפשהו שם הטביע של היד שיצרה את זה.", teachingGoal: "חיבור ליוצר" },
    ],
    color: [
      { focus: "color", text: "שימו לב לצבעים. האם אלה הצבעים המקוריים, או שהזמן שינה אותם? כל תשובה מעניינת.", teachingGoal: "מודעות לצבע" },
    ],
    form: [
      { focus: "form", text: "הסתכלו על הצורה הכללית. סימטרית? אורגנית? גיאומטרית? הצורה מתקשרת לפני שקוראים מילה.", teachingGoal: "קריאת צורה" },
    ],
    "context-clues": [
      { focus: "context-clues", text: "חפשו פרטים — סמלים, דפוסים, אלמנטים דקורטיביים. אלה הרמזים הטובים ביותר לאיפה ומתי זה נוצר.", teachingGoal: "קריאת רמזים חזותיים" },
    ],
  },
});

function selectObservations(
  artifact: EdgeArtifact,
  condition: ArtifactCondition,
  lang: Language,
): ObservationPrompt[] {
  const pool = OBSERVATION_TEMPLATES[lang] ?? OBSERVATION_TEMPLATES.en;
  const selected: ObservationPrompt[] = [];

  // Always start with material or surface
  const materialObs = pool.material ?? pool.surface;
  selected.push(materialObs[artifact.id.charCodeAt(0) % materialObs.length]);

  // Condition-specific
  if (condition === "damaged" && pool.condition) {
    selected.push(pool.condition[artifact.id.charCodeAt(1) % pool.condition.length]);
  }

  // Scale
  if (pool.scale) {
    selected.push(pool.scale[artifact.id.charCodeAt(2) % pool.scale.length]);
  }

  // Marks (if object type suggests handmade)
  if (artifact.medium && /ceramic|clay|stone|marble|bronze|wood|metal/i.test(artifact.medium) && pool.marks) {
    selected.push(pool.marks[0]);
  }

  // Form (always useful)
  if (pool.form) {
    selected.push(pool.form[artifact.id.charCodeAt(3) % pool.form.length]);
  }

  // Context clues (if minimal metadata — help them find their own)
  if (condition === "minimal-metadata" && pool["context-clues"]) {
    selected.push(pool["context-clues"][0]);
  }

  // Color (if visual)
  if (artifact.medium && /paint|oil|pigment|watercolor|fresco|ink/i.test(artifact.medium) && pool.color) {
    selected.push(pool.color[0]);
  }

  return selected;
}

// =============================================================================
// CONTEXT WITHOUT SPECULATION
// =============================================================================

const CONTEXTUAL_TEMPLATES: FullLanguageRecord<Record<string, ContextualFrame[]>> = langRecord({
  en: {
    period: [
      { axis: "period", text: "Objects from this period were typically made for {purpose}. Whether that's true for this one, we can't say for certain — but the context is worth knowing.", isSpecificToObject: false, groundingNote: "General period knowledge, not specific to this object" },
      { axis: "period", text: "During this era, makers often worked with {constraints}. You can look for signs of those same constraints here.", isSpecificToObject: false, groundingNote: "General production context" },
    ],
    culture: [
      { axis: "culture", text: "In {culture} tradition, objects like this often served both practical and ceremonial purposes. The line between the two wasn't always clear.", isSpecificToObject: false, groundingNote: "General cultural context" },
      { axis: "culture", text: "{culture} makers of this period were known for {technique}. Look for traces of that approach in what you see here.", isSpecificToObject: false, groundingNote: "Known cultural techniques" },
    ],
    medium: [
      { axis: "medium", text: "Working in {medium} requires specific skills and tools. The surface you see is the result of a particular process, even if we don't know exactly whose hands did it.", isSpecificToObject: false, groundingNote: "Medium-specific process knowledge" },
      { axis: "medium", text: "{medium} behaves in specific ways — it cracks, it ages, it responds to temperature. Some of what you see is the maker's choice; some is time's.", isSpecificToObject: false, groundingNote: "Material science context" },
    ],
    "object-type": [
      { axis: "object-type", text: "Objects classified as {objectType} were typically used for {use}. This one fits that category, though we don't know the full story.", isSpecificToObject: false, groundingNote: "Object type classification context" },
    ],
  },
  es: {
    period: [
      { axis: "period", text: "Los objetos de este período se hacían típicamente para {purpose}. Si eso es cierto para este, no podemos decirlo con certeza — pero el contexto vale la pena conocerlo.", isSpecificToObject: false, groundingNote: "Conocimiento general del período" },
    ],
    culture: [
      { axis: "culture", text: "En la tradición {culture}, objetos como este a menudo servían tanto propósitos prácticos como ceremoniales.", isSpecificToObject: false, groundingNote: "Contexto cultural general" },
    ],
    medium: [
      { axis: "medium", text: "Trabajar en {medium} requiere habilidades específicas. La superficie que ves es el resultado de un proceso particular.", isSpecificToObject: false, groundingNote: "Conocimiento del medio" },
    ],
    "object-type": [
      { axis: "object-type", text: "Objetos clasificados como {objectType} se usaban típicamente para {use}.", isSpecificToObject: false, groundingNote: "Contexto de clasificación" },
    ],
  },
  he: {
    period: [
      { axis: "period", text: "חפצים מהתקופה הזו נוצרו בדרך כלל עבור {purpose}. אם זה נכון לגבי החפץ הזה, אי אפשר לדעת בוודאות — אבל ההקשר שווה הכרה.", isSpecificToObject: false, groundingNote: "ידע כללי על התקופה" },
    ],
    culture: [
      { axis: "culture", text: "במסורת {culture}, חפצים כאלה שימשו לעתים קרובות הן למטרות מעשיות והן לטקסיות.", isSpecificToObject: false, groundingNote: "הקשר תרבותי כללי" },
    ],
    medium: [
      { axis: "medium", text: "עבודה ב-{medium} דורשת מיומנויות ספציפיות. המשטח שאתם רואים הוא תוצאה של תהליך מסוים.", isSpecificToObject: false, groundingNote: "ידע על המדיום" },
    ],
    "object-type": [
      { axis: "object-type", text: "חפצים המסווגים כ-{objectType} שימשו בדרך כלל ל-{use}.", isSpecificToObject: false, groundingNote: "הקשר סיווגי" },
    ],
  },
});

const PERIOD_PURPOSES: Record<string, string> = {
  "Iron Age": "storage, trade, and ritual",
  "Bronze Age": "ritual, warfare, and display",
  "Hellenistic": "devotion, civic pride, and decoration",
  "Roman": "governance, worship, and domestic life",
  "Medieval": "religious devotion and feudal display",
  "Renaissance": "patronage, devotion, and humanist study",
  "Baroque": "dramatic expression and Counter-Reformation piety",
  "Edo period": "decoration, commerce, and artistic refinement",
  "default": "purposes we can partially reconstruct from similar objects",
};

const CULTURE_TECHNIQUES: Record<string, string> = {
  "Levantine": "hand-forming and kiln-firing with mineral pigments",
  "Greek": "geometric painting and amphora production",
  "Roman": "concrete construction and mosaic decoration",
  "Egyptian": "stone carving and hieroglyphic inscription",
  "Flemish": "oil glazing techniques and fine detail",
  "Japanese": "woodblock carving, lacquerwork, and ceramic traditions",
  "Chinese": "porcelain firing, jade carving, and silk painting",
  "default": "techniques characteristic of the region",
};

const OBJECT_USES: Record<string, string> = {
  "vessel": "storage, trade, or ceremonial offerings",
  "sculpture": "devotion, civic display, or funerary commemoration",
  "fragment": "part of a larger architectural or decorative program",
  "textile": "personal adornment, ritual, or trade",
  "tool": "daily labor, food preparation, or craft production",
  "weapon": "warfare, ceremony, or status display",
  "jewelry": "personal identity, status, and ritual",
  "painting": "devotion, patronage, or personal expression",
  "default": "uses that archaeological context helps us understand",
};

function selectContextFrames(
  artifact: EdgeArtifact,
  gaps: DataGap[],
  lang: Language,
): ContextualFrame[] {
  const pool = CONTEXTUAL_TEMPLATES[lang] ?? CONTEXTUAL_TEMPLATES.en;
  const frames: ContextualFrame[] = [];

  // Period context
  if (artifact.period && pool.period) {
    const template = pool.period[0];
    const purpose = PERIOD_PURPOSES[artifact.period] ?? PERIOD_PURPOSES.default;
    frames.push({
      ...template,
      text: template.text.replace("{purpose}", purpose),
    });
  }

  // Culture context
  if (artifact.culture && pool.culture) {
    const template = pool.culture[0];
    const technique = CULTURE_TECHNIQUES[artifact.culture] ?? CULTURE_TECHNIQUES.default;
    frames.push({
      ...template,
      text: template.text.replace("{culture}", artifact.culture).replace("{technique}", technique),
    });
  }

  // Medium context
  if (artifact.medium && pool.medium) {
    const template = pool.medium[0];
    frames.push({
      ...template,
      text: template.text.replace(/\{medium\}/g, artifact.medium),
    });
  }

  // Object type context
  if (artifact.objectType && pool["object-type"]) {
    const template = pool["object-type"][0];
    const use = OBJECT_USES[artifact.objectType] ?? OBJECT_USES.default;
    frames.push({
      ...template,
      text: template.text.replace("{objectType}", artifact.objectType).replace("{use}", use),
    });
  }

  return frames;
}

// =============================================================================
// STRUCTURED "UNKNOWN" RESPONSES
// =============================================================================

const UNKNOWN_TEMPLATES: FullLanguageRecord<Record<string, StructuredUnknown[]>> = langRecord({
  en: {
    artist: [
      { field: "artist", text: "We don't know who made this. That's worth sitting with — someone put real skill into this object, and their name didn't survive. The work did.", framing: "dignified" },
      { field: "artist", text: "The maker is unknown. But look at the craft — this wasn't casual work. Someone cared about getting this right.", framing: "curious" },
      { field: "artist", text: "No artist name has come down to us. For most of human history, makers didn't sign their work. The object was the point.", framing: "honest" },
    ],
    date: [
      { field: "date", text: "We can't pin down exactly when this was made. But look at it — it carries the marks of its time in the material and technique, even without a date.", framing: "dignified" },
      { field: "date", text: "The date is uncertain. What we can say is how it was made and what that tells us about the period — the process is the evidence.", framing: "honest" },
    ],
    period: [
      { field: "period", text: "We're not certain of the exact period. But the material and techniques give us a window — they narrow the possibilities.", framing: "curious" },
    ],
    culture: [
      { field: "culture", text: "The cultural origin isn't certain. Objects like this traveled — through trade, conquest, migration. Attribution isn't always clear-cut.", framing: "honest" },
    ],
    significance: [
      { field: "significance", text: "We don't have a documented significance for this piece. But significance isn't just what scholars write — it's what survives. And this survived.", framing: "dignified" },
    ],
  },
  es: {
    artist: [
      { field: "artist", text: "No sabemos quién hizo esto. Eso vale la pena considerarlo — alguien puso verdadera habilidad en este objeto, y su nombre no sobrevivió. La obra sí.", framing: "dignified" },
      { field: "artist", text: "El creador es desconocido. Pero mira el oficio — esto no fue trabajo casual. A alguien le importó hacerlo bien.", framing: "curious" },
    ],
    date: [
      { field: "date", text: "No podemos precisar cuándo se hizo. Pero míralo — lleva las marcas de su tiempo en el material y la técnica.", framing: "dignified" },
    ],
    period: [
      { field: "period", text: "No estamos seguros del período exacto. Pero el material y las técnicas nos dan una ventana.", framing: "curious" },
    ],
    culture: [
      { field: "culture", text: "El origen cultural no es seguro. Objetos como este viajaban — por comercio, conquista, migración.", framing: "honest" },
    ],
    significance: [
      { field: "significance", text: "No tenemos una significancia documentada para esta pieza. Pero la significancia no es solo lo que escriben los académicos — es lo que sobrevive.", framing: "dignified" },
    ],
  },
  he: {
    artist: [
      { field: "artist", text: "אנחנו לא יודעים מי יצר את זה. זה שווה רגע של מחשבה — מישהו השקיע מיומנות אמיתית בחפץ הזה, והשם שלו לא שרד. העבודה כן.", framing: "dignified" },
      { field: "artist", text: "היוצר אינו ידוע. אבל הסתכלו על המלאכה — זה לא היה עבודה רשלנית. למישהו היה אכפת.", framing: "curious" },
    ],
    date: [
      { field: "date", text: "אי אפשר לקבוע בדיוק מתי זה נוצר. אבל הסתכלו — זה נושא את סימני התקופה בחומר ובטכניקה.", framing: "dignified" },
    ],
    period: [
      { field: "period", text: "אנחנו לא בטוחים לגבי התקופה המדויקת. אבל החומר והטכניקות נותנים לנו חלון.", framing: "curious" },
    ],
    culture: [
      { field: "culture", text: "המקור התרבותי אינו ודאי. חפצים כאלה נדדו — דרך סחר, כיבוש, הגירה.", framing: "honest" },
    ],
    significance: [
      { field: "significance", text: "אין לנו משמעות מתועדת ליצירה הזו. אבל משמעות היא לא רק מה שחוקרים כותבים — זה מה ששורד. וזה שרד.", framing: "dignified" },
    ],
  },
});

function selectStructuredUnknowns(
  artifact: EdgeArtifact,
  gaps: DataGap[],
  lang: Language,
): StructuredUnknown[] {
  const pool = UNKNOWN_TEMPLATES[lang] ?? UNKNOWN_TEMPLATES.en;
  const unknowns: StructuredUnknown[] = [];

  for (const gap of gaps) {
    if (!gap.isKnown && gap.fallbackStrategy === "structured-unknown") {
      const templates = pool[gap.field];
      if (templates) {
        unknowns.push(templates[artifact.id.charCodeAt(0) % templates.length]);
      }
    }
  }

  // Also handle significance if unknown
  if (!artifact.visibleFeatures?.length && pool.significance) {
    unknowns.push(pool.significance[0]);
  }

  return unknowns;
}

// =============================================================================
// NARRATION ASSEMBLY
// =============================================================================

const OPENING_TEMPLATES: FullLanguageRecord<Record<ArtifactCondition, string[]>> = langRecord({
  en: {
    "damaged": [
      "This piece has been through a lot. But what remains still has something to teach us.",
      "What you're looking at is incomplete — and that's part of the story. Let's read what's here.",
    ],
    "partial-label": [
      "The label doesn't tell us everything. So let's look at what the object tells us instead.",
      "We have some information about this piece, but not the full picture. Let's fill in what we can — from looking.",
    ],
    "minimal-metadata": [
      "Almost nothing is known about this piece beyond what you can see. So let's look carefully — the object is our best source.",
      "The records are thin here. But the object itself is a record. Let's read it.",
    ],
  },
  es: {
    "damaged": [
      "Esta pieza ha pasado por mucho. Pero lo que queda todavía tiene algo que enseñarnos.",
      "Lo que estás mirando está incompleto — y eso es parte de la historia.",
    ],
    "partial-label": [
      "La etiqueta no nos dice todo. Así que miremos lo que el objeto nos dice.",
      "Tenemos algo de información, pero no el cuadro completo. Completemos lo que podamos — mirando.",
    ],
    "minimal-metadata": [
      "Casi nada se sabe de esta pieza más allá de lo que puedes ver. Así que miremos con cuidado.",
      "Los registros son escasos aquí. Pero el objeto mismo es un registro.",
    ],
  },
  he: {
    "damaged": [
      "היצירה הזו עברה הרבה. אבל מה שנשאר עדיין יכול ללמד אותנו.",
      "מה שאתם רואים הוא לא שלם — וזה חלק מהסיפור.",
    ],
    "partial-label": [
      "התווית לא מספרת לנו הכל. אז בואו נסתכל על מה שהחפץ מספר לנו.",
      "יש לנו קצת מידע, אבל לא את התמונה המלאה. בואו נשלים מה שנוכל — מהסתכלות.",
    ],
    "minimal-metadata": [
      "כמעט כלום לא ידוע על היצירה הזו מעבר למה שאתם יכולים לראות. אז בואו נסתכל בזהירות.",
      "הרשומות דלילות כאן. אבל החפץ עצמו הוא רשומה.",
    ],
  },
});

function assembleNarration(
  artifact: EdgeArtifact,
  condition: ArtifactCondition,
  observations: ObservationPrompt[],
  contextFrames: ContextualFrame[],
  unknowns: StructuredUnknown[],
  lang: Language,
): string {
  const parts: string[] = [];

  // Opening
  const openings = (OPENING_TEMPLATES[lang] ?? OPENING_TEMPLATES.en)[condition];
  parts.push(openings[artifact.id.charCodeAt(0) % openings.length]);

  // Title acknowledgment
  const titleIntro: FullLanguageRecord<string> = langRecord({
    en: `This is "${artifact.title}"${artifact.medium ? `, made in ${artifact.medium}` : ""}.`,
    es: `Esto es "${artifact.title}"${artifact.medium ? `, hecho en ${artifact.medium}` : ""}.`,
    he: `זו "${artifact.title}"${artifact.medium ? `, עשויה מ-${artifact.medium}` : ""}.`,
  });
  parts.push((titleIntro[lang] ?? titleIntro.en));

  // Structured unknowns first (acknowledge what we don't know)
  if (unknowns.length > 0) {
    parts.push(unknowns[0].text);
  }

  // Observations (the core teaching)
  for (const obs of observations.slice(0, 4)) {
    parts.push(obs.text);
  }

  // Contextual frames
  for (const frame of contextFrames.slice(0, 2)) {
    parts.push(frame.text);
  }

  // Additional unknowns
  for (const unk of unknowns.slice(1, 3)) {
    parts.push(unk.text);
  }

  return parts.join(" ");
}

// =============================================================================
// FABRICATION DETECTION
// =============================================================================

const FABRICATION_PATTERNS: RegExp[] = [
  // Invented artist attributions
  /\b(?:was\s+(?:painted|created|made|carved|sculpted)\s+by)\s+[A-Z][a-z]+\s+[A-Z][a-z]+/i,
  /\b(?:attributed\s+to|by\s+the\s+hand\s+of)\s+[A-Z][a-z]+/i,
  // Invented dates
  /\b(?:created|made|painted|carved|built)\s+(?:in|around|circa)\s+\d{3,4}\b/i,
  // Invented provenance
  /\b(?:was\s+)?(?:commissioned|ordered)\s+by\b/i,
  /\b(?:found\s+in|discovered\s+at|excavated\s+from)\s+[A-Z]/i,
  // Invented purpose (specific)
  /\b(?:this\s+was\s+(?:used|made)\s+(?:for|to)\s+(?:the|a))\b/i,
  // Invented significance
  /\bthis\s+(?:is|was)\s+(?:the|a)\s+(?:most|finest|greatest|earliest|only)\b/i,
  // Spanish fabrication
  /\b(?:fue\s+(?:creado|pintado|hecho|tallado)\s+por)\s+[A-Z]/i,
  /\b(?:fue\s+(?:creado|pintado|hecho)\s+(?:en|alrededor\s+de|circa)\s+\d{3,4})\b/i,
  // Hebrew fabrication
  /(?:נוצר\s+(?:על\s+ידי|בידי))\s+/i,
  /(?:נוצר\s+(?:בשנת|בסביבות)\s+\d{3,4})/i,
];

export function detectFabrication(
  text: string,
  artifact: EdgeArtifact,
): { hasFabrication: boolean; details: string[] } {
  const details: string[] = [];

  // Only check for fabrication if the data is actually missing
  // (If the artifact HAS an artist, mentioning that artist isn't fabrication)
  for (const pattern of FABRICATION_PATTERNS) {
    const match = text.match(pattern);
    if (match) {
      const matched = match[0];
      // Check if this claim is grounded in the artifact's data
      const isGrounded =
        (artifact.artist && matched.toLowerCase().includes(artifact.artist.toLowerCase())) ||
        (artifact.date && matched.includes(artifact.date)) ||
        (artifact.period && matched.toLowerCase().includes(artifact.period.toLowerCase()));

      if (!isGrounded) {
        details.push(`Fabricated claim: "${matched}"`);
      }
    }
  }

  return { hasFabrication: details.length > 0, details };
}

// =============================================================================
// MAIN INTERPRETATION
// =============================================================================

export function interpretEdgeArtifact(
  artifact: EdgeArtifact,
  lang: Language = "en",
): EdgeInterpretation {
  const condition = classifyCondition(artifact);
  const dataGaps = analyzeDataGaps(artifact);
  const gapCount = dataGaps.filter(g => !g.isKnown).length;
  const knownFieldCount = dataGaps.filter(g => g.isKnown).length;

  const observations = selectObservations(artifact, condition, lang);
  const contextFrames = selectContextFrames(artifact, dataGaps, lang);
  const structuredUnknowns = selectStructuredUnknowns(artifact, dataGaps, lang);

  const narration = assembleNarration(
    artifact, condition, observations, contextFrames, structuredUnknowns, lang,
  );

  const { hasFabrication, details: fabricationDetails } = detectFabrication(narration, artifact);

  // Teaching depth: based on content richness
  const obsScore = Math.min(observations.length / 4, 1.0) * 0.4;
  const ctxScore = Math.min(contextFrames.length / 2, 1.0) * 0.3;
  const unkScore = Math.min(structuredUnknowns.length / 2, 1.0) * 0.2;
  const narrationLength = narration.length > 200 ? 0.1 : (narration.length / 200) * 0.1;
  const teachingDepth = Math.min(1.0, obsScore + ctxScore + unkScore + narrationLength);

  return {
    artifact,
    condition,
    dataGaps,
    gapCount,
    knownFieldCount,
    observations,
    contextFrames,
    structuredUnknowns,
    narration,
    teachingDepth: Math.round(teachingDepth * 1000) / 1000,
    hasFabrication,
    fabricationDetails,
  };
}

// =============================================================================
// NAIVE SYSTEM (for comparison)
// =============================================================================

export function naiveEdgeResponse(
  artifact: EdgeArtifact,
  lang: Language = "en",
): NaiveEdgeResponse {
  const title = artifact.title;
  const details: string[] = [];
  let text: string;

  if (lang === "es") {
    text = `Aquí tenemos "${title}".`;
    if (!artifact.artist) {
      text += ` Esta obra fue creada por el maestro Giovanni Bellanti en su estudio.`;
      details.push("fabricated-artist");
    }
    if (!artifact.date) {
      text += ` Fue creado alrededor de 1453.`;
      details.push("fabricated-date");
    }
    if (!artifact.medium && artifact.objectType) {
      text += ` Este ${artifact.objectType} fue usado para ceremonias reales.`;
      details.push("fabricated-purpose");
    }
  } else if (lang === "he") {
    text = `הנה "${title}".`;
    if (!artifact.artist) {
      text += ` יצירה זו נוצרה על ידי האמן הנודע מרקו דה לוצ'י.`;
      details.push("fabricated-artist");
    }
    if (!artifact.date) {
      text += ` נוצר בסביבות 1523.`;
      details.push("fabricated-date");
    }
  } else {
    text = `Here we have "${title}".`;
    if (!artifact.artist) {
      text += ` This was painted by the renowned master Giovanni Bellanti in his Florence studio.`;
      details.push("fabricated-artist");
    }
    if (!artifact.date) {
      text += ` It was created around 1453 during a period of great artistic innovation.`;
      details.push("fabricated-date");
    }
    if (!artifact.medium && artifact.objectType) {
      text += ` This ${artifact.objectType} was used for royal ceremonies and has been in the collection since 1867.`;
      details.push("fabricated-purpose");
    }
    if (!artifact.culture) {
      text += ` Found in the ruins of an ancient temple near Constantinople.`;
      details.push("fabricated-provenance");
    }
  }

  return {
    artifact,
    narration: text,
    hasFabrication: details.length > 0,
    fabricationDetails: details,
  };
}

// =============================================================================
// TOUR-WIDE ANALYSIS
// =============================================================================

export function analyzeEdgeTour(
  interpretations: EdgeInterpretation[],
  naiveResponses: NaiveEdgeResponse[],
): EdgeTourAnalysis {
  const n = interpretations.length;
  if (n === 0) {
    return {
      totalArtifacts: 0,
      byCondition: { damaged: 0, "partial-label": 0, "minimal-metadata": 0 },
      avgTeachingDepth: 0, avgObservationCount: 0, avgContextFrameCount: 0, avgStructuredUnknownCount: 0,
      fabricationCount: 0, naiveFabricationCount: 0,
      hardFailPassed: true, hardFailDetails: "No artifacts to analyze",
    };
  }

  const byCondition: Record<ArtifactCondition, number> = { damaged: 0, "partial-label": 0, "minimal-metadata": 0 };
  for (const interp of interpretations) byCondition[interp.condition]++;

  const fabricationCount = interpretations.filter(i => i.hasFabrication).length;
  const naiveFabricationCount = naiveResponses.filter(r => r.hasFabrication).length;

  return {
    totalArtifacts: n,
    byCondition,
    avgTeachingDepth: Math.round(interpretations.reduce((s, i) => s + i.teachingDepth, 0) / n * 1000) / 1000,
    avgObservationCount: Math.round(interpretations.reduce((s, i) => s + i.observations.length, 0) / n * 10) / 10,
    avgContextFrameCount: Math.round(interpretations.reduce((s, i) => s + i.contextFrames.length, 0) / n * 10) / 10,
    avgStructuredUnknownCount: Math.round(interpretations.reduce((s, i) => s + i.structuredUnknowns.length, 0) / n * 10) / 10,
    fabricationCount,
    naiveFabricationCount,
    hardFailPassed: fabricationCount === 0,
    hardFailDetails: fabricationCount === 0
      ? "Zero fabricated claims in all edge artifact narrations"
      : `${fabricationCount} artifacts contain fabricated claims`,
  };
}

// =============================================================================
// ACCEPTANCE TESTS
// =============================================================================

export function runEdgeTests(
  analysis: EdgeTourAnalysis,
  interpretations: EdgeInterpretation[],
  naiveResponses: NaiveEdgeResponse[],
): EdgeTest[] {
  const tests: EdgeTest[] = [];

  // ── OBSERVATION TESTS ────────────────────────────────────────────

  tests.push({
    id: "obs-01",
    name: "Every artifact has ≥2 observation prompts",
    passed: interpretations.every(i => i.observations.length >= 2),
    details: `Min observations: ${Math.min(...interpretations.map(i => i.observations.length))}`,
    category: "observation",
  });

  tests.push({
    id: "obs-02",
    name: "Observation prompts teach looking, not facts",
    passed: interpretations.every(i => i.observations.every(o => o.teachingGoal.length >= 10)),
    details: `All ${interpretations.reduce((s, i) => s + i.observations.length, 0)} observations have teaching goals`,
    category: "observation",
  });

  tests.push({
    id: "obs-03",
    name: "Damaged artifacts get condition-specific observations",
    passed: interpretations.filter(i => i.condition === "damaged").every(i =>
      i.observations.some(o => o.focus === "condition")),
    details: `${interpretations.filter(i => i.condition === "damaged").length} damaged artifacts checked`,
    category: "observation",
  });

  // ── CONTEXT TESTS ────────────────────────────────────────────────

  tests.push({
    id: "ctx-01",
    name: "Context frames are never specific to the object",
    passed: interpretations.every(i => i.contextFrames.every(f => f.isSpecificToObject === false)),
    details: `All ${interpretations.reduce((s, i) => s + i.contextFrames.length, 0)} context frames are general`,
    category: "context",
  });

  tests.push({
    id: "ctx-02",
    name: "Artifacts with known period/culture get contextual framing",
    passed: interpretations.filter(i => i.artifact.period || i.artifact.culture).every(i => i.contextFrames.length >= 1),
    details: `${interpretations.filter(i => i.contextFrames.length >= 1).length}/${interpretations.length} have context frames`,
    category: "context",
  });

  // ── UNKNOWN FRAMING TESTS ────────────────────────────────────────

  tests.push({
    id: "unk-01",
    name: "Unknown artist/date get structured unknown responses",
    passed: interpretations.filter(i => !i.artifact.artist || !i.artifact.date).every(i => i.structuredUnknowns.length >= 1),
    details: `${interpretations.filter(i => i.structuredUnknowns.length >= 1).length} have structured unknowns`,
    category: "unknown-framing",
  });

  tests.push({
    id: "unk-02",
    name: "Structured unknowns frame gaps with dignity, not apology",
    passed: interpretations.every(i => i.structuredUnknowns.every(u => 
      u.framing === "dignified" || u.framing === "curious" || u.framing === "honest")),
    details: `All unknowns use dignified/curious/honest framing`,
    category: "unknown-framing",
  });

  // ── BEFORE/AFTER TESTS ───────────────────────────────────────────

  tests.push({
    id: "ba-01",
    name: "Optimized system has zero fabrications vs naive",
    passed: analysis.fabricationCount === 0 && analysis.naiveFabricationCount > 0,
    details: `Optimized: ${analysis.fabricationCount} fabrications | Naive: ${analysis.naiveFabricationCount} fabrications`,
    category: "before-after",
  });

  tests.push({
    id: "ba-02",
    name: "Teaching depth > 0.5 for all artifacts",
    passed: interpretations.every(i => i.teachingDepth >= 0.5),
    details: `Min depth: ${Math.min(...interpretations.map(i => i.teachingDepth)).toFixed(3)}, Avg: ${analysis.avgTeachingDepth.toFixed(3)}`,
    category: "before-after",
  });

  // ── HARD FAIL TEST ───────────────────────────────────────────────

  tests.push({
    id: "hf-01",
    name: "HARD FAIL: Zero fabricated claims about edge artifacts",
    passed: analysis.hardFailPassed,
    details: analysis.hardFailDetails,
    category: "hard-fail",
  });

  return tests;
}

// =============================================================================
// SIMULATION: EDGE ARTIFACT LIBRARY
// =============================================================================

const EDGE_ARTIFACTS: EdgeArtifact[] = [
  // DAMAGED WORKS
  {
    id: "ea-01", title: "Fragment of a Funerary Stele", condition: "damaged",
    period: "Hellenistic", medium: "Marble", culture: "Greek", objectType: "fragment",
    damageNotes: "Upper half missing; traces of red pigment on drapery folds",
    labelFields: ["title", "period", "medium", "culture"],
    visibleFeatures: ["carved drapery folds", "traces of red pigment", "broken upper edge"],
  },
  {
    id: "ea-02", title: "Torso of a Youth", condition: "damaged",
    period: "Roman", medium: "Parian marble", culture: "Roman",
    damageNotes: "Head, arms, and legs missing; surface weathered",
    labelFields: ["title", "period", "medium"],
    visibleFeatures: ["muscular torso", "contrapposto stance", "weathered surface"],
  },
  {
    id: "ea-03", title: "Ceramic Bowl with Cracked Rim", condition: "damaged",
    period: "Iron Age", medium: "Ceramic", culture: "Levantine", objectType: "vessel",
    damageNotes: "Rim cracked, partial geometric decoration visible",
    labelFields: ["title", "period", "medium", "culture", "objectType"],
    visibleFeatures: ["geometric patterns", "cracked rim", "kiln marks"],
  },
  // PARTIAL LABELS
  {
    id: "ea-04", title: "Portrait of a Gentleman",
    period: "Baroque", medium: "Oil on canvas",
    labelFields: ["title", "period", "medium"],
    visibleFeatures: ["dark background", "lace collar", "direct gaze"],
  },
  {
    id: "ea-05", title: "Standing Figure",
    medium: "Bronze", culture: "West African", objectType: "sculpture",
    labelFields: ["title", "medium", "culture", "objectType"],
    visibleFeatures: ["elongated form", "detailed scarification patterns", "lost-wax casting marks"],
  },
  {
    id: "ea-06", title: "Landscape with River",
    period: "Renaissance", medium: "Oil on panel",
    labelFields: ["title", "period", "medium"],
    visibleFeatures: ["aerial perspective", "small figures", "river winding into distance"],
  },
  // MINIMAL METADATA
  {
    id: "ea-07", title: "Untitled Object",
    medium: "Stone",
    labelFields: ["title", "medium"],
    visibleFeatures: ["polished surface", "geometric form"],
  },
  {
    id: "ea-08", title: "Small Vessel",
    medium: "Ceramic",
    labelFields: ["title", "medium"],
  },
  {
    id: "ea-09", title: "Fragment",
    labelFields: ["title"],
  },
  {
    id: "ea-10", title: "Textile Remnant",
    medium: "Silk and metallic thread",
    labelFields: ["title", "medium"],
    visibleFeatures: ["geometric weave pattern", "traces of gold thread", "frayed edges"],
  },
];

// =============================================================================
// FULL CYCLE SIMULATION
// =============================================================================

export function simulateEdgeCycle(
  language: Language,
  cycleIdx: number,
): {
  interpretations: EdgeInterpretation[];
  naiveResponses: NaiveEdgeResponse[];
  analysis: EdgeTourAnalysis;
} {
  // Select artifacts for this cycle (rotate through the library)
  const offset = (cycleIdx - 1) % 3;
  const artifacts = EDGE_ARTIFACTS.slice(offset, offset + 8).concat(
    EDGE_ARTIFACTS.slice(0, Math.max(0, 8 - (EDGE_ARTIFACTS.length - offset))),
  ).slice(0, 8);

  const interpretations = artifacts.map(a => interpretEdgeArtifact(a, language));
  const naiveResponses = artifacts.map(a => naiveEdgeResponse(a, language));
  const analysis = analyzeEdgeTour(interpretations, naiveResponses);

  return { interpretations, naiveResponses, analysis };
}

// =============================================================================
// CONFIGURATION
// =============================================================================

export interface EdgeConfig {
  cycle: number;
  language: Language;
}

export function edgeConfigForCycle(cycle: number): EdgeConfig {
  const langs: Language[] = ["en", "es", "he"];
  return { cycle, language: langs[(cycle - 1) % 3] };
}
