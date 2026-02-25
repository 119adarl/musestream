/**
 * =============================================================================
 * REFLECTIVE CONCLUSION — Primary content generator for tour closings
 * =============================================================================
 *
 * This module is the PRIMARY CONTENT GENERATOR used by the canonical closing
 * system (src/lib/tour-closing-dispatcher.ts). It provides the highest-quality
 * arc-aware, stop-referencing closing content.
 *
 * NOTE: At runtime, the closing dispatcher calls this module internally and
 * adds personalization. Do NOT call this directly from UI/visit code — use
 * generateUnifiedClosing() from tour-closing-dispatcher.ts instead.
 *
 * See ARCH-01 in reports/tour_qa_report.md for context.
 *
 * A great guide doesn't just stop. They pull the whole journey together:
 *
 *   1. ARC RECAP       — "We started with curiosity, built through wonder,
 *                          peaked at that moment with [climax], and arrived
 *                          here at a new understanding."
 *
 *   2. HUMAN CONNECTION — "This isn't about the past. Innovation, rebellion,
 *                          the fear of being forgotten — we carry the same
 *                          questions today."
 *
 *   3. EXHIBIT TEASERS  — "If this spoke to you, there's a show opening next
 *                          month… / the gallery upstairs connects to this…"
 *
 *   4. PERSONAL INVITE  — "Take a moment. What will you carry with you?"
 *
 * The conclusion is NEVER generic. It references:
 *   - The actual central narrative question
 *   - Specific stop titles (first, climax, last)
 *   - The emotional arc (starting point → resolution)
 *   - The theme explored
 *
 * =============================================================================
 */

import type { Language, FullLanguageRecord } from "./i18n/languages";
import { langRecord, getLocalizedTemplate, langRecordMap } from "./i18n/languages";

// =============================================================================
// TYPES
// =============================================================================

/**
 * Everything the conclusion needs to know about the tour that just happened.
 */
export interface ReflectiveConclusionContext {
  /** The tour's central narrative question */
  centralQuestion: string;
  /** The theme name (human-readable) */
  themeName: string;
  /** The theme ID (for template lookup) */
  themeId: string;
  /** Emotional arc: where the visitor started */
  arcStart: string;
  /** Emotional arc: the trajectory */
  arcTrajectory: string;
  /** Emotional arc: the peak moment */
  arcPeak: string;
  /** Emotional arc: the resolution */
  arcResolution: string;
  /** Title of the first stop */
  firstStopTitle: string;
  /** Title of the climax stop */
  climaxStopTitle: string;
  /** Title of the last stop */
  lastStopTitle: string;
  /** Total stops visited */
  totalStops: number;
  /** Museum name */
  museumName: string;
  /** Stops the visitor lingered at (from pacing data) */
  lingeredStops?: string[];
  /** Stops the visitor loved (from feedback data) */
  lovedStops?: string[];
  /** Gallery sections NOT visited (for wander suggestions) */
  unvisitedSections?: string[];
  /** Language */
  language: Language;
}

/**
 * The complete reflective conclusion, broken into composable segments.
 */
export interface ReflectiveConclusion {
  /** 1. ARC RECAP — pulls the narrative thread from start to finish */
  arcRecap: string;
  /** 2. HUMAN CONNECTION — ties the theme to today's lived experience */
  humanConnection: string;
  /** 3. EXHIBIT TEASERS — future shows, related galleries, return visits */
  exhibitTeaser: string;
  /** 4. PERSONAL REFLECTION — a question or silence invitation */
  personalReflection: string;
  /** The complete conclusion as one flowing script */
  fullConclusion: string;
  /** Plain-text version (no SSML) */
  plainText: string;
}

// =============================================================================
// 1. ARC RECAP — Revisit the narrative arc
// =============================================================================
// Placeholders: {question}, {first}, {climax}, {last}, {totalStops},
//               {arcStart}, {arcPeak}, {arcResolution}, {theme}

const ARC_RECAP: FullLanguageRecord<string[]> = langRecord({
  en: [
    `Now that we've walked through {theme} here… remember where we started? At {first}, {arcStart} Then came {climax} — {arcPeak} And now, standing at {last}, I think the answer to our question — "{question}" — is clearer than it was {totalStops} stops ago.`,
    `We began this tour asking: "{question}" At {first}, we had no idea where it would lead. Through {totalStops} stops, the answer took shape — quietly at first, then unmistakably at {climax}. Now, at {last}, the arc is complete. {arcResolution}`,
    `Think about the journey we just took. We opened with {first} — {arcStart} Stop by stop, something shifted. By the time we reached {climax}, {arcPeak} And here at {last}, the question we started with — "{question}" — feels different now. That's the arc. That's the story.`,
    `Here's what happened today. We walked in asking "{question}" — and {totalStops} stops later, we have something better than an answer. We have a feeling. It started at {first}. It peaked at {climax}. And it resolves right here, at {last}. {arcResolution}`,
  ],
  es: [
    `Ahora que hemos caminado por {theme} aquí… ¿recuerdas dónde empezamos? En {first}, {arcStart} Luego llegó {climax} — {arcPeak} Y ahora, parados en {last}, creo que la respuesta a nuestra pregunta — "{question}" — es más clara que hace {totalStops} paradas.`,
    `Empezamos este recorrido preguntando: "{question}" En {first}, no teníamos idea de adónde nos llevaría. A través de {totalStops} paradas, la respuesta tomó forma — suavemente al principio, luego de manera inequívoca en {climax}. Ahora, en {last}, el arco está completo. {arcResolution}`,
    `Piensa en el viaje que acabamos de hacer. Abrimos con {first} — {arcStart} Parada a parada, algo cambió. Para cuando llegamos a {climax}, {arcPeak} Y aquí en {last}, la pregunta con la que empezamos — "{question}" — se siente diferente ahora.`,
  ],
  he: [
    `עכשיו שהלכנו דרך {theme} כאן… זוכר איפה התחלנו? ב{first}, {arcStart} ואז הגיע {climax} — {arcPeak} ועכשיו, עומדים ב{last}, אני חושב שהתשובה לשאלה שלנו — "{question}" — ברורה יותר ממה שהייתה לפני {totalStops} תחנות.`,
    `התחלנו את הסיור בשאלה: "{question}" ב{first}, לא ידענו לאן זה יוביל. דרך {totalStops} תחנות, התשובה קיבלה צורה — בשקט בהתחלה, ואז באופן חד-משמעי ב{climax}. עכשיו, ב{last}, הקשת שלמה. {arcResolution}`,
    `תחשוב על המסע שעכשיו עשינו. פתחנו עם {first} — {arcStart} תחנה אחר תחנה, משהו השתנה. עד שהגענו ל{climax}, {arcPeak} וכאן ב{last}, השאלה שהתחלנו איתה — "{question}" — מרגישה אחרת עכשיו.`,
  ],
});

// =============================================================================
// 2. HUMAN CONNECTION — Tie the theme to today
// =============================================================================
// Keyed by themeId. Falls back to generic.

const HUMAN_CONNECTION_BY_THEME: Record<string, FullLanguageRecord<string[]>> = langRecordMap({
  "human-condition": {
    en: [
      "The people who made these works are gone. But the questions they asked — about love, about loss, about what it means to be alive — those are your questions too. Right now, today.",
      "This isn't history locked behind glass. It's a mirror. These artists struggled with the same fears you carry. The difference? They made something beautiful out of them.",
    ],
    es: [
      "Las personas que crearon estas obras ya no están. Pero las preguntas que hicieron — sobre el amor, sobre la pérdida, sobre lo que significa estar vivo — esas también son tus preguntas. Ahora mismo, hoy.",
      "Esto no es historia encerrada detrás de un vidrio. Es un espejo. Estos artistas lucharon con los mismos miedos que tú cargas.",
    ],
    he: [
      "האנשים שיצרו את העבודות האלה כבר אינם. אבל השאלות ששאלו — על אהבה, על אובדן, על מה זה אומר להיות חי — אלו גם השאלות שלך. עכשיו, היום.",
      "זו לא היסטוריה נעולה מאחורי זכוכית. זה מראה. האמנים האלה נאבקו עם אותם פחדים שאתה נושא.",
    ],
  },
  "innovation-and-rebellion": {
    en: [
      "Every rule-breaker we met today faced the same choice you face: follow the path, or make a new one. The art survived because they chose courage. What's your version of that?",
      "Innovation isn't a museum word. It's a daily one. Every time you question the way things are done, you're doing what these artists did — just in a different medium.",
    ],
    es: [
      "Cada rebelde que conocimos hoy enfrentó la misma elección que tú enfrentas: seguir el camino, o crear uno nuevo.",
      "La innovación no es una palabra de museo. Es una palabra diaria. Cada vez que cuestionas cómo se hacen las cosas, estás haciendo lo que hicieron estos artistas.",
    ],
    he: [
      "כל שובר כללים שפגשנו היום עמד בפני אותה בחירה שאתה עומד בפניה: ללכת בדרך, או ליצור חדשה.",
      "חדשנות היא לא מילה של מוזיאון. היא מילה יומיומית. כל פעם שאתה מטיל ספק באופן שדברים נעשים, אתה עושה מה שהאמנים האלה עשו.",
    ],
  },
  "power-and-resistance": {
    en: [
      "Power and resistance aren't just themes on a wall. Turn on the news. Open social media. The same tension you felt between these paintings? It's playing out right now, in real time.",
      "Who gets remembered? Who gets erased? That question hasn't changed since these works were made. It's the question of our time too.",
    ],
    es: [
      "Poder y resistencia no son solo temas en una pared. Enciende las noticias. La misma tensión que sentiste entre estas pinturas se está desarrollando ahora mismo.",
      "¿Quién es recordado? ¿Quién es borrado? Esa pregunta no ha cambiado desde que estas obras fueron creadas.",
    ],
    he: [
      "כוח והתנגדות הם לא רק נושאים על קיר. תפתח את החדשות. אותו מתח שהרגשת בין הציורים האלה משחק עכשיו, בזמן אמת.",
      "מי נזכר? מי נמחק? השאלה הזו לא השתנתה מאז שהעבודות האלה נוצרו.",
    ],
  },
  "beauty-and-truth": {
    en: [
      "We scroll past more images in an hour than these artists saw in a lifetime. But beauty isn't about quantity. It's about attention. And today, you gave that gift — to these works, and to yourself.",
      "Beauty isn't decorative. It's an argument that paying attention matters. In a world designed to distract you, spending time with art is an act of quiet rebellion.",
    ],
    es: [
      "Pasamos más imágenes en una hora de lo que estos artistas vieron en toda su vida. Pero la belleza no se trata de cantidad. Se trata de atención.",
      "La belleza no es decorativa. Es un argumento de que prestar atención importa.",
    ],
    he: [
      "אנחנו גוללים יותר תמונות בשעה ממה שהאמנים האלה ראו בחייהם. אבל יופי לא עניין של כמות. עניין של תשומת לב.",
      "יופי הוא לא דקורטיבי. הוא טיעון שתשומת לב חשובה.",
    ],
  },
});

const GENERIC_HUMAN_CONNECTION: FullLanguageRecord<string[]> = langRecord({
  en: [
    "The themes we explored today aren't trapped in this building. They walk out the door with you. These aren't just old objects — they're conversations that started centuries ago and never stopped.",
    "What these artists cared about — meaning, truth, connection — you care about too. The medium changes. The questions don't.",
    "Today wasn't about memorizing dates or names. It was about recognizing yourself in something ancient. And that recognition? That's what makes art matter.",
  ],
  es: [
    "Los temas que exploramos hoy no están atrapados en este edificio. Salen por la puerta contigo. No son solo objetos antiguos — son conversaciones que empezaron hace siglos y nunca pararon.",
    "Lo que les importaba a estos artistas — significado, verdad, conexión — a ti también te importa. El medio cambia. Las preguntas no.",
  ],
  he: [
    "הנושאים שחקרנו היום לא כלואים בבניין הזה. הם יוצאים איתך מהדלת. אלה לא רק חפצים ישנים — אלה שיחות שהתחילו לפני מאות שנים ומעולם לא הפסיקו.",
    "מה שהיה חשוב לאמנים האלה — משמעות, אמת, חיבור — חשוב גם לך. המדיום משתנה. השאלות לא.",
  ],
});

// =============================================================================
// 3. EXHIBIT TEASERS — Suggest future shows / related galleries
// =============================================================================
// Placeholders: {museum}, {sections}, {theme}

const EXHIBIT_TEASER_WITH_SECTIONS: FullLanguageRecord<string[]> = langRecord({
  en: [
    `If today's journey sparked something, there's more to find. {sections} connects directly to what we explored — and you'll see it with new eyes now.`,
    `Before you leave: {sections} is worth a visit. We didn't get there today, but after what you've seen, the connections will be obvious.`,
    `I'd suggest wandering through {sections} next. It picks up where our story left off — and it might answer a question you didn't know you had.`,
  ],
  es: [
    `Si el viaje de hoy despertó algo, hay más por encontrar. {sections} se conecta directamente con lo que exploramos — y lo verás con nuevos ojos.`,
    `Antes de irte: vale la pena visitar {sections}. No llegamos hoy, pero después de lo que viste, las conexiones serán obvias.`,
  ],
  he: [
    `אם המסע של היום הצית משהו, יש עוד מה למצוא. {sections} מתחבר ישירות למה שחקרנו — ותראה את זה בעיניים חדשות.`,
    `לפני שאתה עוזב: שווה לבקר ב{sections}. לא הגענו לשם היום, אבל אחרי מה שראית, החיבורים יהיו ברורים.`,
  ],
});

const EXHIBIT_TEASER_RETURN: FullLanguageRecord<string[]> = langRecord({
  en: [
    `Next time you visit {museum}, start where we ended. Walk the tour backwards. You'll be surprised how different the same art feels when the story runs in reverse.`,
    `{museum} changes every time you do. Come back in six months. The same pieces will tell you a different story — because you'll be a different person.`,
    `Here's a secret: the best way to see {museum} is to come back and sit with one piece for twenty minutes. No audio. No guide. Just you and the work. That's a whole different kind of tour.`,
  ],
  es: [
    `La próxima vez que visites {museum}, empieza donde terminamos. Camina el recorrido al revés. Te sorprenderá lo diferente que se siente el mismo arte cuando la historia va en reversa.`,
    `{museum} cambia cada vez que tú cambias. Vuelve en seis meses. Las mismas piezas te contarán una historia diferente.`,
  ],
  he: [
    `בפעם הבאה שתבקר ב{museum}, תתחיל איפה שסיימנו. תלך את הסיור לאחור. תופתע כמה שונה מרגישה אותה אמנות כשהסיפור רץ הפוך.`,
    `{museum} משתנה כל פעם שאתה משתנה. תחזור עוד חצי שנה. אותן יצירות יספרו לך סיפור אחר.`,
  ],
});

const EXHIBIT_TEASER_NO_SECTIONS: FullLanguageRecord<string[]> = langRecord({
  en: [
    `If today spoke to you, keep the conversation going. Read about one artist we saw. Look up one painting online tonight. Let the thread pull you forward.`,
    `You don't need a museum to keep seeing. Train yourself to notice — light, shadow, composition — on the walk home. That's what these artists taught you today.`,
  ],
  es: [
    `Si hoy te habló, mantén la conversación. Lee sobre un artista que vimos. Busca una pintura en línea esta noche.`,
    `No necesitas un museo para seguir viendo. Entrena tu ojo para notar — luz, sombra, composición — en el camino a casa.`,
  ],
  he: [
    `אם היום דיבר אליך, תמשיך את השיחה. תקרא על אמן אחד שראינו. תחפש ציור אחד באינטרנט הלילה.`,
    `לא צריך מוזיאון כדי להמשיך לראות. תאמן את העין לשים לב — אור, צל, קומפוזיציה — בדרך הביתה.`,
  ],
});

// =============================================================================
// 4. PERSONAL REFLECTION — Invite the visitor inward
// =============================================================================

const PERSONAL_REFLECTION: FullLanguageRecord<string[]> = langRecord({
  en: [
    "Before you go, take a breath. One quiet moment. What will you carry out of here today? Not a fact. Not a date. A feeling. Hold onto that.",
    "Here's my last question for you — and it's not a quiz. What moved you today? Don't answer out loud. Just let it sit.",
    "The museum doors will close tonight. The art stays. But something crossed over to you today. A feeling, an image, a thought you can't quite name yet. That's yours now.",
    "I'm not going to tell you what to think. But I'll ask you this: what would you come back to see? What pulled you? That pull — follow it. That's your next tour.",
    "Close your eyes for a second. Picture the one piece that surprised you most. Got it? Good. That's the beginning of something. Don't lose it.",
  ],
  es: [
    "Antes de irte, respira. Un momento de silencio. ¿Qué te llevarás de aquí hoy? No un dato. No una fecha. Un sentimiento. Guárdalo.",
    "Aquí va mi última pregunta — y no es un examen. ¿Qué te conmovió hoy? No respondas en voz alta. Solo déjalo estar.",
    "Las puertas del museo cerrarán esta noche. El arte se queda. Pero algo cruzó hacia ti hoy. Un sentimiento, una imagen, un pensamiento que aún no puedes nombrar. Eso es tuyo ahora.",
    "No voy a decirte qué pensar. Pero te pregunto esto: ¿a qué volverías a ver? ¿Qué te atrajo? Esa atracción — síguelo. Ese es tu próximo recorrido.",
  ],
  he: [
    "לפני שאתה הולך, קח נשימה. רגע שקט אחד. מה תיקח מכאן היום? לא עובדה. לא תאריך. תחושה. תשמור עליה.",
    "הנה השאלה האחרונה שלי — וזה לא מבחן. מה ריגש אותך היום? אל תענה בקול. פשוט תן לזה לשבת.",
    "דלתות המוזיאון ייסגרו הלילה. האמנות נשארת. אבל משהו עבר אליך היום. תחושה, תמונה, מחשבה שעדיין לא יכול לתת לה שם. זה שלך עכשיו.",
    "אני לא הולך להגיד לך מה לחשוב. אבל אשאל אותך: למה היית חוזר? מה משך אותך? המשיכה הזו — תעקוב אחריה. זה הסיור הבא שלך.",
  ],
});

// =============================================================================
// PERSONALIZATION — Lingered / Loved stops
// =============================================================================

const LINGERED_ACK: FullLanguageRecord<string[]> = langRecord({
  en: [
    "I noticed you paused at {stop}. That moment of stillness? That's what museums are for.",
    "Something about {stop} held you. Trust that instinct.",
    "You gave {stop} real time today. That piece earned it.",
  ],
  es: [
    "Noté que te detuviste en {stop}. Ese momento de quietud? Para eso son los museos.",
    "Algo de {stop} te retuvo. Confía en ese instinto.",
  ],
  he: [
    "שמתי לב שעצרת ב{stop}. הרגע הזה של שקט? לזה מיועדים מוזיאונים.",
    "משהו ב{stop} החזיק אותך. סמוך על האינסטינקט הזה.",
  ],
});

const LOVED_ACK: FullLanguageRecord<string[]> = langRecord({
  en: [
    "You loved {stop}. I could tell. Good taste.",
    "{stop} clearly resonated with you. That's not an accident.",
  ],
  es: [
    "Te encantó {stop}. Lo noté. Buen gusto.",
    "{stop} claramente resonó contigo. Eso no es accidente.",
  ],
  he: [
    "אהבת את {stop}. ראיתי. טעם טוב.",
    "{stop} בבירור הדהד אצלך. זה לא מקרה.",
  ],
});

// =============================================================================
// MAIN GENERATOR
// =============================================================================

function pickRandom<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function fill(template: string, ctx: ReflectiveConclusionContext): string {
  return template
    .replace(/\{question\}/g, ctx.centralQuestion)
    .replace(/\{theme\}/g, ctx.themeName.toLowerCase())
    .replace(/\{first\}/g, ctx.firstStopTitle)
    .replace(/\{climax\}/g, ctx.climaxStopTitle)
    .replace(/\{last\}/g, ctx.lastStopTitle)
    .replace(/\{totalStops\}/g, String(ctx.totalStops))
    .replace(/\{arcStart\}/g, ctx.arcStart)
    .replace(/\{arcPeak\}/g, ctx.arcPeak)
    .replace(/\{arcResolution\}/g, ctx.arcResolution)
    .replace(/\{museum\}/g, ctx.museumName);
}

/**
 * Generate the full reflective conclusion.
 *
 * This is the tour's final movement — slow, contemplative, personal.
 * It references specific stops, the narrative arc, and the visitor's
 * actual behavior (lingering, loved stops).
 */
export function generateReflectiveConclusion(
  ctx: ReflectiveConclusionContext,
): ReflectiveConclusion {
  const lang = ctx.language;

  // ── 1. ARC RECAP ─────────────────────────────────────────────────────
  const arcRecapTemplate = pickRandom(ARC_RECAP[lang] || ARC_RECAP.en);
  let arcRecap = fill(arcRecapTemplate, ctx);

  // Personalize with lingered/loved stops
  if (ctx.lingeredStops && ctx.lingeredStops.length > 0) {
    const ack = pickRandom(LINGERED_ACK[lang] || LINGERED_ACK.en)
      .replace(/\{stop\}/g, ctx.lingeredStops[0]);
    arcRecap = `${arcRecap} ${ack}`;
  } else if (ctx.lovedStops && ctx.lovedStops.length > 0) {
    const ack = pickRandom(LOVED_ACK[lang] || LOVED_ACK.en)
      .replace(/\{stop\}/g, ctx.lovedStops[0]);
    arcRecap = `${arcRecap} ${ack}`;
  }

  // ── 2. HUMAN CONNECTION ──────────────────────────────────────────────
  const themeConnections = HUMAN_CONNECTION_BY_THEME[ctx.themeId];
  const humanConnection = themeConnections
    ? pickRandom(themeConnections[lang] || themeConnections.en || GENERIC_HUMAN_CONNECTION[lang])
    : pickRandom(GENERIC_HUMAN_CONNECTION[lang] || GENERIC_HUMAN_CONNECTION.en);

  // ── 3. EXHIBIT TEASER ────────────────────────────────────────────────
  // Sometimes the best ending is no teaser — just the arc and the silence.
  // A real guide knows when to stop talking. ~30% of the time, skip the
  // teaser entirely for a more powerful, abrupt close.
  let exhibitTeaser = "";
  const includeTeaser = Math.random() > 0.3;
  if (includeTeaser) {
    if (ctx.unvisitedSections && ctx.unvisitedSections.length > 0) {
      const sections = ctx.unvisitedSections.slice(0, 2).join(
        lang === "he" ? " ו" : lang === "es" ? " y " : " and ",
      );
      const template = pickRandom(EXHIBIT_TEASER_WITH_SECTIONS[lang] || EXHIBIT_TEASER_WITH_SECTIONS.en);
      exhibitTeaser = template.replace(/\{sections\}/g, sections);
    } else {
      exhibitTeaser = pickRandom(EXHIBIT_TEASER_NO_SECTIONS[lang] || EXHIBIT_TEASER_NO_SECTIONS.en);
    }
    // 50/50 chance of also adding a return-visit suggestion — avoid over-talking
    if (Math.random() > 0.5) {
      const returnTeaser = pickRandom(EXHIBIT_TEASER_RETURN[lang] || EXHIBIT_TEASER_RETURN.en)
        .replace(/\{museum\}/g, ctx.museumName);
      exhibitTeaser = `${exhibitTeaser} ${returnTeaser}`;
    }
  }

  // ── 4. PERSONAL REFLECTION ───────────────────────────────────────────
  const personalReflection = pickRandom(PERSONAL_REFLECTION[lang] || PERSONAL_REFLECTION.en);

  // ── ASSEMBLE ─────────────────────────────────────────────────────────
  const parts = [arcRecap, humanConnection, exhibitTeaser, personalReflection].filter(Boolean);
  const fullConclusion = parts.join("\n\n");
  const plainText = parts.join(" ");

  return {
    arcRecap,
    humanConnection,
    exhibitTeaser,
    personalReflection,
    fullConclusion,
    plainText,
  };
}

/**
 * Generate a short reflective conclusion (for quick tours).
 * Keeps arc recap + personal reflection, drops exhibit teaser.
 */
export function generateShortReflectiveConclusion(
  ctx: ReflectiveConclusionContext,
): ReflectiveConclusion {
  const lang = ctx.language;

  // Condensed arc recap
  const shortRecaps: FullLanguageRecord<string[]> = langRecord({
    en: [
      `Now that we've walked through {theme} here — from {first} to {last} — the question we started with, "{question}", has a shape now. {arcResolution}`,
      `We started at {first}, asking "{question}". {totalStops} stops later, the answer isn't a fact. It's a feeling. {arcResolution}`,
    ],
    es: [
      `Ahora que hemos caminado por {theme} aquí — de {first} a {last} — la pregunta con la que empezamos, "{question}", tiene forma. {arcResolution}`,
    ],
    he: [
      `עכשיו שהלכנו דרך {theme} כאן — מ{first} ל{last} — לשאלה שהתחלנו איתה, "{question}", יש צורה. {arcResolution}`,
    ],
  });

  const arcRecap = fill(pickRandom(shortRecaps[lang] || shortRecaps.en), ctx);

  // Human connection (pick the shorter generic one)
  const humanConnection = pickRandom(GENERIC_HUMAN_CONNECTION[lang] || GENERIC_HUMAN_CONNECTION.en);

  // Skip exhibit teaser for quick tours
  const exhibitTeaser = "";

  // Short personal reflection
  const shortReflections: FullLanguageRecord<string[]> = langRecord({
    en: [
      "What will you carry with you? Don't answer. Just feel it.",
      "One piece, one feeling. Hold onto it.",
    ],
    es: [
      "¿Qué te llevarás? No respondas. Solo siéntelo.",
    ],
    he: [
      "מה תיקח איתך? אל תענה. פשוט תרגיש.",
    ],
  });
  const personalReflection = pickRandom(shortReflections[lang] || shortReflections.en);

  const fullConclusion = [arcRecap, humanConnection, personalReflection].join("\n\n");
  const plainText = [arcRecap, humanConnection, personalReflection].join(" ");

  return {
    arcRecap,
    humanConnection,
    exhibitTeaser,
    personalReflection,
    fullConclusion,
    plainText,
  };
}
