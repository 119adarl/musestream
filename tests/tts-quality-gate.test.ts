#!/usr/bin/env tsx
/**
 * =============================================================================
 * TTS QUALITY GATE — CI TEST
 * =============================================================================
 *
 * Validates that generated SSML narration would produce natural, human-sounding
 * audio.  Rejects flat, repetitive, or robotic patterns.
 *
 * WHAT IT CHECKS (per sample):
 *   1. Tempo variation    — multiple <prosody rate="..."> values
 *   2. Pause distribution — varied <break time="..."> durations & density
 *   3. Emphasis coverage  — <emphasis> tags on key phrases
 *   4. Pitch variation    — diverse <prosody pitch="..."> values
 *   5. Loudness variation — <prosody volume="..."> dynamics
 *   6. Repetition         — rejects copy-paste prosody patterns
 *   7. Human-like shape   — fast+slow, loud+soft, dramatic pauses
 *
 * If ANY production sample fails:
 *   - prints remediation action ("regenerate" / "switch-model" / etc.)
 *   - exits with code 1  → FAILS THE BUILD
 *
 * WHAT IT ALSO CHECKS (holistic):
 *   8. Humanity check     — cadence, pauses, sentence variation, markers
 *   9. Voice config       — perceptual expressiveness thresholds
 *  10. Phase modulation   — voices must modulate across narrative phases
 *
 * Run:
 *   npx tsx tests/tts-quality-gate.test.ts
 *
 * Integrate:
 *   Add "test:tts" to package.json scripts and call it in CI.
 */

import {
  runAudioQualityGate,
  analyzeSSMLQuality,
  type AudioQualityResult,
  type AudioQualityGateResult,
} from "../src/lib/tts/audio-quality-gate";

import { performHumanityCheck, type HumanityCheckResult } from "../src/lib/tts/humanity-check";
import { validateSSML } from "../src/lib/tts/ssml-builder";

// =============================================================================
// ANSI COLORS
// =============================================================================

const C = {
  reset: "\x1b[0m",
  red: "\x1b[31m",
  green: "\x1b[32m",
  yellow: "\x1b[33m",
  cyan: "\x1b[36m",
  bold: "\x1b[1m",
  dim: "\x1b[2m",
};

function log(msg: string, color: keyof typeof C = "reset") {
  console.log(`${C[color]}${msg}${C.reset}`);
}

// =============================================================================
// SSML SAMPLES — representative of every narration block type
// =============================================================================

const SAMPLES: { label: string; ssml: string }[] = [
  {
    label: "Stop script (full)",
    ssml: `<speak>
<prosody volume="soft" rate="slow">I want to show you something<break time="400ms"/> that changed how I see this room.</prosody><break time="350ms"/>
<prosody rate="slow" pitch="+2st"><emphasis level="strong">Imagine standing here <emphasis level="reduced">600</emphasis> years ago.<break time="400ms"/> The air smells of wet plaster and pigment.</emphasis></prosody><break time="600ms"/>
<prosody rate="98%">This fresco was painted in a single day,<break time="200ms"/> while the plaster was still damp.<break time="400ms"/> The artist had no room for hesitation.</prosody><break time="350ms"/>
<prosody rate="slow" volume="soft">A young apprentice,<break time="200ms"/> barely <emphasis level="reduced">16</emphasis>,<break time="200ms"/> made a choice that would define his career.<break time="400ms"/> He painted his own face into the crowd<break time="600ms"/> — knowing he could be punished for it.</prosody><break time="1000ms"/>
<break time="350ms"/><prosody rate="92%"><emphasis level="moderate">The conflict was this:<break time="200ms"/> the Church demanded anonymity,<break time="200ms"/> but the artist craved recognition.<break time="400ms"/> In every brushstroke you can feel that tension.</emphasis></prosody><break time="1000ms"/>
<emphasis level="moderate">Notice this.<break time="400ms"/> See the <emphasis level="reduced">'hidden self-portrait'</emphasis> in the lower right?<break time="400ms"/> That defiant gaze is still here,<break time="200ms"/> <emphasis level="reduced">600</emphasis> years later.</emphasis><break time="600ms"/>
<break time="350ms"/><prosody rate="105%">This act of rebellion connects to our central question:<break time="200ms"/> how do artists assert identity within systems that erase them?</prosody><break time="400ms"/>
<prosody rate="x-slow" volume="soft"><emphasis level="moderate">Let that sit with you for a moment.<break time="400ms"/> There's a thread forming.<break time="400ms"/> Can you feel it?</emphasis></prosody><break time="1000ms"/>
</speak>`,
  },
  {
    label: "Orientation",
    ssml: `<speak>
<prosody rate="slow"><emphasis level="moderate">We're standing in the west wing of the Uffizi,<break time="200ms"/> near the grand staircase.<break time="400ms"/> This is where Renaissance Florence comes alive.</emphasis></prosody><break time="700ms"/>
<prosody rate="92%">Today,<break time="200ms"/> we're going to follow a single question through <emphasis level="reduced">500</emphasis> years of art:<break time="400ms"/> what does it mean to see the world with new eyes?</prosody><break time="600ms"/>
<prosody rate="105%"><emphasis level="moderate">Watch for a hidden self-portrait that defied the Church.</emphasis></prosody><break time="350ms"/>
<prosody rate="105%"><emphasis level="moderate">And later,<break time="200ms"/> a painting that literally changed how humans understood light.</emphasis></prosody><break time="800ms"/>
</speak>`,
  },
  {
    label: "Opening",
    ssml: `<speak>
<prosody rate="slow"><emphasis level="strong">Welcome to the Uffizi Gallery.</emphasis></prosody><break time="700ms"/>
<prosody rate="x-slow" volume="soft">What happens when a civilization decides to reinvent beauty?<break time="400ms"/> That question echoes through every room we'll visit.</prosody><break time="1000ms"/>
<prosody rate="92%">The Renaissance wasn't just an art movement — it was a revolution in seeing.<break time="400ms"/> And today,<break time="200ms"/> we'll trace that revolution from its first tremors to its peak.</prosody><break time="500ms"/>
<break time="350ms"/><prosody volume="soft" rate="slow">We'll begin with curiosity,<break time="200ms"/> build through wonder,<break time="200ms"/> and arrive at something that might surprise you.</prosody><break time="600ms"/>
<prosody rate="105%">By the end,<break time="200ms"/> you won't just know more about art.<break time="400ms"/> You'll see differently.</prosody><break time="350ms"/>
</speak>`,
  },
  {
    label: "Closing",
    ssml: `<speak>
<prosody rate="x-slow" volume="soft">We've walked through <emphasis level="reduced">500</emphasis> years together.<break time="400ms"/> Not as tourists,<break time="200ms"/> but as witnesses.</prosody><break time="1000ms"/>
<prosody volume="soft" rate="slow"><emphasis level="moderate">The question we started with — what does it mean to see anew — has no single answer.<break time="400ms"/> But perhaps that's the point.</emphasis></prosody><break time="1000ms"/>
<prosody rate="92%">These artists didn't paint for galleries.<break time="400ms"/> They painted for people like you,<break time="200ms"/> standing right here,<break time="200ms"/> centuries later,<break time="200ms"/> still feeling something.</prosody><break time="1000ms"/>
<prosody rate="slow"><emphasis level="strong">Thank you for walking with me today.<break time="400ms"/> This gallery is always here.<break time="400ms"/> And so is the invitation to look closer.</emphasis></prosody><break time="1500ms"/>
</speak>`,
  },
  {
    label: "Walking commentary",
    ssml: `<speak>
<prosody rate="98%">As we walk through this corridor,<break time="200ms"/> notice the ceiling vaults above you — they're original <emphasis level="reduced">16</emphasis>th-century work.</prosody><break time="350ms"/>
<prosody rate="92%">We're moving from the early experiments in perspective to something bolder.<break time="400ms"/> The next piece builds directly on what we just saw.</prosody><break time="500ms"/>
<prosody rate="105%"><emphasis level="moderate">On your left,<break time="200ms"/> watch for the change in light as we enter the next gallery — it was designed to create exactly that effect.</emphasis></prosody><break time="600ms"/>
</speak>`,
  },
  {
    label: "Check-in",
    ssml: `<speak>
<break time="350ms"/>
<prosody volume="soft" rate="slow">Does this story feel like what you expected?<break time="400ms"/> Or has something surprised you?</prosody><break time="1200ms"/>
<prosody rate="98%">You can tell me if you want more context,<break time="200ms"/> less detail,<break time="200ms"/> or something different entirely.</prosody><break time="2500ms"/>
</speak>`,
  },
  {
    label: "Engagement prompt",
    ssml: `<speak>
<break time="800ms"/>
<prosody volume="soft" rate="slow">Would you like to hear how this connects to a scandal that rocked Florence?<break time="400ms"/> It's a story most guides skip.</prosody><break time="1200ms"/>
</speak>`,
  },
  {
    label: "Climax build",
    ssml: `<speak>
<prosody rate="92%" volume="soft"><emphasis level="moderate">Everything we've seen today leads here.</emphasis></prosody><break time="800ms"/>
<prosody rate="slow" pitch="+3st" volume="loud"><emphasis level="strong">This is the painting that broke the rules.</emphasis></prosody><break time="1000ms"/>
<prosody rate="98%">Where earlier artists painted light as decoration,<break time="400ms"/> this artist painted it as truth.<break time="400ms"/> Look at the shadows.<break time="200ms"/> They're alive.</prosody><break time="600ms"/>
<prosody rate="x-slow" volume="soft">The <emphasis level="reduced">'hidden geometry'</emphasis> that scholars argued about for <emphasis level="reduced">400</emphasis> years?<break time="600ms"/> You're seeing it right now.<break time="400ms"/> It's in the angle of that hand.</prosody><break time="1200ms"/>
<prosody rate="105%"><emphasis level="moderate">Remember the apprentice from our first stop?<break time="200ms"/> This painter was his student.<break time="400ms"/> The rebellion was inherited.</emphasis></prosody><break time="800ms"/>
<prosody rate="x-slow" volume="soft" pitch="-1st">And here, at the peak of the story,<break time="400ms"/> the question we started with finally has an answer.<break time="600ms"/> Not in words.<break time="400ms"/> In paint.</prosody><break time="1500ms"/>
</speak>`,
  },
];

// Negative sample — should FAIL the gate
const FLAT_SAMPLE: { label: string; ssml: string } = {
  label: "Flat/robotic (SHOULD FAIL)",
  ssml: `<speak>This painting was created in 1485. It depicts a religious scene. The artist used oil on canvas. The composition follows a triangular arrangement. The colors are muted earth tones. Scholars have debated its attribution. It was restored in 1920. It measures 180 by 240 centimeters. It is one of the museum's most important works. Visitors should note the use of perspective.</speak>`,
};

// =============================================================================
// SECTION 1: AUDIO PERCEPTUAL QUALITY (SSML analysis)
// =============================================================================

function runPerceptualTests(): { passed: boolean; score: number } {
  log("\n" + "═".repeat(64), "bold");
  log("  SECTION 1: AUDIO PERCEPTUAL QUALITY", "bold");
  log("  Loudness · Tempo · Pauses · Pitch · Repetition · Human shape", "cyan");
  log("═".repeat(64) + "\n", "bold");

  const gateResult: AudioQualityGateResult = runAudioQualityGate(SAMPLES);

  for (const sample of gateResult.samples) {
    const r = sample.result;
    const icon = r.passed ? "✅" : "❌";
    log(`${icon} ${sample.label}  (score: ${r.score}/100)`, r.passed ? "green" : "red");

    for (const check of r.checks) {
      const mark = check.passed ? "  ✓" : "  ✗";
      const color: keyof typeof C = check.passed ? "dim" : "yellow";
      log(`${mark} ${check.name}: ${check.score}/100 — ${check.detail}`, color);
    }

    if (!r.passed) {
      log(`  ➜ Remediation: ${r.remediation}`, "yellow");
    }
    console.log();
  }

  // Also run the negative sample and verify it fails
  log("─".repeat(64), "dim");
  const flatResult = analyzeSSMLQuality(FLAT_SAMPLE.ssml);
  const flatIcon = flatResult.passed ? "⚠️  UNEXPECTED PASS" : "✅ Correctly rejected";
  log(`${flatIcon}  ${FLAT_SAMPLE.label}  (score: ${flatResult.score}/100)`, flatResult.passed ? "yellow" : "green");
  if (flatResult.passed) {
    log("  WARNING: Flat sample should have been rejected but wasn't!", "yellow");
  } else {
    log(`  ➜ Remediation: ${flatResult.remediation}`, "dim");
  }
  console.log();

  // Summary
  log("─".repeat(64), "dim");
  const icon = gateResult.passed ? "✅" : "❌";
  log(`${icon} PERCEPTUAL GATE: ${gateResult.passed ? "PASSED" : "FAILED"} (avg score: ${gateResult.averageScore}/100)`, gateResult.passed ? "green" : "red");

  if (gateResult.failures.length > 0) {
    log("\nFailures:", "red");
    for (const f of gateResult.failures) {
      log(`  • ${f}`, "red");
    }
  }

  return { passed: gateResult.passed && !flatResult.passed, score: gateResult.averageScore };
}

// =============================================================================
// SECTION 2: HUMANITY CHECK (text-level naturalness)
// =============================================================================

function stripSSML(ssml: string): string {
  return ssml.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
}

function runHumanityTests(): { passed: boolean; score: number } {
  log("\n" + "═".repeat(64), "bold");
  log("  SECTION 2: HUMANITY CHECK", "bold");
  log("  Cadence · Pauses · Sentence variation · Natural markers", "cyan");
  log("═".repeat(64) + "\n", "bold");

  let totalScore = 0;
  let allPassed = true;

  for (const sample of SAMPLES) {
    const plainText = stripSSML(sample.ssml);
    const result: HumanityCheckResult = performHumanityCheck(plainText, { strictness: "normal" });
    totalScore += result.score;

    const icon = result.passed ? "✅" : "❌";
    log(`${icon} ${sample.label}  (score: ${result.score}/100)`, result.passed ? "green" : "red");

    const checks = result.checks;
    for (const [key, detail] of Object.entries(checks)) {
      const mark = detail.passed ? "  ✓" : "  ✗";
      const color: keyof typeof C = detail.passed ? "dim" : "yellow";
      log(`${mark} ${key}: ${detail.score}/100 — ${detail.detail}`, color);
    }

    if (!result.passed) {
      allPassed = false;
      log(`  ➜ Action: ${result.recommendedAction}`, "yellow");
      if (result.suggestions.length > 0) {
        log(`  ➜ Suggestions: ${result.suggestions[0]}`, "dim");
      }
    }
    console.log();
  }

  // Also check flat sample
  log("─".repeat(64), "dim");
  const flatText = stripSSML(FLAT_SAMPLE.ssml);
  const flatResult = performHumanityCheck(flatText, { strictness: "strict" });
  const flatIcon = flatResult.passed ? "⚠️  UNEXPECTED PASS" : "✅ Correctly rejected";
  log(`${flatIcon}  ${FLAT_SAMPLE.label}  (score: ${flatResult.score}/100)`, flatResult.passed ? "yellow" : "green");
  if (flatResult.passed) {
    log("  WARNING: Flat sample should have been rejected!", "yellow");
  }
  console.log();

  const avgScore = Math.round(totalScore / SAMPLES.length);
  log("─".repeat(64), "dim");
  const icon = allPassed ? "✅" : "❌";
  log(`${icon} HUMANITY GATE: ${allPassed ? "PASSED" : "FAILED"} (avg score: ${avgScore}/100)`, allPassed ? "green" : "red");

  return { passed: allPassed && !flatResult.passed, score: avgScore };
}

// =============================================================================
// SECTION 3: SSML STRUCTURAL QUALITY
// =============================================================================

function runSSMLStructuralTests(): { passed: boolean; score: number } {
  log("\n" + "═".repeat(64), "bold");
  log("  SECTION 3: SSML STRUCTURAL QUALITY", "bold");
  log("  Breaks · Emphasis · Prosody · Unbroken runs", "cyan");
  log("═".repeat(64) + "\n", "bold");

  let totalPassed = 0;

  for (const sample of SAMPLES) {
    const validation = validateSSML(sample.ssml);
    const errors: string[] = [...validation.errors];

    if (validation.metrics.breakCount === 0) errors.push("No <break> tags");
    if (validation.metrics.prosodyCount === 0) errors.push("No <prosody> tags");
    if (validation.metrics.longestUnbrokenRun > 25) {
      errors.push(`Unbroken run: ${validation.metrics.longestUnbrokenRun} words (max 25)`);
    }

    const passed = errors.length === 0;
    if (passed) totalPassed++;

    const icon = passed ? "✅" : "❌";
    log(
      `${icon} ${sample.label}  breaks:${validation.metrics.breakCount} emphasis:${validation.metrics.emphasisCount} prosody:${validation.metrics.prosodyCount} maxRun:${validation.metrics.longestUnbrokenRun}`,
      passed ? "green" : "red",
    );

    if (!passed) {
      for (const e of errors) log(`  ⛔ ${e}`, "red");
    }
  }
  console.log();

  const allPassed = totalPassed === SAMPLES.length;
  const score = Math.round((totalPassed / SAMPLES.length) * 100);
  log("─".repeat(64), "dim");
  const icon = allPassed ? "✅" : "❌";
  log(`${icon} SSML STRUCTURAL GATE: ${allPassed ? "PASSED" : "FAILED"} (${totalPassed}/${SAMPLES.length})`, allPassed ? "green" : "red");

  return { passed: allPassed, score };
}

// =============================================================================
// SECTION 4: VOICE CONFIG QUALITY (from quality-gate.ts)
// =============================================================================

function runVoiceConfigTests(): { passed: boolean; score: number } {
  log("\n" + "═".repeat(64), "bold");
  log("  SECTION 4: VOICE CONFIGURATION QUALITY", "bold");
  log("  Expressiveness thresholds · Phase modulation diversity", "cyan");
  log("═".repeat(64) + "\n", "bold");

  // Import dynamically to avoid circular deps at top level
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { runTTSQualityGate } = require("../src/lib/tts/quality-gate") as typeof import("../src/lib/tts/quality-gate");

  const result = runTTSQualityGate({
    activeProvider: "elevenlabs",
    sampleNarration: SAMPLES[0].ssml,
    throwOnFailure: false,
  });

  for (const check of result.checks) {
    const icon = check.passed ? "✅" : "❌";
    const color: keyof typeof C = check.passed ? "green" : (check.severity === "error" ? "red" : "yellow");
    log(`${icon} ${check.name}: ${check.message}`, color);
  }
  console.log();

  log("─".repeat(64), "dim");
  const icon = result.passed ? "✅" : "❌";
  log(`${icon} VOICE CONFIG GATE: ${result.passed ? "PASSED" : "FAILED"} (${result.score}%)`, result.passed ? "green" : "red");

  return { passed: result.passed, score: result.score };
}

// =============================================================================
// MAIN — Run all sections, exit 1 if any fail
// =============================================================================

function main() {
  log("\n" + "█".repeat(64), "bold");
  log("  TTS QUALITY GATE — FULL CI TEST", "bold");
  log("  Perceptual variation · Human likeness · SSML quality · Config", "cyan");
  log("█".repeat(64), "bold");

  const s1 = runPerceptualTests();
  const s2 = runHumanityTests();
  const s3 = runSSMLStructuralTests();
  const s4 = runVoiceConfigTests();

  // Final summary
  log("\n" + "█".repeat(64), "bold");
  log("  FINAL RESULTS", "bold");
  log("█".repeat(64) + "\n", "bold");

  const sections = [
    { name: "Perceptual quality", ...s1 },
    { name: "Humanity check", ...s2 },
    { name: "SSML structural", ...s3 },
    { name: "Voice configuration", ...s4 },
  ];

  let anyFailed = false;
  for (const s of sections) {
    const icon = s.passed ? "✅" : "❌";
    const color: keyof typeof C = s.passed ? "green" : "red";
    log(`${icon} ${s.name}: ${s.passed ? "PASS" : "FAIL"} (score: ${s.score})`, color);
    if (!s.passed) anyFailed = true;
  }

  const overallScore = Math.round(sections.reduce((a, s) => a + s.score, 0) / sections.length);
  console.log();

  if (anyFailed) {
    log(`❌ TTS QUALITY GATE FAILED (overall: ${overallScore}/100)`, "red");
    log("   Fix the failures above to unblock the build.\n", "red");
    log("   Remediation options:", "yellow");
    log("   • regenerate   — rewrite script with different emotional tones", "dim");
    log("   • switch-model — try a more expressive TTS model/voice", "dim");
    log("   • enrich-ssml  — run enrichSSML() pipeline again", "dim");
    log("   • add-variation — inject prosody variation post-hoc\n", "dim");
    process.exit(1);
  } else {
    log(`✅ TTS QUALITY GATE PASSED (overall: ${overallScore}/100)`, "green");
    log("   All audio would sound natural, varied, and human-like.\n", "green");
    process.exit(0);
  }
}

main();
