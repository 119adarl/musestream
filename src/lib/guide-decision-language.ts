/**
 * =============================================================================
 * GUIDE DECISION LANGUAGE
 * =============================================================================
 *
 * Real-time decision language makes the guide sound like a PERSON making
 * judgment calls, not a script being read. The guide should feel like
 * someone who considered multiple options and chose THIS path for THIS visitor.
 *
 * Decision language is inserted into transitions and walking narration.
 * It surfaces the WHY behind route choices:
 *
 *   "We could turn left here, but I think you'll get more from going right."
 *   "Normally I'd skip this, but based on what you liked earlier…"
 *   "There's a whole wing of portraits back there, but honestly? You've
 *    already seen the best one. Let's keep going."
 *
 * The guide never says "the algorithm chose this" — it always sounds like
 * personal expertise and in-the-moment judgment.
 *
 * =============================================================================
 */

import type { Language, FullLanguageRecord } from "./i18n/languages";
import { langRecord, getLocalizedTemplate, langRecordMap } from "./i18n/languages";
import type { ExhibitCandidate, NarrativeStop, NarrativePhase } from "./narrative-first-builder";

// =============================================================================
// TYPES
// =============================================================================

/**
 * A decision reason — the underlying signal that prompted the guide's language.
 */
export type DecisionReason =
  /** We're skipping a nearby gallery that's less relevant to this visitor */
  | "skipping_gallery"
  /** We're taking a detour to something the visitor would love */
  | "detour_for_interest"
  /** We chose this stop over alternatives in the same area */
  | "chose_over_alternative"
  /** We're going right instead of left (or vice versa) — directional choice */
  | "directional_choice"
  /** The visitor liked a previous stop, and this connects to it */
  | "callback_to_liked"
  /** We're speeding past this area because the visitor is short on time */
  | "time_compression"
  /** We're slowing down because this area matches the visitor's interests */
  | "interest_slowdown"
  /** We're adding an unplanned stop because something caught the guide's eye */
  | "spontaneous_addition"
  /** We're skipping something famous because we have something better for this visitor */
  | "skipping_famous"
  /** We're including something lesser-known that's a hidden gem */
  | "hidden_gem"
  /** The next section is a contrast from what we just saw — the guide flags it */
  | "contrast_ahead"
  /** The guide acknowledges we're passing something worth seeing another time */
  | "save_for_next_time"
  /** The guide adjusts the route based on the current pacing */
  | "pacing_adjustment";

/**
 * Context for generating decision language.
 * All fields are optional — the more context, the more specific the language.
 */
export interface DecisionContext {
  /** The reason for this decision */
  reason: DecisionReason;
  /** The current stop we're at or heading to */
  currentStop?: NarrativeStop;
  /** The previous stop we just came from */
  previousStop?: NarrativeStop;
  /** The name of the gallery/section being skipped */
  skippedGalleryName?: string;
  /** The name of the gallery/section being chosen instead */
  chosenGalleryName?: string;
  /** An alternative exhibit that was considered but not chosen */
  alternativeTitle?: string;
  /** Why the alternative was skipped (in plain terms) */
  alternativeReason?: string;
  /** The visitor's profile score for the current stop */
  profileScore?: number;
  /** The visitor's profile score for the skipped alternative */
  alternativeProfileScore?: number;
  /** Physical direction being taken ("left", "right", "straight", "upstairs") */
  direction?: string;
  /** The opposing direction not taken */
  oppositeDirection?: string;
  /** Whether the visitor is short on time */
  isTimeConstrained?: boolean;
  /** Current stop's phase in the narrative arc */
  phase?: NarrativePhase;
  /** Number of stops remaining */
  stopsRemaining?: number;
  /** Total stops in the tour */
  totalStops?: number;
}

/**
 * Generated decision language — one spoken line + metadata.
 */
export interface DecisionLanguageResult {
  /** The spoken line the guide says */
  spoken: string;
  /** The underlying reason */
  reason: DecisionReason;
  /** Where to insert this: "before_walking", "during_walking", "before_arrival" */
  placement: "before_walking" | "during_walking" | "before_arrival";
}

// =============================================================================
// TEMPLATE BANKS
// =============================================================================
// Each reason has 6-8 templates per language. Templates use {placeholders}
// that get replaced with context-specific data.

const TEMPLATES: Record<DecisionReason, FullLanguageRecord<string[]>> = langRecordMap({
  skipping_gallery: langRecord({
    en: [
      "We could go through {skipped} here, but I think you'll get more from what's ahead.",
      "There's a whole section of {skipped} to our left — worth seeing another time, but not today. Today we have something better for you.",
      "I'm going to walk you right past {skipped}. It's good, but it's not why we're here.",
      "You might notice {skipped} as we pass. Another day, definitely. But right now, I don't want to lose our thread.",
      "Some guides would stop in {skipped} here. I won't — I know what's coming next, and I think it'll hit harder if we keep moving.",
      "We're passing {skipped} — and I can see it's tempting. But trust me on this one.",
    ],
    es: [
      "Podríamos pasar por {skipped} aquí, pero creo que lo que viene adelante te va a gustar más.",
      "Hay toda una sección de {skipped} a nuestra izquierda — vale la pena verla otro día, pero no hoy.",
      "Voy a llevarte directo más allá de {skipped}. Es bueno, pero no es por lo que estamos aquí.",
      "Quizás notes {skipped} al pasar. Otro día, sin duda. Pero ahora no quiero perder nuestro hilo.",
      "Algunos guías se detendrían en {skipped}. Yo no — sé lo que viene después.",
      "Estamos pasando {skipped} — y puedo ver que es tentador. Pero confía en mí en esto.",
    ],
    he: [
      "יכולנו לעבור דרך {skipped} כאן, אבל אני חושב שתקבל יותר ממה שלפנינו.",
      "יש פה אגף שלם של {skipped} משמאלנו — שווה לראות פעם אחרת, אבל לא היום.",
      "אני הולך להעביר אותך ישר ליד {skipped}. זה טוב, אבל זו לא הסיבה שאנחנו כאן.",
      "אולי תשים לב ל{skipped} בזמן שאנחנו עוברים. יום אחר, בהחלט. אבל עכשיו אני לא רוצה לאבד את הקו שלנו.",
      "מדריכים אחרים היו עוצרים ב{skipped}. אני לא — אני יודע מה בא אחר כך.",
      "אנחנו עוברים ליד {skipped} — ואני רואה שזה מפתה. אבל סמוך עליי בזה.",
    ],
  }),

  detour_for_interest: langRecord({
    en: [
      "Okay, small detour. {chosen} isn't on the usual route, but I have a feeling you'll love it.",
      "I'm going to take us slightly off the beaten path here. There's something in {chosen} I think you need to see.",
      "This isn't where most tours go, but based on what caught your eye earlier, I want to show you {chosen}.",
      "Normally I'd keep going straight, but {chosen} is too good to skip for someone like you.",
      "Bear with me — I'm taking a quick side trip. {chosen} isn't on the standard route, but it's exactly your kind of thing.",
      "I'm making a judgment call here. Let's swing by {chosen}. You'll see why in a moment.",
    ],
    es: [
      "Bien, pequeño desvío. {chosen} no está en la ruta habitual, pero tengo la sensación de que te va a encantar.",
      "Voy a sacarnos un poco del camino trillado. Hay algo en {chosen} que creo que necesitas ver.",
      "Esto no es adonde van la mayoría de los tours, pero basándome en lo que te llamó la atención antes, quiero mostrarte {chosen}.",
      "Normalmente seguiría recto, pero {chosen} es demasiado bueno para saltárselo para alguien como tú.",
      "Ten paciencia — estoy tomando un pequeño desvío. {chosen} es exactamente lo tuyo.",
      "Estoy haciendo una decisión aquí. Pasemos por {chosen}. Ya verás por qué en un momento.",
    ],
    he: [
      "אוקיי, סטייה קטנה. {chosen} לא נמצא במסלול הרגיל, אבל יש לי תחושה שתאהב את זה.",
      "אני הולך לקחת אותנו קצת מחוץ למסלול. יש משהו ב{chosen} שאני חושב שאתה צריך לראות.",
      "זה לא לאן רוב הסיורים הולכים, אבל בהתבסס על מה שתפס את העין שלך קודם, אני רוצה להראות לך את {chosen}.",
      "בדרך כלל הייתי ממשיך ישר, אבל {chosen} טוב מדי לדלג עליו בשבילך.",
      "סבלנות — אני לוקח סטייה קצרה. {chosen} זה בדיוק הדבר שלך.",
      "אני מקבל החלטה כאן. בוא נעבור דרך {chosen}. תראה למה בעוד רגע.",
    ],
  }),

  chose_over_alternative: langRecord({
    en: [
      "There's also {alternative} nearby, and it's lovely. But {current} tells a better story for where we're headed.",
      "I thought about taking you to {alternative} instead. But honestly? {current} is the one that'll stay with you.",
      "Between {alternative} and {current}, this was an easy call. You'll see why.",
      "Some people prefer {alternative} — and I get it. But I think {current} speaks to what we've been exploring.",
      "I picked {current} over {alternative} deliberately. There's something here that connects to what you responded to earlier.",
      "We had a choice here. {alternative} is famous, sure. But {current}? {current} is special.",
    ],
    es: [
      "También está {alternative} cerca, y es precioso. Pero {current} cuenta una mejor historia para adonde vamos.",
      "Pensé en llevarte a {alternative}. Pero honestamente, {current} es el que se va a quedar contigo.",
      "Entre {alternative} y {current}, fue una decisión fácil. Ya verás por qué.",
      "Algunas personas prefieren {alternative} — y lo entiendo. Pero creo que {current} habla de lo que hemos estado explorando.",
      "Elegí {current} sobre {alternative} deliberadamente. Hay algo aquí que conecta con lo que te gustó antes.",
      "Teníamos una opción aquí. {alternative} es famoso, claro. Pero {current}? {current} es especial.",
    ],
    he: [
      "יש גם את {alternative} בקרבת מקום, וזה מקסים. אבל {current} מספר סיפור טוב יותר לאן שאנחנו הולכים.",
      "חשבתי לקחת אותך ל{alternative} במקום. אבל בכנות? {current} הוא זה שיישאר איתך.",
      "בין {alternative} ל{current}, זו הייתה החלטה קלה. תראה למה.",
      "אנשים מסוימים מעדיפים את {alternative} — ואני מבין. אבל אני חושב ש{current} מדבר על מה שחקרנו.",
      "בחרתי ב{current} על פני {alternative} בכוונה. יש כאן משהו שמתחבר למה שתפס אותך קודם.",
      "הייתה לנו בחירה כאן. {alternative} מפורסם, בטח. אבל {current}? {current} מיוחד.",
    ],
  }),

  directional_choice: langRecord({
    en: [
      "We could go {opposite} here — and most people do. But let's go {direction}. Trust the detour.",
      "See that corridor to the {opposite}? Good stuff down there. But our story goes {direction}.",
      "I'm steering us {direction} here. The {opposite} path has its merits, but what's {direction} fits our thread better.",
      "Left or right moment. I'm going {direction}. Here's why you'll be glad.",
      "{direction} it is. The {opposite} wing is beautiful, but it would break our momentum.",
    ],
    es: [
      "Podríamos ir a la {opposite} aquí — y la mayoría lo hace. Pero vamos a la {direction}. Confía en el desvío.",
      "¿Ves ese pasillo a la {opposite}? Cosas buenas por allí. Pero nuestra historia va a la {direction}.",
      "Nos estoy dirigiendo a la {direction}. El camino de la {opposite} tiene sus méritos, pero lo de la {direction} encaja mejor.",
      "Momento de izquierda o derecha. Voy a la {direction}. Ya verás por qué te alegrarás.",
      "A la {direction} será. El ala {opposite} es hermosa, pero rompería nuestro impulso.",
    ],
    he: [
      "יכולנו ללכת {opposite} כאן — ורוב האנשים עושים את זה. אבל בוא נלך {direction}. סמוך על הסטייה.",
      "רואה את המסדרון ל{opposite}? דברים טובים שם. אבל הסיפור שלנו הולך {direction}.",
      "אני מנווט אותנו {direction} כאן. הנתיב ל{opposite} טוב, אבל מה שב{direction} מתאים לנו יותר.",
      "רגע של שמאל או ימין. אני הולך {direction}. הנה למה תשמח.",
      "{direction} יהיה. האגף ב{opposite} יפה, אבל הוא ישבור לנו את הקצב.",
    ],
  }),

  callback_to_liked: langRecord({
    en: [
      "Remember what we saw at {previous}? This next piece is going to make you think about that differently.",
      "Based on how you responded to {previous}, I have a feeling about what's next. Let me show you.",
      "You lingered at {previous} — I noticed. What's coming next is in that same vein, but it goes deeper.",
      "There's a reason I'm bringing you here after {previous}. You'll feel the connection.",
      "I picked this next stop because of {previous}. The two are in conversation with each other.",
    ],
    es: [
      "¿Recuerdas lo que vimos en {previous}? Esta próxima pieza te hará pensar en eso de manera diferente.",
      "Basándome en cómo respondiste a {previous}, tengo una corazonada sobre lo que sigue.",
      "Te quedaste en {previous} — lo noté. Lo que viene a continuación va en esa misma línea, pero va más profundo.",
      "Hay una razón por la que te traigo aquí después de {previous}. Sentirás la conexión.",
      "Elegí esta próxima parada por {previous}. Las dos están en conversación entre sí.",
    ],
    he: [
      "זוכר מה ראינו ב{previous}? היצירה הבאה תגרום לך לחשוב על זה אחרת.",
      "בהתבסס על איך שהגבת ל{previous}, יש לי תחושה לגבי מה שבא. תן לי להראות לך.",
      "התעכבת ב{previous} — שמתי לב. מה שבא אחר כך באותו כיוון, אבל הולך עמוק יותר.",
      "יש סיבה שאני מביא אותך לכאן אחרי {previous}. תרגיש את החיבור.",
      "בחרתי את התחנה הבאה בגלל {previous}. השניים מנהלים שיחה ביניהם.",
    ],
  }),

  time_compression: langRecord({
    en: [
      "We're going to pick up the pace through here. There's good art on both sides, but I want to save our time for what's ahead.",
      "Normally I'd slow down in this section. But with our schedule, I'm going to walk you through briskly — and I promise the payoff is worth it.",
      "I'm going to be honest — there are three things here I'd love to show you. But two of them will be here next time. The one that matters most is ahead.",
      "Quick pace through this corridor. I know it looks interesting, but I'm protecting your time for something better.",
      "We're cutting through here efficiently. Not because it's not good — it is — but because what's coming next is the real reason we're here.",
    ],
    es: [
      "Vamos a acelerar el paso por aquí. Hay buen arte a ambos lados, pero quiero guardar nuestro tiempo para lo que viene.",
      "Normalmente me detendría en esta sección. Pero con nuestro horario, voy a llevarte rápido — y te prometo que vale la pena.",
      "Voy a ser honesto — hay tres cosas aquí que me encantaría mostrarte. Pero dos estarán aquí la próxima vez.",
      "Paso rápido por este pasillo. Sé que parece interesante, pero estoy protegiendo tu tiempo para algo mejor.",
      "Estamos cruzando aquí eficientemente. No porque no sea bueno — lo es — sino porque lo que viene es la verdadera razón.",
    ],
    he: [
      "אנחנו הולכים להאיץ את הקצב כאן. יש אמנות טובה משני הצדדים, אבל אני רוצה לשמור את הזמן שלנו למה שלפנינו.",
      "בדרך כלל הייתי מאט בסעיף הזה. אבל עם לוח הזמנים שלנו, אני הולך לקחת אותך מהר — ואני מבטיח שזה שווה את זה.",
      "אני הולך להיות כנה — יש שלושה דברים כאן שהייתי רוצה להראות לך. אבל שניים מהם יהיו כאן בפעם הבאה.",
      "קצב מהיר דרך המסדרון הזה. אני יודע שזה נראה מעניין, אבל אני מגן על הזמן שלך למשהו טוב יותר.",
      "אנחנו חותכים דרך כאן ביעילות. לא כי זה לא טוב — זה כן — אלא כי מה שבא אחר כך הוא הסיבה האמיתית.",
    ],
  }),

  interest_slowdown: langRecord({
    en: [
      "I want to take our time here. This section has something I think you'll really connect with.",
      "Let's slow down for a moment. I can tell this is your kind of territory.",
      "We're not rushing through this part. I picked it specifically, and I want you to take it in.",
      "This is where the tour gets personal. Let's give this the attention it deserves.",
      "I'm going to linger here a bit longer than usual. You'll understand why in a second.",
    ],
    es: [
      "Quiero que nos tomemos nuestro tiempo aquí. Esta sección tiene algo con lo que creo que conectarás.",
      "Vamos a ir más despacio un momento. Puedo decir que este es tu tipo de territorio.",
      "No vamos a apurarnos por esta parte. La elegí específicamente.",
      "Aquí es donde el tour se vuelve personal. Démosle la atención que merece.",
      "Voy a quedarme aquí un poco más de lo habitual. Entenderás por qué en un segundo.",
    ],
    he: [
      "אני רוצה שניקח את הזמן שלנו כאן. לסעיף הזה יש משהו שאני חושב שבאמת תתחבר אליו.",
      "בוא נאט לרגע. אני יכול לראות שזה הטריטוריה שלך.",
      "אנחנו לא ממהרים דרך החלק הזה. בחרתי אותו במיוחד.",
      "כאן הסיור הופך לאישי. בוא ניתן לזה את תשומת הלב שמגיעה לו.",
      "אני הולך להתעכב כאן קצת יותר מהרגיל. תבין למה בעוד שנייה.",
    ],
  }),

  spontaneous_addition: langRecord({
    en: [
      "Okay, this wasn't on my plan, but I just noticed something I can't let you walk past. Quick stop.",
      "Change of plans for a second. See this? I wasn't going to stop here, but it's too good right now.",
      "I'm improvising here. This piece just caught my eye and I think it's going to surprise you.",
      "Unplanned stop — but the best moments on tours are the ones that happen like this.",
      "This is me going off-script for a moment. Sometimes the museum tells you what to show.",
    ],
    es: [
      "Bien, esto no estaba en mi plan, pero acabo de notar algo que no puedo dejarte pasar. Parada rápida.",
      "Cambio de planes por un segundo. ¿Ves esto? No iba a parar aquí, pero es demasiado bueno.",
      "Estoy improvisando aquí. Esta pieza me acaba de llamar la atención y creo que te va a sorprender.",
      "Parada no planificada — pero los mejores momentos en los tours pasan así.",
      "Este soy yo saliéndome del guion. A veces el museo te dice qué mostrar.",
    ],
    he: [
      "אוקיי, זה לא היה בתוכנית שלי, אבל רגע שמתי לב למשהו שאני לא יכול לתת לך לעבור ליד. עצירה מהירה.",
      "שינוי תוכניות לשנייה. רואה את זה? לא תכננתי לעצור כאן, אבל זה טוב מדי.",
      "אני מאלתר כאן. היצירה הזו רגע תפסה לי את העין ואני חושב שהיא תפתיע אותך.",
      "עצירה לא מתוכננת — אבל הרגעים הכי טובים בסיורים קורים ככה.",
      "זה אני יוצא מהתסריט לרגע. לפעמים המוזיאון אומר לך מה להראות.",
    ],
  }),

  skipping_famous: langRecord({
    en: [
      "I know everyone talks about {alternative}. And it's good — it really is. But for what we're exploring today, {current} is the one that matters.",
      "You might wonder why we're not stopping at {alternative}. Here's the thing — {current} will give you something {alternative} won't.",
      "Normally I'd take you to {alternative}, but based on our journey so far? {current} is the better choice. You'll see.",
      "{alternative} gets all the postcards. But {current}? This is the one the curators wish people would see.",
      "Most tours would park you in front of {alternative} for ten minutes. We're doing something different. Something better.",
    ],
    es: [
      "Sé que todos hablan de {alternative}. Y es bueno — realmente lo es. Pero para lo que estamos explorando hoy, {current} es el que importa.",
      "Quizás te preguntes por qué no nos detenemos en {alternative}. La cosa es que {current} te dará algo que {alternative} no.",
      "Normalmente te llevaría a {alternative}, pero basándome en nuestro viaje hasta ahora, {current} es la mejor elección.",
      "{alternative} tiene todas las postales. ¿Pero {current}? Este es el que los curadores desearían que la gente viera.",
      "La mayoría de tours te pondrían frente a {alternative} diez minutos. Nosotros hacemos algo diferente. Algo mejor.",
    ],
    he: [
      "אני יודע שכולם מדברים על {alternative}. וזה טוב — באמת. אבל למה שאנחנו חוקרים היום, {current} הוא זה שחשוב.",
      "אולי תתהה למה אנחנו לא עוצרים ב{alternative}. הנה העניין — {current} ייתן לך משהו ש{alternative} לא.",
      "בדרך כלל הייתי לוקח אותך ל{alternative}, אבל בהתבסס על המסע שלנו עד כה? {current} הבחירה הטובה יותר.",
      "{alternative} מקבל את כל הגלויות. אבל {current}? זה זה שהאוצרים היו רוצים שאנשים יראו.",
      "רוב הסיורים היו מעמידים אותך מול {alternative} עשר דקות. אנחנו עושים משהו אחר. משהו טוב יותר.",
    ],
  }),

  hidden_gem: langRecord({
    en: [
      "Most people walk right past this. That's exactly why I'm stopping you here.",
      "This is one of those pieces that rewards attention. Almost nobody pauses for it — their loss.",
      "Here's a secret the museum doesn't advertise. This little piece? It's quietly extraordinary.",
      "I love bringing people to this one. It doesn't have a gift shop poster, and that's exactly the point.",
      "The crowd is always over there. We're over here. And trust me — we've got the better deal.",
    ],
    es: [
      "La mayoría de la gente pasa de largo. Por eso exactamente te estoy parando aquí.",
      "Esta es una de esas piezas que recompensa la atención. Casi nadie se detiene — su pérdida.",
      "Aquí hay un secreto que el museo no publicita. ¿Esta pequeña pieza? Es silenciosamente extraordinaria.",
      "Me encanta traer gente a esta. No tiene póster en la tienda de regalos, y ese es exactamente el punto.",
      "La multitud siempre está allá. Nosotros estamos aquí. Y créeme — tenemos el mejor trato.",
    ],
    he: [
      "רוב האנשים עוברים ליד זה. בדיוק בגלל זה אני עוצר אותך כאן.",
      "זו אחת מאותן יצירות שמתגמלות תשומת לב. כמעט אף אחד לא עוצר בשבילה — ההפסד שלהם.",
      "הנה סוד שהמוזיאון לא מפרסם. היצירה הקטנה הזו? היא יוצאת דופן בשקט.",
      "אני אוהב להביא אנשים לזו. אין לה פוסטר בחנות המתנות, וזה בדיוק העניין.",
      "הקהל תמיד שם. אנחנו כאן. וסמוך עליי — יש לנו את העסקה הטובה יותר.",
    ],
  }),

  contrast_ahead: langRecord({
    en: [
      "What's coming next is going to feel completely different. That's on purpose — I want you to feel the shift.",
      "Brace yourself a little. We're about to go from one world to another. The contrast is part of the experience.",
      "The next room is going to surprise you after what we just saw. I chose this order deliberately.",
      "Ready for a gear change? What's ahead is the opposite of what we just experienced — and that's the point.",
    ],
    es: [
      "Lo que viene a continuación va a sentirse completamente diferente. Es a propósito — quiero que sientas el cambio.",
      "Prepárate un poco. Estamos a punto de ir de un mundo a otro. El contraste es parte de la experiencia.",
      "La próxima sala te va a sorprender después de lo que acabamos de ver. Elegí este orden deliberadamente.",
      "¿Listo para un cambio de marcha? Lo que viene es lo opuesto a lo que experimentamos — y ese es el punto.",
    ],
    he: [
      "מה שבא אחר כך ירגיש לגמרי אחרת. זה בכוונה — אני רוצה שתרגיש את השינוי.",
      "תתכונן קצת. אנחנו עומדים לעבור מעולם אחד לאחר. הניגוד הוא חלק מהחוויה.",
      "החדר הבא הולך להפתיע אותך אחרי מה שרגע ראינו. בחרתי את הסדר הזה בכוונה.",
      "מוכן לשינוי הילוך? מה שלפנינו הוא ההפך ממה שרגע חווינו — וזה בדיוק העניין.",
    ],
  }),

  save_for_next_time: langRecord({
    en: [
      "See that gallery over there? That's a whole visit by itself. Next time. Today we stay focused.",
      "I want to be upfront — there's amazing stuff we're skipping. But a great tour isn't about seeing everything. It's about seeing the right things.",
      "File that section away for your next visit. I'm being strategic about your time, I promise.",
      "That wing? Another day. I'd rather you leave remembering five things deeply than twenty things vaguely.",
    ],
    es: [
      "¿Ves esa galería? Es toda una visita por sí sola. La próxima vez. Hoy nos mantenemos enfocados.",
      "Quiero ser directo — hay cosas increíbles que nos saltamos. Pero un gran tour no es ver todo. Es ver las cosas correctas.",
      "Guarda esa sección para tu próxima visita. Estoy siendo estratégico con tu tiempo.",
      "¿Esa ala? Otro día. Prefiero que te vayas recordando cinco cosas profundamente que veinte vagamente.",
    ],
    he: [
      "רואה את הגלריה שם? זו ביקור שלם בפני עצמו. בפעם הבאה. היום נשארים ממוקדים.",
      "אני רוצה להיות כנה — יש דברים מדהימים שאנחנו מדלגים עליהם. אבל סיור מעולה הוא לא לראות הכל. זה לראות את הדברים הנכונים.",
      "שמור את הסעיף הזה לביקור הבא שלך. אני אסטרטגי עם הזמן שלך, אני מבטיח.",
      "האגף הזה? יום אחר. אני מעדיף שתלך עם זיכרון עמוק של חמישה דברים מאשר זיכרון מעורפל של עשרים.",
    ],
  }),

  pacing_adjustment: langRecord({
    en: [
      "Let me adjust our pace here. We've been covering a lot of ground — let's breathe for a second.",
      "I'm going to slow us down. Not because we're behind schedule — because the next piece deserves it.",
      "We've been moving well. Let's take advantage of that and spend a little extra time with what's next.",
      "Good news — we're ahead of schedule. That means I can show you something I almost had to skip.",
    ],
    es: [
      "Déjame ajustar nuestro ritmo. Hemos cubierto mucho terreno — respiremos un segundo.",
      "Voy a ralentizarnos. No porque estemos atrasados — porque la próxima pieza lo merece.",
      "Hemos avanzado bien. Aprovechemos eso y pasemos un poco más de tiempo con lo que viene.",
      "Buenas noticias — vamos adelantados. Eso significa que puedo mostrarte algo que casi tuve que saltar.",
    ],
    he: [
      "תן לי לכוונן את הקצב שלנו. עברנו הרבה שטח — בוא ננשום לשנייה.",
      "אני הולך להאט אותנו. לא כי אנחנו מפגרים — כי היצירה הבאה ראויה לזה.",
      "התקדמנו טוב. בוא ננצל את זה ונבלה קצת יותר זמן עם מה שבא.",
      "חדשות טובות — אנחנו לפני הזמנים. זה אומר שאני יכול להראות לך משהו שכמעט נאלצתי לדלג עליו.",
    ],
  }),
});

// =============================================================================
// GENERATION
// =============================================================================

function selectTemplate(templates: string[]): string {
  return templates[Math.floor(Math.random() * templates.length)];
}

/**
 * Generate a decision language line based on context.
 *
 * Returns null if no decision language is appropriate (e.g., for entrance stops,
 * or when there's no meaningful decision to articulate).
 */
export function generateDecisionLanguage(
  context: DecisionContext,
  language: Language,
): DecisionLanguageResult | null {
  const reasonTemplates = TEMPLATES[context.reason];
  const templates = reasonTemplates?.[language] ?? reasonTemplates?.["en"];
  if (!templates || templates.length === 0) return null;

  let spoken = selectTemplate(templates);

  // Replace placeholders with context-specific data
  spoken = spoken
    .replace(/\{skipped\}/g, context.skippedGalleryName || "that gallery")
    .replace(/\{chosen\}/g, context.chosenGalleryName || "this section")
    .replace(/\{current\}/g, context.currentStop?.exhibit.title || "this piece")
    .replace(/\{alternative\}/g, context.alternativeTitle || "the other option")
    .replace(/\{previous\}/g, context.previousStop?.exhibit.title || "what we just saw")
    .replace(/\{direction\}/g, context.direction || "this way")
    .replace(/\{opposite\}/g, context.oppositeDirection || "the other way");

  // Determine placement
  let placement: DecisionLanguageResult["placement"] = "during_walking";
  switch (context.reason) {
    case "skipping_gallery":
    case "directional_choice":
    case "time_compression":
    case "save_for_next_time":
      placement = "before_walking";
      break;
    case "detour_for_interest":
    case "callback_to_liked":
    case "contrast_ahead":
    case "pacing_adjustment":
      placement = "before_walking";
      break;
    case "chose_over_alternative":
    case "skipping_famous":
    case "hidden_gem":
    case "interest_slowdown":
    case "spontaneous_addition":
      placement = "before_arrival";
      break;
  }

  return { spoken, reason: context.reason, placement };
}

// =============================================================================
// SIGNAL DETECTION
// =============================================================================
// These functions analyze the tour state to detect when decision language
// is appropriate. They examine the transitions between stops and the
// visitor's path profile to generate decision contexts.

/**
 * Detect decision contexts between two consecutive stops.
 *
 * This is the main entry point. It examines the relationship between
 * two stops and the tour context to produce 0-2 decision language lines.
 */
export function detectDecisionSignals(
  currentStop: NarrativeStop,
  previousStop: NarrativeStop | null,
  nextStop: NarrativeStop | null,
  tourContext: {
    /** Galleries that were skipped between these stops */
    skippedGalleries?: string[];
    /** The profile score for the current stop */
    profileScore?: number;
    /** Whether the visitor is time-constrained */
    isTimeConstrained?: boolean;
    /** Whether this stop was chosen over a famous alternative */
    skippedFamousTitle?: string;
    /** Whether this stop is a hidden gem (non-famous, high profile match) */
    isHiddenGem?: boolean;
    /** Total stops in tour */
    totalStops?: number;
    /** Current stop index */
    stopIndex?: number;
    /** Physical direction taken */
    direction?: string;
    /** Direction not taken */
    oppositeDirection?: string;
  },
  language: Language,
): DecisionLanguageResult[] {
  const decisions: DecisionLanguageResult[] = [];

  // Don't clutter every transition — limit to ~40-60% of transitions
  // and never more than one per transition to keep it feeling natural
  const candidateContexts: DecisionContext[] = [];

  // ── 1. Skipped gallery detection ──
  if (tourContext.skippedGalleries && tourContext.skippedGalleries.length > 0) {
    const skippedName = tourContext.skippedGalleries[0]; // mention the first one
    candidateContexts.push({
      reason: "skipping_gallery",
      currentStop,
      previousStop: previousStop || undefined,
      skippedGalleryName: skippedName,
    });
  }

  // ── 2. High profile score → interest slowdown ──
  if (tourContext.profileScore !== undefined && tourContext.profileScore > 0.4) {
    candidateContexts.push({
      reason: "interest_slowdown",
      currentStop,
      previousStop: previousStop || undefined,
      profileScore: tourContext.profileScore,
    });
  }

  // ── 3. Skipped famous → chose_over_alternative or skipping_famous ──
  if (tourContext.skippedFamousTitle) {
    candidateContexts.push({
      reason: "skipping_famous",
      currentStop,
      previousStop: previousStop || undefined,
      alternativeTitle: tourContext.skippedFamousTitle,
    });
  }

  // ── 4. Hidden gem ──
  if (tourContext.isHiddenGem && !currentStop.exhibit.isFamous) {
    candidateContexts.push({
      reason: "hidden_gem",
      currentStop,
    });
  }

  // ── 5. Time compression ──
  if (tourContext.isTimeConstrained && currentStop.isDeepStop === false) {
    candidateContexts.push({
      reason: "time_compression",
      currentStop,
      previousStop: previousStop || undefined,
      isTimeConstrained: true,
    });
  }

  // ── 6. Directional choice ──
  if (tourContext.direction && tourContext.oppositeDirection) {
    candidateContexts.push({
      reason: "directional_choice",
      currentStop,
      direction: tourContext.direction,
      oppositeDirection: tourContext.oppositeDirection,
    });
  }

  // ── 7. Contrast ahead ──
  if (previousStop && currentStop.backReferenceType === "contrasts_with") {
    candidateContexts.push({
      reason: "contrast_ahead",
      currentStop,
      previousStop,
    });
  }

  // ── 8. Callback to liked (high spine + profile on previous stop) ──
  if (
    previousStop &&
    previousStop.profileScore !== undefined &&
    previousStop.profileScore > 0.3 &&
    currentStop.profileScore !== undefined &&
    currentStop.profileScore > 0.3
  ) {
    candidateContexts.push({
      reason: "callback_to_liked",
      currentStop,
      previousStop,
    });
  }

  // ── 9. Save for next time (late in the tour, time constrained) ──
  if (
    tourContext.isTimeConstrained &&
    tourContext.stopIndex !== undefined &&
    tourContext.totalStops !== undefined &&
    tourContext.stopIndex > tourContext.totalStops * 0.7
  ) {
    candidateContexts.push({
      reason: "save_for_next_time",
      currentStop,
      stopsRemaining: tourContext.totalStops - tourContext.stopIndex,
    });
  }

  // ── Pick at most ONE decision per transition ──
  // Prioritize the most specific/interesting signal
  if (candidateContexts.length > 0) {
    // Priority ordering (most interesting first)
    const priorityOrder: DecisionReason[] = [
      "skipping_famous",
      "detour_for_interest",
      "chose_over_alternative",
      "hidden_gem",
      "callback_to_liked",
      "contrast_ahead",
      "skipping_gallery",
      "directional_choice",
      "interest_slowdown",
      "time_compression",
      "save_for_next_time",
      "pacing_adjustment",
      "spontaneous_addition",
    ];

    candidateContexts.sort((a, b) => {
      return priorityOrder.indexOf(a.reason) - priorityOrder.indexOf(b.reason);
    });

    // Only generate for ~50% of transitions to keep it feeling natural
    // But always generate for high-signal contexts (skipping famous, hidden gems)
    const highPriority = ["skipping_famous", "hidden_gem", "detour_for_interest", "contrast_ahead"];
    const bestCandidate = candidateContexts[0];
    const shouldGenerate = highPriority.includes(bestCandidate.reason) || Math.random() < 0.5;

    if (shouldGenerate) {
      const result = generateDecisionLanguage(bestCandidate, language);
      if (result) {
        decisions.push(result);
      }
    }
  }

  return decisions;
}
