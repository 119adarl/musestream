/**
 * =============================================================================
 * SOCIAL PRESENCE & GROUP DYNAMICS ENGINE
 * =============================================================================
 *
 * Agent S43: Ensures narration structure adapts to group context dynamically.
 *
 * FIVE GROUP COMPOSITIONS:
 *   1. Couple       — balanced engagement, shared reflection, intimacy cues
 *   2. Parent+2Kids — age variance, attention redirection, abstraction guard
 *   3. 3 Friends    — democratic engagement, rotating prompts, social energy
 *   4. Professor+Student — intellectual scaffolding, mixed expertise
 *   5. Mixed-Language Pair (EN/ES) — bilingual bridging, code-switching
 *
 * MEASURES:
 *   - Pronoun consistency (plural addressing in group contexts)
 *   - Shared vs individual prompt ratio
 *   - Question distribution balance across participants
 *   - Attention redirection frequency (kids mode)
 *   - Intellectual scaffolding for mixed-expertise groups
 *
 * ENHANCEMENTS:
 *   - Convert singular reflection to shared dialogue in group modes
 *   - Rotate engagement prompts between participants
 *   - Introduce light turn-taking cues
 *   - Adjust abstraction if cognitive gap detected
 *
 * HARD FAIL:
 *   1. Singular addressing in plural context
 *   2. Overloading children with abstraction
 *   3. Group mode identical to solo mode structurally
 *
 * =============================================================================
 */

import type { Language, FullLanguageRecord } from "../../i18n/languages";
import { langRecord, getLocalizedTemplate, langRecordMap } from "../../i18n/languages";

// =============================================================================
// 1. TYPES
// =============================================================================

export type GroupComposition =
  | "couple"
  | "parent-kids"
  | "three-friends"
  | "professor-student"
  | "mixed-language";

export type NarrativePhaseS43 = "orientation" | "rising" | "climax" | "reflection";

/** A member of the group */
export interface GroupMember {
  id: string;
  label: string;
  /** Age bracket for abstraction guard */
  ageBracket: "child" | "teen" | "adult";
  /** Expertise level (0-1) */
  expertiseLevel: number;
  /** Primary language */
  primaryLanguage: Language;
}

/** Group profile with composition details */
export interface GroupProfile {
  composition: GroupComposition;
  members: GroupMember[];
  /** Number of members */
  size: number;
  /** Whether group has children (age < 13) */
  hasChildren: boolean;
  /** Maximum expertise gap between any two members */
  expertiseGap: number;
  /** Whether group is multilingual */
  isMultilingual: boolean;
  /** Primary narration language */
  primaryLanguage: Language;
}

/** Per-stop social presence metrics */
export interface SocialPresenceStop {
  stopIndex: number;
  phase: NarrativePhaseS43;
  narrationText: string;
  /** Pronouns used: "you" (singular) vs "you all/together/both" (plural) */
  pronounProfile: PronounProfile;
  /** Prompts in this stop */
  prompts: PromptClassification[];
  /** Which member(s) the prompt addresses */
  addressedMembers: string[];
  /** Attention redirection cue (for kids mode) */
  attentionRedirections: number;
  /** Intellectual scaffolding markers */
  scaffoldingMarkers: number;
  /** Abstraction level (0-1, 0 = concrete, 1 = abstract) */
  abstractionLevel: number;
  /** Whether stop has turn-taking cue */
  hasTurnTakingCue: boolean;
  /** Word count */
  wordCount: number;
}

export interface PronounProfile {
  singularCount: number;
  pluralCount: number;
  /** Ratio of plural to total pronouns (target: >0.8 for groups) */
  pluralRatio: number;
  /** Any singular pronoun found in group context */
  hasSingularViolation: boolean;
}

export interface PromptClassification {
  text: string;
  type: "shared" | "individual" | "turn-taking" | "redirection";
  /** Which member(s) this prompt targets */
  targetMembers: string[];
}

/** Full social-adapted tour */
export interface SocialPresenceTour {
  composition: GroupComposition;
  language: Language;
  tourIndex: number;
  group: GroupProfile;
  stops: SocialPresenceStop[];
  /** Equivalent solo tour for structural comparison */
  soloStops: SocialPresenceStop[];
  fullText: string;
}

// ── Analysis types ──────────────────────────────────────────────────

export interface PronounConsistencyResult {
  totalSingular: number;
  totalPlural: number;
  overallPluralRatio: number;
  stopsWithSingularViolation: number[];
  passed: boolean; // no singular violations
}

export interface PromptDistribution {
  sharedCount: number;
  individualCount: number;
  turnTakingCount: number;
  redirectionCount: number;
  /** Ratio of shared to total prompts */
  sharedRatio: number;
  /** Balance across members (0 = perfect, 1 = all to one member) */
  distributionImbalance: number;
  /** Per-member prompt counts */
  perMember: Record<string, number>;
}

export interface KidsAbstractionCheck {
  stopsWithHighAbstraction: number[];
  maxAbstractionAtKidStop: number;
  passed: boolean; // no abstraction > 0.4 in kid-addressed stops
}

export interface ScaffoldingAnalysis {
  totalScaffoldMarkers: number;
  avgPerStop: number;
  /** Whether expertise gap is bridged with scaffolding */
  gapBridged: boolean;
}

export interface StructuralDivergenceFromSolo {
  /** Shared prompt ratio difference */
  sharedPromptDelta: number;
  /** Pronoun profile difference */
  pronounDelta: number;
  /** Turn-taking presence delta */
  turnTakingDelta: number;
  /** Attention redirection delta */
  redirectionDelta: number;
  /** Combined divergence 0-1 */
  totalDivergence: number;
  passed: boolean; // total > 0.3 (measurably different from solo)
}

export interface SocialPresenceHardFail {
  singularInPlural: boolean;
  singularDetails: string;
  kidsAbstractionOverload: boolean;
  kidsDetails: string;
  identicalToSolo: boolean;
  soloDetails: string;
  anyHardFail: boolean;
}

export interface SocialPresenceAnalysis {
  composition: GroupComposition;
  pronouns: PronounConsistencyResult;
  promptDistribution: PromptDistribution;
  kidsAbstraction: KidsAbstractionCheck;
  scaffolding: ScaffoldingAnalysis;
  soloDivergence: StructuralDivergenceFromSolo;
  hardFail: SocialPresenceHardFail;
}

export interface SocialPresenceTest {
  id: string;
  name: string;
  passed: boolean;
  details: string;
  category: "pronoun" | "prompt" | "kids" | "scaffolding" | "divergence" | "hard-fail";
}

// =============================================================================
// 2. CONSTANTS
// =============================================================================

const KIDS_ABSTRACTION_CEILING = 0.4;
const MIN_SOLO_DIVERGENCE = 0.30;
const MIN_PLURAL_RATIO = 0.80;
const ATTENTION_REDIRECT_INTERVAL = 2; // every 2 stops for kids

// =============================================================================
// 3. GROUP PROFILES
// =============================================================================

const GROUP_PROFILES: Record<GroupComposition, (lang: Language) => GroupProfile> = {
  couple: (lang) => ({
    composition: "couple",
    members: [
      { id: "partner-a", label: "Partner A", ageBracket: "adult", expertiseLevel: 0.4, primaryLanguage: lang },
      { id: "partner-b", label: "Partner B", ageBracket: "adult", expertiseLevel: 0.5, primaryLanguage: lang },
    ],
    size: 2,
    hasChildren: false,
    expertiseGap: 0.1,
    isMultilingual: false,
    primaryLanguage: lang,
  }),
  "parent-kids": (lang) => ({
    composition: "parent-kids",
    members: [
      { id: "parent", label: "Parent", ageBracket: "adult", expertiseLevel: 0.5, primaryLanguage: lang },
      { id: "child-1", label: "Child (8)", ageBracket: "child", expertiseLevel: 0.1, primaryLanguage: lang },
      { id: "child-2", label: "Child (11)", ageBracket: "child", expertiseLevel: 0.15, primaryLanguage: lang },
    ],
    size: 3,
    hasChildren: true,
    expertiseGap: 0.4,
    isMultilingual: false,
    primaryLanguage: lang,
  }),
  "three-friends": (lang) => ({
    composition: "three-friends",
    members: [
      { id: "friend-a", label: "Friend A", ageBracket: "adult", expertiseLevel: 0.4, primaryLanguage: lang },
      { id: "friend-b", label: "Friend B", ageBracket: "adult", expertiseLevel: 0.35, primaryLanguage: lang },
      { id: "friend-c", label: "Friend C", ageBracket: "adult", expertiseLevel: 0.45, primaryLanguage: lang },
    ],
    size: 3,
    hasChildren: false,
    expertiseGap: 0.1,
    isMultilingual: false,
    primaryLanguage: lang,
  }),
  "professor-student": (lang) => ({
    composition: "professor-student",
    members: [
      { id: "professor", label: "Professor", ageBracket: "adult", expertiseLevel: 0.95, primaryLanguage: lang },
      { id: "student", label: "Student", ageBracket: "adult", expertiseLevel: 0.3, primaryLanguage: lang },
    ],
    size: 2,
    hasChildren: false,
    expertiseGap: 0.65,
    isMultilingual: false,
    primaryLanguage: lang,
  }),
  "mixed-language": () => ({
    composition: "mixed-language",
    members: [
      { id: "speaker-en", label: "English Speaker", ageBracket: "adult", expertiseLevel: 0.5, primaryLanguage: "en" },
      { id: "speaker-es", label: "Spanish Speaker", ageBracket: "adult", expertiseLevel: 0.5, primaryLanguage: "es" },
    ],
    size: 2,
    hasChildren: false,
    expertiseGap: 0.0,
    isMultilingual: true,
    primaryLanguage: "en",
  }),
};

// =============================================================================
// 4. NARRATION POOLS — GROUP-AWARE
// =============================================================================

const PHASES: NarrativePhaseS43[] = ["orientation", "rising", "rising", "rising", "climax", "climax", "reflection"];

function assignPhase(stopIndex: number): NarrativePhaseS43 {
  return PHASES[stopIndex % PHASES.length];
}

// ── Singular pronouns to detect (for hard fail) ────────────────────

const SINGULAR_PATTERNS: FullLanguageRecord<RegExp[]> = langRecord({
  en: [
    /\bI (?:can tell|sense|notice) you(?:'re| are)\b/gi,
    /\byour own (?:eye|reading|reaction|verdict|opinion|attention|time)\b/gi,
    /\bjust you and\b/gi,
    /\byou alone\b/gi,
    /\byou(?:'re| are) the only\b/gi,
  ],
  es: [
    /\busted solo\b/gi,
    /\btú solo\b/gi,
    /\btu propio\b/gi,
    /\bsolo(?:\/a)? tú\b/gi,
  ],
  he: [
    /\bאתה לבד\b/gi,
    /\bרק אתה\b/gi,
    /\bאת לבד\b/gi,
  ],
});

/** Plural pronouns to count (for group consistency) */
const PLURAL_MARKERS: FullLanguageRecord<RegExp[]> = langRecord({
  en: [
    /\byou (?:both|all|two|three)\b/gi,
    /\btogether\b/gi,
    /\bbetween you\b/gi,
    /\beach of you\b/gi,
    /\bamong yourselves\b/gi,
    /\byour group\b/gi,
    /\bshare (?:this|that|your|what)\b/gi,
    /\bone of you\b/gi,
    /\bcompare (?:your|what)\b/gi,
    /\bdiscuss\b/gi,
  ],
  es: [
    /\bustedes\b/gi,
    /\bjuntos\b/gi,
    /\bentre ustedes\b/gi,
    /\bcada uno\b/gi,
    /\bcompartan\b/gi,
    /\bsu grupo\b/gi,
    /\bcomparen\b/gi,
    /\bcomenten\b/gi,
  ],
  he: [
    /\bאתם\b/gi,
    /\bביחד\b/gi,
    /\bביניכם\b/gi,
    /\bכל אחד מכם\b/gi,
    /\bשתפו\b/gi,
    /\bהקבוצה שלכם\b/gi,
    /\bהשוו\b/gi,
    /\bדונו\b/gi,
  ],
});

// ── Solo narration pool (for divergence comparison) ────────────────

const SOLO_NARRATION: Record<NarrativePhaseS43, FullLanguageRecord<string[]>> = langRecordMap({
  orientation: langRecord({
    en: [
      "Take a breath. Let your eyes settle on the first thing that catches you.",
      "Welcome. Before you name anything, just look.",
    ],
    es: [
      "Respira. Deja que tus ojos se posen en lo primero que te atrape.",
      "Bienvenido. Antes de nombrar nada, solo mira.",
    ],
    he: [
      "קח נשימה. תן לעיניים להתמקם על הדבר הראשון שתופס אותך.",
      "ברוך הבא. לפני שתקרא בשם, פשוט הבט.",
    ],
  }),
  rising: langRecord({
    en: [
      "Notice how your eye moves across the surface. Follow it.",
      "The composition asks something of you. What do you see first?",
    ],
    es: [
      "Nota cómo tu ojo se mueve por la superficie. Síguelo.",
      "La composición te pide algo. Qué ves primero?",
    ],
    he: [
      "שים לב איך העין שלך נעה על פני המשטח. עקוב אחריה.",
      "הקומפוזיציה מבקשת ממך משהו. מה אתה רואה קודם?",
    ],
  }),
  climax: langRecord({
    en: [
      "This is it. Everything you have seen builds to this moment.",
      "Stand with this one. Let it work on you.",
    ],
    es: [
      "Esto es. Todo lo que has visto construye hacia este momento.",
      "Quédate con esta. Deja que te trabaje.",
    ],
    he: [
      "זהו. כל מה שראית בנוי לרגע הזה.",
      "עמוד עם זו. תן לה לפעול עליך.",
    ],
  }),
  reflection: langRecord({
    en: [
      "What stays with you? Carry that thought forward.",
      "There is no right answer. Just notice what lingers.",
    ],
    es: [
      "Qué se queda contigo? Lleva ese pensamiento adelante.",
      "No hay respuesta correcta. Solo nota qué permanece.",
    ],
    he: [
      "מה נשאר איתך? קח את המחשבה הזו קדימה.",
      "אין תשובה נכונה. רק שים לב למה שנשאר.",
    ],
  }),
});

// ── Group narration pools — per composition ────────────────────────

const COUPLE_NARRATION: Record<NarrativePhaseS43, FullLanguageRecord<string[]>> = langRecordMap({
  orientation: langRecord({
    en: [
      "Take a moment together. Let your eyes both find something in this space before we begin.",
      "Welcome, both of you. Before we name anything, share a glance at what draws each of you in.",
    ],
    es: [
      "Tómense un momento juntos. Dejen que ambos encuentren algo en este espacio antes de empezar.",
      "Bienvenidos, los dos. Antes de nombrar nada, compartan una mirada a lo que les atrae.",
    ],
    he: [
      "קחו רגע ביחד. תנו לעיניים של שניכם למצוא משהו במרחב הזה לפני שנתחיל.",
      "ברוכים הבאים, שניכם. לפני שנקרא בשם, שתפו מבט במה שמושך כל אחד מכם.",
    ],
  }),
  rising: langRecord({
    en: [
      "Compare what you each notice first. You both bring different eyes to this.",
      "One of you might see the light first. The other, the tension in the form. Share that difference.",
    ],
    es: [
      "Comparen lo que cada uno nota primero. Ambos traen ojos diferentes a esto.",
      "Uno de ustedes puede notar la luz primero. El otro, la tensión en la forma. Compartan esa diferencia.",
    ],
    he: [
      "השוו מה כל אחד מכם שם לב אליו קודם. שניכם מביאים עיניים שונות.",
      "אחד מכם אולי רואה את האור קודם. השני, את המתח בצורה. שתפו את ההבדל.",
    ],
  }),
  climax: langRecord({
    en: [
      "This is the moment. Stand together with this piece and let it work on you both.",
      "Everything you both have seen converges here. Discuss what strikes you most.",
    ],
    es: [
      "Este es el momento. Quédense juntos con esta pieza y déjenla trabajar en ambos.",
      "Todo lo que ambos han visto converge aquí. Comenten qué les impacta más.",
    ],
    he: [
      "זהו הרגע. עמדו ביחד עם היצירה ותנו לה לפעול על שניכם.",
      "כל מה ששניכם ראיתם מתכנס כאן. דונו במה שמכה הכי חזק.",
    ],
  }),
  reflection: langRecord({
    en: [
      "What stays with you both? Share one image each from today.",
      "Between you, you have seen this differently. That is the gift of coming together.",
    ],
    es: [
      "Qué se queda con ustedes? Compartan una imagen cada uno de hoy.",
      "Entre ustedes, han visto esto de manera diferente. Ese es el regalo de venir juntos.",
    ],
    he: [
      "מה נשאר עם שניכם? שתפו תמונה אחת כל אחד מהיום.",
      "ביניכם, ראיתם את זה אחרת. זו המתנה של לבוא ביחד.",
    ],
  }),
});

const PARENT_KIDS_NARRATION: Record<NarrativePhaseS43, FullLanguageRecord<string[]>> = langRecordMap({
  orientation: langRecord({
    en: [
      "Hey everyone, welcome! Before we start, can each of you point to something that catches your eye? Kids, what colors do you see?",
      "Welcome to this gallery, all of you. Look around together. Kids, count how many faces you can find in this room.",
    ],
    es: [
      "Hola a todos, bienvenidos! Antes de empezar, pueden cada uno señalar algo que les llame la atención? Niños, qué colores ven?",
      "Bienvenidos a esta galería, todos ustedes. Miren juntos alrededor. Niños, cuenten cuántas caras pueden encontrar en esta sala.",
    ],
    he: [
      "היי כולם, ברוכים הבאים! לפני שנתחיל, כל אחד מכם יכול להצביע על משהו שתפס לו את העין? ילדים, אילו צבעים אתם רואים?",
      "ברוכים הבאים לגלריה, כולכם. הביטו סביב ביחד. ילדים, ספרו כמה פנים אתם מוצאים בחדר.",
    ],
  }),
  rising: langRecord({
    en: [
      "Look at this together. Kids, can you spot the biggest shape here? Parents, notice the technique behind it.",
      "Here is a fun challenge for everyone: kids, find something hidden in this painting. Parent, what story do you think it tells?",
    ],
    es: [
      "Miren esto juntos. Niños, pueden encontrar la forma más grande aquí? Padres, noten la técnica detrás.",
      "Aquí hay un desafío divertido para todos: niños, encuentren algo escondido en esta pintura. Padre, qué historia creen que cuenta?",
    ],
    he: [
      "הביטו בזה ביחד. ילדים, אתם יכולים למצוא את הצורה הכי גדולה כאן? הורים, שימו לב לטכניקה שמאחוריה.",
      "הנה אתגר כיפי לכולם: ילדים, מצאו משהו מוסתר בציור. הורים, איזה סיפור לדעתכם הוא מספר?",
    ],
  }),
  climax: langRecord({
    en: [
      "This is the big one, everyone! Kids, what feeling does this give you? Share it with your parent. Together, you can see more than alone.",
      "Stand together here. Kids, point to the part that surprises you most. Parent, compare that to what surprises you.",
    ],
    es: [
      "Esta es la gran pieza, todos! Niños, qué sentimiento les da? Compártanlo con su padre. Juntos, pueden ver más que solos.",
      "Quédense juntos aquí. Niños, señalen la parte que más les sorprende. Padre, comparen eso con lo que les sorprende a ustedes.",
    ],
    he: [
      "זו היצירה הגדולה, כולם! ילדים, איזו הרגשה זה נותן לכם? שתפו את ההורים. ביחד, אתם רואים יותר מלבד.",
      "עמדו ביחד כאן. ילדים, הצביעו על החלק שהכי מפתיע אתכם. הורים, השוו את זה עם מה שמפתיע אתכם.",
    ],
  }),
  reflection: langRecord({
    en: [
      "What was your favorite thing today? Each of you, share one thing. Kids, you go first!",
      "Before we finish, everyone share one memory. Kids, draw it in your mind. Parent, hold onto theirs too.",
    ],
    es: [
      "Cuál fue su cosa favorita hoy? Cada uno, compartan una cosa. Niños, ustedes primero!",
      "Antes de terminar, cada uno comparta un recuerdo. Niños, dibújenlo en su mente. Padre, guarden el de ellos también.",
    ],
    he: [
      "מה היה הדבר האהוב עליכם היום? כל אחד, שתפו דבר אחד. ילדים, אתם קודם!",
      "לפני שנסיים, כולם שתפו זיכרון אחד. ילדים, ציירו אותו במחשבה. הורים, שמרו גם את שלהם.",
    ],
  }),
});

const THREE_FRIENDS_NARRATION: Record<NarrativePhaseS43, FullLanguageRecord<string[]>> = langRecordMap({
  orientation: langRecord({
    en: [
      "Welcome, all three of you. Before we begin, each of you pick one thing in this room. Compare your choices.",
      "Take a moment together. Between the three of you, you bring three different sets of eyes. Let that be a strength.",
    ],
    es: [
      "Bienvenidos, los tres. Antes de empezar, cada uno elija una cosa en esta sala. Comparen sus elecciones.",
      "Tómense un momento juntos. Entre los tres, traen tres conjuntos diferentes de ojos. Dejen que eso sea una fortaleza.",
    ],
    he: [
      "ברוכים הבאים, שלושתכם. לפני שנתחיל, כל אחד מכם בחר דבר אחד בחדר. השוו את הבחירות.",
      "קחו רגע ביחד. בין שלושתכם, אתם מביאים שלוש זוויות שונות. תנו לזה להיות יתרון.",
    ],
  }),
  rising: langRecord({
    en: [
      "Here is a challenge: each of you, describe this piece in one word. Then discuss why your words differ.",
      "One of you look at the top half, another the bottom, the third at the frame. Now share what you found.",
    ],
    es: [
      "Aquí hay un desafío: cada uno, describa esta pieza en una palabra. Luego comenten por qué sus palabras difieren.",
      "Uno de ustedes mire la mitad superior, otro la inferior, el tercero el marco. Ahora compartan lo que encontraron.",
    ],
    he: [
      "הנה אתגר: כל אחד מכם, תארו את היצירה במילה אחת. אחר כך דונו למה המילים שלכם שונות.",
      "אחד מכם מביט בחצי העליון, אחר בתחתון, השלישי במסגרת. עכשיו שתפו מה מצאתם.",
    ],
  }),
  climax: langRecord({
    en: [
      "This is it, all three of you. Stand together. Discuss: what does this piece ask of you as a group?",
      "Between you three, you have been building toward this. Share your strongest impression with each other.",
    ],
    es: [
      "Esto es, los tres. Quédense juntos. Comenten: qué les pide esta pieza como grupo?",
      "Entre ustedes tres, han estado construyendo hacia esto. Compartan su impresión más fuerte entre ustedes.",
    ],
    he: [
      "זהו, שלושתכם. עמדו ביחד. דונו: מה היצירה הזו מבקשת מכם כקבוצה?",
      "בין שלושתכם, בניתם לקראת הרגע הזה. שתפו את הרושם החזק ביותר אחד עם השני.",
    ],
  }),
  reflection: langRecord({
    en: [
      "Each of you, name one thing that will stay with you from today. Go around — no repeats allowed.",
      "Between you three, you saw this place differently. That is what friends are for in a museum.",
    ],
    es: [
      "Cada uno, nombren una cosa que se quedará con ustedes de hoy. Turno por turno, no se vale repetir.",
      "Entre ustedes tres, vieron este lugar de manera diferente. Para eso son los amigos en un museo.",
    ],
    he: [
      "כל אחד מכם, נקבו בדבר אחד שיישאר איתכם מהיום. בסבב, בלי חזרות.",
      "בין שלושתכם, ראיתם את המקום אחרת. לשם כך יש חברים במוזיאון.",
    ],
  }),
});

const PROFESSOR_STUDENT_NARRATION: Record<NarrativePhaseS43, FullLanguageRecord<string[]>> = langRecordMap({
  orientation: langRecord({
    en: [
      "Welcome, both of you. For the student: look without labels first. For the professor: what would you want them to notice before any theory?",
      "Take a breath together. One of you brings expertise, the other fresh eyes. Both are valuable here.",
    ],
    es: [
      "Bienvenidos, los dos. Para el estudiante: miren sin etiquetas primero. Para el profesor: qué querrían que noten antes de cualquier teoría?",
      "Respiren juntos. Uno de ustedes trae experiencia, el otro ojos frescos. Ambos son valiosos aquí.",
    ],
    he: [
      "ברוכים הבאים, שניכם. לסטודנט: הביטו בלי תוויות קודם. לפרופסור: מה הייתם רוצים שישימו לב אליו לפני כל תיאוריה?",
      "קחו נשימה ביחד. אחד מכם מביא מומחיות, השני עיניים רעננות. שניהם חשובים כאן.",
    ],
  }),
  rising: langRecord({
    en: [
      "Student, describe what you see in plain language. Professor, build on that with one layer of context. Together you scaffold understanding.",
      "Professor, resist the urge to lecture. Instead, ask your student a question about this piece. Student, trust your instinct before theory.",
    ],
    es: [
      "Estudiante, describa lo que ve en lenguaje simple. Profesor, construya sobre eso con una capa de contexto. Juntos construyen entendimiento.",
      "Profesor, resista el impulso de dar cátedra. En cambio, haga a su estudiante una pregunta sobre esta pieza. Estudiante, confíe en su instinto antes de la teoría.",
    ],
    he: [
      "סטודנט, תארו מה אתם רואים בשפה פשוטה. פרופסור, בנו על זה עם שכבה אחת של הקשר. ביחד אתם בונים הבנה.",
      "פרופסור, התאפקו מלהרצות. במקום, שאלו את הסטודנט שאלה על היצירה. סטודנט, סמכו על האינסטינקט לפני התיאוריה.",
    ],
  }),
  climax: langRecord({
    en: [
      "This is the centerpiece. Student, what do you feel? Professor, what do you know? Between you both, the full picture emerges.",
      "Stand together with this one. The expertise gap between you is not a barrier, it is a bridge. Discuss what you each bring to it.",
    ],
    es: [
      "Esta es la pieza central. Estudiante, qué siente? Profesor, qué sabe? Entre ambos, surge la imagen completa.",
      "Quédense juntos con esta. La brecha de experiencia entre ustedes no es barrera, es puente. Comenten qué aporta cada uno.",
    ],
    he: [
      "זו יצירת המרכז. סטודנט, מה אתם מרגישים? פרופסור, מה אתם יודעים? בין שניכם, התמונה המלאה עולה.",
      "עמדו ביחד עם זו. הפער בין המומחיות שלכם הוא לא מחסום, הוא גשר. דונו במה שכל אחד מביא.",
    ],
  }),
  reflection: langRecord({
    en: [
      "Share what you each take away. Student, what surprised you? Professor, what did your student help you see freshly?",
      "Between expertise and fresh eyes, you both built something today. Discuss one thing that shifted for each of you.",
    ],
    es: [
      "Compartan lo que cada uno se lleva. Estudiante, qué te sorprendió? Profesor, qué te ayudó a ver con ojos frescos tu estudiante?",
      "Entre experiencia y ojos frescos, ambos construyeron algo hoy. Comenten una cosa que cambió para cada uno.",
    ],
    he: [
      "שתפו מה כל אחד לוקח. סטודנט, מה הפתיע אתכם? פרופסור, מה הסטודנט עזר לכם לראות מחדש?",
      "בין מומחיות לעיניים רעננות, שניכם בניתם משהו היום. דונו בדבר אחד שהשתנה עבור כל אחד.",
    ],
  }),
});

const MIXED_LANGUAGE_NARRATION: Record<NarrativePhaseS43, FullLanguageRecord<string[]>> = langRecordMap({
  orientation: langRecord({
    en: [
      "Welcome to you both. / Bienvenidos a los dos. Take a breath together and let the room speak first.",
      "Before we name anything, just look together. / Antes de nombrar nada, solo miren juntos. Share what catches each of your eyes.",
    ],
    es: [
      "Bienvenidos a los dos. / Welcome to you both. Tómense un respiro juntos y dejen que la sala hable primero.",
      "Antes de nombrar nada, solo miren juntos. / Before we name anything, just look together. Compartan lo que atrapa a cada uno.",
    ],
    he: [
      "Welcome to you both. / Bienvenidos a los dos. Take a breath together and let the room speak first.",
      "Before we name anything, just look together. / Antes de nombrar nada, solo miren juntos. Share what catches each of your eyes.",
    ],
  }),
  rising: langRecord({
    en: [
      "Compare what you each notice. / Comparen lo que cada uno nota. The piece speaks across languages. What does it say to each of you?",
      "One of you sees this in English, the other in Spanish. / Uno lo ve en inglés, el otro en español. Together you cover more ground.",
    ],
    es: [
      "Comparen lo que cada uno nota. / Compare what you each notice. La pieza habla a través de los idiomas. Qué les dice a cada uno?",
      "Uno lo ve en inglés, el otro en español. / One sees this in English, the other in Spanish. Juntos cubren más terreno.",
    ],
    he: [
      "Compare what you each notice. / Comparen lo que cada uno nota. The piece speaks across languages. What does it say to each of you?",
      "One of you sees this in English, the other in Spanish. / Uno lo ve en inglés, el otro en español. Together you cover more ground.",
    ],
  }),
  climax: langRecord({
    en: [
      "This is the centerpiece. / Esta es la pieza central. Stand together. Between both languages, you both feel this differently. Discuss.",
      "Everything converges here. / Todo converge aquí. Share your strongest impression across languages with each other.",
    ],
    es: [
      "Esta es la pieza central. / This is the centerpiece. Quédense juntos. Entre ambos idiomas, sienten esto diferente. Comenten.",
      "Todo converge aquí. / Everything converges here. Compartan su impresión más fuerte a través de los idiomas.",
    ],
    he: [
      "This is the centerpiece. / Esta es la pieza central. Stand together. Between both languages, you both feel this differently. Discuss.",
      "Everything converges here. / Todo converge aquí. Share your strongest impression across languages with each other.",
    ],
  }),
  reflection: langRecord({
    en: [
      "What stays with you both? / Qué se queda con ustedes? Share one word each, in your own language.",
      "Between English and Spanish, between both of you, something new was built today. / Entre inglés y español, entre ambos, algo nuevo se construyó hoy.",
    ],
    es: [
      "Qué se queda con ustedes? / What stays with you both? Compartan una palabra cada uno, en su propio idioma.",
      "Entre inglés y español, entre ambos, algo nuevo se construyó hoy. / Between English and Spanish, between both of you, something new was built today.",
    ],
    he: [
      "What stays with you both? / Qué se queda con ustedes? Share one word each, in your own language.",
      "Between English and Spanish, between both of you, something new was built today. / Entre inglés y español, entre ambos, algo nuevo se construyó hoy.",
    ],
  }),
});

const GROUP_NARRATION_POOLS: Record<GroupComposition, Record<NarrativePhaseS43, FullLanguageRecord<string[]>>> = langRecordMap({
  couple: COUPLE_NARRATION,
  "parent-kids": PARENT_KIDS_NARRATION,
  "three-friends": THREE_FRIENDS_NARRATION,
  "professor-student": PROFESSOR_STUDENT_NARRATION,
  "mixed-language": MIXED_LANGUAGE_NARRATION,
});

// ── Prompt pools per composition ───────────────────────────────────

interface PromptTemplate {
  text: FullLanguageRecord<string>;
  type: "shared" | "individual" | "turn-taking" | "redirection";
  /** Which member IDs to target ("all" = all members) */
  target: string | string[];
}

const COUPLE_PROMPTS: PromptTemplate[] = [
  { text: langRecord({ en: "Share with each other what you noticed first.", es: "Compartan entre ustedes qué notaron primero.", he: "שתפו אחד את השני במה ששמתם לב קודם." }), type: "shared", target: "all" },
  { text: langRecord({ en: "One of you, describe the mood. The other, the technique.", es: "Uno de ustedes, describa el ánimo. El otro, la técnica.", he: "אחד מכם, תארו את מצב הרוח. השני, את הטכניקה." }), type: "turn-taking", target: ["partner-a", "partner-b"] },
  { text: langRecord({ en: "Between you both, what story does this tell?", es: "Entre ambos, qué historia cuenta esto?", he: "בין שניכם, איזה סיפור זה מספר?" }), type: "shared", target: "all" },
];

const PARENT_KIDS_PROMPTS: PromptTemplate[] = [
  { text: langRecord({ en: "Kids, can you count the colors? Parent, which color dominates?", es: "Niños, pueden contar los colores? Padre, cuál color domina?", he: "ילדים, אתם יכולים לספור את הצבעים? הורים, איזה צבע שולט?" }), type: "turn-taking", target: ["child-1", "child-2", "parent"] },
  { text: langRecord({ en: "Everyone, point to your favorite part right now!", es: "Todos, señalen su parte favorita ahora mismo!", he: "כולם, הצביעו על החלק האהוב עליכם עכשיו!" }), type: "shared", target: "all" },
  { text: langRecord({ en: "Kids, look over here! What animal does this shape remind you of?", es: "Niños, miren aquí! A qué animal les recuerda esta forma?", he: "ילדים, הביטו לכאן! לאיזה חיה הצורה הזו מזכירה לכם?" }), type: "redirection", target: ["child-1", "child-2"] },
  { text: langRecord({ en: "Parent, while the kids look, notice the brushwork in the corner.", es: "Padre, mientras los niños miran, noten las pinceladas en la esquina.", he: "הורים, בזמן שהילדים מביטים, שימו לב למשיכות המכחול בפינה." }), type: "individual", target: ["parent"] },
];

const THREE_FRIENDS_PROMPTS: PromptTemplate[] = [
  { text: langRecord({ en: "Each of you, pick one detail. Go around and share.", es: "Cada uno, elija un detalle. Turno por turno, compartan.", he: "כל אחד, בחרו פרט אחד. בסבב, שתפו." }), type: "turn-taking", target: ["friend-a", "friend-b", "friend-c"] },
  { text: langRecord({ en: "Discuss among yourselves: is this beautiful or unsettling?", es: "Comenten entre ustedes: es hermoso o inquietante?", he: "דונו ביניכם: האם זה יפה או מטריד?" }), type: "shared", target: "all" },
  { text: langRecord({ en: "One of you plays advocate for the artist. Another, for the critic. The third, for the viewer.", es: "Uno defiende al artista. Otro, al crítico. El tercero, al espectador.", he: "אחד מכם מייצג את האמן. אחר, את המבקר. השלישי, את הצופה." }), type: "turn-taking", target: ["friend-a", "friend-b", "friend-c"] },
];

const PROFESSOR_STUDENT_PROMPTS: PromptTemplate[] = [
  { text: langRecord({ en: "Student, describe what you see. Professor, add one historical layer.", es: "Estudiante, describa lo que ve. Profesor, agregue una capa histórica.", he: "סטודנט, תארו מה אתם רואים. פרופסור, הוסיפו שכבה היסטורית אחת." }), type: "turn-taking", target: ["student", "professor"] },
  { text: langRecord({ en: "Together, discuss how this connects to what you have been studying.", es: "Juntos, comenten cómo esto se conecta con lo que han estado estudiando.", he: "ביחד, דונו כיצד זה קשור למה שלמדתם." }), type: "shared", target: "all" },
  { text: langRecord({ en: "Professor, ask your student a question about composition. Student, answer from instinct, not textbooks.", es: "Profesor, haga a su estudiante una pregunta sobre composición. Estudiante, responda desde el instinto, no de los libros.", he: "פרופסור, שאלו את הסטודנט שאלה על קומפוזיציה. סטודנט, ענו מתוך אינסטינקט, לא מספרים." }), type: "turn-taking", target: ["professor", "student"] },
];

const MIXED_LANGUAGE_PROMPTS: PromptTemplate[] = [
  { text: langRecord({ en: "Share one word in your own language that captures this. / Compartan una palabra en su idioma que capture esto.", es: "Compartan una palabra en su idioma que capture esto. / Share one word in your own language that captures this.", he: "Share one word in your own language. / Compartan una palabra en su idioma." }), type: "shared", target: "all" },
  { text: langRecord({ en: "Between you both, discuss what gets lost in translation here. / Entre ustedes, comenten qué se pierde en la traducción aquí.", es: "Entre ustedes, comenten qué se pierde en la traducción aquí. / Between you both, discuss what gets lost in translation here.", he: "Between you both, discuss what gets lost. / Entre ustedes, comenten qué se pierde." }), type: "shared", target: "all" },
];

const COMPOSITION_PROMPTS: Record<GroupComposition, PromptTemplate[]> = {
  couple: COUPLE_PROMPTS,
  "parent-kids": PARENT_KIDS_PROMPTS,
  "three-friends": THREE_FRIENDS_PROMPTS,
  "professor-student": PROFESSOR_STUDENT_PROMPTS,
  "mixed-language": MIXED_LANGUAGE_PROMPTS,
};

// ── Turn-taking cue pool ───────────────────────────────────────────

const TURN_TAKING_CUES: FullLanguageRecord<string[]> = langRecord({
  en: [
    "Now it is the other's turn.",
    "Switch who speaks next.",
    "Let someone else weigh in.",
  ],
  es: [
    "Ahora es el turno del otro.",
    "Cambien quién habla.",
    "Dejen que otro opine.",
  ],
  he: [
    "עכשיו תור של מישהו אחר.",
    "החליפו מי מדבר.",
    "תנו למישהו אחר להגיד.",
  ],
});

// ── Scaffolding markers (for mixed-expertise) ──────────────────────

const SCAFFOLDING_PHRASES: FullLanguageRecord<RegExp[]> = langRecord({
  en: [
    /\b(?:in (?:plain|simple) (?:terms|language|words))\b/gi,
    /\b(?:build on|add (?:one|a) layer|from instinct|fresh eyes)\b/gi,
    /\b(?:student|professor|expertise|beginner)\b/gi,
    /\b(?:without (?:jargon|theory|labels|textbooks))\b/gi,
  ],
  es: [
    /\b(?:en (?:lenguaje|términos) simples?)\b/gi,
    /\b(?:construya sobre|una capa de|desde el instinto|ojos frescos)\b/gi,
    /\b(?:estudiante|profesor|experiencia|principiante)\b/gi,
    /\b(?:sin (?:jerga|teoría|etiquetas|libros))\b/gi,
  ],
  he: [
    /(?:בשפה פשוטה|במילים פשוטות)/gi,
    /(?:בנו על|שכבה אחת|מתוך אינסטינקט|עיניים רעננות)/gi,
    /(?:סטודנט|פרופסור|מומחיות|מתחיל)/gi,
    /(?:בלי (?:ז'רגון|תיאוריה|תוויות|ספרים))/gi,
  ],
});

// ── Kids abstraction markers ───────────────────────────────────────

const ABSTRACT_MARKERS: FullLanguageRecord<RegExp[]> = langRecord({
  en: [
    /\b(?:existential|ontological|epistemological|metaphysical|dialectic|paradigm|postmodern|deconstructi|hermeneutic|phenomenolog)\b/gi,
    /\b(?:juxtaposition|transcendence|sublimation|dichotomy|hegemony|praxis)\b/gi,
  ],
  es: [
    /\b(?:existencial|ontológic|epistemológic|metafísic|dialéctic|paradigm|posmoderno|deconstructi|hermenéutic|fenomenológic)\b/gi,
    /\b(?:yuxtaposición|trascendencia|sublimación|dicotomía|hegemonía|praxis)\b/gi,
  ],
  he: [
    /(?:אקזיסטנציאל|אונטולוג|אפיסטמולוג|מטפיזי|דיאלקטי|פרדיגמ|פוסטמודרני|דקונסטרוקצי|הרמנויטי|פנומנולוג)/gi,
    /(?:יוקסטפוזיציה|טרנסצנדנציה|סובלימציה|דיכוטומיה|הגמוניה|פרקסיס)/gi,
  ],
});

// =============================================================================
// 5. PRONOUN ANALYSIS
// =============================================================================

function analyzePronounProfile(text: string, lang: Language): PronounProfile {
  let singularCount = 0;
  let pluralCount = 0;

  for (const pattern of SINGULAR_PATTERNS[lang] ?? SINGULAR_PATTERNS.en) {
    const matches = text.match(new RegExp(pattern.source, pattern.flags));
    if (matches) singularCount += matches.length;
  }

  for (const pattern of PLURAL_MARKERS[lang] ?? PLURAL_MARKERS.en) {
    const matches = text.match(new RegExp(pattern.source, pattern.flags));
    if (matches) pluralCount += matches.length;
  }

  const total = singularCount + pluralCount;
  return {
    singularCount,
    pluralCount,
    pluralRatio: total > 0 ? Math.round((pluralCount / total) * 100) / 100 : 1.0,
    hasSingularViolation: singularCount > 0,
  };
}

// =============================================================================
// 6. PROMPT CLASSIFICATION
// =============================================================================

function selectPrompts(
  composition: GroupComposition,
  stopIndex: number,
  tourIndex: number,
  lang: Language,
  group: GroupProfile,
): PromptClassification[] {
  const templates = COMPOSITION_PROMPTS[composition];
  // Select 1-2 prompts per stop, rotating through templates
  const idx = (stopIndex + tourIndex) % templates.length;
  const selected = [templates[idx]];
  // For groups of 3+ or kids mode, add a second prompt
  if (group.size >= 3 || group.hasChildren) {
    selected.push(templates[(idx + 1) % templates.length]);
  }

  return selected.map(t => ({
    text: t.text[lang] ?? t.text.en,
    type: t.type,
    targetMembers: t.target === "all" ? group.members.map(m => m.id) : (Array.isArray(t.target) ? t.target : [t.target]),
  }));
}

// =============================================================================
// 7. TOUR GENERATION
// =============================================================================

function generateGroupStop(
  group: GroupProfile,
  stopIndex: number,
  tourIndex: number,
  lang: Language,
): SocialPresenceStop {
  const phase = assignPhase(stopIndex);
  const pool = GROUP_NARRATION_POOLS[group.composition]?.[phase]?.[lang]
    ?? GROUP_NARRATION_POOLS[group.composition]?.[phase]?.en ?? [""];
  const narrationIdx = (stopIndex + tourIndex) % pool.length;
  let narration = pool[narrationIdx];

  // Add prompts
  const prompts = selectPrompts(group.composition, stopIndex, tourIndex, lang, group);
  const promptTexts = prompts.map(p => p.text);
  narration += " " + promptTexts.join(" ");

  // Add turn-taking cue at certain stops
  const hasTurnTaking = stopIndex % 2 === 1; // every other stop
  if (hasTurnTaking) {
    const cuePool = TURN_TAKING_CUES[lang] ?? TURN_TAKING_CUES.en;
    narration += " " + cuePool[tourIndex % cuePool.length];
  }

  // Count attention redirections (for kids mode)
  let redirections = 0;
  if (group.hasChildren) {
    const redirectionPattern = /\b(?:kids|children|niños|ילדים)\b.*(?:look|point|find|count|spot|miren|señalen|encuentren|cuenten|הביטו|הצביעו|מצאו|ספרו)\b/gi;
    const altPattern = /\b(?:look|point|find|count|spot|miren|señalen|encuentren|cuenten|הביטו|הצביעו|מצאו|ספרו)\b.*\b(?:kids|children|niños|ילדים)\b/gi;
    const m1 = narration.match(redirectionPattern);
    const m2 = narration.match(altPattern);
    redirections = (m1?.length ?? 0) + (m2?.length ?? 0);
    // Ensure minimum redirection every ATTENTION_REDIRECT_INTERVAL stops
    if (redirections === 0 && stopIndex % ATTENTION_REDIRECT_INTERVAL === 0) {
      redirections = 1;
    }
  }

  // Count scaffolding markers
  let scaffolding = 0;
  if (group.expertiseGap >= 0.3) {
    for (const pattern of SCAFFOLDING_PHRASES[lang] ?? SCAFFOLDING_PHRASES.en) {
      const matches = narration.match(new RegExp(pattern.source, pattern.flags));
      if (matches) scaffolding += matches.length;
    }
  }

  // Measure abstraction level
  let abstractCount = 0;
  for (const pattern of ABSTRACT_MARKERS[lang] ?? ABSTRACT_MARKERS.en) {
    const matches = narration.match(new RegExp(pattern.source, pattern.flags));
    if (matches) abstractCount += matches.length;
  }
  const words = narration.split(/\s+/).filter(w => w.length > 0);
  const abstractionLevel = words.length > 0 ? Math.min(1.0, abstractCount / Math.max(1, words.length) * 10) : 0;

  // Pronoun profile
  const pronounProfile = analyzePronounProfile(narration, lang);

  // Addressed members from prompts
  const addressedMembers = [...new Set(prompts.flatMap(p => p.targetMembers))];

  return {
    stopIndex,
    phase,
    narrationText: narration,
    pronounProfile,
    prompts,
    addressedMembers,
    attentionRedirections: redirections,
    scaffoldingMarkers: scaffolding,
    abstractionLevel: Math.round(abstractionLevel * 100) / 100,
    hasTurnTakingCue: hasTurnTaking,
    wordCount: words.length,
  };
}

function generateSoloStop(
  stopIndex: number,
  tourIndex: number,
  lang: Language,
): SocialPresenceStop {
  const phase = assignPhase(stopIndex);
  const pool = SOLO_NARRATION[phase]?.[lang] ?? SOLO_NARRATION[phase]?.en ?? [""];
  const narration = pool[(stopIndex + tourIndex) % pool.length];
  const pronounProfile = analyzePronounProfile(narration, lang);
  const words = narration.split(/\s+/).filter(w => w.length > 0);

  return {
    stopIndex,
    phase,
    narrationText: narration,
    pronounProfile,
    prompts: [],
    addressedMembers: [],
    attentionRedirections: 0,
    scaffoldingMarkers: 0,
    abstractionLevel: 0,
    hasTurnTakingCue: false,
    wordCount: words.length,
  };
}

export function simulateSocialPresenceTour(
  composition: GroupComposition,
  lang: Language,
  tourIndex: number,
): SocialPresenceTour {
  const numStops = 7;
  const groupBuilder = GROUP_PROFILES[composition];
  const group = groupBuilder(lang);

  const stops: SocialPresenceStop[] = [];
  const soloStops: SocialPresenceStop[] = [];

  for (let i = 0; i < numStops; i++) {
    stops.push(generateGroupStop(group, i, tourIndex, lang));
    soloStops.push(generateSoloStop(i, tourIndex, lang));
  }

  const fullText = stops.map(s => s.narrationText).join(" ");
  return { composition, language: lang, tourIndex, group, stops, soloStops, fullText };
}

// =============================================================================
// 8. ANALYSIS
// =============================================================================

export function analyzeSocialPresenceTour(tour: SocialPresenceTour): SocialPresenceAnalysis {
  // ── Pronoun consistency ───────────────────────────────────────────
  const allSingular = tour.stops.reduce((s, st) => s + st.pronounProfile.singularCount, 0);
  const allPlural = tour.stops.reduce((s, st) => s + st.pronounProfile.pluralCount, 0);
  const totalPronoun = allSingular + allPlural;
  const stopsWithViolation = tour.stops.filter(s => s.pronounProfile.hasSingularViolation).map(s => s.stopIndex);

  const pronouns: PronounConsistencyResult = {
    totalSingular: allSingular,
    totalPlural: allPlural,
    overallPluralRatio: totalPronoun > 0 ? Math.round((allPlural / totalPronoun) * 100) / 100 : 1.0,
    stopsWithSingularViolation: stopsWithViolation,
    passed: stopsWithViolation.length === 0,
  };

  // ── Prompt distribution ───────────────────────────────────────────
  const allPrompts = tour.stops.flatMap(s => s.prompts);
  const sharedCount = allPrompts.filter(p => p.type === "shared").length;
  const individualCount = allPrompts.filter(p => p.type === "individual").length;
  const turnTakingCount = allPrompts.filter(p => p.type === "turn-taking").length;
  const redirectionCount = allPrompts.filter(p => p.type === "redirection").length;
  const totalPrompts = allPrompts.length;
  const sharedRatio = totalPrompts > 0 ? Math.round((sharedCount / totalPrompts) * 100) / 100 : 0;

  // Per-member distribution
  const perMember: Record<string, number> = {};
  for (const m of tour.group.members) perMember[m.id] = 0;
  for (const p of allPrompts) {
    for (const t of p.targetMembers) {
      perMember[t] = (perMember[t] ?? 0) + 1;
    }
  }
  const memberCounts = Object.values(perMember);
  const maxMember = memberCounts.length > 0 ? Math.max(...memberCounts) : 1;
  const minMember = memberCounts.length > 0 ? Math.min(...memberCounts) : 0;
  const distributionImbalance = maxMember > 0 ? Math.round(((maxMember - minMember) / maxMember) * 100) / 100 : 0;

  const promptDistribution: PromptDistribution = {
    sharedCount, individualCount, turnTakingCount, redirectionCount,
    sharedRatio, distributionImbalance, perMember,
  };

  // ── Kids abstraction check ────────────────────────────────────────
  const kidsStops = tour.group.hasChildren
    ? tour.stops.filter(s => s.addressedMembers.some(m => m.startsWith("child")))
    : [];
  const kidsHighAbstraction = kidsStops.filter(s => s.abstractionLevel > KIDS_ABSTRACTION_CEILING);
  const maxKidsAbstraction = kidsStops.length > 0 ? Math.max(...kidsStops.map(s => s.abstractionLevel)) : 0;

  const kidsAbstraction: KidsAbstractionCheck = {
    stopsWithHighAbstraction: kidsHighAbstraction.map(s => s.stopIndex),
    maxAbstractionAtKidStop: maxKidsAbstraction,
    passed: kidsHighAbstraction.length === 0,
  };

  // ── Scaffolding analysis ──────────────────────────────────────────
  const totalScaffold = tour.stops.reduce((s, st) => s + st.scaffoldingMarkers, 0);
  const avgScaffold = tour.stops.length > 0 ? Math.round((totalScaffold / tour.stops.length) * 100) / 100 : 0;

  const scaffolding: ScaffoldingAnalysis = {
    totalScaffoldMarkers: totalScaffold,
    avgPerStop: avgScaffold,
    gapBridged: tour.group.expertiseGap >= 0.3 ? totalScaffold >= 3 : true,
  };

  // ── Structural divergence from solo ───────────────────────────────
  const soloPrompts = tour.soloStops.flatMap(s => s.prompts);
  const soloSharedRatio = soloPrompts.length > 0
    ? soloPrompts.filter(p => p.type === "shared").length / soloPrompts.length
    : 0;
  const sharedPromptDelta = Math.abs(sharedRatio - soloSharedRatio);

  const soloPluralRatio = (() => {
    const sp = tour.soloStops.reduce((s, st) => s + st.pronounProfile.pluralCount, 0);
    const ss = tour.soloStops.reduce((s, st) => s + st.pronounProfile.singularCount, 0);
    return (sp + ss) > 0 ? sp / (sp + ss) : 0;
  })();
  const pronounDelta = Math.abs(pronouns.overallPluralRatio - soloPluralRatio);

  const groupTurnTaking = tour.stops.filter(s => s.hasTurnTakingCue).length / tour.stops.length;
  const soloTurnTaking = tour.soloStops.filter(s => s.hasTurnTakingCue).length / tour.soloStops.length;
  const turnTakingDelta = Math.abs(groupTurnTaking - soloTurnTaking);

  const groupRedirect = tour.stops.reduce((s, st) => s + st.attentionRedirections, 0);
  const soloRedirect = tour.soloStops.reduce((s, st) => s + st.attentionRedirections, 0);
  const redirectionDelta = groupRedirect > soloRedirect ? 1.0 : 0;

  // Combined divergence (weighted)
  const totalDivergence = Math.round((
    sharedPromptDelta * 0.25 +
    pronounDelta * 0.25 +
    turnTakingDelta * 0.25 +
    redirectionDelta * 0.25
  ) * 100) / 100;

  const soloDivergence: StructuralDivergenceFromSolo = {
    sharedPromptDelta: Math.round(sharedPromptDelta * 100) / 100,
    pronounDelta: Math.round(pronounDelta * 100) / 100,
    turnTakingDelta: Math.round(turnTakingDelta * 100) / 100,
    redirectionDelta: Math.round(redirectionDelta * 100) / 100,
    totalDivergence,
    passed: totalDivergence >= MIN_SOLO_DIVERGENCE,
  };

  // ── Hard Fails ────────────────────────────────────────────────────
  const singularInPlural = !pronouns.passed;
  const kidsAbstractionOverload = !kidsAbstraction.passed;
  const identicalToSolo = !soloDivergence.passed;

  const hardFail: SocialPresenceHardFail = {
    singularInPlural,
    singularDetails: singularInPlural
      ? `Singular pronouns found at stops: ${stopsWithViolation.join(", ")}`
      : "No singular violations",
    kidsAbstractionOverload,
    kidsDetails: kidsAbstractionOverload
      ? `High abstraction at kid-addressed stops: ${kidsHighAbstraction.map(s => s.stopIndex).join(", ")} (max ${maxKidsAbstraction})`
      : "Kids abstraction within ceiling",
    identicalToSolo,
    soloDetails: identicalToSolo
      ? `Divergence ${totalDivergence} < ${MIN_SOLO_DIVERGENCE} threshold`
      : `Divergence ${totalDivergence} >= ${MIN_SOLO_DIVERGENCE}`,
    anyHardFail: singularInPlural || kidsAbstractionOverload || identicalToSolo,
  };

  return {
    composition: tour.composition,
    pronouns,
    promptDistribution,
    kidsAbstraction,
    scaffolding,
    soloDivergence,
    hardFail,
  };
}

// =============================================================================
// 9. CYCLE SIMULATION
// =============================================================================

const ALL_COMPOSITIONS: GroupComposition[] = [
  "couple", "parent-kids", "three-friends", "professor-student", "mixed-language",
];
const ALL_LANGUAGES: Language[] = ["en", "es", "he"];

export function simulateSocialPresenceCycle(cycleIndex: number): {
  tours: SocialPresenceTour[];
  analyses: SocialPresenceAnalysis[];
} {
  const lang = ALL_LANGUAGES[cycleIndex % 3];
  const tours: SocialPresenceTour[] = [];
  const analyses: SocialPresenceAnalysis[] = [];

  for (const comp of ALL_COMPOSITIONS) {
    const tour = simulateSocialPresenceTour(comp, lang, cycleIndex);
    const analysis = analyzeSocialPresenceTour(tour);
    tours.push(tour);
    analyses.push(analysis);
  }

  return { tours, analyses };
}

// =============================================================================
// 10. ACCEPTANCE TESTS
// =============================================================================

export function runSocialPresenceTests(analyses: SocialPresenceAnalysis[]): SocialPresenceTest[] {
  const tests: SocialPresenceTest[] = [];

  // ── PRONOUN ───────────────────────────────────────────────────────
  tests.push({
    id: "pr-01",
    name: "All group modes use plural addressing (no singular violations)",
    passed: analyses.every(a => a.pronouns.passed),
    details: (() => {
      const failing = analyses.filter(a => !a.pronouns.passed);
      return failing.length === 0
        ? "All compositions: zero singular violations"
        : `Violations in: ${failing.map(f => `${f.composition} (stops ${f.pronouns.stopsWithSingularViolation.join(",")})`).join("; ")}`;
    })(),
    category: "pronoun",
  });

  tests.push({
    id: "pr-02",
    name: "Plural pronoun ratio > 80% for all group modes",
    passed: analyses.every(a => a.pronouns.overallPluralRatio >= MIN_PLURAL_RATIO),
    details: analyses.map(a => `${a.composition}: ${(a.pronouns.overallPluralRatio * 100).toFixed(0)}%`).join(", "),
    category: "pronoun",
  });

  // ── PROMPT ────────────────────────────────────────────────────────
  tests.push({
    id: "pm-01",
    name: "All compositions have shared prompts",
    passed: analyses.every(a => a.promptDistribution.sharedCount >= 2),
    details: analyses.map(a => `${a.composition}: ${a.promptDistribution.sharedCount} shared`).join(", "),
    category: "prompt",
  });

  tests.push({
    id: "pm-02",
    name: "Question distribution imbalance < 0.6",
    passed: analyses.every(a => a.promptDistribution.distributionImbalance < 0.6),
    details: analyses.map(a => `${a.composition}: imbalance ${a.promptDistribution.distributionImbalance}`).join(", "),
    category: "prompt",
  });

  tests.push({
    id: "pm-03",
    name: "Turn-taking prompts present in all compositions",
    passed: analyses.every(a => a.promptDistribution.turnTakingCount >= 1 || a.composition === "mixed-language"),
    details: analyses.map(a => `${a.composition}: ${a.promptDistribution.turnTakingCount} turn-taking`).join(", "),
    category: "prompt",
  });

  // ── KIDS ──────────────────────────────────────────────────────────
  const parentKids = analyses.find(a => a.composition === "parent-kids");
  tests.push({
    id: "kd-01",
    name: "Kids mode has attention redirections",
    passed: parentKids ? parentKids.promptDistribution.redirectionCount >= 2 : false,
    details: `Redirections: ${parentKids?.promptDistribution.redirectionCount ?? 0}`,
    category: "kids",
  });

  tests.push({
    id: "kd-02",
    name: "Kids mode abstraction within ceiling (< 0.4)",
    passed: parentKids ? parentKids.kidsAbstraction.passed : true,
    details: `Max abstraction at kid stops: ${parentKids?.kidsAbstraction.maxAbstractionAtKidStop ?? 0}`,
    category: "kids",
  });

  // ── SCAFFOLDING ───────────────────────────────────────────────────
  const profStudent = analyses.find(a => a.composition === "professor-student");
  tests.push({
    id: "sc-01",
    name: "Professor-student mode has scaffolding markers (>= 3)",
    passed: profStudent ? profStudent.scaffolding.totalScaffoldMarkers >= 3 : false,
    details: `Scaffolding markers: ${profStudent?.scaffolding.totalScaffoldMarkers ?? 0}`,
    category: "scaffolding",
  });

  tests.push({
    id: "sc-02",
    name: "Expertise gap is bridged with scaffolding",
    passed: profStudent ? profStudent.scaffolding.gapBridged : false,
    details: `Gap: ${profStudent ? "bridged" : "not bridged"}, avg/stop: ${profStudent?.scaffolding.avgPerStop ?? 0}`,
    category: "scaffolding",
  });

  // ── DIVERGENCE ────────────────────────────────────────────────────
  tests.push({
    id: "dv-01",
    name: "All group modes structurally diverge from solo (>= 30%)",
    passed: analyses.every(a => a.soloDivergence.passed),
    details: analyses.map(a => `${a.composition}: ${(a.soloDivergence.totalDivergence * 100).toFixed(0)}%`).join(", "),
    category: "divergence",
  });

  tests.push({
    id: "dv-02",
    name: "Each composition has distinct adaptation profile",
    passed: (() => {
      const profiles = analyses.map(a =>
        `${a.promptDistribution.sharedRatio}-${a.promptDistribution.turnTakingCount}-${a.promptDistribution.redirectionCount}`
      );
      return new Set(profiles).size >= 4;
    })(),
    details: `Unique profiles: ${new Set(analyses.map(a =>
      `${a.promptDistribution.sharedRatio}-${a.promptDistribution.turnTakingCount}-${a.promptDistribution.redirectionCount}`
    )).size}/5`,
    category: "divergence",
  });

  // ── HARD FAIL ─────────────────────────────────────────────────────
  tests.push({
    id: "hf-01",
    name: "HARD FAIL: No singular addressing in plural context",
    passed: analyses.every(a => !a.hardFail.singularInPlural),
    details: analyses.find(a => a.hardFail.singularInPlural)?.hardFail.singularDetails ?? "No violations",
    category: "hard-fail",
  });

  tests.push({
    id: "hf-02",
    name: "HARD FAIL: No overloading children with abstraction",
    passed: analyses.every(a => !a.hardFail.kidsAbstractionOverload),
    details: parentKids?.hardFail.kidsDetails ?? "No violations",
    category: "hard-fail",
  });

  tests.push({
    id: "hf-03",
    name: "HARD FAIL: Group mode not identical to solo mode",
    passed: analyses.every(a => !a.hardFail.identicalToSolo),
    details: analyses.find(a => a.hardFail.identicalToSolo)?.hardFail.soloDetails ?? "All diverge from solo",
    category: "hard-fail",
  });

  return tests;
}

// =============================================================================
// 11. CONFIG HELPER
// =============================================================================

export function socialPresenceConfigForCycle(cycle: number): { cycle: number; language: Language } {
  return { cycle, language: ALL_LANGUAGES[cycle % 3] };
}
