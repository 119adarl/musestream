/**
 * =============================================================================
 * COMPARISON PROMPT — "Which do you prefer?"
 * =============================================================================
 *
 * Connects two stops by asking visitors to compare what they've seen.
 * Binary choice, no right answer. The guide responds to either choice
 * with genuine insight, building threads across the tour.
 *
 * Flow:
 *   1. Guide frames the comparison (references current + earlier stop)
 *   2. Visitor chooses A or B (large touch targets)
 *   3. Guide responds to their choice with warmth + insight
 *   4. Bridge back to narration
 */

import type { Language, FullLanguageRecord } from "../i18n/languages";
import { langRecord, getLocalizedTemplate } from "../i18n/languages";

// =============================================================================
// TYPES
// =============================================================================

export interface ComparisonPrompt {
  id: string;
  /** The setup question bridging two stops */
  setup: string;
  /** Label for option A (the earlier stop) */
  optionA: string;
  /** Label for option B (the current stop) */
  optionB: string;
  /** Guide response if visitor picks A */
  responseA: string;
  /** Guide response if visitor picks B */
  responseB: string;
  /** Reference to the earlier stop being compared */
  earlierStopIndex: number;
  /** Full spoken text for the setup */
  fullSpokenSequence: string;
  /** Pause duration before expecting a response (seconds) */
  pauseDurationSec: number;
}

export interface ComparisonResult {
  promptId: string;
  stopIndex: number;
  choice: "A" | "B" | null;
  timestamp: number;
}

// =============================================================================
// SETUP TEMPLATES
// =============================================================================

const COMPARISON_SETUPS: FullLanguageRecord<string[]> = langRecord({
  en: [
    "We've now seen two very different approaches. Quick — which feels more honest to you? {optionA}, or this one right here?",
    "Here's a fun one. Think back to {optionA}. Now look at this. Which speaks to you more?",
    "I want your gut reaction. Between {optionA} and what's in front of you — which one would you hang in your home?",
    "Two very different visions. {optionA} went one direction; this goes another. Which approach resonates with you?",
    "Don't overthink it — just feel. Which moved you more: {optionA}, or this?",
  ],
  es: [
    "Hemos visto dos enfoques muy diferentes. Rápido — ¿cuál les parece más honesto? ¿{optionA}, o esta de aquí?",
    "Una divertida. Piensen en {optionA}. Ahora miren esta. ¿Cuál les habla más?",
    "Quiero su reacción instintiva. Entre {optionA} y lo que tienen enfrente — ¿cuál colgarían en su casa?",
    "Dos visiones muy diferentes. {optionA} fue en una dirección; esta va en otra. ¿Cuál les resuena?",
    "No lo piensen demasiado — solo sientan. ¿Cuál les conmovió más: {optionA}, o esta?",
  ],
  he: [
    "ראינו שני גישות מאוד שונות. מהר — מה מרגיש לכם יותר כנה? {optionA}, או זו שלפניכם?",
    "הנה אחת כיפית. חשבו על {optionA}. עכשיו תסתכלו על זו. מה מדבר אליכם יותר?",
    "אני רוצה את התגובה האינסטינקטיבית. בין {optionA} לבין מה שלפניכם — מה הייתם תולים בבית?",
    "שתי חזיונות מאוד שונים. {optionA} הלכה לכיוון אחד; זו הולכת לאחר. מה מהדהד אצלכם?",
    "אל תחשבו יותר מדי — פשוט תרגישו. מה ריגש אתכם יותר: {optionA}, או זו?",
  ],
});

const RESPONSE_A_TEMPLATES: FullLanguageRecord<string[]> = langRecord({
  en: [
    "Interesting — most people say the opposite. Here's why both are valid, though...",
    "I can see why. There's a directness to {optionA} that's hard to beat.",
    "You and about half of visitors agree. Here's what that might say about how you see art...",
    "Good choice. {optionA} has a raw quality that's magnetic. And here's the thing...",
  ],
  es: [
    "Interesante — la mayoría dice lo contrario. Pero ambas opciones son válidas...",
    "Puedo ver por qué. {optionA} tiene una franqueza difícil de superar.",
    "Ustedes y la mitad de los visitantes están de acuerdo. Esto dice algo sobre cómo ven el arte...",
    "Buena elección. {optionA} tiene una cualidad cruda que es magnética. Y el tema es...",
  ],
  he: [
    "מעניין — רוב האנשים אומרים ההפך. אבל שתי האפשרויות לגיטימיות...",
    "אני מבין למה. יש ב-{optionA} ישירות שקשה לנצח.",
    "אתם וחצי מהמבקרים מסכימים. הנה מה שזה אולי אומר על איך שאתם רואים אמנות...",
    "בחירה טובה. ל-{optionA} יש איכות גולמית שמושכת. והנה העניין...",
  ],
});

const RESPONSE_B_TEMPLATES: FullLanguageRecord<string[]> = langRecord({
  en: [
    "I had a feeling you'd say that. There's something about this one that's harder to look away from.",
    "Interesting choice. This one does something {optionA} doesn't — can you feel what it is?",
    "You're in good company. Most people are drawn to this one, and here's why I think that is...",
    "I agree with you on this one. Something about it just... lands differently.",
  ],
  es: [
    "Tenía la impresión de que dirían eso. Hay algo en esta que es más difícil de ignorar.",
    "Elección interesante. Esta hace algo que {optionA} no — ¿pueden sentir qué es?",
    "Están en buena compañía. La mayoría se siente atraída por esta, y creo que es porque...",
    "Estoy de acuerdo. Algo de ella simplemente... llega diferente.",
  ],
  he: [
    "היה לי הרגשה שתגידו את זה. יש משהו בזו שקשה להסיט ממנה את המבט.",
    "בחירה מעניינת. זו עושה משהו ש-{optionA} לא — מרגישים מה?",
    "אתם בחברה טובה. רוב האנשים נמשכים לזו, ואני חושב שזה בגלל ש...",
    "אני מסכים איתכם בזו. משהו בה פשוט... נוחת אחרת.",
  ],
});

// =============================================================================
// PUBLIC API
// =============================================================================

export function generateComparisonPrompt(
  currentStopIndex: number,
  currentStopTitle: string,
  earlierStopIndex: number,
  earlierStopTitle: string,
  language: Language,
): ComparisonPrompt {
  const setups = COMPARISON_SETUPS[language] ?? COMPARISON_SETUPS.en;
  const responsesA = RESPONSE_A_TEMPLATES[language] ?? RESPONSE_A_TEMPLATES.en;
  const responsesB = RESPONSE_B_TEMPLATES[language] ?? RESPONSE_B_TEMPLATES.en;

  const setup = setups[currentStopIndex % setups.length]
    .replace(/\{optionA\}/g, earlierStopTitle);

  const responseA = responsesA[currentStopIndex % responsesA.length]
    .replace(/\{optionA\}/g, earlierStopTitle);

  const responseB = responsesB[currentStopIndex % responsesB.length]
    .replace(/\{optionA\}/g, earlierStopTitle);

  return {
    id: `comparison-${currentStopIndex}`,
    setup,
    optionA: earlierStopTitle,
    optionB: currentStopTitle,
    responseA,
    responseB,
    earlierStopIndex,
    fullSpokenSequence: setup,
    pauseDurationSec: 8,
  };
}

export function formatComparisonResponse(
  prompt: ComparisonPrompt,
  choice: "A" | "B",
): string {
  return choice === "A" ? prompt.responseA : prompt.responseB;
}
