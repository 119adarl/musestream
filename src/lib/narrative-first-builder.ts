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

import type { Language, FullLanguageRecord } from "./i18n/languages";
import { langRecord, getLocalizedTemplate, langRecordMap } from "./i18n/languages";
import type { VisitPlanStop, TourConflict, ConflictType, EmotionalTone, NarrativeRole, StopThreadLink, CuriositySetup, SensoryCue, EmotionalIntent, GuideAside, AgencyMoment, RhythmProfile, GuidePresenceMoment, HiddenDetailMoment, ContrastStop, MemoryAnchor, SilenceMoment, ExistentialContext, TemporalModulation, StopPersonalization, NegativeGuidance, GuideVulnerability, VisitorMirroring, TourActNumber, GuideMemoryReference, MicroStory, InflectionMoment, SpatialNarrative, AttentionReset, GuideConfidence, TemporalImmediacy, ImaginationPrompt, CognitiveLoadProfile } from "@/types/tour";
import { NARRATIVE_ROLE_LABELS, validateNarrativeRoles } from "@/types/tour";
import type { VisitorPathProfile } from "./path-personalization";
import { scoreExhibitForProfile, compressPathForTimeBudget, isDeepStop } from "./path-personalization";
import { detectDecisionSignals, type DecisionLanguageResult } from "./guide-decision-language";
import { planMasterpieceApproaches, applyMasterpieceApproaches } from "./masterpiece-approach";
import { generateJourneyClosing, type JourneyClosing } from "./journey-closing";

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
  name: FullLanguageRecord<string>;
  /** The central question this theme explores */
  centralQuestion: FullLanguageRecord<string>;
  /** Why this theme matters to visitors today */
  relevance: FullLanguageRecord<string>;
  /** Keywords that help identify exhibits that fit this theme */
  keywords: string[];
  /** Opening hook to introduce the theme */
  openingHook: FullLanguageRecord<string>;
  /** Closing reflection that ties everything together */
  closingReflection: FullLanguageRecord<string>;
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
  /** The museum-data section ID this exhibit belongs to (for walking-path ordering) */
  sectionId?: string;
  tags?: string[];
  imageUrl?: string;
  /** How well this exhibit fits the theme (0-1) */
  thematicScore?: number;
  /** Suggested narrative phase for this exhibit */
  suggestedPhase?: NarrativePhase;
  /** If true, this is the museum entrance / first gallery — tours MUST start here */
  isEntrance?: boolean;
  /** If true, this is a world-famous piece that must be EARNED (never first stop) */
  isFamous?: boolean;
  /** Walking order of this exhibit's section (lower = closer to entrance) */
  walkingOrder?: number;
  /** Period/era of the work */
  period?: string;
  /** Culture/origin */
  culture?: string;
  /** Medium of the work */
  medium?: string;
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
  /** Typed narrative purpose of this stop in the tour arc */
  narrativeRole: NarrativeRole;
  /** Human-readable explanation of the role */
  narrativeRoleExplanation: string;
  /** Transition FROM the previous stop (how we got here) */
  transitionFrom?: string;
  /** Transition TO the next stop (where we're going) */
  transitionTo?: string;
  /** The emotional tone for this stop */
  emotionalTone: EmotionalTone;
  /** Conflict or tension at this stop (if any) */
  conflict?: TourConflict;
  /**
   * If true, this is a WARM-UP stop (typically stops 2–3).
   * Warm-up stops are small, curious, inviting pieces that introduce
   * the time period, the people, and the mindset of the museum.
   * They must NOT be famous works.
   */
  isWarmUp?: boolean;
  /** Guidance for spoken-content generation on warm-up stops */
  warmUpGuidance?: WarmUpGuidance;
  /**
   * BACK-REFERENCE: an explicit spoken line explaining how THIS stop
   * builds on or contrasts with the PREVIOUS stop. Every stop after
   * the first MUST have one. The tour is a continuous conversation,
   * not a series of isolated explanations.
   *
   * Examples:
   *  - "We just saw power expressed through a royal portrait. Now look
   *     at this — power expressed through architecture."
   *  - "The last piece was intimate, domestic. This one is the opposite —
   *     monumental, public, designed to overwhelm."
   */
  backReference?: string;
  /**
   * The relationship type detected between this stop and the previous.
   * Used for spoken-content tone calibration.
   */
  backReferenceType?: "builds_on" | "contrasts_with" | "deepens" | "shifts";
  /**
   * Story thread links — connections to recurring thematic threads.
   * Assigned after all stops are planned.
   */
  storyThreadLinks: StopThreadLink[];

  /**
   * Curiosity setup — mystery, question, or tension planted at this stop.
   */
  curiositySetup?: CuriositySetup;

  /**
   * Sensory cue — grounds narration in physical, embodied experience.
   */
  sensoryCue?: SensoryCue;

  /**
   * Emotional intent — the feeling the guide deliberately creates here.
   */
  emotionalIntent?: EmotionalIntent;

  /**
   * Optional human aside (≤ 2 sentences, 20–30% of stops).
   */
  guideAside?: GuideAside;

  /**
   * Optional agency moment — visitor choice point (≥ 2 per tour).
   */
  agencyMoment?: AgencyMoment;

  /**
   * Rhythm profile — quick-hit, standard, or immersive.
   */
  rhythmProfile?: RhythmProfile;

  /**
   * Optional embodied presence moment.
   */
  guidePresenceMoment?: GuidePresenceMoment;

  /**
   * Optional hidden detail — things most visitors miss.
   */
  hiddenDetailMoment?: HiddenDetailMoment;

  /**
   * Optional contrast stop — less-famous piece paired with a famous one.
   */
  contrastStop?: ContrastStop;

  /**
   * REQUIRED: A vivid metaphor or image simple enough to recall days later.
   */
  memoryAnchor?: MemoryAnchor;

  /**
   * Optional intentional silence — a purposeful 1-2 s pause placed before
   * emotional peaks or realizations.
   */
  silenceMoment?: SilenceMoment;

  /**
   * Existential framing — why this was made, why here, why then, why it
   * still matters.  At least one answered per stop.
   */
  existentialContext?: ExistentialContext;

  /**
   * Temporal modulation — compress centuries, stretch a second, juxtapose eras.
   */
  temporalModulation?: TemporalModulation;

  /**
   * Implicit personalization — pre-computed adaptation directives.
   */
  personalization?: StopPersonalization;

  /**
   * Optional counterintuitive viewing guidance — what NOT to focus on.
   */
  negativeGuidance?: NegativeGuidance;

  /**
   * Optional: once per tour, the guide admits uncertainty or debate.
   */
  guideVulnerability?: GuideVulnerability;

  /**
   * Subtle narration adaptation mirroring the visitor's situation.
   */
  visitorMirroring?: VisitorMirroring;

  /**
   * Optional inflection moment — a historical turning point revealed after the fact.
   */
  inflectionMoment?: InflectionMoment;

  /**
   * Optional object-centered micro story with beginning, tension, resolution.
   */
  microStory?: MicroStory;

  /**
   * Optional intra-tour memory callback — subtle reference to earlier moment.
   */
  guideMemoryReference?: GuideMemoryReference;

  /**
   * Spatial narrative — how the physical space participates in the story.
   */
  spatialNarrative?: SpatialNarrative;

  /**
   * Optional attention reset — cognitive breathing room after a dense stop.
   */
  attentionReset?: AttentionReset;

  /**
   * Calibrated guide confidence — how certain the guide sounds.
   */
  guideConfidence?: GuideConfidence;

  /**
   * Optional present-moment framing connecting exhibit, now, and visitor.
   */
  temporalImmediacy?: TemporalImmediacy;

  /**
   * Optional imagination prompt — brief invitation to imagine.
   */
  imaginationPrompt?: ImaginationPrompt;

  /**
   * Cognitive load profile — concept density and prescribed adjustments.
   */
  cognitiveLoadProfile?: CognitiveLoadProfile;

  /**
   * Which act of the three-act structure this stop belongs to.
   */
  tourAct?: TourActNumber;

  /**
   * If true, this is a "deep" stop — full narration, extended time.
   * If false, it's a "brief" stop — 1-2 sentences, keep moving.
   * Determined by the visitor's engagement style and path profile.
   */
  isDeepStop?: boolean;
  /**
   * The visitor's affinity score for this exhibit (from path personalization).
   * Higher = the visitor's declared interests strongly match this exhibit.
   * Null/undefined = no personalization applied.
   */
  profileScore?: number;
  /**
   * DECISION LANGUAGE: a spoken line where the guide explains WHY they
   * chose this particular route — e.g., skipping a gallery, taking a
   * detour, choosing this piece over a famous alternative.
   * Makes the guide sound like a person making judgment calls.
   */
  decisionLanguage?: string;
  /** Where the decision language should be placed relative to the transition */
  decisionPlacement?: "before_walking" | "during_walking" | "before_arrival";

  // ═══════════════════════════════════════════════════════════════════════════
  // MASTERPIECE APPROACH — fields set by applyMasterpieceApproaches()
  // Famous works should feel like CLIMAXES, not checklist items.
  // ═══════════════════════════════════════════════════════════════════════════

  /**
   * FORESHADOW: a spoken line injected at this stop to subtly
   * hint at a masterpiece that's 2 stops away. Plants a thematic seed.
   */
  masterpieceForeshadow?: string;
  /** Where to inject the foreshadow in this stop's script */
  masterpieceForeshadowPlacement?: "transition_to" | "context_close" | "during_walking";

  /**
   * ANTICIPATION BEAT: a spoken line injected at this stop to openly
   * build excitement for the masterpiece that's 1 stop away.
   */
  masterpieceAnticipation?: string;
  /** Where to inject the anticipation in this stop's script */
  masterpieceAnticipationPlacement?: "transition_to" | "context_close";

  /**
   * CLIMAX ARRIVAL: special arrival text for this stop IF it IS the masterpiece.
   * The guide slows down, creates a moment, lets it land.
   */
  masterpieceClimaxArrival?: string;
  /** A pause/silence cue before the big reveal */
  masterpieceClimaxPause?: string;
  /**
   * PRESENT-DAY RESONANCE: why this masterpiece matters NOW, not just historically.
   * Only set on the masterpiece stop itself.
   */
  masterpieceResonance?: string;
  /** If true, this stop IS a masterpiece climax — the guide should slow down and create a moment */
  isMasterpieceClimax?: boolean;
}

// =============================================================================
// NARRATIVE SPINE
// =============================================================================
// The spine is the STORY CONTRACT generated BEFORE any stops are selected.
// Every stop must serve the spine. If it doesn't, it's excluded.
//
// The spine defines:
//   1. CENTRAL THEME   — the single idea threading every stop
//   2. EMOTIONAL ARC   — the feeling-journey from start to finish
//   3. INTELLECTUAL ARC — the idea-journey: what the visitor learns step by step
//   4. ENDING INSIGHT   — the single takeaway the visitor carries home
// =============================================================================

/**
 * One beat in the emotional arc — what the visitor should FEEL at this phase.
 */
export interface EmotionalBeat {
  phase: NarrativePhase;
  /** The target emotion at this phase */
  feeling: string;
  /** Why this feeling matters at this point in the tour */
  purpose: string;
  /** Keywords that signal an exhibit can evoke this feeling */
  keywords: string[];
}

/**
 * One step in the intellectual arc — what the visitor should UNDERSTAND.
 */
export interface IntellectualStep {
  phase: NarrativePhase;
  /** The idea or question introduced at this phase */
  idea: string;
  /** What the visitor should take from this step */
  insight: string;
  /** Keywords that signal an exhibit can deliver this idea */
  keywords: string[];
}

/**
 * The narrative spine — the story contract for the entire tour.
 * Generated BEFORE stops are chosen. Stops are then selected
 * to serve this spine, and excluded if they don't.
 */
export interface NarrativeSpine {
  /** The single theme for the tour */
  theme: TourTheme;
  /** Emotional arc — 4 beats, one per phase */
  emotionalArc: EmotionalBeat[];
  /** Intellectual arc — 4 steps, one per phase */
  intellectualArc: IntellectualStep[];
  /** The single insight the visitor should carry home */
  endingInsight: FullLanguageRecord<string>;
  /** Minimum spine-relevance score (0-1) for a stop to be included */
  minRelevance: number;
}

/**
 * A complete narrative-first tour
 */
export interface NarrativeTour {
  /** The single theme threading through this tour */
  theme: TourTheme;
  /** The narrative spine — the story contract stops were selected to serve */
  spine: NarrativeSpine;
  /** Ordered stops following the narrative arc */
  stops: NarrativeStop[];
  /** 2-3 recurring thematic threads woven across the tour */
  threads: StoryThread[];
  /** Spoken closing text that weaves all threads together */
  threadClosing: string;
  /** The opening narration (before first stop) */
  opening: {
    hook: string;
    promise: string;
    themeIntroduction: string;
  };
  /** The closing narration (after last stop) — LEGACY fields */
  closing: {
    reflection: string;
    presentDayConnection: string;
    humanThankYou: string;
    /** The single insight the visitor carries home */
    endingInsight: string;
  };
  /**
   * JOURNEY-AWARE CLOSING — the new, rich closing that reflects on
   * the specific tour: where we started, how understanding changed,
   * what to carry, where to wander, and farewell.
   */
  journeyClosing: JourneyClosing;
  /** Total estimated duration in minutes */
  estimatedDurationMin: number;
  /**
   * How complete the narrative arc is:
   *   1.0 = full arc (5+ stops: orientation → rising → climax → reflection)
   *   0.6 = shortened arc (4 stops: orientation → rising → climax → reflection compressed)
   *   0.3 = minimal arc (3 stops: orientation → climax → reflection)
   */
  narrativeCompleteness: number;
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
    name: langRecord({
      en: "What It Means to Be Human",
      es: "Lo Que Significa Ser Humano",
      he: "מה זה אומר להיות אנושי",
    }),
    centralQuestion: langRecord({
      en: "What connects us across centuries and cultures?",
      es: "¿Qué nos conecta a través de siglos y culturas?",
      he: "מה מחבר אותנו לאורך מאות שנים ותרבויות?",
    }),
    relevance: langRecord({
      en: "In a world of differences, art shows us what we share.",
      es: "En un mundo de diferencias, el arte nos muestra lo que compartimos.",
      he: "בעולם של הבדלים, האמנות מראה לנו מה משותף לנו.",
    }),
    keywords: ["human", "life", "death", "love", "struggle", "hope", "fear", "joy", "sorrow", "family", "portrait", "figure"],
    openingHook: langRecord({
      en: "Every piece in this museum was made by human hands, for human eyes. Today, we're not just looking at art — we're meeting people who lived, loved, and struggled, just like us. Let me show you what connects us across time.",
      es: "Cada pieza en este museo fue hecha por manos humanas, para ojos humanos. Hoy, no solo miramos arte — conocemos personas que vivieron, amaron y lucharon, como nosotros. Déjame mostrarte lo que nos conecta a través del tiempo.",
      he: "כל יצירה במוזיאון הזה נוצרה בידי אדם, לעיני אדם. היום, אנחנו לא רק מסתכלים על אמנות — אנחנו פוגשים אנשים שחיו, אהבו ונאבקו, בדיוק כמונו. תן לי להראות לך מה מחבר אותנו לאורך הזמן.",
    }),
    closingReflection: langRecord({
      en: "What we've seen today is a mirror. Different eras, different styles, but the same human heart. You'll leave this museum, but these stories — they're part of you now. Thank you for walking with me through the human experience.",
      es: "Lo que hemos visto hoy es un espejo. Diferentes épocas, diferentes estilos, pero el mismo corazón humano. Dejarás este museo, pero estas historias — ahora son parte de ti. Gracias por caminar conmigo a través de la experiencia humana.",
      he: "מה שראינו היום הוא מראה. תקופות שונות, סגנונות שונים, אבל אותו לב אנושי. תעזוב את המוזיאון הזה, אבל הסיפורים האלה — הם חלק ממך עכשיו. תודה שהלכת איתי דרך החוויה האנושית.",
    }),
  },
  {
    id: "power-and-resistance",
    name: langRecord({
      en: "Power and Resistance",
      es: "Poder y Resistencia",
      he: "כוח והתנגדות",
    }),
    centralQuestion: langRecord({
      en: "Who holds power, and who challenges it?",
      es: "¿Quién tiene el poder y quién lo desafía?",
      he: "מי מחזיק בכוח, ומי מאתגר אותו?",
    }),
    relevance: langRecord({
      en: "Art has always been a tool of both authority and rebellion.",
      es: "El arte siempre ha sido una herramienta tanto de autoridad como de rebelión.",
      he: "האמנות תמיד הייתה כלי של סמכות וגם של מרד.",
    }),
    keywords: ["king", "queen", "ruler", "empire", "revolution", "protest", "authority", "freedom", "chains", "crown", "throne", "battle"],
    openingHook: langRecord({
      en: "Every image is a power move. Who gets to be immortalized? Who tells the story? Today, we're reading between the brushstrokes to see the struggle between those who rule and those who resist.",
      es: "Cada imagen es un movimiento de poder. ¿Quién merece ser inmortalizado? ¿Quién cuenta la historia? Hoy, leemos entre las pinceladas para ver la lucha entre quienes gobiernan y quienes resisten.",
      he: "כל תמונה היא מהלך כוח. מי זוכה להיות מונצח? מי מספר את הסיפור? היום, אנחנו קוראים בין משיחות המכחול כדי לראות את המאבק בין השולטים לבין המתנגדים.",
    }),
    closingReflection: langRecord({
      en: "Power is never permanent. What we've seen today is the constant push and pull — empires rise, voices rebel, and art captures it all. The question isn't just historical. It's ours too: whose story gets told, and who decides?",
      es: "El poder nunca es permanente. Lo que hemos visto hoy es el constante tira y afloja — los imperios suben, las voces se rebelan, y el arte lo captura todo. La pregunta no es solo histórica. También es nuestra: ¿qué historia se cuenta y quién decide?",
      he: "כוח לעולם אינו קבוע. מה שראינו היום הוא המשיכה המתמדת — אימפריות עולות, קולות מורדים, והאמנות תופסת הכל. השאלה היא לא רק היסטורית. היא גם שלנו: סיפור של מי מסופר, ומי מחליט?",
    }),
  },
  {
    id: "beauty-and-truth",
    name: langRecord({
      en: "Beauty and Truth",
      es: "Belleza y Verdad",
      he: "יופי ואמת",
    }),
    centralQuestion: langRecord({
      en: "What is beautiful, and can it show us truth?",
      es: "¿Qué es hermoso y puede mostrarnos la verdad?",
      he: "מה יפה, והאם זה יכול להראות לנו אמת?",
    }),
    relevance: langRecord({
      en: "In a world of filters and illusions, we still hunger for authenticity.",
      es: "En un mundo de filtros e ilusiones, todavía anhelamos autenticidad.",
      he: "בעולם של פילטרים ואשליות, אנחנו עדיין רעבים לאותנטיות.",
    }),
    keywords: ["beauty", "aesthetic", "harmony", "light", "color", "truth", "reality", "ideal", "perfect", "sublime", "nature", "form"],
    openingHook: langRecord({
      en: "Beauty stops us. It changes how we breathe. But is it just decoration, or does it show us something real? Today, we're chasing that feeling through the museum — and asking what it reveals.",
      es: "La belleza nos detiene. Cambia cómo respiramos. ¿Pero es solo decoración, o nos muestra algo real? Hoy, perseguimos ese sentimiento a través del museo — y preguntamos qué revela.",
      he: "יופי עוצר אותנו. הוא משנה את הנשימה שלנו. אבל האם זה רק קישוט, או שזה מראה לנו משהו אמיתי? היום, אנחנו רודפים אחרי התחושה הזו במוזיאון — ושואלים מה היא חושפת.",
    }),
    closingReflection: langRecord({
      en: "Beauty isn't escape — it's encounter. What we've seen today made us pause, look closer, feel something shift inside. That's not distraction. That's paying attention. And attention, maybe, is a kind of truth.",
      es: "La belleza no es escape — es encuentro. Lo que hemos visto hoy nos hizo pausar, mirar más cerca, sentir algo cambiar adentro. Eso no es distracción. Es prestar atención. Y la atención, tal vez, es un tipo de verdad.",
      he: "יופי הוא לא בריחה — הוא מפגש. מה שראינו היום גרם לנו לעצור, להסתכל מקרוב, להרגיש משהו זז בפנים. זה לא הסחת דעת. זה תשומת לב. ותשומת לב, אולי, היא סוג של אמת.",
    }),
  },
  {
    id: "innovation-rebellion",
    name: langRecord({
      en: "Breaking the Rules",
      es: "Rompiendo las Reglas",
      he: "שוברים את הכללים",
    }),
    centralQuestion: langRecord({
      en: "What does it take to see the world differently?",
      es: "¿Qué se necesita para ver el mundo diferente?",
      he: "מה נדרש כדי לראות את העולם אחרת?",
    }),
    relevance: langRecord({
      en: "Every innovation was once a risk. Art shows us how change happens.",
      es: "Toda innovación fue alguna vez un riesgo. El arte nos muestra cómo sucede el cambio.",
      he: "כל חידוש היה פעם סיכון. האמנות מראה לנו איך מתרחש שינוי.",
    }),
    keywords: ["modern", "avant-garde", "experiment", "revolution", "break", "new", "radical", "abstract", "change", "technique", "bold"],
    openingHook: langRecord({
      en: "Every rebel was once called crazy. The artists we celebrate today? Many were laughed at, rejected, dismissed. Today, we're following the troublemakers — the ones who saw what others couldn't, and dared anyway.",
      es: "Todo rebelde fue llamado loco alguna vez. ¿Los artistas que celebramos hoy? Muchos fueron ridiculizados, rechazados, descartados. Hoy, seguimos a los alborotadores — los que vieron lo que otros no podían, y se atrevieron de todos modos.",
      he: "כל מורד נקרא פעם משוגע. האמנים שאנחנו חוגגים היום? רבים צחקו עליהם, דחו אותם, פסלו אותם. היום, אנחנו עוקבים אחרי מעוררי הצרות — אלה שראו מה שאחרים לא יכלו, והעזו בכל זאת.",
    }),
    closingReflection: langRecord({
      en: "What felt radical becomes normal. What was rejected becomes revered. The artists we met today remind us: the world doesn't change until someone sees it differently — and has the courage to show us.",
      es: "Lo que se sentía radical se vuelve normal. Lo que fue rechazado se vuelve venerado. Los artistas que conocimos hoy nos recuerdan: el mundo no cambia hasta que alguien lo ve diferente — y tiene el coraje de mostrárnoslo.",
      he: "מה שהרגיש רדיקלי הופך לנורמלי. מה שנדחה הופך למוערך. האמנים שפגשנו היום מזכירים לנו: העולם לא משתנה עד שמישהו רואה אותו אחרת — ויש לו את האומץ להראות לנו.",
    }),
  },
  {
    id: "sacred-profane",
    name: langRecord({
      en: "The Sacred and the Everyday",
      es: "Lo Sagrado y lo Cotidiano",
      he: "הקדוש והיומיומי",
    }),
    centralQuestion: langRecord({
      en: "Where do we find meaning in ordinary life?",
      es: "¿Dónde encontramos significado en la vida ordinaria?",
      he: "איפה אנחנו מוצאים משמעות בחיים הרגילים?",
    }),
    relevance: langRecord({
      en: "In a secular age, we still search for the sacred — even in the mundane.",
      es: "En una era secular, todavía buscamos lo sagrado — incluso en lo mundano.",
      he: "בעידן חילוני, אנחנו עדיין מחפשים את הקדוש — אפילו בשגרתי.",
    }),
    keywords: ["sacred", "divine", "spiritual", "ritual", "daily", "domestic", "ordinary", "simple", "light", "quiet", "moment", "still"],
    openingHook: langRecord({
      en: "Some art reaches for heaven. Some finds holiness in a kitchen, a gesture, a slant of light. Today, we're exploring where the sacred meets the everyday — and why both matter.",
      es: "Algo de arte busca el cielo. Algo encuentra santidad en una cocina, un gesto, un rayo de luz. Hoy, exploramos dónde lo sagrado se encuentra con lo cotidiano — y por qué ambos importan.",
      he: "יש אמנות שמושיטה יד לשמים. יש שמוצאת קדושה במטבח, במחווה, בקרן אור. היום, אנחנו חוקרים איפה הקדוש פוגש את היומיומי — ולמה שניהם חשובים.",
    }),
    closingReflection: langRecord({
      en: "Maybe the sacred isn't far away. Maybe it's right here — in how we see, how we pay attention, how we honor the ordinary moments. These artists found meaning in the everyday. Perhaps we can too.",
      es: "Quizás lo sagrado no está lejos. Quizás está aquí mismo — en cómo vemos, cómo prestamos atención, cómo honramos los momentos ordinarios. Estos artistas encontraron significado en lo cotidiano. Quizás nosotros también podemos.",
      he: "אולי הקדוש לא רחוק. אולי הוא ממש כאן — באיך שאנחנו רואים, באיך שאנחנו שמים לב, באיך שאנחנו מכבדים את הרגעים הרגילים. האמנים האלה מצאו משמעות ביומיומי. אולי גם אנחנו יכולים.",
    }),
  },
  {
    id: "time-memory",
    name: langRecord({
      en: "Time and Memory",
      es: "Tiempo y Memoria",
      he: "זמן וזיכרון",
    }),
    centralQuestion: langRecord({
      en: "How do we hold onto what passes?",
      es: "¿Cómo nos aferramos a lo que pasa?",
      he: "איך אנחנו מחזיקים במה שחולף?",
    }),
    relevance: langRecord({
      en: "Art is humanity's fight against forgetting.",
      es: "El arte es la lucha de la humanidad contra el olvido.",
      he: "אמנות היא המאבק של האנושות נגד השכחה.",
    }),
    keywords: ["time", "memory", "past", "history", "legacy", "moment", "eternal", "fleeting", "death", "life", "age", "youth", "change"],
    openingHook: langRecord({
      en: "Everything passes. Everyone dies. Art is our desperate, beautiful attempt to make something last. Today, we're looking at how humans across centuries have tried to freeze time — and what they've preserved.",
      es: "Todo pasa. Todos mueren. El arte es nuestro intento desesperado y hermoso de hacer que algo perdure. Hoy, miramos cómo los humanos a través de los siglos han intentado congelar el tiempo — y qué han preservado.",
      he: "הכל חולף. כולם מתים. אמנות היא הניסיון הנואש והיפה שלנו לגרום למשהו להימשך. היום, אנחנו מסתכלים על איך בני אדם לאורך מאות שנים ניסו להקפיא את הזמן — ומה הם שמרו.",
    }),
    closingReflection: langRecord({
      en: "These works survived. The hands that made them are gone, but something remains. Art is a form of memory — not just of facts, but of feelings. What will we leave behind? What deserves to last?",
      es: "Estas obras sobrevivieron. Las manos que las hicieron ya no están, pero algo permanece. El arte es una forma de memoria — no solo de hechos, sino de sentimientos. ¿Qué dejaremos atrás? ¿Qué merece perdurar?",
      he: "היצירות האלה שרדו. הידיים שיצרו אותן נעלמו, אבל משהו נשאר. אמנות היא צורה של זיכרון — לא רק של עובדות, אלא של רגשות. מה נשאיר אחרינו? מה ראוי להימשך?",
    }),
  },
];

// =============================================================================
// THEMATIC THREAD LIBRARY
// =============================================================================
// Recurring threads that weave through a tour like motifs in a symphony.
// Each theme gets 2-3 threads selected based on keyword affinity with stops.

import type { StoryThread } from "@/types/tour";

const THREAD_LIBRARY: StoryThread[] = [
  { id: "light", label: "Light & Shadow", description: "How artists used light to reveal truth, hide secrets, or shape mood.", keywords: ["light", "shadow", "glow", "illuminat", "dark", "bright", "contrast", "chiaroscuro", "luminous", "radiant"] },
  { id: "power", label: "Power & Authority", description: "Who holds power, who commissions art, who is erased.", keywords: ["king", "queen", "ruler", "empire", "throne", "crown", "authority", "wealth", "patron", "commision", "status"] },
  { id: "fragility", label: "Human Fragility", description: "The vulnerability of the human body, life, and memory.", keywords: ["fragile", "mortal", "death", "decay", "loss", "vanitas", "skull", "grief", "aging", "transient", "ephemeral", "wound"] },
  { id: "identity", label: "Identity & Self", description: "How people see themselves and present themselves to the world.", keywords: ["portrait", "self", "identity", "face", "mirror", "mask", "persona", "gaze", "reflect", "who"] },
  { id: "nature", label: "Nature & the Sacred", description: "The natural world as source of beauty, danger, and spiritual meaning.", keywords: ["landscape", "garden", "flower", "animal", "tree", "mountain", "water", "sky", "nature", "sacred", "divine"] },
  { id: "time", label: "Time & Memory", description: "How art captures, freezes, and distorts time.", keywords: ["ancient", "century", "memory", "remember", "forget", "eternal", "moment", "past", "future", "history", "ruin", "preserved"] },
  { id: "body", label: "The Human Body", description: "The body as subject, symbol, and site of meaning.", keywords: ["body", "figure", "nude", "gesture", "hand", "face", "muscle", "skin", "posture", "movement", "dance"] },
  { id: "craft", label: "Material & Craft", description: "What things are made of and how making shapes meaning.", keywords: ["bronze", "marble", "canvas", "clay", "gold", "stone", "wood", "technique", "carve", "cast", "weave", "forge"] },
];

/**
 * Select 2-3 threads that best match a set of exhibits and theme.
 */
function selectThreadsForTour(
  exhibits: ExhibitCandidate[],
  theme: TourTheme,
): StoryThread[] {
  const corpus = exhibits
    .map(e => `${e.title} ${e.description} ${(e.tags || []).join(" ")} ${e.period || ""} ${e.culture || ""} ${e.medium || ""}`)
    .join(" ")
    .toLowerCase();

  const scored = THREAD_LIBRARY.map(thread => {
    let hits = 0;
    for (const kw of thread.keywords) {
      const re = new RegExp(kw, "gi");
      const matches = corpus.match(re);
      if (matches) hits += matches.length;
    }
    // Bonus for threads whose keywords overlap with the theme
    const themeOverlap = thread.keywords.filter(kw =>
      theme.keywords.some(tk => tk.includes(kw) || kw.includes(tk))
    ).length;
    return { thread, score: hits + themeOverlap * 3 };
  });

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, 3).filter(s => s.score > 0).map(s => s.thread);
}

/**
 * For each stop, determine which threads it touches and create links.
 * First occurrence of a thread = "introduction", later ones = "callback".
 */
function assignThreadsToStops(
  stops: NarrativeStop[],
  threads: StoryThread[],
): void {
  const introduced = new Map<string, { stopOrder: number; title: string }>();

  for (const stop of stops) {
    const text = `${stop.exhibit.title} ${stop.exhibit.description} ${(stop.exhibit.tags || []).join(" ")} ${stop.exhibit.medium || ""}`.toLowerCase();
    stop.storyThreadLinks = [];

    for (const thread of threads) {
      const matches = thread.keywords.filter(kw => text.includes(kw)).length;
      if (matches === 0) continue;

      const intro = introduced.get(thread.id);
      if (!intro) {
        introduced.set(thread.id, { stopOrder: stop.order, title: stop.exhibit.title });
        stop.storyThreadLinks.push({
          threadId: thread.id,
          type: "introduction",
          connectionNote: `Introduces the "${thread.label}" thread.`,
        });
      } else {
        stop.storyThreadLinks.push({
          threadId: thread.id,
          type: "callback",
          callbackText: `Remember when we talked about ${thread.label.toLowerCase()} at "${intro.title}"? Here it takes a different form.`,
          callbackToStopOrder: intro.stopOrder,
          connectionNote: `Callback to "${thread.label}" first seen at stop ${intro.stopOrder} ("${intro.title}").`,
        });
      }
    }

    // Every stop should reference at least one thread.
    // If none matched naturally, link to the most common thread.
    if (stop.storyThreadLinks.length === 0 && threads.length > 0) {
      const fallback = threads[0];
      const intro = introduced.get(fallback.id);
      if (intro) {
        stop.storyThreadLinks.push({
          threadId: fallback.id,
          type: "callback",
          callbackText: `This connects back to our thread of ${fallback.label.toLowerCase()}.`,
          callbackToStopOrder: intro.stopOrder,
          connectionNote: `Fallback callback to "${fallback.label}" first seen at stop ${intro.stopOrder} ("${intro.title}").`,
        });
      } else {
        introduced.set(fallback.id, { stopOrder: stop.order, title: stop.exhibit.title });
        stop.storyThreadLinks.push({
          threadId: fallback.id,
          type: "introduction",
          connectionNote: `Introduces the "${fallback.label}" thread (fallback: no keyword match).`,
        });
      }
    }
  }
}

/**
 * Generate a closing paragraph that weaves ALL active threads together.
 */
function generateThreadClosing(
  threads: StoryThread[],
  stops: NarrativeStop[],
): string {
  if (threads.length === 0) return "";

  const threadMentions = threads.map(t => {
    const introStop = stops.find(s =>
      s.storyThreadLinks.some(l => l.threadId === t.id && l.type === "introduction")
    );
    return `${t.label.toLowerCase()} (which we first explored at "${introStop?.exhibit.title || "the start"}")`;
  });

  if (threadMentions.length === 1) {
    return `Throughout this tour, one thread kept appearing: ${threadMentions[0]}. It wasn't a coincidence — it's the pulse beneath everything we've seen.`;
  }

  const last = threadMentions.pop()!;
  return `Throughout this tour, several threads kept weaving together: ${threadMentions.join(", ")}, and ${last}. They aren't separate ideas — they're facets of the same human story.`;
}

// =============================================================================
// SPINE GENERATOR
// =============================================================================

/**
 * Build a narrative spine for a given theme.
 *
 * The spine is generated BEFORE any stops are selected.
 * It defines the emotional and intellectual arc the tour must follow,
 * plus the ending insight the visitor carries home.
 */
export function generateSpine(theme: TourTheme, language: Language): NarrativeSpine {
  // Each theme produces a unique emotional + intellectual arc.
  // The arcs are hand-crafted per theme so they feel intentional, not algorithmic.

  const SPINE_MAP: Record<string, {
    emotional: Array<{ phase: NarrativePhase; feeling: string; purpose: string; keywords: string[] }>;
    intellectual: Array<{ phase: NarrativePhase; idea: string; insight: string; keywords: string[] }>;
    endingInsight: FullLanguageRecord<string>;
  }> = {
    "human-condition": {
      emotional: [
        { phase: "orientation", feeling: "warmth", purpose: "Make the visitor feel welcome, seen, at ease among strangers across time", keywords: ["welcome", "gathering", "entrance", "hall"] },
        { phase: "rising", feeling: "recognition", purpose: "The visitor starts seeing themselves in the art — a jolt of familiarity", keywords: ["portrait", "figure", "face", "gesture", "family", "love", "struggle"] },
        { phase: "climax", feeling: "awe", purpose: "A single work that captures the full weight of being alive — grief, joy, transcendence", keywords: ["life", "death", "hope", "sorrow", "monumental", "masterpiece"] },
        { phase: "reflection", feeling: "tenderness", purpose: "Quiet gratitude — the visitor leaves feeling connected, not just informed", keywords: ["memory", "legacy", "light", "quiet", "simple", "endure"] },
      ],
      intellectual: [
        { phase: "orientation", idea: "Art is made by hands like yours", insight: "Every object here was someone's obsession", keywords: ["craft", "technique", "hand", "skill"] },
        { phase: "rising", idea: "Human emotions repeat across centuries", insight: "A 3,000-year-old face shows the same grief you've felt", keywords: ["emotion", "expression", "universal", "ancient", "modern"] },
        { phase: "climax", idea: "Some works crystallize the entire human experience", insight: "Certain pieces stop you because they contain everything at once", keywords: ["masterpiece", "iconic", "famous", "transcend"] },
        { phase: "reflection", idea: "What survives is what mattered most", insight: "The art that lasts tells us what humans valued enough to preserve", keywords: ["survive", "preserve", "legacy", "memory", "endure"] },
      ],
      endingInsight: langRecord({
        en: "The art that survives tells us what it means to be human. You just walked through that story.",
        es: "El arte que sobrevive nos dice qué significa ser humano. Acabas de caminar a través de esa historia.",
        he: "האמנות ששורדת מספרת לנו מה זה אומר להיות אנושי. הרגע הלכת דרך הסיפור הזה.",
      }),
    },
    "power-and-resistance": {
      emotional: [
        { phase: "orientation", feeling: "curiosity", purpose: "Set the stage — who built this place and why?", keywords: ["entrance", "grand", "palace", "hall", "architecture"] },
        { phase: "rising", feeling: "tension", purpose: "Unease grows as the visitor sees power on display — wealth, conquest, control", keywords: ["king", "queen", "empire", "crown", "throne", "battle", "conquest", "gold"] },
        { phase: "climax", feeling: "defiance", purpose: "A work that talks back — resistance, rebellion, the human refusal to submit", keywords: ["revolution", "freedom", "protest", "liberty", "rebel", "resistance"] },
        { phase: "reflection", feeling: "resolve", purpose: "The visitor leaves asking: whose story am I telling? Whose am I ignoring?", keywords: ["voice", "silence", "forgotten", "memory", "question", "truth"] },
      ],
      intellectual: [
        { phase: "orientation", idea: "Museums are themselves acts of power", insight: "Who chose what's on these walls?", keywords: ["collection", "palace", "acquisition", "display"] },
        { phase: "rising", idea: "Art is used to legitimize authority", insight: "Every royal portrait is propaganda — deliberate image-making", keywords: ["portrait", "coronation", "propaganda", "commission", "patron"] },
        { phase: "climax", idea: "Art can also be a weapon of resistance", insight: "The same medium that serves power can dismantle it", keywords: ["protest", "satire", "subversion", "revolution", "bold"] },
        { phase: "reflection", idea: "The question of power is never settled", insight: "Every generation renegotiates who holds it and who challenges it", keywords: ["legacy", "question", "modern", "today", "future"] },
      ],
      endingInsight: langRecord({
        en: "Power shapes the story, but it doesn't own it. You just saw proof.",
        es: "El poder da forma a la historia, pero no es su dueño. Acabas de verlo.",
        he: "כוח מעצב את הסיפור, אבל לא שולט בו. הרגע ראית את ההוכחה.",
      }),
    },
    "beauty-and-truth": {
      emotional: [
        { phase: "orientation", feeling: "openness", purpose: "Invite the visitor to slow down and actually see", keywords: ["entrance", "light", "space", "welcome"] },
        { phase: "rising", feeling: "wonder", purpose: "Beauty builds — each work adds a new dimension of what 'beautiful' can mean", keywords: ["beauty", "color", "light", "harmony", "nature", "form", "sublime"] },
        { phase: "climax", feeling: "stillness", purpose: "A moment of pure encounter — the visitor stops thinking and simply looks", keywords: ["masterpiece", "perfect", "transcend", "radiant", "iconic"] },
        { phase: "reflection", feeling: "clarity", purpose: "Beauty revealed something true. The visitor leaves changed, not just pleased", keywords: ["truth", "real", "authentic", "simple", "essential"] },
      ],
      intellectual: [
        { phase: "orientation", idea: "Beauty is a question, not an answer", insight: "What counts as beautiful has changed across centuries", keywords: ["aesthetic", "ideal", "standard", "classical"] },
        { phase: "rising", idea: "Artists chase beauty through wildly different means", insight: "Color, line, proportion, chaos — all paths to the same feeling", keywords: ["technique", "color", "composition", "experiment", "bold"] },
        { phase: "climax", idea: "The most beautiful works reveal something beyond themselves", insight: "When beauty works, it shows you something you already knew but couldn't say", keywords: ["transcend", "profound", "essence", "soul"] },
        { phase: "reflection", idea: "Paying attention is itself a form of truth", insight: "The practice of looking closely — that's what the museum taught you today", keywords: ["attention", "seeing", "presence", "moment"] },
      ],
      endingInsight: langRecord({
        en: "Beauty isn't decoration. It's a way of paying attention — and attention is a form of truth.",
        es: "La belleza no es decoración. Es una forma de prestar atención — y la atención es una forma de verdad.",
        he: "יופי הוא לא קישוט. הוא דרך לשים לב — ותשומת לב היא צורה של אמת.",
      }),
    },
    "innovation-rebellion": {
      emotional: [
        { phase: "orientation", feeling: "familiarity", purpose: "Start with something recognizable so the visitor has a baseline", keywords: ["entrance", "classical", "traditional", "established"] },
        { phase: "rising", feeling: "surprise", purpose: "Show the first breaks from tradition — the visitor's expectations get disrupted", keywords: ["experiment", "new", "radical", "break", "bold", "abstract", "technique"] },
        { phase: "climax", feeling: "exhilaration", purpose: "The boldest move — a work that rewrote the rules entirely", keywords: ["revolution", "masterpiece", "breakthrough", "avant-garde", "iconic", "modern"] },
        { phase: "reflection", feeling: "inspiration", purpose: "The visitor leaves feeling that change is possible — in art and in life", keywords: ["legacy", "influence", "future", "change", "today"] },
      ],
      intellectual: [
        { phase: "orientation", idea: "Every rule was once someone's invention", insight: "What feels 'normal' in art was once radical too", keywords: ["tradition", "classical", "convention", "established"] },
        { phase: "rising", idea: "Innovation starts with refusal", insight: "Someone looked at the accepted way and said 'no'", keywords: ["reject", "break", "challenge", "question", "experiment"] },
        { phase: "climax", idea: "The greatest breaks create new languages", insight: "After this work, art could never go back to what it was before", keywords: ["transform", "revolution", "define", "change", "landmark"] },
        { phase: "reflection", idea: "Today's rebellion is tomorrow's tradition", insight: "The cycle never ends — and that's the engine of culture", keywords: ["legacy", "influence", "cycle", "evolve"] },
      ],
      endingInsight: langRecord({
        en: "Every rebel was once called crazy. The courage to see differently is what moves the world forward.",
        es: "Cada rebelde fue alguna vez llamado loco. El coraje de ver diferente es lo que impulsa al mundo.",
        he: "כל מורד נקרא פעם משוגע. האומץ לראות אחרת הוא מה שמניע את העולם קדימה.",
      }),
    },
    "sacred-profane": {
      emotional: [
        { phase: "orientation", feeling: "stillness", purpose: "Quiet the visitor's mind — shift from museum noise to inner listening", keywords: ["entrance", "space", "light", "quiet", "simple"] },
        { phase: "rising", feeling: "reverence", purpose: "Encounter the explicitly sacred — altarpieces, icons, ritual objects", keywords: ["sacred", "divine", "spiritual", "ritual", "religious", "icon", "altar"] },
        { phase: "climax", feeling: "intimacy", purpose: "The sacred found in the ordinary — a kitchen scene, a gesture of care", keywords: ["domestic", "daily", "ordinary", "simple", "moment", "still", "light"] },
        { phase: "reflection", feeling: "gratitude", purpose: "The visitor leaves paying attention to the sacred in their own daily life", keywords: ["meaning", "attention", "presence", "everyday", "sacred"] },
      ],
      intellectual: [
        { phase: "orientation", idea: "Every culture builds sacred spaces", insight: "This museum is one of them — whether you think of it that way or not", keywords: ["architecture", "space", "museum", "threshold"] },
        { phase: "rising", idea: "Art has always served religion and ritual", insight: "These objects weren't made for museums — they were made for prayer", keywords: ["religious", "prayer", "devotion", "ritual", "offering"] },
        { phase: "climax", idea: "The sacred can also live in the everyday", insight: "A slant of light on a table can hold as much meaning as a cathedral", keywords: ["light", "domestic", "simple", "ordinary", "moment"] },
        { phase: "reflection", idea: "Attention itself is a sacred act", insight: "When you really look at something, you honor it. That's what we did today.", keywords: ["attention", "seeing", "honor", "presence"] },
      ],
      endingInsight: langRecord({
        en: "Maybe the sacred isn't far away. Maybe it's in how carefully you look at the world.",
        es: "Quizás lo sagrado no está lejos. Quizás está en cuán cuidadosamente miras el mundo.",
        he: "אולי הקדוש לא רחוק. אולי הוא באיך שאתה מסתכל על העולם בזהירות.",
      }),
    },
    "time-memory": {
      emotional: [
        { phase: "orientation", feeling: "presence", purpose: "Ground the visitor in NOW — they are alive, here, in this moment", keywords: ["entrance", "present", "here", "now", "welcome"] },
        { phase: "rising", feeling: "nostalgia", purpose: "Time's passage becomes tangible — patina, wear, fading, age", keywords: ["ancient", "old", "worn", "history", "past", "century", "age", "ruin"] },
        { phase: "climax", feeling: "awe", purpose: "Something so old yet so alive it collapses the distance between then and now", keywords: ["eternal", "masterpiece", "transcend", "timeless", "iconic", "monumental"] },
        { phase: "reflection", feeling: "acceptance", purpose: "Everything passes, but something remains. The visitor leaves at peace with impermanence", keywords: ["memory", "legacy", "survive", "endure", "fleeting", "last"] },
      ],
      intellectual: [
        { phase: "orientation", idea: "You are standing in a time machine", insight: "This building contains thousands of years of human effort", keywords: ["museum", "collection", "centuries", "history"] },
        { phase: "rising", idea: "Objects carry the weight of their years", insight: "A chip, a crack, a faded pigment — each mark is a story of survival", keywords: ["wear", "age", "patina", "condition", "survive", "restore"] },
        { phase: "climax", idea: "Some works defeat time entirely", insight: "Certain pieces feel as alive today as the day they were made", keywords: ["timeless", "alive", "fresh", "powerful", "eternal"] },
        { phase: "reflection", idea: "Memory is an act of choice", insight: "What survives is what someone chose to save. What will you remember from today?", keywords: ["memory", "choice", "preserve", "remember", "value"] },
      ],
      endingInsight: langRecord({
        en: "Art is humanity's fight against forgetting. You just walked through what we chose to remember.",
        es: "El arte es la lucha de la humanidad contra el olvido. Acabas de caminar por lo que elegimos recordar.",
        he: "אמנות היא המאבק של האנושות נגד השכחה. הרגע הלכת דרך מה שבחרנו לזכור.",
      }),
    },
  };

  const spineData = SPINE_MAP[theme.id] || SPINE_MAP["human-condition"];

  return {
    theme,
    emotionalArc: spineData.emotional,
    intellectualArc: spineData.intellectual,
    endingInsight: spineData.endingInsight,
    minRelevance: 0.15, // At least 15% match to be included
  };
}

// =============================================================================
// SPINE-RELEVANCE SCORING
// =============================================================================

/**
 * Score how well an exhibit serves the narrative spine.
 *
 * Returns a value between 0 and 1.
 * - 0   = the exhibit adds nothing to the story
 * - 0.5 = moderate fit (matches some keywords)
 * - 1   = perfect fit (matches emotional AND intellectual arc)
 *
 * An exhibit is relevant if it can serve AT LEAST ONE emotional beat
 * AND at least one intellectual step.
 */
export function scoreExhibitForSpine(
  exhibit: ExhibitCandidate,
  spine: NarrativeSpine,
): { score: number; bestPhase: NarrativePhase } {
  const text = `${exhibit.title} ${exhibit.description} ${exhibit.tags?.join(" ") || ""}`.toLowerCase();

  // Entrance stops always score 1.0 for orientation — they are the spine's foundation
  if (exhibit.isEntrance) {
    return { score: 1.0, bestPhase: "orientation" };
  }

  let bestScore = 0;
  let bestPhase: NarrativePhase = "rising";

  for (const beat of spine.emotionalArc) {
    const emotionalHits = beat.keywords.filter(k => text.includes(k)).length;
    const emotionalScore = Math.min(emotionalHits / 3, 1); // 3 hits = max

    // Find the matching intellectual step for this phase
    const step = spine.intellectualArc.find(s => s.phase === beat.phase);
    const intellectualHits = step ? step.keywords.filter(k => text.includes(k)).length : 0;
    const intellectualScore = Math.min(intellectualHits / 3, 1);

    // Combined: emotional and intellectual both matter, but emotional weighs more
    const combined = emotionalScore * 0.6 + intellectualScore * 0.4;

    if (combined > bestScore) {
      bestScore = combined;
      bestPhase = beat.phase;
    }
  }

  // Famous works get a relevance boost — they almost always serve the climax
  if (exhibit.isFamous && bestScore > 0) {
    bestScore = Math.min(bestScore * 1.5, 1.0);
    if (bestScore >= spine.minRelevance) {
      bestPhase = "climax";
    }
  }

  // Also check raw theme keyword match as a fallback (the old scoring)
  const themeScore = scoreExhibitForTheme(exhibit, spine.theme);
  if (themeScore > bestScore) {
    bestScore = themeScore;
  }

  return { score: bestScore, bestPhase };
}

// =============================================================================
// WARM-UP STOP SELECTION
// =============================================================================
// The first 2-3 stops (after the entrance) must be WARM-UP stops:
// small, curious, inviting pieces that introduce the time period, the people,
// and the mindset of the museum — NOT the most famous works.
//
// This mirrors how the best human guides ease visitors in:
//   "Before we get to the big names, let me show you something
//    most people walk right past…"
//
// A good warm-up exhibit is:
//   ✓ NOT famous (no one came to the museum specifically for it)
//   ✓ Human-scale (a portrait, a tool, a letter, a sketch — not a monumental canvas)
//   ✓ Tells a story about people, a time period, or daily life
//   ✓ Near the entrance (low walkingOrder)
//   ✓ Accessible — doesn't require art-history knowledge to appreciate
// =============================================================================

/** Number of stops (after entrance) that must be warm-up stops */
const WARM_UP_STOP_COUNT = 2;

/**
 * Keywords that signal a "small, curious, human" exhibit —
 * the kind of thing a guide would use to warm visitors up.
 */
const WARM_UP_POSITIVE_KEYWORDS = [
  // Human / people
  "portrait", "figure", "face", "gesture", "person", "child", "woman", "man",
  "daily", "domestic", "kitchen", "home", "family", "letter", "diary",
  // Small / intimate scale
  "sketch", "drawing", "study", "miniature", "detail", "fragment", "small",
  "ceramic", "pottery", "jewelry", "tool", "instrument", "textile", "coin",
  // Curious / inviting
  "curious", "unusual", "rare", "mystery", "hidden", "secret", "overlooked",
  "story", "legend", "myth", "ritual", "custom", "tradition",
  // Time-period / context
  "ancient", "medieval", "renaissance", "colonial", "early", "origin",
  "dynasty", "empire", "century", "era", "period", "culture", "civilization",
];

/**
 * Keywords that signal a "grand / monumental" exhibit —
 * NOT suitable for warm-up.
 */
const WARM_UP_NEGATIVE_KEYWORDS = [
  "masterpiece", "iconic", "famous", "celebrated", "monumental", "colossal",
  "landmark", "world-renowned", "most visited", "must-see", "highlight",
  "greatest", "finest", "best known", "blockbuster",
];

/**
 * Score how well an exhibit works as a warm-up stop (0-1).
 *
 * High score = small, curious, human, inviting.
 * Low score = grand, famous, monumental.
 */
export function scoreWarmUp(exhibit: ExhibitCandidate): number {
  // Famous works are NEVER warm-ups
  if (exhibit.isFamous) return 0;
  // Entrance is not a warm-up (it's the entrance orientation)
  if (exhibit.isEntrance) return 0;

  const text = `${exhibit.title} ${exhibit.description} ${exhibit.tags?.join(" ") || ""} ${exhibit.period || ""} ${exhibit.culture || ""} ${exhibit.medium || ""}`.toLowerCase();

  // Positive signals
  let positiveHits = 0;
  for (const kw of WARM_UP_POSITIVE_KEYWORDS) {
    if (text.includes(kw)) positiveHits++;
  }
  const positiveScore = Math.min(positiveHits / 4, 1.0); // 4 hits = max

  // Negative signals
  let negativeHits = 0;
  for (const kw of WARM_UP_NEGATIVE_KEYWORDS) {
    if (text.includes(kw)) negativeHits++;
  }
  const negativePenalty = Math.min(negativeHits * 0.3, 1.0);

  // Prefer exhibits with period/culture metadata (they can "introduce the time")
  const hasContext = (exhibit.period ? 0.15 : 0) + (exhibit.culture ? 0.15 : 0);

  // Prefer lower walkingOrder (closer to entrance = natural warm-up territory)
  const proximityBonus = exhibit.walkingOrder !== undefined && exhibit.walkingOrder <= 3 ? 0.15 : 0;

  return Math.max(0, Math.min(1, positiveScore + hasContext + proximityBonus - negativePenalty));
}

/**
 * Warm-up guidance for spoken-content generation.
 * Tells the guide HOW to present a warm-up stop.
 */
export interface WarmUpGuidance {
  /** What this stop should introduce */
  introduces: "time_period" | "people" | "mindset";
  /** Spoken-content style guidance */
  toneGuidance: FullLanguageRecord<string>;
}

/**
 * Assign warm-up guidance to a stop based on its position and content.
 * Stop 2 usually introduces the time period; stop 3 introduces the people.
 */
export function getWarmUpGuidance(
  exhibit: ExhibitCandidate,
  warmUpIndex: number, // 0 = first warm-up, 1 = second warm-up
  language: Language,
): WarmUpGuidance {
  // First warm-up: introduce the time period and mindset
  if (warmUpIndex === 0) {
    return {
      introduces: "time_period",
      toneGuidance: langRecord({
        en: `This is a warm-up stop. Don't lecture — charm. Use "${exhibit.title}" to transport the visitor to its time and place. What was the world like when this was made? Keep it conversational, like a friend pointing out something they love.`,
        es: `Esta es una parada de calentamiento. No des una clase — encanta. Usa "${exhibit.title}" para transportar al visitante a su época y lugar. ¿Cómo era el mundo cuando se hizo esto? Mantenlo conversacional, como un amigo señalando algo que le encanta.`,
        he: `זו תחנת חימום. אל תרצה — תקסים. השתמש ב"${exhibit.title}" כדי להעביר את המבקר לתקופה ולמקום שלו. איך נראה העולם כשזה נוצר? תשמור את זה שיחתי, כמו חבר שמצביע על משהו שהוא אוהב.`,
      }),
    };
  }

  // Second warm-up: introduce the people and mindset
  return {
    introduces: "people",
    toneGuidance: langRecord({
      en: `This is a warm-up stop. Use "${exhibit.title}" to make the visitor care about the PEOPLE behind this museum's collection. Who made this? Who used it? Who kept it? Build empathy before we reach the big names.`,
      es: `Esta es una parada de calentamiento. Usa "${exhibit.title}" para que al visitante le importen las PERSONAS detrás de la colección del museo. ¿Quién hizo esto? ¿Quién lo usó? ¿Quién lo guardó? Construye empatía antes de llegar a los grandes nombres.`,
      he: `זו תחנת חימום. השתמש ב"${exhibit.title}" כדי לגרום למבקר לאכפת מהאנשים מאחורי אוסף המוזיאון. מי יצר את זה? מי השתמש בזה? מי שמר על זה? בנה אמפתיה לפני שנגיע לשמות הגדולים.`,
    }),
  };
}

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
  const guidance: Record<NarrativePhase, FullLanguageRecord<{ pacing: string; depth: string; transitionStyle: string }>> = langRecordMap({
    orientation: langRecord({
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
    }),
    rising: langRecord({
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
    }),
    climax: langRecord({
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
    }),
    reflection: langRecord({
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
    }),
  });
  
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
  const templates: FullLanguageRecord<string[]> = langRecord({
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
  });
  
  return selectRandom(templates[language])
    .replace("{title}", firstStop.exhibit.title)
    .replace("{theme}", theme.name[language]);
}

function getTransitionTemplates(language: Language): Record<string, string[]> {
  const templates: FullLanguageRecord<Record<string, string[]>> = langRecord({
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
  });
  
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
 * This is the main entry point for creating story-driven tours.
 *
 * FLOW (spine-first, personalization-aware):
 *   1. Select ONE theme
 *   2. Generate the NARRATIVE SPINE (before any stops are chosen)
 *   3. Score every exhibit against the spine + visitor path profile
 *   4. EXCLUDE exhibits that don't serve the spine (below minRelevance)
 *   5. Among spine-relevant exhibits, apply walking-path ordering
 *      influenced by visitor's interest affinities
 *   5.5 Select warm-up stops
 *   5.7 COMPRESS PATH for time-constrained visitors (if profile provided)
 *   6. Assign each stop to its best-fit phase from the spine
 *   7. Generate transitions that advance the spine's arcs
 *   7.5 Generate back-references between stops
 *   8. Mark stops as deep vs. brief based on engagement style
 */
export function buildNarrativeFirstTour(
  exhibits: ExhibitCandidate[],
  options: {
    language: Language;
    targetStops?: number;
    preferredThemeId?: string;
    durationMinutes?: number;
    /** Visitor path profile — shapes WHICH stops are selected and the physical route */
    visitorProfile?: VisitorPathProfile;
    /** Museum name — used for journey-aware closing */
    museumName?: string;
    /** All section IDs available in the museum — used to compute unvisited sections for wander suggestions */
    allSectionNames?: string[];
  }
): NarrativeTour {
  try {
    return _buildNarrativeFirstTourInner(exhibits, options);
  } catch (err) {
    console.warn(`[NarrativeFirst] Internal error, building degraded tour: ${err}`);
    return _buildDegradedTour(exhibits, options);
  }
}

function _buildDegradedTour(
  exhibits: ExhibitCandidate[],
  options: {
    language: Language;
    targetStops?: number;
    durationMinutes?: number;
    museumName?: string;
  },
): NarrativeTour {
  const { language, targetStops = 8, durationMinutes = 60, museumName = "the museum" } = options;
  const theme = NARRATIVE_THEMES[0];
  const spine = generateSpine(theme, language);
  const usable = exhibits.slice(0, Math.min(exhibits.length, targetStops));
  const stops: NarrativeStop[] = usable.map((exhibit, index) => ({
    exhibit,
    phase: determineNarrativePhase(index, usable.length),
    order: index + 1,
    narrativeRole: assignNarrativeRoleFromPhase(determineNarrativePhase(index, usable.length), index, usable.length),
    narrativeRoleExplanation: "Degraded tour — narrative builder encountered an error.",
    emotionalTone: "warm" as EmotionalTone,
    storyThreadLinks: [],
  }));

  const completeness = stops.length >= 5 ? 1.0 : stops.length >= 4 ? 0.6 : stops.length >= 3 ? 0.3 : 0.1;
  console.warn(`[NarrativeFirst] Degraded tour: ${stops.length} stops, completeness=${completeness}`);

  return {
    theme,
    spine,
    stops,
    threads: [],
    threadClosing: "",
    opening: {
      hook: theme.openingHook[language],
      promise: `We'll visit ${stops.length} stops together.`,
      themeIntroduction: theme.centralQuestion[language],
    },
    closing: {
      reflection: theme.closingReflection[language],
      presentDayConnection: theme.relevance[language],
      humanThankYou: generateThankYou(language),
      endingInsight: spine.endingInsight[language],
    },
    journeyClosing: generateJourneyClosing({
      theme, spine,
      firstStopTitle: stops[0]?.exhibit.title || "the first piece",
      climaxStopTitle: stops[Math.floor(stops.length * 0.6)]?.exhibit.title || "the highlight",
      lastStopTitle: stops[stops.length - 1]?.exhibit.title || "the final piece",
      totalStops: stops.length, hadMasterpieceClimax: false,
      warmUpTitles: [], museumName, durationMinutes,
      unvisitedSections: [], language,
    }),
    estimatedDurationMin: durationMinutes,
    narrativeCompleteness: completeness,
  };
}

function _buildNarrativeFirstTourInner(
  exhibits: ExhibitCandidate[],
  options: {
    language: Language;
    targetStops?: number;
    preferredThemeId?: string;
    durationMinutes?: number;
    visitorProfile?: VisitorPathProfile;
    museumName?: string;
    allSectionNames?: string[];
  }
): NarrativeTour {
  const { 
    language, 
    targetStops: rawTargetStops = 8, 
    preferredThemeId,
    durationMinutes = 60,
    visitorProfile,
    museumName = "the museum",
    allSectionNames = [],
  } = options;
  
  // If a visitor profile is provided, use its stop targets instead of the raw default
  const targetStops = visitorProfile
    ? visitorProfile.targetTotalStops
    : rawTargetStops;
  
  // =========================================================================
  // STEP 1 — Select ONE theme for the entire tour
  // =========================================================================
  const theme = selectBestTheme(exhibits, preferredThemeId);

  // =========================================================================
  // STEP 2 — Generate the NARRATIVE SPINE (before choosing ANY stops)
  // =========================================================================
  // The spine defines the emotional arc, intellectual arc, and ending insight.
  // All stops will be measured against it; those that don't serve it are excluded.
  const spine = generateSpine(theme, language);

  console.log(
    `[NarrativeFirst] Spine generated for theme "${theme.id}"`,
    `| emotional: ${spine.emotionalArc.map(b => b.feeling).join(" → ")}`,
    `| intellectual: ${spine.intellectualArc.map(s => s.idea.slice(0, 40)).join(" → ")}`,
    `| ending: "${spine.endingInsight[language].slice(0, 60)}…"`,
  );

  // =========================================================================
  // STEP 3 — Score every exhibit against the spine + visitor path profile
  // =========================================================================
  // Two scores are computed:
  //   - spineScore: how well the exhibit serves the narrative story (0-1)
  //   - profileScore: how well the exhibit matches the visitor's interests (-0.5 to 1.0)
  // Both affect which exhibits are selected and their order in the path.
  const spineScored = exhibits.map(exhibit => {
    const { score, bestPhase } = scoreExhibitForSpine(exhibit, spine);
    const profileScore = visitorProfile
      ? scoreExhibitForProfile(exhibit, visitorProfile)
      : 0;
    // Combined score: spine is primary (70%), profile shapes the rest (30%)
    const combinedScore = score * 0.7 + Math.max(0, profileScore) * 0.3;
    return { exhibit, spineScore: score, profileScore, combinedScore, bestPhase };
  });

  if (visitorProfile) {
    const topProfileHits = [...spineScored]
      .sort((a, b) => b.profileScore - a.profileScore)
      .slice(0, 5);
    console.log(
      `[PathPersonalization] Top profile matches:`,
      topProfileHits.map(e =>
        `"${e.exhibit.title}" (profile=${e.profileScore.toFixed(2)}, spine=${e.spineScore.toFixed(2)})`
      ).join(", "),
    );
  }

  // =========================================================================
  // STEP 4 — EXCLUDE exhibits that don't serve the spine
  // =========================================================================
  // Entrance stops are never excluded (they score 1.0 by design).
  const spineRelevant = spineScored.filter(
    ({ spineScore, exhibit }) => spineScore >= spine.minRelevance || exhibit.isEntrance
  );

  const excluded = spineScored.length - spineRelevant.length;
  if (excluded > 0) {
    console.log(
      `[NarrativeFirst] Excluded ${excluded}/${spineScored.length} exhibits that don't serve the spine (below ${spine.minRelevance} relevance)`,
    );
  }

  // If too few exhibits pass the spine filter, relax threshold progressively
  // so we still have enough stops to build a tour.
  let pool = spineRelevant;
  if (pool.length < targetStops) {
    const relaxedThreshold = spine.minRelevance / 2;
    pool = spineScored.filter(
      ({ spineScore, exhibit }) => spineScore >= relaxedThreshold || exhibit.isEntrance
    );
    console.log(
      `[NarrativeFirst] Relaxed spine threshold to ${relaxedThreshold} — ${pool.length} exhibits qualify`,
    );
  }
  // Last resort: take everything
  if (pool.length < targetStops) {
    pool = spineScored;
    console.log(`[NarrativeFirst] Using all ${pool.length} exhibits (not enough for spine filter)`);
  }

  // =========================================================================
  // STEP 5 — WALKING-PATH ORDERING (among spine-relevant exhibits only)
  // =========================================================================
  // This is a PHYSICAL JOURNEY, not a playlist.
  //
  // Rules:
  //   A. Tour MUST begin at the physical entrance.
  //   B. Stops follow the museum's walking order (lower walkingOrder first).
  //   C. We never jump backwards in the museum.
  //   D. Among exhibits in the SAME section, prefer highest COMBINED score
  //      (spine * 0.7 + profile * 0.3) — so the visitor's interests
  //      physically shape which galleries are visited.
  //   E. Famous works must NOT be in the first 2 stops.
  //   F. If visitor profile constrains max walking-order gap, skip distant stops.

  // Sort primarily by walkingOrder, secondarily by combinedScore (desc)
  pool.sort((a, b) => {
    const orderA = a.exhibit.walkingOrder ?? 9999;
    const orderB = b.exhibit.walkingOrder ?? 9999;
    if (orderA !== orderB) return orderA - orderB;
    return b.combinedScore - a.combinedScore;
  });

  // If the visitor profile limits walking-order gaps, filter out stops that
  // create physically impossible jumps (unless they're entrance or famous)
  if (visitorProfile) {
    const maxGap = visitorProfile.maxWalkingOrderGap;
    const gapFiltered: typeof pool = [];
    let lastOrder = 0; // Start from entrance (walkingOrder 0)

    for (const entry of pool) {
      const order = entry.exhibit.walkingOrder ?? 9999;
      const gap = Math.abs(order - lastOrder);

      // Always keep entrance, famous works, and high-profile-score exhibits
      if (entry.exhibit.isEntrance || entry.exhibit.isFamous || entry.profileScore > 0.5) {
        gapFiltered.push(entry);
        lastOrder = order;
      } else if (gap <= maxGap + 1) {
        gapFiltered.push(entry);
        lastOrder = order;
      }
      // else: skip this stop — it's too far away for this visitor's time budget
    }

    if (gapFiltered.length >= Math.min(5, targetStops)) {
      const skipped = pool.length - gapFiltered.length;
      if (skipped > 0) {
        console.log(
          `[PathPersonalization] Skipped ${skipped} exhibits due to walking-order gap > ${maxGap} ` +
          `(${gapFiltered.length} remain)`
        );
      }
      pool = gapFiltered;
    }
  }

  // Deduplicate by section — pick the best COMBINED-scored exhibit per section,
  // but allow up to 2 from the same section if one is famous and one is not.
  const sectionPicks = new Map<string, typeof pool>();
  for (const entry of pool) {
    const key = entry.exhibit.sectionId || entry.exhibit.section || entry.exhibit.location || entry.exhibit.id;
    const existing = sectionPicks.get(key) || [];
    if (existing.length < 2) {
      sectionPicks.set(key, [...existing, entry]);
    }
  }

  // Flatten back into ordered list
  let walkingPath = Array.from(sectionPicks.values()).flat();

  // Re-sort by walkingOrder
  walkingPath.sort((a, b) => {
    const orderA = a.exhibit.walkingOrder ?? 9999;
    const orderB = b.exhibit.walkingOrder ?? 9999;
    return orderA - orderB;
  });

  // Ensure entrance is first
  const entranceIdx = walkingPath.findIndex(e => e.exhibit.isEntrance);
  if (entranceIdx > 0) {
    const [entrance] = walkingPath.splice(entranceIdx, 1);
    walkingPath.unshift(entrance);
  }

  // =========================================================================
  // STEP 5.5 — WARM-UP STOP SELECTION (stops 2–3)
  // =========================================================================
  // The first 2-3 stops after the entrance must be WARM-UP stops:
  // small, curious, inviting pieces that introduce the time period,
  // the people, and the mindset of the museum. NOT famous works.
  //
  // This mirrors how the best human guides ease visitors in:
  //   "Before we get to the big names, let me show you something
  //    most people walk right past…"
  //
  // Algorithm:
  //   1. Score all non-entrance, non-famous exhibits for warm-up fitness
  //   2. Pick the top WARM_UP_STOP_COUNT by warm-up score
  //      (preferring exhibits already near the front of the walking path)
  //   3. Place them at positions 1–2 (indices 1–2, right after entrance)
  //   4. Push everything else down
  // =========================================================================

  // Score warm-up candidates (exclude entrance and famous)
  const warmUpCandidates = walkingPath
    .map((entry, originalIdx) => ({
      ...entry,
      warmUpScore: scoreWarmUp(entry.exhibit),
      originalIdx,
    }))
    .filter(e => !e.exhibit.isEntrance && !e.exhibit.isFamous && e.warmUpScore > 0);

  // Sort by warm-up score (desc), then by walkingOrder (asc, prefer near entrance)
  warmUpCandidates.sort((a, b) => {
    if (Math.abs(a.warmUpScore - b.warmUpScore) > 0.1) return b.warmUpScore - a.warmUpScore;
    return (a.exhibit.walkingOrder ?? 9999) - (b.exhibit.walkingOrder ?? 9999);
  });

  // Pick the best warm-ups
  const warmUpPicks = warmUpCandidates.slice(0, WARM_UP_STOP_COUNT);

  if (warmUpPicks.length > 0) {
    // Remove warm-up picks from their current positions
    const warmUpIds = new Set(warmUpPicks.map(w => w.exhibit.id));
    walkingPath = walkingPath.filter(e => !warmUpIds.has(e.exhibit.id));

    // Insert warm-up picks right after entrance (index 0)
    // Sort warm-ups by walkingOrder so they still follow a physical path
    warmUpPicks.sort((a, b) => (a.exhibit.walkingOrder ?? 9999) - (b.exhibit.walkingOrder ?? 9999));
    walkingPath.splice(1, 0, ...warmUpPicks);

    console.log(
      `[NarrativeFirst] Warm-up stops selected:`,
      warmUpPicks.map((w, i) =>
        `  ${i + 1}. "${w.exhibit.title}" (warmUp=${w.warmUpScore.toFixed(2)}, order=${w.exhibit.walkingOrder ?? "?"})`
      ).join("\n"),
    );
  } else {
    console.log(`[NarrativeFirst] No warm-up candidates found — early stops will use regular ordering`);
  }

  // ALSO ensure no famous works in the first (1 + WARM_UP_STOP_COUNT) stops.
  // The warm-up insertion already pushes famous works down, but belt-and-suspenders:
  const protectedSlots = 1 + WARM_UP_STOP_COUNT; // entrance + warm-ups
  for (let i = 0; i < protectedSlots && i < walkingPath.length; i++) {
    if (walkingPath[i].exhibit.isFamous) {
      const swapIdx = walkingPath.findIndex(
        (e, idx) => idx >= protectedSlots && !e.exhibit.isFamous
      );
      if (swapIdx !== -1) {
        [walkingPath[i], walkingPath[swapIdx]] = [walkingPath[swapIdx], walkingPath[i]];
      }
    }
  }

  // =========================================================================
  // STEP 5.7 — COMPRESS PATH for time-constrained visitors
  // =========================================================================
  // If a visitor path profile is provided, use it to intelligently
  // compress the path: keep high-affinity stops, drop distant/low-interest ones.
  // This is what makes a 30-min mythology-lover's tour PHYSICALLY DIFFERENT
  // from a 90-min casual explorer's tour.
  if (visitorProfile && walkingPath.length > visitorProfile.targetTotalStops) {
    walkingPath = compressPathForTimeBudget(walkingPath, visitorProfile);
  }

  // Use all candidates if fewer than target — build the best arc with what we have
  const effectiveTarget = Math.min(targetStops, walkingPath.length);
  if (walkingPath.length < targetStops) {
    console.log(
      `[NarrativeFirst] Only ${walkingPath.length} candidates available (target: ${targetStops}) — using ALL of them`,
    );
  }
  const selected = walkingPath.slice(0, effectiveTarget);

  // Build a set of warm-up exhibit IDs for easy lookup in STEP 6
  const warmUpExhibitIds = new Set(warmUpPicks.map(w => w.exhibit.id));

  console.log(
    `[NarrativeFirst] Spine-filtered walking-path tour (${selected.length} stops):`,
    selected.map((e, i) => {
      const icon = e.exhibit.isEntrance ? "🚪" : warmUpExhibitIds.has(e.exhibit.id) ? "🌱" : e.exhibit.isFamous ? "⭐" : "📍";
      const profileTag = visitorProfile ? ` profile=${e.profileScore.toFixed(2)}` : "";
      return `${i + 1}.${icon}${e.exhibit.title} [spine=${e.spineScore.toFixed(2)}${profileTag}, phase=${e.bestPhase}, order=${e.exhibit.walkingOrder ?? "?"}]`;
    }).join(" → ")
  );

  // =========================================================================
  // STEP 6 — Assign each stop to its best-fit phase from the spine
  // =========================================================================
  // Instead of purely positional phase assignment (first 15% = orientation),
  // we now use the spine's scoring to assign the BEST phase per stop,
  // while still respecting the overall arc direction.
  //
  // Warm-up stops (🌱) are ALWAYS assigned to the "orientation" phase and
  // receive warm-up guidance for spoken-content generation.
  const stops: NarrativeStop[] = selected.map((entry, index) => {
    const isWarmUp = warmUpExhibitIds.has(entry.exhibit.id);

    // Warm-up stops are always orientation
    let assignedPhase: NarrativePhase;
    if (isWarmUp) {
      assignedPhase = "orientation";
    } else {
      const positionalPhase = determineNarrativePhase(index, selected.length);
      assignedPhase = reconcilePhase(positionalPhase, entry.bestPhase, index, selected.length);
    }

    const emotionalTone = getPhaseEmotionalTone(assignedPhase);
    
    // Build narrative role — warm-ups get special roles
    const narrativeRoleExplanation = isWarmUp
      ? getWarmUpNarrativeRole(entry.exhibit, index, language)
      : getSpineAwareNarrativeRole(entry.exhibit, assignedPhase, spine, language);
    const narrativeRole: NarrativeRole = assignNarrativeRoleFromPhase(
      assignedPhase, index, selected.length,
    );

    // Warm-up guidance for spoken-content generation
    const warmUpIdx = isWarmUp ? warmUpPicks.findIndex(w => w.exhibit.id === entry.exhibit.id) : -1;
    const warmUpGuidance = isWarmUp && warmUpIdx >= 0
      ? getWarmUpGuidance(entry.exhibit, warmUpIdx, language)
      : undefined;

    // No conflict on warm-up stops — they're gentle
    const conflict = isWarmUp
      ? undefined
      : shouldHaveConflict(index, selected.length)
        ? generateConflict(entry.exhibit, theme, language)
        : undefined;
    
    // Determine if this is a deep stop or brief stop based on engagement style
    const deepStop = visitorProfile
      ? isDeepStop(entry.exhibit, index, selected.length, visitorProfile)
      : true; // Default: all stops are deep if no profile

    return {
      exhibit: entry.exhibit,
      phase: assignedPhase,
      order: index + 1,
      narrativeRole,
      narrativeRoleExplanation,
      storyThreadLinks: [],  // Assigned later by the thread system
      emotionalTone,
      conflict,
      isWarmUp,
      warmUpGuidance,
      isDeepStop: deepStop,
      profileScore: entry.profileScore,
    };
  });
  
  // =========================================================================
  // STEP 7 — Generate transitions that advance the spine's arcs
  // =========================================================================
  for (let i = 0; i < stops.length; i++) {
    const prevStop = i > 0 ? stops[i - 1] : null;
    const currStop = stops[i];
    const nextStop = i < stops.length - 1 ? stops[i + 1] : null;
    
    currStop.transitionFrom = generateTransition(prevStop, currStop, theme, language);
    
    if (nextStop) {
      currStop.transitionTo = generateForwardTransition(currStop, nextStop, theme, language);
    }
  }
  
  // =========================================================================
  // STEP 7.5 — Generate BACK-REFERENCES (every stop references the previous)
  // =========================================================================
  // The tour is a continuous conversation. No stop exists in isolation.
  // Every stop after the first MUST explicitly say how it builds on,
  // contrasts with, deepens, or shifts from the previous stop.
  for (let i = 1; i < stops.length; i++) {
    const prev = stops[i - 1];
    const curr = stops[i];
    const { text, type } = generateBackReference(prev, curr, theme, spine, language);
    curr.backReference = text;
    curr.backReferenceType = type;
  }

  console.log(
    `[NarrativeFirst] Back-references:`,
    stops.slice(1).map((s, i) =>
      `  ${i + 2}. [${s.backReferenceType}] "${s.backReference?.slice(0, 70)}…"`
    ).join("\n"),
  );

  // =========================================================================
  // STEP 7.7 — DECISION LANGUAGE (guide explains route choices)
  // =========================================================================
  // The guide should feel like a person making judgment calls, not a script.
  // Decision language surfaces WHY the guide chose this path:
  //   - "We could turn left here, but I think you'll get more from going right."
  //   - "Normally I'd skip this, but based on what you liked earlier…"
  //
  // We detect signals (skipped galleries, high profile matches, contrasts)
  // and generate appropriate decision language for ~40-60% of transitions.

  // Build a set of all selected section IDs for skipped-gallery detection
  const selectedSectionIds = new Set(stops.map(s => s.exhibit.sectionId).filter(Boolean));
  // Find galleries in the pool that were NOT selected (skipped)
  const allPoolSectionIds = new Set(pool.map(e => e.exhibit.sectionId).filter(Boolean));

  const isTimeConstrained = visitorProfile
    ? visitorProfile.targetTotalStops <= 6
    : durationMinutes <= 45;

  for (let i = 1; i < stops.length; i++) {
    const curr = stops[i];
    const prev = stops[i - 1];
    const next = i < stops.length - 1 ? stops[i + 1] : null;

    // Detect skipped galleries between the previous and current stop
    const prevOrder = prev.exhibit.walkingOrder ?? 0;
    const currOrder = curr.exhibit.walkingOrder ?? 0;
    const skippedGalleries: string[] = [];
    for (const entry of pool) {
      const entryOrder = entry.exhibit.walkingOrder ?? -1;
      if (
        entryOrder > prevOrder &&
        entryOrder < currOrder &&
        !selectedSectionIds.has(entry.exhibit.sectionId) &&
        entry.exhibit.section
      ) {
        if (!skippedGalleries.includes(entry.exhibit.section)) {
          skippedGalleries.push(entry.exhibit.section);
        }
      }
    }

    // Detect if we skipped a famous work
    let skippedFamousTitle: string | undefined;
    for (const entry of pool) {
      if (
        entry.exhibit.isFamous &&
        !selectedSectionIds.has(entry.exhibit.sectionId) &&
        entry.exhibit.sectionId !== curr.exhibit.sectionId
      ) {
        skippedFamousTitle = entry.exhibit.title;
        break;
      }
    }

    // Detect hidden gem (non-famous, high profile match)
    const isHiddenGem = !curr.exhibit.isFamous &&
      curr.profileScore !== undefined && curr.profileScore > 0.3;

    const decisions: DecisionLanguageResult[] = detectDecisionSignals(
      curr, prev, next,
      {
        skippedGalleries: skippedGalleries.length > 0 ? skippedGalleries : undefined,
        profileScore: curr.profileScore,
        isTimeConstrained,
        skippedFamousTitle,
        isHiddenGem,
        totalStops: stops.length,
        stopIndex: i,
      },
      language,
    );

    if (decisions.length > 0) {
      curr.decisionLanguage = decisions[0].spoken;
      curr.decisionPlacement = decisions[0].placement;
    }
  }

  const decisionCount = stops.filter(s => s.decisionLanguage).length;
  if (decisionCount > 0) {
    console.log(
      `[DecisionLanguage] Generated ${decisionCount}/${stops.length - 1} decision lines:`,
      stops.filter(s => s.decisionLanguage).map(s =>
        `  ${s.order}. "${s.decisionLanguage?.slice(0, 80)}…"`
      ).join("\n"),
    );
  }

  // =========================================================================
  // STEP 7.9 — MASTERPIECE APPROACH (foreshadow → anticipation → climax)
  // =========================================================================
  // Famous works should feel like CLIMAXES, not checklist items.
  // For each famous work in the tour:
  //   - 2 stops before: inject a foreshadowing line (subtle thematic seed)
  //   - 1 stop before: inject an anticipation beat (open excitement)
  //   - At the masterpiece: inject climax arrival + present-day resonance
  //
  // The visitor should be thinking about the masterpiece BEFORE they see it.
  // =========================================================================

  const masterpieceApproaches = planMasterpieceApproaches(stops, language);

  if (masterpieceApproaches.length > 0) {
    applyMasterpieceApproaches(stops, masterpieceApproaches);
    console.log(
      `[MasterpieceApproach] Planned approach for ${masterpieceApproaches.length} masterpiece(s):`,
      masterpieceApproaches.map(a =>
        `  ⭐ "${a.masterpiece.title}" at stop #${a.masterpieceStopIndex + 1}` +
        ` → foreshadow at #${a.masterpieceStopIndex - 1}, anticipation at #${a.masterpieceStopIndex}`
      ).join("\n"),
    );
  }

  // =========================================================================
  // STEP 7.95 — THREAD TRACKING (2-3 thematic threads across the tour)
  // =========================================================================
  // Select threads that best match the exhibits and theme, then assign
  // each stop to at least one thread. Closing weaves all threads together.
  const tourThreads = selectThreadsForTour(
    selected.map(e => e.exhibit),
    theme,
  );
  assignThreadsToStops(stops, tourThreads);

  if (tourThreads.length > 0) {
    console.log(
      `[ThreadTracking] ${tourThreads.length} threads selected:`,
      tourThreads.map(t => `"${t.label}"`).join(", "),
    );
    for (const t of tourThreads) {
      const mentions = stops.filter(s => s.storyThreadLinks.some(l => l.threadId === t.id));
      console.log(`  • ${t.label}: ${mentions.length} stops`);
    }
  }

  const threadClosingText = generateThreadClosing(tourThreads, stops);

  // =========================================================================
  // STEP 7.97 — SILENCE PLACEMENT at EMOTIONAL PEAK
  // =========================================================================
  // The silence moment should be at the climax stop (or the most emotionally
  // loaded stop), not placed randomly. After the most powerful narration,
  // the guide says "I'm going to be quiet now. Just... be here with it."
  {
    // Find the climax stop (the emotional peak)
    let peakIdx = stops.findIndex(s => s.phase === "climax");
    if (peakIdx < 0) {
      // Fallback: the stop at ~60% of the tour is usually the peak
      peakIdx = Math.floor(stops.length * 0.6);
    }
    // If there's a masterpiece climax, prefer it
    const masterpieceIdx = stops.findIndex(s => s.isMasterpieceClimax);
    if (masterpieceIdx >= 0) peakIdx = masterpieceIdx;

    const peakStop = stops[peakIdx];
    if (peakStop && !peakStop.silenceMoment) {
      peakStop.silenceMoment = {
        placement: "after-narration",
        durationSec: 8,
        framingWhisper: "Just be here with it.",
      };
      console.log(
        `[SilencePlacement] Silence at emotional peak: stop #${peakIdx + 1} "${peakStop.exhibit.title}" (${peakStop.phase})`,
      );
    }
  }

  // =========================================================================
  // STEP 8 — Log personalization summary
  // =========================================================================
  if (visitorProfile) {
    const deepCount = stops.filter(s => s.isDeepStop).length;
    const briefCount = stops.filter(s => !s.isDeepStop).length;
    const avgProfileScore = stops.reduce((a, s) => a + (s.profileScore || 0), 0) / stops.length;
    console.log(
      `[PathPersonalization] Tour shaped by visitor profile:`,
      `\n  deep stops: ${deepCount}, brief stops: ${briefCount}`,
      `\n  avg profile affinity: ${avgProfileScore.toFixed(2)}`,
      `\n  pass-by ratio: ${(visitorProfile.passByRatio * 100).toFixed(0)}%`,
      `\n  max walking-order gap: ${visitorProfile.maxWalkingOrderGap}`,
      `\n  allow detours: ${visitorProfile.allowDetours}`,
    );
  }

  // =========================================================================
  // STEP 9 — Assemble final tour
  // =========================================================================
  const avgTimePerStop = durationMinutes / stops.length;
  const estimatedDurationMin = Math.round(avgTimePerStop * stops.length);

  // =========================================================================
  // STEP 9.5 — Generate JOURNEY-AWARE CLOSING
  // =========================================================================
  // The tour must feel FINISHED, not cut off. The closing reflects on
  // where we started, how understanding changed, what to carry, and
  // optionally suggests where to wander next.
  // =========================================================================

  const climaxStop = stops.find(s => s.phase === "climax") || stops[Math.floor(stops.length * 0.6)];
  const firstStop = stops[0];
  const lastStop = stops[stops.length - 1];

  // Compute unvisited sections by comparing selected section IDs against all
  const visitedSectionIds = new Set(stops.map(s => s.exhibit.section).filter(Boolean));
  const unvisitedSections = allSectionNames.filter(name => !visitedSectionIds.has(name));

  const journeyClosing = generateJourneyClosing({
    theme,
    spine,
    firstStopTitle: firstStop.exhibit.title,
    climaxStopTitle: climaxStop.exhibit.title,
    lastStopTitle: lastStop.exhibit.title,
    totalStops: stops.length,
    hadMasterpieceClimax: stops.some(s => s.isMasterpieceClimax),
    masterpieceTitle: stops.find(s => s.isMasterpieceClimax)?.exhibit.title,
    warmUpTitles: stops.filter(s => s.isWarmUp).map(s => s.exhibit.title),
    museumName,
    durationMinutes,
    unvisitedSections,
    language,
  });

  console.log(
    `[JourneyClosing] Generated journey-aware closing:`,
    `\n  reflection: "${journeyClosing.journeyReflection.slice(0, 80)}…"`,
    `\n  transformation: "${journeyClosing.transformation.slice(0, 80)}…"`,
    `\n  carry-with-you: "${journeyClosing.carryWithYou.slice(0, 80)}…"`,
    `\n  wander: "${journeyClosing.wanderSuggestion.slice(0, 80)}…"`,
  );
  
  // Compute narrative completeness based on stop count
  const narrativeCompleteness = stops.length >= 5 ? 1.0 : stops.length >= 4 ? 0.6 : stops.length >= 3 ? 0.3 : 0.1;
  if (narrativeCompleteness < 1.0) {
    const arcLabel = narrativeCompleteness >= 0.6 ? "shortened" : narrativeCompleteness >= 0.3 ? "minimal" : "stub";
    console.warn(
      `[NarrativeFirst] ${arcLabel} arc: ${stops.length} stops (completeness=${narrativeCompleteness}). ` +
      `A ${stops.length}-stop narrative tour is still better than a flat list.`,
    );
  }

  return {
    theme,
    spine,
    stops,
    threads: tourThreads,
    threadClosing: threadClosingText,
    opening: {
      hook: theme.openingHook[language],
      promise: generatePromise(theme, stops.length, language),
      themeIntroduction: theme.centralQuestion[language],
    },
    closing: {
      reflection: `${theme.closingReflection[language]}${threadClosingText ? ` ${threadClosingText}` : ""}`,
      presentDayConnection: theme.relevance[language],
      humanThankYou: generateThankYou(language),
      endingInsight: spine.endingInsight[language],
    },
    journeyClosing,
    estimatedDurationMin,
    narrativeCompleteness,
  };
}

// =============================================================================
// SPINE PHASE RECONCILIATION
// =============================================================================

/**
 * Reconcile a spine-suggested phase with the positional phase.
 *
 * The spine scores an exhibit for its "best phase" (e.g., an exhibit might be
 * great for "climax"), but we can't have climax before rising. This function
 * ensures the arc always moves forward.
 */
function reconcilePhase(
  positionalPhase: NarrativePhase,
  spineBestPhase: NarrativePhase,
  index: number,
  totalStops: number,
): NarrativePhase {
  const PHASE_ORDER: NarrativePhase[] = ["orientation", "rising", "climax", "reflection"];
  const posIdx = PHASE_ORDER.indexOf(positionalPhase);
  const spineIdx = PHASE_ORDER.indexOf(spineBestPhase);

  // The first stop is ALWAYS orientation
  if (index === 0) return "orientation";
  // The last stop is ALWAYS reflection
  if (index === totalStops - 1) return "reflection";

  // Don't allow the spine to regress the arc (e.g., orientation at stop 6 of 8)
  // Allow the spine to advance by at most one phase beyond positional
  if (spineIdx >= posIdx && spineIdx <= posIdx + 1) {
    return spineBestPhase;
  }

  // Otherwise stick with positional
  return positionalPhase;
}

/**
 * Generate a narrative role that references the spine's emotional/intellectual arc,
 * not just the generic phase description.
 */
function getSpineAwareNarrativeRole(
  exhibit: ExhibitCandidate,
  phase: NarrativePhase,
  spine: NarrativeSpine,
  language: Language,
): string {
  const emotionalBeat = spine.emotionalArc.find(b => b.phase === phase);
  const intellectualStep = spine.intellectualArc.find(s => s.phase === phase);

  if (!emotionalBeat || !intellectualStep) {
    // Fallback to generic role
    return getNarrativeRole(exhibit, phase, spine.theme, language);
  }

  const roles: FullLanguageRecord<string> = langRecord({
    en: `Evokes ${emotionalBeat.feeling} while exploring: "${intellectualStep.idea}"`,
    es: `Evoca ${emotionalBeat.feeling} mientras explora: "${intellectualStep.idea}"`,
    he: `מעורר ${emotionalBeat.feeling} תוך חקירה של: "${intellectualStep.idea}"`,
  });

  return roles[language];
}

/**
 * Generate a narrative role specifically for warm-up stops.
 * These roles emphasize curiosity, intimacy, and scene-setting —
 * not analysis or grandeur.
 */
function getWarmUpNarrativeRole(
  exhibit: ExhibitCandidate,
  stopIndex: number,
  language: Language,
): string {
  // Stop index 1 = first warm-up (introduces time period)
  // Stop index 2 = second warm-up (introduces people)
  if (stopIndex <= 1) {
    const roles: FullLanguageRecord<string> = langRecord({
      en: `Warm-up: introduces the time period and setting through "${exhibit.title}" — a small, curious piece most visitors walk past`,
      es: `Calentamiento: introduce la época y el entorno a través de "${exhibit.title}" — una pieza pequeña y curiosa que la mayoría de los visitantes pasan de largo`,
      he: `חימום: מציג את התקופה והסביבה דרך "${exhibit.title}" — יצירה קטנה וסקרנית שרוב המבקרים עוברים לידה`,
    });
    return roles[language];
  }

  const roles: FullLanguageRecord<string> = langRecord({
    en: `Warm-up: introduces the people and mindset behind the collection through "${exhibit.title}" — building empathy before the big names`,
    es: `Calentamiento: presenta a las personas y la mentalidad detrás de la colección a través de "${exhibit.title}" — construyendo empatía antes de los grandes nombres`,
    he: `חימום: מציג את האנשים והמנטליות מאחורי האוסף דרך "${exhibit.title}" — בונה אמפתיה לפני השמות הגדולים`,
  });
  return roles[language];
}

// =============================================================================
// NARRATIVE ROLE ASSIGNMENT (typed)
// =============================================================================

/**
 * Map NarrativePhase + position → typed NarrativeRole.
 * Same logic as tour-planner's assignNarrativeRole but without exhibit data.
 */
function assignNarrativeRoleFromPhase(
  phase: NarrativePhase,
  stopIndex: number,
  totalStops: number,
): NarrativeRole {
  const isFirst = stopIndex === 0;
  const isLast = stopIndex === totalStops - 1;
  const inFinalThird = stopIndex >= Math.floor(totalStops * (2 / 3));

  if (isFirst) return "orientation";
  if (isLast) return "cooldown";
  if (phase === "climax" && inFinalThird) return "emotional-peak";
  if (phase === "reflection") return "synthesis";
  if (stopIndex === 1) return "foreshadowing";
  if (stopIndex % 3 === 0) return "contrast";
  return "deep-dive";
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
  const roles: Record<NarrativePhase, FullLanguageRecord<string>> = langRecordMap({
    orientation: langRecord({
      en: `Introduces visitors to ${theme.name.en} through an accessible entry point`,
      es: `Presenta a los visitantes ${theme.name.es} a través de un punto de entrada accesible`,
      he: `מציג למבקרים את ${theme.name.he} דרך נקודת כניסה נגישה`,
    }),
    rising: langRecord({
      en: `Builds complexity and raises questions about ${theme.name.en}`,
      es: `Construye complejidad y plantea preguntas sobre ${theme.name.es}`,
      he: `בונה מורכבות ומעלה שאלות על ${theme.name.he}`,
    }),
    climax: langRecord({
      en: `The peak experience — ${theme.name.en} at its most powerful`,
      es: `La experiencia cumbre — ${theme.name.es} en su máxima expresión`,
      he: `חוויית השיא — ${theme.name.he} בעוצמתו המלאה`,
    }),
    reflection: langRecord({
      en: `Connects ${theme.name.en} to present-day meaning and personal relevance`,
      es: `Conecta ${theme.name.es} con el significado actual y la relevancia personal`,
      he: `מחבר את ${theme.name.he} למשמעות של ימינו ולרלוונטיות אישית`,
    }),
  });
  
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
  
  const templates: FullLanguageRecord<{ narration: string; uncertainty: string }> = langRecord({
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
  });
  
  return {
    type,
    label: `The ${type} dimension of ${exhibit.title}`,
    narration: templates[language].narration,
    uncertaintyAcknowledgment: templates[language].uncertainty,
    stopId: exhibit.id,
  };
}

// =============================================================================
// BACK-REFERENCE GENERATOR
// =============================================================================
// Every stop after the first must explicitly reference the previous stop.
// The guide says HOW this stop builds on or contrasts with the last one.
// This makes the tour feel like a continuous conversation, not isolated talks.
// =============================================================================

type BackRefType = "builds_on" | "contrasts_with" | "deepens" | "shifts";

/**
 * Detect the relationship between two consecutive exhibits.
 * Returns the type and a set of detected signals.
 */
function detectRelationship(
  prev: ExhibitCandidate,
  curr: ExhibitCandidate,
): { type: BackRefType; signals: string[] } {
  const signals: string[] = [];

  const prevText = `${prev.description} ${prev.tags?.join(" ") || ""}`.toLowerCase();
  const currText = `${curr.description} ${curr.tags?.join(" ") || ""}`.toLowerCase();

  // --- SAME period / culture / medium → "builds_on" or "deepens" ---
  const samePeriod = prev.period && curr.period && prev.period === curr.period;
  const sameCulture = prev.culture && curr.culture && prev.culture === curr.culture;
  const sameMedium = prev.medium && curr.medium && prev.medium === curr.medium;

  if (samePeriod) signals.push(`same_period:${prev.period}`);
  if (sameCulture) signals.push(`same_culture:${prev.culture}`);
  if (sameMedium) signals.push(`same_medium:${prev.medium}`);

  // --- DIFFERENT period / culture / medium → "contrasts_with" or "shifts" ---
  const diffPeriod = prev.period && curr.period && prev.period !== curr.period;
  const diffCulture = prev.culture && curr.culture && prev.culture !== curr.culture;
  const diffMedium = prev.medium && curr.medium && prev.medium !== curr.medium;

  if (diffPeriod) signals.push(`diff_period:${prev.period}→${curr.period}`);
  if (diffCulture) signals.push(`diff_culture:${prev.culture}→${curr.culture}`);
  if (diffMedium) signals.push(`diff_medium:${prev.medium}→${curr.medium}`);

  // --- Scale / emotional contrast ---
  const prevSmall = /small|miniature|intimate|domestic|portrait|sketch|drawing|letter/i.test(prevText);
  const currLarge = /large|monumental|enormous|massive|grand|colossal/i.test(currText);
  const prevLarge = /large|monumental|enormous|massive|grand|colossal/i.test(prevText);
  const currSmall = /small|miniature|intimate|domestic|portrait|sketch|drawing|letter/i.test(currText);

  if (prevSmall && currLarge) signals.push("scale:small→large");
  if (prevLarge && currSmall) signals.push("scale:large→small");

  // --- Keyword overlap (shared concepts → deepens) ---
  const sharedKeywords = ["power", "beauty", "death", "life", "love", "war", "faith", "light", "nature", "human"];
  const overlap = sharedKeywords.filter(k => prevText.includes(k) && currText.includes(k));
  if (overlap.length > 0) signals.push(`shared:${overlap.join(",")}`);

  // --- Decide type ---
  const sameCount = [samePeriod, sameCulture, sameMedium].filter(Boolean).length;
  const diffCount = [diffPeriod, diffCulture, diffMedium].filter(Boolean).length;
  const hasScaleContrast = signals.some(s => s.startsWith("scale:"));
  const hasShared = overlap.length > 0;

  if (hasScaleContrast || (diffCount >= 2)) {
    return { type: "contrasts_with", signals };
  }
  if (sameCount >= 2 && hasShared) {
    return { type: "deepens", signals };
  }
  if (sameCount >= 1 || hasShared) {
    return { type: "builds_on", signals };
  }
  if (diffCount >= 1) {
    return { type: "shifts", signals };
  }

  // Fallback: use phase progression to decide
  return { type: "builds_on", signals: ["fallback"] };
}

/**
 * Generate a back-reference: a spoken line that explicitly says how this stop
 * relates to the previous one. Returns the text and the relationship type.
 */
function generateBackReference(
  prevStop: NarrativeStop,
  currStop: NarrativeStop,
  theme: TourTheme,
  spine: NarrativeSpine,
  language: Language,
): { text: string; type: BackRefType } {
  const prev = prevStop.exhibit;
  const curr = currStop.exhibit;
  const { type, signals } = detectRelationship(prev, curr);

  // Build the spoken back-reference based on type
  const prevTitle = prev.title;
  const currTitle = curr.title;

  const templates: Record<BackRefType, FullLanguageRecord<string[]>> = langRecordMap({
    builds_on: langRecord({
      en: [
        `We just explored "${prevTitle}". Now "${currTitle}" takes that same idea further — watch how it develops.`,
        `"${prevTitle}" planted a seed. "${currTitle}" is where it grows. Notice the connection.`,
        `What we saw in "${prevTitle}" continues here. "${currTitle}" picks up the thread and carries it forward.`,
        `Think back to "${prevTitle}" for a moment. "${currTitle}" is the next chapter of that same story.`,
        `"${prevTitle}" opened a door. Now "${currTitle}" walks us through it — same theme, new perspective.`,
      ],
      es: [
        `Acabamos de explorar "${prevTitle}". Ahora "${currTitle}" lleva esa misma idea más lejos — observa cómo se desarrolla.`,
        `"${prevTitle}" plantó una semilla. "${currTitle}" es donde crece. Nota la conexión.`,
        `Lo que vimos en "${prevTitle}" continúa aquí. "${currTitle}" recoge el hilo y lo lleva adelante.`,
        `Piensa en "${prevTitle}" por un momento. "${currTitle}" es el siguiente capítulo de esa misma historia.`,
        `"${prevTitle}" abrió una puerta. Ahora "${currTitle}" nos lleva a través de ella — mismo tema, nueva perspectiva.`,
      ],
      he: [
        `הרגע חקרנו את "${prevTitle}". עכשיו "${currTitle}" לוקח את אותו רעיון הלאה — שים לב איך הוא מתפתח.`,
        `"${prevTitle}" שתל זרע. "${currTitle}" הוא המקום שבו הוא צומח. שים לב לקשר.`,
        `מה שראינו ב"${prevTitle}" ממשיך כאן. "${currTitle}" תופס את החוט וממשיך אותו.`,
        `תחשוב על "${prevTitle}" לרגע. "${currTitle}" הוא הפרק הבא של אותו סיפור.`,
        `"${prevTitle}" פתח דלת. עכשיו "${currTitle}" מוביל אותנו דרכה — אותו נושא, נקודת מבט חדשה.`,
      ],
    }),
    contrasts_with: langRecord({
      en: [
        `"${prevTitle}" was one world. "${currTitle}" is the opposite — and that contrast is the point.`,
        `Notice the shift. After "${prevTitle}", "${currTitle}" feels completely different. The artists saw the world through opposite lenses.`,
        `If "${prevTitle}" whispered, "${currTitle}" shouts. Feel the difference — that tension is what makes this tour come alive.`,
        `We've gone from "${prevTitle}" to something entirely different. "${currTitle}" challenges everything the last piece said.`,
        `"${prevTitle}" and "${currTitle}" are in conversation — but they disagree about almost everything. That's exactly why they're both here.`,
      ],
      es: [
        `"${prevTitle}" era un mundo. "${currTitle}" es lo opuesto — y ese contraste es el punto.`,
        `Nota el cambio. Después de "${prevTitle}", "${currTitle}" se siente completamente diferente. Los artistas veían el mundo con lentes opuestos.`,
        `Si "${prevTitle}" susurraba, "${currTitle}" grita. Siente la diferencia — esa tensión es lo que da vida al tour.`,
        `Hemos pasado de "${prevTitle}" a algo totalmente diferente. "${currTitle}" desafía todo lo que dijo la pieza anterior.`,
        `"${prevTitle}" y "${currTitle}" están en conversación — pero no están de acuerdo en casi nada. Por eso están aquí.`,
      ],
      he: [
        `"${prevTitle}" היה עולם אחד. "${currTitle}" הוא ההפך — והניגוד הזה הוא העניין.`,
        `שים לב לשינוי. אחרי "${prevTitle}", "${currTitle}" מרגיש שונה לגמרי. האמנים ראו את העולם דרך עדשות הפוכות.`,
        `אם "${prevTitle}" לחש, "${currTitle}" צועק. תרגיש את ההבדל — המתח הזה הוא מה שמחיה את הסיור.`,
        `עברנו מ"${prevTitle}" למשהו שונה לחלוטין. "${currTitle}" מאתגר הכל שהיצירה הקודמת אמרה.`,
        `"${prevTitle}" ו"${currTitle}" בשיחה — אבל הם חולקים על כמעט הכל. בדיוק בגלל זה שניהם כאן.`,
      ],
    }),
    deepens: langRecord({
      en: [
        `"${prevTitle}" showed us the surface. "${currTitle}" takes us underneath — same subject, deeper truth.`,
        `We're staying in the same world as "${prevTitle}", but "${currTitle}" peels back another layer. Look closer.`,
        `"${prevTitle}" asked a question. "${currTitle}" doesn't answer it — it asks a harder one.`,
        `Think of "${prevTitle}" as the first verse. "${currTitle}" is the chorus — same melody, more resonance.`,
        `"${prevTitle}" introduced the idea. "${currTitle}" lives inside it. We're going deeper, not wider.`,
      ],
      es: [
        `"${prevTitle}" nos mostró la superficie. "${currTitle}" nos lleva debajo — mismo tema, verdad más profunda.`,
        `Nos quedamos en el mismo mundo que "${prevTitle}", pero "${currTitle}" quita otra capa. Mira más cerca.`,
        `"${prevTitle}" hizo una pregunta. "${currTitle}" no la responde — hace una más difícil.`,
        `Piensa en "${prevTitle}" como el primer verso. "${currTitle}" es el coro — misma melodía, más resonancia.`,
        `"${prevTitle}" presentó la idea. "${currTitle}" vive dentro de ella. Vamos más profundo, no más ancho.`,
      ],
      he: [
        `"${prevTitle}" הראה לנו את פני השטח. "${currTitle}" לוקח אותנו מתחת — אותו נושא, אמת עמוקה יותר.`,
        `אנחנו נשארים באותו עולם כמו "${prevTitle}", אבל "${currTitle}" מקלף עוד שכבה. תסתכל מקרוב.`,
        `"${prevTitle}" שאל שאלה. "${currTitle}" לא עונה עליה — הוא שואל אחת קשה יותר.`,
        `תחשוב על "${prevTitle}" כבית הראשון. "${currTitle}" הוא הפזמון — אותו מנגינה, יותר תהודה.`,
        `"${prevTitle}" הציג את הרעיון. "${currTitle}" חי בתוכו. אנחנו הולכים עמוק יותר, לא רחוק יותר.`,
      ],
    }),
    shifts: langRecord({
      en: [
        `We're shifting gears. "${prevTitle}" belonged to one chapter; "${currTitle}" opens another. Stay with me — the connection will become clear.`,
        `"${prevTitle}" was about one thing. "${currTitle}" moves us somewhere new — but both serve the same story we're telling.`,
        `The mood changes here. After "${prevTitle}", "${currTitle}" takes us in a different direction. Trust the path.`,
        `"${prevTitle}" set one tone. "${currTitle}" changes it — not randomly, but deliberately. The story needs this turn.`,
        `We're moving from "${prevTitle}" into new territory with "${currTitle}". Different feel, same journey. Watch how they rhyme.`,
      ],
      es: [
        `Cambiamos de marcha. "${prevTitle}" pertenecía a un capítulo; "${currTitle}" abre otro. Quédate conmigo — la conexión se aclarará.`,
        `"${prevTitle}" trataba de una cosa. "${currTitle}" nos lleva a un lugar nuevo — pero ambos sirven a la misma historia.`,
        `El ambiente cambia aquí. Después de "${prevTitle}", "${currTitle}" nos lleva en otra dirección. Confía en el camino.`,
        `"${prevTitle}" estableció un tono. "${currTitle}" lo cambia — no al azar, sino deliberadamente. La historia necesita este giro.`,
        `Nos movemos de "${prevTitle}" a nuevo territorio con "${currTitle}". Sensación diferente, mismo viaje.`,
      ],
      he: [
        `אנחנו מחליפים הילוך. "${prevTitle}" שייך לפרק אחד; "${currTitle}" פותח אחר. תישאר איתי — הקשר יתבהר.`,
        `"${prevTitle}" היה על דבר אחד. "${currTitle}" מזיז אותנו למקום חדש — אבל שניהם משרתים את אותו סיפור.`,
        `האווירה משתנה כאן. אחרי "${prevTitle}", "${currTitle}" לוקח אותנו לכיוון אחר. תסמוך על הדרך.`,
        `"${prevTitle}" קבע טון אחד. "${currTitle}" משנה אותו — לא באקראי, אלא בכוונה. הסיפור צריך את הפנייה הזו.`,
        `אנחנו עוברים מ"${prevTitle}" לטריטוריה חדשה עם "${currTitle}". תחושה שונה, אותו מסע.`,
      ],
    }),
  });

  const options = templates[type][language];
  const text = options[Math.floor(Math.random() * options.length)];

  return { text, type };
}

function generateForwardTransition(
  current: NarrativeStop,
  next: NarrativeStop,
  theme: TourTheme,
  language: Language
): string {
  const templates: FullLanguageRecord<string[]> = langRecord({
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
  });
  
  return selectRandom(templates[language]).replace("{next}", next.exhibit.title);
}

function generatePromise(theme: TourTheme, stopCount: number, language: Language): string {
  const templates: FullLanguageRecord<string> = langRecord({
    en: `Over the next ${stopCount} stops, we'll explore ${theme.name.en} — and by the end, you'll see this museum in a whole new way. If at any point you want to change direction, skip ahead, or dive deeper into something, just ask. This is your tour — I'm here to follow your lead.`,
    es: `Durante las próximas ${stopCount} paradas, exploraremos ${theme.name.es} — y al final, verás este museo de una manera completamente nueva. Si en algún momento quieres cambiar de dirección, adelantarte o profundizar en algo, solo pregunta. Este es tu tour — estoy aquí para seguir tu ritmo.`,
    he: `במהלך ${stopCount} התחנות הבאות, נחקור את ${theme.name.he} — ובסוף, תראה את המוזיאון הזה באופן חדש לגמרי. אם בכל שלב תרצה לשנות כיוון, לדלג קדימה, או להתעמק במשהו, פשוט תשאל. זה הסיור שלך — אני כאן ללכת איתך.`,
  });
  
  return templates[language];
}

function generateThankYou(language: Language): string {
  const templates: FullLanguageRecord<string[]> = langRecord({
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
  });
  
  return selectRandom(templates[language]);
}

// =============================================================================
// EXPORTS
// =============================================================================

export {
  buildNarrativeFirstTour as default,
};
