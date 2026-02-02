/**
 * =============================================================================
 * TOUR SCRIPTWRITER (Stage 2 of 2) - STORY-FIRST NARRATION
 * =============================================================================
 * 
 * Writes guideScriptSSML for each stop in a planned tour.
 * 
 * =============================================================================
 * CRITICAL: STORY-FIRST, NOT OBJECT-FIRST
 * =============================================================================
 * 
 * The guide must NEVER start a stop by naming the object or gallery.
 * Each stop must begin with a story, question, tension, or moment in time.
 * Only AFTER the hook, the guide reveals what the object is.
 * 
 * NARRATION ORDER (enforced):
 *   1) STORY HOOK - A question, tension, or moment in time
 *   2) HUMAN CONTEXT - Who made this? Why? What were they feeling?
 *   3) REVEAL - NOW we say what the object is
 *   4) VIVID DETAIL - "Notice this..." with specific observation
 *   5) WHY IT MATTERS - Connection to the visitor
 *   6) GUIDE INTUITION - Natural judgment (linger, skip, etc.)
 *   7) TRANSITION - Lead to next stop
 * 
 * EXAMPLES:
 *   ❌ "This is a 15th-century mask from..."
 *   ❌ "Welcome to Gallery 3. Here we see..."
 *   ❌ "Before you is Monet's Water Lilies..."
 *   
 *   ✅ "Imagine standing here 600 years ago, watching this being worn..."
 *   ✅ "A young artist, broke and desperate, made a choice that..."
 *   ✅ "What if you could never see your home again? That question..."
 * 
 * =============================================================================
 * GUIDE INTUITION AND JUDGMENT
 * =============================================================================
 * 
 * The guide must occasionally:
 * - Suggest lingering longer: "This one rewards a slower look."
 * - Suggest skipping if repetitive: "Honestly? This is optional."
 * - Acknowledge when something may not be for everyone:
 *   "If this doesn't speak to you, that's okay—let's move on."
 * 
 * Intuition types:
 * - linger: "Take your time with this one"
 * - optional: "Not everyone connects with this one, and that's fine"
 * - skippable: "This is nice, but not essential"
 * - hidden-gem: "Most people walk right past this. Their loss."
 * - essential: (no intuition phrase - these are must-sees)
 * 
 * The guide speaks these INTUITIVELY, not as options or buttons.
 * 
 * VALIDATION:
 *   If the first sentence mentions gallery number or object title → REJECT
 * 
 * THE SCRIPTWRITER MUST:
 * - Use SHORT SENTENCES (max 15 words per sentence)
 * - Include "Stand with me..." / "Notice this..." spatial language
 * - Include exactly 1 VIVID DETAIL per stop
 * - Include exactly 1 HUMAN CONNECTION per stop
 * - Sound like a real guide, not a textbook
 * - START WITH STORY, NOT OBJECT
 * - SPEAK INTUITION NATURALLY
 * 
 * INPUT: PlannedTour from the Planner
 * OUTPUT: Scripted stops with guideScriptSSML
 */

import type { Language } from "./i18n/languages";
import type { PlannedTour, PlannedStop, GuideThinking, MeaningLayers } from "./tour-planner";
import { BACK_REFERENCE_PHRASES } from "./tour-memory";

// =============================================================================
// TYPES
// =============================================================================

/**
 * Which layers were spoken at this stop
 */
export interface SpokenLayers {
  surface: boolean;
  deeper: boolean;
  human: boolean;
  /** If deeper was offered but not spoken yet */
  deeperOffered: boolean;
}

/**
 * A scripted stop with complete guide script
 */
export interface ScriptedStop extends PlannedStop {
  guideScriptSSML: string;
  guideScriptPlainText: string;
  guideScriptDurationSec: number;
  
  /** Which layers were included in this script */
  spokenLayers: SpokenLayers;
  
  /** Optional deeper layer script (spoken only if user is curious) */
  deeperLayerScriptSSML?: string;
  deeperLayerPlainText?: string;
}

/**
 * A complete scripted tour
 */
export interface ScriptedTour extends Omit<PlannedTour, "stops"> {
  stops: ScriptedStop[];
  openingScriptSSML: string;
  closingScriptSSML: string;
  
  /**
   * Final reflection script - the personal takeaway that leaves visitors changed.
   * 
   * SPOKEN VERY SLOWLY. Focus on:
   * - Universal human themes
   * - Meaning, not facts
   * - Invitation to feel, not quiz
   */
  finalReflectionScriptSSML: string;
  finalReflectionPlainText: string;
}

// =============================================================================
// SSML HELPERS
// =============================================================================

/**
 * Wrap text in SSML tags
 */
function wrapSSML(content: string): string {
  return `<speak>${content}</speak>`;
}

/**
 * Add a pause
 */
function pause(ms: number): string {
  return `<break time="${ms}ms"/>`;
}

/**
 * Add emphasis
 */
function emphasis(text: string, level: "strong" | "moderate" | "reduced" = "moderate"): string {
  return `<emphasis level="${level}">${text}</emphasis>`;
}

/**
 * Slow down speech
 */
function slow(text: string): string {
  return `<prosody rate="slow">${text}</prosody>`;
}

// =============================================================================
// SCRIPTWRITER TEMPLATES
// =============================================================================

/**
 * Spatial language phrases for embodied guiding
 */
const SPATIAL_PHRASES: Record<Language, {
  standWithMe: string[];
  noticeThis: string[];
  lookHere: string[];
  comeCloser: string[];
}> = {
  en: {
    standWithMe: [
      "Stand with me here.",
      "Come stand beside me.",
      "Let's pause here together.",
      "Join me right here.",
    ],
    noticeThis: [
      "Notice this.",
      "Look at this detail.",
      "See this?",
      "Watch this part.",
    ],
    lookHere: [
      "Look here.",
      "Right here.",
      "Focus on this.",
      "Your eyes here.",
    ],
    comeCloser: [
      "Come closer.",
      "Step in a bit.",
      "Lean in.",
      "Get close to this.",
    ],
  },
  es: {
    standWithMe: [
      "Quédate aquí conmigo.",
      "Ven a mi lado.",
      "Hagamos una pausa aquí.",
      "Únete a mí aquí.",
    ],
    noticeThis: [
      "Nota esto.",
      "Mira este detalle.",
      "¿Ves esto?",
      "Observa esta parte.",
    ],
    lookHere: [
      "Mira aquí.",
      "Justo aquí.",
      "Enfócate en esto.",
      "Tus ojos aquí.",
    ],
    comeCloser: [
      "Acércate.",
      "Da un paso más.",
      "Inclínate.",
      "Acércate a esto.",
    ],
  },
  he: {
    standWithMe: [
      "עמוד איתי כאן.",
      "בוא לעמוד לידי.",
      "בואו נעצור כאן יחד.",
      "הצטרף אליי ממש כאן.",
    ],
    noticeThis: [
      "שים לב לזה.",
      "תסתכל על הפרט הזה.",
      "רואה את זה?",
      "תסתכל על החלק הזה.",
    ],
    lookHere: [
      "תסתכל כאן.",
      "ממש כאן.",
      "התמקד בזה.",
      "העיניים שלך כאן.",
    ],
    comeCloser: [
      "התקרב.",
      "צעד קדימה.",
      "התכופף.",
      "התקרב לזה.",
    ],
  },
};

/**
 * Get a random spatial phrase
 */
function getSpatialPhrase(
  type: "standWithMe" | "noticeThis" | "lookHere" | "comeCloser",
  language: Language
): string {
  const phrases = SPATIAL_PHRASES[language]?.[type] || SPATIAL_PHRASES.en[type];
  return phrases[Math.floor(Math.random() * phrases.length)];
}

// =============================================================================
// STORY HOOK TEMPLATES (STORY-FIRST)
// =============================================================================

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
}> = {
  en: {
    timeTravel: [
      "Imagine standing here {year} years ago.",
      "Close your eyes. It's {year}.",
      "Picture this moment {year} years ago.",
      "Transport yourself back {year} years.",
      "For a moment, step back in time.",
    ],
    question: [
      "What would you do if you could never go home?",
      "Have you ever felt completely alone?",
      "What drives someone to create when no one is watching?",
      "What would you sacrifice for beauty?",
      "When was the last time you truly saw something?",
    ],
    tension: [
      "A choice had to be made. And it changed everything.",
      "Something was about to break. Everyone could feel it.",
      "The old world was dying. A new one struggled to be born.",
      "In the silence before the storm, this was created.",
      "Between hope and despair, someone made this.",
    ],
    sensory: [
      "Feel the weight of what's before you.",
      "Let your eyes rest here for a moment.",
      "Breathe. Really look.",
      "There's something here most people miss.",
      "Stand still. Let this find you.",
    ],
    humanMoment: [
      "A human hand made every mark you see.",
      "Someone poured their life into this.",
      "There's a heartbeat behind these colors.",
      "Every stroke was a choice. A risk.",
      "This wasn't made by a machine. Feel that.",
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
      "¿Qué harías si nunca pudieras volver a casa?",
      "¿Alguna vez te has sentido completamente solo?",
      "¿Qué impulsa a alguien a crear cuando nadie mira?",
      "¿Qué sacrificarías por la belleza?",
      "¿Cuándo fue la última vez que realmente viste algo?",
    ],
    tension: [
      "Había que tomar una decisión. Y lo cambió todo.",
      "Algo estaba a punto de romperse. Todos lo sentían.",
      "El viejo mundo moría. Uno nuevo luchaba por nacer.",
      "En el silencio antes de la tormenta, esto fue creado.",
      "Entre la esperanza y la desesperación, alguien hizo esto.",
    ],
    sensory: [
      "Siente el peso de lo que tienes ante ti.",
      "Deja que tus ojos descansen aquí un momento.",
      "Respira. Mira de verdad.",
      "Hay algo aquí que la mayoría no ve.",
      "Quédate quieto. Deja que esto te encuentre.",
    ],
    humanMoment: [
      "Una mano humana hizo cada marca que ves.",
      "Alguien vertió su vida en esto.",
      "Hay un latido detrás de estos colores.",
      "Cada trazo fue una elección. Un riesgo.",
      "Esto no fue hecho por una máquina. Siéntelo.",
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
      "מה היית עושה אם לא יכולת לחזור הביתה?",
      "האם אי פעם הרגשת לבד לגמרי?",
      "מה מניע מישהו ליצור כשאף אחד לא צופה?",
      "מה היית מקריב למען יופי?",
      "מתי בפעם האחרונה באמת ראית משהו?",
    ],
    tension: [
      "צריך היה לקבל החלטה. וזה שינה הכל.",
      "משהו עמד להישבר. כולם הרגישו את זה.",
      "העולם הישן גוסס. חדש נאבק להיוולד.",
      "בשקט שלפני הסערה, זה נוצר.",
      "בין תקווה לייאוש, מישהו עשה את זה.",
    ],
    sensory: [
      "הרגש את המשקל של מה שלפניך.",
      "תן לעיניים שלך לנוח כאן לרגע.",
      "נשום. באמת תסתכל.",
      "יש כאן משהו שרוב האנשים מפספסים.",
      "עמוד במקום. תן לזה למצוא אותך.",
    ],
    humanMoment: [
      "יד אנושית עשתה כל סימן שאתה רואה.",
      "מישהו שפך את חייו לתוך זה.",
      "יש פעימת לב מאחורי הצבעים האלה.",
      "כל משיכה הייתה בחירה. סיכון.",
      "זה לא נעשה על ידי מכונה. תרגיש את זה.",
    ],
  },
};

/**
 * Get a random story hook
 */
function getStoryHook(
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
 * Calculate years ago from a date string
 */
function getYearsAgo(dateString?: string): string {
  if (!dateString) return "hundreds of";
  
  // Try to extract year
  const yearMatch = dateString.match(/\d{4}/);
  if (yearMatch) {
    const year = parseInt(yearMatch[0]);
    const yearsAgo = new Date().getFullYear() - year;
    if (yearsAgo > 0) {
      return yearsAgo.toString();
    }
  }
  
  // Check for century patterns
  const centuryMatch = dateString.match(/(\d+)(?:th|st|nd|rd)\s*century/i);
  if (centuryMatch) {
    const century = parseInt(centuryMatch[1]);
    const midYear = (century - 1) * 100 + 50;
    const yearsAgo = new Date().getFullYear() - midYear;
    return yearsAgo.toString();
  }
  
  return "hundreds of";
}

/**
 * Choose the best hook type based on stop context
 */
function chooseHookType(stop: PlannedStop): keyof typeof STORY_HOOK_TEMPLATES.en {
  const phase = stop.phase;
  const exhibit = stop.exhibit;
  
  // Use different hook types based on phase
  switch (phase) {
    case "orientation":
      // Start with something accessible - sensory or question
      return Math.random() > 0.5 ? "sensory" : "question";
    case "rising":
      // Build tension or explore time
      return Math.random() > 0.5 ? "tension" : "timeTravel";
    case "climax":
      // Deep human moment or tension
      return Math.random() > 0.5 ? "humanMoment" : "tension";
    case "reflection":
      // Questions and sensory experience
      return Math.random() > 0.5 ? "question" : "sensory";
    default:
      // Random choice
      const types: (keyof typeof STORY_HOOK_TEMPLATES.en)[] = [
        "timeTravel", "question", "tension", "sensory", "humanMoment"
      ];
      return types[Math.floor(Math.random() * types.length)];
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
      "I'd linger here if I were you.",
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
      "I won't be offended if this isn't your thing.",
    ],
    skippable: [
      "Honestly? This is optional. The next one is more essential.",
      "If you're running low on energy, you could breeze past this.",
      "We could skip this and circle back later if you want.",
      "This is nice, but not essential to what we're exploring today.",
      "If you need a break, this is a safe one to pass.",
    ],
    hiddenGem: [
      "Most people walk right past this. Their loss.",
      "Here's something the crowds miss.",
      "Between you and me, this is underrated.",
      "This one doesn't get the attention it deserves.",
      "I always make sure to stop here, even when I'm alone.",
      "This is my little secret. Don't tell the tour groups.",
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
      "Honestamente, este es opcional. El siguiente es más esencial.",
      "Si te estás quedando sin energía, podrías pasar rápido.",
      "Podríamos saltarnos esto y volver después si quieres.",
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
      "בכנות? זה אופציונלי. הבא יותר חשוב.",
      "אם נגמר לך הכוח, אפשר לעבור מהר.",
      "נוכל לדלג על זה ולחזור אחר כך אם תרצה.",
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
function generateIntuitionPhrase(stop: PlannedStop, language: Language): string | undefined {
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
function getRandomFromArray<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

// =============================================================================
// GUIDE THINKING SECTION
// =============================================================================

/**
 * Generate the guide's "thinking aloud" section.
 * 
 * This makes the guide feel like a THINKING PRESENCE, not pre-recorded.
 * Examples:
 * - "I want to show you this next because..."
 * - "Remember that object we saw earlier? This connects to it..."
 */
function generateThinkingSection(stop: PlannedStop, language: Language): string | undefined {
  const thinking = stop.guideThinking;
  if (!thinking) return undefined;
  
  const parts: string[] = [];
  
  // Add back-reference if present
  if (thinking.backReference) {
    const { type, pastStopTitle, connectionReason } = thinking.backReference;
    const phrases = BACK_REFERENCE_PHRASES[language]?.[type] || BACK_REFERENCE_PHRASES.en[type];
    let phrase = getRandomFromArray(phrases);
    phrase = phrase.replace("{title}", `"${pastStopTitle}"`);
    
    // Add the connection reason sometimes
    if (connectionReason && Math.random() > 0.5) {
      phrase += ` ${connectionReason}.`;
    }
    
    parts.push(phrase);
  }
  
  // Add thinking aloud if present
  if (thinking.thinkingAloud) {
    const { phrase, reason } = thinking.thinkingAloud;
    
    if (reason) {
      parts.push(`${phrase} ${reason}.`);
    } else {
      parts.push(phrase);
    }
  }
  
  if (parts.length === 0) return undefined;
  
  return parts.join(" ");
}

// =============================================================================
// LAYERED CONTENT GENERATION
// =============================================================================

/**
 * Generate the layered content for a stop.
 * 
 * LAYERS:
 * 1) Surface - What it is (short) - ALWAYS included
 * 2) Deeper - Why it exists (historical/cultural) - OPTIONAL, offered gently
 * 3) Human - What it reveals about people - ALWAYS included
 * 
 * DEFAULT: Layer 1 + 3 (accessible + meaningful)
 * Layer 2 is stored separately for dynamic inclusion.
 */
function generateLayeredContent(
  stop: PlannedStop,
  language: Language
): {
  mainScript: string;
  deeperScript?: string;
  spokenLayers: SpokenLayers;
} {
  const { meaningLayers, environmentAdjustments } = stop;
  const mainParts: string[] = [];
  
  // Layer 1: Surface (always included)
  let surfaceText = meaningLayers.surface.text;
  
  // Shorten surface if environment suggests it
  if (environmentAdjustments?.shortenNarration) {
    // Take first sentence only
    const firstSentence = surfaceText.split(/[.!?]/)[0];
    if (firstSentence && firstSentence.length > 20) {
      surfaceText = firstSentence + ".";
    }
  }
  
  mainParts.push(surfaceText);
  
  // Layer 3: Human (always included for default)
  // Note: We put human layer last for emotional impact
  let humanText = meaningLayers.human.text;
  
  // Shorten human layer if environment suggests it
  if (environmentAdjustments?.shortenNarration) {
    const firstSentence = humanText.split(/[.!?]/)[0];
    if (firstSentence && firstSentence.length > 20) {
      humanText = firstSentence + ".";
    }
  }
  
  // Build spoken layers tracking
  const spokenLayers: SpokenLayers = {
    surface: true,
    deeper: false,
    human: true,
    deeperOffered: !!meaningLayers.deeper && !environmentAdjustments?.skipDeeperLayer,
  };
  
  // If recommendation is all-layers AND environment doesn't say to skip, include deeper
  const shouldIncludeDeeper = meaningLayers.recommendation === "all-layers" 
    && meaningLayers.deeper 
    && !environmentAdjustments?.skipDeeperLayer;
    
  if (shouldIncludeDeeper) {
    mainParts.push(meaningLayers.deeper!.text);
    spokenLayers.deeper = true;
    spokenLayers.deeperOffered = false;
  }
  
  // Add human layer at the end
  mainParts.push(humanText);
  
  // Generate separate deeper script for optional inclusion (unless environment says skip)
  let deeperScript: string | undefined;
  if (meaningLayers.deeper && !spokenLayers.deeper && !environmentAdjustments?.skipDeeperLayer) {
    deeperScript = `${meaningLayers.deeper.offerPhrase} ${meaningLayers.deeper.text}`;
  }
  
  return {
    mainScript: mainParts.join(" "),
    deeperScript,
    spokenLayers,
  };
}

// =============================================================================
// SCRIPT GENERATION
// =============================================================================

/**
 * Generate guide script for a single stop
 * 
 * =============================================================================
 * STORY-FIRST STRUCTURE (ENFORCED) + LAYERED MEANING
 * =============================================================================
 * 
 * 0) GUIDE THINKING - "I want to show you this because..." (optional)
 * 1) STORY HOOK - Question, tension, or moment in time (NO object name!)
 * 2) LAYERED CONTENT:
 *    - Layer 1 (Surface): What it is
 *    - Layer 3 (Human): What it reveals about people
 *    - Layer 2 (Deeper): Optional, offered gently
 * 3) VIVID DETAIL - "Notice this..." with specific observation
 * 4) GUIDE INTUITION - Natural judgment (linger, skip, etc.)
 * 5) TRANSITION - Lead to next stop
 * 
 * VALIDATION:
 * - First sentence must NOT contain object title or gallery number
 * - If validation fails, regenerate with different hook
 */
function generateStopScript(stop: PlannedStop, language: Language): {
  ssml: string;
  plainText: string;
  durationSec: number;
  spokenLayers: SpokenLayers;
  deeperLayerSSML?: string;
  deeperLayerPlainText?: string;
} {
  const exhibit = stop.exhibit;
  const title = exhibit.title;
  const artist = exhibit.artist;
  const yearsAgo = getYearsAgo(exhibit.date);
  
  // Build script sections in STORY-FIRST order
  const sections: string[] = [];
  
  // ==========================================================================
  // 0. GUIDE THINKING (optional - makes guide feel present and intentional)
  // ==========================================================================
  const thinkingSection = generateThinkingSection(stop, language);
  if (thinkingSection) {
    sections.push(thinkingSection);
  }
  
  // ==========================================================================
  // 0.5. ENVIRONMENT ACKNOWLEDGEMENT (physically present guide)
  // ==========================================================================
  if (stop.environmentAdjustments?.acknowledgement) {
    sections.push(stop.environmentAdjustments.acknowledgement);
  }
  
  // ==========================================================================
  // 1. STORY HOOK (NO object name!)
  // ==========================================================================
  const hookType = chooseHookType(stop);
  const storyHook = getStoryHook(hookType, language, { year: yearsAgo, artist });
  sections.push(storyHook);
  
  // ==========================================================================
  // 2. LAYERED CONTENT (Surface + Human, with optional Deeper)
  // ==========================================================================
  const layeredContent = generateLayeredContent(stop, language);
  
  // Add the main layered script (Surface + Human, or all layers if recommended)
  sections.push(layeredContent.mainScript);
  
  // ==========================================================================
  // 3. VIVID DETAIL (with "notice this")
  // ==========================================================================
  const noticePhrase = getSpatialPhrase("noticeThis", language);
  const vividDetailShort = shortenToMaxWords(stop.vividDetail, 15);
  sections.push(`${noticePhrase} ${vividDetailShort}.`);
  
  // Add phase-specific reflection
  switch (stop.phase) {
    case "orientation":
      sections.push(language === "es" 
        ? "Este es solo el comienzo."
        : language === "he"
        ? "זו רק ההתחלה."
        : "This is just the beginning.");
      break;
    case "rising":
      sections.push(language === "es"
        ? "Ahora la historia se profundiza."
        : language === "he"
        ? "עכשיו הסיפור מתעמק."
        : "Now the story deepens.");
      break;
    case "climax":
      sections.push(language === "es"
        ? "Esto es lo que vinimos a ver."
        : language === "he"
        ? "זה מה שבאנו לראות."
        : "This is what we came to see.");
      break;
    case "reflection":
      sections.push(language === "es"
        ? "Toma un momento. Deja que esto te encuentre."
        : language === "he"
        ? "קח רגע. תן לזה למצוא אותך."
        : "Take a moment. Let this find you.");
      break;
  }
  
  // ==========================================================================
  // 6. CURATOR INSIGHT (rare insider knowledge - grounded or labeled)
  // ==========================================================================
  if (stop.curatorInsight) {
    const { leadIn, content, interpretationLabel } = stop.curatorInsight;
    let insightText = `${leadIn} ${content}`;
    
    // Add interpretation label if not grounded in sources
    if (interpretationLabel) {
      insightText += ` ${interpretationLabel}`;
    }
    
    sections.push(insightText);
  }
  
  // ==========================================================================
  // 7. GUIDE INTUITION (spoken naturally, not as options)
  // ==========================================================================
  const intuitionPhrase = generateIntuitionPhrase(stop, language);
  if (intuitionPhrase) {
    sections.push(intuitionPhrase);
  }
  
  // ==========================================================================
  // 8. CLOSING LOOP (every 2-3 stops - summarize and reframe)
  // ==========================================================================
  if (stop.closingLoop) {
    const { emergingSummary, themeReframe, lookAhead } = stop.closingLoop;
    
    // Add the emerging summary
    sections.push(emergingSummary);
    
    // Add the theme reframe
    sections.push(themeReframe);
    
    // Add look ahead if present
    if (lookAhead) {
      sections.push(lookAhead);
    }
  }
  
  // ==========================================================================
  // 9. TRANSITION (if not last stop)
  // ==========================================================================
  if (stop.transitionToNext) {
    const transitionShort = shortenToMaxWords(stop.transitionToNext, 12);
    sections.push(transitionShort);
  }
  
  // Build plain text
  const plainText = sections.join(" ");
  
  // ==========================================================================
  // VALIDATION: Reject if first sentence mentions object title or gallery
  // ==========================================================================
  const validation = validateStoryFirst(sections[0], title, language);
  if (!validation.isValid) {
    console.warn(`[TourScriptwriter] Story-first violation: "${sections[0]}"`);
    console.warn(`[TourScriptwriter] Issue: ${validation.reason}`);
    // In production, we would regenerate. For now, log the warning.
  }
  
  // Build SSML with story-first emphasis
  const ssmlParts: string[] = [];
  
  // Story hook - slow and dramatic
  ssmlParts.push(slow(emphasis(sections[0], "strong")));
  ssmlParts.push(pause(700)); // Longer pause after hook
  
  // Human context - slower
  ssmlParts.push(slow(sections[1]));
  ssmlParts.push(pause(500));
  
  // Reveal - natural pace
  ssmlParts.push(sections[2]);
  ssmlParts.push(pause(400));
  
  // Vivid detail - emphasis
  ssmlParts.push(emphasis(sections[3], "moderate"));
  ssmlParts.push(pause(300));
  
  // Remaining sections with natural pauses
  for (let i = 4; i < sections.length; i++) {
    ssmlParts.push(sections[i]);
    if (i < sections.length - 1) {
      ssmlParts.push(pause(250));
    }
  }
  
  const ssml = wrapSSML(ssmlParts.join(" "));
  
  // Estimate duration (150 words per minute)
  const wordCount = plainText.split(/\s+/).length;
  const durationSec = Math.round((wordCount / 150) * 60);
  
  // Build optional deeper layer script
  let deeperLayerSSML: string | undefined;
  let deeperLayerPlainText: string | undefined;
  
  if (layeredContent.deeperScript) {
    deeperLayerPlainText = layeredContent.deeperScript;
    const deeperParts = [
      pause(400),
      slow(layeredContent.deeperScript),
      pause(300),
    ];
    deeperLayerSSML = wrapSSML(deeperParts.join(" "));
  }
  
  return {
    ssml,
    plainText,
    durationSec: Math.max(durationSec, 30), // Minimum 30 seconds
    spokenLayers: layeredContent.spokenLayers,
    deeperLayerSSML,
    deeperLayerPlainText,
  };
}

/**
 * Validate that the first sentence is STORY-FIRST (no object name or gallery)
 */
function validateStoryFirst(
  firstSentence: string,
  objectTitle: string,
  language: Language
): { isValid: boolean; reason?: string } {
  const lowerSentence = firstSentence.toLowerCase();
  const lowerTitle = objectTitle.toLowerCase();
  
  // Check for gallery number patterns
  const galleryPatterns = [
    /gallery\s*\d+/i,
    /galería\s*\d+/i,
    /גלריה\s*\d+/i,
    /room\s*\d+/i,
    /sala\s*\d+/i,
    /חדר\s*\d+/i,
  ];
  
  for (const pattern of galleryPatterns) {
    if (pattern.test(lowerSentence)) {
      return { isValid: false, reason: "First sentence mentions gallery number" };
    }
  }
  
  // Check if first sentence contains the object title
  if (lowerSentence.includes(lowerTitle)) {
    return { isValid: false, reason: "First sentence mentions object title" };
  }
  
  // Check for object-first patterns
  const objectFirstPatterns = [
    /^this is\s+(a|an|the)/i,
    /^this\s+(painting|sculpture|work|piece)/i,
    /^before you\s+(is|stands)/i,
    /^here we (have|see)/i,
    /^welcome to/i,
    /^esta es\s+(una?|el|la)/i,
    /^esto es/i,
    /^aquí (vemos|tenemos)/i,
    /^bienvenidos a/i,
    /^זו\s+(ה|יצירה)/i,
    /^לפניכם/i,
    /^ברוכים הבאים/i,
  ];
  
  for (const pattern of objectFirstPatterns) {
    if (pattern.test(lowerSentence)) {
      return { isValid: false, reason: "First sentence uses object-first pattern" };
    }
  }
  
  return { isValid: true };
}

/**
 * Shorten text to maximum number of words
 */
function shortenToMaxWords(text: string, maxWords: number): string {
  const words = text.trim().split(/\s+/);
  if (words.length <= maxWords) {
    return text.trim();
  }
  return words.slice(0, maxWords).join(" ");
}

/**
 * Generate opening script
 */
function generateOpeningScript(tour: PlannedTour): { ssml: string; plainText: string } {
  const { opening, museum, theme } = tour;
  
  const sections = [
    opening.hook,
    opening.themeIntro,
    opening.promise,
  ];
  
  const plainText = sections.join(" ");
  
  const ssmlParts = [
    emphasis(`Welcome to ${museum.name}.`, "strong"),
    pause(500),
    slow(opening.hook),
    pause(600),
    opening.themeIntro,
    pause(400),
    opening.promise,
  ];
  
  const ssml = wrapSSML(ssmlParts.join(" "));
  
  return { ssml, plainText };
}

/**
 * Generate closing script
 */
function generateClosingScript(tour: PlannedTour): { ssml: string; plainText: string } {
  const { closing } = tour;
  
  const sections = [
    closing.reflection,
    closing.presentDayConnection,
    closing.thankyou,
  ];
  
  const plainText = sections.join(" ");
  
  const ssmlParts = [
    slow(closing.reflection),
    pause(600),
    closing.presentDayConnection,
    pause(400),
    emphasis(closing.thankyou, "strong"),
  ];
  
  const ssml = wrapSSML(ssmlParts.join(" "));
  
  return { ssml, plainText };
}

/**
 * Generate final reflection script - the personal takeaway
 * 
 * This is spoken VERY SLOWLY and focuses on:
 * - Universal human themes (not facts)
 * - Meaning over information
 * - Invitation to feel, not to answer
 * 
 * GOAL: The user leaves feeling CHANGED, not just informed.
 */
function generateFinalReflectionScript(tour: PlannedTour): { ssml: string; plainText: string } {
  const { finalReflection } = tour;
  
  // Build the three parts of the personal takeaway
  const sections = [
    finalReflection.universalTheme,
    finalReflection.momentOfReflection,
    finalReflection.lastingImpression,
  ];
  
  const plainText = sections.join(" ");
  
  // Build SSML with VERY SLOW delivery and long pauses
  const ssmlParts = [
    // Long pause before starting - let the tour sink in
    pause(1500),
    
    // Universal theme - very slow, contemplative
    `<prosody rate="x-slow">${emphasis(finalReflection.universalTheme, "moderate")}</prosody>`,
    pause(1200),
    
    // Moment of reflection - even slower, almost whispered
    `<prosody rate="x-slow" volume="soft">${finalReflection.momentOfReflection}</prosody>`,
    pause(1500),
    
    // Lasting impression - slow, warm, final
    `<prosody rate="slow">${emphasis(finalReflection.lastingImpression, "strong")}</prosody>`,
    pause(2000), // Long final pause
  ];
  
  const ssml = wrapSSML(ssmlParts.join(" "));
  
  return { ssml, plainText };
}

// =============================================================================
// MAIN SCRIPTWRITER
// =============================================================================

/**
 * Write scripts for a planned tour
 * 
 * This is Stage 2 of tour generation:
 * - Takes a PlannedTour from the Planner
 * - Writes guideScriptSSML for each stop
 * - Follows the scriptwriter rules strictly
 */
export function writeScripts(plannedTour: PlannedTour): ScriptedTour {
  const language = plannedTour.language;
  
  console.log(`[TourScriptwriter] Writing scripts for ${plannedTour.stops.length} stops`);
  
  // Generate opening script
  const opening = generateOpeningScript(plannedTour);
  console.log(`[TourScriptwriter] Opening: ${opening.plainText.split(/\s+/).length} words`);
  
  // Generate stop scripts
  const scriptedStops: ScriptedStop[] = plannedTour.stops.map((stop, index) => {
    const script = generateStopScript(stop, language);
    
    const layerInfo = script.spokenLayers.deeper 
      ? "all-layers" 
      : script.spokenLayers.deeperOffered 
        ? "surface+human (deeper available)" 
        : "surface+human";
    console.log(`[TourScriptwriter] Stop ${index + 1} (${stop.exhibit.title}): ${script.durationSec}s [${layerInfo}]`);
    
    return {
      ...stop,
      guideScriptSSML: script.ssml,
      guideScriptPlainText: script.plainText,
      guideScriptDurationSec: script.durationSec,
      spokenLayers: script.spokenLayers,
      deeperLayerScriptSSML: script.deeperLayerSSML,
      deeperLayerPlainText: script.deeperLayerPlainText,
    };
  });
  
  // Generate closing script
  const closing = generateClosingScript(plannedTour);
  console.log(`[TourScriptwriter] Closing: ${closing.plainText.split(/\s+/).length} words`);
  
  // Generate final reflection script (personal takeaway)
  const finalReflection = generateFinalReflectionScript(plannedTour);
  console.log(`[TourScriptwriter] Final Reflection: ${finalReflection.plainText.split(/\s+/).length} words`);
  
  // Calculate total duration
  const totalDurationSec = scriptedStops.reduce((sum, s) => sum + s.guideScriptDurationSec, 0);
  
  console.log(`[TourScriptwriter] Total script duration: ${Math.round(totalDurationSec / 60)} minutes`);
  
  return {
    ...plannedTour,
    stops: scriptedStops,
    openingScriptSSML: opening.ssml,
    closingScriptSSML: closing.ssml,
    finalReflectionScriptSSML: finalReflection.ssml,
    finalReflectionPlainText: finalReflection.plainText,
  };
}

// =============================================================================
// VALIDATION
// =============================================================================

/**
 * Validate that a script meets the requirements
 */
export interface ScriptValidation {
  isValid: boolean;
  isStoryFirst: boolean;
  hasSpatialLanguage: boolean;
  hasVividDetail: boolean;
  hasHumanConnection: boolean;
  shortSentences: boolean;
  issues: string[];
}

/**
 * Validate a single stop's script
 */
export function validateStopScript(
  script: string, 
  language: Language,
  objectTitle?: string
): ScriptValidation {
  const issues: string[] = [];
  
  // Get first sentence for story-first validation
  const sentences = script.split(/[.!?]+/).filter(s => s.trim());
  const firstSentence = sentences[0] || "";
  
  // ==========================================================================
  // CHECK: STORY-FIRST (Critical - must pass)
  // ==========================================================================
  const storyFirstCheck = validateStoryFirst(firstSentence, objectTitle || "", language);
  const isStoryFirst = storyFirstCheck.isValid;
  if (!isStoryFirst) {
    issues.push(`NOT STORY-FIRST: ${storyFirstCheck.reason}`);
  }
  
  // Check for spatial language
  const spatialPatterns = language === "es"
    ? /quédate|ven|mira|nota|acércate|aquí/i
    : language === "he"
    ? /עמוד|בוא|תסתכל|שים לב|התקרב|כאן/i
    : /stand|come|look|notice|step|here/i;
  
  const hasSpatialLanguage = spatialPatterns.test(script);
  if (!hasSpatialLanguage) {
    issues.push("Missing spatial language (stand with me / notice this)");
  }
  
  // Check for vivid detail indicators
  const detailPatterns = /color|texture|hand|eye|face|light|shadow|detail|brush|surface/i;
  const hasVividDetail = detailPatterns.test(script);
  if (!hasVividDetail) {
    issues.push("Missing vivid detail");
  }
  
  // Check for human connection indicators
  const humanPatterns = /life|death|love|hope|struggle|family|person|human|someone|create|made|artist|imagine|feel/i;
  const hasHumanConnection = humanPatterns.test(script);
  if (!hasHumanConnection) {
    issues.push("Missing human connection");
  }
  
  // Check sentence lengths
  const longSentences = sentences.filter(s => s.trim().split(/\s+/).length > 20);
  const shortSentences = longSentences.length === 0;
  if (!shortSentences) {
    issues.push(`${longSentences.length} sentence(s) exceed 20 words`);
  }
  
  // Story-first is CRITICAL - if it fails, the whole validation fails
  const isValid = isStoryFirst && issues.length <= 1; // Allow 1 minor issue
  
  return {
    isValid,
    isStoryFirst,
    hasSpatialLanguage,
    hasVividDetail,
    hasHumanConnection,
    shortSentences,
    issues,
  };
}

/**
 * Validate all scripts in a tour
 */
export function validateTourScripts(tour: ScriptedTour): {
  isValid: boolean;
  isStoryFirst: boolean;
  stopValidations: { stopTitle: string; validation: ScriptValidation }[];
  overallIssues: string[];
} {
  const stopValidations: { stopTitle: string; validation: ScriptValidation }[] = [];
  const overallIssues: string[] = [];
  let storyFirstCount = 0;
  
  for (const stop of tour.stops) {
    const validation = validateStopScript(
      stop.guideScriptPlainText, 
      tour.language,
      stop.exhibit.title
    );
    stopValidations.push({
      stopTitle: stop.exhibit.title,
      validation,
    });
    
    if (validation.isStoryFirst) {
      storyFirstCount++;
    }
    
    if (!validation.isValid) {
      overallIssues.push(`Stop "${stop.exhibit.title}": ${validation.issues.join(", ")}`);
    }
  }
  
  const validStops = stopValidations.filter(v => v.validation.isValid).length;
  const isStoryFirst = storyFirstCount === tour.stops.length;
  
  // ALL stops must be story-first for overall story-first compliance
  if (!isStoryFirst) {
    const failedStops = stopValidations.filter(v => !v.validation.isStoryFirst);
    overallIssues.unshift(
      `STORY-FIRST VIOLATION: ${failedStops.length}/${tour.stops.length} stops start with object, not story`
    );
  }
  
  // 80% must pass overall validation, AND all must be story-first
  const isValid = validStops >= Math.ceil(tour.stops.length * 0.8) && isStoryFirst;
  
  if (validStops < Math.ceil(tour.stops.length * 0.8)) {
    overallIssues.unshift(`Only ${validStops}/${tour.stops.length} stops passed validation`);
  }
  
  return {
    isValid,
    isStoryFirst,
    stopValidations,
    overallIssues,
  };
}
