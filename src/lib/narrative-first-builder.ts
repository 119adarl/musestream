/**
 * =============================================================================
 * NARRATIVE-FIRST TOUR BUILDER
 * =============================================================================
 * 
 * This builder creates tours that read like guided stories, not lists.
 * 
 * PHILOSOPHY:
 * - ONE theme per tour (coherence over variety)
 * - Stops follow a narrative arc: orientation → rising interest → climax → reflection
 * - Every transition is explicit and connects the narrative thread
 * - The visitor should feel they're on a journey, not checking boxes
 * 
 * NARRATIVE ARC:
 * 1. ORIENTATION (first ~15%): Welcome, set expectations, introduce theme
 * 2. RISING (15%-50%): Build interest, introduce complexity, raise questions
 * 3. CLIMAX (50%-75%): Peak experience, most significant piece, emotional height
 * 4. REFLECTION (75%-100%): Connect threads, find meaning, close with resonance
 * 
 * =============================================================================
 */

import type { Language } from "./i18n/languages";
import type { VisitPlanStop, TourConflict, ConflictType, EmotionalTone } from "@/types/tour";

/**
 * Narrative arc phases - the emotional journey of a tour
 */
export type NarrativePhase = "orientation" | "rising" | "climax" | "reflection";

/**
 * A single museum theme that threads through the entire tour
 */
export interface TourTheme {
  /** Theme identifier */
  id: string;
  /** Human-readable name */
  name: Record<Language, string>;
  /** The central question this theme explores */
  centralQuestion: Record<Language, string>;
  /** Why this theme matters to visitors today */
  relevance: Record<Language, string>;
  /** Keywords that help identify exhibits that fit this theme */
  keywords: string[];
  /** Opening hook to introduce the theme */
  openingHook: Record<Language, string>;
  /** Closing reflection that ties everything together */
  closingReflection: Record<Language, string>;
}

/**
 * Museum exhibit candidate for tour building
 */
export interface ExhibitCandidate {
  id: string;
  title: string;
  artist?: string;
  year?: string;
  description: string;
  location: string;
  floor?: string;
  section?: string;
  tags?: string[];
  imageUrl?: string;
  /** How well this exhibit fits the theme (0-1) */
  thematicScore?: number;
  /** Suggested narrative phase for this exhibit */
  suggestedPhase?: NarrativePhase;
}

/**
 * A stop in the narrative tour with explicit transitions
 */
export interface NarrativeStop {
  /** The exhibit data */
  exhibit: ExhibitCandidate;
  /** Position in the narrative arc */
  phase: NarrativePhase;
  /** Order in the tour (1-indexed) */
  order: number;
  /** Why this stop matters in the narrative */
  narrativeRole: string;
  /** Transition FROM the previous stop (how we got here) */
  transitionFrom?: string;
  /** Transition TO the next stop (where we're going) */
  transitionTo?: string;
  /** The emotional tone for this stop */
  emotionalTone: EmotionalTone;
  /** Conflict or tension at this stop (if any) */
  conflict?: TourConflict;
}

/**
 * A complete narrative-first tour
 */
export interface NarrativeTour {
  /** The single theme threading through this tour */
  theme: TourTheme;
  /** Ordered stops following the narrative arc */
  stops: NarrativeStop[];
  /** The opening narration (before first stop) */
  opening: {
    hook: string;
    promise: string;
    themeIntroduction: string;
  };
  /** The closing narration (after last stop) */
  closing: {
    reflection: string;
    presentDayConnection: string;
    humanThankYou: string;
  };
  /** Total estimated duration in minutes */
  estimatedDurationMin: number;
}

// =============================================================================
// THEME LIBRARY
// =============================================================================

/**
 * Available themes for narrative tours
 * Each theme provides a coherent lens through which to experience a museum
 */
export const NARRATIVE_THEMES: TourTheme[] = [
  {
    id: "human-condition",
    name: {
      en: "What It Means to Be Human",
      es: "Lo Que Significa Ser Humano",
      he: "מה זה אומר להיות אנושי",
    },
    centralQuestion: {
      en: "What connects us across centuries and cultures?",
      es: "¿Qué nos conecta a través de siglos y culturas?",
      he: "מה מחבר אותנו לאורך מאות שנים ותרבויות?",
    },
    relevance: {
      en: "In a world of differences, art shows us what we share.",
      es: "En un mundo de diferencias, el arte nos muestra lo que compartimos.",
      he: "בעולם של הבדלים, האמנות מראה לנו מה משותף לנו.",
    },
    keywords: ["human", "life", "death", "love", "struggle", "hope", "fear", "joy", "sorrow", "family", "portrait", "figure"],
    openingHook: {
      en: "Every piece in this museum was made by human hands, for human eyes. Today, we're not just looking at art — we're meeting people who lived, loved, and struggled, just like us. Let me show you what connects us across time.",
      es: "Cada pieza en este museo fue hecha por manos humanas, para ojos humanos. Hoy, no solo miramos arte — conocemos personas que vivieron, amaron y lucharon, como nosotros. Déjame mostrarte lo que nos conecta a través del tiempo.",
      he: "כל יצירה במוזיאון הזה נוצרה בידי אדם, לעיני אדם. היום, אנחנו לא רק מסתכלים על אמנות — אנחנו פוגשים אנשים שחיו, אהבו ונאבקו, בדיוק כמונו. תן לי להראות לך מה מחבר אותנו לאורך הזמן.",
    },
    closingReflection: {
      en: "What we've seen today is a mirror. Different eras, different styles, but the same human heart. You'll leave this museum, but these stories — they're part of you now. Thank you for walking with me through the human experience.",
      es: "Lo que hemos visto hoy es un espejo. Diferentes épocas, diferentes estilos, pero el mismo corazón humano. Dejarás este museo, pero estas historias — ahora son parte de ti. Gracias por caminar conmigo a través de la experiencia humana.",
      he: "מה שראינו היום הוא מראה. תקופות שונות, סגנונות שונים, אבל אותו לב אנושי. תעזוב את המוזיאון הזה, אבל הסיפורים האלה — הם חלק ממך עכשיו. תודה שהלכת איתי דרך החוויה האנושית.",
    },
  },
  {
    id: "power-and-resistance",
    name: {
      en: "Power and Resistance",
      es: "Poder y Resistencia",
      he: "כוח והתנגדות",
    },
    centralQuestion: {
      en: "Who holds power, and who challenges it?",
      es: "¿Quién tiene el poder y quién lo desafía?",
      he: "מי מחזיק בכוח, ומי מאתגר אותו?",
    },
    relevance: {
      en: "Art has always been a tool of both authority and rebellion.",
      es: "El arte siempre ha sido una herramienta tanto de autoridad como de rebelión.",
      he: "האמנות תמיד הייתה כלי של סמכות וגם של מרד.",
    },
    keywords: ["king", "queen", "ruler", "empire", "revolution", "protest", "authority", "freedom", "chains", "crown", "throne", "battle"],
    openingHook: {
      en: "Every image is a power move. Who gets to be immortalized? Who tells the story? Today, we're reading between the brushstrokes to see the struggle between those who rule and those who resist.",
      es: "Cada imagen es un movimiento de poder. ¿Quién merece ser inmortalizado? ¿Quién cuenta la historia? Hoy, leemos entre las pinceladas para ver la lucha entre quienes gobiernan y quienes resisten.",
      he: "כל תמונה היא מהלך כוח. מי זוכה להיות מונצח? מי מספר את הסיפור? היום, אנחנו קוראים בין משיחות המכחול כדי לראות את המאבק בין השולטים לבין המתנגדים.",
    },
    closingReflection: {
      en: "Power is never permanent. What we've seen today is the constant push and pull — empires rise, voices rebel, and art captures it all. The question isn't just historical. It's ours too: whose story gets told, and who decides?",
      es: "El poder nunca es permanente. Lo que hemos visto hoy es el constante tira y afloja — los imperios suben, las voces se rebelan, y el arte lo captura todo. La pregunta no es solo histórica. También es nuestra: ¿qué historia se cuenta y quién decide?",
      he: "כוח לעולם אינו קבוע. מה שראינו היום הוא המשיכה המתמדת — אימפריות עולות, קולות מורדים, והאמנות תופסת הכל. השאלה היא לא רק היסטורית. היא גם שלנו: סיפור של מי מסופר, ומי מחליט?",
    },
  },
  {
    id: "beauty-and-truth",
    name: {
      en: "Beauty and Truth",
      es: "Belleza y Verdad",
      he: "יופי ואמת",
    },
    centralQuestion: {
      en: "What is beautiful, and can it show us truth?",
      es: "¿Qué es hermoso y puede mostrarnos la verdad?",
      he: "מה יפה, והאם זה יכול להראות לנו אמת?",
    },
    relevance: {
      en: "In a world of filters and illusions, we still hunger for authenticity.",
      es: "En un mundo de filtros e ilusiones, todavía anhelamos autenticidad.",
      he: "בעולם של פילטרים ואשליות, אנחנו עדיין רעבים לאותנטיות.",
    },
    keywords: ["beauty", "aesthetic", "harmony", "light", "color", "truth", "reality", "ideal", "perfect", "sublime", "nature", "form"],
    openingHook: {
      en: "Beauty stops us. It changes how we breathe. But is it just decoration, or does it show us something real? Today, we're chasing that feeling through the museum — and asking what it reveals.",
      es: "La belleza nos detiene. Cambia cómo respiramos. ¿Pero es solo decoración, o nos muestra algo real? Hoy, perseguimos ese sentimiento a través del museo — y preguntamos qué revela.",
      he: "יופי עוצר אותנו. הוא משנה את הנשימה שלנו. אבל האם זה רק קישוט, או שזה מראה לנו משהו אמיתי? היום, אנחנו רודפים אחרי התחושה הזו במוזיאון — ושואלים מה היא חושפת.",
    },
    closingReflection: {
      en: "Beauty isn't escape — it's encounter. What we've seen today made us pause, look closer, feel something shift inside. That's not distraction. That's paying attention. And attention, maybe, is a kind of truth.",
      es: "La belleza no es escape — es encuentro. Lo que hemos visto hoy nos hizo pausar, mirar más cerca, sentir algo cambiar adentro. Eso no es distracción. Es prestar atención. Y la atención, tal vez, es un tipo de verdad.",
      he: "יופי הוא לא בריחה — הוא מפגש. מה שראינו היום גרם לנו לעצור, להסתכל מקרוב, להרגיש משהו זז בפנים. זה לא הסחת דעת. זה תשומת לב. ותשומת לב, אולי, היא סוג של אמת.",
    },
  },
  {
    id: "innovation-rebellion",
    name: {
      en: "Breaking the Rules",
      es: "Rompiendo las Reglas",
      he: "שוברים את הכללים",
    },
    centralQuestion: {
      en: "What does it take to see the world differently?",
      es: "¿Qué se necesita para ver el mundo diferente?",
      he: "מה נדרש כדי לראות את העולם אחרת?",
    },
    relevance: {
      en: "Every innovation was once a risk. Art shows us how change happens.",
      es: "Toda innovación fue alguna vez un riesgo. El arte nos muestra cómo sucede el cambio.",
      he: "כל חידוש היה פעם סיכון. האמנות מראה לנו איך מתרחש שינוי.",
    },
    keywords: ["modern", "avant-garde", "experiment", "revolution", "break", "new", "radical", "abstract", "change", "technique", "bold"],
    openingHook: {
      en: "Every rebel was once called crazy. The artists we celebrate today? Many were laughed at, rejected, dismissed. Today, we're following the troublemakers — the ones who saw what others couldn't, and dared anyway.",
      es: "Todo rebelde fue llamado loco alguna vez. ¿Los artistas que celebramos hoy? Muchos fueron ridiculizados, rechazados, descartados. Hoy, seguimos a los alborotadores — los que vieron lo que otros no podían, y se atrevieron de todos modos.",
      he: "כל מורד נקרא פעם משוגע. האמנים שאנחנו חוגגים היום? רבים צחקו עליהם, דחו אותם, פסלו אותם. היום, אנחנו עוקבים אחרי מעוררי הצרות — אלה שראו מה שאחרים לא יכלו, והעזו בכל זאת.",
    },
    closingReflection: {
      en: "What felt radical becomes normal. What was rejected becomes revered. The artists we met today remind us: the world doesn't change until someone sees it differently — and has the courage to show us.",
      es: "Lo que se sentía radical se vuelve normal. Lo que fue rechazado se vuelve venerado. Los artistas que conocimos hoy nos recuerdan: el mundo no cambia hasta que alguien lo ve diferente — y tiene el coraje de mostrárnoslo.",
      he: "מה שהרגיש רדיקלי הופך לנורמלי. מה שנדחה הופך למוערך. האמנים שפגשנו היום מזכירים לנו: העולם לא משתנה עד שמישהו רואה אותו אחרת — ויש לו את האומץ להראות לנו.",
    },
  },
  {
    id: "sacred-profane",
    name: {
      en: "The Sacred and the Everyday",
      es: "Lo Sagrado y lo Cotidiano",
      he: "הקדוש והיומיומי",
    },
    centralQuestion: {
      en: "Where do we find meaning in ordinary life?",
      es: "¿Dónde encontramos significado en la vida ordinaria?",
      he: "איפה אנחנו מוצאים משמעות בחיים הרגילים?",
    },
    relevance: {
      en: "In a secular age, we still search for the sacred — even in the mundane.",
      es: "En una era secular, todavía buscamos lo sagrado — incluso en lo mundano.",
      he: "בעידן חילוני, אנחנו עדיין מחפשים את הקדוש — אפילו בשגרתי.",
    },
    keywords: ["sacred", "divine", "spiritual", "ritual", "daily", "domestic", "ordinary", "simple", "light", "quiet", "moment", "still"],
    openingHook: {
      en: "Some art reaches for heaven. Some finds holiness in a kitchen, a gesture, a slant of light. Today, we're exploring where the sacred meets the everyday — and why both matter.",
      es: "Algo de arte busca el cielo. Algo encuentra santidad en una cocina, un gesto, un rayo de luz. Hoy, exploramos dónde lo sagrado se encuentra con lo cotidiano — y por qué ambos importan.",
      he: "יש אמנות שמושיטה יד לשמים. יש שמוצאת קדושה במטבח, במחווה, בקרן אור. היום, אנחנו חוקרים איפה הקדוש פוגש את היומיומי — ולמה שניהם חשובים.",
    },
    closingReflection: {
      en: "Maybe the sacred isn't far away. Maybe it's right here — in how we see, how we pay attention, how we honor the ordinary moments. These artists found meaning in the everyday. Perhaps we can too.",
      es: "Quizás lo sagrado no está lejos. Quizás está aquí mismo — en cómo vemos, cómo prestamos atención, cómo honramos los momentos ordinarios. Estos artistas encontraron significado en lo cotidiano. Quizás nosotros también podemos.",
      he: "אולי הקדוש לא רחוק. אולי הוא ממש כאן — באיך שאנחנו רואים, באיך שאנחנו שמים לב, באיך שאנחנו מכבדים את הרגעים הרגילים. האמנים האלה מצאו משמעות ביומיומי. אולי גם אנחנו יכולים.",
    },
  },
  {
    id: "time-memory",
    name: {
      en: "Time and Memory",
      es: "Tiempo y Memoria",
      he: "זמן וזיכרון",
    },
    centralQuestion: {
      en: "How do we hold onto what passes?",
      es: "¿Cómo nos aferramos a lo que pasa?",
      he: "איך אנחנו מחזיקים במה שחולף?",
    },
    relevance: {
      en: "Art is humanity's fight against forgetting.",
      es: "El arte es la lucha de la humanidad contra el olvido.",
      he: "אמנות היא המאבק של האנושות נגד השכחה.",
    },
    keywords: ["time", "memory", "past", "history", "legacy", "moment", "eternal", "fleeting", "death", "life", "age", "youth", "change"],
    openingHook: {
      en: "Everything passes. Everyone dies. Art is our desperate, beautiful attempt to make something last. Today, we're looking at how humans across centuries have tried to freeze time — and what they've preserved.",
      es: "Todo pasa. Todos mueren. El arte es nuestro intento desesperado y hermoso de hacer que algo perdure. Hoy, miramos cómo los humanos a través de los siglos han intentado congelar el tiempo — y qué han preservado.",
      he: "הכל חולף. כולם מתים. אמנות היא הניסיון הנואש והיפה שלנו לגרום למשהו להימשך. היום, אנחנו מסתכלים על איך בני אדם לאורך מאות שנים ניסו להקפיא את הזמן — ומה הם שמרו.",
    },
    closingReflection: {
      en: "These works survived. The hands that made them are gone, but something remains. Art is a form of memory — not just of facts, but of feelings. What will we leave behind? What deserves to last?",
      es: "Estas obras sobrevivieron. Las manos que las hicieron ya no están, pero algo permanece. El arte es una forma de memoria — no solo de hechos, sino de sentimientos. ¿Qué dejaremos atrás? ¿Qué merece perdurar?",
      he: "היצירות האלה שרדו. הידיים שיצרו אותן נעלמו, אבל משהו נשאר. אמנות היא צורה של זיכרון — לא רק של עובדות, אלא של רגשות. מה נשאיר אחרינו? מה ראוי להימשך?",
    },
  },
];

// =============================================================================
// NARRATIVE PHASE HELPERS
// =============================================================================

/**
 * Determine narrative phase based on position in tour
 */
export function determineNarrativePhase(
  stopIndex: number,
  totalStops: number
): NarrativePhase {
  const progress = stopIndex / totalStops;
  
  if (progress < 0.15) return "orientation";
  if (progress < 0.50) return "rising";
  if (progress < 0.75) return "climax";
  return "reflection";
}

/**
 * Get the emotional tone appropriate for a narrative phase
 */
export function getPhaseEmotionalTone(phase: NarrativePhase): EmotionalTone {
  switch (phase) {
    case "orientation":
      return "curiosity"; // Welcoming, inviting
    case "rising":
      return "wonder"; // Building interest
    case "climax":
      return "admiration"; // Peak emotional engagement
    case "reflection":
      return "reverence"; // Thoughtful, meaningful
  }
}

/**
 * Get phase-appropriate narration style guidance
 */
export function getPhaseGuidance(phase: NarrativePhase, language: Language): {
  pacing: string;
  depth: string;
  transitionStyle: string;
} {
  const guidance: Record<NarrativePhase, Record<Language, { pacing: string; depth: string; transitionStyle: string }>> = {
    orientation: {
      en: {
        pacing: "Gentle, welcoming. Don't overwhelm. Build comfort.",
        depth: "Light on facts. Focus on feeling at home, setting expectations.",
        transitionStyle: "Inviting: 'Let me show you something...' 'Ready for our first stop?'",
      },
      es: {
        pacing: "Suave, acogedor. No abrumes. Crea comodidad.",
        depth: "Ligero en hechos. Enfócate en sentirse en casa, establecer expectativas.",
        transitionStyle: "Invitador: 'Déjame mostrarte algo...' '¿Listo para nuestra primera parada?'",
      },
      he: {
        pacing: "עדין, מזמין. אל תציף. בנה נוחות.",
        depth: "קל על עובדות. התמקד בהרגשה של בית, קביעת ציפיות.",
        transitionStyle: "מזמין: 'תן לי להראות לך משהו...' 'מוכן לתחנה הראשונה שלנו?'",
      },
    },
    rising: {
      en: {
        pacing: "Building momentum. Introduce complexity gradually.",
        depth: "Richer details. Start asking questions, raising tensions.",
        transitionStyle: "Connecting: 'Now that you've seen this, consider...' 'This leads us to something unexpected...'",
      },
      es: {
        pacing: "Creando impulso. Introduce complejidad gradualmente.",
        depth: "Detalles más ricos. Comienza a hacer preguntas, crear tensiones.",
        transitionStyle: "Conectando: 'Ahora que has visto esto, considera...' 'Esto nos lleva a algo inesperado...'",
      },
      he: {
        pacing: "בונה מומנטום. הציג מורכבות בהדרגה.",
        depth: "פרטים עשירים יותר. התחל לשאול שאלות, להעלות מתחים.",
        transitionStyle: "מחבר: 'עכשיו שראית את זה, שקול...' 'זה מוביל אותנו למשהו בלתי צפוי...'",
      },
    },
    climax: {
      en: {
        pacing: "Full attention. This is the moment everything has built toward.",
        depth: "Maximum engagement. The richest story, the deepest observation.",
        transitionStyle: "Dramatic: 'This is the heart of our journey...' 'Everything we've seen leads here...'",
      },
      es: {
        pacing: "Atención completa. Este es el momento hacia el que todo ha construido.",
        depth: "Máximo compromiso. La historia más rica, la observación más profunda.",
        transitionStyle: "Dramático: 'Este es el corazón de nuestro viaje...' 'Todo lo que hemos visto nos lleva aquí...'",
      },
      he: {
        pacing: "תשומת לב מלאה. זה הרגע שאליו הכל בנה.",
        depth: "מעורבות מקסימלית. הסיפור העשיר ביותר, התצפית העמוקה ביותר.",
        transitionStyle: "דרמטי: 'זה הלב של המסע שלנו...' 'הכל שראינו מוביל לכאן...'",
      },
    },
    reflection: {
      en: {
        pacing: "Slowing down. Make space for feeling and meaning.",
        depth: "Connective. Tie threads together. Find resonance with present life.",
        transitionStyle: "Reflective: 'As we near the end...' 'Looking back at what we've seen...'",
      },
      es: {
        pacing: "Desacelerando. Haz espacio para el sentimiento y el significado.",
        depth: "Conectivo. Ata los hilos. Encuentra resonancia con la vida presente.",
        transitionStyle: "Reflexivo: 'A medida que nos acercamos al final...' 'Mirando hacia atrás lo que hemos visto...'",
      },
      he: {
        pacing: "מאט. תן מקום לרגש ומשמעות.",
        depth: "מחבר. קשור חוטים יחד. מצא הדהוד עם החיים הנוכחיים.",
        transitionStyle: "מהרהר: 'כשאנחנו מתקרבים לסוף...' 'מביט אחורה על מה שראינו...'",
      },
    },
  };
  
  return guidance[phase][language];
}

// =============================================================================
// TRANSITION GENERATORS
// =============================================================================

/**
 * Generate explicit transition between two stops
 */
export function generateTransition(
  fromStop: NarrativeStop | null,
  toStop: NarrativeStop,
  theme: TourTheme,
  language: Language
): string {
  // First stop - no transition from
  if (!fromStop) {
    return generateOpeningTransition(toStop, theme, language);
  }
  
  // Based on phase progression
  const phaseChange = `${fromStop.phase}->${toStop.phase}`;
  
  const transitions = getTransitionTemplates(language);
  
  switch (phaseChange) {
    case "orientation->rising":
      return selectRandom(transitions.orientationToRising)
        .replace("{previous}", fromStop.exhibit.title)
        .replace("{next}", toStop.exhibit.title)
        .replace("{theme}", theme.name[language]);
        
    case "rising->rising":
      return selectRandom(transitions.risingToRising)
        .replace("{previous}", fromStop.exhibit.title)
        .replace("{next}", toStop.exhibit.title);
        
    case "rising->climax":
      return selectRandom(transitions.risingToClimax)
        .replace("{previous}", fromStop.exhibit.title)
        .replace("{next}", toStop.exhibit.title);
        
    case "climax->reflection":
      return selectRandom(transitions.climaxToReflection)
        .replace("{previous}", fromStop.exhibit.title)
        .replace("{next}", toStop.exhibit.title);
        
    case "reflection->reflection":
      return selectRandom(transitions.reflectionToReflection)
        .replace("{previous}", fromStop.exhibit.title)
        .replace("{next}", toStop.exhibit.title);
        
    default:
      return selectRandom(transitions.generic)
        .replace("{previous}", fromStop.exhibit.title)
        .replace("{next}", toStop.exhibit.title);
  }
}

function generateOpeningTransition(
  firstStop: NarrativeStop,
  theme: TourTheme,
  language: Language
): string {
  const templates: Record<Language, string[]> = {
    en: [
      `Let's begin. Our first stop, {title}, sets the stage for everything that follows.`,
      `Here we go. {title} is where our journey through {theme} begins.`,
      `Ready? {title} is our entry point into this story.`,
    ],
    es: [
      `Comencemos. Nuestra primera parada, {title}, prepara el escenario para todo lo que sigue.`,
      `Aquí vamos. {title} es donde comienza nuestro viaje a través de {theme}.`,
      `¿Listos? {title} es nuestro punto de entrada a esta historia.`,
    ],
    he: [
      `בואו נתחיל. התחנה הראשונה שלנו, {title}, מכינה את הבמה לכל מה שבא אחריה.`,
      `הנה אנחנו יוצאים. {title} הוא המקום שבו מתחיל המסע שלנו דרך {theme}.`,
      `מוכנים? {title} הוא נקודת הכניסה שלנו לסיפור הזה.`,
    ],
  };
  
  return selectRandom(templates[language])
    .replace("{title}", firstStop.exhibit.title)
    .replace("{theme}", theme.name[language]);
}

function getTransitionTemplates(language: Language): Record<string, string[]> {
  const templates: Record<Language, Record<string, string[]>> = {
    en: {
      orientationToRising: [
        "Now that we've found our footing with {previous}, let's go deeper. {next} takes our theme further.",
        "Good. You're oriented now. {next} is where things start to get interesting.",
        "With {previous} in mind, follow me to {next}. The story is just beginning.",
      ],
      risingToRising: [
        "Building on what we just saw... {next} adds another layer.",
        "Hold that thought from {previous}. {next} complicates it — in the best way.",
        "The plot thickens. {next} is where questions multiply.",
      ],
      risingToClimax: [
        "Everything we've seen has been leading here. {next} is the heart of our tour.",
        "This is the moment. After {previous}, we arrive at {next} — the peak of our journey.",
        "Ready? {next} is what this whole tour has been building toward.",
      ],
      climaxToReflection: [
        "We've seen the summit. Now, with {next}, we begin to reflect.",
        "After the intensity of {previous}, {next} offers us space to breathe and think.",
        "The peak is behind us. {next} is where we start making sense of what we've experienced.",
      ],
      reflectionToReflection: [
        "As we near the end... {next} connects what we've seen to what it means.",
        "One more perspective before we close. {next} ties things together.",
        "Almost there. {next} is our final piece of the puzzle.",
      ],
      generic: [
        "From {previous}, we move to {next}. Notice how they speak to each other.",
        "Our journey continues. {next} awaits.",
        "{previous} behind us, {next} ahead. The thread continues.",
      ],
    },
    es: {
      orientationToRising: [
        "Ahora que hemos encontrado nuestro equilibrio con {previous}, profundicemos. {next} lleva nuestro tema más lejos.",
        "Bien. Ya estás orientado. {next} es donde las cosas comienzan a ponerse interesantes.",
      ],
      risingToRising: [
        "Construyendo sobre lo que acabamos de ver... {next} agrega otra capa.",
        "Mantén ese pensamiento de {previous}. {next} lo complica — de la mejor manera.",
      ],
      risingToClimax: [
        "Todo lo que hemos visto nos ha llevado aquí. {next} es el corazón de nuestro tour.",
        "Este es el momento. Después de {previous}, llegamos a {next} — el pico de nuestro viaje.",
      ],
      climaxToReflection: [
        "Hemos visto la cumbre. Ahora, con {next}, comenzamos a reflexionar.",
        "Después de la intensidad de {previous}, {next} nos ofrece espacio para respirar y pensar.",
      ],
      reflectionToReflection: [
        "A medida que nos acercamos al final... {next} conecta lo que hemos visto con lo que significa.",
        "Una perspectiva más antes de cerrar. {next} une las cosas.",
      ],
      generic: [
        "De {previous}, nos movemos a {next}. Nota cómo se hablan entre sí.",
        "Nuestro viaje continúa. {next} nos espera.",
      ],
    },
    he: {
      orientationToRising: [
        "עכשיו שמצאנו את הדריסה שלנו עם {previous}, בואו נלך עמוק יותר. {next} לוקח את הנושא שלנו הלאה.",
        "טוב. אתה ממוקם עכשיו. {next} הוא המקום שבו הדברים מתחילים להיות מעניינים.",
      ],
      risingToRising: [
        "בונה על מה שראינו עכשיו... {next} מוסיף שכבה נוספת.",
        "תחזיק את המחשבה הזו מ{previous}. {next} מסבך אותה — בדרך הטובה ביותר.",
      ],
      risingToClimax: [
        "הכל שראינו הוביל לכאן. {next} הוא הלב של הסיור שלנו.",
        "זה הרגע. אחרי {previous}, אנחנו מגיעים ל{next} — הפסגה של המסע שלנו.",
      ],
      climaxToReflection: [
        "ראינו את הפסגה. עכשיו, עם {next}, אנחנו מתחילים להרהר.",
        "אחרי העוצמה של {previous}, {next} מציע לנו מקום לנשום ולחשוב.",
      ],
      reflectionToReflection: [
        "כשאנחנו מתקרבים לסוף... {next} מחבר את מה שראינו למה שזה אומר.",
        "עוד פרספקטיבה לפני שנסגור. {next} קושר את הדברים יחד.",
      ],
      generic: [
        "מ{previous}, אנחנו עוברים ל{next}. שים לב איך הם מדברים אחד עם השני.",
        "המסע שלנו ממשיך. {next} מחכה.",
      ],
    },
  };
  
  return templates[language];
}

// =============================================================================
// THEME SELECTION
// =============================================================================

/**
 * Select the best theme for a set of exhibits
 * Returns a single theme that fits best
 */
export function selectBestTheme(
  exhibits: ExhibitCandidate[],
  preferredThemeId?: string
): TourTheme {
  // If preferred theme is specified and valid, use it
  if (preferredThemeId) {
    const preferred = NARRATIVE_THEMES.find(t => t.id === preferredThemeId);
    if (preferred) return preferred;
  }
  
  // Score each theme against the exhibits
  const scores = NARRATIVE_THEMES.map(theme => {
    let score = 0;
    
    for (const exhibit of exhibits) {
      const text = `${exhibit.title} ${exhibit.description} ${exhibit.tags?.join(" ") || ""}`.toLowerCase();
      
      for (const keyword of theme.keywords) {
        if (text.includes(keyword.toLowerCase())) {
          score += 1;
        }
      }
    }
    
    return { theme, score };
  });
  
  // Sort by score and return the best
  scores.sort((a, b) => b.score - a.score);
  
  // Return top theme, or default if no good matches
  return scores[0]?.theme || NARRATIVE_THEMES[0];
}

/**
 * Score how well an exhibit fits a theme
 */
export function scoreExhibitForTheme(
  exhibit: ExhibitCandidate,
  theme: TourTheme
): number {
  const text = `${exhibit.title} ${exhibit.description} ${exhibit.tags?.join(" ") || ""}`.toLowerCase();
  
  let score = 0;
  for (const keyword of theme.keywords) {
    if (text.includes(keyword.toLowerCase())) {
      score += 1;
    }
  }
  
  // Normalize to 0-1
  return Math.min(score / 5, 1);
}

// =============================================================================
// NARRATIVE TOUR BUILDER
// =============================================================================

/**
 * Build a narrative-first tour from a set of exhibits
 * 
 * This is the main entry point for creating story-driven tours
 */
export function buildNarrativeFirstTour(
  exhibits: ExhibitCandidate[],
  options: {
    language: Language;
    targetStops?: number;
    preferredThemeId?: string;
    durationMinutes?: number;
  }
): NarrativeTour {
  const { 
    language, 
    targetStops = 8, 
    preferredThemeId,
    durationMinutes = 60 
  } = options;
  
  // 1. Select ONE theme for the entire tour
  const theme = selectBestTheme(exhibits, preferredThemeId);
  
  // 2. Score and select exhibits that fit the theme
  const scoredExhibits = exhibits.map(exhibit => ({
    exhibit,
    thematicScore: scoreExhibitForTheme(exhibit, theme),
  }));
  
  // Sort by thematic fit
  scoredExhibits.sort((a, b) => b.thematicScore - a.thematicScore);
  
  // Take top N for the tour
  const selectedExhibits = scoredExhibits
    .slice(0, targetStops)
    .map(s => s.exhibit);
  
  // 3. Build stops with narrative phases
  const stops: NarrativeStop[] = selectedExhibits.map((exhibit, index) => {
    const phase = determineNarrativePhase(index, selectedExhibits.length);
    const emotionalTone = getPhaseEmotionalTone(phase);
    
    // Determine narrative role based on phase
    const narrativeRole = getNarrativeRole(exhibit, phase, theme, language);
    
    // Add conflict at appropriate point (typically in rising or climax)
    const conflict = shouldHaveConflict(index, selectedExhibits.length) 
      ? generateConflict(exhibit, theme, language)
      : undefined;
    
    return {
      exhibit,
      phase,
      order: index + 1,
      narrativeRole,
      emotionalTone,
      conflict,
    };
  });
  
  // 4. Generate explicit transitions between stops
  for (let i = 0; i < stops.length; i++) {
    const prevStop = i > 0 ? stops[i - 1] : null;
    const currStop = stops[i];
    const nextStop = i < stops.length - 1 ? stops[i + 1] : null;
    
    // Transition FROM previous stop
    currStop.transitionFrom = generateTransition(prevStop, currStop, theme, language);
    
    // Transition TO next stop (if not last)
    if (nextStop) {
      currStop.transitionTo = generateForwardTransition(currStop, nextStop, theme, language);
    }
  }
  
  // 5. Calculate duration
  const avgTimePerStop = durationMinutes / stops.length;
  const estimatedDurationMin = Math.round(avgTimePerStop * stops.length);
  
  // 6. Build complete tour
  return {
    theme,
    stops,
    opening: {
      hook: theme.openingHook[language],
      promise: generatePromise(theme, stops.length, language),
      themeIntroduction: theme.centralQuestion[language],
    },
    closing: {
      reflection: theme.closingReflection[language],
      presentDayConnection: theme.relevance[language],
      humanThankYou: generateThankYou(language),
    },
    estimatedDurationMin,
  };
}

// =============================================================================
// HELPER FUNCTIONS
// =============================================================================

function selectRandom<T>(array: T[]): T {
  return array[Math.floor(Math.random() * array.length)];
}

function getNarrativeRole(
  exhibit: ExhibitCandidate,
  phase: NarrativePhase,
  theme: TourTheme,
  language: Language
): string {
  const roles: Record<NarrativePhase, Record<Language, string>> = {
    orientation: {
      en: `Introduces visitors to ${theme.name.en} through an accessible entry point`,
      es: `Presenta a los visitantes ${theme.name.es} a través de un punto de entrada accesible`,
      he: `מציג למבקרים את ${theme.name.he} דרך נקודת כניסה נגישה`,
    },
    rising: {
      en: `Builds complexity and raises questions about ${theme.name.en}`,
      es: `Construye complejidad y plantea preguntas sobre ${theme.name.es}`,
      he: `בונה מורכבות ומעלה שאלות על ${theme.name.he}`,
    },
    climax: {
      en: `The peak experience — ${theme.name.en} at its most powerful`,
      es: `La experiencia cumbre — ${theme.name.es} en su máxima expresión`,
      he: `חוויית השיא — ${theme.name.he} בעוצמתו המלאה`,
    },
    reflection: {
      en: `Connects ${theme.name.en} to present-day meaning and personal relevance`,
      es: `Conecta ${theme.name.es} con el significado actual y la relevancia personal`,
      he: `מחבר את ${theme.name.he} למשמעות של ימינו ולרלוונטיות אישית`,
    },
  };
  
  return roles[phase][language];
}

function shouldHaveConflict(stopIndex: number, totalStops: number): boolean {
  const progress = stopIndex / totalStops;
  // Add conflict in rising action or at climax
  return progress >= 0.3 && progress <= 0.7 && Math.random() > 0.5;
}

function generateConflict(
  exhibit: ExhibitCandidate,
  theme: TourTheme,
  language: Language
): TourConflict {
  const conflictTypes: ConflictType[] = ["moral", "cultural", "historical", "technological"];
  const type = selectRandom(conflictTypes);
  
  const templates: Record<Language, { narration: string; uncertainty: string }> = {
    en: {
      narration: `Looking at ${exhibit.title}, we encounter a tension that speaks to ${theme.name.en}: the competing claims about meaning, value, and who decides.`,
      uncertainty: "Scholars still argue about this. We don't always know the full story — and maybe that's the point. Art doesn't give us answers; it gives us better questions.",
    },
    es: {
      narration: `Al mirar ${exhibit.title}, encontramos una tensión que habla de ${theme.name.es}: las afirmaciones en competencia sobre significado, valor y quién decide.`,
      uncertainty: "Los académicos todavía discuten sobre esto. No siempre sabemos la historia completa — y tal vez ese sea el punto. El arte no nos da respuestas; nos da mejores preguntas.",
    },
    he: {
      narration: `כשמסתכלים על ${exhibit.title}, אנחנו פוגשים מתח שמדבר על ${theme.name.he}: הטענות המתחרות על משמעות, ערך, ומי מחליט.`,
      uncertainty: "חוקרים עדיין מתווכחים על זה. אנחנו לא תמיד יודעים את כל הסיפור — ואולי זו הנקודה. אמנות לא נותנת לנו תשובות; היא נותנת לנו שאלות טובות יותר.",
    },
  };
  
  return {
    type,
    label: `The ${type} dimension of ${exhibit.title}`,
    narration: templates[language].narration,
    uncertaintyAcknowledgment: templates[language].uncertainty,
    stopId: exhibit.id,
  };
}

function generateForwardTransition(
  current: NarrativeStop,
  next: NarrativeStop,
  theme: TourTheme,
  language: Language
): string {
  const templates: Record<Language, string[]> = {
    en: [
      `But there's more to see. {next} takes this further...`,
      `Hold that thought. What comes next will shift your perspective.`,
      `Ready for what's next? {next} awaits.`,
    ],
    es: [
      `Pero hay más que ver. {next} lleva esto más lejos...`,
      `Mantén ese pensamiento. Lo que viene a continuación cambiará tu perspectiva.`,
      `¿Listo para lo que sigue? {next} te espera.`,
    ],
    he: [
      `אבל יש עוד לראות. {next} לוקח את זה הלאה...`,
      `תחזיק את המחשבה הזו. מה שבא אחר כך ישנה את הפרספקטיבה שלך.`,
      `מוכן למה שבא? {next} מחכה.`,
    ],
  };
  
  return selectRandom(templates[language]).replace("{next}", next.exhibit.title);
}

function generatePromise(theme: TourTheme, stopCount: number, language: Language): string {
  const templates: Record<Language, string> = {
    en: `Over the next ${stopCount} stops, we'll explore ${theme.name.en} — and by the end, you'll see this museum in a whole new way.`,
    es: `Durante las próximas ${stopCount} paradas, exploraremos ${theme.name.es} — y al final, verás este museo de una manera completamente nueva.`,
    he: `במהלך ${stopCount} התחנות הבאות, נחקור את ${theme.name.he} — ובסוף, תראה את המוזיאון הזה באופן חדש לגמרי.`,
  };
  
  return templates[language];
}

function generateThankYou(language: Language): string {
  const templates: Record<Language, string[]> = {
    en: [
      "Thank you for walking with me today. These works will be here waiting — but you'll see them differently next time.",
      "It's been a pleasure being your guide. Take your time on the way out. Let it settle.",
      "Thank you for your attention, your curiosity, and your time. Safe travels, wherever you're headed next.",
    ],
    es: [
      "Gracias por caminar conmigo hoy. Estas obras estarán aquí esperando — pero las verás diferente la próxima vez.",
      "Ha sido un placer ser tu guía. Tómate tu tiempo al salir. Deja que se asiente.",
      "Gracias por tu atención, tu curiosidad y tu tiempo. Buen viaje, dondequiera que vayas después.",
    ],
    he: [
      "תודה שהלכת איתי היום. היצירות האלה יהיו כאן וימתינו — אבל תראה אותן אחרת בפעם הבאה.",
      "היה לי עונג להיות המדריך שלך. קח את הזמן שלך בדרך החוצה. תן לזה לשקוע.",
      "תודה על תשומת הלב שלך, הסקרנות שלך, והזמן שלך. נסיעה טובה, לאן שלא תלך אחר כך.",
    ],
  };
  
  return selectRandom(templates[language]);
}

// =============================================================================
// EXPORTS
// =============================================================================

export {
  buildNarrativeFirstTour as default,
};
