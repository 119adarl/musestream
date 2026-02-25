/**
 * Transition Engine — Narrative Bridges Between Stops
 *
 * Instead of stops ending abruptly and the next one starting cold,
 * this engine produces spoken transitions that connect consecutive stops
 * through theme, time, emotion, or visual continuity. Walking directions
 * are woven INTO the transitions, not bolted on as separate instructions.
 */

import type { Language, FullLanguageRecord } from "../i18n/languages";
import { langRecord, getLocalizedTemplate, langRecordMap } from "../i18n/languages";
import type { PlannedStop } from "../tour-planner";
import type { VariationTracker } from "../variation-engine";

// =============================================================================
// TYPES
// =============================================================================

export type TransitionType =
  | "thematic"
  | "chronological"
  | "visual"
  | "emotional"
  | "contrast"
  | "artist"
  | "medium";

export interface StopRelationship {
  type: TransitionType;
  sameArtist: boolean;
  sameEra: boolean;
  sameMedium: boolean;
  sameDepartment: boolean;
  contrastingThemes: boolean;
  emotionalShift: boolean;
  /** Rough century gap (0 = same century, 1 = adjacent, etc.) */
  centuryGap: number;
}

export interface TransitionScript {
  type: TransitionType;
  text: string;
  /** Walking direction woven into the transition (included in text) */
  includesWalkingDirection: boolean;
}

// =============================================================================
// TRANSITION TEMPLATES
// =============================================================================

const THEMATIC_TRANSITIONS: FullLanguageRecord<string[]> = langRecord({
  en: [
    "What we just saw was about power. This next piece... is about its absence. As we walk over, let that contrast settle.",
    "That piece asked a question. This next one — which is just through here — might be an answer. Or it might make the question harder.",
    "There's a thread connecting what we just left to where we're headed. The subject changed, but the argument didn't. Follow me.",
    "Same century, completely different conclusion. As we walk over, think about how two people looking at the same world saw something entirely different.",
    "We just stood with someone who was certain. This next artist? Not so much. That uncertainty — you'll feel it the moment you see the work. Come with me.",
    "If the last piece was a statement, what we're about to see is a question mark. Walk with me — it's just around this corner.",
  ],
  es: [
    "Lo que acabamos de ver trataba sobre el poder. Lo siguiente... trata sobre su ausencia. Mientras caminamos, deja que ese contraste se asiente.",
    "Esa pieza hizo una pregunta. La siguiente — que está justo aquí — podría ser una respuesta. O podría hacer la pregunta más difícil.",
    "Hay un hilo que conecta lo que dejamos con a dónde vamos. El tema cambió, pero el argumento no. Sígueme.",
    "Mismo siglo, conclusión completamente diferente. Mientras caminamos, piensa en cómo dos personas mirando el mismo mundo vieron algo totalmente diferente.",
    "Acabamos de estar con alguien que estaba seguro. Este siguiente artista? No tanto. Ven conmigo.",
    "Si la última pieza fue una declaración, lo que vamos a ver es un signo de interrogación. Camina conmigo.",
  ],
  he: [
    "מה שראינו הרגע היה על כוח. היצירה הבאה... על היעדרו. בזמן שנלך, תן לניגוד הזה לשקוע.",
    "היצירה הקודמת שאלה שאלה. הבאה — שנמצאת ממש כאן — אולי תשובה. או אולי תקשה את השאלה. בוא.",
    "יש חוט שמחבר את מה שעזבנו למקום שאנחנו הולכים. הנושא השתנה, אבל הטיעון לא. עקוב אחריי.",
    "אותה מאה, מסקנה שונה לחלוטין. בזמן שנלך, חשוב איך שני אנשים שהסתכלו על אותו עולם ראו משהו שונה לגמרי.",
    "עמדנו עם מישהו שהיה בטוח בעצמו. האמן הבא? לא כל כך. בוא איתי.",
    "אם היצירה הקודמת הייתה הצהרה, מה שנראה עכשיו הוא סימן שאלה. לך איתי.",
  ],
});

const CHRONOLOGICAL_TRANSITIONS: FullLanguageRecord<string[]> = langRecord({
  en: [
    "We've jumped forward two hundred years. The world that made this next piece is completely different. But look — the questions haven't changed.",
    "Time shift. What we just saw came from a world of candlelight and quill pens. Where we're headed now — that world had electricity. The art feels it. Walk with me.",
    "We're rewinding. Going backwards in time as we walk forward through the gallery. The piece ahead of us is older, rawer, and maybe more honest for it.",
    "A generation separates these two works. Enough time for the rules to change, but not enough for anyone to forget them. That tension — you'll see it.",
    "Same city, fifty years later. Everything in the streets changed. The question is whether the art changed with it or fought against it. Let's go find out.",
    "We're crossing a century as we cross this hallway. The artist waiting for us on the other side never knew the one we just left. But I think they would have understood each other.",
  ],
  es: [
    "Saltamos doscientos años hacia adelante. El mundo que creó lo siguiente es completamente diferente. Pero mira — las preguntas no cambiaron.",
    "Cambio de tiempo. Lo que vimos viene de un mundo de velas y plumas. A donde vamos — ese mundo tenía electricidad. Camina conmigo.",
    "Estamos retrocediendo. Yendo hacia atrás en el tiempo mientras caminamos hacia adelante. La pieza que viene es más antigua, más cruda.",
    "Una generación separa estas dos obras. Suficiente tiempo para que las reglas cambien, pero no suficiente para olvidarlas.",
    "Misma ciudad, cincuenta años después. Todo en las calles cambió. La pregunta es si el arte cambió con ello. Vamos a descubrirlo.",
    "Cruzamos un siglo al cruzar este pasillo. El artista que nos espera nunca conoció al que dejamos. Pero creo que se habrían entendido.",
  ],
  he: [
    "קפצנו מאתיים שנה קדימה. העולם שיצר את היצירה הבאה שונה לחלוטין. אבל תראה — השאלות לא השתנו.",
    "שינוי זמן. מה שראינו בא מעולם של נרות ונוצות. לאן שאנחנו הולכים — לעולם הזה כבר היה חשמל. בוא איתי.",
    "אנחנו חוזרים אחורה. הולכים אחורה בזמן בזמן שאנחנו הולכים קדימה בגלריה. מה שמחכה לנו ישן יותר, גולמי יותר.",
    "דור מפריד בין שתי העבודות האלה. מספיק זמן שהכללים ישתנו, אבל לא מספיק שישכחו אותם.",
    "אותה עיר, חמישים שנה אחרי. הכל ברחובות השתנה. השאלה היא אם האמנות השתנתה איתם. בוא נגלה.",
    "אנחנו חוצים מאה בזמן שאנחנו חוצים את המסדרון. האמן שמחכה לנו בצד השני מעולם לא הכיר את זה שעזבנו.",
  ],
});

const VISUAL_TRANSITIONS: FullLanguageRecord<string[]> = langRecord({
  en: [
    "Notice how the light changes as we walk. The architect wanted this hallway to feel like a transition. Because it is one.",
    "The colors are about to shift. Where we were had warmth — earth tones, gold. Where we're headed is cooler. Bluer. You'll feel it before you see it.",
    "As we walk, look at the scale change. We've been with intimate pieces. What's coming is bigger. Physically bigger. Let it fill your field of vision.",
    "We're moving from something dense and detailed to something wide open. Give your eyes a moment to adjust. The spaciousness is deliberate.",
    "Pay attention to the ceiling height as we cross this threshold. Higher ceilings, different light. The curators are setting a mood before you even see the art.",
    "The surface changes here. We've been looking at paint — layers of it, thick and deliberate. What's ahead is carved. Subtracted, not added. Different kind of craft entirely.",
  ],
  es: [
    "Nota cómo cambia la luz mientras caminamos. El arquitecto quería que este pasillo se sintiera como una transición. Porque lo es.",
    "Los colores están a punto de cambiar. Donde estábamos tenía calidez — tonos tierra, dorado. A donde vamos es más frío. Lo sentirás antes de verlo.",
    "Mientras caminamos, observa el cambio de escala. Hemos estado con piezas íntimas. Lo que viene es más grande. Deja que llene tu campo visual.",
    "Nos movemos de algo denso y detallado a algo abierto. Dale a tus ojos un momento. La amplitud es deliberada.",
    "Presta atención a la altura del techo al cruzar. Techos más altos, luz diferente. Los curadores están creando un ambiente.",
    "La superficie cambia aquí. Hemos estado mirando pintura — capas de ella. Lo que viene está tallado. Restado, no agregado.",
  ],
  he: [
    "שים לב איך האור משתנה בזמן שנלך. האדריכל רצה שהמסדרון ירגיש כמו מעבר. כי הוא כזה.",
    "הצבעים עומדים להשתנות. איפה שהיינו היה חם — גוונים חומים, זהב. לאן שנלך זה קר יותר. תרגיש את זה לפני שתראה.",
    "בזמן שנלך, שים לב לשינוי בסקאלה. היינו עם יצירות אינטימיות. מה שבא הוא גדול יותר. תן לזה למלא את שדה הראייה שלך.",
    "אנחנו עוברים ממשהו צפוף ומפורט למשהו פתוח. תן לעיניים רגע להסתגל.",
    "שים לב לגובה התקרה כשנחצה את הסף. תקרות גבוהות יותר, אור אחר. האוצרים יוצרים אווירה.",
    "המשטח משתנה כאן. הסתכלנו על צבע — שכבות שלו. מה שמחכה חצוב. גרוע, לא מוסף.",
  ],
});

const EMOTIONAL_TRANSITIONS: FullLanguageRecord<string[]> = langRecord({
  en: [
    "Take a breath. That last piece was heavy. This one is lighter. I promise.",
    "Okay, let's exhale. We went deep with that one. Where we're going next has a different energy — quieter, more personal. Let it come to you.",
    "That one demanded something from you. This next one gives something back. The shift is intentional — you need it, and so does the tour.",
    "We're turning a corner — emotionally, not just physically. What's ahead has a gentleness to it that I think you'll welcome right now.",
    "I can feel the weight of that last one. Let's carry it with us, but lightly. What's next won't ask as much. Come.",
    "The mood is about to change. If the last piece was a storm, this one is the clearing after. Walk with me — you'll see what I mean.",
  ],
  es: [
    "Respira. Esa última pieza fue pesada. Esta es más ligera. Te lo prometo.",
    "Bien, exhalemos. Fuimos profundo con esa. A donde vamos tiene una energía diferente — más tranquila, más personal.",
    "Esa te exigió algo. La siguiente te devuelve algo. El cambio es intencional.",
    "Estamos girando una esquina — emocionalmente, no solo físicamente. Lo que viene tiene una suavidad que creo agradecerás ahora.",
    "Siento el peso de la última. Llevémoslo con nosotros, pero con ligereza. Lo que sigue no va a pedir tanto. Ven.",
    "El ánimo está por cambiar. Si la última pieza fue una tormenta, esta es la calma después.",
  ],
  he: [
    "קח נשימה. היצירה הקודמת הייתה כבדה. הבאה קלה יותר. אני מבטיח.",
    "טוב, בוא ננשוף. הלכנו עמוק עם הקודמת. לאן שנלך יש אנרגיה אחרת — שקטה יותר, אישית יותר.",
    "היצירה הקודמת דרשה ממך משהו. הבאה מחזירה משהו. השינוי מכוון.",
    "אנחנו פונים בפינה — רגשית, לא רק פיזית. מה שלפנינו יש בו עדינות שאני חושב שתקבל אותה בברכה.",
    "אני מרגיש את המשקל של הקודמת. בוא ניקח אותו איתנו, אבל בקלילות. מה שבא לא ידרוש כל כך הרבה.",
    "מצב הרוח עומד להשתנות. אם היצירה הקודמת הייתה סערה, הבאה היא הניקיון אחריה.",
  ],
});

const CONTRAST_TRANSITIONS: FullLanguageRecord<string[]> = langRecord({
  en: [
    "Everything about what's coming is the opposite of what we just saw. And that's not an accident — someone arranged these two next to each other. The question is why.",
    "If those two artists met, I don't think they'd agree on anything. And yet they're both trying to solve the same problem. You'll see it. Come.",
    "Same subject, completely different conclusion. That's what makes this walk interesting — the disagreements are more honest than the agreements.",
    "We're going from order to chaos. From someone who measured every line to someone who threw paint and trusted the accident. Both approaches made something lasting.",
    "The artist we just left worked in silence and solitude. The one we're about to meet worked in the middle of everything — noise, politics, love affairs. Their art couldn't be more different. Or could it?",
  ],
  es: [
    "Todo sobre lo que viene es lo opuesto a lo que vimos. Y no es casualidad — alguien los puso juntos. La pregunta es por qué.",
    "Si esos artistas se hubieran conocido, no creo que estuvieran de acuerdo en nada. Y sin embargo ambos intentan resolver el mismo problema. Ven.",
    "Mismo tema, conclusión completamente diferente. Eso es lo que hace interesante este recorrido — los desacuerdos son más honestos.",
    "Vamos del orden al caos. De alguien que midió cada línea a alguien que lanzó pintura y confió en el accidente.",
    "El artista que dejamos trabajaba en silencio. El que vamos a ver trabajaba en medio de todo — ruido, política. Su arte no podría ser más diferente.",
  ],
  he: [
    "הכל לגבי מה שמגיע הוא ההפך ממה שראינו. וזה לא מקרי — מישהו סידר את השניים האלה זה ליד זה. השאלה היא למה.",
    "אם שני האמנים היו נפגשים, אני לא חושב שהיו מסכימים על שום דבר. ועדיין שניהם מנסים לפתור את אותה בעיה. בוא.",
    "אותו נושא, מסקנה שונה לחלוטין. זה מה שהופך את ההליכה הזו למעניינת — חוסר ההסכמות כנים יותר.",
    "אנחנו עוברים מסדר לכאוס. ממישהו שמדד כל קו למישהו שזרק צבע וסמך על המקרה.",
    "האמן שעזבנו עבד בשקט ובבדידות. זה שנפגוש עכשיו עבד באמצע הכל — רעש, פוליטיקה. האמנות שלהם לא יכולה להיות יותר שונה.",
  ],
});

const ARTIST_TRANSITIONS: FullLanguageRecord<string[]> = langRecord({
  en: [
    "Same artist. Different decade. See if you can spot what changed — in the technique, and maybe in the person behind it.",
    "We're staying with {artist} for one more stop. But this is a different {artist}. Older, more confident — or more desperate. Let's see which.",
    "This next piece is also by {artist}. But it was made at a very different point in their life. Walk with me — the shift is visible.",
    "More from {artist}. I wanted to show you this one because it contradicts what we just saw. Same hand, different mind.",
  ],
  es: [
    "Mismo artista. Diferente década. A ver si puedes notar qué cambió — en la técnica, y quizá en la persona detrás.",
    "Nos quedamos con {artist} una parada más. Pero este es un {artist} diferente. Mayor, más seguro — o más desesperado.",
    "La siguiente pieza también es de {artist}. Pero fue hecha en un momento muy diferente de su vida. Camina conmigo.",
    "Más de {artist}. Quise mostrarte esta porque contradice lo que vimos. Misma mano, mente diferente.",
  ],
  he: [
    "אותו אמן. עשור אחר. תראה אם אתה יכול לזהות מה השתנה — בטכניקה, ואולי באדם שמאחוריה.",
    "נשארים עם {artist} עוד תחנה אחת. אבל זה {artist} אחר. מבוגר יותר, בטוח יותר — או נואש יותר.",
    "היצירה הבאה גם של {artist}. אבל היא נוצרה בנקודה מאוד שונה בחייהם. בוא איתי.",
    "עוד מ{artist}. רציתי להראות לך את זו כי היא סותרת את מה שראינו. אותה יד, מוח אחר.",
  ],
});

const MEDIUM_TRANSITIONS: FullLanguageRecord<string[]> = langRecord({
  en: [
    "We've been looking at paint. What's next is stone. Your eyes will need to work differently — less color, more form. Give them a moment.",
    "Different material, same impulse. Someone needed to make something permanent. Whether it's clay or oil on canvas, that need is the same.",
    "We're shifting from two dimensions to three. It's a different kind of encounter — you can walk around this next one. The view changes with every step.",
  ],
  es: [
    "Hemos estado mirando pintura. Lo siguiente es piedra. Tus ojos necesitarán trabajar diferente — menos color, más forma.",
    "Material diferente, mismo impulso. Alguien necesitaba hacer algo permanente. Ya sea arcilla o óleo, esa necesidad es la misma.",
    "Pasamos de dos dimensiones a tres. Es un encuentro diferente — puedes caminar alrededor. La vista cambia con cada paso.",
  ],
  he: [
    "הסתכלנו על צבע. הבא הוא אבן. העיניים שלך יצטרכו לעבוד אחרת — פחות צבע, יותר צורה.",
    "חומר אחר, אותו דחף. מישהו היה צריך ליצור משהו קבוע. בין אם חימר או שמן על בד, הצורך הוא אותו דבר.",
    "עוברים משתי מימדים לשלוש. זו פגישה אחרת — אפשר ללכת סביב הבא. המבט משתנה עם כל צעד.",
  ],
});

// =============================================================================
// WALKING DIRECTION WEAVERS
// =============================================================================

const WALKING_WEAVERS: FullLanguageRecord<string[]> = langRecord({
  en: [
    "Follow me through here.",
    "It's just around this corner.",
    "Walk with me — it's close.",
    "Come with me. Just through that doorway.",
    "We're heading this way.",
    "A short walk from here.",
  ],
  es: [
    "Sígueme por aquí.",
    "Está justo al dar la vuelta.",
    "Camina conmigo — está cerca.",
    "Ven conmigo. Por esa puerta.",
    "Vamos por aquí.",
    "Un paseo corto desde aquí.",
  ],
  he: [
    "בוא אחריי מכאן.",
    "זה ממש מעבר לפינה.",
    "לך איתי — זה קרוב.",
    "בוא איתי. דרך הדלת הזו.",
    "אנחנו הולכים לכיוון הזה.",
    "הליכה קצרה מכאן.",
  ],
});

// =============================================================================
// RELATIONSHIP DETECTION
// =============================================================================

function extractYear(dateStr?: string): number | null {
  if (!dateStr) return null;
  const m = dateStr.match(/\d{4}/);
  return m ? parseInt(m[0]) : null;
}

function getCentury(year: number): number {
  return Math.ceil(year / 100);
}

export function detectRelationship(
  from: PlannedStop,
  to: PlannedStop,
): StopRelationship {
  const fromArtist = from.exhibit.artist?.toLowerCase().trim();
  const toArtist = to.exhibit.artist?.toLowerCase().trim();
  const sameArtist = !!(fromArtist && toArtist && fromArtist === toArtist);

  const fromYear = extractYear(from.exhibit.date);
  const toYear = extractYear(to.exhibit.date);
  const centuryGap = (fromYear && toYear)
    ? Math.abs(getCentury(fromYear) - getCentury(toYear))
    : 0;
  const sameEra = centuryGap <= 1;

  const fromMedium = from.exhibit.medium?.toLowerCase() ?? "";
  const toMedium = to.exhibit.medium?.toLowerCase() ?? "";
  const sameMedium = !!(fromMedium && toMedium && fromMedium === toMedium);

  const fromDept = from.exhibit.department?.toLowerCase() ?? "";
  const toDept = to.exhibit.department?.toLowerCase() ?? "";
  const sameDepartment = !!(fromDept && toDept && fromDept === toDept);

  const emotionalShift = from.emotionalTone !== to.emotionalTone;

  const contrastingThemes = !sameEra || emotionalShift;

  let type: TransitionType;
  if (sameArtist) {
    type = "artist";
  } else if (centuryGap >= 2) {
    type = "chronological";
  } else if (!sameMedium && fromMedium && toMedium) {
    type = "medium";
  } else if (contrastingThemes) {
    type = emotionalShift ? "emotional" : "contrast";
  } else if (!sameDepartment && fromDept && toDept) {
    type = "thematic";
  } else {
    type = "visual";
  }

  return {
    type,
    sameArtist,
    sameEra,
    sameMedium,
    sameDepartment,
    contrastingThemes,
    emotionalShift,
    centuryGap,
  };
}

// =============================================================================
// TRANSITION GENERATOR
// =============================================================================

const POOL_MAP: Record<TransitionType, FullLanguageRecord<string[]>> = langRecordMap({
  thematic: THEMATIC_TRANSITIONS,
  chronological: CHRONOLOGICAL_TRANSITIONS,
  visual: VISUAL_TRANSITIONS,
  emotional: EMOTIONAL_TRANSITIONS,
  contrast: CONTRAST_TRANSITIONS,
  artist: ARTIST_TRANSITIONS,
  medium: MEDIUM_TRANSITIONS,
});

/**
 * Generate a narrative transition between two consecutive stops.
 *
 * Walking directions are woven into the transition text rather than
 * appended as a separate sentence.
 */
export function generateTransition(
  from: PlannedStop,
  to: PlannedStop,
  language: Language,
  tracker?: VariationTracker,
): TransitionScript {
  const rel = detectRelationship(from, to);
  const pool = POOL_MAP[rel.type]?.[language] ?? POOL_MAP[rel.type]?.en ?? THEMATIC_TRANSITIONS.en;

  let text: string;
  if (tracker) {
    text = tracker.pickFromPool("transition", pool, to.order);
    tracker.record("transition", text, to.order);
  } else {
    text = pool[Math.floor(Math.random() * pool.length)];
  }

  // Substitute {artist} if present
  if (to.exhibit.artist) {
    text = text.replace(/\{artist\}/g, to.exhibit.artist);
  }

  const hasDirection = /walk|follow|come|heading|corner|doorway|through|here|camina|sígueme|ven|vamos|בוא|לך|עקוב/i.test(text);

  if (!hasDirection) {
    const weavers = WALKING_WEAVERS[language] ?? WALKING_WEAVERS.en;
    const weaver = weavers[Math.floor(Math.random() * weavers.length)];
    text = text + " " + weaver;
  }

  return {
    type: rel.type,
    text,
    includesWalkingDirection: true,
  };
}

/**
 * Generate transitions for an entire tour (all consecutive stop pairs).
 * Returns an array of length `stops.length - 1`.
 */
export function generateTourTransitions(
  stops: PlannedStop[],
  language: Language,
  tracker?: VariationTracker,
): TransitionScript[] {
  const transitions: TransitionScript[] = [];
  for (let i = 0; i < stops.length - 1; i++) {
    transitions.push(generateTransition(stops[i], stops[i + 1], language, tracker));
  }
  return transitions;
}

/**
 * Exported for testing — access the raw template pools.
 */
export const _TEMPLATE_POOLS = POOL_MAP;
export const _WALKING_WEAVERS = WALKING_WEAVERS;
