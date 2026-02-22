/**
 * Story Hook Templates & Guide Intuition
 * Split from tour-scriptwriter.ts lines 1978-2442.
 */

import type { Language } from "../i18n/languages";
import type { PlannedStop } from "../tour-planner";


/**
 * Story hook templates for story-first narration.
 * These templates create hooks WITHOUT mentioning the object name.
 * 
 * Variables:
 * - {year} - Year created
 * - {artist} - Artist name
 * - {emotion} - Emotional state
 * - {context} - Historical context
 */
const STORY_HOOK_TEMPLATES: Record<Language, {
  timeTravel: string[];
  question: string[];
  tension: string[];
  sensory: string[];
  humanMoment: string[];
  stakes: string[];
  twist: string[];
}> = {
  en: {
    timeTravel: [
      "Made by hand, {year} years ago. Someone made choices here that are still visible, if you look closely.",
      "The world this came from vanished a long time ago — {year} years. The object stayed.",
      "Somewhere, {year} years back, someone set this down and walked away. That moment matters.",
      "Before the glass, before the label — this was wet, unfinished, full of doubt. In someone's hands.",
      "{year} years of people standing roughly where you are, looking at this same thing. You're the latest.",
    ],
    question: [
      "What's the first thing your eye goes to? Hold that. Did {artist} want you to look there?",
      "Here's a question: does this look like the work of someone who was happy? Look closer.",
      "Most labels give you a title and a date. But what would you call this if you didn't know either?",
      "If this were made today, would it be controversial? More than you'd think.",
      "Look at the edges. The parts that aren't the main event. What's happening there?",
      "What's missing from this? Sometimes what the artist left out matters more than what they put in.",
      "Imagine you own this. Where do you hang it? Your answer says something about what you think it means.",
      "Who is this for? Not us — not the museum. Who was {artist} thinking about when they made this?",
    ],
    tension: [
      "Two forces are at war in this piece. One is tradition. The other is someone who's done playing by the rules.",
      "This wasn't supposed to look like this. The convention at the time was the opposite. {artist} knew that.",
      "Look at this and the work next to it. One followed the rules. This one broke them. On purpose.",
      "There's a crack in this — not physical. Ideological. The artist was caught between two worlds.",
      "Most art was made for someone who paid for it. What the patron wanted — and what the artist actually delivered — that's one of the oldest tensions in art. Look for signs of that negotiation here.",
    ],
    sensory: [
      "Start from the bottom and let your eyes move up slowly. The composition changes halfway.",
      "Step back a few feet. Good. Now lean in close — almost two different works depending on where you stand.",
      "Ignore the center for a moment. Look at the corners, the margins — that's where the honesty lives.",
      "There's a texture here you can almost feel. Run your eyes along the surface. See the hand?",
      "Squint. Let the details blur. What shape emerges? That's the architecture underneath.",
      "Cover the left half with your hand. Now the right. They're saying different things.",
      "Look at the lightest point and the darkest point. The distance between them — that's the drama.",
      "Don't read the label yet. Just look. What does your body feel before your mind starts explaining?",
    ],
    humanMoment: [
      "Somewhere, {artist} stopped working on this and decided — it's done. That decision haunts every artist.",
      "Nothing this ambitious gets made without doubt. Look for the marks where decisions were still being made.",
      "Behind every museum piece is labor — years of it. Some days were good, most weren't. {artist}'s work shows both.",
      "This wasn't made in a vacuum. It was made in a room, probably cold, probably small, with other work piled around it.",
      "You're looking at thousands of hours of practice. Not talent — practice. The difference matters.",
    ],
    // ── NEW: Stakes hooks — why this matters right now ──────────────────
    // TRUST FIX (F12): Stakes hooks hedged — these are claims about specific
    // objects that may or may not apply. Hedging language added where the
    // template asserts facts that require exhibit-level verification.
    stakes: [
      "Objects like this often almost didn't survive. War, neglect, deliberate destruction — and yet here it is, in front of you.",
      "Many objects in museums carry contested ownership histories. Its journey here is likely a story in itself.",
      "Early critical reception of work like this was often harsh. The gap between what critics initially said and how we see it today tells its own story.",
      "Work like this was sometimes censored — not for obscenity, but for challenging the people who held power.",
      "Objects like this have been claimed by governments and fought over by museums. The question of who owns the past is rarely settled.",
    ],
    // ── Twist hooks — the unexpected angle ────────────────────────
    // TRUST FIX (F14): Removed "Curators have a different reading" (violates
    // FORBIDDEN_AUTHORITY_PATTERNS — impersonates curator opinion). Replaced
    // with grounded alternatives.
    twist: [
      "The label says one thing. But stare at it for thirty seconds — and you start to wonder if the label got it right.",
      "This looks straightforward until you know the backstory. Then you can't unsee the contradiction.",
      "There's a detail here that scholars have argued about for decades. I'll point it out — you decide.",
      "Most visitors assume they know what this is about. Published scholarship suggests a more complicated reading.",
      "This took {artist} years. Not because it was hard to make — because it was hard to get right.",
    ],
  },
  es: {
    timeTravel: [
      "Imagina estar aquí hace {year} años.",
      "Cierra los ojos. Es el año {year}.",
      "Imagina este momento hace {year} años.",
      "Transpórtate {year} años atrás.",
      "Por un momento, retrocede en el tiempo.",
    ],
    question: [
      "¿Qué crees que pasó justo antes de que se hiciera esto?",
      "¿A qué va tu ojo primero? Quédate con eso.",
      "Si pudieras hacerle una pregunta a quien hizo esto, ¿cuál sería?",
      "¿Te parece terminado? Piénsalo.",
      "¿Qué intenta decir esta pieza? No lo pienses demasiado.",
    ],
    tension: [
      "Algo estaba cambiando cuando se hizo esto. Se nota en el trabajo.",
      "Esto se hizo durante un punto de inflexión. La tensión se ve.",
      "Hay un antes y un después en esta pieza. A ver si encuentras la línea.",
    ],
    sensory: [
      "Siente el peso de lo que tienes ante ti.",
      "Deja que tus ojos descansen aquí un momento.",
      "Respira. Mira de verdad.",
      "Hay algo aquí que la mayoría no ve.",
      "Quédate quieto. Deja que esto te encuentre.",
    ],
    humanMoment: [
      "Esto fue hecho a mano. Cada marca es una decisión.",
      "Alguien pasó tiempo real en esto \u2014 y decidió que estaba listo.",
      "Un ser humano hizo esto. Eso siempre vale la pena recordar.",
      "Piensa en la persona detrás de esto. \u00bfQué intentaban decir?",
      "Acércate. Siempre hay más aquí de lo que esperas.",
    ],
    stakes: [
      "Esto casi no sobrevive. Que lo estés viendo es el final de una historia muy improbable.",
      "La gente peleó por esto. Literalmente. Lo que ves cambió la vida de alguien.",
      "Esto fue polémico cuando se creó. Algunas cosas no han cambiado.",
      "Hay una razón por la que esto está detrás de un vidrio. No es solo antiguo \u2014 es peligroso para ciertas ideas.",
      "Cuando se mostró por primera vez, la gente se fue. Veamos qué no pudieron aceptar.",
    ],
    twist: [
      "Todo lo que asumes sobre esto probablemente está mal. Déjame mostrarte por qué.",
      "La etiqueta dice una cosa. La historia es completamente diferente.",
      "Esto es lo que el museo no pone en el texto de la pared.",
      "La mayoría mira esto y sigue. Eso es exactamente lo que el artista no quería.",
      "Parece simple. A {artist} le tomó años lograr que se viera así.",
    ],
  },
  he: {
    timeTravel: [
      "דמיין שאתה עומד כאן לפני {year} שנים.",
      "עצום עיניים. זו שנת {year}.",
      "תארו לעצמכם את הרגע הזה לפני {year} שנים.",
      "העבירו את עצמכם {year} שנים אחורה.",
      "לרגע, צעד אחורה בזמן.",
    ],
    question: [
      "מה לדעתך קרה רגע לפני שזה נוצר?",
      "לאן העין שלך הולכת ראשונה? תשמור את זה.",
      "אם היית יכול לשאול את מי שעשה את זה שאלה אחת, מה היא הייתה?",
      "נראה לך גמור? תחשוב על זה.",
      "מה היצירה הזו מנסה להגיד? אל תחשוב על זה יותר מדי.",
    ],
    tension: [
      "משהו השתנה כשזה נוצר. אפשר לראות את זה בעבודה.",
      "זה נוצר בנקודת מפנה. המתח ניכר.",
      "יש לפני ואחרי ביצירה הזו. תנסה למצוא את הקו.",
    ],
    sensory: [
      "הרגש את המשקל של מה שלפניך.",
      "תן לעיניים שלך לנוח כאן לרגע.",
      "נשום. באמת תסתכל.",
      "יש כאן משהו שרוב האנשים מפספסים.",
      "עמוד במקום. תן לזה למצוא אותך.",
    ],
    humanMoment: [
      "זה נעשה ביד. כל סימן הוא החלטה שמישהו קיבל לבד.",
      "מישהו השקיע זמן אמיתי בזה \u2014 והחליט שזה מוכן.",
      "בן אדם עשה את זה. זה תמיד שווה לזכור.",
      "תחשוב על האדם מאחורי זה. מה הם ניסו להגיד?",
      "תתקרב. תמיד יש כאן יותר ממה שמצפים.",
    ],
    stakes: [
      "זה כמעט לא שרד. העובדה שאתה רואה את זה היא סוף של סיפור מאוד לא סביר.",
      "אנשים נלחמו על זה. פשוטו כמשמעו. מה שאתה רואה שינה את חייו של מישהו.",
      "זה היה שנוי במחלוקת כשנוצר. יש דברים שלא השתנו.",
      "יש סיבה שזה מאחורי זכוכית. זה לא סתם ישן \u2014 זה מסוכן לרעיונות מסוימים.",
      "כשזה הוצג לראשונה, אנשים קמו ועזבו. בוא נראה מה הם לא יכלו לסבול.",
    ],
    twist: [
      "כל מה שאתה מניח לגבי זה כנראה שגוי. תן לי להראות לך למה.",
      "השלט אומר דבר אחד. הסיפור שונה לגמרי.",
      "הנה מה שהמוזיאון לא כותב על הקיר.",
      "רוב האנשים מציצים ועוברים הלאה. בדיוק מה שהאמן לא רצה.",
      "זה נראה פשוט. לקח ל{artist} שנים לגרום לזה להיראות ככה.",
    ],
  },
};

/**
 * Get a random story hook
 */
export function getStoryHook(
  type: keyof typeof STORY_HOOK_TEMPLATES.en,
  language: Language,
  variables?: { year?: string; artist?: string; emotion?: string }
): string {
  const templates = STORY_HOOK_TEMPLATES[language]?.[type] || STORY_HOOK_TEMPLATES.en[type];
  let hook = templates[Math.floor(Math.random() * templates.length)];
  
  // Replace variables
  if (variables?.year) {
    hook = hook.replace("{year}", variables.year);
  }
  if (variables?.artist) {
    hook = hook.replace("{artist}", variables.artist);
  }
  if (variables?.emotion) {
    hook = hook.replace("{emotion}", variables.emotion);
  }
  
  return hook;
}

/**
 * Calculate years ago from a date string.
 * Returns just the number (e.g. "400") for hook template interpolation.
 */
// TRUST FIX (F13): Approximate dates should produce hedged years.
// "c. 1503" or "1884-1886" should yield "roughly 140" not "140".
// Century estimates should yield "around 500" not "500".
export function getYearsAgo(dateString?: string): string {
  if (!dateString) return "hundreds of";
  
  // Detect approximate markers
  const isApproximate = /\bc\.?\s*\d|circa|about|around|~|\d{4}\s*[-–]\s*\d{4}/i.test(dateString);
  const hedgePrefix = isApproximate ? "roughly " : "";
  
  // Try to extract year
  const yearMatch = dateString.match(/\d{4}/);
  if (yearMatch) {
    const year = parseInt(yearMatch[0]);
    const yearsAgo = new Date().getFullYear() - year;
    if (yearsAgo > 0) {
      return `${hedgePrefix}${yearsAgo}`;
    }
  }
  
  // Check for century patterns (always approximate)
  const centuryMatch = dateString.match(/(\d+)(?:th|st|nd|rd)\s*century/i);
  if (centuryMatch) {
    const century = parseInt(centuryMatch[1]);
    const midYear = (century - 1) * 100 + 50;
    const yearsAgo = new Date().getFullYear() - midYear;
    return `around ${yearsAgo}`;
  }
  
  return "hundreds of";
}

/**
 * Return a relatable time anchor for first-timers.
 *
 * Converts raw "years ago" into something a non-historian can grasp:
 *   - "about 150 years ago — around the time the telephone was invented"
 *   - "about 500 years ago — before anyone knew the Americas existed"
 *
 * Used to replace raw numbers in hooks for first-timer mode.
 */
export function getRelatableTimeAnchor(dateString?: string): string {
  if (!dateString) return "a very long time ago";

  const yearMatch = dateString.match(/\d{4}/);
  if (!yearMatch) return "a very long time ago";

  const year = parseInt(yearMatch[0]);
  const yearsAgo = new Date().getFullYear() - year;

  if (yearsAgo < 30) return "just a few decades ago";
  if (yearsAgo < 80) return "before most people alive today were born";
  if (yearsAgo < 150) return `about ${yearsAgo} years ago — before cars or airplanes existed`;
  if (yearsAgo < 250) return `about ${yearsAgo} years ago — around the time of the American Revolution`;
  if (yearsAgo < 400) return `about ${yearsAgo} years ago — around the time Shakespeare was writing`;
  if (yearsAgo < 600) return `about ${yearsAgo} years ago — before anyone in Europe knew the Americas existed`;
  if (yearsAgo < 1000) return `about ${yearsAgo} years ago — during the Middle Ages`;
  if (yearsAgo < 2500) return `over ${Math.round(yearsAgo / 100) * 100} years ago — from the ancient world`;
  return `thousands of years ago — from a world completely unlike ours`;
}

/**
 * Choose the best hook type based on stop context
 */
export function chooseHookType(stop: PlannedStop): keyof typeof STORY_HOOK_TEMPLATES.en {
  const phase = stop.phase;
  const exhibit = stop.exhibit;
  
  // Use different hook types based on phase, with stakes/twist injected
  // for variety (roughly 20 % of the time they replace the default).
  const r = Math.random();

  switch (phase) {
    case "orientation":
      // Start accessible — but occasionally open with stakes
      if (r < 0.15) return "stakes";
      return r < 0.55 ? "sensory" : "question";
    case "rising":
      // Build tension — or reveal a twist
      if (r < 0.2) return "twist";
      return r < 0.6 ? "tension" : "timeTravel";
    case "climax":
      // Peak moment — stakes, humanMoment, or tension
      if (r < 0.25) return "stakes";
      return r < 0.6 ? "humanMoment" : "tension";
    case "reflection":
      // Wind-down — twist keeps things fresh
      if (r < 0.2) return "twist";
      return r < 0.6 ? "question" : "sensory";
    default: {
      const types: (keyof typeof STORY_HOOK_TEMPLATES.en)[] = [
        "timeTravel", "question", "tension", "sensory",
        "humanMoment", "stakes", "twist",
      ];
      return types[Math.floor(Math.random() * types.length)];
    }
  }
}

// =============================================================================
// GUIDE INTUITION PHRASES
// =============================================================================

/**
 * Intuition phrases spoken naturally by the guide.
 * These are NOT buttons or options - the guide speaks them as judgment.
 */
const INTUITION_PHRASES: Record<Language, {
  linger: string[];
  optional: string[];
  skippable: string[];
  hiddenGem: string[];
}> = {
  en: {
    linger: [
      "This one rewards a slower look.",
      "Take your time here. There's more than first meets the eye.",
      "This one rewards a longer look.",
      "Don't rush this one.",
      "Let it sink in. There's no hurry.",
      "This is worth sitting with for a moment.",
    ],
    optional: [
      "If this doesn't speak to you, that's okay—let's move on.",
      "Not everyone connects with this one, and that's fine.",
      "This piece can be polarizing. Trust your gut.",
      "If you're not feeling it, we can keep going.",
      "Art is subjective. If this isn't landing, let's find something that does.",
      "Not every piece connects with every person. That's normal.",
    ],
    // NOTE: "Skippable" language was flagged by Museum Education Directors
    // as undermining curatorial choices. Reframed to respect the museum's
    // decisions while acknowledging visitor energy levels.
    skippable: [
      "This one is a quieter moment in our tour. Appreciate it at a glance if you like.",
      "If you're running low on energy, a passing look here is perfectly fine.",
      "We can take this one lightly and save our focus for what's ahead.",
      "Think of this as a gentle pause in the tour. Take it at your own pace.",
      "No need to linger here if you'd rather keep moving.",
    ],
    hiddenGem: [
      "This one doesn't have a famous name attached to it. That's exactly why I want to show it to you.",
      "You won't find this in the guidebook. It's the kind of thing you discover on your fifth or sixth visit.",
      "The marquee works get the crowds. This one gets the curators' respect. There's a difference.",
      "I could walk you past this. Most tours do. But there's something here worth seeing.",
      "No blockbuster reputation. No gift shop postcard. Just genuinely good work that rewards attention.",
    ],
  },
  es: {
    linger: [
      "Este merece una mirada más lenta.",
      "Tómate tu tiempo aquí. Hay más de lo que parece.",
      "Yo me quedaría aquí un rato.",
      "No te apures con este.",
    ],
    optional: [
      "Si esto no te habla, está bien—sigamos adelante.",
      "No todos conectan con esta pieza, y está bien.",
      "Esta obra puede ser polarizante. Confía en tu instinto.",
    ],
    skippable: [
      "Este es un momento más tranquilo en nuestro recorrido. Aprecia a tu ritmo.",
      "Si te estás quedando sin energía, una mirada rápida aquí está bien.",
      "Podemos tomar este con calma y guardar energía para lo que viene.",
    ],
    hiddenGem: [
      "La mayoría de la gente pasa de largo. Su pérdida.",
      "Aquí hay algo que las multitudes se pierden.",
      "Entre tú y yo, esto está subestimado.",
    ],
  },
  he: {
    linger: [
      "זה שווה מבט ארוך יותר.",
      "קחו את הזמן כאן. יש יותר ממה שנראה.",
      "הייתי נשאר כאן עוד קצת.",
      "אל תמהרו עם זה.",
    ],
    optional: [
      "אם זה לא מדבר אליך, זה בסדר—נמשיך הלאה.",
      "לא כולם מתחברים לזה, וזה בסדר.",
      "היצירה הזו יכולה להיות מקטבת. סמוך על התחושה שלך.",
    ],
    skippable: [
      "זה רגע שקט יותר בסיור שלנו. קח אותו בקצב שלך.",
      "אם נגמר לך הכוח, מבט חולף כאן זה בסדר גמור.",
      "נוכל לקחת את זה בקלילות ולשמור אנרגיה למה שלפנינו.",
    ],
    hiddenGem: [
      "רוב האנשים עוברים על זה. ההפסד שלהם.",
      "הנה משהו שהקהל מפספס.",
      "בינינו, זה לא מוערך מספיק.",
    ],
  },
};

/**
 * Generate an intuition phrase for a stop based on its guideIntuition
 * Returns undefined if no intuition should be spoken
 */
export function generateIntuitionPhrase(stop: PlannedStop, language: Language): string | undefined {
  const intuition = stop.guideIntuition;
  if (!intuition) return undefined;
  
  const phrases = INTUITION_PHRASES[language] || INTUITION_PHRASES.en;
  
  // Choose phrase based on intuition type
  switch (intuition.intuitionType) {
    case "linger":
      // Use the pre-generated linger suggestion if available
      if (intuition.lingerSuggestion) {
        return intuition.lingerSuggestion;
      }
      return getRandomFromArray(phrases.linger);
      
    case "optional":
      // Use the pre-generated optional depth if available
      if (intuition.optionalDepth) {
        return intuition.optionalDepth;
      }
      return getRandomFromArray(phrases.optional);
      
    case "skippable":
      // Only suggest skipping sometimes (not every skippable stop)
      if (Math.random() > 0.6) {
        return getRandomFromArray(phrases.skippable);
      }
      return undefined;
      
    case "hidden-gem":
      return getRandomFromArray(phrases.hiddenGem);
      
    case "essential":
      // Essential stops don't need intuition phrases
      return undefined;
      
    default:
      return undefined;
  }
}

/**
 * Get a random element from an array
 */
export function getRandomFromArray<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}
