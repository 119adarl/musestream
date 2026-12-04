/**
 * First-Timer Mode
 * Makes museums welcoming and accessible for newcomers
 * Removes intimidation, explains basics, avoids jargon
 */

import type { Language, FullLanguageRecord } from "./i18n/languages";
import { langRecord, getLocalizedTemplate } from "./i18n/languages";

/**
 * First-timer mode configuration
 */
export interface FirstTimerConfig {
  /** Is this the user's first museum visit? */
  isFirstTime: boolean;
  /** Show museum etiquette tips */
  showEtiquette: boolean;
  /** Avoid art jargon */
  avoidJargon: boolean;
  /** Extra welcoming/reassuring messages */
  extraReassurance: boolean;
}

/**
 * Default config for first-timers
 */
export const DEFAULT_FIRST_TIMER_CONFIG: FirstTimerConfig = {
  isFirstTime: false,
  showEtiquette: true,
  avoidJargon: true,
  extraReassurance: true,
};

/**
 * Reassurance messages for the onboarding screen
 */
export const REASSURANCE_MESSAGES: FullLanguageRecord<string[]> = langRecord({
  en: [
    "You don't need to know anything beforehand. Really.",
    "There's no right or wrong way to experience art.",
    "Museums are for everyone — including you.",
    "No expertise required. Just bring your curiosity.",
    "It's okay if you don't 'get' everything. Neither do the experts!",
    "The only rule? Enjoy yourself.",
  ],
  es: [
    "No necesitas saber nada de antemano. De verdad.",
    "No hay una forma correcta o incorrecta de experimentar el arte.",
    "Los museos son para todos — incluyéndote a ti.",
    "No se requiere experiencia. Solo trae tu curiosidad.",
    "Está bien si no 'entiendes' todo. ¡Los expertos tampoco!",
    "¿La única regla? Disfruta.",
  ],
  he: [
    "אתם לא צריכים לדעת שום דבר מראש. באמת.",
    "אין דרך נכונה או לא נכונה לחוות אמנות.",
    "מוזיאונים הם לכולם — כולל אתכם.",
    "לא נדרשת מומחיות. רק תביאו סקרנות.",
    "זה בסדר אם אתם לא 'מבינים' הכל. גם המומחים לא!",
    "הכלל היחיד? תהנו.",
  ],
});

/**
 * Welcome introduction for first-timers
 */
export const FIRST_TIMER_WELCOME: FullLanguageRecord<string> = langRecord({
  en: `Welcome! I'm so glad you're here. Whether this is your first time in a museum or you just want a more relaxed experience, I've got you covered. I'll explain things simply, point out what's interesting, and we'll take it at your pace. No pressure, no quiz at the end — just a fun time exploring together.`,
  
  es: `¡Bienvenido! Me alegra mucho que estés aquí. Ya sea tu primera vez en un museo o simplemente quieres una experiencia más relajada, estoy aquí para ayudarte. Explicaré las cosas de manera simple, señalaré lo que es interesante, y lo haremos a tu ritmo. Sin presión, sin examen al final — solo un buen rato explorando juntos.`,
  
  he: `ברוכים הבאים! אני שמח מאוד שאתם כאן. בין אם זו הפעם הראשונה שלכם במוזיאון או שאתם פשוט רוצים חוויה רגועה יותר, אני כאן בשבילכם. אסביר דברים בפשטות, אצביע על מה שמעניין, ונתקדם בקצב שלכם. בלי לחץ, בלי מבחן בסוף — רק זמן כיף לחקור יחד.`,
});

/**
 * Museum etiquette tips - friendly and non-preachy
 */
export const MUSEUM_ETIQUETTE: FullLanguageRecord<{
  title: string;
  tips: Array<{ icon: string; tip: string; reason?: string }>;
}> = langRecord({
  en: {
    title: "Quick tips for a great visit",
    tips: [
      {
        icon: "📵",
        tip: "Silence your phone",
        reason: "So you can really be present (and not disturb others)",
      },
      {
        icon: "🚫📸",
        tip: "No flash photography",
        reason: "Flash can damage old paintings over time",
      },
      {
        icon: "🙅",
        tip: "Don't touch the art",
        reason: "Oils from our skin can harm surfaces — even bronze!",
      },
      {
        icon: "🗣️",
        tip: "Use your indoor voice",
        reason: "Museums are for contemplation — and napping, apparently",
      },
      {
        icon: "☕",
        tip: "No food or drinks in galleries",
        reason: "Spills + priceless art = very bad day",
      },
      {
        icon: "🎒",
        tip: "Wear your bag in front",
        reason: "You'd be surprised how easy it is to accidentally bump things",
      },
    ],
  },
  es: {
    title: "Consejos rápidos para una gran visita",
    tips: [
      {
        icon: "📵",
        tip: "Silencia tu teléfono",
        reason: "Para que puedas estar realmente presente",
      },
      {
        icon: "🚫📸",
        tip: "Sin flash en las fotos",
        reason: "El flash puede dañar las pinturas antiguas",
      },
      {
        icon: "🙅",
        tip: "No toques el arte",
        reason: "Los aceites de nuestra piel pueden dañar las superficies",
      },
      {
        icon: "🗣️",
        tip: "Usa tu voz interior",
        reason: "Los museos son para la contemplación",
      },
      {
        icon: "☕",
        tip: "Sin comida ni bebidas en las galerías",
        reason: "Derrames + arte invaluable = muy mal día",
      },
      {
        icon: "🎒",
        tip: "Lleva tu bolsa al frente",
        reason: "Es fácil golpear cosas accidentalmente",
      },
    ],
  },
  he: {
    title: "טיפים מהירים לביקור מעולה",
    tips: [
      {
        icon: "📵",
        tip: "השתיקו את הטלפון",
        reason: "כדי שתוכלו באמת להיות נוכחים",
      },
      {
        icon: "🚫📸",
        tip: "בלי פלאש בצילום",
        reason: "פלאש יכול לפגוע בציורים עתיקים לאורך זמן",
      },
      {
        icon: "🙅",
        tip: "אל תיגעו באמנות",
        reason: "שמנים מהעור שלנו יכולים לפגוע במשטחים",
      },
      {
        icon: "🗣️",
        tip: "דברו בשקט",
        reason: "מוזיאונים הם להתבוננות",
      },
      {
        icon: "☕",
        tip: "בלי אוכל או שתייה בגלריות",
        reason: "שפיכות + אמנות יקרת ערך = יום רע מאוד",
      },
      {
        icon: "🎒",
        tip: "שאו את התיק מלפנים",
        reason: "קל להפתיע לפגוע בדברים",
      },
    ],
  },
});

/**
 * Jargon replacements - maps art jargon to simple explanations
 */
export const JARGON_REPLACEMENTS: Record<string, Record<string, string>> = langRecord<Record<string, string>>({
  en: {
    // Technique terms
    "chiaroscuro": "dramatic light and shadow",
    "sfumato": "soft, smoky shading",
    "impasto": "thick, textured paint",
    "tenebrism": "very dark backgrounds with bright subjects",
    "en plein air": "painted outdoors",
    "gouache": "opaque watercolor",
    "contrapposto": "a relaxed standing pose",
    "foreshortening": "making things look like they're coming toward you",
    // Material terms
    "medium": "what it's made of",
    "tempera": "paint made with egg yolk",
    "fresco": "painting directly on wet plaster",
    "patina": "the aged surface color",
    "gilt": "covered in gold",
    "gilded": "covered in gold leaf",
    // Composition / form terms
    "composition": "how everything is arranged",
    "perspective": "how the artist creates depth",
    "triptych": "a painting in three panels",
    "diptych": "a painting in two panels",
    "polyptych": "a painting in multiple panels",
    "bas-relief": "sculpture that sticks out a little from a flat surface",
    "high relief": "sculpture that sticks out a lot from a flat surface",
    // Subject / content terms
    "vanitas": "a reminder that life is short",
    "allegory": "a story with hidden meaning",
    "iconography": "symbolic images",
    "genre painting": "a scene from everyday life",
    "the Passion": "the story of the final days of Jesus",
    "devotional": "made for private prayer",
    "secular": "non-religious",
    // Museum / provenance terms
    "provenance": "the history of who owned it",
    "attribution": "who experts think made it",
    "school of": "made by students or followers of",
    "after": "a copy or imitation of",
    "circa": "around the year",
    // Architecture terms visitors encounter
    "altarpiece": "a large decorated panel behind a church altar",
    "predella": "a row of small paintings below the main scene",
    "nave": "the central hall of a church",
    "apse": "the curved area at the end of a church",
    "gallery": "a room or section of the museum",
    "barrel-vaulted": "with a curved ceiling like a tunnel",
    "barrel vault": "a curved ceiling like a tunnel",
    "rotunda": "the big round room",
    "atrium": "the large open entrance area",
    "colonnade": "a row of columns",
    "vestibule": "the small entrance room",
    "loggia": "a covered outdoor walkway",
    "pediment": "the triangular section above the entrance",
    "portico": "the covered porch with columns at the entrance",
    // Period terms
    "antiquity": "the ancient world, before about 500 AD",
    "the Renaissance": "a period of artistic rebirth in Europe, roughly 1400-1600",
    "Baroque": "a dramatic, ornate style popular in the 1600s",
    "Impressionism": "a style focused on light and color, popular in the late 1800s",
    "Modernism": "art that broke traditional rules, starting around 1900",
  },
  es: {
    "claroscuro": "luz y sombra dramáticas",
    "sfumato": "sombreado suave y difuminado",
    "impasto": "pintura gruesa y texturizada",
    "tenebrismo": "fondos muy oscuros con sujetos brillantes",
    "procedencia": "la historia de quién lo poseyó",
    "medio": "de qué está hecho",
    "composición": "cómo está todo organizado",
    "perspectiva": "cómo el artista crea profundidad",
    "fresco": "pintura directa sobre yeso húmedo",
    "tríptico": "una pintura en tres paneles",
    "díptico": "una pintura en dos paneles",
  },
  he: {
    "קיארוסקורו": "אור וצל דרמטיים",
    "ספומטו": "הצללה רכה ועשנית",
    "אימפסטו": "צבע עבה ומרקם",
    "מקור": "ההיסטוריה של מי שהחזיק בזה",
    "מדיום": "ממה זה עשוי",
    "קומפוזיציה": "איך הכל מסודר",
    "פרספקטיבה": "איך האמן יוצר עומק",
    "פרסקו": "ציור ישירות על טיח רטוב",
    "טריפטיך": "ציור בשלושה לוחות",
  },
});

/**
 * Encouraging mid-tour messages
 */
export const ENCOURAGEMENT_MESSAGES: FullLanguageRecord<string[]> = langRecord({
  en: [
    // Behavior-validating (references what the visitor has done)
    "You've been really looking — not just glancing. That's what good museum visits look like.",
    "The fact that you stopped to listen this long means you're getting more out of this than most visitors.",
    "You know what? Most people rush through. You're actually taking it in.",
    "If you noticed anything about the last piece — a color, a shape, a feeling — you're doing this right.",
    // Philosophy-lite (still grounded)
    "Trust your instincts — if you like it, that's enough.",
    "Experts disagree about this stuff all the time. Your opinion counts too.",
    "There's no 'correct' feeling to have here. Whatever you felt is valid.",
    "Nobody gets all of it on the first visit. Nobody. Not even the guides.",
  ],
  es: [
    "Has estado mirando de verdad — no solo echando un vistazo. Así se hace una buena visita.",
    "El hecho de que te detuviste a escuchar todo esto significa que estás aprovechando más que la mayoría.",
    "¿Sabes qué? La mayoría de la gente pasa de largo. Tú lo estás absorbiendo.",
    "Confía en tus instintos — si te gusta, es suficiente.",
    "Los expertos no se ponen de acuerdo sobre esto todo el tiempo.",
    "No hay un sentimiento 'correcto' aquí.",
    "Nadie lo capta todo en la primera visita. Nadie. Ni los guías.",
  ],
  he: [
    "את/ה באמת מסתכל/ת — לא רק מציץ/ה. ככה נראה ביקור טוב במוזיאון.",
    "העובדה שנעצרת להקשיב עד כאן אומרת שאת/ה מפיק/ה מזה יותר מרוב המבקרים.",
    "אתה יודע מה? רוב האנשים ממהרים. את/ה באמת סופג/ת את זה.",
    "סמכו על האינסטינקטים שלכם — אם זה מוצא חן בעיניכם, זה מספיק.",
    "מומחים חולקים על הדברים האלה כל הזמן. גם הדעה שלכם חשובה.",
    "אין פה הרגשה 'נכונה'. מה שהרגשתם זה בסדר.",
    "אף אחד לא קולט הכל בביקור הראשון. אף אחד. אפילו לא המדריכים.",
  ],
});

/**
 * Simple explanations for common art questions
 */
export const SIMPLE_EXPLANATIONS: Record<string, Record<string, string>> = langRecord<Record<string, string>>({
  en: {
    // Identity / confidence questions
    "why is this famous": "Great question! Fame in art often comes from being first to do something, having a cool story, or just... being in the right museum. Sometimes a painting is famous because it changed how people thought about art.",
    "what am I supposed to feel": "Whatever you feel is exactly right. Art isn't a test. Some people cry at paintings, others shrug. Both are valid. I'll share some context, but your reaction is yours.",
    "I don't get it": "That's totally okay! Not everything clicks for everyone. The art world loves making things seem complicated. Let me explain what's actually going on here...",
    "is this actually good": "Honestly? 'Good' is subjective. What you can ask is: Does it make you feel something? Does it make you think? Does it show skill? If yes to any of those, it's doing its job.",
    "why is it worth so much": "Art prices are wild, right? Value comes from rarity, historical importance, who made it, who owned it, and sometimes just rich people competing. The price tag doesn't determine if YOU should like it.",
    // Practical museum questions
    "what's a gallery": "A gallery is just a room in the museum. Some museums number them, some name them. Think of it like chapters in a book — each room usually has a theme.",
    "why is everything behind glass": "Glass protects fragile things from moisture, dust, and accidental touches. The oils on our skin can damage old surfaces over time. Some things are so old or delicate that even room air could harm them.",
    "why is it so dark in here": "Low lighting protects the art. Colors in old paintings can fade under bright light, so museums keep it dim. Your eyes will adjust in a minute.",
    "what's an installation": "An installation is art that fills a whole room — it's not just something on a wall. You walk into it or around it. Think of it as art you experience with your whole body, not just your eyes.",
    "what does contemporary mean": "Contemporary art is art made by living artists or artists from roughly the last 50 years. It's the newest stuff, and it can look very different from older art.",
    "why are there no labels": "Some artists want you to look first and read later. Other times, the label is on the side or below. If you can't find one, I'll tell you what you need to know.",
    "what's a permanent collection": "The permanent collection is the art the museum owns and always has on display. Temporary exhibitions come and go, but the permanent collection is the museum's core.",
    "can I take photos": "Most museums allow photos without flash. Flash can damage old art over time. If there's a no-photos sign, it usually means the artist or lender requested it.",
    "what does that wall text mean": "Those panels next to the art are called wall text or labels. They usually tell you the title, the artist, the date, and what it's made of. Sometimes there's a short story too.",
    "what's a curator": "A curator is the person who decides which art goes on display and how it's arranged. Think of them as the museum's storyteller — they decide which story the rooms tell.",
  },
  es: {
    "por qué es famoso": "¡Buena pregunta! La fama en el arte a menudo viene de ser el primero en hacer algo, tener una historia interesante, o simplemente... estar en el museo correcto.",
    "qué debería sentir": "Lo que sea que sientas está exactamente bien. El arte no es un examen. Tu reacción es tuya.",
    "no lo entiendo": "¡Está totalmente bien! No todo conecta con todos. Déjame explicar qué está pasando aquí...",
    "qué es una galería": "Una galería es simplemente una sala del museo. Piénsala como un capítulo de un libro — cada sala suele tener un tema.",
    "por qué está todo detrás de vidrio": "El vidrio protege las cosas frágiles de la humedad, el polvo y los toques accidentales. Los aceites de nuestra piel pueden dañar superficies antiguas.",
    "qué es una instalación": "Una instalación es arte que llena toda una sala — no es solo algo en la pared. Caminas dentro o alrededor. Es arte que experimentas con todo el cuerpo.",
  },
  he: {
    "למה זה מפורסם": "שאלה מצוינת! תהילה באמנות לעתים קרובות מגיעה מלהיות הראשון לעשות משהו, לסיפור מעניין, או פשוט... להיות במוזיאון הנכון.",
    "מה אני אמור להרגיש": "מה שאתה מרגיש זה בדיוק נכון. אמנות היא לא מבחן. התגובה שלך היא שלך.",
    "אני לא מבין": "זה בסדר גמור! לא הכל מתחבר לכולם. תן לי להסביר מה באמת קורה כאן...",
    "מה זה גלריה": "גלריה היא פשוט חדר במוזיאון. כמו פרק בספר — בכל חדר בדרך כלל יש נושא.",
    "למה הכל מאחורי זכוכית": "זכוכית מגינה על דברים שבירים מפני לחות, אבק ונגיעות. שמנים מהעור שלנו יכולים לפגוע במשטחים ישנים.",
    "מה זה התקנה": "התקנה היא אמנות שממלאה חדר שלם — לא רק משהו על הקיר. הולכים בתוכה או מסביבה. זו אמנות שחווים עם כל הגוף.",
  },
});

/**
 * Get a random reassurance message
 */
export function getReassuranceMessage(language: Language): string {
  const messages = REASSURANCE_MESSAGES[language];
  return messages[Math.floor(Math.random() * messages.length)];
}

/**
 * Get a random encouragement message
 */
export function getEncouragementMessage(language: Language): string {
  const messages = ENCOURAGEMENT_MESSAGES[language];
  return messages[Math.floor(Math.random() * messages.length)];
}

/**
 * Replace jargon in text with simple explanations
 */
/**
 * Replace jargon in text with simple plain-language equivalents.
 *
 * DESIGN: For first-timers, jargon words are REPLACED entirely — not
 * annotated with parenthetical definitions.  "sfumato" becomes "soft,
 * smoky shading" — not "sfumato (soft, smoky shading)."
 *
 * The goal is invisibility: the visitor shouldn't notice that a
 * technical term was simplified. They should just understand.
 */
export function replaceJargon(text: string, language: Language): string {
  const replacements = JARGON_REPLACEMENTS[language];
  let result = text;
  
  for (const [jargon, simple] of Object.entries(replacements)) {
    const regex = new RegExp(`\\b${jargon}\\b`, "gi");
    result = result.replace(regex, simple);
  }
  
  return result;
}

/**
 * Check if text contains jargon
 */
export function containsJargon(text: string, language: Language): boolean {
  const replacements = JARGON_REPLACEMENTS[language];
  const lowerText = text.toLowerCase();
  
  return Object.keys(replacements).some(jargon => 
    lowerText.includes(jargon.toLowerCase())
  );
}

/**
 * Generate a friendly explanation for a common question
 */
export function getSimpleExplanation(question: string, language: Language): string | null {
  const explanations = SIMPLE_EXPLANATIONS[language];
  const lowerQuestion = question.toLowerCase();
  
  for (const [key, explanation] of Object.entries(explanations)) {
    if (lowerQuestion.includes(key)) {
      return explanation;
    }
  }
  
  return null;
}

/**
 * Generate opening for first-timer tour.
 *
 * @deprecated Use `buildWelcomeScript()` from `first-timer-experience.ts`
 * for the full structured welcome. This function is kept for backward
 * compatibility and returns a simpler single-paragraph version.
 */
export function generateFirstTimerOpening(museumName: string, language: Language): string {
  const openings: FullLanguageRecord<string> = langRecord({
    en: `Hey there! Welcome to ${museumName}. I'm your guide, and I'm genuinely excited to share this place with you. Quick heads up: you don't need to be an art expert to enjoy this. I'll explain things in plain language, and if something doesn't click — that's totally fine. Let's just have fun exploring together. Ready?`,
    
    es: `¡Hola! Bienvenido a ${museumName}. Soy tu guía, y estoy genuinamente emocionado de compartir este lugar contigo. Aviso rápido: no necesitas ser un experto en arte para disfrutar esto. Explicaré las cosas de manera simple, y si algo no te resuena — está totalmente bien. Simplemente divirtámonos explorando juntos. ¿Listo?`,
    
    he: `היי! ברוכים הבאים ל${museumName}. אני המדריך שלכם, ואני באמת נרגש לחלוק איתכם את המקום הזה. הערה מהירה: אתם לא צריכים להיות מומחי אמנות כדי ליהנות מזה. אסביר דברים בפשטות, ואם משהו לא מדבר אליכם — זה בסדר גמור. בואו פשוט ניהנה לחקור יחד. מוכנים?`,
  });
  
  return openings[language];
}

/**
 * Add encouraging transition for first-timers
 */
/**
 * First-timer transitions with PROGRESS SIGNPOSTING.
 *
 * DESIGN: First-timers need to know where they are in the tour at all times.
 * Every transition includes: (1) progress indicator, (2) gentle motivation,
 * (3) optional encouragement every 3rd stop.
 *
 * Progress phrasing varies by position:
 *   - Early (stop 1-2): "We're just getting started"
 *   - Middle: "That's stop N of M — about halfway"
 *   - Late (2 left): "Almost there — just two more"
 *   - Final: "This is our last stop"
 */
export function getFirstTimerTransition(stopNumber: number, totalStops: number, language: Language): string {
  const shouldEncourage = stopNumber > 1 && stopNumber % 3 === 0;
  const remaining = totalStops - stopNumber;

  // Build progress phrase
  let progress: string;
  if (language === "es") {
    if (stopNumber <= 1) progress = "Acabamos de empezar.";
    else if (remaining <= 0) progress = "Esta es nuestra última parada.";
    else if (remaining === 1) progress = `Esa fue la parada ${stopNumber} de ${totalStops}. Solo queda una más.`;
    else if (remaining <= 2) progress = `Parada ${stopNumber} de ${totalStops}. Ya casi terminamos.`;
    else if (stopNumber >= Math.floor(totalStops / 2)) progress = `Esa fue la parada ${stopNumber} de ${totalStops} — más o menos a la mitad.`;
    else progress = `Parada ${stopNumber} de ${totalStops}.`;
  } else if (language === "he") {
    if (stopNumber <= 1) progress = "רק התחלנו.";
    else if (remaining <= 0) progress = "זו התחנה האחרונה שלנו.";
    else if (remaining === 1) progress = `זו הייתה תחנה ${stopNumber} מתוך ${totalStops}. נשאר רק עוד אחד.`;
    else if (remaining <= 2) progress = `תחנה ${stopNumber} מתוך ${totalStops}. כמעט סיימנו.`;
    else if (stopNumber >= Math.floor(totalStops / 2)) progress = `זו הייתה תחנה ${stopNumber} מתוך ${totalStops} — בערך באמצע.`;
    else progress = `תחנה ${stopNumber} מתוך ${totalStops}.`;
  } else {
    if (stopNumber <= 1) progress = "We're just getting started.";
    else if (remaining <= 0) progress = "This is our last stop.";
    else if (remaining === 1) progress = `That was stop ${stopNumber} of ${totalStops}. Just one more to go.`;
    else if (remaining <= 2) progress = `Stop ${stopNumber} of ${totalStops}. Almost there.`;
    else if (stopNumber >= Math.floor(totalStops / 2)) progress = `That was stop ${stopNumber} of ${totalStops} — roughly halfway.`;
    else progress = `Stop ${stopNumber} of ${totalStops}.`;
  }

  // Build transition phrase
  const transitions: FullLanguageRecord<string[]> = langRecord({
    en: [
      "Let's see what's next.",
      "Ready for the next one? No rush.",
      "Take a breath if you need it.",
      "Whenever you're ready.",
    ],
    es: [
      "Veamos qué sigue.",
      "¿Listo para el siguiente? Sin prisa.",
      "Toma un respiro si necesitas.",
      "Cuando estés listo.",
    ],
    he: [
      "בואו נראה מה הבא.",
      "מוכנים להבא? בלי לחץ.",
      "קחו נשימה אם צריך.",
      "כשתהיו מוכנים.",
    ],
  });

  const transitionList = transitions[language];
  let transition = `${progress} ${transitionList[stopNumber % transitionList.length]}`;

  if (shouldEncourage) {
    transition = `${progress} ${getEncouragementMessage(language)} ${transitionList[stopNumber % transitionList.length]}`;
  }

  return transition;
}

/**
 * Generate etiquette reminder (spoken naturally, not preachy)
 */
export function generateEtiquetteReminder(language: Language): string {
  const reminders: FullLanguageRecord<string> = langRecord({
    en: "Quick thing — phones on silent, no touching the art, and no flash photography. That's it. Let's go.",
    
    es: "Cosa rápida — teléfonos en silencio, no toques el arte, y sin flash en las fotos. Eso es todo. Vamos.",
    
    he: "דבר מהיר — טלפונים על שקט, אל תיגעו באמנות, ובלי פלאש בצילום. זה הכל. יאללה.",
  });
  
  return reminders[language];
}
