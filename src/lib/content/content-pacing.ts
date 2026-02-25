/**
 * Content Pacing — Tour pacing rules, validation, and content adjustment.
 * Extracted from tour-content-generator.ts (ARCH-04).
 */

import type { Language, FullLanguageRecord } from "../i18n/languages";
import { langRecord, getLocalizedTemplate } from "../i18n/languages";
import type { GeneratedContent } from "./content-types";

// ============================================================================
// TOUR PACING SYSTEM
// ============================================================================

/**
 * Tour pacing phases - determines content depth and style
 */
export type TourPacingPhase = "early" | "middle" | "late";

/**
 * Content depth levels
 */
export type DepthLevel = "light" | "moderate" | "deep" | "reflective";

/**
 * Pacing configuration for each phase
 */
export interface PacingConfig {
  /** Maximum word count for main content */
  maxWords: number;
  /** Allowed depth level */
  depthLevel: DepthLevel;
  /** Include historical context */
  includeHistory: boolean;
  /** Include complex analysis */
  includeComplexAnalysis: boolean;
  /** Include callback to earlier stops */
  includeCallbacks: boolean;
  /** Include emotional/reflective content */
  includeReflection: boolean;
  /** Content style description */
  style: string;
}

/**
 * Pacing rules by phase
 */
export const PACING_RULES: Record<TourPacingPhase, PacingConfig> = {
  early: {
    maxWords: 80,
    depthLevel: "light",
    includeHistory: false,
    includeComplexAnalysis: false,
    includeCallbacks: false,
    includeReflection: false,
    style: "Short, accessible, inviting. Build comfort and trust.",
  },
  middle: {
    maxWords: 150,
    depthLevel: "deep",
    includeHistory: true,
    includeComplexAnalysis: true,
    includeCallbacks: true,
    includeReflection: false,
    style: "Deeper engagement, rich stories, detailed observations.",
  },
  late: {
    maxWords: 120,
    depthLevel: "reflective",
    includeHistory: false,
    includeComplexAnalysis: false,
    includeCallbacks: true,
    includeReflection: true,
    style: "Reflective, connective. Tie themes together.",
  },
};

/**
 * Determine the pacing phase based on stop position
 */
export function determinePacingPhase(stopIndex: number, totalStops: number): TourPacingPhase {
  if (totalStops <= 2) {
    // Very short tour: first is early, last is late
    return stopIndex === 0 ? "early" : "late";
  }
  
  if (totalStops <= 4) {
    // Short tour: first is early, last is late, rest is middle
    if (stopIndex === 0) return "early";
    if (stopIndex === totalStops - 1) return "late";
    return "middle";
  }
  
  // Standard tour: 25% early, 50% middle, 25% late
  const progress = stopIndex / (totalStops - 1);
  
  if (progress < 0.25) return "early";
  if (progress >= 0.75) return "late";
  return "middle";
}

/**
 * Get pacing configuration for a stop
 */
export function getPacingConfig(stopIndex: number, totalStops: number): PacingConfig {
  const phase = determinePacingPhase(stopIndex, totalStops);
  return PACING_RULES[phase];
}

/**
 * Validate that content follows pacing rules for its phase
 * Returns validation result with specific violations
 */
export interface PacingValidationResult {
  isValid: boolean;
  phase: TourPacingPhase;
  violations: string[];
  warnings: string[];
}

export function validateStopPacing(
  content: Partial<GeneratedContent>,
  stopIndex: number,
  totalStops: number
): PacingValidationResult {
  const phase = determinePacingPhase(stopIndex, totalStops);
  const config = PACING_RULES[phase];
  const violations: string[] = [];
  const warnings: string[] = [];
  
  // Count words in main content
  const mainContent = [
    content.hook || "",
    content.context || "",
    content.details || "",
  ].join(" ");
  const wordCount = mainContent.split(/\s+/).filter(w => w.length > 0).length;
  
  // Check word count
  if (wordCount > config.maxWords * 1.5) {
    violations.push(
      `${phase.toUpperCase()} phase: Content too long (${wordCount} words, max ${config.maxWords}). ` +
      `Early stops must be short and inviting.`
    );
  } else if (wordCount > config.maxWords) {
    warnings.push(
      `${phase.toUpperCase()} phase: Content slightly long (${wordCount} words, target ${config.maxWords}).`
    );
  }
  
  // Check for heavy info in early phase
  if (phase === "early") {
    // Check for complex historical references
    const hasHeavyHistory = /\b(century|historical|era|period|movement|influenced|revolutionary|unprecedented)\b/i.test(mainContent);
    if (hasHeavyHistory && mainContent.length > 300) {
      violations.push(
        "EARLY phase violation: Heavy historical context in early stop. " +
        "Early stops must be accessible and inviting, not encyclopedic."
      );
    }
    
    // Check for complex art terms
    const hasComplexTerms = /\b(chiaroscuro|sfumato|impasto|tenebrism|contrapposto|iconography|provenance)\b/i.test(mainContent);
    if (hasComplexTerms) {
      warnings.push(
        "EARLY phase warning: Complex art terminology in early stop. " +
        "Consider simpler language to build visitor comfort."
      );
    }
  }
  
  // Check for missing reflection in late phase
  if (phase === "late") {
    const hasReflection = /\b(journey|together|we've seen|looking back|connects|bigger picture|full circle)\b/i.test(mainContent);
    if (!hasReflection) {
      warnings.push(
        "LATE phase warning: Missing reflective/connective language. " +
        "Late stops should tie themes together and reflect on the journey."
      );
    }
  }
  
  return {
    isValid: violations.length === 0,
    phase,
    violations,
    warnings,
  };
}

/**
 * Validate entire tour pacing
 * Rejects tours that violate pacing principles
 */
export interface TourPacingValidationResult {
  isValid: boolean;
  violations: string[];
  warnings: string[];
  phaseBreakdown: { early: number; middle: number; late: number };
}

export function validateTourPacing(
  stops: Array<{ content: Partial<GeneratedContent>; stopIndex: number }>,
  totalStops: number
): TourPacingValidationResult {
  const violations: string[] = [];
  const warnings: string[] = [];
  const phaseBreakdown = { early: 0, middle: 0, late: 0 };
  
  // Track depth levels across the tour
  const depthByPhase: Record<TourPacingPhase, number[]> = {
    early: [],
    middle: [],
    late: [],
  };
  
  for (const stop of stops) {
    const validation = validateStopPacing(stop.content, stop.stopIndex, totalStops);
    const phase = validation.phase;
    phaseBreakdown[phase]++;
    
    // Collect violations and warnings
    violations.push(...validation.violations);
    warnings.push(...validation.warnings);
    
    // Track content depth (word count as proxy)
    const wordCount = [
      stop.content.hook || "",
      stop.content.context || "",
      stop.content.details || "",
      stop.content.story || "",
    ].join(" ").split(/\s+/).filter(w => w.length > 0).length;
    
    depthByPhase[phase].push(wordCount);
  }
  
  // Check for "same depth throughout" violation
  const avgEarly = depthByPhase.early.length > 0 
    ? depthByPhase.early.reduce((a, b) => a + b, 0) / depthByPhase.early.length 
    : 0;
  const avgMiddle = depthByPhase.middle.length > 0 
    ? depthByPhase.middle.reduce((a, b) => a + b, 0) / depthByPhase.middle.length 
    : 0;
  const avgLate = depthByPhase.late.length > 0 
    ? depthByPhase.late.reduce((a, b) => a + b, 0) / depthByPhase.late.length 
    : 0;
  
  // Middle should be deepest, early should be lightest
  if (avgMiddle > 0 && avgEarly > 0) {
    if (avgEarly >= avgMiddle * 0.9) {
      violations.push(
        "PACING VIOLATION: Tour has same depth throughout. " +
        "Early stops are as heavy as middle stops. " +
        "Early stops must be lighter to build visitor comfort."
      );
    }
  }
  
  if (avgMiddle > 0 && avgLate > 0) {
    if (avgLate >= avgMiddle * 1.1) {
      warnings.push(
        "PACING WARNING: Late stops are heavier than middle stops. " +
        "Late stops should be reflective, not introducing new complex content."
      );
    }
  }
  
  // Check for heavy early stops
  if (depthByPhase.early.some(w => w > 120)) {
    violations.push(
      "PACING VIOLATION: Heavy info dump in early stops. " +
      "Early stops must be short, accessible, and inviting (max ~80 words)."
    );
  }
  
  return {
    isValid: violations.length === 0,
    violations,
    warnings,
    phaseBreakdown,
  };
}

/**
 * Apply pacing adjustments to content based on phase
 * Modifies content to fit the appropriate depth for its phase
 */
export function applyPacingToContent(
  content: GeneratedContent,
  stopIndex: number,
  totalStops: number,
  language: Language
): GeneratedContent {
  const phase = determinePacingPhase(stopIndex, totalStops);
  const config = PACING_RULES[phase];
  
  let adjustedContent = { ...content };
  
  switch (phase) {
    case "early":
      // Simplify and shorten early content
      adjustedContent = applyEarlyPacing(adjustedContent, language);
      break;
      
    case "middle":
      // Enrich middle content (usually already good)
      adjustedContent = applyMiddlePacing(adjustedContent, language);
      break;
      
    case "late":
      // Add reflective elements to late content
      adjustedContent = applyLatePacing(adjustedContent, language);
      break;
  }
  
  adjustedContent.pacingPhase = phase;
  adjustedContent.depthLevel = config.depthLevel;
  
  return adjustedContent;
}

/**
 * Apply early phase pacing: short, accessible, inviting
 */
function applyEarlyPacing(content: GeneratedContent, language: Language): GeneratedContent {
  const adjusted = { ...content };
  
  // Use simpler, warmer hooks for early stops
  const earlyHooks: FullLanguageRecord<string[]> = langRecord({
    en: [
      "Let me start by showing you one of my favorites.",
      "Here's where we start. Come stand here with me — you'll see what I mean.",
      "Welcome. Let's ease into this — I think you'll like what I have to show you.",
      "Before we dive in too deep, let me show you something beautiful.",
    ],
    es: [
      "Déjame empezar mostrándote uno de mis favoritos.",
      "Este es un gran lugar para comenzar. Ven a mirar esto conmigo.",
      "Bienvenido. Empecemos despacio — creo que te gustará lo que tengo para mostrarte.",
      "Antes de profundizar, déjame mostrarte algo hermoso.",
    ],
    he: [
      "תנו לי להתחיל בלהראות לכם אחד האהובים עליי.",
      "זה מקום מצוין להתחיל. בואו להסתכל על זה איתי.",
      "ברוכים הבאים. בואו ניכנס לזה בקלות — אני חושב שתאהבו את מה שיש לי להראות.",
      "לפני שנצלול עמוק, תנו לי להראות לכם משהו יפה.",
    ],
  });
  
  // Replace hook with a warmer, simpler one
  const hooks = earlyHooks[language] || earlyHooks.en;
  adjusted.hook = hooks[Math.floor(Math.random() * hooks.length)];
  
  // Shorten context for early stops
  if (adjusted.context && adjusted.context.length > 200) {
    const sentences = adjusted.context.match(/[^.!?]+[.!?]+/g) || [adjusted.context];
    adjusted.context = sentences.slice(0, 1).join(" ");
  }
  
  // Remove or shorten story for early stops (save it for later)
  adjusted.story = "";
  
  // Shorten details
  if (adjusted.details && adjusted.details.length > 150) {
    const sentences = adjusted.details.match(/[^.!?]+[.!?]+/g) || [adjusted.details];
    adjusted.details = sentences.slice(0, 2).join(" ");
  }
  
  return adjusted;
}

/**
 * Apply middle phase pacing: deeper, richer content
 */
function applyMiddlePacing(content: GeneratedContent, language: Language): GeneratedContent {
  // Middle content is usually already appropriate - just validate
  return { ...content };
}

/**
 * Apply late phase pacing: reflective, connective
 */
function applyLatePacing(content: GeneratedContent, language: Language): GeneratedContent {
  const adjusted = { ...content };
  
  // Add reflective hooks for late stops
  const lateHooks: FullLanguageRecord<string[]> = langRecord({
    en: [
      "We're coming to the end of our journey together. But I saved something special.",
      "As we near the end, I want to show you something that ties it all together.",
      "This is one of the last pieces I'll show you — and I think you'll see why I waited.",
      "We've covered a lot of ground. This piece helps bring it all into focus.",
    ],
    es: [
      "Estamos llegando al final de nuestro viaje juntos. Pero guardé algo especial.",
      "Mientras nos acercamos al final, quiero mostrarte algo que lo une todo.",
      "Esta es una de las últimas piezas que te mostraré — y creo que verás por qué esperé.",
      "Hemos cubierto mucho terreno. Esta pieza ayuda a enfocar todo.",
    ],
    he: [
      "אנחנו מתקרבים לסוף המסע שלנו יחד. אבל שמרתי משהו מיוחד.",
      "כשאנחנו מתקרבים לסוף, אני רוצה להראות לכם משהו שמחבר את הכל.",
      "זו אחת היצירות האחרונות שאראה לכם — ואני חושב שתבינו למה חיכיתי.",
      "כיסינו הרבה קרקע. היצירה הזו עוזרת להביא את הכל לפוקוס.",
    ],
  });
  
  // Use reflective hooks
  const hooks = lateHooks[language] || lateHooks.en;
  adjusted.hook = hooks[Math.floor(Math.random() * hooks.length)];
  
  // Add reflective closing to observation
  const reflectiveClosings: FullLanguageRecord<string[]> = langRecord({
    en: [
      " Think about everything we've seen today. This piece connects to it all.",
      " Looking back on our journey, you can see how this completes the story.",
      " All the threads we've followed today — they come together right here.",
    ],
    es: [
      " Piensa en todo lo que hemos visto hoy. Esta pieza se conecta con todo.",
      " Mirando hacia atrás en nuestro viaje, puedes ver cómo esto completa la historia.",
      " Todos los hilos que hemos seguido hoy — se unen justo aquí.",
    ],
    he: [
      " חשבו על כל מה שראינו היום. היצירה הזו מתחברת לכל.",
      " מביטים לאחור על המסע שלנו, אתם יכולים לראות איך זה משלים את הסיפור.",
      " כל החוטים שעקבנו אחריהם היום — הם מתחברים ממש כאן.",
    ],
  });
  
  const closings = reflectiveClosings[language] || reflectiveClosings.en;
  if (adjusted.observation) {
    adjusted.observation += closings[Math.floor(Math.random() * closings.length)];
  }
  
  return adjusted;
}

