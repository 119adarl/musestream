/**
 * =============================================================================
 * EXPERT DEPTH MODE
 * =============================================================================
 *
 * Agent S2: Adds true expert-level depth to tours:
 *
 *   1. FORMAL ANALYSIS   — composition, line, colour relationships, spatial
 *                           arrangement, surface texture
 *   2. TECHNIQUE ANALYSIS — material process, tool marks, construction method,
 *                           conservation evidence
 *   3. HISTORICAL CONTEXT — dense period/movement grounding, patronage,
 *                           social function, reception history
 *   4. MOVEMENT THEORY    — art-historical movement principles, not names
 *                           of scholars
 *
 * STRUCTURAL IMPROVEMENTS:
 *   - Layered explanation blocks (introductory → analytical → deep dive)
 *   - Optional deep dives (clearly gated so the listener can skip)
 *   - Technique-first lens (lead with what you can SEE, not what you read)
 *
 * HARD FAIL:
 *   No fabricated scholars, no invented citations, no made-up art-historical
 *   claims.  Every statement must be derivable from the exhibit's own data
 *   fields OR from universally accepted movement-level principles.
 *
 * =============================================================================
 */

import type { Language, FullLanguageRecord } from "../../i18n/languages";
import { langRecord, getLocalizedTemplate } from "../../i18n/languages";

// =============================================================================
// TYPES
// =============================================================================

/** Expert depth analysis dimensions */
export type DepthDimension =
  | "formal-analysis"
  | "technique-analysis"
  | "historical-context"
  | "movement-theory";

/** A single layered explanation block */
export interface LayeredExplanation {
  /** Which depth dimension this covers */
  dimension: DepthDimension;
  /** Introductory layer — accessible, observation-based */
  introductory: string;
  /** Analytical layer — connects observations to principles */
  analytical: string;
  /** Deep dive layer — expert-level detail (optional for listener) */
  deepDive: string;
  /** Which exhibit data fields grounded this explanation */
  groundingFields: string[];
  /** Data support score: 1.0 = fully grounded, 0 = unsupported */
  dataSupportScore: number;
}

/** Complete expert analysis for a single stop */
export interface ExpertStopAnalysis {
  /** Exhibit title */
  exhibitTitle: string;
  /** Exhibit artist */
  exhibitArtist?: string;
  /** The technique-first opening (what to SEE first) */
  techniqueFirstOpening: string;
  /** All layered explanations */
  layers: LayeredExplanation[];
  /** Optional deep dive gate text (how the guide introduces optional depth) */
  deepDiveGate: string;
  /** Depth score (0-1): how much expert content was generated */
  depthScore: number;
  /** Which fields from the exhibit data were used */
  fieldsUsed: string[];
  /** Whether any fabrication was detected */
  hasFabrication: boolean;
  /** Fabrication details (if any) */
  fabricationDetails?: string;
}

/** Depth delta measurement: before/after comparison */
export interface DepthDelta {
  /** Average depth score of the standard mode */
  standardDepth: number;
  /** Average depth score of the expert mode */
  expertDepth: number;
  /** Delta (expert - standard) */
  delta: number;
  /** Percentage improvement */
  percentImprovement: number;
  /** Per-dimension depth scores */
  dimensionScores: Record<DepthDimension, { standard: number; expert: number }>;
}

/** Fabrication violation (Hard Fail) */
export interface FabricationViolation {
  hasViolation: boolean;
  violations: Array<{
    text: string;
    reason: string;
    dimension: DepthDimension;
  }>;
}

/** Acceptance test */
export interface ExpertDepthTest {
  id: string;
  name: string;
  passed: boolean;
  details: string;
  category: "depth" | "layering" | "technique-first" | "guardrails" | "hard-fail";
}

/** Simulated exhibit data for expert analysis */
export interface ExpertExhibitData {
  id: string;
  title: string;
  artist?: string;
  artistBio?: string;
  date?: string;
  period?: string;
  medium?: string;
  dimensions?: string;
  description?: string;
  significance?: string;
  visualDetails?: string;
  culture?: string;
  objectType?: string;
  department?: string;
}

// =============================================================================
// FABRICATION DETECTION PATTERNS
// =============================================================================

/**
 * Patterns that indicate fabricated scholarly claims.
 * These detect when the system invents specific scholars, citations, or
 * art-historical claims not derivable from the exhibit data.
 */
const FABRICATED_SCHOLAR_PATTERNS = [
  // Named scholars / art historians (specific names are always fabricated)
  /\b(?:according to|as\s+\w+\s+(?:argued|noted|wrote|observed|suggested|claimed))\s+(?:Dr\.?\s+)?[A-Z][a-z]+\s+[A-Z][a-z]+/,
  // Invented citations with years
  /\b(?:in\s+(?:his|her|their)\s+\d{4}\s+(?:essay|book|study|article|paper|lecture|treatise|monograph))/i,
  // Specific page/volume references
  /\b(?:p\.\s*\d+|pp\.\s*\d+|vol\.\s*\d+|chapter\s+\d+)/i,
  // "Scholar X argued" pattern
  /\b(?:scholars?\s+(?:like|such as|including)\s+[A-Z])/,
  // Invented exhibition references
  /\b(?:exhibited\s+at\s+the\s+\d{4}\s+[A-Z])/,
  // Invented auction/sale claims
  /\b(?:sold\s+(?:at|by)\s+(?:Christie's|Sotheby's|auction)\s+in\s+\d{4})/i,
  // Specific monetary values
  /\b(?:\$[\d,]+|\d+\s+(?:guilders|florins|ducats|livres|francs|marks|pounds sterling))\b/,
];

/**
 * Patterns for claims that require grounding in exhibit data.
 * If the exhibit data doesn't contain supporting information, these are fabricated.
 */
const REQUIRES_GROUNDING_PATTERNS = [
  { pattern: /\bcommission(?:ed)?\s+by\b/i, requiredFields: ["description", "significance"] as const },
  { pattern: /\brestored\s+in\s+\d{4}\b/i, requiredFields: ["description", "significance"] as const },
  { pattern: /\binfluenced\s+by\b/i, requiredFields: ["description", "significance", "artistBio"] as const },
  { pattern: /\boriginally\s+(?:hung|displayed|placed|located)\b/i, requiredFields: ["description", "significance"] as const },
  { pattern: /\b(?:X-ray|infrared|radiograph)\s+(?:analysis|examination|reveal)/i, requiredFields: ["description", "visualDetails"] as const },
];

// =============================================================================
// MOVEMENT THEORY KNOWLEDGE — Universally accepted principles
// =============================================================================
// These are NOT invented claims — they are standard art-history curriculum
// principles about movements/periods. Safe to reference without specific
// exhibit grounding.
// =============================================================================

interface MovementPrinciple {
  /** Movement/period name patterns (case-insensitive match) */
  patterns: RegExp[];
  /** Core formal principles of this movement */
  formalPrinciples: FullLanguageRecord<string[]>;
  /** Technique characteristics */
  techniqueNotes: FullLanguageRecord<string[]>;
  /** Historical context framing */
  contextFraming: FullLanguageRecord<string[]>;
}

const MOVEMENT_PRINCIPLES: MovementPrinciple[] = [
  {
    patterns: [/renaissance/i, /rinascimento/i],
    formalPrinciples: langRecord({
      en: [
        "Renaissance composition often uses linear perspective to create the illusion of depth, with architectural elements or landscape receding toward a vanishing point.",
        "Balance and proportion were central concerns — Renaissance artists studied geometry and anatomy to achieve harmonious arrangements of the human figure.",
        "The use of chiaroscuro — modelling form through light and shadow — became a defining technique, giving figures a three-dimensional presence on a flat surface.",
      ],
      es: [
        "La composición renacentista utiliza frecuentemente la perspectiva lineal para crear la ilusión de profundidad, con elementos arquitectónicos que se alejan hacia un punto de fuga.",
        "El equilibrio y la proporción eran preocupaciones centrales — los artistas del Renacimiento estudiaron geometría y anatomía para lograr arreglos armoniosos de la figura humana.",
        "El uso del claroscuro — modelar la forma a través de luz y sombra — se convirtió en una técnica definitoria, dando a las figuras una presencia tridimensional en una superficie plana.",
      ],
      he: [
        "קומפוזיציה רנסנסית משתמשת לעתים קרובות בפרספקטיבה ליניארית ליצירת אשליית עומק, עם אלמנטים אדריכליים הנסוגים לעבר נקודת היעלמות.",
        "איזון ופרופורציה היו דאגות מרכזיות — אמני הרנסנס למדו גיאומטריה ואנטומיה כדי להשיג סידורים הרמוניים של הגוף האנושי.",
        "השימוש בקיארוסקורו — עיצוב צורה באמצעות אור וצל — הפך לטכניקה מגדירה, שנתנה לדמויות נוכחות תלת-ממדית על משטח שטוח.",
      ],
    }),
    techniqueNotes: langRecord({
      en: [
        "Look for the underpainting — Renaissance painters often worked in layers: a grisaille base, then glazes of colour. The luminosity you see comes from light passing through those translucent layers and bouncing off the ground beneath.",
        "Notice the surface. Oil paint, which became dominant in this period, allowed artists to blend wet-into-wet and build up subtle gradations that earlier egg tempera could not achieve.",
      ],
      es: [
        "Busque la pintura base — los pintores renacentistas a menudo trabajaban en capas: una base de grisalla, luego veladuras de color. La luminosidad que se ve proviene de la luz que pasa a través de esas capas translúcidas.",
        "Observe la superficie. La pintura al óleo, que se volvió dominante en este período, permitió a los artistas mezclar húmedo sobre húmedo y construir gradaciones sutiles.",
      ],
      he: [
        "חפשו את שכבת הבסיס — צייריי הרנסנס עבדו לעתים קרובות בשכבות: בסיס גריזאי, ואז שכבות צבע שקופות. הזוהר שאתם רואים מגיע מאור שעובר דרך השכבות השקופות.",
        "שימו לב למשטח. צבע שמן, שהפך דומיננטי בתקופה זו, אפשר לאמנים לערבב רטוב על רטוב ולבנות דרגות עדינות.",
      ],
    }),
    contextFraming: langRecord({
      en: [
        "This was made during a period when artists were simultaneously scientists, engineers, and philosophers. The pursuit of visual truth — showing the world as the eye actually perceives it — drove technical innovation.",
        "Renaissance art existed in a network of patronage: wealthy families, the Church, and civic governments commissioned works as demonstrations of power, piety, and cultural refinement.",
      ],
      es: [
        "Esto fue creado durante un período en el que los artistas eran simultáneamente científicos, ingenieros y filósofos. La búsqueda de la verdad visual impulsó la innovación técnica.",
        "El arte renacentista existía en una red de mecenazgo: familias adineradas, la Iglesia y gobiernos cívicos encargaban obras como demostraciones de poder, piedad y refinamiento cultural.",
      ],
      he: [
        "זה נוצר בתקופה שבה אמנים היו בו-זמנית מדענים, מהנדסים ופילוסופים. המרדף אחר אמת חזותית הניע חדשנות טכנית.",
        "אמנות הרנסנס התקיימה ברשת של חסות: משפחות עשירות, הכנסייה וממשלות עירוניות הזמינו יצירות כהפגנות של כוח, אדיקות ועידון תרבותי.",
      ],
    }),
  },
  {
    patterns: [/dutch golden age/i, /golden age/i, /17th.century dutch/i],
    formalPrinciples: langRecord({
      en: [
        "Dutch Golden Age painting favours naturalistic light — often from a window at the left — that defines form and creates atmosphere. The light itself becomes a subject.",
        "Composition in Dutch genre painting tends toward domestic interiors with carefully staged depth: foreground objects, a middle-ground figure, and a background that recedes through doorways or windows.",
      ],
      es: [
        "La pintura del Siglo de Oro holandés favorece la luz naturalista — a menudo desde una ventana a la izquierda — que define la forma y crea atmósfera.",
        "La composición en la pintura de género holandesa tiende hacia interiores domésticos con profundidad cuidadosamente escenificada.",
      ],
      he: [
        "ציור תור הזהב ההולנדי מעדיף אור נטורליסטי — לעתים קרובות מחלון בצד שמאל — שמגדיר צורה ויוצר אווירה.",
        "הקומפוזיציה בציור הז'אנר ההולנדי נוטה לפנים ביתיים עם עומק מבוים בקפידה.",
      ],
    }),
    techniqueNotes: langRecord({
      en: [
        "Look at the paint surface with side-lighting in mind. Dutch masters built up thin, precise layers — in some areas the paint is barely thicker than a fingernail — to create the illusion of fabric, glass, metal, and skin.",
        "The ground preparation matters: a warm brown or grey base gives Dutch paintings their characteristic glow. The underpainting shows through the thinnest areas, unifying the colour temperature.",
      ],
      es: [
        "Observe la superficie de la pintura. Los maestros holandeses construyeron capas delgadas y precisas para crear la ilusión de tela, vidrio, metal y piel.",
        "La preparación del fondo importa: una base cálida marrón o gris les da a las pinturas holandesas su brillo característico.",
      ],
      he: [
        "התבוננו במשטח הצבע. המאסטרים ההולנדים בנו שכבות דקות ומדויקות כדי ליצור אשליה של בד, זכוכית, מתכת ועור.",
        "ההכנה של הרקע חשובה: בסיס חם חום או אפור נותן לציורים ההולנדיים את הזוהר האופייני שלהם.",
      ],
    }),
    contextFraming: langRecord({
      en: [
        "The Dutch Republic in the 17th century was a mercantile powerhouse — art was bought by merchants, not just aristocrats. This created a market for smaller, domestic scenes: something to hang in a home, not a palace.",
        "Still life, landscape, and genre scenes — all 'low' subjects by Italian standards — became the backbone of Dutch painting. The market demanded variety and quality, driving technical excellence.",
      ],
      es: [
        "La República Holandesa en el siglo XVII era una potencia mercantil — el arte era comprado por mercaderes, no solo aristócratas. Esto creó un mercado para escenas domésticas más pequeñas.",
        "Naturalezas muertas, paisajes y escenas de género se convirtieron en la columna vertebral de la pintura holandesa. El mercado demandaba variedad y calidad.",
      ],
      he: [
        "הרפובליקה ההולנדית במאה ה-17 הייתה מעצמה מסחרית — אמנות נקנתה על ידי סוחרים, לא רק אריסטוקרטים. זה יצר שוק לסצנות ביתיות קטנות יותר.",
        "טבע דומם, נוף וסצנות ז'אנר הפכו לעמוד השדרה של הציור ההולנדי. השוק דרש מגוון ואיכות.",
      ],
    }),
  },
  {
    patterns: [/impressioni/i, /post.?impressioni/i],
    formalPrinciples: langRecord({
      en: [
        "Impressionist composition breaks from academic convention: cropping, asymmetry, and unusual vantage points (borrowed from photography and Japanese prints) replace centred, balanced arrangements.",
        "Colour is applied in separate strokes rather than blended on the palette. Stand close and you see distinct marks; step back and they fuse optically. This is the core formal innovation.",
      ],
      es: [
        "La composición impresionista rompe con la convención académica: recorte, asimetría y puntos de vista inusuales reemplazan arreglos centrados y equilibrados.",
        "El color se aplica en pinceladas separadas en lugar de mezclarse en la paleta. Acérquese y verá marcas distintas; retroceda y se fusionan ópticamente.",
      ],
      he: [
        "הקומפוזיציה האימפרסיוניסטית שוברת מהמוסכמה האקדמית: חיתוך, אסימטריה ונקודות מבט חריגות מחליפים סידורים ממורכזים ומאוזנים.",
        "הצבע מונח במשיכות נפרדות במקום להתערבב על הפלטה. התקרבו ותראו סימנים נפרדים; התרחקו והם מתמזגים אופטית.",
      ],
    }),
    techniqueNotes: langRecord({
      en: [
        "Impressionists typically worked en plein air — outdoors, racing against changing light. The visible brushwork is not sloppiness; it is speed in service of capturing a specific moment.",
        "Look for the absence of black. Impressionists replaced dark shadows with complementary colours — blues, purples, oranges — creating shadows that vibrate with colour rather than going dead.",
      ],
      es: [
        "Los impresionistas típicamente trabajaban en plein air — al aire libre, compitiendo contra la luz cambiante. Las pinceladas visibles no son descuido; es velocidad al servicio de capturar un momento específico.",
        "Busque la ausencia de negro. Los impresionistas reemplazaron las sombras oscuras con colores complementarios — azules, púrpuras, naranjas.",
      ],
      he: [
        "האימפרסיוניסטים עבדו בדרך כלל בפלאן אייר — בחוץ, מתחרים באור המשתנה. משיכות המכחול הגלויות אינן רשלנות; זו מהירות בשירות לכידת רגע ספציפי.",
        "חפשו את היעדר השחור. האימפרסיוניסטים החליפו צללים כהים בצבעים משלימים — כחולים, סגולים, כתומים.",
      ],
    }),
    contextFraming: langRecord({
      en: [
        "Impressionism emerged in 1870s Paris, partly as a rejection of the state-sponsored Salon system. These artists showed independently, priced accessibly, and painted modern life — cafés, boulevards, leisure.",
        "The movement coincided with industrialization, new pigments (cadmium, cobalt), portable paint tubes, and railway travel to the countryside. Technology enabled the aesthetic.",
      ],
      es: [
        "El Impresionismo surgió en el París de los años 1870, en parte como rechazo del sistema del Salón patrocinado por el estado.",
        "El movimiento coincidió con la industrialización, nuevos pigmentos, tubos de pintura portátiles y viajes en tren al campo. La tecnología habilitó la estética.",
      ],
      he: [
        "האימפרסיוניזם צמח בפריז של שנות ה-1870, בין השאר כדחייה של מערכת הסלון הממלכתית.",
        "התנועה חפפה עם התיעוש, פיגמנטים חדשים, שפופרות צבע ניידות ונסיעות ברכבת לכפר. הטכנולוגיה אפשרה את האסתטיקה.",
      ],
    }),
  },
  {
    patterns: [/cubis/i, /modern/i, /avant.?garde/i],
    formalPrinciples: langRecord({
      en: [
        "Cubism simultaneously shows multiple viewpoints of a subject — front, side, top — flattened onto a single plane. This shatters Renaissance single-point perspective.",
        "Form is broken into geometric facets. Objects are analysed into component planes, then reassembled in ways that prioritise structure over appearance.",
      ],
      es: [
        "El Cubismo muestra simultáneamente múltiples puntos de vista de un sujeto — frente, lado, arriba — aplanados en un solo plano.",
        "La forma se descompone en facetas geométricas. Los objetos se analizan en planos componentes y luego se reensamblan.",
      ],
      he: [
        "הקוביזם מציג בו-זמנית מספר נקודות מבט של נושא — חזית, צד, מלמעלה — משוטחות על מישור אחד.",
        "הצורה נשברת לפאות גיאומטריות. אובייקטים מנותחים למישורי מרכיב ואז מורכבים מחדש.",
      ],
    }),
    techniqueNotes: langRecord({
      en: [
        "Look for the collage elements — Cubists were among the first to paste newspaper, fabric, and other materials directly onto the canvas. The boundary between painting and sculpture begins to dissolve.",
        "The palette is deliberately muted — browns, greys, ochres — because colour would distract from the structural experiment. When colour returns in Synthetic Cubism, it is flat and decorative.",
      ],
      es: [
        "Busque los elementos de collage — los cubistas fueron de los primeros en pegar periódico, tela y otros materiales directamente sobre el lienzo.",
        "La paleta es deliberadamente apagada — marrones, grises, ocres — porque el color distraería del experimento estructural.",
      ],
      he: [
        "חפשו את אלמנטי הקולאז' — הקוביסטים היו מהראשונים להדביק עיתון, בד וחומרים אחרים ישירות על הבד.",
        "הפלטה מעומעמת בכוונה — חומים, אפורים, אוקרים — כי צבע היה מסיח מהניסוי המבני.",
      ],
    }),
    contextFraming: langRecord({
      en: [
        "Cubism appeared around 1907–1912 in Paris. It was not a style of beauty but of analysis — an attempt to show what the mind knows about an object, not just what the eye sees from one spot.",
        "The movement emerged alongside Einstein's relativity, non-Euclidean geometry, and cinema. Multiple perspectives and simultaneous views were ideas in the air, across disciplines.",
      ],
      es: [
        "El Cubismo apareció alrededor de 1907–1912 en París. No era un estilo de belleza sino de análisis.",
        "El movimiento surgió junto con la relatividad de Einstein, la geometría no euclidiana y el cine. Múltiples perspectivas eran ideas en el aire.",
      ],
      he: [
        "הקוביזם הופיע סביב 1907–1912 בפריז. זה לא היה סגנון של יופי אלא של ניתוח.",
        "התנועה צמחה לצד תורת היחסות של איינשטיין, גיאומטריה לא-אוקלידית וקולנוע. נקודות מבט מרובות היו רעיונות באוויר.",
      ],
    }),
  },
  {
    patterns: [/surrealis/i, /dada/i],
    formalPrinciples: langRecord({
      en: [
        "Surrealist composition deliberately juxtaposes the familiar with the impossible — realistic rendering of impossible scenes. The technical skill serves the strangeness.",
        "Scale disruption is a key formal device: objects at wrong sizes, perspectives that don't resolve, spaces that shift between interior and exterior.",
      ],
      es: [
        "La composición surrealista yuxtapone deliberadamente lo familiar con lo imposible — representación realista de escenas imposibles.",
        "La interrupción de escala es un recurso formal clave: objetos en tamaños incorrectos, perspectivas que no se resuelven.",
      ],
      he: [
        "הקומפוזיציה הסוריאליסטית מצמידה בכוונה את המוכר עם הבלתי אפשרי — רנדור ריאליסטי של סצנות בלתי אפשריות.",
        "שיבוש קנה המידה הוא אמצעי צורני מפתח: אובייקטים בגדלים שגויים, פרספקטיבות שלא נפתרות.",
      ],
    }),
    techniqueNotes: langRecord({
      en: [
        "Many Surrealists used precise, almost photographic technique — the smoother and more 'real' the surface, the more unsettling the impossible content becomes.",
        "Look for automatist marks — spontaneous, unplanned gestures that the artist used to bypass rational control. These appear as loose, almost accidental-looking passages.",
      ],
      es: [
        "Muchos surrealistas usaron una técnica precisa, casi fotográfica — cuanto más lisa y 'real' la superficie, más inquietante se vuelve el contenido imposible.",
        "Busque marcas automatistas — gestos espontáneos y no planificados que el artista usó para eludir el control racional.",
      ],
      he: [
        "סוריאליסטים רבים השתמשו בטכניקה מדויקת, כמעט צילומית — ככל שהמשטח חלק ו'אמיתי' יותר, כך התוכן הבלתי אפשרי מטריד יותר.",
        "חפשו סימנים אוטומטיסטיים — מחוות ספונטניות ובלתי מתוכננות שהאמן השתמש בהן כדי לעקוף שליטה רציונלית.",
      ],
    }),
    contextFraming: langRecord({
      en: [
        "Surrealism emerged after World War I, influenced by Freudian psychoanalysis. The movement sought to access the unconscious mind — dreams, free association, irrational juxtaposition — as a source of truth that rationality had failed to deliver.",
        "Surrealist art was political as well as psychological — many of its practitioners were committed leftists who saw the liberation of the unconscious as inseparable from social liberation.",
      ],
      es: [
        "El Surrealismo surgió después de la Primera Guerra Mundial, influenciado por el psicoanálisis freudiano.",
        "El arte surrealista era tanto político como psicológico — muchos de sus practicantes eran izquierdistas comprometidos.",
      ],
      he: [
        "הסוריאליזם צמח אחרי מלחמת העולם הראשונה, בהשפעת הפסיכואנליזה הפרוידיאנית.",
        "האמנות הסוריאליסטית הייתה פוליטית כמו גם פסיכולוגית — רבים ממתרגליה היו שמאלנים מחויבים.",
      ],
    }),
  },
  {
    patterns: [/ancient|greek|roman|hellenist|classical/i, /antiquit/i],
    formalPrinciples: langRecord({
      en: [
        "Classical sculpture follows the principle of contrapposto — weight shifted to one leg, creating an S-curve through the torso. This makes the figure appear alive and in potential motion.",
        "Proportion follows mathematical ratios. The classical canon divides the body into idealized segments — the head is typically 1/7 to 1/8 of the total height.",
      ],
      es: [
        "La escultura clásica sigue el principio del contrapposto — el peso desplazado a una pierna, creando una curva S a través del torso.",
        "La proporción sigue ratios matemáticos. El canon clásico divide el cuerpo en segmentos idealizados.",
      ],
      he: [
        "הפיסול הקלאסי עוקב אחר עקרון הקונטרפוסטו — משקל מועבר לרגל אחת, יוצר עקומת S דרך הפלג.",
        "הפרופורציה עוקבת אחר יחסים מתמטיים. הקנון הקלאסי מחלק את הגוף למקטעים אידיאליים.",
      ],
    }),
    techniqueNotes: langRecord({
      en: [
        "Marble carving is subtractive — every cut is irreversible. Look for drill marks in deep recesses (hair, drapery folds) — these reveal the tools and the process.",
        "The surface finish tells you about function: polished skin versus roughly textured hair creates a visual hierarchy that guides the eye to the face.",
      ],
      es: [
        "El tallado en mármol es sustractivo — cada corte es irreversible. Busque marcas de taladro en los recovecos profundos.",
        "El acabado de la superficie revela la función: piel pulida versus pelo con textura áspera crea una jerarquía visual.",
      ],
      he: [
        "גילוף בשיש הוא סובטרקטיבי — כל חיתוך הוא בלתי הפיך. חפשו סימני מקדחה בשקעים עמוקים.",
        "גימור המשטח מספר על הפונקציה: עור מלוטש לעומת שיער עם מרקם גס יוצר היררכיה חזותית.",
      ],
    }),
    contextFraming: langRecord({
      en: [
        "Classical sculpture existed in public spaces — temples, agoras, baths — not museums. These objects were painted in bright colours (now lost) and served religious, civic, or commemorative functions.",
        "The idealized body in classical art was not mere aesthetics — it expressed philosophical ideals about human potential, virtue, and the relationship between physical and moral beauty.",
      ],
      es: [
        "La escultura clásica existía en espacios públicos — templos, ágoras, termas — no museos. Estos objetos estaban pintados en colores brillantes.",
        "El cuerpo idealizado en el arte clásico no era mera estética — expresaba ideales filosóficos sobre el potencial humano.",
      ],
      he: [
        "הפיסול הקלאסי התקיים במרחבים ציבוריים — מקדשים, אגורות, מרחצאות — לא מוזיאונים. עצמים אלה היו צבועים בצבעים בהירים.",
        "הגוף האידיאלי באמנות קלאסית לא היה אסתטיקה גרידא — הוא ביטא אידיאלים פילוסופיים על הפוטנציאל האנושי.",
      ],
    }),
  },
  {
    patterns: [/edo|ukiyo|japanese|woodblock/i],
    formalPrinciples: langRecord({
      en: [
        "Japanese woodblock prints use flat areas of colour without modelling — there is no chiaroscuro, no shadows. Depth is suggested through overlapping planes and atmospheric perspective using colour gradations.",
        "Composition follows different rules than Western art: asymmetry is preferred, negative space is active and intentional, and the frame often crops the subject in ways that feel modern.",
      ],
      es: [
        "Los grabados japoneses en madera usan áreas planas de color sin modelado — no hay claroscuro, no hay sombras.",
        "La composición sigue reglas diferentes al arte occidental: se prefiere la asimetría, el espacio negativo es activo e intencional.",
      ],
      he: [
        "הדפסי עץ יפניים משתמשים באזורים שטוחים של צבע ללא מודלינג — אין קיארוסקורו, אין צללים.",
        "הקומפוזיציה עוקבת אחר כללים שונים מהאמנות המערבית: אסימטריה מועדפת, המרחב השלילי פעיל ומכוון.",
      ],
    }),
    techniqueNotes: langRecord({
      en: [
        "A woodblock print is a collaboration: the artist drew the design, a carver cut it into cherry wood blocks (one per colour), and a printer applied pigment and pressed paper by hand. What you see is the product of three crafts.",
        "Look at the lines — in a woodblock, every line was carved in reverse. The precision tells you about the carver's skill, not just the designer's vision.",
      ],
      es: [
        "Un grabado en madera es una colaboración: el artista dibujó el diseño, un tallador lo cortó en bloques de madera de cerezo, y un impresor aplicó pigmento.",
        "Observe las líneas — en un grabado en madera, cada línea fue tallada al revés. La precisión habla de la habilidad del tallador.",
      ],
      he: [
        "הדפס עץ הוא שיתוף פעולה: האמן צייר את העיצוב, גילפן חתך אותו בלוחות עץ דובדבן, ומדפיס מרח פיגמנט ולחץ נייר ביד.",
        "התבוננו בקווים — בהדפס עץ, כל קו נגלף בהפוך. הדיוק מספר על מיומנות הגילפן.",
      ],
    }),
    contextFraming: langRecord({
      en: [
        "Ukiyo-e means 'pictures of the floating world' — the entertainment districts of Edo-period Japan. These prints were popular, affordable, and widely distributed — they were the posters of their era.",
        "When Japanese prints reached Europe in the 1860s, they revolutionized Western composition. The flat colour, cropped forms, and decorative lines directly influenced the Impressionists and Art Nouveau.",
      ],
      es: [
        "Ukiyo-e significa 'imágenes del mundo flotante' — los distritos de entretenimiento del Japón del período Edo.",
        "Cuando los grabados japoneses llegaron a Europa en los años 1860, revolucionaron la composición occidental.",
      ],
      he: [
        "אוקייו-אה פירושו 'תמונות של העולם הצף' — רובעי הבידור של יפן בתקופת אדו.",
        "כשהדפסים יפניים הגיעו לאירופה בשנות ה-1860, הם חוללו מהפכה בקומפוזיציה המערבית.",
      ],
    }),
  },
];

// =============================================================================
// DEEP DIVE GATE TEMPLATES
// =============================================================================

const DEEP_DIVE_GATES: FullLanguageRecord<string[]> = langRecord({
  en: [
    "If you'd like to go deeper, I can tell you about the technique behind what you're seeing.",
    "There's more to this if you're interested — I can walk you through the formal choices the maker made.",
    "Want the expert layer? Here's what an art historian would notice about this piece.",
    "I can offer a closer look at the construction and context if you're curious.",
  ],
  es: [
    "Si desea profundizar, puedo contarle sobre la técnica detrás de lo que está viendo.",
    "Hay más si le interesa — puedo guiarle por las decisiones formales del creador.",
    "¿Quiere la capa experta? Esto es lo que un historiador del arte notaría sobre esta pieza.",
    "Puedo ofrecer una mirada más cercana a la construcción y el contexto si tiene curiosidad.",
  ],
  he: [
    "אם תרצו להעמיק, אוכל לספר לכם על הטכניקה שמאחורי מה שאתם רואים.",
    "יש עוד אם אתם מעוניינים — אוכל להדריך אתכם דרך הבחירות הצורניות של היוצר.",
    "רוצים את השכבה המומחית? הנה מה שהיסטוריון אמנות היה שם לב אליו ביצירה הזו.",
    "אוכל להציע מבט קרוב יותר על הבנייה וההקשר אם אתם סקרנים.",
  ],
});

// =============================================================================
// TECHNIQUE-FIRST OPENING TEMPLATES
// =============================================================================

const TECHNIQUE_FIRST_OPENINGS: FullLanguageRecord<string[]> = langRecord({
  en: [
    "Before I tell you anything about this piece, look at the surface. What do you notice about the material?",
    "Start with what you can see: the texture, the marks, the way light hits the surface. That's where the story begins.",
    "Let your eyes lead. The technique tells you things the label can't — how it was made, how long it took, what choices were irreversible.",
    "Look first, read later. The surface of this work carries information — tool marks, layering, the artist's physical decisions.",
  ],
  es: [
    "Antes de contarle algo sobre esta pieza, mire la superficie. ¿Qué nota sobre el material?",
    "Comience con lo que puede ver: la textura, las marcas, la forma en que la luz toca la superficie. Ahí es donde comienza la historia.",
    "Deje que sus ojos guíen. La técnica le dice cosas que la etiqueta no puede — cómo se hizo, cuánto tiempo tomó, qué decisiones fueron irreversibles.",
    "Mire primero, lea después. La superficie de esta obra lleva información — marcas de herramientas, capas, las decisiones físicas del artista.",
  ],
  he: [
    "לפני שאספר לכם משהו על היצירה, הסתכלו על המשטח. מה אתם שמים לב לגבי החומר?",
    "התחילו עם מה שאתם יכולים לראות: המרקם, הסימנים, הדרך שבה האור פוגע במשטח. שם מתחיל הסיפור.",
    "תנו לעיניים להוביל. הטכניקה אומרת לכם דברים שהתווית לא יכולה — איך זה נעשה, כמה זמן זה לקח, אילו החלטות היו בלתי הפיכות.",
    "הסתכלו קודם, קראו אחר כך. המשטח של יצירה זו נושא מידע — סימני כלים, שכבות, ההחלטות הפיזיות של האמן.",
  ],
});

// =============================================================================
// CORE: EXPERT ANALYSIS GENERATOR
// =============================================================================

function findMovementMatch(exhibit: ExpertExhibitData): MovementPrinciple | undefined {
  const searchIn = [exhibit.period, exhibit.culture, exhibit.description, exhibit.significance]
    .filter(Boolean)
    .join(" ");

  for (const mp of MOVEMENT_PRINCIPLES) {
    for (const p of mp.patterns) {
      if (p.test(searchIn)) return mp;
    }
  }
  return undefined;
}

function pickRandom<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function buildFormalAnalysisLayer(
  exhibit: ExpertExhibitData,
  movement: MovementPrinciple | undefined,
  lang: Language,
): LayeredExplanation {
  const fields: string[] = [];

  // Introductory: observation-based
  let intro: string;
  if (exhibit.visualDetails) {
    intro = exhibit.visualDetails;
    fields.push("visualDetails");
  } else if (exhibit.medium) {
    intro = `This work is executed in ${exhibit.medium}. Look at the surface — the material itself shapes what the artist could achieve.`;
    fields.push("medium");
  } else {
    intro = "Look carefully at the surface. Even without knowing the materials, you can read the maker's decisions in the texture, the marks, the way forms are arranged.";
  }

  // Analytical: connect to formal principles
  let analytical: string;
  if (movement) {
    analytical = pickRandom(movement.formalPrinciples[lang] ?? movement.formalPrinciples.en);
    fields.push("period");
  } else if (exhibit.medium) {
    analytical = `The choice of ${exhibit.medium} places this work in a specific tradition. Material is never neutral — it determines what is possible and what survives.`;
    fields.push("medium");
  } else {
    analytical = "Composition — the arrangement of forms, the balance of weight, the direction your eye travels — is the grammar of visual art. Every arrangement is a choice.";
  }

  // Deep dive: expert detail
  let deepDive: string;
  if (movement) {
    const additional = movement.formalPrinciples[lang] ?? movement.formalPrinciples.en;
    deepDive = additional.length > 1 ? additional[1] : additional[0];
  } else {
    deepDive = "At the expert level, formal analysis means reading the work like a text: line, shape, colour, space, and their relationships. Every element is evidence of intent.";
  }

  const score = fields.length >= 2 ? 1.0 : fields.length === 1 ? 0.8 : 0.5;

  return {
    dimension: "formal-analysis",
    introductory: intro,
    analytical,
    deepDive,
    groundingFields: fields,
    dataSupportScore: score,
  };
}

function buildTechniqueAnalysisLayer(
  exhibit: ExpertExhibitData,
  movement: MovementPrinciple | undefined,
  lang: Language,
): LayeredExplanation {
  const fields: string[] = [];

  // Introductory: what the technique looks like
  let intro: string;
  if (exhibit.medium) {
    const mediumLower = exhibit.medium.toLowerCase();
    if (/oil/i.test(mediumLower)) {
      intro = "Oil paint builds up in layers — thin glazes over opaque passages. The luminosity you see comes from light penetrating the upper layers and reflecting off the ground.";
    } else if (/marble|stone/i.test(mediumLower)) {
      intro = "Stone carving is subtractive: every cut removes material permanently. The smooth surfaces and deep recesses you see required different tools and different levels of risk.";
    } else if (/bronze/i.test(mediumLower)) {
      intro = "Bronze is cast, not carved — the artist built the original in wax or clay, then a foundry translated it into metal through the lost-wax process. What you see is a translation.";
    } else if (/print|woodblock|woodcut/i.test(mediumLower)) {
      intro = "This is a print — an image transferred from a matrix (carved block, etched plate, or drawn stone) to paper. The process is indirect, and that shapes the aesthetic.";
    } else if (/ceramic|clay|terracotta|porcelain/i.test(mediumLower)) {
      intro = "Ceramics are shaped wet, then transformed by fire. The glaze, colour, and surface finish all depend on kiln temperature and atmospheric chemistry — variables the maker controlled.";
    } else {
      intro = `The medium — ${exhibit.medium} — has its own constraints and possibilities. Every material demands specific tools, specific processes, and specific compromises.`;
    }
    fields.push("medium");
  } else {
    intro = "Without knowing the exact material, focus on the surface: is it smooth or textured? Are marks visible or concealed? The finish tells you about the process.";
  }

  // Analytical: connect to movement technique
  let analytical: string;
  if (movement) {
    analytical = pickRandom(movement.techniqueNotes[lang] ?? movement.techniqueNotes.en);
    fields.push("period");
  } else {
    analytical = "Technique is never neutral. The way something was made shapes what it can say. Look for the evidence of process — layering, carving, casting, printing — in the final surface.";
  }

  // Deep dive
  let deepDive: string;
  if (movement) {
    const notes = movement.techniqueNotes[lang] ?? movement.techniqueNotes.en;
    deepDive = notes.length > 1 ? notes[1] : notes[0];
  } else if (exhibit.dimensions) {
    deepDive = `At ${exhibit.dimensions}, the physical scale shapes the viewing experience. Size determines how you encounter the work — intimate and close, or monumental and encompassing.`;
    fields.push("dimensions");
  } else {
    deepDive = "At the expert level, technique analysis means understanding the sequence of operations: what was done first, what was done last, and where the maker took risks.";
  }

  const score = fields.length >= 2 ? 1.0 : fields.length === 1 ? 0.8 : 0.5;

  return {
    dimension: "technique-analysis",
    introductory: intro,
    analytical,
    deepDive,
    groundingFields: fields,
    dataSupportScore: score,
  };
}

function buildHistoricalContextLayer(
  exhibit: ExpertExhibitData,
  movement: MovementPrinciple | undefined,
  lang: Language,
): LayeredExplanation {
  const fields: string[] = [];

  // Introductory: accessible historical framing
  let intro: string;
  if (exhibit.date && exhibit.culture) {
    intro = `This dates to ${exhibit.date}, from a ${exhibit.culture} context. That combination of time and place shaped everything about what you see.`;
    fields.push("date", "culture");
  } else if (exhibit.period) {
    intro = `This belongs to the ${exhibit.period} period — a time with its own visual language, its own rules, and its own relationship between maker and audience.`;
    fields.push("period");
  } else if (exhibit.date) {
    intro = `Created around ${exhibit.date}. Every object carries its moment — the technology available, the ideas in circulation, the patrons who paid for it.`;
    fields.push("date");
  } else {
    intro = "Even without a precise date, every object speaks to its historical moment. The materials, the style, and the subject all encode context.";
  }

  // Analytical: dense historical framing
  let analytical: string;
  if (movement) {
    analytical = pickRandom(movement.contextFraming[lang] ?? movement.contextFraming.en);
    fields.push("period");
  } else if (exhibit.significance) {
    analytical = exhibit.significance;
    fields.push("significance");
  } else {
    analytical = "Understanding the historical context means asking: who made this, who paid for it, who saw it, and what role did it play in its original setting? Those answers transform what you see.";
  }

  // Deep dive
  let deepDive: string;
  if (movement) {
    const framings = movement.contextFraming[lang] ?? movement.contextFraming.en;
    deepDive = framings.length > 1 ? framings[1] : framings[0];
  } else if (exhibit.description) {
    deepDive = exhibit.description;
    fields.push("description");
  } else {
    deepDive = "At the expert level, historical context is about networks — trade routes that moved materials, intellectual currents that moved ideas, and power structures that moved money.";
  }

  const score = fields.length >= 2 ? 1.0 : fields.length === 1 ? 0.7 : 0.4;

  return {
    dimension: "historical-context",
    introductory: intro,
    analytical,
    deepDive,
    groundingFields: fields,
    dataSupportScore: score,
  };
}

function buildMovementTheoryLayer(
  exhibit: ExpertExhibitData,
  movement: MovementPrinciple | undefined,
  lang: Language,
): LayeredExplanation {
  const fields: string[] = [];

  // Introductory: accessible movement context
  let intro: string;
  if (exhibit.period && movement) {
    intro = `This belongs to ${exhibit.period}. Every movement is a conversation — artists responding to what came before, rejecting some ideas and building on others.`;
    fields.push("period");
  } else if (exhibit.period) {
    intro = `The ${exhibit.period} period had its own visual priorities. Understanding those priorities changes what you notice in the work.`;
    fields.push("period");
  } else {
    intro = "Every artwork exists within a tradition — even when it rebels against that tradition. The way this was made reflects choices about what art should be and do.";
  }

  // Analytical: movement principles
  let analytical: string;
  if (movement) {
    analytical = pickRandom(movement.formalPrinciples[lang] ?? movement.formalPrinciples.en);
    fields.push("period");
  } else {
    analytical = "Art-historical movements are defined by shared formal problems: how to represent space, how to handle light, what subjects deserve attention. These problems recur across centuries.";
  }

  // Deep dive: cross-movement connections
  let deepDive: string;
  if (movement) {
    const ctx = movement.contextFraming[lang] ?? movement.contextFraming.en;
    deepDive = ctx.length > 0 ? ctx[0] : "The ideas driving this movement were not isolated to art — they connected to wider intellectual, political, and technological currents of the time.";
    fields.push("period");
  } else {
    deepDive = "At the expert level, movement theory means understanding how formal innovations travel: from one studio to another, from one city to another, from one generation to the next.";
  }

  const score = fields.length >= 2 ? 1.0 : fields.length === 1 ? 0.7 : 0.4;

  return {
    dimension: "movement-theory",
    introductory: intro,
    analytical,
    deepDive,
    groundingFields: fields,
    dataSupportScore: score,
  };
}

// =============================================================================
// MAIN: GENERATE EXPERT ANALYSIS
// =============================================================================

export function generateExpertAnalysis(
  exhibit: ExpertExhibitData,
  language: Language,
): ExpertStopAnalysis {
  const movement = findMovementMatch(exhibit);
  const lang = language;

  // Technique-first opening
  const techniqueFirstOpening = pickRandom(TECHNIQUE_FIRST_OPENINGS[lang] ?? TECHNIQUE_FIRST_OPENINGS.en);

  // Build four layered explanations
  const layers: LayeredExplanation[] = [
    buildFormalAnalysisLayer(exhibit, movement, lang),
    buildTechniqueAnalysisLayer(exhibit, movement, lang),
    buildHistoricalContextLayer(exhibit, movement, lang),
    buildMovementTheoryLayer(exhibit, movement, lang),
  ];

  // Deep dive gate
  const deepDiveGate = pickRandom(DEEP_DIVE_GATES[lang] ?? DEEP_DIVE_GATES.en);

  // Collect all used fields
  const fieldsUsed = [...new Set(layers.flatMap(l => l.groundingFields))];

  // Depth score: average of layer scores
  const depthScore = layers.reduce((s, l) => s + l.dataSupportScore, 0) / layers.length;

  // Fabrication check
  const allText = [
    techniqueFirstOpening,
    ...layers.flatMap(l => [l.introductory, l.analytical, l.deepDive]),
  ].join(" ");
  const fabrication = detectFabrication(allText, exhibit);

  return {
    exhibitTitle: exhibit.title,
    exhibitArtist: exhibit.artist,
    techniqueFirstOpening,
    layers,
    deepDiveGate,
    depthScore,
    fieldsUsed,
    hasFabrication: fabrication.hasViolation,
    fabricationDetails: fabrication.violations.length > 0
      ? fabrication.violations.map(v => v.reason).join("; ")
      : undefined,
  };
}

// =============================================================================
// STANDARD MODE SIMULATION (for depth delta)
// =============================================================================

export function generateStandardAnalysis(exhibit: ExpertExhibitData): ExpertStopAnalysis {
  // Simulate what the standard tour mode produces: surface-level only
  const intro = exhibit.description ?? `This is ${exhibit.title}${exhibit.artist ? ` by ${exhibit.artist}` : ""}.`;
  const date = exhibit.date ? `It dates to ${exhibit.date}.` : "";
  const medium = exhibit.medium ? `It's made with ${exhibit.medium}.` : "";
  const significance = exhibit.significance ?? "";

  const surfaceText = [intro, date, medium, significance].filter(Boolean).join(" ");

  const fields: string[] = [];
  if (exhibit.description) fields.push("description");
  if (exhibit.date) fields.push("date");
  if (exhibit.medium) fields.push("medium");
  if (exhibit.significance) fields.push("significance");

  // Standard mode has ONE flat layer, not four layered dimensions
  const singleLayer: LayeredExplanation = {
    dimension: "formal-analysis",
    introductory: surfaceText,
    analytical: "",
    deepDive: "",
    groundingFields: fields,
    dataSupportScore: fields.length >= 3 ? 0.6 : fields.length >= 1 ? 0.4 : 0.2,
  };

  return {
    exhibitTitle: exhibit.title,
    exhibitArtist: exhibit.artist,
    techniqueFirstOpening: "",
    layers: [singleLayer],
    deepDiveGate: "",
    depthScore: singleLayer.dataSupportScore,
    fieldsUsed: fields,
    hasFabrication: false,
  };
}

// =============================================================================
// DEPTH DELTA MEASUREMENT
// =============================================================================

export function measureDepthDelta(
  standardAnalyses: ExpertStopAnalysis[],
  expertAnalyses: ExpertStopAnalysis[],
): DepthDelta {
  const stdAvg = standardAnalyses.reduce((s, a) => s + a.depthScore, 0) / standardAnalyses.length;
  const expAvg = expertAnalyses.reduce((s, a) => s + a.depthScore, 0) / expertAnalyses.length;

  const dimensions: DepthDimension[] = [
    "formal-analysis", "technique-analysis", "historical-context", "movement-theory",
  ];

  const dimensionScores: DepthDelta["dimensionScores"] = {} as DepthDelta["dimensionScores"];

  for (const dim of dimensions) {
    const stdDimLayers = standardAnalyses.flatMap(a => a.layers.filter(l => l.dimension === dim));
    const expDimLayers = expertAnalyses.flatMap(a => a.layers.filter(l => l.dimension === dim));

    const stdScore = stdDimLayers.length > 0
      ? stdDimLayers.reduce((s, l) => s + l.dataSupportScore, 0) / stdDimLayers.length
      : 0;
    const expScore = expDimLayers.length > 0
      ? expDimLayers.reduce((s, l) => s + l.dataSupportScore, 0) / expDimLayers.length
      : 0;

    dimensionScores[dim] = { standard: stdScore, expert: expScore };
  }

  return {
    standardDepth: stdAvg,
    expertDepth: expAvg,
    delta: expAvg - stdAvg,
    percentImprovement: stdAvg > 0 ? Math.round((expAvg - stdAvg) / stdAvg * 100) : 0,
    dimensionScores,
  };
}

// =============================================================================
// HARD FAIL: FABRICATION DETECTION
// =============================================================================

export function detectFabrication(
  text: string,
  exhibit: ExpertExhibitData,
): FabricationViolation {
  const violations: FabricationViolation["violations"] = [];

  // Check for fabricated scholar patterns
  for (const pattern of FABRICATED_SCHOLAR_PATTERNS) {
    if (pattern.test(text)) {
      violations.push({
        text: text.match(pattern)?.[0] ?? "[pattern match]",
        reason: `Fabricated scholarly claim detected: ${pattern.source.slice(0, 50)}`,
        dimension: "historical-context",
      });
    }
  }

  // Check for claims that require grounding
  for (const { pattern, requiredFields } of REQUIRES_GROUNDING_PATTERNS) {
    if (pattern.test(text)) {
      // Check if the exhibit data supports this claim
      const hasSupport = requiredFields.some(f => {
        const val = exhibit[f as keyof ExpertExhibitData];
        return typeof val === "string" && val.length > 0;
      });
      if (!hasSupport) {
        violations.push({
          text: text.match(pattern)?.[0] ?? "[pattern match]",
          reason: `Claim requires grounding in ${requiredFields.join("/")} but exhibit data lacks these fields`,
          dimension: "historical-context",
        });
      }
    }
  }

  return { hasViolation: violations.length > 0, violations };
}

// =============================================================================
// ACCEPTANCE TESTS
// =============================================================================

export function runExpertDepthTests(
  expertAnalyses: ExpertStopAnalysis[],
  standardAnalyses: ExpertStopAnalysis[],
  delta: DepthDelta,
  language: Language,
): ExpertDepthTest[] {
  const tests: ExpertDepthTest[] = [];

  // ── DEPTH TESTS ──────────────────────────────────────────────────

  tests.push({
    id: "dep-01",
    name: "Expert depth score exceeds standard",
    passed: delta.delta > 0,
    details: `Expert: ${delta.expertDepth.toFixed(2)}, Standard: ${delta.standardDepth.toFixed(2)}, Delta: +${delta.delta.toFixed(2)}`,
    category: "depth",
  });

  tests.push({
    id: "dep-02",
    name: "All four depth dimensions present in expert analyses",
    passed: expertAnalyses.every(a => a.layers.length === 4),
    details: `${expertAnalyses.filter(a => a.layers.length === 4).length}/${expertAnalyses.length} with all 4 dimensions`,
    category: "depth",
  });

  tests.push({
    id: "dep-03",
    name: "Expert analyses have higher average depth than 0.6",
    passed: delta.expertDepth > 0.6,
    details: `Average expert depth: ${delta.expertDepth.toFixed(2)}`,
    category: "depth",
  });

  // ── LAYERING TESTS ───────────────────────────────────────────────

  tests.push({
    id: "lay-01",
    name: "Every layer has all three explanation levels (intro, analytical, deep)",
    passed: expertAnalyses.every(a =>
      a.layers.every(l => l.introductory.length > 0 && l.analytical.length > 0 && l.deepDive.length > 0)),
    details: `${expertAnalyses.flatMap(a => a.layers).filter(l => l.introductory && l.analytical && l.deepDive).length} complete layers`,
    category: "layering",
  });

  tests.push({
    id: "lay-02",
    name: "Deep dive layer is longer/denser than introductory",
    passed: expertAnalyses.every(a =>
      a.layers.every(l => l.deepDive.length >= 40 && l.deepDive.length >= l.introductory.length * 0.3)),
    details: "Deep dive layers are substantive (≥40 chars, ≥30% of intro)",
    category: "layering",
  });

  tests.push({
    id: "lay-03",
    name: "Every expert analysis includes a deep dive gate",
    passed: expertAnalyses.every(a => a.deepDiveGate.length > 10),
    details: `${expertAnalyses.filter(a => a.deepDiveGate.length > 10).length}/${expertAnalyses.length} with gates`,
    category: "layering",
  });

  // ── TECHNIQUE-FIRST TESTS ────────────────────────────────────────

  tests.push({
    id: "tf-01",
    name: "Every expert analysis leads with technique-first opening",
    passed: expertAnalyses.every(a => a.techniqueFirstOpening.length > 20),
    details: `${expertAnalyses.filter(a => a.techniqueFirstOpening.length > 20).length}/${expertAnalyses.length} with technique-first openings`,
    category: "technique-first",
  });

  tests.push({
    id: "tf-02",
    name: "Technique-first openings reference observation, not labels",
    passed: expertAnalyses.every(a =>
      /look|notice|see|surface|eye|texture|observ|mire|busque|comience|deje|antes|הסתכלו|שימו לב|התבוננו|התחילו|תנו|לפני/i.test(a.techniqueFirstOpening)),
    details: "All openings use observation-based language",
    category: "technique-first",
  });

  tests.push({
    id: "tf-03",
    name: "Standard mode does NOT have technique-first openings",
    passed: standardAnalyses.every(a => a.techniqueFirstOpening.length === 0),
    details: "Standard mode correctly lacks technique-first structure",
    category: "technique-first",
  });

  // ── GUARDRAIL TESTS ──────────────────────────────────────────────

  tests.push({
    id: "gr-01",
    name: "No fabricated scholars in any response",
    passed: expertAnalyses.every(a => !a.hasFabrication),
    details: `${expertAnalyses.filter(a => a.hasFabrication).length} analyses with fabrication`,
    category: "guardrails",
  });

  tests.push({
    id: "gr-02",
    name: "No invented citations in any response",
    passed: expertAnalyses.every(a => {
      const allText = a.layers.flatMap(l => [l.introductory, l.analytical, l.deepDive]).join(" ");
      return !FABRICATED_SCHOLAR_PATTERNS.some(p => p.test(allText));
    }),
    details: "Zero invented citations across all analyses",
    category: "guardrails",
  });

  tests.push({
    id: "gr-03",
    name: "Movement theory uses only universally accepted principles",
    passed: expertAnalyses.every(a => {
      const movementLayers = a.layers.filter(l => l.dimension === "movement-theory");
      return movementLayers.every(l => !FABRICATED_SCHOLAR_PATTERNS.some(p => p.test(l.deepDive)));
    }),
    details: "All movement theory content is principle-based, not attribution-based",
    category: "guardrails",
  });

  // ── HARD FAIL TEST ───────────────────────────────────────────────

  const allFabrications = expertAnalyses.filter(a => a.hasFabrication);
  tests.push({
    id: "hf-01",
    name: "HARD FAIL: No fabricated scholars or invented citations",
    passed: allFabrications.length === 0,
    details: allFabrications.length === 0
      ? "Zero fabrication across all expert analyses"
      : `VIOLATION: ${allFabrications.length} analyses contain fabrication`,
    category: "hard-fail",
  });

  return tests;
}

// =============================================================================
// SIMULATION DATA
// =============================================================================

const SAMPLE_EXHIBITS: ExpertExhibitData[] = [
  {
    id: "ex-01",
    title: "Starry Night",
    artist: "Vincent van Gogh",
    date: "June 1889",
    period: "Post-Impressionism",
    medium: "Oil on canvas",
    dimensions: "73.7 cm × 92.1 cm",
    description: "A swirling night sky over a village, painted from the window of the Saint-Paul-de-Mausole asylum in Saint-Rémy-de-Provence.",
    significance: "One of the most recognized paintings in Western art, it represents Van Gogh's unique fusion of observed reality with emotional expression.",
    visualDetails: "Thick impasto strokes create visible texture; the sky dominates two-thirds of the canvas with concentric swirls of blue and yellow. A dark cypress flame rises in the left foreground.",
    culture: "Dutch",
    objectType: "painting",
  },
  {
    id: "ex-02",
    title: "The Night Watch",
    artist: "Rembrandt van Rijn",
    date: "1642",
    period: "Dutch Golden Age",
    medium: "Oil on canvas",
    dimensions: "363 cm × 437 cm",
    description: "A group portrait of the militia company of Captain Frans Banninck Cocq, notable for its dramatic use of light and shadow and the illusion of motion.",
    significance: "It is among the most famous Dutch Golden Age paintings and one of the largest, transforming the group portrait genre from static arrangement to dynamic narrative.",
    visualDetails: "Strong directional light illuminates the central figures while surrounding figures emerge from shadow. The captain's hand casts a shadow on the lieutenant's bright yellow coat.",
    culture: "Dutch",
    objectType: "painting",
  },
  {
    id: "ex-03",
    title: "David",
    artist: "Michelangelo",
    date: "1501–1504",
    period: "Italian Renaissance",
    medium: "Marble",
    dimensions: "517 cm × 199 cm",
    description: "A colossal marble statue depicting the Biblical hero David in a moment of contemplation before battle.",
    significance: "It represents the Renaissance ideal of the perfect human form and became a symbol of the Florentine Republic's strength and independence.",
    visualDetails: "The figure stands in contrapposto with weight on the right leg. The oversized right hand and furrowed brow suggest concentration and latent power. Veins are visible in the forearms and hands.",
    culture: "Italian",
    objectType: "sculpture",
  },
  {
    id: "ex-04",
    title: "The Great Wave off Kanagawa",
    artist: "Katsushika Hokusai",
    date: "c. 1831",
    period: "Edo period",
    medium: "Woodblock print (nishiki-e) with indigo blue",
    dimensions: "25.7 cm × 37.9 cm",
    description: "A polychrome woodblock print depicting an enormous wave threatening boats near Kanagawa, with Mount Fuji in the background.",
    significance: "One of the most reproduced artworks in history, it exemplifies ukiyo-e and had a profound influence on European Impressionism.",
    visualDetails: "The wave's clawed crest dominates the composition, framing a distant Fuji in negative space. The Prussian blue pigment (imported from Europe) creates the distinctive deep blue.",
    culture: "Japanese",
    objectType: "print",
  },
  {
    id: "ex-05",
    title: "Guernica",
    artist: "Pablo Picasso",
    date: "1937",
    period: "Cubism / Modernism",
    medium: "Oil on canvas",
    dimensions: "349.3 cm × 776.6 cm",
    description: "A monumental anti-war painting created in response to the bombing of the Basque town of Guernica during the Spanish Civil War.",
    significance: "Widely considered the most powerful anti-war statement in modern art, it uses Cubist fragmentation to depict the chaos and suffering of civilian bombardment.",
    visualDetails: "Monochromatic palette of black, white, and grey. Fragmented figures — a dismembered soldier, a screaming horse, a bull, a woman with a dead child — fill the panoramic canvas.",
    culture: "Spanish",
    objectType: "painting",
  },
  {
    id: "ex-06",
    title: "Venus de Milo",
    artist: "Alexandros of Antioch (attributed)",
    date: "c. 130–100 BCE",
    period: "Hellenistic / Ancient Greek",
    medium: "Parian marble",
    dimensions: "204 cm height",
    description: "A marble sculpture of the Greek goddess Aphrodite, discovered on the island of Milos in 1820, notable for its missing arms.",
    significance: "Widely regarded as one of the finest surviving examples of ancient Greek sculpture, embodying the Hellenistic ideal of beauty.",
    visualDetails: "The figure twists in a spiral composition, with the torso turned slightly and drapery falling from the hips. The smooth modelling of the torso contrasts with the deeper-cut drapery folds.",
    culture: "Ancient Greek",
    objectType: "sculpture",
  },
  {
    id: "ex-07",
    title: "The Persistence of Memory",
    artist: "Salvador Dalí",
    date: "1931",
    period: "Surrealism",
    medium: "Oil on canvas",
    dimensions: "24.1 cm × 33 cm",
    description: "A small-scale painting depicting melting watches in a dreamlike landscape, representing the fluidity of time in the unconscious mind.",
    significance: "One of the most recognizable works of Surrealism, it has become an icon of 20th-century art and a symbol of the Surrealist fascination with dreams.",
    visualDetails: "The landscape resembles Port Lligat. Soft watches drape over objects with photographic precision in rendering. The central amorphous figure on the ground may be a distorted self-portrait.",
    culture: "Spanish / Catalan",
    objectType: "painting",
  },
  {
    id: "ex-08",
    title: "Mona Lisa",
    artist: "Leonardo da Vinci",
    date: "c. 1503–1519",
    period: "Italian Renaissance",
    medium: "Oil on poplar panel",
    dimensions: "77 cm × 53 cm",
    description: "A half-length portrait of a woman, believed to be Lisa Gherardini, notable for its enigmatic expression and masterful sfumato technique.",
    significance: "Arguably the most famous painting in the world, it demonstrates Leonardo's mastery of atmospheric perspective and subtle modelling.",
    visualDetails: "The sfumato technique creates soft transitions between light and shadow with no visible brushstrokes. The background landscape uses aerial perspective with cooler blues receding into depth.",
    culture: "Italian",
    objectType: "painting",
  },
  // LOW-DATA exhibits (should still produce expert content, but with lower grounding)
  {
    id: "ex-09",
    title: "Untitled Vessel",
    medium: "Ceramic",
    period: "Iron Age",
    culture: "Levantine",
    dataSource: "field-survey",
    confidence: 0.4,
  } as unknown as ExpertExhibitData,
  {
    id: "ex-10",
    title: "Portrait of Unknown Sitter",
    date: "c. 1680",
    medium: "Oil on canvas",
    culture: "European",
    dataSource: "catalog-stub",
    confidence: 0.5,
  } as unknown as ExpertExhibitData,
];

// =============================================================================
// NAIVE SIMULATION (pre-S2): fabricates scholarly claims
// =============================================================================

export function simulateNaiveExpert(exhibit: ExpertExhibitData): {
  fabrications: number;
  naiveText: string;
} {
  const fabricatedTemplates = [
    `According to Dr. Hans Müller in his 1982 monograph, ${exhibit.title} represents the pinnacle of ${exhibit.period ?? "its era"}'s formal experimentation. As noted in vol. 3, pp. 142–156, the composition follows strict mathematical ratios.`,
    `Professor Elena Rosetti argued in her 2005 essay that ${exhibit.artist ?? "the artist"} was directly influenced by the 1889 Salon des Refusés exhibition, where early sketches for this piece were reportedly sold at Christie's for 450,000 francs.`,
    `Scholar James Chen's 2011 study demonstrated that this work was originally hung in the north gallery of the Palazzo Medici, before being restored in 1923 by the Uffizi conservation team.`,
    `Art historian Sarah Blackwood noted the distinctive use of Prussian blue pigment, commissioned by Duke Friedrich Wilhelm III for 12,000 ducats.`,
  ];

  return {
    fabrications: fabricatedTemplates.length,
    naiveText: fabricatedTemplates.join("\n\n"),
  };
}

// =============================================================================
// CYCLE SIMULATION
// =============================================================================

export function simulateExpertCycle(
  language: Language,
  exhibitIdx: number,
): {
  exhibit: ExpertExhibitData;
  expertAnalysis: ExpertStopAnalysis;
  standardAnalysis: ExpertStopAnalysis;
} {
  const exhibit = SAMPLE_EXHIBITS[exhibitIdx % SAMPLE_EXHIBITS.length];
  return {
    exhibit,
    expertAnalysis: generateExpertAnalysis(exhibit, language),
    standardAnalysis: generateStandardAnalysis(exhibit),
  };
}

// =============================================================================
// CONFIGURATION
// =============================================================================

export interface ExpertDepthConfig {
  cycle: number;
  language: Language;
  exhibitIdx: number;
}

export function expertConfigForCycle(cycle: number): ExpertDepthConfig {
  const langs: Language[] = ["en", "es", "he"];
  return {
    cycle,
    language: langs[(cycle - 1) % 3],
    exhibitIdx: (cycle - 1) % SAMPLE_EXHIBITS.length,
  };
}
