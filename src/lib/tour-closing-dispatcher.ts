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

import type { Language } from "./i18n/languages";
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
}

// =============================================================================
// PERSONALIZED MOMENT PHRASES
// =============================================================================

const LINGERED_PHRASES: Record<Language, string[]> = {
  en: [
    "I noticed you paused at {stop}. That moment of stillness? That's what museums are for.",
    "Something about {stop} held you. Trust that instinct — it's telling you something.",
    "You gave {stop} real time today. That piece earned it.",
  ],
  es: [
    "Noté que te detuviste en {stop}. Ese momento de quietud es lo que hacen los museos.",
    "Algo de {stop} te retuvo. Confía en ese instinto.",
    "Le diste tiempo real a {stop} hoy. Esa pieza se lo ganó.",
  ],
  he: [
    "שמתי לב שעצרת ב{stop}. הרגע הזה של שקט? לזה מיועדים מוזיאונים.",
    "משהו ב{stop} החזיק אותך. סמוך על האינסטינקט הזה.",
    "נתת ל{stop} זמן אמיתי היום. היצירה הזו הרוויחה את זה.",
  ],
};

const LOVED_PHRASES: Record<Language, string[]> = {
  en: [
    "You loved {stop}. I could tell. Good taste.",
    "{stop} clearly resonated with you. That connection isn't accidental.",
    "The way you responded to {stop} — that's the kind of moment that stays with you.",
  ],
  es: [
    "Te encantó {stop}. Lo noté. Buen gusto.",
    "{stop} claramente resonó contigo. Esa conexión no es accidental.",
    "La forma en que respondiste a {stop} — ese es el tipo de momento que se queda contigo.",
  ],
  he: [
    "אהבת את {stop}. ראיתי. טעם טוב.",
    "{stop} בבירור הדהד אצלך. החיבור הזה הוא לא מקרי.",
    "האופן שבו הגבת ל{stop} — זה סוג הרגע שנשאר איתך.",
  ],
};

const CURIOUS_PHRASES: Record<Language, string[]> = {
  en: [
    "You asked great questions today. That curiosity — don't lose it. It's what makes art come alive.",
    "I loved your questions. A real guide lives for visitors like you — the ones who want to know more.",
    "Your curiosity today turned this from a tour into a conversation. That's rare, and I appreciate it.",
  ],
  es: [
    "Hiciste grandes preguntas hoy. Esa curiosidad — no la pierdas. Es lo que hace que el arte cobre vida.",
    "Me encantaron tus preguntas. Un guía de verdad vive para visitantes como tú.",
    "Tu curiosidad hoy convirtió esto de un recorrido en una conversación. Eso es raro, y lo aprecio.",
  ],
  he: [
    "שאלת שאלות מעולות היום. הסקרנות הזו — אל תאבד אותה. היא מה שמחיה את האמנות.",
    "אהבתי את השאלות שלך. מדריך אמיתי חי בשביל מבקרים כמוך.",
    "הסקרנות שלך היום הפכה את זה מסיור לשיחה. זה נדיר, ואני מעריך את זה.",
  ],
};

const CONTEMPLATIVE_PHRASES: Record<Language, string[]> = {
  en: [
    "You took your time today. In a world that rushes through everything, you actually stopped and looked. That matters.",
    "I noticed you weren't in a hurry. Good. The best way to see art is slowly — and you did exactly that.",
  ],
  es: [
    "Te tomaste tu tiempo hoy. En un mundo que corre por todo, realmente te detuviste y miraste. Eso importa.",
    "Noté que no tenías prisa. Bien. La mejor manera de ver arte es lentamente — y eso hiciste.",
  ],
  he: [
    "לקחת את הזמן שלך היום. בעולם שרץ דרך הכל, באמת עצרת והסתכלת. זה חשוב.",
    "שמתי לב שלא היית בלחץ. טוב. הדרך הטובה ביותר לראות אמנות היא לאט — וזה בדיוק מה שעשית.",
  ],
};

const LONG_VISIT_PHRASES: Record<Language, string[]> = {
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
};

const FIRST_VISIT_PHRASES: Record<Language, string[]> = {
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
};

// =============================================================================
// AFTER-YOU-LEAVE PHRASES (when pre-generated text is not available)
// =============================================================================

const AFTER_YOU_LEAVE: Record<Language, string[]> = {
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
};

// =============================================================================
// FAREWELL / GUIDE SIGNATURE FALLBACKS
// =============================================================================

const FAREWELL: Record<Language, string[]> = {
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
};

// =============================================================================
// FINAL Q&A INVITATION
// =============================================================================

const FINAL_QA: Record<Language, string> = {
  en: "Before I let you go — any last questions about what we saw today?",
  es: "Antes de despedirme — ¿alguna última pregunta sobre lo que vimos hoy?",
  he: "לפני שנפרד — יש שאלות אחרונות על מה שראינו היום?",
};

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
    const WANDER: Record<Language, string[]> = {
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
    };
    wanderSuggestion = pickRandom(WANDER[lang] ?? WANDER.en);
  }

  // ─── 5. GUIDE SIGNATURE ──────────────────────────────────────────────
  const guideSignature = ctx.preGenerated?.guideSignatureText
    || pickRandom(FAREWELL[lang] ?? FAREWELL.en);

  // ─── 6. FINAL Q&A INVITATION ─────────────────────────────────────────
  const finalQA = FINAL_QA[lang] ?? FINAL_QA.en;

  // ─── ASSEMBLE ────────────────────────────────────────────────────────
  const segments: string[] = [];
  segments.push(reflectiveConclusion);
  if (humanConnection) segments.push(humanConnection);
  if (personalizedMoment) segments.push(personalizedMoment);
  segments.push(afterYouLeave);
  segments.push(finalQA);
  if (wanderSuggestion) segments.push(wanderSuggestion);
  segments.push(guideSignature);

  const fullClosingText = segments.join("... ");
  const plainText = segments.join(" ");

  return {
    reflectiveConclusion,
    personalizedMoment,
    humanConnection,
    afterYouLeave,
    wanderSuggestion,
    guideSignature,
    fullClosingText,
    plainText,
    segments,
  };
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
