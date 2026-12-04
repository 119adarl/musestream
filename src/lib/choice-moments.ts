/**
 * Choice Moments System
 * Offers occasional meaningful forks in the tour
 * Limited to 1-2 per tour to avoid decision fatigue
 */

import type { Language, FullLanguageRecord } from "./i18n/languages";
import { langRecord, getLocalizedTemplate } from "./i18n/languages";

/**
 * Types of choices visitors can make
 */
export type ChoiceType =
  | "path"           // Which direction to explore
  | "depth"          // Go deeper or keep moving
  | "mood"           // Emotional preference
  | "theme"          // Thematic interest
  | "pace"           // How fast to go
  | "style";         // Artistic style preference

/**
 * A single choice option
 */
export interface ChoiceOption {
  id: string;
  label: string;
  description: string;
  /** Icon/emoji for visual */
  icon: string;
  /** What this choice affects */
  effect: "route" | "content" | "pace" | "mood";
  /** Estimated time for this path (e.g. "2 min deeper") */
  timeEstimate?: string;
  /** Estimated additional minutes this choice adds/removes */
  timeImpactMinutes?: number;
}

/**
 * Alternate stop path — pre-planned stops that replace the default
 * route when a specific choice is made. The planner generates both
 * paths but only scripts the chosen one.
 */
export interface BranchPath {
  /** The choice option ID that triggers this branch */
  triggerOptionId: string;
  /** Stop indices in the main tour to replace (e.g. [3, 4, 5]) */
  replacesStopIndices: number[];
  /** Alternate exhibit IDs to use instead */
  alternateExhibitIds: string[];
  /** Number of stops this branch affects */
  affectedStopCount: number;
}

/**
 * A choice moment in the tour
 */
export interface ChoiceMoment {
  id: string;
  type: ChoiceType;
  /** The question posed */
  prompt: string;
  /** Spoken introduction — conversational, not formal */
  spokenIntro: string;
  /** The options */
  options: [ChoiceOption, ChoiceOption];
  /** Which stop to show this at (as fraction of tour) */
  idealPosition: number;
  /**
   * Branch paths — pre-planned alternate routes for each option.
   * When present, the choice ACTUALLY changes the next 2-3 stops.
   */
  branches?: [BranchPath, BranchPath];
}

/**
 * State for tracking choice moments
 */
export interface ChoiceState {
  /** How many choices offered so far */
  choicesOffered: number;
  /** Maximum choices per tour */
  maxChoices: number;
  /** Choices made (id -> selected option id) */
  choicesMade: Record<string, string>;
  /** Stop indices where choices were offered */
  choiceStops: number[];
}

/**
 * Create initial choice state
 */
export function createInitialChoiceState(maxChoices: number = 2): ChoiceState {
  return {
    choicesOffered: 0,
    maxChoices,
    choicesMade: {},
    choiceStops: [],
  };
}

/**
 * Pre-defined choice moments by type
 */
const CHOICE_TEMPLATES: FullLanguageRecord<Record<ChoiceType, ChoiceMoment[]>> = langRecord({
  en: {
    path: [
      {
        id: "art-vs-history",
        type: "path",
        prompt: "Which path speaks to you?",
        spokenIntro: "Here's a little fork in our tour. We can go two ways from here...",
        options: [
          {
            id: "art",
            label: "Follow the art",
            description: "Colors, brushstrokes, beauty",
            icon: "🎨",
            effect: "route",
          },
          {
            id: "history",
            label: "Follow the stories",
            description: "Context, drama, meaning",
            icon: "📜",
            effect: "route",
          },
        ],
        idealPosition: 0.3,
      },
      {
        id: "famous-vs-hidden",
        type: "path",
        prompt: "What are you in the mood for?",
        spokenIntro: "I have two paths to offer you...",
        options: [
          {
            id: "famous",
            label: "The famous ones",
            description: "The pieces everyone talks about",
            icon: "⭐",
            effect: "route",
          },
          {
            id: "hidden",
            label: "Hidden gems",
            description: "What the locals love",
            icon: "💎",
            effect: "route",
          },
        ],
        idealPosition: 0.25,
      },
    ],
    depth: [
      {
        id: "deep-vs-broad",
        type: "depth",
        prompt: "How should we continue?",
        spokenIntro: "Quick question for you...",
        options: [
          {
            id: "deep",
            label: "Go deeper here",
            description: "Spend more time, learn more",
            icon: "🔍",
            effect: "content",
          },
          {
            id: "broad",
            label: "See more pieces",
            description: "Keep exploring",
            icon: "🗺️",
            effect: "pace",
          },
        ],
        idealPosition: 0.5,
      },
    ],
    mood: [
      {
        id: "contemplative-vs-lively",
        type: "mood",
        prompt: "What kind of energy are you feeling?",
        spokenIntro: "Let me ask you something...",
        options: [
          {
            id: "contemplative",
            label: "Something peaceful",
            description: "Quiet, meditative pieces",
            icon: "🌙",
            effect: "mood",
          },
          {
            id: "lively",
            label: "Something vibrant",
            description: "Bold, energetic works",
            icon: "☀️",
            effect: "mood",
          },
        ],
        idealPosition: 0.4,
      },
    ],
    theme: [
      {
        id: "nature-vs-humanity",
        type: "theme",
        prompt: "Which theme draws you in?",
        spokenIntro: "We have a choice ahead...",
        options: [
          {
            id: "nature",
            label: "Nature & landscapes",
            description: "The natural world captured",
            icon: "🌿",
            effect: "route",
          },
          {
            id: "humanity",
            label: "People & portraits",
            description: "The human experience",
            icon: "👤",
            effect: "route",
          },
        ],
        idealPosition: 0.35,
      },
    ],
    pace: [
      {
        id: "fast-vs-slow",
        type: "pace",
        prompt: "How are you feeling about time?",
        spokenIntro: "I want to check in with you...",
        options: [
          {
            id: "fast",
            label: "Let's pick up the pace",
            description: "Cover more ground",
            icon: "⚡",
            effect: "pace",
          },
          {
            id: "slow",
            label: "Take our time",
            description: "No rush at all",
            icon: "🐢",
            effect: "pace",
          },
        ],
        idealPosition: 0.6,
      },
    ],
    style: [
      {
        id: "classic-vs-modern",
        type: "style",
        prompt: "What style resonates with you?",
        spokenIntro: "Here's a choice I love offering...",
        options: [
          {
            id: "classic",
            label: "Classical beauty",
            description: "Traditional, timeless works",
            icon: "🏛️",
            effect: "route",
          },
          {
            id: "modern",
            label: "Modern vision",
            description: "Bold, contemporary pieces",
            icon: "🎭",
            effect: "route",
          },
        ],
        idealPosition: 0.3,
      },
      {
        id: "history-vs-surprise",
        type: "style",
        prompt: "What sounds better?",
        spokenIntro: "We can go deeper into the history, or I can show you something surprising nearby.",
        options: [
          {
            id: "history-deep",
            label: "History",
            description: "Dive into the backstory",
            icon: "📖",
            effect: "content",
            timeEstimate: "2 min deeper",
            timeImpactMinutes: 2,
          },
          {
            id: "surprise-nearby",
            label: "Surprise",
            description: "Something unexpected",
            icon: "✨",
            effect: "route",
            timeEstimate: "3 min surprise",
            timeImpactMinutes: 3,
          },
        ],
        idealPosition: 0.35,
      },
      {
        id: "controversy-vs-light",
        type: "style",
        prompt: "Your call.",
        spokenIntro: "Do you want to know the controversy around this piece, or should we keep it light?",
        options: [
          {
            id: "controversy",
            label: "Tell me",
            description: "The real story, unfiltered",
            icon: "🔥",
            effect: "content",
            timeEstimate: "2 min",
            timeImpactMinutes: 2,
          },
          {
            id: "keep-light",
            label: "Keep it light",
            description: "Just the beauty today",
            icon: "🌸",
            effect: "mood",
            timeEstimate: "1 min",
            timeImpactMinutes: 0,
          },
        ],
        idealPosition: 0.5,
      },
      {
        id: "intense-vs-peaceful",
        type: "style",
        prompt: "Your call.",
        spokenIntro: "There are two incredible pieces nearby. One is violent and intense. The other is peaceful.",
        options: [
          {
            id: "intense",
            label: "Intense",
            description: "Raw, powerful, unflinching",
            icon: "⚡",
            effect: "route",
            timeEstimate: "3 min",
            timeImpactMinutes: 3,
          },
          {
            id: "peaceful",
            label: "Peaceful",
            description: "Calm, contemplative, beautiful",
            icon: "🕊️",
            effect: "route",
            timeEstimate: "3 min",
            timeImpactMinutes: 3,
          },
        ],
        idealPosition: 0.6,
      },
    ],
  },
  es: {
    path: [
      {
        id: "art-vs-history",
        type: "path",
        prompt: "¿Qué camino te habla?",
        spokenIntro: "Aquí hay una pequeña bifurcación en nuestro tour...",
        options: [
          {
            id: "art",
            label: "Seguir el arte",
            description: "Colores, pinceladas, belleza",
            icon: "🎨",
            effect: "route",
          },
          {
            id: "history",
            label: "Seguir las historias",
            description: "Contexto, drama, significado",
            icon: "📜",
            effect: "route",
          },
        ],
        idealPosition: 0.3,
      },
    ],
    depth: [
      {
        id: "deep-vs-broad",
        type: "depth",
        prompt: "¿Cómo continuamos?",
        spokenIntro: "Una pregunta rápida...",
        options: [
          {
            id: "deep",
            label: "Profundizar aquí",
            description: "Más tiempo, más aprendizaje",
            icon: "🔍",
            effect: "content",
          },
          {
            id: "broad",
            label: "Ver más piezas",
            description: "Seguir explorando",
            icon: "🗺️",
            effect: "pace",
          },
        ],
        idealPosition: 0.5,
      },
    ],
    mood: [
      {
        id: "contemplative-vs-lively",
        type: "mood",
        prompt: "¿Qué tipo de energía sientes?",
        spokenIntro: "Déjame preguntarte algo...",
        options: [
          {
            id: "contemplative",
            label: "Algo tranquilo",
            description: "Piezas quietas, meditativas",
            icon: "🌙",
            effect: "mood",
          },
          {
            id: "lively",
            label: "Algo vibrante",
            description: "Obras audaces, enérgicas",
            icon: "☀️",
            effect: "mood",
          },
        ],
        idealPosition: 0.4,
      },
    ],
    theme: [],
    pace: [],
    style: [],
  },
  he: {
    path: [
      {
        id: "art-vs-history",
        type: "path",
        prompt: "איזה נתיב מדבר אליכם?",
        spokenIntro: "הנה צומת קטנה בסיור שלנו...",
        options: [
          {
            id: "art",
            label: "לעקוב אחרי האמנות",
            description: "צבעים, משיחות מכחול, יופי",
            icon: "🎨",
            effect: "route",
          },
          {
            id: "history",
            label: "לעקוב אחרי הסיפורים",
            description: "הקשר, דרמה, משמעות",
            icon: "📜",
            effect: "route",
          },
        ],
        idealPosition: 0.3,
      },
    ],
    depth: [
      {
        id: "deep-vs-broad",
        type: "depth",
        prompt: "איך נמשיך?",
        spokenIntro: "שאלה מהירה בשבילכם...",
        options: [
          {
            id: "deep",
            label: "להעמיק כאן",
            description: "יותר זמן, יותר ללמוד",
            icon: "🔍",
            effect: "content",
          },
          {
            id: "broad",
            label: "לראות עוד יצירות",
            description: "להמשיך לחקור",
            icon: "🗺️",
            effect: "pace",
          },
        ],
        idealPosition: 0.5,
      },
    ],
    mood: [
      {
        id: "contemplative-vs-lively",
        type: "mood",
        prompt: "איזה סוג אנרגיה אתם מרגישים?",
        spokenIntro: "תנו לי לשאול אתכם משהו...",
        options: [
          {
            id: "contemplative",
            label: "משהו שקט",
            description: "יצירות רגועות, מדיטטיביות",
            icon: "🌙",
            effect: "mood",
          },
          {
            id: "lively",
            label: "משהו תוסס",
            description: "עבודות נועזות, אנרגטיות",
            icon: "☀️",
            effect: "mood",
          },
        ],
        idealPosition: 0.4,
      },
    ],
    theme: [],
    pace: [],
    style: [],
  },
});

/**
 * Acknowledgment phrases after a choice is made
 */
const CHOICE_ACKNOWLEDGMENTS: Record<string, Record<string, string[]>> = langRecord<Record<string, string[]>>({
  en: {
    art: ["Great choice. Let's follow the beauty.", "Art it is. This way..."],
    history: ["Stories it is. I love this path.", "Let's dive into the drama..."],
    famous: ["The classics! Can't go wrong there.", "The greatest hits. Good choice."],
    hidden: ["Ooh, adventurous. I like it.", "These are some of my favorites..."],
    deep: ["Let's really dig in here.", "More depth coming right up."],
    broad: ["Got it, let's keep moving.", "Onward to more discoveries."],
    contemplative: ["Something peaceful. I understand.", "Let's find some quiet beauty."],
    lively: ["Energy! I love it.", "Let's find something that pops."],
    nature: ["Nature it is. Beautiful choices ahead.", "The natural world awaits."],
    humanity: ["People and stories. Rich territory.", "Let's explore humanity."],
    fast: ["Picking up the pace. Hold on!", "Let's cover some ground."],
    slow: ["Taking it easy. No rush at all.", "Nice and easy. I like it."],
    classic: ["Timeless choices. Can't beat the classics.", "Traditional beauty ahead."],
    modern: ["Modern vision. Bold choice!", "Contemporary territory. Exciting."],
  },
  es: {
    art: ["Buena elección. Sigamos la belleza.", "Arte entonces. Por aquí..."],
    history: ["Historias entonces. Me encanta este camino.", "Vamos a sumergirnos..."],
    famous: ["¡Los clásicos! No puedes equivocarte.", "Los grandes éxitos."],
    hidden: ["Ooh, aventurero. Me gusta.", "Estos son algunos de mis favoritos..."],
    deep: ["Profundicemos aquí.", "Más profundidad en camino."],
    broad: ["Entendido, sigamos adelante.", "Hacia más descubrimientos."],
    contemplative: ["Algo tranquilo. Entiendo.", "Busquemos belleza serena."],
    lively: ["¡Energía! Me encanta.", "Busquemos algo que destaque."],
  },
  he: {
    art: ["בחירה מעולה. בואו נעקוב אחרי היופי.", "אמנות אז. לכאן..."],
    history: ["סיפורים אז. אני אוהב את הדרך הזו.", "בואו נצלול לדרמה..."],
    famous: ["הקלאסיקות! אי אפשר לטעות.", "הלהיטים הגדולים. בחירה טובה."],
    hidden: ["אוו, הרפתקני. אני אוהב את זה.", "אלה כמה מהאהובים עליי..."],
    deep: ["בואו באמת נעמיק כאן.", "עוד עומק בדרך."],
    broad: ["הבנתי, בואו נמשיך.", "קדימה לעוד גילויים."],
    contemplative: ["משהו שקט. אני מבין.", "בואו נמצא יופי רגוע."],
    lively: ["אנרגיה! אני אוהב את זה.", "בואו נמצא משהו שבולט."],
  },
});

/**
 * Get available choices for a tour
 */
export function getAvailableChoices(
  language: Language,
  tourLength: number,
  tourVibe: "highlights" | "deep" | "chill" = "highlights"
): ChoiceMoment[] {
  const choices: ChoiceMoment[] = [];
  const templates = CHOICE_TEMPLATES[language];
  
  // Select appropriate choices based on tour vibe
  if (tourVibe === "highlights") {
    // Offer path or style choice
    if (templates.path.length > 0) {
      choices.push(templates.path[Math.floor(Math.random() * templates.path.length)]);
    }
  } else if (tourVibe === "deep") {
    // Offer depth or theme choice
    if (templates.depth.length > 0) {
      choices.push(templates.depth[0]);
    }
    if (templates.theme.length > 0) {
      choices.push(templates.theme[0]);
    }
  } else {
    // Chill - offer mood or pace choice
    if (templates.mood.length > 0) {
      choices.push(templates.mood[0]);
    }
    if (templates.pace.length > 0) {
      choices.push(templates.pace[0]);
    }
  }
  
  // Add a fallback if we don't have choices
  if (choices.length === 0 && templates.path.length > 0) {
    choices.push(templates.path[0]);
  }
  
  return choices;
}

/**
 * Should we offer a choice at this stop?
 */
export function shouldOfferChoice(
  state: ChoiceState,
  stopIndex: number,
  totalStops: number,
  availableChoices: ChoiceMoment[]
): ChoiceMoment | null {
  // Already hit max choices
  if (state.choicesOffered >= state.maxChoices) {
    return null;
  }
  
  // Don't offer on first or last 2 stops
  if (stopIndex < 2 || stopIndex >= totalStops - 2) {
    return null;
  }
  
  // Don't offer too close to previous choice
  if (state.choiceStops.length > 0) {
    const lastChoiceStop = state.choiceStops[state.choiceStops.length - 1];
    if (stopIndex - lastChoiceStop < 3) {
      return null;
    }
  }
  
  // Check if any choice aligns with current position
  const progress = stopIndex / totalStops;
  
  for (const choice of availableChoices) {
    // Skip if we've already offered this choice
    if (state.choicesMade[choice.id]) {
      continue;
    }
    
    // Check if we're near the ideal position for this choice
    const tolerance = 0.15; // 15% tolerance
    if (Math.abs(progress - choice.idealPosition) <= tolerance) {
      return choice;
    }
  }
  
  return null;
}

/**
 * Record a choice made
 */
export function recordChoice(
  state: ChoiceState,
  choiceMoment: ChoiceMoment,
  selectedOptionId: string,
  stopIndex: number
): ChoiceState {
  return {
    ...state,
    choicesOffered: state.choicesOffered + 1,
    choicesMade: {
      ...state.choicesMade,
      [choiceMoment.id]: selectedOptionId,
    },
    choiceStops: [...state.choiceStops, stopIndex],
  };
}

/**
 * Get acknowledgment for a choice
 */
export function getChoiceAcknowledgment(
  selectedOptionId: string,
  language: Language
): string {
  const acks = CHOICE_ACKNOWLEDGMENTS[language][selectedOptionId];
  if (acks && acks.length > 0) {
    return acks[Math.floor(Math.random() * acks.length)];
  }
  
  // Fallback
  const fallbacks: FullLanguageRecord<string> = langRecord({
    en: "Good choice. Let's go!",
    es: "Buena elección. ¡Vamos!",
    he: "בחירה טובה. קדימה!",
  });
  return fallbacks[language];
}

/**
 * Generate the spoken prompt for a choice
 */
export function generateChoicePrompt(
  choice: ChoiceMoment,
  language: Language
): string {
  const [optionA, optionB] = choice.options;
  
  const connectors: FullLanguageRecord<string> = langRecord({
    en: "or",
    es: "o",
    he: "או",
  });
  
  return `${choice.spokenIntro} ${optionA.label}... ${connectors[language]} ${optionB.label}. ${choice.prompt}`;
}

// =============================================================================
// BRANCHING LOGIC — Choices that ACTUALLY affect the next 2-3 stops
// =============================================================================

/**
 * Pre-plan alternate paths for a choice moment.
 * Called during tour planning to prepare both branches so the
 * chosen path can be activated instantly without re-planning.
 */
export function planBranches(
  choice: ChoiceMoment,
  currentStopIndex: number,
  totalStops: number,
  availableExhibitIds: string[],
): ChoiceMoment {
  const affectedCount = Math.min(3, totalStops - currentStopIndex - 1);
  if (affectedCount < 1) return choice;

  const replacesIndices = Array.from(
    { length: affectedCount },
    (_, k) => currentStopIndex + 1 + k,
  );

  const midpoint = Math.floor(availableExhibitIds.length / 2);

  const branchA: BranchPath = {
    triggerOptionId: choice.options[0].id,
    replacesStopIndices: replacesIndices,
    alternateExhibitIds: availableExhibitIds.slice(0, affectedCount),
    affectedStopCount: affectedCount,
  };

  const branchB: BranchPath = {
    triggerOptionId: choice.options[1].id,
    replacesStopIndices: replacesIndices,
    alternateExhibitIds: availableExhibitIds.slice(midpoint, midpoint + affectedCount),
    affectedStopCount: affectedCount,
  };

  return { ...choice, branches: [branchA, branchB] };
}

/**
 * Apply a branch after the visitor makes a choice.
 * Returns the exhibit IDs that should replace the affected stops.
 */
export function applyBranch(
  choice: ChoiceMoment,
  selectedOptionId: string,
): BranchPath | null {
  if (!choice.branches) return null;
  return choice.branches.find(b => b.triggerOptionId === selectedOptionId) ?? null;
}

/**
 * Get the effect of choices made on tour parameters
 */
export function getChoiceEffects(
  state: ChoiceState
): {
  preferDeep: boolean;
  preferFast: boolean;
  preferArt: boolean;
  preferHistory: boolean;
  preferFamous: boolean;
  mood: "contemplative" | "lively" | "neutral";
} {
  const effects = {
    preferDeep: false,
    preferFast: false,
    preferArt: false,
    preferHistory: false,
    preferFamous: false,
    mood: "neutral" as "contemplative" | "lively" | "neutral",
  };
  
  for (const [choiceId, optionId] of Object.entries(state.choicesMade)) {
    switch (optionId) {
      case "deep":
        effects.preferDeep = true;
        break;
      case "broad":
      case "fast":
        effects.preferFast = true;
        break;
      case "art":
        effects.preferArt = true;
        break;
      case "history":
        effects.preferHistory = true;
        break;
      case "famous":
        effects.preferFamous = true;
        break;
      case "contemplative":
        effects.mood = "contemplative";
        break;
      case "lively":
        effects.mood = "lively";
        break;
    }
  }
  
  return effects;
}
