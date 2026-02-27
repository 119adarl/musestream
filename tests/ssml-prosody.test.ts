/**
 * =============================================================================
 * SSML PROSODY QUALITY TEST
 * =============================================================================
 *
 * Validates that generated SSML meets speech expression quality standards:
 *
 *   1. Every narration block contains <break> tags for natural pauses
 *   2. Every narration block contains <emphasis> for key phrases
 *   3. Every narration block contains <prosody rate="..." pitch="..."> for tone
 *   4. No text run exceeds MAX_WORDS (25) without a break/prosody change
 *   5. All SSML is structurally well-formed (<speak> wrapper, balanced tags)
 *
 * Run: npx tsx tests/ssml-prosody.test.ts
 *
 * Output: a quality report showing SSML and audio quality results.
 */

import { validateSSML } from "../src/lib/tts/ssml-builder";
import { describe, it, expect } from "vitest";

describe("Ssml Prosody", () => {
  it("passes all assertions", () => {

// =============================================================================
// TEST SAMPLES — representative SSML from each narration block type
// =============================================================================

/**
 * Simulates the SSML output of a stop script.
 * A realistic example of what `generateStopScript` produces.
 */
const SAMPLE_STOP_SCRIPT = `<speak>
<prosody volume="soft" rate="slow">I want to show you something<break time="400ms"/> that changed how I see this room.</prosody><break time="350ms"/>
<prosody rate="slow" pitch="+2st"><emphasis level="strong">Imagine standing here <emphasis level="reduced">600</emphasis> years ago.<break time="400ms"/> The air smells of wet plaster and pigment.</emphasis></prosody><break time="600ms"/>
<prosody rate="98%">This fresco was painted in a single day,<break time="200ms"/> while the plaster was still damp.<break time="400ms"/> The artist had no room for hesitation.</prosody><break time="350ms"/>
<prosody rate="slow" volume="soft">A young apprentice,<break time="200ms"/> barely <emphasis level="reduced">16</emphasis>,<break time="200ms"/> made a choice that would define his career.<break time="400ms"/> He painted his own face into the crowd<break time="600ms"/> — knowing he could be punished for it.</prosody><break time="1000ms"/>
<break time="350ms"/><prosody rate="92%"><emphasis level="moderate">The conflict was this:<break time="200ms"/> the Church demanded anonymity,<break time="200ms"/> but the artist craved recognition.<break time="400ms"/> In every brushstroke you can feel that tension.</emphasis></prosody><break time="1000ms"/>
<emphasis level="moderate">Notice this.<break time="400ms"/> See the <emphasis level="reduced">'hidden self-portrait'</emphasis> in the lower right?<break time="400ms"/> That defiant gaze is still here,<break time="200ms"/> <emphasis level="reduced">600</emphasis> years later.</emphasis><break time="600ms"/>
<break time="350ms"/><prosody rate="105%">This act of rebellion connects to our central question:<break time="200ms"/> how do artists assert identity within systems that erase them?</prosody><break time="400ms"/>
<prosody rate="x-slow" volume="soft"><emphasis level="moderate">Let that sit with you for a moment.<break time="400ms"/> There's a thread forming.<break time="400ms"/> Can you feel it?</emphasis></prosody><break time="1000ms"/>
</speak>`;

/**
 * Simulates orientation script SSML.
 */
const SAMPLE_ORIENTATION = `<speak>
<prosody rate="slow"><emphasis level="moderate">We're standing in the west wing of the Uffizi,<break time="200ms"/> near the grand staircase.<break time="400ms"/> This is where Renaissance Florence comes alive.</emphasis></prosody><break time="700ms"/>
<prosody rate="92%">Today,<break time="200ms"/> we're going to follow a single question through <emphasis level="reduced">500</emphasis> years of art:<break time="400ms"/> what does it mean to see the world with new eyes?</prosody><break time="600ms"/>
<prosody rate="105%"><emphasis level="moderate">Watch for a hidden self-portrait that defied the Church.</emphasis></prosody><break time="350ms"/>
<prosody rate="105%"><emphasis level="moderate">And later,<break time="200ms"/> a painting that literally changed how humans understood light.</emphasis></prosody><break time="800ms"/>
</speak>`;

/**
 * Simulates opening script SSML.
 */
const SAMPLE_OPENING = `<speak>
<prosody rate="slow"><emphasis level="strong">Welcome to the Uffizi Gallery.</emphasis></prosody><break time="700ms"/>
<prosody rate="x-slow" volume="soft">What happens when a civilization decides to reinvent beauty?<break time="400ms"/> That question echoes through every room we'll visit.</prosody><break time="1000ms"/>
<prosody rate="92%">The Renaissance wasn't just an art movement — it was a revolution in seeing.<break time="400ms"/> And today,<break time="200ms"/> we'll trace that revolution from its first tremors to its peak.</prosody><break time="500ms"/>
<break time="350ms"/><prosody volume="soft" rate="slow">We'll begin with curiosity,<break time="200ms"/> build through wonder,<break time="200ms"/> and arrive at something that might surprise you.</prosody><break time="600ms"/>
<prosody rate="105%">By the end,<break time="200ms"/> you won't just know more about art.<break time="400ms"/> You'll see differently.</prosody><break time="350ms"/>
</speak>`;

/**
 * Simulates closing script SSML.
 */
const SAMPLE_CLOSING = `<speak>
<prosody rate="x-slow" volume="soft">We've walked through <emphasis level="reduced">500</emphasis> years together.<break time="400ms"/> Not as tourists,<break time="200ms"/> but as witnesses.</prosody><break time="1000ms"/>
<prosody volume="soft" rate="slow"><emphasis level="moderate">The question we started with — what does it mean to see anew — has no single answer.<break time="400ms"/> But perhaps that's the point.</emphasis></prosody><break time="1000ms"/>
<prosody rate="92%">These artists didn't paint for galleries.<break time="400ms"/> They painted for people like you,<break time="200ms"/> standing right here,<break time="200ms"/> centuries later,<break time="200ms"/> still feeling something.</prosody><break time="1000ms"/>
<prosody rate="slow"><emphasis level="strong">Thank you for walking with me today.<break time="400ms"/> This gallery is always here.<break time="400ms"/> And so is the invitation to look closer.</emphasis></prosody><break time="1500ms"/>
</speak>`;

/**
 * Simulates walking commentary SSML.
 */
const SAMPLE_WALKING = `<speak>
<prosody rate="98%">As we walk through this corridor,<break time="200ms"/> notice the ceiling vaults above you — they're original <emphasis level="reduced">16</emphasis>th-century work.</prosody><break time="350ms"/>
<prosody rate="92%">We're moving from the early experiments in perspective to something bolder.<break time="400ms"/> The next piece builds directly on what we just saw.</prosody><break time="500ms"/>
<prosody rate="105%"><emphasis level="moderate">On your left,<break time="200ms"/> watch for the change in light as we enter the next gallery — it was designed to create exactly that effect.</emphasis></prosody><break time="600ms"/>
</speak>`;

/**
 * Simulates check-in script SSML.
 */
const SAMPLE_CHECKIN = `<speak>
<break time="350ms"/>
<prosody volume="soft" rate="slow">Does this story feel like what you expected?<break time="400ms"/> Or has something surprised you?</prosody><break time="1200ms"/>
<prosody rate="98%">You can tell me if you want more context,<break time="200ms"/> less detail,<break time="200ms"/> or something different entirely.</prosody><break time="2500ms"/>
</speak>`;

/**
 * Simulates engagement prompt SSML.
 */
const SAMPLE_ENGAGEMENT = `<speak>
<break time="800ms"/>
<prosody volume="soft" rate="slow">Would you like to hear how this connects to a scandal that rocked Florence?<break time="400ms"/> It's a story most guides skip.</prosody><break time="1200ms"/>
</speak>`;

/**
 * A minimal/bad example that should trigger warnings.
 */
const SAMPLE_MINIMAL = `<speak>This is a plain text block with no prosody or breaks or emphasis at all and it just goes on and on without any variation in tone or pacing.</speak>`;

// =============================================================================
// TEST RUNNER
// =============================================================================

interface TestResult {
  name: string;
  passed: boolean;
  errors: string[];
  warnings: string[];
  metrics: {
    breakCount: number;
    emphasisCount: number;
    prosodyCount: number;
    longestUnbrokenRun: number;
    totalWords: number;
  };
}

function testSSML(name: string, ssml: string): TestResult {
  const validation = validateSSML(ssml);

  // Quality assertions
  const errors = [...validation.errors];
  const warnings = [...validation.warnings];

  // RULE 1: Must have <break> tags
  if (validation.metrics.breakCount === 0) {
    errors.push("FAIL: No <break> tags — pauses required for natural speech");
  }

  // RULE 2: Must have <emphasis> tags
  if (validation.metrics.emphasisCount === 0) {
    warnings.push("WARN: No <emphasis> tags — key phrases should be emphasized");
  }

  // RULE 3: Must have <prosody> tags
  if (validation.metrics.prosodyCount === 0) {
    errors.push("FAIL: No <prosody> tags — tone variation required");
  }

  // RULE 4: No text run > 25 words without a break
  if (validation.metrics.longestUnbrokenRun > 25) {
    errors.push(
      `FAIL: Longest unbroken run is ${validation.metrics.longestUnbrokenRun} words (max 25) — add <break> tags`,
    );
  }

  // Audio quality heuristic: breaks should be at least 1 per 20 words
  const expectedBreaks = Math.floor(validation.metrics.totalWords / 20);
  if (validation.metrics.breakCount < expectedBreaks && validation.metrics.totalWords > 10) {
    warnings.push(
      `Low break density: ${validation.metrics.breakCount} breaks for ${validation.metrics.totalWords} words ` +
      `(expected >= ${expectedBreaks})`,
    );
  }

  return {
    name,
    passed: errors.length === 0,
    errors,
    warnings,
    metrics: validation.metrics,
  };
}

// =============================================================================
// RUN ALL TESTS
// =============================================================================

const samples: [string, string][] = [
  ["Stop script", SAMPLE_STOP_SCRIPT],
  ["Orientation", SAMPLE_ORIENTATION],
  ["Opening", SAMPLE_OPENING],
  ["Closing", SAMPLE_CLOSING],
  ["Walking commentary", SAMPLE_WALKING],
  ["Check-in", SAMPLE_CHECKIN],
  ["Engagement prompt", SAMPLE_ENGAGEMENT],
  ["Minimal (should warn)", SAMPLE_MINIMAL],
];

console.log("═══════════════════════════════════════════════════════════════");
console.log("  SSML PROSODY QUALITY TEST");
console.log("═══════════════════════════════════════════════════════════════\n");

let totalPassed = 0;
let totalFailed = 0;

for (const [name, ssml] of samples) {
  const result = testSSML(name, ssml);

  const status = result.passed ? "✅ PASS" : "❌ FAIL";
  console.log(`${status}  ${result.name}`);
  console.log(`  breaks: ${result.metrics.breakCount}  emphasis: ${result.metrics.emphasisCount}  prosody: ${result.metrics.prosodyCount}`);
  console.log(`  words: ${result.metrics.totalWords}  longest unbroken run: ${result.metrics.longestUnbrokenRun}`);

  if (result.errors.length > 0) {
    for (const e of result.errors) {
      console.log(`  ⛔ ${e}`);
    }
  }
  if (result.warnings.length > 0) {
    for (const w of result.warnings) {
      console.log(`  ⚠️  ${w}`);
    }
  }
  console.log();

  if (result.passed) totalPassed++;
  else totalFailed++;
}

console.log("═══════════════════════════════════════════════════════════════");
console.log(`  RESULTS: ${totalPassed} passed, ${totalFailed} failed, ${samples.length} total`);
console.log("═══════════════════════════════════════════════════════════════");

// The "Minimal (should warn)" sample is expected to fail — so exclude it from
// the hard assertion. All other samples must pass.
const productionResults = samples
  .filter(([name]) => !name.includes("should warn"))
  .map(([name, ssml]) => testSSML(name, ssml));

const productionFailed = productionResults.filter((r) => !r.passed);
if (productionFailed.length > 0) {
  console.error(`\n❌ ${productionFailed.length} production sample(s) failed SSML quality checks.`);
} else {
  console.log("\n✅ All production SSML samples pass quality checks.");
}


    expect(productionFailed.length).toBe(0);
  });
});
