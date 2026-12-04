/**
 * =============================================================================
 * TOUR CLOSING DISPATCHER — THE CANONICAL CLOSING SYSTEM
 * =============================================================================
 *
 * This is the SINGLE SOURCE OF TRUTH for tour closings and endings.
 * All other closing modules delegate to this dispatcher or are deprecated:
 *   - reflective-conclusion.ts  → primary generator (best content, used here)
 *   - journey-closing.ts        → deprecated, delegates here
 *   - meaningful-closing.ts     → deprecated, delegates here
 *   - tour-ending.ts            → deprecated, delegates here
 *
 * ARCHITECTURE (ARCH-01 resolution):
 *   Prior to this consolidation, four systems competed for closing content:
 *     - reflective-conclusion.ts  — arc-aware, stop-referencing, theme-aware
 *     - journey-closing.ts        — journey reflection + transformation
 *     - meaningful-closing.ts     — behavior-personalized + human themes
 *     - tour-ending.ts            — social-mode-aware + suggestions
 *   Now: this dispatcher merges the best of all four into one pipeline.
 *
 * WHAT IT PRODUCES (the UnifiedClosing shape):
 *   1. reflectiveConclusion  — Arc recap referencing first/climax/last stops
 *   2. personalizedMoment    — Runtime acknowledgment of visitor behavior
 *   3. humanConnection       — Theme tied to today's lived experience
 *   4. afterYouLeave         — Soft parting thought
 *   5. wanderSuggestion      — Optional: where to go next in the museum
 *   6. guideSignature        — Personal closing cadence
 *   7. fullClosingText       — Everything combined for TTS
 *
 * PERSONALIZATION SIGNALS (runtime):
 *   - Lingered stops (from pacing engine dwell data)
 *   - Loved stops (from feedback ratings)
 *   - Skipped stops (from feedback ratings)
 *   - Questions asked count
 *   - Engagement profile (contemplative / hurried / curious / normal)
 *   - Tour duration
 *
 * RULES:
 *   - NEVER use museum-endorsement language (see credibility.ts)
 *   - NEVER say "we" as if we're museum staff
 *   - NEVER use cringe phrases ("Thanks for choosing us!", "Don't forget to rate!")
 *   - ALWAYS reference actual stops by name when available
 *   - ALWAYS match the session language (en/es/he)
 *   - Tone: warm, respectful, contemplative — like a real guide saying goodbye
 *
 * =============================================================================
 */

import type { Language, FullLanguageRecord } from "./i18n/languages";
import { langRecord, getLocalizedTemplate } from "./i18n/languages";
import {
  generateReflectiveConclusion,
  generateShortReflectiveConclusion,
  type ReflectiveConclusionContext,
  type ReflectiveConclusion,
} from "./reflective-conclusion";

// =============================================================================
// TYPES
// =============================================================================

/** Runtime personalization signals from the pacing engine / session */
export interface ClosingPersonalization {
  /** Stops the visitor lingered at (titles) */
  lingeredStops?: string[];
  /** Stops the visitor loved (from feedback ratings) */
  lovedStops?: string[];
  /** Stops the visitor skipped (from feedback ratings) */
  skippedStops?: string[];
  /** Tags the visitor consistently loved */
  lovedTags?: string[];
  /** Number of questions asked during the tour */
  questionsAsked?: number;
  /** Engagement profile at tour end */
  engagementProfile?: "contemplative" | "normal" | "hurried" | "curious";
  /** Feedback momentum at tour end (-1 to +1) */
  feedbackMomentum?: number;
  /** Actual tour duration in minutes */
  durationMinutes?: number;
  /** Whether this is the visitor's first tour */
  isFirstVisit?: boolean;
  /** Social mode (solo, date, friends, kids, scholarly) */
  socialMode?: string;
}

/** Everything the dispatcher needs to produce a closing */
export interface ClosingContext {
  /** The tour's central narrative question */
  centralQuestion?: string;
  /** The theme name */
  themeName?: string;
  /** The theme ID (for template lookup) */
  themeId?: string;
  /** Emotional arc fields */
  arcStart?: string;
  arcTrajectory?: string;
  arcPeak?: string;
  arcResolution?: string;
  /** Title of the first stop */
  firstStopTitle: string;
  /** Title of the climax stop */
  climaxStopTitle: string;
  /** Title of the last stop */
  lastStopTitle: string;
  /** All stop titles in tour order (for the closing reflection to reference ≥2) */
  allStopTitles: string[];
  /** Total stops in the tour */
  totalStops: number;
  /** Museum name */
  museumName: string;
  /** Gallery sections not visited */
  unvisitedSections?: string[];
  /** Tour language */
  language: Language;
  /** Tour mode (quick, highlights, deep, chill) */
  tourMode?: string;
  /** Pre-generated texts from the scriptwriter (optional — used as base) */
  preGenerated?: {
    reflectiveConclusionText?: string;
    afterYouLeaveText?: string;
    guideSignatureText?: string;
  };
  /** Runtime personalization signals */
  personalization?: ClosingPersonalization;
  /**
   * Narration records from each stop — used to generate "echoes" in the closing.
   * If provided, the closing will reference specific moments from the tour.
   */
  stopNarrations?: StopNarrationRecord[];
}

/**
 * AGENTS.md Rule #9 — TOUR CLOSING POLICY: Three required sections.
 *
 * Every tour MUST end with these in order:
 *   1. REFLECTION: "What we've really seen today..." (look back, connect threads)
 *   2. PRESENT-DAY CONNECTION: "This matters today because..." (relevance to visitor's life)
 *   3. HUMAN THANK-YOU: "Thank you for walking with me..." (genuine appreciation)
 *
 * FORBIDDEN endings:
 *   - Abrupt: "That's all the stops on the tour."
 *   - Logistical: "The exit is to your left." / "Gift shop is..."
 *   - Factual: "This museum was founded in..."
 *   - Generic: "Thank you for visiting."
 */
export interface StructuredClosing {
  /**
   * REFLECTION — "What we've really seen today..."
   * Must reference at least 2 specific stop titles from the tour.
   */
  reflection: string;
  /**
   * PRESENT-DAY CONNECTION — "This matters today because..."
   * Must tie the tour theme to a contemporary issue or visitor's personal life.
   */
  presentDayConnection: string;
  /**
   * HUMAN THANK-YOU — "Thank you for walking with me..."
   * Must use first-person guide voice with genuine appreciation.
   */
  thankYou: string;
}

/**
 * Tour Echo — references to specific moments from earlier in the tour.
 * The closing weaves these back to create a sense of narrative completeness.
 */
export interface TourEcho {
  /** The stop title being referenced */
  stopTitle: string;
  /** A phrase or idea from that stop's narration */
  echoPhrase: string;
  /** How the echo connects to the tour's larger meaning */
  connectionText: string;
}

/**
 * Context for generating echoes — what was said at each stop.
 */
export interface StopNarrationRecord {
  title: string;
  /** A memorable phrase or idea from this stop's narration */
  memorablePhrase?: string;
  /** The stop's emotional tone */
  emotionalTone?: string;
  /** Stop order in the tour */
  order: number;
}

/** The unified closing output */
export interface UnifiedClosing {
  /** 1. Arc recap — pulls the narrative thread from start to finish */
  reflectiveConclusion: string;
  /** 2. Personalized moment — acknowledges the visitor's actual behavior */
  personalizedMoment: string | null;
  /** 3. Human connection — ties the theme to today's lived experience */
  humanConnection: string;
  /** 4. After-you-leave — soft parting thought */
  afterYouLeave: string;
  /** 5. Wander suggestion — where to go next (null if none) */
  wanderSuggestion: string | null;
  /** 6. Guide signature — personal closing cadence */
  guideSignature: string | null;
  /** 7. Full closing text — everything combined for TTS */
  fullClosingText: string;
  /** Plain text version (no SSML) */
  plainText: string;
  /** Individual segments (for UI rendering) */
  segments: string[];

  /**
   * AGENTS.md required structured closing (the three mandatory sections).
   * Always present and validated.
   */
  structuredClosing: StructuredClosing;

  /**
   * Tour echoes — references to 3 specific moments from earlier stops.
   * Creates narrative completeness by weaving earlier moments into the closing.
   */
  tourEchoes: TourEcho[];
}

// =============================================================================
// PERSONALIZED MOMENT PHRASES
// =============================================================================

const LINGERED_PHRASES: FullLanguageRecord<string[]> = langRecord({
  en: [
    "You spent extra time at {stop}. That moment of stillness? That's what museums are for.",
    "You spent more time at {stop} than at most stops. Whatever caught your attention there — that's worth remembering.",
    "You gave {stop} real time today. That piece earned it.",
  ],
  es: [
    "Noté que te detuviste en {stop}. Ese momento de quietud es lo que hacen los museos.",
    "Pasaste más tiempo en {stop} que en la mayoría. Lo que te haya llamado la atención ahí — vale la pena recordarlo.",
    "Le diste tiempo real a {stop} hoy. Esa pieza se lo ganó.",
  ],
  he: [
    "שמתי לב שעצרת ב{stop}. הרגע הזה של שקט? לזה מיועדים מוזיאונים.",
    "בילית יותר זמן ב{stop} מאשר ברוב התחנות. מה שתפס אותך שם — שווה לזכור.",
    "נתת ל{stop} זמן אמיתי היום. היצירה הזו הרוויחה את זה.",
  ],
});

const LOVED_PHRASES: FullLanguageRecord<string[]> = langRecord({
  en: [
    "You rated {stop} highly. That's a piece worth spending time with.",
    "{stop} stood out for you. There's a reason it lands the way it does.",
    "Your feedback on {stop} was strong — that one tends to reward the attention people give it.",
  ],
  es: [
    "Calificaste {stop} muy alto. Es una pieza que recompensa la atención.",
    "{stop} te llamó la atención. Hay una razón por la que esa pieza conecta así.",
    "Tu reacción a {stop} fue fuerte — esa pieza tiende a recompensar la atención que se le da.",
  ],
  he: [
    "דירגת את {stop} גבוה. זו יצירה ששווה לתת לה זמן.",
    "{stop} בלט אצלך. יש סיבה שהיצירה הזו מחברת ככה.",
    "המשוב שלך על {stop} היה חזק — היצירה הזו נוטה לגמול את תשומת הלב שנותנים לה.",
  ],
});

const CURIOUS_PHRASES: FullLanguageRecord<string[]> = langRecord({
  en: [
    "You asked great questions today. That curiosity is what makes a museum visit meaningful.",
    "Your questions today added real depth to this tour. That kind of engagement makes a difference.",
    "Your curiosity today turned this from a tour into a conversation. That's worth noting.",
  ],
  es: [
    "Hiciste grandes preguntas hoy. Esa curiosidad es lo que hace que una visita al museo sea significativa.",
    "Tus preguntas hoy le dieron verdadera profundidad a este recorrido. Ese tipo de participación marca la diferencia.",
    "Tu curiosidad hoy convirtió esto de un recorrido en una conversación. Eso vale la pena señalar.",
  ],
  he: [
    "שאלת שאלות מעולות היום. הסקרנות הזו — אל תאבד אותה. היא מה שמחיה את האמנות.",
    "אהבתי את השאלות שלך. מדריך אמיתי חי בשביל מבקרים כמוך.",
    "הסקרנות שלך היום הפכה את זה מסיור לשיחה. זה נדיר, ואני מעריך את זה.",
  ],
});

const CONTEMPLATIVE_PHRASES: FullLanguageRecord<string[]> = langRecord({
  en: [
    "You took your time today. In a world that rushes through everything, you actually stopped and looked. That matters.",
    "You weren't in a hurry today. Good. The best way to see art is slowly — and that's exactly what happened.",
  ],
  es: [
    "Te tomaste tu tiempo hoy. En un mundo que corre por todo, realmente te detuviste y miraste. Eso importa.",
    "Noté que no tenías prisa. Bien. La mejor manera de ver arte es lentamente — y eso hiciste.",
  ],
  he: [
    "לקחת את הזמן שלך היום. בעולם שרץ דרך הכל, באמת עצרת והסתכלת. זה חשוב.",
    "שמתי לב שלא היית בלחץ. טוב. הדרך הטובה ביותר לראות אמנות היא לאט — וזה בדיוק מה שעשית.",
  ],
});

const LONG_VISIT_PHRASES: FullLanguageRecord<string[]> = langRecord({
  en: [
    "You gave this museum real time today. That's rare, and it shows in the way you experienced each piece.",
    "Spending this much time here is a gift you gave yourself. Most people rush. You didn't.",
  ],
  es: [
    "Le diste tiempo real a este museo hoy. Eso es raro, y se nota en cómo experimentaste cada pieza.",
    "Pasar tanto tiempo aquí es un regalo que te diste a ti mismo. La mayoría corre. Tú no.",
  ],
  he: [
    "נתת למוזיאון הזה זמן אמיתי היום. זה נדיר, וזה ניכר באופן שחווית כל יצירה.",
    "לבלות כל כך הרבה זמן כאן זו מתנה שנתת לעצמך. רוב האנשים ממהרים. אתה לא.",
  ],
});

const FIRST_VISIT_PHRASES: FullLanguageRecord<string[]> = langRecord({
  en: [
    "For your first time here, you did great. Come back — you'll see it completely differently.",
    "This was your first visit, and you gave it real attention. That's the foundation for every visit after this.",
  ],
  es: [
    "Para tu primera vez aquí, lo hiciste genial. Vuelve — lo verás completamente diferente.",
    "Esta fue tu primera visita, y le diste verdadera atención. Esa es la base para cada visita después de esta.",
  ],
  he: [
    "לביקור הראשון שלך כאן, עשית מעולה. תחזור — תראה את זה אחרת לגמרי.",
    "זה היה הביקור הראשון שלך, ונתת לו תשומת לב אמיתית. זו הבסיס לכל ביקור אחרי.",
  ],
});

// =============================================================================
// AFTER-YOU-LEAVE PHRASES (when pre-generated text is not available)
// =============================================================================

const AFTER_YOU_LEAVE: FullLanguageRecord<string[]> = langRecord({
  en: [
    "The museum doors will close tonight. The art stays. But something crossed over to you today. A feeling, an image, a thought you can't quite name yet. That's yours now.",
    "Before you go, take a breath. One quiet moment. What will you carry out of here today? Not a fact. Not a date. A feeling. Hold onto that.",
    "I'm not going to tell you what to think. But I'll ask you this: what would you come back to see? What pulled you? That pull — follow it.",
  ],
  es: [
    "Las puertas del museo cerrarán esta noche. El arte se queda. Pero algo cruzó hacia ti hoy. Un sentimiento, una imagen, un pensamiento que aún no puedes nombrar. Eso es tuyo ahora.",
    "Antes de irte, respira. Un momento de silencio. ¿Qué te llevarás de aquí hoy? No un dato. No una fecha. Un sentimiento. Guárdalo.",
    "No voy a decirte qué pensar. Pero te pregunto: ¿a qué volverías? ¿Qué te atrajo? Esa atracción — síguelo.",
  ],
  he: [
    "דלתות המוזיאון ייסגרו הלילה. האמנות נשארת. אבל משהו עבר אליך היום. תחושה, תמונה, מחשבה שעדיין לא יכול לתת לה שם. זה שלך עכשיו.",
    "לפני שאתה הולך, קח נשימה. רגע שקט אחד. מה תיקח מכאן היום? לא עובדה. לא תאריך. תחושה. תשמור עליה.",
    "אני לא הולך להגיד לך מה לחשוב. אבל אשאל: למה היית חוזר? מה משך אותך? המשיכה הזו — תעקוב אחריה.",
  ],
});

// =============================================================================
// FAREWELL / GUIDE SIGNATURE FALLBACKS
// =============================================================================

const FAREWELL: FullLanguageRecord<string[]> = langRecord({
  en: [
    "Thank you for walking with me today. It's been a genuine pleasure. Now go — and see the world a little differently.",
    "That's our tour. Thank you — for your time, your attention, and your curiosity. Those three things are all a guide could ever ask for.",
    "It's been an honor to share this with you. Take your time on the way out. There's no rush.",
    "And that's it. You did it. A whole tour, and you stayed curious the entire time. That's rare, and I appreciate it. Until next time.",
  ],
  es: [
    "Gracias por caminar conmigo hoy. Ha sido un verdadero placer. Ahora ve — y ve el mundo un poco diferente.",
    "Ese es nuestro recorrido. Gracias — por tu tiempo, tu atención y tu curiosidad.",
    "Ha sido un honor compartir esto contigo. Tómate tu tiempo al salir. No hay prisa.",
    "Y eso es todo. Lo lograste. Un tour completo, y mantuviste la curiosidad todo el tiempo. Hasta la próxima.",
  ],
  he: [
    "תודה שהלכת איתי היום. היה לי עונג אמיתי. עכשיו לך — ותראה את העולם קצת אחרת.",
    "זה הסיור שלנו. תודה — על הזמן שלך, תשומת הלב שלך, והסקרנות שלך.",
    "היה לי כבוד לחלוק את זה איתך. קח את הזמן שלך בדרך החוצה. אין לחץ.",
    "וזהו. עשית את זה. סיור שלם, ונשארת סקרן כל הזמן. זה נדיר. עד הפעם הבאה.",
  ],
});

// =============================================================================
// STRUCTURED CLOSING — REFLECTION TEMPLATES (AGENTS.md §9.1)
// =============================================================================
// Must reference at least 2 stop titles. Uses {stop1}, {stop2}, {theme}, {museum}.

const REFLECTION_TEMPLATES: FullLanguageRecord<string[]> = langRecord({
  en: [
    "What we've really seen today is a single thread running through all of it. It started at {stop1}, where something small caught your eye. By the time we reached {stop2}, that thread became a rope — pulling you toward a bigger question. This wasn't just a tour through {museum}. It was a conversation with {totalStops} different minds across centuries.",
    "Let me pull this together. We started with {stop1} — remember that moment? Then {stop2} shifted the direction. Between those two, the questions changed. That's the real tour — not the route on the map, but the questions that kept getting harder.",
    "Here's what we covered. At {stop1}, a question emerged. At {stop2}, it got harder to answer. Every stop in between was another angle on {theme} — a subject these artists kept returning to, and that hasn't gone away.",
    "If I had to sum up what we just experienced: it started quietly, at {stop1}. It deepened at {stop2}. And the through-line — the thing that connects all {totalStops} stops — is that these works are still asking the same questions we ask ourselves every day.",
  ],
  es: [
    "Lo que realmente vimos hoy es un hilo que recorre todo. Empezó en {stop1}, donde algo pequeño te llamó la atención. Para cuando llegamos a {stop2}, ese hilo se convirtió en una cuerda. Esto no fue solo un recorrido por {museum}. Fue una conversación con {totalStops} mentes diferentes a través de los siglos.",
    "Déjame unir las piezas. Empezamos con {stop1} — ¿recuerdas ese momento? Luego {stop2} cambió todo. Entre esos dos, algo le pasó a tu forma de ver.",
    "Esto es lo que realmente vimos hoy. En {stop1}, abrimos una puerta. En {stop2}, la cruzamos. Y cada parada entre medio fue parte de la misma historia sobre {theme}.",
  ],
  he: [
    "מה שבאמת ראינו היום הוא חוט אחד שעובר דרך הכל. זה התחיל ב{stop1}, שם משהו קטן תפס את העין שלך. עד שהגענו ל{stop2}, החוט הזה הפך לחבל. זה לא היה רק סיור ב{museum}. זו הייתה שיחה עם {totalStops} מוחות שונים לאורך מאות שנים.",
    "תן לי לחבר את הכל. התחלנו עם {stop1} — זוכר את הרגע? ואז {stop2} שינה הכל. בין השניים, משהו קרה לדרך שבה אתה רואה.",
    "הנה מה שבאמת ראינו היום. ב{stop1}, פתחנו דלת. ב{stop2}, עברנו דרכה. וכל תחנה ביניהם הייתה חלק מאותו סיפור על {theme}.",
  ],
});

// =============================================================================
// STRUCTURED CLOSING — PRESENT-DAY CONNECTION TEMPLATES (AGENTS.md §9.2)
// =============================================================================
// Must tie to contemporary life. Uses {theme}, {museum}.

const PRESENT_DAY_TEMPLATES: FullLanguageRecord<string[]> = langRecord({
  en: [
    "These artists wrestled with questions that are still open — who am I, where do I belong, what do I owe to others. This matters today because the medium changes, but the questions don't seem to.",
    "This matters today because the attention required to make these works — years of looking, failing, starting over — is exactly the kind of attention our world is designed to prevent. These objects are evidence that slow, sustained focus produces things that last.",
    "This matters today because the tension between tradition and rebellion, between power and resistance — that's not something that ended when these works were finished. It's still playing out in your city, your institutions, your own decisions.",
    "This matters today because the conflicts we saw — who owns culture, who gets to tell the story, what counts as truth — those are the arguments shaping policy, education, and public life right now. These aren't historical questions. They're live ones.",
  ],
  es: [
    "Esto importa hoy porque las preguntas con las que estos artistas lucharon — identidad, significado, pertenencia — son exactamente las que aparecen en tu feed esta noche. El lienzo cambió. La lucha no.",
    "Esto importa hoy porque vivimos en un mundo que se mueve tan rápido que raramente nos detenemos a preguntar por qué. Estos artistas se detuvieron. Miraron. Hicieron algo que perdura.",
    "Esto importa hoy porque la tensión entre tradición e innovación, entre poder y resistencia — no es historia. Son las noticias de la mañana.",
  ],
  he: [
    "זה חשוב היום כי השאלות שהאמנים האלה נאבקו איתן — זהות, משמעות, שייכות — הן בדיוק השאלות שגוללות בפיד שלך הלילה. הבד השתנה. המאבק לא.",
    "זה חשוב היום כי אנחנו חיים בעולם שנע כל כך מהר, שלעתים נדירות אנחנו עוצרים לשאול למה. האמנים האלה עצרו. הם הסתכלו. הם יצרו משהו שנשאר.",
    "זה חשוב היום כי המתח בין מסורת לחדשנות, בין כוח להתנגדות — זה לא היסטוריה. אלה החדשות של הבוקר.",
  ],
});

// =============================================================================
// STRUCTURED CLOSING — HUMAN THANK-YOU TEMPLATES (AGENTS.md §9.3)
// =============================================================================
// Must use first-person guide voice. Uses {museum}.

const THANK_YOU_TEMPLATES: FullLanguageRecord<string[]> = langRecord({
  en: [
    "Thank you for walking with me through these halls today. I hope I added something to what you would have found on your own — a detail, a question, a connection you might not have made. That's all a guide can really do.",
    "Thank you for walking with me today. Some stops probably connected more than others — that's how it works. The ones that stuck are the ones that matter.",
    "Thank you for walking with me through {museum} today. There's always more here than one tour can cover, and what we saw was one story out of hundreds these walls could tell. I hope it was a good one.",
    "Thank you for walking with me. If even one piece we saw today changes how you look at something tomorrow — a building, a face, a color — then this was worth both our time.",
  ],
  es: [
    "Gracias por caminar conmigo por estos pasillos hoy. Lo digo en serio. Diste tu tiempo y atención a algo que la mayoría pasa corriendo, y eso importa. Fue un verdadero honor compartir esto contigo.",
    "Gracias por caminar conmigo hoy. No solo por tu tiempo — por tu curiosidad. Por detenerte cuando algo te conmovió. Para eso es guiar.",
    "Gracias por caminar conmigo por {museum} hoy. Podrías haber recorrido solo, leído las etiquetas, seguido adelante. En cambio, elegiste realmente ver.",
  ],
  he: [
    "תודה שהלכת איתי דרך האולמות האלה היום. אני מתכוון לזה. נתת את הזמן ותשומת הלב שלך למשהו שרוב האנשים עוברים לידו במהירות, וזה חשוב. היה לי כבוד אמיתי לחלוק את זה איתך.",
    "תודה שהלכת איתי היום. לא רק על הזמן שלך — על הסקרנות שלך. על שעצרת כשמשהו ריגש אותך. בשביל זה שווה להדריך.",
    "תודה שהלכת איתי דרך {museum} היום. יכולת לשוטט לבד, לקרוא את השלטים, להמשיך הלאה. במקום זאת, בחרת באמת לראות.",
  ],
});

// =============================================================================
// FORBIDDEN CLOSING PATTERNS (AGENTS.md §9 — rejection triggers)
// =============================================================================

export const FORBIDDEN_CLOSING_PATTERNS: RegExp[] = [
  // Abrupt
  /that['']?s all the stops/i,
  /that concludes (?:our|the) tour/i,
  /this is the end of (?:our|the|your) tour/i,
  /the tour is (?:now )?(?:over|complete|finished|done)/i,
  // Logistical
  /the exit is/i,
  /gift shop/i,
  /restrooms? (?:are|is)/i,
  /coat check/i,
  /please leave through/i,
  /the museum closes at/i,
  // Factual about museum itself
  /this museum was founded/i,
  /the museum was (?:established|built|opened)/i,
  // Generic
  /^thank you for visiting\.?$/im,
  /thank you for (?:coming|visiting) (?:to |today|our museum)/i,
  /we hope you enjoyed/i,
  /hope to see you again/i,
  /please rate (?:our|this|the|your)/i,
  /don['']?t forget to/i,
  // Presentism — anachronistic projection of modern concepts onto historical works.
  // The present-day connection should find genuine resonance, not force-fit modern buzzwords.
  /\bjust like (?:us|we do) today\b/i,
  /\bahead of (?:his|her|their) time\b/i,  // every era is its own time
  /\bif (?:he|she|they) were alive today\b/i,
  /\bwould have loved (?:social media|the internet|instagram|tiktok)\b/i,
  /\bthe original influencer\b/i,
  /\ban? early (?:feminist|activist|environmentalist)\b/i,  // requires careful contextual evidence
];

// =============================================================================
// FINAL Q&A INVITATION
// =============================================================================

const FINAL_QA: FullLanguageRecord<string> = langRecord({
  en: "Before I let you go — any last questions about what we saw today?",
  es: "Antes de despedirme — ¿alguna última pregunta sobre lo que vimos hoy?",
  he: "לפני שנפרד — יש שאלות אחרונות על מה שראינו היום?",
});

// =============================================================================
// HELPERS
// =============================================================================

function pickRandom<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function fillStop(template: string, stop: string): string {
  return template.replace(/\{stop\}/g, stop);
}

// =============================================================================
// PERSONALIZED MOMENT GENERATOR
// =============================================================================

function generatePersonalizedMoment(
  p: ClosingPersonalization,
  language: Language,
): string | null {
  const parts: string[] = [];

  // Priority 1: Acknowledge specific stops the visitor loved (from feedback)
  if (p.lovedStops && p.lovedStops.length > 0) {
    parts.push(fillStop(
      pickRandom(LOVED_PHRASES[language] ?? LOVED_PHRASES.en),
      p.lovedStops[0],
    ));
  }
  // Priority 2: Acknowledge stops the visitor lingered at
  else if (p.lingeredStops && p.lingeredStops.length > 0) {
    parts.push(fillStop(
      pickRandom(LINGERED_PHRASES[language] ?? LINGERED_PHRASES.en),
      p.lingeredStops[0],
    ));
  }

  // Add engagement-based acknowledgment
  if (p.engagementProfile === "curious" && (p.questionsAsked ?? 0) >= 2) {
    parts.push(pickRandom(CURIOUS_PHRASES[language] ?? CURIOUS_PHRASES.en));
  } else if (p.engagementProfile === "contemplative") {
    parts.push(pickRandom(CONTEMPLATIVE_PHRASES[language] ?? CONTEMPLATIVE_PHRASES.en));
  }

  // Long visit acknowledgment
  if ((p.durationMinutes ?? 0) >= 60 && parts.length < 2) {
    parts.push(pickRandom(LONG_VISIT_PHRASES[language] ?? LONG_VISIT_PHRASES.en));
  }

  // First visit acknowledgment
  if (p.isFirstVisit && parts.length < 2) {
    parts.push(pickRandom(FIRST_VISIT_PHRASES[language] ?? FIRST_VISIT_PHRASES.en));
  }

  return parts.length > 0 ? parts.join(" ") : null;
}

// =============================================================================
// STRUCTURED CLOSING BUILDER (AGENTS.md §9 — all three sections)
// =============================================================================

/**
 * Pick unique stop titles for the reflection.
 * Tries to select the most "interesting" stops — first, climax, and one more.
 * Guarantees at least 2 distinct titles.
 */
function pickReflectionStops(ctx: ClosingContext): [string, string] {
  const unique = [...new Set(
    [ctx.firstStopTitle, ctx.climaxStopTitle, ctx.lastStopTitle, ...ctx.allStopTitles]
      .filter(Boolean),
  )];
  if (unique.length >= 2) return [unique[0], unique[1]];
  if (unique.length === 1) return [unique[0], unique[0]]; // degenerate case
  return ["the opening piece", "the centerpiece"];
}

/**
 * Build the three AGENTS.md-required closing sections.
 * This is called internally by generateUnifiedClosing() and is also
 * exported for direct testing and quality-gate validation.
 */
export function buildStructuredClosing(ctx: ClosingContext): StructuredClosing {
  const lang = ctx.language;
  const [stop1, stop2] = pickReflectionStops(ctx);

  // ── 1. REFLECTION ──
  const reflectionTemplates = REFLECTION_TEMPLATES[lang] ?? REFLECTION_TEMPLATES.en;
  let reflection = pickRandom(reflectionTemplates)
    .replace(/\{stop1\}/g, stop1)
    .replace(/\{stop2\}/g, stop2)
    .replace(/\{theme\}/g, ctx.themeName || "what it means to be human")
    .replace(/\{museum\}/g, ctx.museumName)
    .replace(/\{totalStops\}/g, String(ctx.totalStops));

  // Guarantee ≥2 stop references: if template only used one, append a mention
  const stop1In = reflection.includes(stop1);
  const stop2In = reflection.includes(stop2);
  if (!stop1In && !stop2In) {
    // Template substitution failed — hard inject
    reflection += ` From ${stop1} to ${stop2}, every piece was part of that thread.`;
  } else if (stop1In && !stop2In) {
    reflection += ` And then ${stop2} made it all click.`;
  } else if (!stop1In && stop2In) {
    reflection = `Starting with ${stop1}, ` + reflection.charAt(0).toLowerCase() + reflection.slice(1);
  }

  // ── 2. PRESENT-DAY CONNECTION ──
  const pdTemplates = PRESENT_DAY_TEMPLATES[lang] ?? PRESENT_DAY_TEMPLATES.en;
  const presentDayConnection = pickRandom(pdTemplates)
    .replace(/\{theme\}/g, ctx.themeName || "what it means to be human")
    .replace(/\{museum\}/g, ctx.museumName);

  // ── 3. HUMAN THANK-YOU (first-person guide voice) ──
  const tyTemplates = THANK_YOU_TEMPLATES[lang] ?? THANK_YOU_TEMPLATES.en;
  const thankYou = pickRandom(tyTemplates)
    .replace(/\{museum\}/g, ctx.museumName);

  return { reflection, presentDayConnection, thankYou };
}

/**
 * Validate a StructuredClosing against AGENTS.md §9 rules.
 * Returns an array of error strings (empty = valid).
 *
 * Exported for use in the quality gate and tests.
 */
export function validateStructuredClosing(
  closing: StructuredClosing,
  allStopTitles: string[],
): string[] {
  const errors: string[] = [];

  // ── Rule 1: reflection must reference ≥2 stop titles ──
  const refLower = closing.reflection.toLowerCase();
  const referencedStops = allStopTitles.filter(
    (t) => t && refLower.includes(t.toLowerCase()),
  );
  if (referencedStops.length < 2) {
    errors.push(
      `Reflection references ${referencedStops.length} stop(s) — requires at least 2. ` +
      `Referenced: [${referencedStops.join(", ")}]`,
    );
  }

  // ── Rule 2: present-day connection must contain contemporary tie ──
  // Markers are split into STRONG (explicitly about the visitor's world) and
  // WEAK (temporal words that could appear in art-historical description).
  // Require at least one STRONG marker, or two WEAK markers as evidence.
  const pdLower = closing.presentDayConnection.toLowerCase();
  const STRONG_MARKERS = [
    "matters today", "this matters", "right now", "your life",
    "your world", "your city", "your decisions", "our world",
    "policy", "education", "public life",
    "importa hoy", "tu vida",
    "חשוב היום", "החיים שלך",
  ];
  const WEAK_MARKERS = [
    "today", "tonight", "our time", "modern", "contemporary",
    "current", "still", "every day",
    "hoy", "ahora mismo",
    "היום", "עכשיו",
  ];
  const hasStrong = STRONG_MARKERS.some((m) => pdLower.includes(m));
  const weakCount = WEAK_MARKERS.filter((m) => pdLower.includes(m)).length;
  if (!hasStrong && weakCount < 2) {
    errors.push("Present-day connection lacks a strong contemporary tie (no markers like 'matters today', 'your life', 'your world', or at least two temporal markers).");
  }

  // ── Rule 3: thank-you must use first-person guide voice ──
  const tyLower = closing.thankYou.toLowerCase();
  const FIRST_PERSON_MARKERS = [
    "thank you for walking with me",
    "walking with me",
    "i mean that",
    "i hope",
    "as a guide",
    "it was a genuine honor",
    "it was an honor",
    "for trusting me",
    "my", "i ",
    "gracias por caminar conmigo",
    "תודה שהלכת איתי",
  ];
  const hasFirstPerson = FIRST_PERSON_MARKERS.some((m) => tyLower.includes(m));
  if (!hasFirstPerson) {
    errors.push("Thank-you section lacks first-person guide voice (no 'walking with me', 'I', 'my', etc.).");
  }

  // ── Rule 4: check for forbidden patterns (each section individually) ──
  const sections = [
    { label: "reflection", text: closing.reflection },
    { label: "presentDayConnection", text: closing.presentDayConnection },
    { label: "thankYou", text: closing.thankYou },
  ];
  for (const { label, text } of sections) {
    for (const pattern of FORBIDDEN_CLOSING_PATTERNS) {
      if (pattern.test(text)) {
        errors.push(
          `Closing contains forbidden pattern in ${label}: ${pattern.source}`,
        );
      }
    }
  }

  return errors;
}

// =============================================================================
// MAIN DISPATCHER
// =============================================================================

/**
 * Generate a unified tour closing.
 *
 * This is the CANONICAL closing function. All closing code paths should
 * route through here. It:
 *   1. Uses pre-generated reflective conclusion text if available
 *   2. Falls back to generating via reflective-conclusion.ts
 *   3. Adds runtime personalization from pacing/feedback data
 *   4. Produces a consistent UnifiedClosing shape
 *   5. **NEW**: Builds the AGENTS.md §9 structured closing (reflection,
 *      presentDayConnection, thankYou) and attaches it to the output
 *
 * @param ctx — Tour context (stops, theme, arc, museum, language)
 * @returns UnifiedClosing — the complete closing, segmented for UI + combined for TTS
 */
export function generateUnifiedClosing(ctx: ClosingContext): UnifiedClosing {
  const lang = ctx.language;
  const p = ctx.personalization ?? {};
  const isQuick = ctx.tourMode === "quick";

  // ─── 1. REFLECTIVE CONCLUSION ────────────────────────────────────────
  // Use pre-generated text if available (from scriptwriter).
  // Otherwise, generate fresh using reflective-conclusion.ts.
  let reflectiveConclusion: string;
  let humanConnection: string;

  if (ctx.preGenerated?.reflectiveConclusionText) {
    reflectiveConclusion = ctx.preGenerated.reflectiveConclusionText;
    // When using pre-generated text, we don't have separate human connection.
    // The pre-generated text already includes the full arc + connection.
    humanConnection = "";
  } else {
    // Generate fresh
    const conclusionCtx: ReflectiveConclusionContext = {
      centralQuestion: ctx.centralQuestion || "",
      themeName: ctx.themeName || "",
      themeId: ctx.themeId || "",
      arcStart: ctx.arcStart || "",
      arcTrajectory: ctx.arcTrajectory || "",
      arcPeak: ctx.arcPeak || "",
      arcResolution: ctx.arcResolution || "",
      firstStopTitle: ctx.firstStopTitle,
      climaxStopTitle: ctx.climaxStopTitle,
      lastStopTitle: ctx.lastStopTitle,
      totalStops: ctx.totalStops,
      museumName: ctx.museumName,
      lingeredStops: p.lingeredStops,
      lovedStops: p.lovedStops,
      unvisitedSections: ctx.unvisitedSections,
      language: lang,
    };

    const rc: ReflectiveConclusion = isQuick
      ? generateShortReflectiveConclusion(conclusionCtx)
      : generateReflectiveConclusion(conclusionCtx);

    reflectiveConclusion = rc.arcRecap;
    humanConnection = rc.humanConnection;
  }

  // ─── 2. PERSONALIZED MOMENT ──────────────────────────────────────────
  const personalizedMoment = generatePersonalizedMoment(p, lang);

  // ─── 3. AFTER-YOU-LEAVE ──────────────────────────────────────────────
  const afterYouLeave = ctx.preGenerated?.afterYouLeaveText
    || pickRandom(AFTER_YOU_LEAVE[lang] ?? AFTER_YOU_LEAVE.en);

  // ─── 4. WANDER SUGGESTION ───────────────────────────────────────────
  let wanderSuggestion: string | null = null;
  if (!isQuick && ctx.unvisitedSections && ctx.unvisitedSections.length > 0) {
    const sections = ctx.unvisitedSections.slice(0, 2).join(
      lang === "he" ? " ו" : lang === "es" ? " y " : " and ",
    );
    const WANDER: FullLanguageRecord<string[]> = langRecord({
      en: [
        `If you still have energy, I'd suggest wandering through ${sections}. We didn't get there today, but it's worth your time.`,
        `Before you leave: ${sections} is just around the corner. With everything you've seen, you'll notice things there that most people miss.`,
      ],
      es: [
        `Si aún tienes energía, te sugiero pasear por ${sections}. No llegamos hoy, pero vale la pena.`,
        `Antes de irte: ${sections} está a la vuelta de la esquina. Con todo lo que viste, notarás cosas que la mayoría se pierde.`,
      ],
      he: [
        `אם עוד נשאר לך כוח, אני ממליץ לשוטט ב${sections}. לא הגענו לשם היום, אבל זה שווה את הזמן.`,
        `לפני שאתה עוזב: ${sections} נמצא ממש מעבר לפינה. עם כל מה שראית, תשים לב לדברים שרוב האנשים מפספסים.`,
      ],
    });
    wanderSuggestion = pickRandom(WANDER[lang] ?? WANDER.en);
  }

  // ─── 5. GUIDE SIGNATURE ──────────────────────────────────────────────
  const guideSignature = ctx.preGenerated?.guideSignatureText
    || pickRandom(FAREWELL[lang] ?? FAREWELL.en);

  // ─── 6. FINAL Q&A INVITATION ─────────────────────────────────────────
  const finalQA = FINAL_QA[lang] ?? FINAL_QA.en;

  // ─── 7. AGENTS.md §9 STRUCTURED CLOSING ────────────────────────────
  const structuredClosing = buildStructuredClosing(ctx);

  // ─── ASSEMBLE ────────────────────────────────────────────────────────
  // The structured closing sections are the backbone of the final text.
  // Additional personalization and suggestions are layered in.
  const segments: string[] = [];

  // Section 1 — REFLECTION (from structured closing, replaces generic reflectiveConclusion)
  segments.push(structuredClosing.reflection);

  // Legacy reflective conclusion for backward compat (only if different and non-empty)
  if (reflectiveConclusion && reflectiveConclusion !== structuredClosing.reflection) {
    // Keep the arc recap if it adds value, otherwise skip duplication
    if (humanConnection) segments.push(humanConnection);
  }

  // Personalized moment (runtime behavior acknowledgment)
  if (personalizedMoment) segments.push(personalizedMoment);

  // Section 2 — PRESENT-DAY CONNECTION
  segments.push(structuredClosing.presentDayConnection);

  // After-you-leave (soft parting thought)
  segments.push(afterYouLeave);

  // Final Q&A invitation
  segments.push(finalQA);

  // Wander suggestion (optional)
  if (wanderSuggestion) segments.push(wanderSuggestion);

  // Section 3 — HUMAN THANK-YOU (from structured closing, replaces generic guideSignature)
  segments.push(structuredClosing.thankYou);

  const fullClosingText = segments.join("... ");
  const plainText = segments.join(" ");

  return {
    reflectiveConclusion: structuredClosing.reflection,
    personalizedMoment,
    humanConnection: structuredClosing.presentDayConnection,
    afterYouLeave,
    wanderSuggestion,
    guideSignature: structuredClosing.thankYou,
    fullClosingText,
    plainText,
    segments,
    structuredClosing,
    tourEchoes: selectTourEchoes(ctx.stopNarrations),
  };
}

/**
 * Pick up to three earlier stops (spread across the tour) whose narration
 * left a memorable phrase, as structured data for the closing screen.
 * Only stops that actually recorded a phrase are used — nothing is invented.
 * The echoes are not woven into the spoken closing text, so no connective
 * copy is generated and connectionText is left empty.
 */
function selectTourEchoes(stopNarrations: StopNarrationRecord[] | undefined): TourEcho[] {
  const candidates = (stopNarrations ?? [])
    .filter((record) => !!record.memorablePhrase)
    .sort((a, b) => a.order - b.order);
  if (candidates.length === 0) return [];

  const picks =
    candidates.length <= 3
      ? candidates
      : [candidates[0], candidates[Math.floor(candidates.length / 2)], candidates[candidates.length - 1]];

  return picks.map((record) => ({
    stopTitle: record.title,
    echoPhrase: record.memorablePhrase ?? "",
    connectionText: "",
  }));
}

/**
 * Generate a short closing (for quick tours or when time is limited).
 * Still references stops and personalizes, but keeps it brief.
 */
export function generateShortUnifiedClosing(ctx: ClosingContext): UnifiedClosing {
  return generateUnifiedClosing({ ...ctx, tourMode: "quick" });
}

/**
 * Build a ClosingContext from a VisitPlan and runtime pacing data.
 *
 * This is the convenience function the visit page should call.
 * It extracts all needed fields from the VisitPlan and combines
 * with runtime signals from the pacing engine.
 */
export function buildClosingContextFromPlan(
  visitPlan: {
    museumName: string;
    stops: Array<{ id: string; title: string; sectionHint?: string }>;
    reflectiveConclusionText?: string;
    afterYouLeaveText?: string;
    guideSignatureText?: string;
    narrativeTheme?: string;
    centralQuestion?: string;
    emotionalArc?: {
      start?: string;
      trajectory?: string;
      peak?: string;
      resolution?: string;
    };
  },
  language: Language,
  personalization?: ClosingPersonalization,
): ClosingContext {
  const stops = visitPlan.stops;
  const climaxIdx = Math.floor(stops.length * 0.7);

  return {
    centralQuestion: visitPlan.centralQuestion,
    themeName: visitPlan.narrativeTheme,
    themeId: visitPlan.narrativeTheme,
    arcStart: visitPlan.emotionalArc?.start,
    arcTrajectory: visitPlan.emotionalArc?.trajectory,
    arcPeak: visitPlan.emotionalArc?.peak,
    arcResolution: visitPlan.emotionalArc?.resolution,
    firstStopTitle: stops[0]?.title ?? "",
    climaxStopTitle: stops[climaxIdx]?.title ?? "",
    lastStopTitle: stops[stops.length - 1]?.title ?? "",
    allStopTitles: stops.map((s) => s.title),
    totalStops: stops.length,
    museumName: visitPlan.museumName,
    language,
    preGenerated: {
      reflectiveConclusionText: visitPlan.reflectiveConclusionText,
      afterYouLeaveText: visitPlan.afterYouLeaveText,
      guideSignatureText: visitPlan.guideSignatureText,
    },
    personalization,
  };
}
