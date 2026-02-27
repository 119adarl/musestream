/**
 * =============================================================================
 * UNCERTAINTY LANGUAGE SYSTEM
 * =============================================================================
 *
 * Templates for graceful uncertainty across confidence levels.
 * The scriptwriter MUST use these templates: direct assertions are only
 * allowed for CERTAIN facts (from the fact sheet). Everything else gets hedged.
 *
 * Supports English, Spanish, and Hebrew with culturally natural phrasing
 * (not mechanical translations of English hedging).
 */

import type { ConfidenceLevel } from "./claim-verifier";

// =============================================================================
// TYPES
// =============================================================================

export type UncertaintyLevel = "certain" | "likely" | "uncertain" | "unknown" | "correcting";

export interface UncertaintyTemplate {
  level: UncertaintyLevel;
  /** The template string with {claim} placeholder */
  template: string;
  /** Whether this template includes an explicit source attribution */
  hasAttribution: boolean;
}

export interface HedgedClaim {
  originalClaim: string;
  hedgedText: string;
  level: UncertaintyLevel;
  language: string;
}

// =============================================================================
// TEMPLATE POOLS — ENGLISH
// =============================================================================

const EN_TEMPLATES: Record<UncertaintyLevel, UncertaintyTemplate[]> = {
  certain: [
    { level: "certain", template: "{claim}.", hasAttribution: false },
    { level: "certain", template: "According to the museum's records, {claim}.", hasAttribution: true },
    { level: "certain", template: "The museum's catalog confirms that {claim}.", hasAttribution: true },
  ],
  likely: [
    { level: "likely", template: "This is generally understood to be {claim}.", hasAttribution: false },
    { level: "likely", template: "Art historical records suggest that {claim}.", hasAttribution: true },
    { level: "likely", template: "Based on available evidence, {claim}.", hasAttribution: true },
    { level: "likely", template: "It's widely accepted that {claim}.", hasAttribution: false },
  ],
  uncertain: [
    { level: "uncertain", template: "Some scholars believe {claim}, though there's debate.", hasAttribution: false },
    { level: "uncertain", template: "One interpretation holds that {claim} — but not everyone agrees.", hasAttribution: false },
    { level: "uncertain", template: "There's an interesting theory that {claim}, though the evidence isn't conclusive.", hasAttribution: false },
    { level: "uncertain", template: "It's been suggested that {claim}, but this remains debated among art historians.", hasAttribution: false },
  ],
  unknown: [
    { level: "unknown", template: "Honestly, we don't know {claim}. What we do know is that the evidence is limited.", hasAttribution: false },
    { level: "unknown", template: "The truth is, nobody knows for certain {claim}. And that mystery is part of what makes it fascinating.", hasAttribution: false },
    { level: "unknown", template: "This is one of those things lost to history — {claim} remains an open question.", hasAttribution: false },
  ],
  correcting: [
    { level: "correcting", template: "You might have heard that {claim}. Actually, the museum's records tell a different story.", hasAttribution: true },
    { level: "correcting", template: "It's a common misconception that {claim}. Let me set the record straight.", hasAttribution: false },
    { level: "correcting", template: "Interestingly, {claim} is widely believed but not quite accurate. Here's what we know.", hasAttribution: false },
  ],
};

// =============================================================================
// TEMPLATE POOLS — SPANISH
// =============================================================================

const ES_TEMPLATES: Record<UncertaintyLevel, UncertaintyTemplate[]> = {
  certain: [
    { level: "certain", template: "{claim}.", hasAttribution: false },
    { level: "certain", template: "Según los registros del museo, {claim}.", hasAttribution: true },
    { level: "certain", template: "El catálogo del museo confirma que {claim}.", hasAttribution: true },
  ],
  likely: [
    { level: "likely", template: "Se entiende generalmente que {claim}.", hasAttribution: false },
    { level: "likely", template: "Los registros de historia del arte sugieren que {claim}.", hasAttribution: true },
    { level: "likely", template: "Según la evidencia disponible, {claim}.", hasAttribution: true },
    { level: "likely", template: "Es ampliamente aceptado que {claim}.", hasAttribution: false },
  ],
  uncertain: [
    { level: "uncertain", template: "Algunos estudiosos creen que {claim}, aunque hay debate al respecto.", hasAttribution: false },
    { level: "uncertain", template: "Una lectura posible es que {claim}, pero no todos coinciden.", hasAttribution: false },
    { level: "uncertain", template: "Existe una teoría interesante de que {claim}, aunque las pruebas no son concluyentes.", hasAttribution: false },
    { level: "uncertain", template: "Se ha propuesto que {claim}, pero sigue siendo tema de discusión entre los historiadores.", hasAttribution: false },
  ],
  unknown: [
    { level: "unknown", template: "La verdad es que no sabemos con certeza {claim}. Lo que sí sabemos es que la evidencia es limitada.", hasAttribution: false },
    { level: "unknown", template: "Nadie sabe a ciencia cierta {claim}. Y ese misterio es parte de lo que lo hace fascinante.", hasAttribution: false },
    { level: "unknown", template: "Es una de esas cosas que se han perdido en la historia — {claim} sigue siendo una pregunta abierta.", hasAttribution: false },
  ],
  correcting: [
    { level: "correcting", template: "Quizás hayas escuchado que {claim}. En realidad, los registros del museo cuentan una historia diferente.", hasAttribution: true },
    { level: "correcting", template: "Es un error común pensar que {claim}. Permíteme aclararlo.", hasAttribution: false },
    { level: "correcting", template: "Curiosamente, {claim} es algo que se cree con frecuencia pero no es del todo preciso.", hasAttribution: false },
  ],
};

// =============================================================================
// TEMPLATE POOLS — HEBREW
// =============================================================================

const HE_TEMPLATES: Record<UncertaintyLevel, UncertaintyTemplate[]> = {
  certain: [
    { level: "certain", template: "{claim}.", hasAttribution: false },
    { level: "certain", template: "לפי רשומות המוזיאון, {claim}.", hasAttribution: true },
    { level: "certain", template: "הקטלוג של המוזיאון מאשר ש{claim}.", hasAttribution: true },
  ],
  likely: [
    { level: "likely", template: "מקובל לחשוב ש{claim}.", hasAttribution: false },
    { level: "likely", template: "מקורות היסטוריית האמנות מצביעים על כך ש{claim}.", hasAttribution: true },
    { level: "likely", template: "על סמך העדויות הזמינות, {claim}.", hasAttribution: true },
    { level: "likely", template: "זה מקובל באופן רחב ש{claim}.", hasAttribution: false },
  ],
  uncertain: [
    { level: "uncertain", template: "חלק מהחוקרים סבורים ש{claim}, אם כי יש ויכוח בנושא.", hasAttribution: false },
    { level: "uncertain", template: "פרשנות אחת גורסת ש{claim} — אבל לא כולם מסכימים.", hasAttribution: false },
    { level: "uncertain", template: "יש תיאוריה מעניינת ש{claim}, אם כי הראיות אינן חד-משמעיות.", hasAttribution: false },
    { level: "uncertain", template: "הוצע ש{claim}, אבל הדבר עדיין שנוי במחלוקת בקרב היסטוריונים.", hasAttribution: false },
  ],
  unknown: [
    { level: "unknown", template: "בכנות, אנחנו לא יודעים {claim}. מה שכן ידוע הוא שהעדויות מוגבלות.", hasAttribution: false },
    { level: "unknown", template: "אף אחד לא יודע בוודאות {claim}. והתעלומה הזו היא חלק ממה שהופך את זה למרתק.", hasAttribution: false },
    { level: "unknown", template: "זה אחד מאותם דברים שאבדו להיסטוריה — {claim} נשארת שאלה פתוחה.", hasAttribution: false },
  ],
  correcting: [
    { level: "correcting", template: "אולי שמעת ש{claim}. למעשה, רשומות המוזיאון מספרות סיפור אחר.", hasAttribution: true },
    { level: "correcting", template: "זו טעות נפוצה לחשוב ש{claim}. הרשו לי להבהיר.", hasAttribution: false },
    { level: "correcting", template: "מעניין, {claim} הוא אמונה רווחת שאינה מדויקת לחלוטין.", hasAttribution: false },
  ],
};

// =============================================================================
// LANGUAGE REGISTRY
// =============================================================================

const TEMPLATES: Record<string, Record<UncertaintyLevel, UncertaintyTemplate[]>> = {
  en: EN_TEMPLATES,
  es: ES_TEMPLATES,
  he: HE_TEMPLATES,
};

// =============================================================================
// PUBLIC API
// =============================================================================

/**
 * Get a hedged version of a claim based on confidence level.
 */
export function hedgeClaim(
  claim: string,
  confidence: ConfidenceLevel,
  language: string = "en",
): HedgedClaim {
  const level = confidenceToUncertainty(confidence);
  const template = pickTemplate(level, language);

  return {
    originalClaim: claim,
    hedgedText: template.template.replace("{claim}", claim),
    level,
    language,
  };
}

/**
 * Apply uncertainty language to a claim at a specific level.
 */
export function applyUncertainty(
  claim: string,
  level: UncertaintyLevel,
  language: string = "en",
): string {
  const template = pickTemplate(level, language);
  return template.template.replace("{claim}", claim);
}

/**
 * Get all templates for a given language and level.
 */
export function getTemplates(
  level: UncertaintyLevel,
  language: string = "en",
): UncertaintyTemplate[] {
  const pool = TEMPLATES[language] ?? TEMPLATES.en;
  return pool[level];
}

/**
 * Map a ConfidenceLevel to an UncertaintyLevel.
 */
export function confidenceToUncertainty(confidence: ConfidenceLevel): UncertaintyLevel {
  switch (confidence) {
    case "certain": return "certain";
    case "likely": return "likely";
    case "uncertain": return "uncertain";
    default: return "uncertain";
  }
}

/**
 * Validate that a script uses appropriate hedging.
 * Returns claims that should be hedged but aren't.
 */
export function findUnhedgedClaims(
  claims: Array<{ text: string; confidence?: ConfidenceLevel; status: string }>,
): Array<{ text: string; requiredLevel: UncertaintyLevel }> {
  const violations: Array<{ text: string; requiredLevel: UncertaintyLevel }> = [];

  for (const claim of claims) {
    if (!claim.confidence || claim.confidence === "certain") continue;

    const level = confidenceToUncertainty(claim.confidence);
    const hasHedge = isAlreadyHedged(claim.text);

    if (!hasHedge && (level === "uncertain" || level === "unknown")) {
      violations.push({ text: claim.text, requiredLevel: level });
    }
  }

  return violations;
}

// =============================================================================
// HELPERS
// =============================================================================

function pickTemplate(level: UncertaintyLevel, language: string): UncertaintyTemplate {
  const pool = TEMPLATES[language] ?? TEMPLATES.en;
  const templates = pool[level];
  return templates[Math.floor(Math.random() * templates.length)];
}

const HEDGE_PATTERNS = [
  /\b(?:perhaps|maybe|possibly|arguably)\b/i,
  /\b(?:some (?:scholars|believe|suggest|think))\b/i,
  /\b(?:it's (?:thought|believed|suggested|possible))\b/i,
  /\b(?:one interpretation|one reading|one theory)\b/i,
  /\b(?:generally understood|widely (?:accepted|believed|regarded))\b/i,
  /\b(?:according to|based on)\b/i,
  /\b(?:is said to|reportedly|is thought to)\b/i,
  /\b(?:there's debate|remains debated|not everyone agrees)\b/i,
  /\b(?:we don't know|nobody knows|lost to history)\b/i,
  /\b(?:might have|could have|may have)\b/i,
];

function isAlreadyHedged(text: string): boolean {
  return HEDGE_PATTERNS.some((p) => p.test(text));
}
