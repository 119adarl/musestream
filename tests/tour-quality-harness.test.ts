/**
 * =============================================================================
 * AUTOMATED TOUR QUALITY HARNESS
 * =============================================================================
 *
 * A deterministic testing harness that verifies completed (scripted) tours
 * against strict quality criteria.  Runs against synthetic tour data that
 * exercises every check.
 *
 * Checks (all must pass for a tour to ship):
 *
 *   1. NARRATIVE HOOK   — every stop has a non-trivial storyHook / hook beat
 *   2. WALKING DIRECTIONS — walking commentary makes sense (present, non-empty,
 *      references gallery/space, bridges narrative)
 *   3. NARRATION LENGTH — average stop narration ≥ 45 seconds (~110 words)
 *   4. TRANSITIONS      — logical transitions between consecutive stops
 *   5. SSML USAGE       — voice scripts contain valid SSML tags
 *
 * The harness creates well-formed and deliberately broken tours, runs them
 * through the validator, and asserts pass/fail.
 *
 * Exits with code 1 on any failure.
 * =============================================================================
 */

import type {
  PlannedStop,
  PlannedTour,
  NarrativePhase,
  ExhibitData,
  WalkingCommentary,
  TourTheme,
} from "../src/lib/tour-planner";
import type {
  ScriptedStop,
  ScriptedTour,
} from "../src/lib/tour-scriptwriter";
import { describe, it, expect } from "vitest";

describe("Tour Quality Harness", () => {
  it("passes all assertions", () => {

// =============================================================================
// TEST FRAMEWORK
// =============================================================================

let passCount = 0;
let failCount = 0;

function assert(condition: boolean, label: string): void {
  if (condition) {
    passCount++;
    console.log(`  \x1b[32m✅ ${label}\x1b[0m`);
  } else {
    failCount++;
    console.error(`  \x1b[31m❌ ${label}\x1b[0m`);
  }
}

function section(name: string): void {
  console.log(`\n\x1b[1m── ${name} ${"─".repeat(60 - name.length)}\x1b[0m`);
}

// =============================================================================
// QUALITY HARNESS — the validator under test
// =============================================================================

/** Result of running the quality harness against one tour */
interface HarnessResult {
  passed: boolean;
  checks: HarnessCheck[];
  failedChecks: string[];
  summary: string;
}

interface HarnessCheck {
  id: string;
  name: string;
  passed: boolean;
  details: string;
  /** Affected stops (indices, 0-based) */
  affectedStops?: number[];
}

const WORDS_PER_MINUTE = 150;
const MIN_NARRATION_SECONDS = 45;
const MIN_NARRATION_WORDS = Math.ceil((MIN_NARRATION_SECONDS / 60) * WORDS_PER_MINUTE); // ~113

function countWords(text: string): number {
  if (!text) return 0;
  return text.replace(/<[^>]+>/g, "").trim().split(/\s+/).filter(w => w.length > 0).length;
}

function estimateDurationSec(wordCount: number): number {
  return Math.round((wordCount / WORDS_PER_MINUTE) * 60);
}

/**
 * Run ALL quality checks against a scripted tour.
 */
function runQualityHarness(tour: ScriptedTour): HarnessResult {
  const checks: HarnessCheck[] = [];

  // ═══════════════════════════════════════════════════════════════════════════
  // CHECK 1: NARRATIVE HOOK
  // Every stop must have a non-trivial narrative hook (≥ 8 words).
  // Sources: stop.narrativeBeats?.hook, stop.exhibit storyHook (from the
  // scriptwriter's story-first pattern), or the first sentence of the script.
  // ═══════════════════════════════════════════════════════════════════════════
  {
    const noHook: number[] = [];

    for (let i = 0; i < tour.stops.length; i++) {
      const stop = tour.stops[i];

      // Possible hook sources (checked in priority order)
      const hookText =
        stop.narrativeBeats?.hook ||
        stop.guideScriptPlainText?.split(/[.!?]+/)[0] ||
        "";
      const hookWords = countWords(hookText);

      if (hookWords < 8) {
        noHook.push(i);
      }
    }

    const passed = noHook.length === 0;
    checks.push({
      id: "narrative_hook",
      name: "Every stop has a narrative hook",
      passed,
      details: passed
        ? `All ${tour.stops.length} stops have hooks (≥ 8 words).`
        : `${noHook.length}/${tour.stops.length} stops lack a narrative hook: stop(s) ${noHook.map(i => `#${i + 1}`).join(", ")}.`,
      affectedStops: noHook.length > 0 ? noHook : undefined,
    });
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // CHECK 2: WALKING DIRECTIONS
  // Stops 2+ must have walking commentary that:
  //   a) exists and is non-empty
  //   b) has a passingBy section mentioning a physical space (gallery, floor, room, corridor, etc.)
  //   c) has a narrativeBridge that connects previous → next
  // ═══════════════════════════════════════════════════════════════════════════
  {
    const badWalking: number[] = [];
    const issues: string[] = [];

    for (let i = 1; i < tour.stops.length; i++) {
      const stop = tour.stops[i];
      const wc = stop.walkingCommentary;
      const wcSSML = stop.walkingCommentarySSML;
      const wcPlain = stop.walkingCommentaryPlainText;

      // Must have at least one of the walking commentary forms
      const hasStructured = wc && wc.passingBy && wc.narrativeBridge && wc.lookFor;
      const hasSSML = wcSSML && countWords(wcSSML) > 5;
      const hasPlain = wcPlain && countWords(wcPlain) > 5;

      if (!hasStructured && !hasSSML && !hasPlain) {
        badWalking.push(i);
        issues.push(`Stop #${i + 1} "${stop.exhibit.title}": no walking commentary.`);
        continue;
      }

      if (hasStructured) {
        // Validate passingBy references physical space
        const passingLower = wc!.passingBy.toLowerCase();
        const spatialTerms = /\b(gallery|room|floor|corridor|hall|wing|section|space|entrance|lobby|staircase|walk|steps)\b/;
        if (!spatialTerms.test(passingLower)) {
          badWalking.push(i);
          issues.push(`Stop #${i + 1}: passingBy doesn't reference a physical space.`);
          continue;
        }

        // Validate narrativeBridge is substantive
        if (countWords(wc!.narrativeBridge) < 5) {
          badWalking.push(i);
          issues.push(`Stop #${i + 1}: narrativeBridge is too short (${countWords(wc!.narrativeBridge)} words).`);
        }
      }
    }

    const totalWalkingStops = tour.stops.length - 1;
    const passRate = totalWalkingStops > 0
      ? (totalWalkingStops - badWalking.length) / totalWalkingStops
      : 1;
    const passed = passRate >= 0.8; // 80% of walking segments must pass

    checks.push({
      id: "walking_directions",
      name: "Walking directions make sense",
      passed,
      details: passed
        ? `${totalWalkingStops - badWalking.length}/${totalWalkingStops} walking segments valid.`
        : `${badWalking.length}/${totalWalkingStops} walking segments failed: ${issues.slice(0, 3).join(" ")}`,
      affectedStops: badWalking.length > 0 ? badWalking : undefined,
    });
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // CHECK 3: AVERAGE NARRATION LENGTH ≥ 45 seconds
  // Uses guideScriptDurationSec if available, falls back to word-count estimation.
  // ═══════════════════════════════════════════════════════════════════════════
  {
    const durations: number[] = [];
    const tooShort: number[] = [];

    for (let i = 0; i < tour.stops.length; i++) {
      const stop = tour.stops[i];
      const dur = stop.guideScriptDurationSec > 0
        ? stop.guideScriptDurationSec
        : estimateDurationSec(countWords(stop.guideScriptPlainText || stop.guideScriptSSML || ""));

      durations.push(dur);

      if (dur < MIN_NARRATION_SECONDS) {
        tooShort.push(i);
      }
    }

    const avgDuration = durations.length > 0
      ? Math.round(durations.reduce((a, b) => a + b, 0) / durations.length)
      : 0;

    const passed = avgDuration >= MIN_NARRATION_SECONDS;

    checks.push({
      id: "narration_length",
      name: `Average stop narration ≥ ${MIN_NARRATION_SECONDS}s`,
      passed,
      details: passed
        ? `Average narration is ${avgDuration}s (${tooShort.length} stop(s) individually under ${MIN_NARRATION_SECONDS}s).`
        : `Average narration is only ${avgDuration}s (need ≥ ${MIN_NARRATION_SECONDS}s). ` +
          `${tooShort.length}/${tour.stops.length} stops are too short.`,
      affectedStops: tooShort.length > 0 ? tooShort : undefined,
    });
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // CHECK 4: LOGICAL TRANSITIONS
  // Consecutive stops must have transitions that:
  //   a) exist (transitionFromPrevious or transitionToNext)
  //   b) are non-trivial (≥ 5 words)
  //   c) do NOT repeat the exact same phrase
  // ═══════════════════════════════════════════════════════════════════════════
  {
    const badTransitions: number[] = [];
    const issues: string[] = [];
    const seenPhrases = new Set<string>();

    for (let i = 0; i < tour.stops.length; i++) {
      const stop = tour.stops[i];
      const prevStop = i > 0 ? tour.stops[i - 1] : null;

      if (i === 0) continue; // First stop has no incoming transition

      // Check incoming transition
      const incomingTransition = stop.transitionFromPrevious || "";
      // Check outgoing from previous
      const outgoingTransition = prevStop?.transitionToNext || "";

      const hasIncoming = countWords(incomingTransition) >= 5;
      const hasOutgoing = countWords(outgoingTransition) >= 5;

      if (!hasIncoming && !hasOutgoing) {
        badTransitions.push(i);
        issues.push(`No transition between stop #${i} and #${i + 1}.`);
        continue;
      }

      // Check for duplicates
      const transText = (incomingTransition || outgoingTransition).toLowerCase().trim();
      if (seenPhrases.has(transText)) {
        badTransitions.push(i);
        issues.push(`Duplicate transition at stop #${i + 1}: "${transText.slice(0, 40)}…".`);
      }
      seenPhrases.add(transText);
    }

    const totalTransitions = Math.max(tour.stops.length - 1, 1);
    const passRate = (totalTransitions - badTransitions.length) / totalTransitions;
    const passed = passRate >= 0.75; // 75% of transitions must be valid

    checks.push({
      id: "logical_transitions",
      name: "Logical transitions between stops",
      passed,
      details: passed
        ? `${totalTransitions - badTransitions.length}/${totalTransitions} transitions are valid.`
        : `${badTransitions.length}/${totalTransitions} transitions failed: ${issues.slice(0, 3).join(" ")}`,
      affectedStops: badTransitions.length > 0 ? badTransitions : undefined,
    });
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // CHECK 5: SSML USAGE
  // Voice scripts must contain valid SSML:
  //   a) Wrapped in <speak>...</speak>
  //   b) Contains at least one <break> or <prosody> or <emphasis> tag
  //   c) No unclosed tags
  //   d) Checked for: guideScriptSSML, walkingCommentarySSML, opening, closing
  // ═══════════════════════════════════════════════════════════════════════════
  {
    const noSSML: number[] = [];
    const issues: string[] = [];
    let totalScriptsChecked = 0;
    let scriptsWithSSML = 0;

    // Check each stop's guideScriptSSML
    for (let i = 0; i < tour.stops.length; i++) {
      const stop = tour.stops[i];
      totalScriptsChecked++;

      const ssml = stop.guideScriptSSML || "";
      const ssmlCheck = checkSSMLValidity(ssml);

      if (ssmlCheck.valid) {
        scriptsWithSSML++;
      } else {
        noSSML.push(i);
        issues.push(`Stop #${i + 1} "${stop.exhibit.title}": ${ssmlCheck.reason}.`);
      }

      // Also check walkingCommentarySSML if present
      if (stop.walkingCommentarySSML) {
        totalScriptsChecked++;
        const wcCheck = checkSSMLValidity(stop.walkingCommentarySSML);
        if (wcCheck.valid) scriptsWithSSML++;
      }
    }

    // Check tour-level scripts
    for (const [label, script] of [
      ["opening", tour.openingScriptSSML],
      ["closing", tour.closingScriptSSML],
      ["orientation", tour.orientationScriptSSML],
      ["finalReflection", tour.finalReflectionScriptSSML],
    ] as const) {
      if (script) {
        totalScriptsChecked++;
        const check = checkSSMLValidity(script);
        if (check.valid) {
          scriptsWithSSML++;
        } else {
          issues.push(`Tour ${label}: ${check.reason}.`);
        }
      }
    }

    const passRate = totalScriptsChecked > 0 ? scriptsWithSSML / totalScriptsChecked : 0;
    const passed = passRate >= 0.9; // 90% of scripts must use valid SSML

    checks.push({
      id: "ssml_usage",
      name: "Voice scripts use valid SSML",
      passed,
      details: passed
        ? `${scriptsWithSSML}/${totalScriptsChecked} scripts use valid SSML.`
        : `Only ${scriptsWithSSML}/${totalScriptsChecked} scripts use valid SSML. ` +
          `${issues.slice(0, 3).join(" ")}`,
      affectedStops: noSSML.length > 0 ? noSSML : undefined,
    });
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // ASSEMBLE RESULT
  // ═══════════════════════════════════════════════════════════════════════════
  const failedChecks = checks.filter(c => !c.passed).map(c => c.id);
  const passed = failedChecks.length === 0;

  const summary = [
    `Tour Quality Harness: ${passed ? "PASS" : "FAIL"}`,
    ...checks.map(c => `  ${c.passed ? "✓" : "✗"} ${c.name}: ${c.details.slice(0, 80)}`),
    ...(failedChecks.length > 0 ? [`  Failed: ${failedChecks.join(", ")}`] : []),
  ].join("\n");

  return { passed, checks, failedChecks, summary };
}

// =============================================================================
// SSML VALIDITY CHECKER
// =============================================================================

function checkSSMLValidity(ssml: string): { valid: boolean; reason: string } {
  if (!ssml || ssml.trim().length === 0) {
    return { valid: false, reason: "empty script" };
  }

  // Must contain SSML tags (at minimum one of these)
  const hasBreak = /<break\b/i.test(ssml);
  const hasProsody = /<prosody\b/i.test(ssml);
  const hasEmphasis = /<emphasis\b/i.test(ssml);
  const hasSpeak = /<speak\b/i.test(ssml);

  if (!hasBreak && !hasProsody && !hasEmphasis && !hasSpeak) {
    return { valid: false, reason: "no SSML tags found (<break>, <prosody>, <emphasis>, <speak>)" };
  }

  // Check for unclosed tags (simple heuristic)
  const openTags = (ssml.match(/<(speak|prosody|emphasis|voice|p|s)\b/gi) || []).length;
  const closeTags = (ssml.match(/<\/(speak|prosody|emphasis|voice|p|s)>/gi) || []).length;
  // Self-closing break tags don't need closing
  if (openTags > 0 && closeTags === 0 && !hasBreak) {
    return { valid: false, reason: "has opening SSML tags but no closing tags" };
  }

  return { valid: true, reason: "valid" };
}

// =============================================================================
// MOCK TOUR BUILDERS
// =============================================================================

function makeExhibit(overrides: Partial<ExhibitData> = {}): ExhibitData {
  return {
    id: overrides.id || `ex-${Math.random().toString(36).slice(2, 6)}`,
    title: overrides.title || "Test Artwork",
    artist: overrides.artist || "Test Artist",
    date: overrides.date || "1850",
    period: overrides.period || "19th Century",
    medium: overrides.medium || "Oil on canvas",
    department: overrides.department || "Paintings",
    galleryLocation: overrides.galleryLocation || "Gallery 100",
    floor: overrides.floor || "1",
    description: overrides.description || "A remarkable piece.",
    dataSource: "museum-api",
    confidence: 0.9,
    ...overrides,
  };
}

function makeWalkingCommentary(overrides: Partial<WalkingCommentary> = {}): WalkingCommentary {
  return {
    passingBy: overrides.passingBy || "As we leave the gallery and walk through the corridor, notice the changing light.",
    narrativeBridge: overrides.narrativeBridge || "What we just saw raised a question. What we're walking toward might sharpen it.",
    lookFor: overrides.lookFor || "On your left, there's a small bronze that most people miss. Give it a glance.",
    previewNextIdea: overrides.previewNextIdea || "What's waiting for us next turns the story on its head.",
    contextualComparison: overrides.contextualComparison || "We're moving from marble to oil — a different material, a different way of thinking.",
    layers: overrides.layers || ["spatial-orientation", "narrative-bridge", "preview-next-idea", "contextual-comparison"] as any[],
  };
}

/**
 * Generate a realistic guideScriptSSML that meets all criteria.
 * ~60 seconds of speech (≈150 words).
 */
function makeGuideSSML(hookText: string, exhibitTitle: string): string {
  return `<speak>
  <prosody rate="medium" pitch="+1st">
    ${hookText}
  </prosody>
  <break time="800ms"/>
  <emphasis level="moderate">Notice the way light falls across the surface.</emphasis>
  <break time="500ms"/>
  This was created during a period of great upheaval. The artist was struggling with both
  personal demons and societal pressure. Every brushstroke here tells that story.
  <break time="600ms"/>
  <prosody rate="slow">
    Look closely at the lower left corner. See that small detail? It was added later,
    almost as an afterthought. But it changes everything about how we read this piece.
  </prosody>
  <break time="400ms"/>
  The human story here is universal. We all know what it feels like to pour ourselves
  into something, not knowing whether the world will understand.
  <break time="500ms"/>
  <prosody rate="medium">
    What you're looking at is "${exhibitTitle}". It survived wars, neglect, and a century
    of forgetting. The fact that you're standing here, seeing it now, is its own kind
    of miracle.
  </prosody>
  <break time="700ms"/>
  Take a moment with this one. There's no rush.
</speak>`;
}

function makeWalkingSSML(): string {
  return `<speak>
  <prosody rate="medium">As we walk through the gallery, notice how the space opens up around you.</prosody>
  <break time="400ms"/>
  What we just explored raised an important question. The next piece might offer a surprising answer.
  <break time="300ms"/>
  <emphasis level="reduced">On your left, there's something most visitors walk right past.</emphasis>
</speak>`;
}

function makeScriptedStop(
  order: number,
  phase: NarrativePhase,
  exhibitOverrides: Partial<ExhibitData> = {},
  overrides: Partial<ScriptedStop> = {},
): ScriptedStop {
  const exhibit = makeExhibit(exhibitOverrides);
  const hookText = overrides.narrativeBeats?.hook
    || "Imagine standing here four hundred years ago. A young artist, barely twenty, made a choice that would echo through centuries.";
  const ssml = overrides.guideScriptSSML || makeGuideSSML(hookText, exhibit.title);
  const plainText = overrides.guideScriptPlainText || ssml.replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();
  const wordCount = countWords(plainText);

  return {
    order,
    phase,
    exhibit,
    narrativeRole: "deep-dive" as any,
    narrativeRoleExplanation: "Supporting the theme",
    storyThreadLinks: [],
    sensoryCue: { channel: "sight" as any, spokenCue: "Notice the interplay of colour across the surface." },
    emotionalIntent: "curiosity" as any,
    rhythmProfile: "standard" as any,
    memoryAnchor: { anchor: "Think of this room as a conversation frozen mid-sentence." },
    existentialContext: { whyStillMatters: "We keep coming back to this because the question it asks hasn't been answered yet." },
    temporalModulation: { scale: "compress" as any, spokenCue: "Five hundred years collapse into this one look." },
    personalization: { adaptations: [{ dimension: "depthAppetite" as any, trigger: "low" as any, action: { durationFactor: 0.65, description: "Brevity mode." } }], allowExplicitQuestion: false },
    visitorMirroring: { context: "solo" as any, spokenCue: "This moment is entirely yours — no one else sees it the same way.", framingStyle: "quiet second-person, introspective invitation" },
    tourAct: 1 as any,
    spatialNarrative: { cues: ["threshold" as any], spokenIntegration: "Every room tells its own version of the story.", narrativePurpose: "Default spatial awareness — space always participates." },
    guideConfidence: { confidenceLevel: "measured" as any, toneMarker: "thoughtful pacing, slight pauses", calibrationReason: "Default measured confidence — balanced authority." },
    transitionFromPrevious: order > 1
      ? "The thread from what we just saw continues here, but with a twist."
      : undefined,
    transitionToNext: "What comes next takes this question further.",
    emotionalTone: "wonder" as any,
    vividDetail: "The light catches a hidden detail in the lower left.",
    humanConnection: "The artist's personal struggle is visible in every mark.",
    meaningLayers: {
      surface: { text: "Surface meaning.", durationSec: 15 },
      human: { text: "Deep human meaning.", durationSec: 20 },
      defaultLayers: [1, 3],
    },
    guideIntuition: { skipAllowed: false, intuitionType: "essential" },
    environment: { timeOfDay: "afternoon" as any, crowdLevel: "moderate" as any, lightCondition: "natural" as any },
    durationMin: 5,
    provenance: { type: "museum-verified" as any, confidence: "high" as any, sources: [] },
    narrativeBeats: {
      hook: hookText,
      conflict: "An unexpected tension that the artist never resolved.",
      connection: "This connects to everything we've been exploring.",
      reflection: "Take a moment to sit with what this means.",
    },
    walkingCommentary: order > 1 ? makeWalkingCommentary() : undefined,
    walkingCommentarySSML: order > 1 ? makeWalkingSSML() : undefined,
    walkingCommentaryPlainText: order > 1 ? "As we walk through the gallery, notice how the space changes." : undefined,
    guideScriptSSML: ssml,
    guideScriptPlainText: plainText,
    guideScriptDurationSec: estimateDurationSec(wordCount),
    spokenLayers: { surface: true, deeper: false, human: true, deeperOffered: true },
    ...overrides,
  } as ScriptedStop;
}

function makeScriptedTour(
  stops: ScriptedStop[],
  tourOverrides: Partial<ScriptedTour> = {},
): ScriptedTour {
  const theme: TourTheme = {
    id: "human-condition",
    name: "What It Means to Be Human",
    centralQuestion: "What connects us across centuries?",
    openingHook: "Every piece here was made by human hands.",
    closingReflection: "These stories are part of you now.",
    keywords: ["human", "life"],
  };

  return {
    theme,
    museum: { id: "test-museum", name: "Test Museum", city: "Test City" },
    language: "en",
    tourMode: "standard",
    narrativeQuestion: {
      question: "What connects us?",
      shortForm: "What connects us?",
      threads: [],
    },
    emotionalArc: {
      startingPoint: "You walked in as a stranger.",
      trajectory: "curiosity → wonder → recognition",
      peak: "The moment of recognition.",
      resolution: "You leave different.",
    },
    orientation: {
      museumPosition: "You're standing in the grand hall.",
      storyPreview: "Today we explore humanity across centuries.",
      surprisingTeasers: ["One piece here was nearly destroyed.", "Another was hidden for 200 years."],
    },
    opening: {
      hook: theme.openingHook,
      themeIntro: `Today's theme: ${theme.name}.`,
      promise: "I'll show you 6 remarkable pieces.",
      arcIntro: "You walked in as a stranger.",
    },
    stops,
    closing: {
      narrativeReturn: "We started with a question — and now it's deeper than before.",
      modernConnection: "What we explored today isn't locked behind these walls. It's alive in your world.",
      lingeringThought: "Every brushstroke was a heartbeat.",
      thankyou: "Thank you for walking with me today.",
    },
    afterYouLeave: "When you step outside, look at the first face you see. Really look. That's what this was all about.",
    finalReflection: {
      universalTheme: "Art survives because humans need to be remembered.",
      momentOfReflection: "What stays with you from today?",
      lastingImpression: "These stories are now part of yours.",
    },
    estimatedDurationMin: 60,
    stopCount: stops.length,
    orientationScriptSSML: `<speak><prosody rate="slow">Welcome to the museum. Let me orient you before we begin.</prosody><break time="500ms"/>Today we explore what it means to be human, through six remarkable objects.</speak>`,
    orientationPlainText: "Welcome to the museum. Let me orient you before we begin. Today we explore what it means to be human, through six remarkable objects.",
    openingScriptSSML: `<speak><prosody rate="medium">${theme.openingHook}</prosody><break time="800ms"/>Today's theme: ${theme.name}.</speak>`,
    closingScriptSSML: `<speak><prosody rate="slow">${theme.closingReflection}</prosody><break time="1000ms"/>Thank you for walking with me today.</speak>`,
    finalReflectionScriptSSML: `<speak><prosody rate="x-slow">Art survives because humans need to be remembered.</prosody><break time="1500ms"/>What stays with you?</speak>`,
    finalReflectionPlainText: "Art survives because humans need to be remembered. What stays with you?",
    reflectiveConclusionSSML: `<speak><prosody rate="slow">Now that we've walked through this together, take one moment.</prosody><break time="1000ms"/>These stories are now part of yours.</speak>`,
    reflectiveConclusionPlainText: "Now that we've walked through this together, take one moment. These stories are now part of yours.",
    afterYouLeaveSSML: `<speak><break time="2000ms"/><prosody rate="x-slow" volume="x-soft" pitch="-3st">When you step outside, look at the first face you see. Really look.</prosody><break time="3000ms"/></speak>`,
    afterYouLeavePlainText: "When you step outside, look at the first face you see. Really look. That's what this was all about.",
    accessPolicy: { core: "free", premiumFeatures: [] },
    ...tourOverrides,
  } as unknown as ScriptedTour;
}

// =============================================================================
// TEST: Well-formed tour passes all checks
// =============================================================================

section("Well-formed tour — passes all checks");

{
  const uniqueTransitions = [
    undefined, // stop 1 has no incoming transition
    "From the ancient world, we now step into classical Greece and a completely different approach.",
    "The thread from Greece continues into northern Europe, where light became everything.",
    "Everything so far has been building to this next moment in the tour.",
    "The emotional intensity rises even higher as we approach the heart of the story.",
    "After that crescendo, we arrive at a quieter, more contemplative space.",
  ];

  const stops = [
    makeScriptedStop(1, "orientation", { title: "Ancient Sarcophagus", department: "Egyptian" }, { transitionFromPrevious: uniqueTransitions[0] }),
    makeScriptedStop(2, "rising", { title: "Greek Amphora", department: "Greek" }, { transitionFromPrevious: uniqueTransitions[1] }),
    makeScriptedStop(3, "rising", { title: "Vermeer's Girl", department: "European" }, { transitionFromPrevious: uniqueTransitions[2] }),
    makeScriptedStop(4, "climax", { title: "Starry Night", department: "Modern" }, { transitionFromPrevious: uniqueTransitions[3] }),
    makeScriptedStop(5, "climax", { title: "Guernica", department: "Modern" }, { transitionFromPrevious: uniqueTransitions[4] }),
    makeScriptedStop(6, "reflection", { title: "Rothko Untitled", department: "Contemporary" }, { transitionFromPrevious: uniqueTransitions[5] }),
  ];

  const tour = makeScriptedTour(stops);
  const result = runQualityHarness(tour);

  console.log(result.summary);

  assert(result.passed, "well-formed tour passes overall");
  assert(result.failedChecks.length === 0, "no failed checks");
  for (const check of result.checks) {
    assert(check.passed, `  check "${check.id}" passes`);
  }
}

// =============================================================================
// TEST: Missing narrative hooks → fails
// =============================================================================

section("Missing hooks — fails narrative_hook check");

{
  const stops = [
    makeScriptedStop(1, "orientation", {}, {
      narrativeBeats: { hook: "", conflict: "x", connection: "x", reflection: "x" },
      guideScriptPlainText: "", // empty first sentence too
      guideScriptSSML: `<speak><break time="500ms"/></speak>`,
      guideScriptDurationSec: 50,
    }),
    makeScriptedStop(2, "rising", {}, {
      narrativeBeats: { hook: "Short", conflict: "x", connection: "x", reflection: "x" },
    }),
    makeScriptedStop(3, "climax"),
    makeScriptedStop(4, "reflection"),
  ];

  const tour = makeScriptedTour(stops);
  const result = runQualityHarness(tour);
  const hookCheck = result.checks.find(c => c.id === "narrative_hook")!;

  assert(!hookCheck.passed, "narrative_hook check fails");
  assert(hookCheck.affectedStops!.length >= 1, "identifies stops without hooks");
}

// =============================================================================
// TEST: Missing walking directions → fails
// =============================================================================

section("Missing walking directions — fails walking_directions check");

{
  const stops = [
    makeScriptedStop(1, "orientation"),
    makeScriptedStop(2, "rising", {}, {
      walkingCommentary: undefined,
      walkingCommentarySSML: undefined,
      walkingCommentaryPlainText: undefined,
    }),
    makeScriptedStop(3, "rising", {}, {
      walkingCommentary: undefined,
      walkingCommentarySSML: undefined,
      walkingCommentaryPlainText: undefined,
    }),
    makeScriptedStop(4, "climax"),
    makeScriptedStop(5, "reflection"),
  ];

  const tour = makeScriptedTour(stops);
  const result = runQualityHarness(tour);
  const walkCheck = result.checks.find(c => c.id === "walking_directions")!;

  assert(!walkCheck.passed, "walking_directions check fails");
  assert(walkCheck.affectedStops!.includes(1), "identifies stop #2 as missing walking");
  assert(walkCheck.affectedStops!.includes(2), "identifies stop #3 as missing walking");
}

// =============================================================================
// TEST: Walking directions with no spatial reference → fails
// =============================================================================

section("Walking directions without spatial terms — fails");

{
  const stops = [
    makeScriptedStop(1, "orientation"),
    makeScriptedStop(2, "rising", {}, {
      walkingCommentary: {
        passingBy: "Think about what you just experienced.",  // no spatial term!
        narrativeBridge: "The theme continues in a new direction here.",
        lookFor: "Something interesting awaits.",
        layers: ["spatial-orientation", "narrative-bridge"] as any[],
      },
      walkingCommentarySSML: undefined,
      walkingCommentaryPlainText: undefined,
    }),
    makeScriptedStop(3, "climax"),
    makeScriptedStop(4, "reflection"),
  ];

  const tour = makeScriptedTour(stops);
  const result = runQualityHarness(tour);
  const walkCheck = result.checks.find(c => c.id === "walking_directions")!;

  assert(walkCheck.affectedStops !== undefined && walkCheck.affectedStops.includes(1),
    "detects walking commentary without spatial reference");
}

// =============================================================================
// TEST: Too-short narration → fails narration_length check
// =============================================================================

section("Short narration — fails narration_length check");

{
  const shortSSML = `<speak><prosody rate="fast">Look at this. Nice piece.</prosody></speak>`;
  const stops = [
    makeScriptedStop(1, "orientation", {}, {
      guideScriptSSML: shortSSML,
      guideScriptPlainText: "Look at this. Nice piece.",
      guideScriptDurationSec: 5,
    }),
    makeScriptedStop(2, "rising", {}, {
      guideScriptSSML: shortSSML,
      guideScriptPlainText: "Look at this. Nice piece.",
      guideScriptDurationSec: 5,
    }),
    makeScriptedStop(3, "climax", {}, {
      guideScriptSSML: shortSSML,
      guideScriptPlainText: "Look at this. Nice piece.",
      guideScriptDurationSec: 5,
    }),
    makeScriptedStop(4, "reflection", {}, {
      guideScriptSSML: shortSSML,
      guideScriptPlainText: "Look at this. Nice piece.",
      guideScriptDurationSec: 5,
    }),
  ];

  const tour = makeScriptedTour(stops);
  const result = runQualityHarness(tour);
  const lengthCheck = result.checks.find(c => c.id === "narration_length")!;

  assert(!lengthCheck.passed, "narration_length check fails for short scripts");
  assert(lengthCheck.details.includes("only"), "details mention the low average");
}

// =============================================================================
// TEST: Missing transitions → fails logical_transitions check
// =============================================================================

section("Missing transitions — fails logical_transitions check");

{
  const stops = [
    makeScriptedStop(1, "orientation"),
    makeScriptedStop(2, "rising", {}, {
      transitionFromPrevious: undefined,
    }),
    makeScriptedStop(3, "rising", {}, {
      transitionFromPrevious: "",
    }),
    makeScriptedStop(4, "climax", {}, {
      transitionFromPrevious: undefined,
    }),
    makeScriptedStop(5, "reflection"),
  ];

  // Also clear outgoing transitions from the stops before
  stops[0].transitionToNext = "";
  stops[1].transitionToNext = "";
  stops[2].transitionToNext = "";

  const tour = makeScriptedTour(stops);
  const result = runQualityHarness(tour);
  const transCheck = result.checks.find(c => c.id === "logical_transitions")!;

  assert(!transCheck.passed, "logical_transitions check fails");
  assert(transCheck.affectedStops!.length >= 2, "identifies multiple missing transitions");
}

// =============================================================================
// TEST: Duplicate transitions → fails logical_transitions check
// =============================================================================

section("Duplicate transitions — detected");

{
  const dup = "The thread we started continues.";
  const stops = [
    makeScriptedStop(1, "orientation"),
    makeScriptedStop(2, "rising", {}, { transitionFromPrevious: dup }),
    makeScriptedStop(3, "rising", {}, { transitionFromPrevious: dup }),
    makeScriptedStop(4, "climax", {}, { transitionFromPrevious: dup }),
    makeScriptedStop(5, "reflection", {}, { transitionFromPrevious: dup }),
  ];

  const tour = makeScriptedTour(stops);
  const result = runQualityHarness(tour);
  const transCheck = result.checks.find(c => c.id === "logical_transitions")!;

  assert(transCheck.affectedStops !== undefined && transCheck.affectedStops.length >= 1,
    "detects at least one duplicate transition");
}

// =============================================================================
// TEST: No SSML tags → fails ssml_usage check
// =============================================================================

section("No SSML — fails ssml_usage check");

{
  const plainScript = "This is just plain text with no SSML tags at all. It sounds like a robot reading a script.";
  const stops = [
    makeScriptedStop(1, "orientation", {}, {
      guideScriptSSML: plainScript,
      guideScriptPlainText: plainScript,
      guideScriptDurationSec: 50,
    }),
    makeScriptedStop(2, "rising", {}, {
      guideScriptSSML: plainScript,
      guideScriptPlainText: plainScript,
      guideScriptDurationSec: 50,
    }),
    makeScriptedStop(3, "climax", {}, {
      guideScriptSSML: plainScript,
      guideScriptPlainText: plainScript,
      guideScriptDurationSec: 50,
    }),
    makeScriptedStop(4, "reflection", {}, {
      guideScriptSSML: plainScript,
      guideScriptPlainText: plainScript,
      guideScriptDurationSec: 50,
    }),
  ];

  const tour = makeScriptedTour(stops, {
    openingScriptSSML: plainScript,
    closingScriptSSML: plainScript,
    orientationScriptSSML: plainScript,
    finalReflectionScriptSSML: plainScript,
  });
  const result = runQualityHarness(tour);
  const ssmlCheck = result.checks.find(c => c.id === "ssml_usage")!;

  assert(!ssmlCheck.passed, "ssml_usage check fails for plain text");
}

// =============================================================================
// TEST: SSML with only <break> tags → passes
// =============================================================================

section("SSML with break tags only — passes");

{
  const breakOnlySSML = `<speak>Here is the story. <break time="500ms"/> It continues here. <break time="300ms"/> And concludes. A piece that changed everything when it first appeared. The world noticed.</speak>`;
  const stops = [
    makeScriptedStop(1, "orientation", {}, {
      guideScriptSSML: breakOnlySSML,
      guideScriptDurationSec: 50,
    }),
    makeScriptedStop(2, "rising"),
    makeScriptedStop(3, "climax"),
    makeScriptedStop(4, "reflection"),
  ];

  const tour = makeScriptedTour(stops);
  const result = runQualityHarness(tour);
  const ssmlCheck = result.checks.find(c => c.id === "ssml_usage")!;

  assert(ssmlCheck.passed, "SSML with break tags passes");
}

// =============================================================================
// TEST: Empty script → fails ssml_usage
// =============================================================================

section("Empty SSML script — fails");

{
  const stops = [
    makeScriptedStop(1, "orientation", {}, {
      guideScriptSSML: "",
      guideScriptPlainText: "",
      guideScriptDurationSec: 0,
    }),
    makeScriptedStop(2, "rising"),
    makeScriptedStop(3, "climax"),
    makeScriptedStop(4, "reflection"),
  ];

  const tour = makeScriptedTour(stops);
  const result = runQualityHarness(tour);
  const ssmlCheck = result.checks.find(c => c.id === "ssml_usage")!;

  // At least one stop has empty SSML
  assert(ssmlCheck.affectedStops !== undefined && ssmlCheck.affectedStops.includes(0),
    "identifies stop with empty SSML");
}

// =============================================================================
// TEST: Partially valid tour — overall fails
// =============================================================================

section("Partially failing tour — overall fails");

{
  const shortPlain = "Short.";
  const shortSSML = shortPlain; // no SSML tags
  const stops = [
    makeScriptedStop(1, "orientation", {}, {
      guideScriptSSML: shortSSML,
      guideScriptPlainText: shortPlain,
      guideScriptDurationSec: 3,
      narrativeBeats: { hook: "", conflict: "", connection: "", reflection: "" },
      walkingCommentary: undefined,
      walkingCommentarySSML: undefined,
      walkingCommentaryPlainText: undefined,
      transitionFromPrevious: undefined,
    }),
    makeScriptedStop(2, "rising", {}, {
      guideScriptSSML: shortSSML,
      guideScriptPlainText: shortPlain,
      guideScriptDurationSec: 3,
      narrativeBeats: { hook: "", conflict: "", connection: "", reflection: "" },
      walkingCommentary: undefined,
      walkingCommentarySSML: undefined,
      walkingCommentaryPlainText: undefined,
      transitionFromPrevious: undefined,
    }),
    makeScriptedStop(3, "climax"),
    makeScriptedStop(4, "reflection"),
  ];
  stops[0].transitionToNext = "";
  stops[1].transitionToNext = "";

  const tour = makeScriptedTour(stops);
  const result = runQualityHarness(tour);

  assert(!result.passed, "partially broken tour fails overall");
  assert(result.failedChecks.length >= 2, `at least 2 checks failed (got ${result.failedChecks.length})`);
}

// =============================================================================
// TEST: checkSSMLValidity directly
// =============================================================================

section("checkSSMLValidity — unit tests");

{
  assert(
    checkSSMLValidity(`<speak>Hello <break time="500ms"/> world</speak>`).valid,
    "valid SSML passes",
  );
  assert(
    checkSSMLValidity("").valid === false,
    "empty string fails",
  );
  assert(
    checkSSMLValidity("No tags here at all just plain text").valid === false,
    "plain text fails",
  );
  assert(
    checkSSMLValidity(`<speak>Just speak wrapper, no prosody</speak>`).valid,
    "speak-only SSML passes",
  );
  assert(
    checkSSMLValidity(`<emphasis level="strong">Important</emphasis>`).valid,
    "emphasis-only passes",
  );
  assert(
    checkSSMLValidity(`<break time="300ms"/>`).valid,
    "break-only passes (self-closing)",
  );
}

// =============================================================================
// TEST: Harness result shape
// =============================================================================

section("HarnessResult shape");

{
  const stops = [
    makeScriptedStop(1, "orientation"),
    makeScriptedStop(2, "rising"),
    makeScriptedStop(3, "climax"),
    makeScriptedStop(4, "reflection"),
  ];
  const tour = makeScriptedTour(stops);
  const result = runQualityHarness(tour);

  assert(typeof result.passed === "boolean", "passed is boolean");
  assert(Array.isArray(result.checks), "checks is array");
  assert(result.checks.length === 5, "exactly 5 checks");
  assert(typeof result.summary === "string", "summary is string");
  assert(result.summary.includes("Tour Quality Harness"), "summary has header");

  const checkIds = result.checks.map(c => c.id);
  assert(checkIds.includes("narrative_hook"), "includes narrative_hook check");
  assert(checkIds.includes("walking_directions"), "includes walking_directions check");
  assert(checkIds.includes("narration_length"), "includes narration_length check");
  assert(checkIds.includes("logical_transitions"), "includes logical_transitions check");
  assert(checkIds.includes("ssml_usage"), "includes ssml_usage check");
}

// =============================================================================
// TEST: Single-stop tour (edge case)
// =============================================================================

section("Edge case — single stop");

{
  const stops = [makeScriptedStop(1, "orientation")];
  const tour = makeScriptedTour(stops);
  const result = runQualityHarness(tour);

  assert(typeof result.passed === "boolean", "handles single-stop tour");
  // Walking directions check should pass (no walking needed for 1 stop)
  const walkCheck = result.checks.find(c => c.id === "walking_directions")!;
  assert(walkCheck.passed, "walking check passes for single stop (no walking needed)");
}

// =============================================================================
// TEST: Narration > 45s on average but some short → still passes
// =============================================================================

section("Mixed-length narration — passes if average is ≥ 45s");

{
  const stops = [
    makeScriptedStop(1, "orientation", {}, { guideScriptDurationSec: 60 }),
    makeScriptedStop(2, "rising", {}, { guideScriptDurationSec: 30 }),  // short
    makeScriptedStop(3, "climax", {}, { guideScriptDurationSec: 70 }),
    makeScriptedStop(4, "reflection", {}, { guideScriptDurationSec: 55 }),
  ];

  const tour = makeScriptedTour(stops);
  const result = runQualityHarness(tour);
  const lengthCheck = result.checks.find(c => c.id === "narration_length")!;

  // Average = (60+30+70+55)/4 = 53.75 ≥ 45
  assert(lengthCheck.passed, "average ≥ 45s passes even with one short stop");
  assert(lengthCheck.affectedStops !== undefined && lengthCheck.affectedStops.includes(1),
    "still identifies the individually short stop");
}

// =============================================================================
// RESULTS
// =============================================================================

console.log(
  `\n\x1b[1m${"═".repeat(72)}\x1b[0m`,
);
console.log(
  `\x1b[1m  TOUR QUALITY HARNESS TESTS: ${passCount} passed, ${failCount} failed\x1b[0m`,
);
console.log(
  `\x1b[1m${"═".repeat(72)}\x1b[0m\n`,
);

if (failCount > 0) {
}


    expect(failCount).toBe(0);
  });
});
