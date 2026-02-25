/**
 * =============================================================================
 * TTS QUALITY GATE — CI TEST (Vitest)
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
 * WHAT IT ALSO CHECKS (holistic):
 *   8. Humanity check     — cadence, pauses, sentence variation, markers
 *   9. Voice config       — perceptual expressiveness thresholds
 *  10. Phase modulation   — voices must modulate across narrative phases
 *
 * Run:
 *   npm test -- tests/tts-quality-gate.test.ts
 * =============================================================================
 */

import { describe, it, expect } from "vitest";

import {
  runAudioQualityGate,
  analyzeSSMLQuality,
} from "../src/lib/tts/audio-quality-gate";

import { performHumanityCheck } from "../src/lib/tts/humanity-check";
import { validateSSML } from "../src/lib/tts/ssml-builder";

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
// HELPERS
// =============================================================================

function stripSSML(ssml: string): string {
  return ssml.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
}

// =============================================================================
// TEST SUITE
// =============================================================================

describe("TTS Quality Gate", () => {
  describe("Section 1: Audio Perceptual Quality", () => {
    it("all production SSML samples pass the audio quality gate", () => {
      const gateResult = runAudioQualityGate(SAMPLES);

      for (const sample of gateResult.samples) {
        expect(sample.result.passed, `Sample "${sample.label}" failed: ${sample.result.remediation}`).toBe(true);
      }

      expect(gateResult.passed).toBe(true);
    });

    it("flat/robotic sample is correctly rejected", () => {
      const flatResult = analyzeSSMLQuality(FLAT_SAMPLE.ssml);
      expect(flatResult.passed).toBe(false);
    });
  });

  describe("Section 2: Humanity Check", () => {
    it.each(SAMPLES.map((s) => [s.label, s]))("sample %s passes humanity check", (_label, sample) => {
      const s = sample as (typeof SAMPLES)[number];
      const plainText = stripSSML(s.ssml);
      const result = performHumanityCheck(plainText, { strictness: "normal" });
      expect(result.passed, `Humanity check failed for "${s.label}": action=${result.recommendedAction}`).toBe(true);
    });

    it("flat/robotic sample fails humanity check (strict)", () => {
      const flatText = stripSSML(FLAT_SAMPLE.ssml);
      const flatResult = performHumanityCheck(flatText, { strictness: "strict" });
      expect(flatResult.passed).toBe(false);
    });
  });

  describe("Section 3: SSML Structural Quality", () => {
    it.each(SAMPLES.map((s) => [s.label, s]))("sample %s has valid SSML structure", (_label, sample) => {
      const s = sample as (typeof SAMPLES)[number];
      const validation = validateSSML(s.ssml);
      const errors: string[] = [...validation.errors];

      if (validation.metrics.breakCount === 0) errors.push("No <break> tags");
      if (validation.metrics.prosodyCount === 0) errors.push("No <prosody> tags");
      if (validation.metrics.longestUnbrokenRun > 25) {
        errors.push(
          `Unbroken run: ${validation.metrics.longestUnbrokenRun} words (max 25)`,
        );
      }

      expect(errors, `SSML structural errors in "${s.label}": ${errors.join(", ")}`).toEqual([]);
    });
  });

  describe("Section 4: Voice Configuration Quality", () => {
    it("voice configuration passes quality gate", async () => {
      const { runTTSQualityGate } = await import(
        "../src/lib/tts/quality-gate"
      );

      const result = await runTTSQualityGate({
        activeProvider: "elevenlabs",
        sampleNarration: SAMPLES[0].ssml,
        throwOnFailure: false,
      });

      expect(result.passed).toBe(true);
    });
  });
});
