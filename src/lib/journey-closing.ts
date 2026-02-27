/**
 * =============================================================================
 * JOURNEY CLOSING — GENERATION-TIME MODULE (canonical closing at runtime
 * is tour-closing-dispatcher.ts)
 * =============================================================================
 *
 * @deprecated for runtime/visit-page use. The canonical closing system is
 * src/lib/tour-closing-dispatcher.ts, which unifies all four closing modules
 * and adds runtime personalization from pacing/feedback data.
 *
 * This module is still used at GENERATION TIME by narrative-first-builder.ts
 * to produce journey-aware closing text that is stored in the tour data.
 * At RUNTIME, the closing dispatcher reads that pre-generated text and
 * enhances it with personalization.
 *
 * See ARCH-01 in reports/tour_qa_report.md for context.
 *
 * =============================================================================
 */

import type { Language } from "./i18n/languages";

/** Safely resolve a language key with fallback to English. */
function langFb<T>(map: Record<string, T>, lang: Language): T {
  return map[lang] ?? map["en"];
}
import type { TourTheme, NarrativeSpine } from "./narrative-first-builder";

// =============================================================================
// TYPES
// =============================================================================

/**
 * Context data needed to generate a journey-aware closing.
 * This is assembled by the narrative builder from the actual tour stops.
 */
export interface JourneyClosingContext {
  /** The theme explored on this tour */
  theme: TourTheme;
  /** The narrative spine */
  spine: NarrativeSpine;
  /** Title of the very first exhibit (entrance/orientation) */
  firstStopTitle: string;
  /** Title of the climax/peak exhibit */
  climaxStopTitle: string;
  /** Title of the final exhibit (where we are now) */
  lastStopTitle: string;
  /** Total number of stops visited */
  totalStops: number;
  /** Whether the tour included a masterpiece climax */
  hadMasterpieceClimax: boolean;
  /** Title of the masterpiece, if any */
  masterpieceTitle?: string;
  /** Titles of warm-up stops (the gentle beginning) */
  warmUpTitles: string[];
  /** The museum name */
  museumName: string;
  /** Duration in minutes */
  durationMinutes: number;
  /** Names of sections/galleries NOT visited (for wander suggestions) */
  unvisitedSections: string[];
  /** Language */
  language: Language;
}

/**
 * The complete closing narration, broken into composable segments.
 */
export interface JourneyClosing {
  /**
   * JOURNEY REFLECTION — The guide looks back over the whole path.
   * References the first stop, the climax, the distance traveled.
   * "We started at the entrance hall, surrounded by stone... we walked
   * through centuries... and we ended here, with a quiet painting
   * that somehow contains everything we saw."
   */
  journeyReflection: string;

  /**
   * TRANSFORMATION — What changed in the visitor's understanding.
   * This is not a summary — it's an acknowledgment that the visitor
   * is leaving different from how they arrived.
   * "When we started, this was just a building full of old things.
   * Now? I hope it feels like a conversation."
   */
  transformation: string;

  /**
   * CARRY-WITH-YOU — A single thought to take home.
   * Specific to the theme and spine, not generic.
   */
  carryWithYou: string;

  /**
   * WANDER SUGGESTION — Optional. Where to go next in the museum,
   * or how to revisit differently in the future.
   */
  wanderSuggestion: string;

  /**
   * FAREWELL — The final words. Warm, personal, memorable.
   */
  farewell: string;

  /**
   * The complete closing as one flowing piece (all segments combined).
   */
  fullClosing: string;
}

// =============================================================================
// JOURNEY REFLECTION TEMPLATES
// =============================================================================
// These reference the actual first stop and climax by name.
// Placeholders: {first}, {climax}, {last}, {totalStops}, {museum}

const JOURNEY_REFLECTION: Record<Language, string[]> = {
  en: [
    "Think about where we started. We were standing at {first}, not sure what to expect. We walked through {totalStops} stops, each one adding a layer. And then {climax} — that was the moment everything clicked. Now, here at {last}, we can see the whole arc.",
    "We began this tour at {first}. That feels like a long time ago now, doesn't it? Since then, we've crossed rooms, centuries, and ideas. {climax} was the turning point. And now, standing here at {last}, you can feel the distance we've traveled — not just in steps, but in understanding.",
    "Remember {first}? That was our starting line. We've covered a lot of ground since then — {totalStops} stops, each one building on the last. {climax} changed the conversation. And here, at {last}, the conversation comes full circle.",
    "When we started at {first}, I asked you to be curious. And you were. Through {totalStops} stops, you gave your attention to things you'd never seen before. {climax} was the peak — but honestly, the whole journey was the point. And now, at {last}, we can look back and see the shape of it.",
  ],
  es: [
    "Piensa en dónde empezamos. Estábamos en {first}, sin saber qué esperar. Caminamos por {totalStops} paradas, cada una añadiendo una capa. Y luego {climax} — ese fue el momento en que todo encajó. Ahora, aquí en {last}, podemos ver todo el arco.",
    "Comenzamos este recorrido en {first}. Se siente como hace mucho tiempo, ¿verdad? Desde entonces, hemos cruzado salas, siglos e ideas. {climax} fue el punto de inflexión. Y ahora, aquí en {last}, puedes sentir la distancia que hemos recorrido — no solo en pasos, sino en comprensión.",
    "¿Recuerdas {first}? Esa fue nuestra línea de salida. Hemos recorrido mucho desde entonces — {totalStops} paradas, cada una construyendo sobre la anterior. {climax} cambió la conversación. Y aquí, en {last}, la conversación cierra el círculo.",
    "Cuando empezamos en {first}, te pedí que fueras curioso. Y lo fuiste. A través de {totalStops} paradas, diste tu atención a cosas que nunca habías visto. {climax} fue el pico — pero honestamente, todo el viaje fue el punto. Y ahora, en {last}, podemos mirar atrás y ver la forma de todo.",
  ],
  he: [
    "תחשוב על איפה התחלנו. עמדנו ליד {first}, בלי לדעת מה לצפות. הלכנו דרך {totalStops} תחנות, כל אחת הוסיפה שכבה. ואז {climax} — זה היה הרגע שהכל התחבר. עכשיו, כאן ליד {last}, אנחנו יכולים לראות את כל הקשת.",
    "התחלנו את הסיור ב{first}. זה מרגיש כמו הרבה זמן, נכון? מאז, חצינו חדרים, מאות שנים ורעיונות. {climax} היה נקודת המפנה. ועכשיו, כשאנחנו עומדים כאן ליד {last}, אתה יכול להרגיש את המרחק שעברנו — לא רק בצעדים, אלא בהבנה.",
    "זוכר את {first}? זו הייתה נקודת ההתחלה שלנו. עברנו הרבה מאז — {totalStops} תחנות, כל אחת בונה על הקודמת. {climax} שינה את השיחה. וכאן, ליד {last}, השיחה מגיעה למעגל שלם.",
    "כשהתחלנו ב{first}, ביקשתי ממך להיות סקרן. ואתה היית. דרך {totalStops} תחנות, נתת את תשומת הלב שלך לדברים שמעולם לא ראית. {climax} היה השיא — אבל בכנות, כל המסע היה העניין. ועכשיו, ב{last}, אנחנו יכולים להסתכל אחורה ולראות את הצורה של הכל.",
  ],
};

// =============================================================================
// TRANSFORMATION TEMPLATES
// =============================================================================
// These name the shift in understanding. Theme-aware.
// Placeholders: {theme}, {museum}

const TRANSFORMATION: Record<string, Record<Language, string[]>> = {
  "human-condition": {
    en: [
      "When we walked in, these were objects behind glass. Now, I hope they feel like people. People who lived, loved, fought, and made something that outlasted them. That's the shift — from looking at art to meeting the humans inside it.",
      "You came in as a visitor. You're leaving as someone who spent an hour with people from centuries ago — and recognized yourself in them. That's not nothing.",
    ],
    es: [
      "Cuando entramos, eran objetos detrás de un vidrio. Ahora, espero que se sientan como personas. Personas que vivieron, amaron, lucharon e hicieron algo que los sobrevivió. Ese es el cambio — de mirar arte a conocer a los humanos dentro de él.",
      "Entraste como visitante. Te vas como alguien que pasó una hora con personas de hace siglos — y se reconoció en ellas.",
    ],
    he: [
      "כשנכנסנו, אלה היו חפצים מאחורי זכוכית. עכשיו, אני מקווה שהם מרגישים כמו אנשים. אנשים שחיו, אהבו, נלחמו ויצרו משהו שהחזיק מעמד אחריהם. זה השינוי — ממבט על אמנות לפגישה עם בני האדם שבתוכה.",
      "נכנסת כמבקר. אתה יוצא כמישהו שבילה שעה עם אנשים מלפני מאות שנים — וזיהה את עצמו בהם.",
    ],
  },
  "power-and-resistance": {
    en: [
      "An hour ago, these were just paintings and sculptures. Now, I hope you see them as arguments — each one taking a side in a fight that's still going on. The question of who holds power and who challenges it? That didn't end. It's your question now.",
      "When we started, this museum was a building. Now it's a record of who had power, who lost it, and who made art about both. You can't unsee that.",
    ],
    es: [
      "Hace una hora, eran solo pinturas y esculturas. Ahora, espero que las veas como argumentos — cada una tomando un lado en una lucha que aún continúa.",
      "Cuando empezamos, este museo era un edificio. Ahora es un registro de quién tenía poder, quién lo perdió, y quién hizo arte sobre ambos.",
    ],
    he: [
      "לפני שעה, אלה היו רק ציורים ופסלים. עכשיו, אני מקווה שאתה רואה אותם כטיעונים — כל אחד לוקח צד במאבק שעדיין נמשך.",
      "כשהתחלנו, המוזיאון הזה היה בניין. עכשיו הוא רשומה של מי החזיק בכוח, מי איבד אותו, ומי יצר אמנות על שניהם.",
    ],
  },
  "beauty-and-truth": {
    en: [
      "When we walked in, beauty was just a word. Now, maybe it's a practice — the practice of slowing down and really looking. These artists gave their lives to that. And today, for a little while, you did too.",
      "You came in to see beautiful things. I hope you're leaving understanding that beauty isn't passive — it asks something of you. It asks you to pay attention. And you did.",
    ],
    es: [
      "Cuando entramos, la belleza era solo una palabra. Ahora, tal vez es una práctica — la práctica de desacelerar y realmente mirar.",
      "Viniste a ver cosas bellas. Espero que te vayas entendiendo que la belleza no es pasiva — te pide algo. Te pide atención. Y tú la diste.",
    ],
    he: [
      "כשנכנסנו, יופי היה רק מילה. עכשיו, אולי זו פרקטיקה — הפרקטיקה של להאט ובאמת להסתכל.",
      "באת לראות דברים יפים. אני מקווה שאתה עוזב עם ההבנה שיופי הוא לא פסיבי — הוא דורש ממך משהו. הוא דורש תשומת לב. ונתת.",
    ],
  },
  "innovation-and-rebellion": {
    en: [
      "Every artist we met today broke a rule. When we started, that sounded abstract. Now you've seen what it looks like — the risk, the rejection, and eventually, the recognition. That story repeats. It might be yours.",
      "An hour ago, rebellion was a word. Now it has faces, names, and brushstrokes. These artists didn't just make art — they changed what art could be. And they did it by refusing to do what everyone expected.",
    ],
    es: [
      "Cada artista que conocimos hoy rompió una regla. Cuando empezamos, eso sonaba abstracto. Ahora has visto cómo se ve — el riesgo, el rechazo, y eventualmente, el reconocimiento.",
      "Hace una hora, la rebelión era una palabra. Ahora tiene rostros, nombres y pinceladas.",
    ],
    he: [
      "כל אמן שפגשנו היום שבר חוק. כשהתחלנו, זה נשמע מופשט. עכשיו ראית איך זה נראה — הסיכון, הדחייה, ובסופו של דבר, ההכרה.",
      "לפני שעה, מרד היה מילה. עכשיו יש לו פנים, שמות ומשיחות מכחול.",
    ],
  },
};

// Generic transformation (for themes not in the map above)
const GENERIC_TRANSFORMATION: Record<Language, string[]> = {
  en: [
    "When we started, this was a museum. Now — I hope — it feels like something more. A conversation that's been going on for centuries, and that you just joined.",
    "An hour ago, you were standing in the entrance wondering where to look first. Now you've seen a story unfold — piece by piece, room by room — and your understanding of this place will never be quite the same.",
    "You walked in as a visitor. You're walking out as someone who's been part of a conversation — with artists, with history, with yourself. That's what a good tour does.",
  ],
  es: [
    "Cuando empezamos, esto era un museo. Ahora — espero — se siente como algo más. Una conversación que lleva siglos, y que tú acabas de unirte.",
    "Hace una hora, estabas en la entrada preguntándote dónde mirar primero. Ahora has visto una historia desplegarse — pieza por pieza, sala por sala.",
    "Entraste como visitante. Sales como alguien que ha sido parte de una conversación — con artistas, con la historia, contigo mismo.",
  ],
  he: [
    "כשהתחלנו, זה היה מוזיאון. עכשיו — אני מקווה — זה מרגיש כמשהו יותר. שיחה שנמשכת כבר מאות שנים, ואתה הרגע הצטרפת.",
    "לפני שעה, עמדת בכניסה ותהית לאן להסתכל קודם. עכשיו ראית סיפור מתגלגל — יצירה אחר יצירה, חדר אחר חדר.",
    "נכנסת כמבקר. אתה יוצא כמישהו שהיה חלק משיחה — עם אמנים, עם ההיסטוריה, עם עצמך.",
  ],
};

// =============================================================================
// CARRY-WITH-YOU TEMPLATES
// =============================================================================
// A single thought to take home. These work with the spine's ending insight
// but frame it as something personal.
// Placeholder: {endingInsight}

const CARRY_WITH_YOU: Record<Language, string[]> = {
  en: [
    "If you carry one thing from today, let it be this: {endingInsight}",
    "Here's what I want you to remember, long after you leave: {endingInsight}",
    "The museum will close tonight. The art stays. But this thought — take it with you: {endingInsight}",
    "Everything we saw today comes down to this: {endingInsight} That's worth keeping.",
  ],
  es: [
    "Si te llevas una cosa de hoy, que sea esta: {endingInsight}",
    "Esto es lo que quiero que recuerdes, mucho después de irte: {endingInsight}",
    "El museo cerrará esta noche. El arte se queda. Pero este pensamiento — llévatelo: {endingInsight}",
    "Todo lo que vimos hoy se reduce a esto: {endingInsight} Vale la pena guardarlo.",
  ],
  he: [
    "אם תיקח דבר אחד מהיום, שזה יהיה: {endingInsight}",
    "הנה מה שאני רוצה שתזכור, הרבה אחרי שתעזוב: {endingInsight}",
    "המוזיאון ייסגר הלילה. האמנות נשארת. אבל המחשבה הזו — קח אותה איתך: {endingInsight}",
    "כל מה שראינו היום מסתכם בזה: {endingInsight} זה שווה לשמור.",
  ],
};

// =============================================================================
// WANDER SUGGESTION TEMPLATES
// =============================================================================
// Optional suggestions for free exploration or future visits.
// Placeholders: {sections} (unvisited sections), {museum}

const WANDER_WITH_SECTIONS: Record<Language, string[]> = {
  en: [
    "If you still have energy, I'd suggest wandering through {sections}. We didn't get there today, but it's worth your time — especially now that you have context.",
    "Before you leave: {sections} is just around the corner. We didn't visit it on this tour, but with everything you've seen, you'll notice things there that most people miss.",
    "You've earned some free time. If you feel like exploring, {sections} connects beautifully to what we just discussed. No guide needed — just your eyes and everything you now know.",
  ],
  es: [
    "Si aún tienes energía, te sugiero pasear por {sections}. No llegamos hoy, pero vale la pena — especialmente ahora que tienes contexto.",
    "Antes de irte: {sections} está a la vuelta de la esquina. No lo visitamos en este recorrido, pero con todo lo que has visto, notarás cosas que la mayoría se pierde.",
    "Te has ganado algo de tiempo libre. Si quieres explorar, {sections} conecta bellamente con lo que acabamos de discutir.",
  ],
  he: [
    "אם עוד נשאר לך כוח, אני ממליץ לשוטט ב{sections}. לא הגענו לשם היום, אבל זה שווה את הזמן — במיוחד עכשיו שיש לך הקשר.",
    "לפני שאתה עוזב: {sections} נמצא ממש מעבר לפינה. לא ביקרנו שם בסיור, אבל עם כל מה שראית, תשים לב לדברים שרוב האנשים מפספסים.",
    "הרווחת קצת זמן חופשי. אם בא לך לחקור, {sections} מתחבר יפה למה שהרגע דיברנו עליו.",
  ],
};

const WANDER_NO_SECTIONS: Record<Language, string[]> = {
  en: [
    "If you want to keep going, just wander. No map, no plan. You'll be surprised what catches your eye now that you know what to look for.",
    "Before you head out: take ten minutes and just walk. Don't read the labels. Just look. After what we've seen today, you'll notice things you never would have before.",
  ],
  es: [
    "Si quieres seguir, simplemente pasea. Sin mapa, sin plan. Te sorprenderá lo que te llama la atención ahora que sabes qué buscar.",
    "Antes de irte: tómate diez minutos y solo camina. No leas las etiquetas. Solo mira. Después de lo que hemos visto hoy, notarás cosas que nunca habrías notado antes.",
  ],
  he: [
    "אם אתה רוצה להמשיך, פשוט תשוטט. בלי מפה, בלי תוכנית. תופתע ממה שיתפוס את העין שלך עכשיו שאתה יודע מה לחפש.",
    "לפני שאתה יוצא: קח עשר דקות ופשוט תלך. אל תקרא את השלטים. פשוט תסתכל. אחרי מה שראינו היום, תשים לב לדברים שמעולם לא היית שם לב אליהם.",
  ],
};

const FUTURE_VISIT: Record<Language, string[]> = {
  en: [
    "And when you come back — because you will — try a completely different route. Start where we ended. Follow a color instead of a theme. Let the museum surprise you. It always has more to say.",
    "Next time you visit {museum}, come without a plan. Sit in front of one piece for twenty minutes. That's a whole different tour. And it's just as good.",
    "The best thing about {museum}? It changes every time you do. Come back in a year. You'll see completely different things. I promise.",
  ],
  es: [
    "Y cuando vuelvas — porque volverás — prueba una ruta completamente diferente. Empieza donde terminamos. Sigue un color en vez de un tema. Deja que el museo te sorprenda.",
    "La próxima vez que visites {museum}, ven sin plan. Siéntate frente a una pieza por veinte minutos. Ese es un tour completamente diferente. Y es igual de bueno.",
    "Lo mejor de {museum}? Cambia cada vez que tú cambias. Vuelve en un año. Verás cosas completamente diferentes. Te lo prometo.",
  ],
  he: [
    "וכשתחזור — כי תחזור — נסה מסלול שונה לגמרי. תתחיל איפה שסיימנו. תעקוב אחרי צבע במקום נושא. תן למוזיאון להפתיע אותך.",
    "בפעם הבאה שתבקר ב{museum}, תבוא בלי תוכנית. תשב מול יצירה אחת עשרים דקות. זה סיור שונה לגמרי. וזה בדיוק באותה מידה טוב.",
    "הדבר הכי טוב ב{museum}? הוא משתנה כל פעם שאתה משתנה. תחזור עוד שנה. תראה דברים שונים לגמרי. אני מבטיח.",
  ],
};

// =============================================================================
// FAREWELL TEMPLATES
// =============================================================================
// The very last words. Warm, personal, memorable.
// Placeholders: {museum}

const FAREWELL: Record<Language, string[]> = {
  en: [
    "Thank you for walking with me today. It's been a genuine pleasure. Now go — and see the world a little differently.",
    "That's our tour. Thank you — for your time, your attention, and your curiosity. Those three things are all a guide could ever ask for.",
    "It's been an honor to share {museum} with you. Take your time on the way out. There's no rush. The best part of any museum visit is the quiet walk back.",
    "Thank you for trusting me with your time in {museum}. I hope something from today stays with you. Safe travels, wherever you're headed.",
    "And that's it. You did it. A whole tour, and you stayed curious the entire time. That's rare, and I appreciate it. Until next time.",
  ],
  es: [
    "Gracias por caminar conmigo hoy. Ha sido un verdadero placer. Ahora ve — y ve el mundo un poco diferente.",
    "Ese es nuestro recorrido. Gracias — por tu tiempo, tu atención y tu curiosidad. Esas tres cosas son todo lo que un guía podría pedir.",
    "Ha sido un honor compartir {museum} contigo. Tómate tu tiempo al salir. No hay prisa. La mejor parte de cualquier visita al museo es la caminata tranquila de vuelta.",
    "Gracias por confiarme tu tiempo en {museum}. Espero que algo de hoy se quede contigo. Buen viaje, dondequiera que vayas.",
    "Y eso es todo. Lo lograste. Un tour completo, y mantuviste la curiosidad todo el tiempo. Eso es raro, y lo aprecio. Hasta la próxima.",
  ],
  he: [
    "תודה שהלכת איתי היום. היה לי עונג אמיתי. עכשיו לך — ותראה את העולם קצת אחרת.",
    "זה הסיור שלנו. תודה — על הזמן שלך, תשומת הלב שלך, והסקרנות שלך. שלושת הדברים האלה הם כל מה שמדריך יכול לבקש.",
    "היה לי כבוד לחלוק את {museum} איתך. קח את הזמן שלך בדרך החוצה. אין לחץ. החלק הכי טוב בכל ביקור במוזיאון הוא ההליכה השקטה חזרה.",
    "תודה שנתת לי אמון עם הזמן שלך ב{museum}. אני מקווה שמשהו מהיום נשאר איתך. נסיעה בטוחה, לאן שלא תלך.",
    "וזהו. עשית את זה. סיור שלם, ונשארת סקרן כל הזמן. זה נדיר, ואני מעריך את זה. עד הפעם הבאה.",
  ],
};

// =============================================================================
// MAIN FUNCTION
// =============================================================================

function pickRandom<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

/**
 * Generate a journey-aware closing narration.
 *
 * This is NOT a generic "thanks for visiting." It's a reflection on
 * the specific tour that just happened — referencing actual stops,
 * the theme explored, and how the visitor's understanding changed.
 */
export function generateJourneyClosing(ctx: JourneyClosingContext): JourneyClosing {
  const { language, theme, spine } = ctx;

  // ── JOURNEY REFLECTION ──
  const reflectionTemplate = pickRandom(langFb(JOURNEY_REFLECTION, language));
  const journeyReflection = reflectionTemplate
    .replace(/\{first\}/g, ctx.firstStopTitle)
    .replace(/\{climax\}/g, ctx.climaxStopTitle)
    .replace(/\{last\}/g, ctx.lastStopTitle)
    .replace(/\{totalStops\}/g, String(ctx.totalStops))
    .replace(/\{museum\}/g, ctx.museumName);

  // ── TRANSFORMATION ──
  const themeTransformations = TRANSFORMATION[theme.id];
  const transformation = themeTransformations
    ? pickRandom(langFb(themeTransformations, language))
    : pickRandom(langFb(GENERIC_TRANSFORMATION, language));

  // ── CARRY-WITH-YOU ──
  const endingInsight = langFb(spine.endingInsight, language);
  const carryTemplate = pickRandom(langFb(CARRY_WITH_YOU, language));
  const carryWithYou = carryTemplate.replace(/\{endingInsight\}/g, endingInsight);

  // ── WANDER SUGGESTION ──
  let wanderSuggestion: string;
  if (ctx.unvisitedSections.length > 0) {
    const sectionNames = ctx.unvisitedSections.slice(0, 2).join(
      language === "he" ? " ו" : language === "es" ? " y " : " and "
    );
    wanderSuggestion = pickRandom(langFb(WANDER_WITH_SECTIONS, language))
      .replace(/\{sections\}/g, sectionNames)
      .replace(/\{museum\}/g, ctx.museumName);
  } else {
    wanderSuggestion = pickRandom(langFb(WANDER_NO_SECTIONS, language));
  }
  // Add a future visit suggestion
  const futureVisit = pickRandom(langFb(FUTURE_VISIT, language))
    .replace(/\{museum\}/g, ctx.museumName);
  wanderSuggestion = `${wanderSuggestion} ${futureVisit}`;

  // ── FAREWELL ──
  const farewell = pickRandom(langFb(FAREWELL, language))
    .replace(/\{museum\}/g, ctx.museumName);

  // ── ASSEMBLE ──
  const fullClosing = [
    journeyReflection,
    "...",
    transformation,
    "...",
    carryWithYou,
    "...",
    wanderSuggestion,
    "...",
    farewell,
  ].join(" ");

  return {
    journeyReflection,
    transformation,
    carryWithYou,
    wanderSuggestion,
    farewell,
    fullClosing,
  };
}
