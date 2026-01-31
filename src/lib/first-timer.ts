/**
 * First-Timer Mode
 * Makes museums welcoming and accessible for newcomers
 * Removes intimidation, explains basics, avoids jargon
 */

import type { Language } from "./i18n/languages";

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
export const REASSURANCE_MESSAGES: Record<Language, string[]> = {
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
};

/**
 * Welcome introduction for first-timers
 */
export const FIRST_TIMER_WELCOME: Record<Language, string> = {
  en: `Welcome! I'm so glad you're here. Whether this is your first time in a museum or you just want a more relaxed experience, I've got you covered. I'll explain things simply, point out what's interesting, and we'll take it at your pace. No pressure, no quiz at the end — just a fun time exploring together.`,
  
  es: `¡Bienvenido! Me alegra mucho que estés aquí. Ya sea tu primera vez en un museo o simplemente quieres una experiencia más relajada, estoy aquí para ayudarte. Explicaré las cosas de manera simple, señalaré lo que es interesante, y lo haremos a tu ritmo. Sin presión, sin examen al final — solo un buen rato explorando juntos.`,
  
  he: `ברוכים הבאים! אני שמח מאוד שאתם כאן. בין אם זו הפעם הראשונה שלכם במוזיאון או שאתם פשוט רוצים חוויה רגועה יותר, אני כאן בשבילכם. אסביר דברים בפשטות, אצביע על מה שמעניין, ונתקדם בקצב שלכם. בלי לחץ, בלי מבחן בסוף — רק זמן כיף לחקור יחד.`,
};

/**
 * Museum etiquette tips - friendly and non-preachy
 */
export const MUSEUM_ETIQUETTE: Record<Language, {
  title: string;
  tips: Array<{ icon: string; tip: string; reason?: string }>;
}> = {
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
};

/**
 * Jargon replacements - maps art jargon to simple explanations
 */
export const JARGON_REPLACEMENTS: Record<Language, Record<string, string>> = {
  en: {
    "chiaroscuro": "dramatic light and shadow",
    "sfumato": "soft, smoky shading",
    "impasto": "thick, textured paint",
    "tenebrism": "very dark backgrounds with bright subjects",
    "provenance": "the history of who owned it",
    "medium": "what it's made of",
    "composition": "how everything is arranged",
    "perspective": "how the artist creates depth",
    "fresco": "painting directly on wet plaster",
    "tempera": "paint made with egg yolk",
    "gouache": "opaque watercolor",
    "triptych": "a painting in three panels",
    "diptych": "a painting in two panels",
    "en plein air": "painted outdoors",
    "vanitas": "a reminder that life is short",
    "allegory": "a story with hidden meaning",
    "iconography": "symbolic images",
    "patina": "the aged surface color",
    "gilt": "covered in gold",
    "bas-relief": "sculpture that sticks out a little from a flat surface",
    "contrapposto": "a relaxed standing pose",
    "foreshortening": "making things look like they're coming toward you",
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
};

/**
 * Encouraging mid-tour messages
 */
export const ENCOURAGEMENT_MESSAGES: Record<Language, string[]> = {
  en: [
    "You're doing great!",
    "See? You're already an art appreciator.",
    "Trust your instincts — if you like it, that's valid.",
    "Remember: even the experts disagree about art.",
    "Your reaction is just as valid as any critic's.",
    "There's no 'correct' feeling to have here.",
    "The fact that you're here means you're curious. That's the best qualification.",
  ],
  es: [
    "¡Lo estás haciendo genial!",
    "¿Ves? Ya eres un apreciador del arte.",
    "Confía en tus instintos — si te gusta, es válido.",
    "Recuerda: incluso los expertos no están de acuerdo sobre el arte.",
    "Tu reacción es tan válida como la de cualquier crítico.",
    "No hay un sentimiento 'correcto' aquí.",
  ],
  he: [
    "אתם עושים עבודה מעולה!",
    "רואים? אתם כבר מעריכי אמנות.",
    "סמכו על האינסטינקטים שלכם — אם אתם אוהבים את זה, זה לגיטימי.",
    "זכרו: גם המומחים לא מסכימים על אמנות.",
    "התגובה שלכם לגיטימית בדיוק כמו של כל מבקר.",
    "אין פה הרגשה 'נכונה'.",
  ],
};

/**
 * Simple explanations for common art questions
 */
export const SIMPLE_EXPLANATIONS: Record<Language, Record<string, string>> = {
  en: {
    "why is this famous": "Great question! Fame in art often comes from being first to do something, having a cool story, or just... being in the right museum. Sometimes a painting is famous because it changed how people thought about art.",
    "what am I supposed to feel": "Whatever you feel is exactly right. Art isn't a test. Some people cry at paintings, others shrug. Both are valid. I'll share some context, but your reaction is yours.",
    "I don't get it": "That's totally okay! Not everything clicks for everyone. The art world loves making things seem complicated. Let me explain what's actually going on here...",
    "is this actually good": "Honestly? 'Good' is subjective. What you can ask is: Does it make you feel something? Does it make you think? Does it show skill? If yes to any of those, it's doing its job.",
    "why is it worth so much": "Art prices are wild, right? Value comes from rarity, historical importance, who made it, who owned it, and sometimes just rich people competing. The price tag doesn't determine if YOU should like it.",
  },
  es: {
    "por qué es famoso": "¡Buena pregunta! La fama en el arte a menudo viene de ser el primero en hacer algo, tener una historia interesante, o simplemente... estar en el museo correcto.",
    "qué debería sentir": "Lo que sea que sientas está exactamente bien. El arte no es un examen. Tu reacción es tuya.",
    "no lo entiendo": "¡Está totalmente bien! No todo conecta con todos. Déjame explicar qué está pasando aquí...",
  },
  he: {
    "למה זה מפורסם": "שאלה מצוינת! תהילה באמנות לעתים קרובות מגיעה מלהיות הראשון לעשות משהו, לסיפור מעניין, או פשוט... להיות במוזיאון הנכון.",
    "מה אני אמור להרגיש": "מה שאתה מרגיש זה בדיוק נכון. אמנות היא לא מבחן. התגובה שלך היא שלך.",
    "אני לא מבין": "זה בסדר גמור! לא הכל מתחבר לכולם. תן לי להסביר מה באמת קורה כאן...",
  },
};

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
export function replaceJargon(text: string, language: Language): string {
  const replacements = JARGON_REPLACEMENTS[language];
  let result = text;
  
  for (const [jargon, simple] of Object.entries(replacements)) {
    // Replace with explanation in parentheses
    const regex = new RegExp(`\\b${jargon}\\b`, "gi");
    result = result.replace(regex, `${jargon} (${simple})`);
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
 * Generate opening for first-timer tour
 */
export function generateFirstTimerOpening(museumName: string, language: Language): string {
  const openings: Record<Language, string> = {
    en: `Hey there! Welcome to ${museumName}. I'm your guide, and I'm genuinely excited to share this place with you. Quick heads up: you don't need to be an art expert to enjoy this. I'll explain things in plain English, and if something doesn't resonate with you — that's totally fine. Let's just have fun exploring together. Ready?`,
    
    es: `¡Hola! Bienvenido a ${museumName}. Soy tu guía, y estoy genuinamente emocionado de compartir este lugar contigo. Aviso rápido: no necesitas ser un experto en arte para disfrutar esto. Explicaré las cosas de manera simple, y si algo no te resuena — está totalmente bien. Simplemente divirtámonos explorando juntos. ¿Listo?`,
    
    he: `היי! ברוכים הבאים ל${museumName}. אני המדריך שלכם, ואני באמת נרגש לחלוק איתכם את המקום הזה. הערה מהירה: אתם לא צריכים להיות מומחי אמנות כדי ליהנות מזה. אסביר דברים בפשטות, ואם משהו לא מדבר אליכם — זה בסדר גמור. בואו פשוט ניהנה לחקור יחד. מוכנים?`,
  };
  
  return openings[language];
}

/**
 * Add encouraging transition for first-timers
 */
export function getFirstTimerTransition(stopNumber: number, totalStops: number, language: Language): string {
  // Add encouragement every few stops
  const shouldEncourage = stopNumber > 1 && stopNumber % 3 === 0;
  
  const transitions: Record<Language, string[]> = {
    en: [
      "Alright, let's see what's next...",
      "Ready for another one? No rush.",
      "Take a breath if you need it. There's no race here.",
      "Whenever you're ready, there's more to see.",
      "You're doing great! Let's keep going.",
    ],
    es: [
      "Bien, veamos qué sigue...",
      "¿Listo para otro? Sin prisa.",
      "Toma un respiro si lo necesitas. No hay carrera aquí.",
      "Cuando estés listo, hay más por ver.",
      "¡Lo estás haciendo genial! Sigamos.",
    ],
    he: [
      "בסדר, בואו נראה מה הבא...",
      "מוכנים לעוד אחד? בלי לחץ.",
      "קחו נשימה אם צריך. אין פה מירוץ.",
      "כשתהיו מוכנים, יש עוד מה לראות.",
      "אתם עושים מעולה! בואו נמשיך.",
    ],
  };
  
  const transitionList = transitions[language];
  let transition = transitionList[stopNumber % transitionList.length];
  
  if (shouldEncourage) {
    transition = `${getEncouragementMessage(language)} ${transition}`;
  }
  
  return transition;
}

/**
 * Generate etiquette reminder (spoken naturally, not preachy)
 */
export function generateEtiquetteReminder(language: Language): string {
  const reminders: Record<Language, string> = {
    en: "Oh, quick thing — phones on silent, no touching the art (our hands have oils that can damage it), and no flash photography. That's pretty much it. Now, let's have some fun!",
    
    es: "Oh, cosa rápida — teléfonos en silencio, no toques el arte (nuestras manos tienen aceites que pueden dañarlo), y sin flash en las fotos. Eso es prácticamente todo. ¡Ahora, divirtámonos!",
    
    he: "אה, דבר מהיר — טלפונים על שקט, אל תיגעו באמנות (לידיים שלנו יש שמנים שיכולים לפגוע), ובלי פלאש בצילום. זה בעצם הכל. עכשיו, בואו ניהנה!",
  };
  
  return reminders[language];
}
