/**
 * Curiosity Hooks System
 * Creates anticipation for the next stop without spoiling
 * Used sparingly for authentic engagement
 */

import type { Language, FullLanguageRecord } from "./i18n/languages";
import { langRecord, getLocalizedTemplate } from "./i18n/languages";

/**
 * Hook types - different ways to create anticipation
 */
export type HookType = 
  | "contrast"       // Next piece will show the opposite
  | "connection"     // Something links to what we just saw
  | "mystery"        // Intriguing question to be answered
  | "transformation" // Something changes the story
  | "reveal"         // A secret about to be uncovered
  | "emotional"      // An emotional moment ahead
  | "surprise"       // Something unexpected coming
  | "personal";      // Relates to the visitor

/**
 * Hook configuration
 */
export interface CuriosityHook {
  type: HookType;
  text: string;
  /** Whether this hook should be spoken with dramatic pause */
  dramatic?: boolean;
}

/**
 * Generic hooks that work for any stop
 */
const GENERIC_HOOKS: FullLanguageRecord<Record<HookType, string[]>> = langRecord({
  en: {
    contrast: [
      "But here's the thing... what you're about to see next? Complete opposite.",
      "Now, the next piece will challenge everything we just talked about.",
      "Ready for a plot twist? The next stop turns this whole idea on its head.",
    ],
    connection: [
      "And here's where it gets interesting — the next piece is connected to this one in a way you won't expect.",
      "Keep this in mind... because what's around the corner directly responds to it.",
      "This story continues in a surprising way just ahead.",
    ],
    mystery: [
      "There's a mystery about what's next that I've been saving.",
      "I haven't told you everything yet. The next stop reveals what I've been hinting at.",
      "Something's been hidden from you so far. Time to find out what.",
    ],
    transformation: [
      "What you're about to see next completely changes this story.",
      "Everything we've discussed? The next piece transforms it entirely.",
      "The narrative takes a sharp turn right around the corner.",
    ],
    reveal: [
      "Ready for the reveal? Follow me.",
      "What comes next... I've been building to this the whole time.",
      "The secret I've been keeping? It's waiting for us right here.",
    ],
    emotional: [
      "I should warn you — what's next might move you.",
      "Take a breath. The next piece tends to affect people.",
      "Some visitors get emotional at the next stop. I'll let you see why.",
    ],
    surprise: [
      "You're not going to expect what's next. Trust me.",
      "The next piece always surprises people. Let's see if it surprises you.",
      "I love watching people's faces when they see what's next.",
    ],
    personal: [
      "I think you'll personally connect with what's ahead.",
      "Based on what you've seemed interested in, the next stop is for you.",
      "There's something coming up that I think will resonate with you specifically.",
    ],
  },
  es: {
    contrast: [
      "Pero aquí está la cosa... ¿lo que vas a ver después? Completamente opuesto.",
      "Ahora, la próxima pieza desafiará todo lo que hablamos.",
      "¿Listo para un giro? La próxima parada le da la vuelta a esta idea.",
    ],
    connection: [
      "Y aquí es donde se pone interesante — la próxima pieza está conectada de una manera inesperada.",
      "Recuerda esto... porque lo que viene responde directamente.",
      "Esta historia continúa de manera sorprendente justo adelante.",
    ],
    mystery: [
      "Hay un misterio sobre lo que sigue que he estado guardando.",
      "No te he contado todo todavía. La próxima parada revela lo que he estado insinuando.",
      "Algo ha estado oculto. Es hora de descubrir qué.",
    ],
    transformation: [
      "Lo que estás a punto de ver cambia completamente esta historia.",
      "¿Todo lo que hemos discutido? La próxima pieza lo transforma.",
      "La narrativa toma un giro justo a la vuelta de la esquina.",
    ],
    reveal: [
      "¿Listo para la revelación? Sígueme.",
      "Lo que viene... he estado construyendo hacia esto todo el tiempo.",
      "El secreto que he estado guardando nos espera aquí.",
    ],
    emotional: [
      "Debo advertirte — lo que sigue podría conmoverte.",
      "Respira. La próxima pieza tiende a afectar a la gente.",
      "Algunos visitantes se emocionan en la próxima parada.",
    ],
    surprise: [
      "No vas a esperar lo que viene. Confía en mí.",
      "La próxima pieza siempre sorprende. Veamos si te sorprende.",
      "Me encanta ver las caras cuando ven lo que sigue.",
    ],
    personal: [
      "Creo que conectarás personalmente con lo que viene.",
      "Basándome en lo que te ha interesado, la próxima parada es para ti.",
      "Hay algo que creo que resonará contigo específicamente.",
    ],
  },
  he: {
    contrast: [
      "אבל הנה הקטע... מה שאתם עומדים לראות עכשיו? ההפך הגמור.",
      "עכשיו, היצירה הבאה תאתגר את כל מה שדיברנו עליו.",
      "מוכנים לטוויסט? התחנה הבאה הופכת את כל הרעיון על הראש.",
    ],
    connection: [
      "וכאן זה נהיה מעניין — היצירה הבאה מחוברת לזו בדרך שלא תצפו לה.",
      "זכרו את זה... כי מה שמחכה מעבר לפינה מגיב ישירות.",
      "הסיפור הזה ממשיך בדרך מפתיעה ממש קרוב.",
    ],
    mystery: [
      "יש מסתורין לגבי מה שמחכה שהסתרתי.",
      "לא סיפרתי לכם הכל עדיין. התחנה הבאה חושפת על מה רמזתי.",
      "משהו הוסתר מכם עד עכשיו. הגיע הזמן לגלות מה.",
    ],
    transformation: [
      "מה שאתם עומדים לראות משנה לחלוטין את הסיפור הזה.",
      "כל מה שדיברנו עליו? היצירה הבאה הופכת את הכל.",
      "הסיפור לוקח פנייה חדה ממש מעבר לפינה.",
    ],
    reveal: [
      "מוכנים לחשיפה? עקבו אחריי.",
      "מה שמגיע... בניתי לזה כל הזמן.",
      "הסוד ששמרתי? הוא מחכה לנו ממש כאן.",
    ],
    emotional: [
      "אני צריך להזהיר אתכם — מה שבא עלול לרגש אתכם.",
      "קחו נשימה. היצירה הבאה נוטה להשפיע על אנשים.",
      "כמה מבקרים מתרגשים בתחנה הבאה. אתן לכם לראות למה.",
    ],
    surprise: [
      "אתם לא הולכים לצפות למה שבא. תאמינו לי.",
      "היצירה הבאה תמיד מפתיעה אנשים. נראה אם היא תפתיע אתכם.",
      "אני אוהב לראות את הפרצופים כשאנשים רואים מה הבא.",
    ],
    personal: [
      "אני חושב שתתחברו אישית למה שמחכה.",
      "בהתבסס על מה שעניין אתכם, התחנה הבאה בשבילכם.",
      "יש משהו שמגיע שאני חושב שיהדהד אצלכם ספציפית.",
    ],
  },
});

/**
 * Contextual hooks based on what's being discussed
 */
const CONTEXTUAL_HOOKS: FullLanguageRecord<Record<string, string[]>> = langRecord({
  en: {
    art: [
      "The artist we're about to meet made this one look like a warm-up.",
      "If you think this technique is impressive, wait until you see what's next.",
      "This was revolutionary... but what follows was even more so.",
    ],
    history: [
      "History took an unexpected turn right where we're heading.",
      "What happened next changed everything. Let's go see.",
      "The story doesn't end here. In fact, it's about to get fascinating.",
    ],
    emotion: [
      "What's ahead deals with the same feelings — but in a way that might surprise you.",
      "If this moved you, I wonder what you'll think of what's next.",
      "Some people find the next piece even more powerful. Let's find out.",
    ],
    technique: [
      "The technique here is brilliant. But the next piece takes it further.",
      "Remember how this was made? The next artist did something completely different.",
      "What we just saw was mastery. What's next is... something else entirely.",
    ],
    story: [
      "That's chapter one. Chapter two is right around the corner.",
      "The story continues — and it takes an interesting turn.",
      "Now you know the beginning. Time to see how it ends.",
    ],
  },
  es: {
    art: [
      "El artista que vamos a conocer hizo que este parezca un calentamiento.",
      "Si crees que esta técnica es impresionante, espera a ver lo que sigue.",
      "Esto fue revolucionario... pero lo que sigue lo fue aún más.",
    ],
    history: [
      "La historia tomó un giro inesperado justo hacia donde vamos.",
      "Lo que pasó después cambió todo. Vamos a verlo.",
      "La historia no termina aquí. De hecho, está por ponerse fascinante.",
    ],
    emotion: [
      "Lo que viene trata los mismos sentimientos — pero de manera sorprendente.",
      "Si esto te conmovió, me pregunto qué pensarás de lo siguiente.",
      "Algunos encuentran la siguiente pieza aún más poderosa.",
    ],
    technique: [
      "La técnica aquí es brillante. Pero la próxima pieza va más allá.",
      "¿Recuerdas cómo se hizo esto? El próximo artista hizo algo diferente.",
      "Lo que vimos fue maestría. Lo que sigue es... algo completamente distinto.",
    ],
    story: [
      "Ese es el capítulo uno. El capítulo dos está a la vuelta.",
      "La historia continúa — y toma un giro interesante.",
      "Ahora conoces el principio. Es hora de ver cómo termina.",
    ],
  },
  he: {
    art: [
      "האמן שאנחנו עומדים לפגוש גרם לזה להיראות כמו חימום.",
      "אם אתם חושבים שהטכניקה הזו מרשימה, חכו לראות מה הבא.",
      "זה היה מהפכני... אבל מה שאחרי היה עוד יותר.",
    ],
    history: [
      "ההיסטוריה לקחה פנייה בלתי צפויה בדיוק לאן שאנחנו הולכים.",
      "מה שקרה אחר כך שינה הכל. בואו נלך לראות.",
      "הסיפור לא נגמר כאן. למעשה, הוא עומד להיות מרתק.",
    ],
    emotion: [
      "מה שמחכה עוסק באותם רגשות — אבל בדרך שעלולה להפתיע אתכם.",
      "אם זה ריגש אתכם, אני תוהה מה תחשבו על הבא.",
      "כמה אנשים מוצאים את היצירה הבאה עוד יותר עוצמתית.",
    ],
    technique: [
      "הטכניקה כאן מבריקה. אבל היצירה הבאה לוקחת את זה הלאה.",
      "זוכרים איך זה נעשה? האמן הבא עשה משהו שונה לגמרי.",
      "מה שראינו היה שליטה. מה שבא הוא... משהו אחר לגמרי.",
    ],
    story: [
      "זה היה פרק ראשון. פרק שני נמצא ממש מעבר לפינה.",
      "הסיפור ממשיך — והוא לוקח פנייה מעניינת.",
      "עכשיו אתם יודעים את ההתחלה. הגיע הזמן לראות איך זה נגמר.",
    ],
  },
});

/**
 * Climax hooks for building to the highlight
 */
const CLIMAX_HOOKS: FullLanguageRecord<string[]> = langRecord({
  en: [
    "Everything we've seen so far has been leading to what's next.",
    "I've saved the best for... well, right now. Follow me.",
    "This next piece is why people come from around the world. You'll see.",
    "Ready for the highlight of the tour? It's waiting.",
  ],
  es: [
    "Todo lo que hemos visto hasta ahora ha estado llevando a lo siguiente.",
    "He guardado lo mejor para... bueno, ahora mismo. Sígueme.",
    "Esta próxima pieza es por la que la gente viene de todo el mundo.",
    "¿Listo para el punto culminante del tour? Está esperando.",
  ],
  he: [
    "כל מה שראינו עד עכשיו הוביל למה שבא.",
    "שמרתי את הטוב ביותר ל... טוב, עכשיו. עקבו אחריי.",
    "היצירה הבאה היא הסיבה שאנשים באים מכל העולם. תראו.",
    "מוכנים לשיא הסיור? הוא מחכה.",
  ],
});

/**
 * Ending hooks (for the stop before the last)
 */
const FINAL_HOOKS: FullLanguageRecord<string[]> = langRecord({
  en: [
    "One more stop. And I've saved something special for the end.",
    "We're almost done — but the last piece might be the most memorable.",
    "Final stop ahead. Let's make it count.",
    "One more. And it's the perfect ending to our story.",
  ],
  es: [
    "Una parada más. Y he guardado algo especial para el final.",
    "Casi terminamos — pero la última pieza podría ser la más memorable.",
    "Parada final adelante. Hagámosla valer.",
    "Una más. Y es el final perfecto para nuestra historia.",
  ],
  he: [
    "עוד תחנה אחת. ושמרתי משהו מיוחד לסוף.",
    "כמעט סיימנו — אבל היצירה האחרונה עשויה להיות הכי בלתי נשכחת.",
    "תחנה אחרונה לפנינו. בואו נעשה אותה חשובה.",
    "עוד אחת. וזה הסיום המושלם לסיפור שלנו.",
  ],
});

/**
 * Determine if we should add a hook at this stop
 * Returns true sparingly - hooks lose power if overused
 */
export function shouldAddHook(
  stopIndex: number,
  totalStops: number,
  lastHookIndex: number
): boolean {
  // Never on the first stop (we're still setting up)
  if (stopIndex === 0) return false;
  
  // Never on the last stop (it's the ending, not a tease)
  if (stopIndex >= totalStops - 1) return false;
  
  // Ensure at least 2 stops between hooks (sparingly!)
  if (stopIndex - lastHookIndex < 2) return false;
  
  // Always hook before the climax (around 60-70% through)
  const progress = stopIndex / totalStops;
  if (progress >= 0.55 && progress <= 0.65) return true;
  
  // Always hook for the penultimate stop
  if (stopIndex === totalStops - 2) return true;
  
  // Otherwise, ~25% chance for variety
  return Math.random() < 0.25;
}

/**
 * Select the appropriate hook type based on position and context
 */
export function selectHookType(
  stopIndex: number,
  totalStops: number,
  context?: string
): HookType {
  const progress = stopIndex / totalStops;
  
  // Approaching climax
  if (progress >= 0.55 && progress <= 0.65) {
    return "transformation";
  }
  
  // Penultimate stop
  if (stopIndex === totalStops - 2) {
    return "reveal";
  }
  
  // Random selection with weights
  const types: HookType[] = [
    "contrast",
    "connection",
    "mystery",
    "surprise",
    "emotional",
    "personal",
  ];
  
  return types[Math.floor(Math.random() * types.length)];
}

/**
 * Generate a curiosity hook for the end of a stop
 */
export function generateCuriosityHook(
  stopIndex: number,
  totalStops: number,
  language: Language,
  context?: "art" | "history" | "emotion" | "technique" | "story"
): CuriosityHook | null {
  const progress = stopIndex / totalStops;
  
  // Approaching climax - use climax hooks
  if (progress >= 0.55 && progress <= 0.65) {
    const hooks = CLIMAX_HOOKS[language];
    return {
      type: "transformation",
      text: hooks[Math.floor(Math.random() * hooks.length)],
      dramatic: true,
    };
  }
  
  // Penultimate stop - use final hooks
  if (stopIndex === totalStops - 2) {
    const hooks = FINAL_HOOKS[language];
    return {
      type: "reveal",
      text: hooks[Math.floor(Math.random() * hooks.length)],
      dramatic: true,
    };
  }
  
  // Use contextual hook if we have context
  if (context && CONTEXTUAL_HOOKS[language][context]) {
    const contextHooks = CONTEXTUAL_HOOKS[language][context];
    const hookTypes: HookType[] = ["connection", "contrast", "surprise"];
    return {
      type: hookTypes[Math.floor(Math.random() * hookTypes.length)],
      text: contextHooks[Math.floor(Math.random() * contextHooks.length)],
      dramatic: false,
    };
  }
  
  // Use generic hook
  const hookType = selectHookType(stopIndex, totalStops, context);
  const hooks = GENERIC_HOOKS[language][hookType];
  
  return {
    type: hookType,
    text: hooks[Math.floor(Math.random() * hooks.length)],
    dramatic: hookType === "mystery" || hookType === "reveal",
  };
}

/**
 * Format the hook for speech (with pauses)
 */
export function formatHookForSpeech(hook: CuriosityHook): string {
  if (hook.dramatic) {
    // Add dramatic pause before
    return `... ${hook.text}`;
  }
  return hook.text;
}

/**
 * Detect context from stop description
 */
export function detectHookContext(
  title: string,
  description: string
): "art" | "history" | "emotion" | "technique" | "story" | undefined {
  const text = `${title} ${description}`.toLowerCase();
  
  if (text.includes("technique") || text.includes("style") || text.includes("method") || 
      text.includes("brushwork") || text.includes("composition")) {
    return "technique";
  }
  
  if (text.includes("history") || text.includes("century") || text.includes("period") ||
      text.includes("war") || text.includes("revolution") || text.includes("ancient")) {
    return "history";
  }
  
  if (text.includes("love") || text.includes("death") || text.includes("grief") ||
      text.includes("joy") || text.includes("sorrow") || text.includes("passion")) {
    return "emotion";
  }
  
  if (text.includes("story") || text.includes("tale") || text.includes("narrative") ||
      text.includes("legend") || text.includes("myth")) {
    return "story";
  }
  
  // Default to art for art museums
  if (text.includes("paint") || text.includes("sculpt") || text.includes("artist") ||
      text.includes("masterpiece") || text.includes("canvas")) {
    return "art";
  }
  
  return undefined;
}

/**
 * State tracker for hook placement
 */
export class HookTracker {
  private lastHookIndex: number = -3; // Start allowing hooks early
  
  /**
   * Check if we should add a hook and update state
   */
  shouldHook(stopIndex: number, totalStops: number): boolean {
    if (shouldAddHook(stopIndex, totalStops, this.lastHookIndex)) {
      this.lastHookIndex = stopIndex;
      return true;
    }
    return false;
  }
  
  /**
   * Reset tracker for a new tour
   */
  reset(): void {
    this.lastHookIndex = -3;
  }
}
