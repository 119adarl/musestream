/**
 * =============================================================================
 * ACCESSIBILITY EVAL — Can every visitor engage with the content?
 * =============================================================================
 *
 * Sub-metrics (weights sum to 1.0):
 *   1. Reading Level      (0.25) — Scripts at conversational level (grade 8–10)
 *   2. Jargon Management  (0.20) — Technical terms explained or avoided
 *   3. Sensory Diversity   (0.15) — Multi-sensory cues (not just visual)
 *   4. Caption Readiness   (0.15) — Plain text versions exist for all audio
 *   5. Pace Inclusivity    (0.15) — Narration pacing accommodates varied visitors
 *   6. Cognitive Load      (0.10) — Information density per stop is manageable
 *
 * Rule IDs: A11Y-001 through A11Y-012
 *
 * =============================================================================
 */

import type { ScriptedTour, ScriptedStop } from "../../tour-scriptwriter";
import type {
  DimensionScore,
  SubMetric,
  EvalFinding,
} from "./tour-eval-types";
import { EVAL_THRESHOLDS } from "./tour-eval-types";

// =============================================================================
// HELPERS
// =============================================================================

function countWords(text: string): number {
  if (!text) return 0;
  return text.replace(/<[^>]+>/g, "").trim().split(/\s+/).filter((w) => w.length > 0).length;
}

function countSyllables(word: string): number {
  const w = word.toLowerCase().replace(/[^a-z]/g, "");
  if (w.length <= 3) return 1;
  const vowelGroups = w.match(/[aeiouy]+/gi);
  let count = vowelGroups ? vowelGroups.length : 1;
  // Subtract silent e
  if (w.endsWith("e") && count > 1) count--;
  // "le" ending adds a syllable
  if (w.endsWith("le") && w.length > 2 && !/[aeiouy]/.test(w[w.length - 3])) count++;
  return Math.max(1, count);
}

function countSentences(text: string): number {
  if (!text) return 0;
  return text.split(/[.!?]+/).filter((s) => s.trim().length > 3).length;
}

/**
 * Flesch-Kincaid Grade Level (approximation).
 * Target: 8–10 (conversational museum guide voice).
 */
function fleschKincaidGradeLevel(text: string): number {
  const words = text.replace(/<[^>]+>/g, "").trim().split(/\s+/).filter((w) => w.length > 0);
  const sentences = countSentences(text);
  const syllables = words.reduce((sum, w) => sum + countSyllables(w), 0);

  if (words.length === 0 || sentences === 0) return 0;

  const wordsPerSentence = words.length / sentences;
  const syllablesPerWord = syllables / words.length;

  return 0.39 * wordsPerSentence + 11.8 * syllablesPerWord - 15.59;
}

// =============================================================================
// CONSTANTS
// =============================================================================

/** Art jargon terms that need explanation */
const ART_JARGON = [
  "chiaroscuro", "sfumato", "impasto", "tenebrism", "pointillism",
  "pentimento", "grisaille", "contrapposto", "trompe l'oeil", "en plein air",
  "baroque", "rococo", "neoclassical", "post-impressionist", "cubist",
  "fauvist", "dadaist", "surrealist", "expressionist", "suprematist",
  "provenance", "attribution", "iconography", "patina", "relief",
  "fresco", "tempera", "encaustic", "lithograph", "etching",
  "diptych", "triptych", "polyptych", "predella",
];

/** Sensory channel keywords */
const SENSORY_KEYWORDS: Record<string, string[]> = {
  visual: ["look", "see", "notice", "observe", "gaze", "watch", "color", "shape", "light", "dark", "shadow"],
  auditory: ["hear", "listen", "sound", "silence", "echo", "whisper", "voice"],
  tactile: ["feel", "touch", "texture", "rough", "smooth", "weight", "cold", "warm"],
  spatial: ["stand", "walk", "step", "move", "close", "far", "above", "below", "beside", "room", "gallery"],
  emotional: ["imagine", "wonder", "sense", "remember", "connect", "breathe"],
};

// =============================================================================
// MAIN EVAL FUNCTION
// =============================================================================

export function evaluateAccessibility(tour: ScriptedTour): DimensionScore {
  const findings: EvalFinding[] = [];
  const stops = tour.stops;

  const readingScore = evaluateReadingLevel(stops, findings);
  const jargonScore = evaluateJargonManagement(stops, findings);
  const sensoryScore = evaluateSensoryDiversity(stops, findings);
  const captionScore = evaluateCaptionReadiness(tour, findings);
  const paceScore = evaluatePaceInclusivity(stops, findings);
  const cogLoadScore = evaluateCognitiveLoad(stops, findings);

  const breakdown: SubMetric[] = [
    { name: "reading_level", score: readingScore, weight: 0.25, explanation: "Scripts at conversational grade level (8-10)" },
    { name: "jargon_management", score: jargonScore, weight: 0.20, explanation: "Technical terms explained or avoided" },
    { name: "sensory_diversity", score: sensoryScore, weight: 0.15, explanation: "Multi-sensory engagement cues" },
    { name: "caption_readiness", score: captionScore, weight: 0.15, explanation: "Plain text exists for all audio" },
    { name: "pace_inclusivity", score: paceScore, weight: 0.15, explanation: "Varied narration pacing" },
    { name: "cognitive_load", score: cogLoadScore, weight: 0.10, explanation: "Manageable information density" },
  ];

  const score = Math.round(
    breakdown.reduce((sum, m) => sum + m.score * m.weight, 0),
  );

  const threshold = EVAL_THRESHOLDS.accessibility;

  return {
    dimension: "accessibility",
    score,
    passed: score >= threshold,
    threshold,
    breakdown,
    findings,
  };
}

// =============================================================================
// SUB-METRIC EVALUATORS
// =============================================================================

function evaluateReadingLevel(
  stops: ScriptedStop[],
  findings: EvalFinding[],
): number {
  let totalScore = 0;

  for (let i = 0; i < stops.length; i++) {
    const text = stops[i].guideScriptPlainText || "";
    if (countWords(text) < 10) {
      totalScore += 50; // Can't evaluate, give partial credit
      continue;
    }

    const grade = fleschKincaidGradeLevel(text);

    // Ideal: grade 8–10 (conversational)
    let stopScore: number;
    if (grade >= 7 && grade <= 11) {
      stopScore = 100; // Sweet spot
    } else if (grade < 7) {
      stopScore = 80; // Slightly too simple (still OK)
    } else if (grade <= 14) {
      stopScore = Math.max(30, 100 - (grade - 11) * 20); // Getting too complex
    } else {
      stopScore = 20; // Academic complexity
    }

    totalScore += stopScore;

    if (grade > 12) {
      findings.push({
        ruleId: "A11Y-001",
        dimension: "accessibility",
        severity: "major",
        description: `Stop #${i + 1} reading level is grade ${Math.round(grade)} (target: 8-10)`,
        affectedStops: [i],
        remediation: "Simplify sentence structure and use shorter words",
      });
    }
  }

  return stops.length > 0 ? Math.round(totalScore / stops.length) : 0;
}

function evaluateJargonManagement(
  stops: ScriptedStop[],
  findings: EvalFinding[],
): number {
  let totalScore = 0;

  for (let i = 0; i < stops.length; i++) {
    const text = (stops[i].guideScriptPlainText || "").toLowerCase();
    let unexplainedJargon = 0;

    for (const term of ART_JARGON) {
      if (text.includes(term)) {
        // Check if it's explained nearby
        const idx = text.indexOf(term);
        const contextAfter = text.slice(idx, idx + 150);
        const hasExplanation =
          contextAfter.includes("meaning") ||
          contextAfter.includes("technique") ||
          contextAfter.includes("which is") ||
          contextAfter.includes("a method") ||
          contextAfter.includes("a style") ||
          contextAfter.includes("— ") ||
          contextAfter.includes("– ") ||
          contextAfter.includes("in other words") ||
          contextAfter.includes("think of it as");

        if (!hasExplanation) {
          unexplainedJargon++;
          findings.push({
            ruleId: "A11Y-002",
            dimension: "accessibility",
            severity: "minor",
            description: `Stop #${i + 1} uses unexplained jargon: "${term}"`,
            affectedStops: [i],
            evidence: term,
            remediation: `Explain "${term}" in plain language or remove it`,
          });
        }
      }
    }

    const stopScore = unexplainedJargon === 0
      ? 100
      : Math.max(30, 100 - unexplainedJargon * 25);

    totalScore += stopScore;
  }

  return stops.length > 0 ? Math.round(totalScore / stops.length) : 0;
}

function evaluateSensoryDiversity(
  stops: ScriptedStop[],
  findings: EvalFinding[],
): number {
  let totalScore = 0;

  for (let i = 0; i < stops.length; i++) {
    const text = (stops[i].guideScriptPlainText || "").toLowerCase();
    const channelsUsed = new Set<string>();

    for (const [channel, keywords] of Object.entries(SENSORY_KEYWORDS)) {
      if (keywords.some((kw) => text.includes(kw))) {
        channelsUsed.add(channel);
      }
    }

    // Also check structured sensory cue
    if (stops[i].sensoryCue?.channel) {
      channelsUsed.add(String(stops[i].sensoryCue.channel));
    }

    // Score: at least 2 channels = good, 3+ = great
    let stopScore: number;
    if (channelsUsed.size >= 3) {
      stopScore = 100;
    } else if (channelsUsed.size === 2) {
      stopScore = 80;
    } else if (channelsUsed.size === 1) {
      stopScore = 50;
    } else {
      stopScore = 20;
    }

    totalScore += stopScore;

    if (channelsUsed.size <= 1) {
      findings.push({
        ruleId: "A11Y-003",
        dimension: "accessibility",
        severity: "minor",
        description: `Stop #${i + 1} only engages ${channelsUsed.size} sensory channel(s)`,
        affectedStops: [i],
        remediation: "Add spatial, tactile, or emotional cues for visitors with different abilities",
      });
    }
  }

  return stops.length > 0 ? Math.round(totalScore / stops.length) : 0;
}

function evaluateCaptionReadiness(
  tour: ScriptedTour,
  findings: EvalFinding[],
): number {
  const stops = tour.stops;
  let total = 0;
  let withCaptions = 0;

  // Check each stop
  for (let i = 0; i < stops.length; i++) {
    total++;
    if (stops[i].guideScriptPlainText && countWords(stops[i].guideScriptPlainText) > 5) {
      withCaptions++;
    } else {
      findings.push({
        ruleId: "A11Y-004",
        dimension: "accessibility",
        severity: "major",
        description: `Stop #${i + 1} missing plain text transcript for guide script`,
        affectedStops: [i],
        remediation: "Generate guideScriptPlainText from SSML",
      });
    }

    // Walking commentary
    if (stops[i].walkingCommentarySSML) {
      total++;
      if (stops[i].walkingCommentaryPlainText && countWords(stops[i].walkingCommentaryPlainText) > 3) {
        withCaptions++;
      } else {
        findings.push({
          ruleId: "A11Y-005",
          dimension: "accessibility",
          severity: "minor",
          description: `Stop #${i + 1} missing plain text for walking commentary`,
          affectedStops: [i],
        });
      }
    }
  }

  // Tour-level scripts
  const tourScripts: [string, string | undefined, string | undefined][] = [
    ["orientation", tour.orientationScriptSSML, tour.orientationPlainText],
    ["closing", tour.closingScriptSSML, undefined], // closingScriptSSML may not have plain
    ["finalReflection", tour.finalReflectionScriptSSML, tour.finalReflectionPlainText],
    ["reflectiveConclusion", tour.reflectiveConclusionSSML, tour.reflectiveConclusionPlainText],
    ["afterYouLeave", tour.afterYouLeaveSSML, tour.afterYouLeavePlainText],
  ];

  for (const [label, ssml, plain] of tourScripts) {
    if (ssml && countWords(ssml) > 5) {
      total++;
      if (plain && countWords(plain) > 3) {
        withCaptions++;
      } else {
        findings.push({
          ruleId: "A11Y-006",
          dimension: "accessibility",
          severity: "minor",
          description: `Tour "${label}" script missing plain text transcript`,
        });
      }
    }
  }

  return total > 0 ? Math.round((withCaptions / total) * 100) : 100;
}

function evaluatePaceInclusivity(
  stops: ScriptedStop[],
  findings: EvalFinding[],
): number {
  if (stops.length === 0) return 0;

  // Check that rhythm profiles are varied
  const profiles = stops.map((s) => String(s.rhythmProfile || "standard"));
  const uniqueProfiles = new Set(profiles);

  // Check for SSML pacing markers (<break>, <prosody rate="slow">)
  let stopsWithPacing = 0;
  for (let i = 0; i < stops.length; i++) {
    const ssml = stops[i].guideScriptSSML || "";
    const hasBreaks = (ssml.match(/<break\b/gi) || []).length >= 2;
    const hasProsodyVariation = /<prosody\s+rate="(slow|x-slow)"/i.test(ssml);

    if (hasBreaks || hasProsodyVariation) {
      stopsWithPacing++;
    }
  }

  const pacingCoverage = stops.length > 0
    ? Math.round((stopsWithPacing / stops.length) * 100)
    : 0;

  // Check for at least one immersive/slow stop
  const hasSlowStop = profiles.some(
    (p) => p === "immersive" || p === "slow" || p === "reflective",
  );

  if (!hasSlowStop && stops.length > 3) {
    findings.push({
      ruleId: "A11Y-007",
      dimension: "accessibility",
      severity: "minor",
      description: "No slow/immersive pacing stops for visitors who need more time",
      remediation: "Include at least one immersive-paced stop",
    });
  }

  // Duration check: no stop should be > 3 minutes (overwhelming)
  let overlong = 0;
  for (let i = 0; i < stops.length; i++) {
    const dur = stops[i].guideScriptDurationSec || 0;
    if (dur > 180) {
      overlong++;
      findings.push({
        ruleId: "A11Y-008",
        dimension: "accessibility",
        severity: "minor",
        description: `Stop #${i + 1} is ${Math.round(dur / 60)} minutes — may overwhelm some visitors`,
        affectedStops: [i],
        remediation: "Consider splitting into main + deeper layer",
      });
    }
  }

  const profileVariety = Math.min(100, Math.round((uniqueProfiles.size / 3) * 100));
  const overlongPenalty = overlong > 0 ? Math.min(30, overlong * 15) : 0;

  return Math.round(
    pacingCoverage * 0.4 + profileVariety * 0.3 + (100 - overlongPenalty) * 0.3,
  );
}

function evaluateCognitiveLoad(
  stops: ScriptedStop[],
  findings: EvalFinding[],
): number {
  let totalScore = 0;

  for (let i = 0; i < stops.length; i++) {
    const text = stops[i].guideScriptPlainText || "";
    const words = countWords(text);
    const sentences = countSentences(text);

    // Average words per sentence — ideal: 12-20
    const avgWordsPerSentence = sentences > 0 ? words / sentences : 0;

    // Named entities density (dates, proper nouns)
    const dates = (text.match(/\b\d{4}\b/g) || []).length;
    const properNouns = (text.match(/\b[A-Z][a-z]{2,}\s[A-Z][a-z]+/g) || []).length;
    const factDensity = (dates + properNouns) / Math.max(sentences, 1);

    let stopScore = 100;

    // Penalty for long sentences
    if (avgWordsPerSentence > 25) {
      stopScore -= 20;
      findings.push({
        ruleId: "A11Y-009",
        dimension: "accessibility",
        severity: "minor",
        description: `Stop #${i + 1} has long average sentences (${Math.round(avgWordsPerSentence)} words)`,
        affectedStops: [i],
        remediation: "Break long sentences into shorter ones (target: 12-20 words)",
      });
    }

    // Penalty for high fact density
    if (factDensity > 3) {
      stopScore -= 15;
      findings.push({
        ruleId: "A11Y-010",
        dimension: "accessibility",
        severity: "minor",
        description: `Stop #${i + 1} has high fact density (${Math.round(factDensity)} per sentence)`,
        affectedStops: [i],
        remediation: "Spread facts across more sentences or remove less important ones",
      });
    }

    // Penalty for very long stops (>200 words without break indication)
    if (words > 250 && !stops[i].guideScriptSSML?.includes('rate="slow"')) {
      stopScore -= 10;
    }

    totalScore += Math.max(0, stopScore);
  }

  return stops.length > 0 ? Math.round(totalScore / stops.length) : 0;
}
