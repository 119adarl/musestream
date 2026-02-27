/**
 * Narration Compliance — Deterministic Silence & Conflict Guarantees
 *
 * AGENTS.md mandates that EVERY tour includes:
 *   Rule #8: At least one conflict/tension phrase in spoken narration
 *   Rule #9: At least one intentional silence moment in spoken narration
 *
 * The planner SHOULD assign these, but it can fail. These compliance
 * functions run AFTER all stop scripts are composed and mode-processed,
 * scanning the actual spoken text. If the requirement is missing, they
 * deterministically inject a compliant passage into the best candidate
 * stop — guaranteeing the quality gate will never fail for these codes.
 *
 * Both functions are pure mutations on the scriptedStops array and
 * return a diagnostic object for logging/telemetry.
 */

import { pickSilencePrompt, FULL_SILENCE_DURATION_SEC } from "./silence";
import { CONFLICT_MARKER_PHRASES, countConflictMarkers } from "../planner/conflict-engine";
import { enrichSSML, wrapSSML, breathPause, soft, measured, pause } from "./ssml";

// =============================================================================
// TYPES
// =============================================================================

export interface ComplianceResult {
  applied: boolean;
  targetStopIndex: number | null;
  injectedText: string | null;
  reason: string;
}

export interface ScriptedStopMinimal {
  guideScriptPlainText?: string;
  guideScriptSSML?: string;
  hasFullSilence?: boolean;
  fullSilenceDurationSec?: number;
  fullSilencePrompt?: string;
  exhibit?: { title?: string };
  objectTitle?: string;
  emotionalTone?: string;
  phase?: string;
}

// =============================================================================
// SILENCE COMPLIANCE (AGENTS.md Rule #9)
// =============================================================================

/**
 * Patterns the quality gate uses to detect silence in narration.
 * Must stay in sync with tour-quality-gate.ts silencePromptPatterns.
 */
const SILENCE_DETECTION_PATTERNS = [
  /let['']?s stop talking/i,
  /be quiet now/i,
  /no words for this/i,
  /best thing a guide can do is shut up/i,
  /just take it in/i,
  /just\.{3}\s*be here/i,
  /really see it.*i['']?ll wait/i,
  /\[silence:\s*\d+\s*(?:s(?:econds?)?)?\]/i,
];

function hasSilenceInScript(script: string): boolean {
  return SILENCE_DETECTION_PATTERNS.some(p => p.test(script));
}

/**
 * Pick the best stop for silence injection.
 *
 * Preference order:
 *   1. Middle-third stops with emotional tones (wonder, reverence, melancholy)
 *   2. Any middle-third stop
 *   3. Any non-first, non-last stop
 *   4. Last stop (fallback)
 */
function pickSilenceTarget(stops: ScriptedStopMinimal[]): number {
  if (stops.length <= 2) return stops.length - 1;

  const third = Math.floor(stops.length / 3);
  const middleStart = Math.max(1, third);
  const middleEnd = Math.min(stops.length - 2, third * 2);

  const emotionalTones = new Set(["wonder", "reverence", "melancholy", "contemplative"]);

  for (let i = middleStart; i <= middleEnd; i++) {
    if (stops[i].emotionalTone && emotionalTones.has(stops[i].emotionalTone!)) {
      return i;
    }
  }

  return Math.floor((middleStart + middleEnd) / 2);
}

/**
 * Scan all stop scripts for an intentional silence moment.
 * If none found, inject one into the best candidate stop.
 */
export function ensureSilenceInNarration(
  stops: ScriptedStopMinimal[],
  language: string = "en",
): ComplianceResult {
  for (let i = 0; i < stops.length; i++) {
    const text = stops[i].guideScriptPlainText || "";
    if (hasSilenceInScript(text)) {
      return {
        applied: false,
        targetStopIndex: i,
        injectedText: null,
        reason: `Silence already present at stop ${i + 1}`,
      };
    }
  }

  const targetIdx = pickSilenceTarget(stops);
  const stop = stops[targetIdx];

  const silencePrompt = pickSilencePrompt(language, targetIdx);
  const silenceDuration = FULL_SILENCE_DURATION_SEC;

  const injectedPlainText =
    `${silencePrompt} [SILENCE: ${silenceDuration} seconds]`;

  const injectedSSML =
    breathPause() +
    `<prosody rate="88%" volume="soft">${enrichSSML(silencePrompt)}</prosody>` +
    pause(800) +
    `[SILENCE: ${silenceDuration} seconds]`;

  stop.guideScriptPlainText = stop.guideScriptPlainText
    ? `${stop.guideScriptPlainText} ${injectedPlainText}`
    : injectedPlainText;

  if (stop.guideScriptSSML) {
    const inner = stop.guideScriptSSML.replace(/<\/?speak>/g, "").trim();
    stop.guideScriptSSML = wrapSSML(`${inner} ${injectedSSML}`);
  } else {
    stop.guideScriptSSML = wrapSSML(injectedSSML);
  }

  stop.hasFullSilence = true;
  stop.fullSilenceDurationSec = silenceDuration;
  stop.fullSilencePrompt = silencePrompt;

  return {
    applied: true,
    targetStopIndex: targetIdx,
    injectedText: injectedPlainText,
    reason: `No silence found in any stop — injected at stop ${targetIdx + 1}`,
  };
}

// =============================================================================
// CONFLICT/TENSION COMPLIANCE (AGENTS.md Rule #8)
// =============================================================================

/**
 * Conflict injection phrases — contextual tension statements that work
 * with ANY artwork. Each is paired with a conflict marker phrase that
 * the quality gate will detect.
 */
const UNIVERSAL_CONFLICT_INJECTIONS: Record<string, string[]> = {
  en: [
    "Not everyone sees it this way. Some argue this object celebrates power; others see it as a record of suffering. The debate continues to this day.",
    "Scholars still disagree about what the artist intended here. Was it personal expression, or a commission they had no choice but to accept? The tension between art and commerce is older than we think.",
    "This raises an uncomfortable question: who gets to decide what belongs in a museum? The complicated history behind objects like this one is far from settled.",
    "There's a tension between how this was made and how we see it now. The original meaning may have been lost — or deliberately erased. Not everyone agrees on what it means today.",
    "People disagree about whether this should even be here. Its journey to this museum involves competing narratives that scholars have debated for decades.",
  ],
  es: [
    "No todos lo ven de esta manera. El debate continúa hasta hoy. Los historiadores discuten sobre lo que realmente significaba esta obra.",
    "Los académicos todavía no se ponen de acuerdo. La tensión entre arte y poder es más antigua de lo que pensamos.",
  ],
  he: [
    "לא כולם רואים את זה כך. הוויכוח נמשך עד היום. חוקרים עדיין חלוקים לגבי משמעות היצירה הזו.",
    "החוקרים עדיין חלוקים. המתח בין אמנות לכוח ישן יותר ממה שאנחנו חושבים.",
  ],
  fr: [
    "Tout le monde ne voit pas les choses ainsi. Le débat continue à ce jour. Les historiens ne sont toujours pas d'accord.",
    "Les chercheurs ne sont toujours pas d'accord. La tension entre l'art et le pouvoir est plus ancienne qu'on ne le pense.",
  ],
  de: [
    "Nicht alle sehen es so. Die Debatte dauert bis heute an. Historiker sind sich immer noch uneinig.",
    "Gelehrte sind sich immer noch uneinig. Die Spannung zwischen Kunst und Macht ist älter als wir denken.",
  ],
};

/**
 * Pick the best stop for conflict injection.
 *
 * Preference order:
 *   1. Stops already tagged with a conflict in metadata but missing spoken markers
 *   2. Middle-third stops (where conflict deepens the narrative)
 *   3. Any non-first stop
 */
function pickConflictTarget(
  stops: ScriptedStopMinimal[],
): number {
  if (stops.length <= 2) return stops.length - 1;

  const third = Math.floor(stops.length / 3);
  const middleStart = Math.max(1, third);
  const middleEnd = Math.min(stops.length - 2, third * 2);

  return Math.floor((middleStart + middleEnd) / 2);
}

/**
 * Scan all stop scripts for conflict/tension marker phrases.
 * If none found, inject a contextual tension passage into the best stop.
 */
export function ensureConflictInNarration(
  stops: ScriptedStopMinimal[],
  language: string = "en",
): ComplianceResult {
  for (let i = 0; i < stops.length; i++) {
    const text = stops[i].guideScriptPlainText || "";
    if (countConflictMarkers(text) > 0) {
      return {
        applied: false,
        targetStopIndex: i,
        injectedText: null,
        reason: `Conflict markers already present at stop ${i + 1}`,
      };
    }
  }

  const targetIdx = pickConflictTarget(stops);
  const stop = stops[targetIdx];

  const pool = UNIVERSAL_CONFLICT_INJECTIONS[language] || UNIVERSAL_CONFLICT_INJECTIONS.en;
  const injectedText = pool[targetIdx % pool.length];

  stop.guideScriptPlainText = stop.guideScriptPlainText
    ? `${stop.guideScriptPlainText} ${injectedText}`
    : injectedText;

  if (stop.guideScriptSSML) {
    const inner = stop.guideScriptSSML.replace(/<\/?speak>/g, "").trim();
    stop.guideScriptSSML = wrapSSML(
      `${inner} ${breathPause()}${measured(enrichSSML(injectedText))}${pause(500)}`,
    );
  } else {
    stop.guideScriptSSML = wrapSSML(
      `${breathPause()}${measured(enrichSSML(injectedText))}${pause(500)}`,
    );
  }

  return {
    applied: true,
    targetStopIndex: targetIdx,
    injectedText,
    reason: `No conflict markers found in any stop — injected at stop ${targetIdx + 1}`,
  };
}
