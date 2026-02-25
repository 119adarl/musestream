/**
 * =============================================================================
 * SSML PIPELINE TESTS + HUMANITY BENCH REPORT
 * =============================================================================
 *
 * Tests:
 *   1. Emphasis detection aligns with copy-style bans
 *   2. Pause normalization (single contract)
 *   3. No double-wrapping (nested tags)
 *   4. SSML validation catches real issues
 *   5. convertToSSML is idempotent
 *   6. Sanitization collapses consecutive breaks
 *   7. Per-sentence emphasis budget
 *   8. Multilingual SSML (en/es/he)
 *   9. Bench report: 20 narration samples → humanity scores before/after
 *
 * Run: npx tsx tests/ssml-pipeline.test.ts
 */

import {
  convertToSSML,
  validateSSML,
  sanitizeSSML,
  wrapInSSML,
  ssmlBreak,
  ssmlEmphasis,
  stripSSML,
  detectEmphasisWords,
  SSML_PAUSE,
} from "../src/lib/content/content-ssml";

import {
  performHumanityCheck,
  enhanceForHumanity,
} from "../src/lib/tts/humanity-check";
import { describe, it, expect } from "vitest";

describe("Ssml Pipeline", () => {
  it("passes all assertions", () => {

// =============================================================================
// HELPERS
// =============================================================================

let passCount = 0;
let failCount = 0;

function assert(condition: boolean, message: string): void {
  if (condition) {
    passCount++;
  } else {
    failCount++;
    console.error(`  FAIL: ${message}`);
  }
}

function section(name: string): void {
  console.log(`\n── ${name} ──`);
}

// =============================================================================
// COPY-STYLE BANNED HYPE WORDS (from copy-style.ts WORD_REPLACEMENTS)
// =============================================================================

const HYPE_WORDS = [
  "amazing", "incredible", "awesome", "magical", "revolutionary",
  "groundbreaking", "mind-blowing", "breathtaking", "stunning",
  "spectacular", "extraordinary", "unbelievable", "insane",
  "magnificent", "remarkable",
];

// =============================================================================
// 1. EMPHASIS DETECTION — aligned with copy-style
// =============================================================================

section("1. Emphasis detection — copy-style alignment");

{
  // Hype words must NEVER be detected for emphasis
  for (const hype of HYPE_WORDS) {
    const detected = detectEmphasisWords(`This is an ${hype} painting from 1906.`);
    assert(
      !detected.includes(hype.toLowerCase()),
      `Hype word "${hype}" must not be detected for emphasis`,
    );
  }

  // Contrast pivots SHOULD be detected
  const contrastText = "The painting was calm, but then something changed. However, it survived.";
  const contrastWords = detectEmphasisWords(contrastText);
  assert(contrastWords.includes("but"), "Contrast word 'but' detected");
  assert(contrastWords.includes("however"), "Contrast word 'however' detected");

  // Visual anchors SHOULD be detected
  const visualText = "Notice the brushwork. Look at how the light falls here.";
  const visualWords = detectEmphasisWords(visualText);
  assert(visualWords.includes("notice"), "Visual anchor 'notice' detected");
  assert(visualWords.includes("look"), "Visual anchor 'look' detected");
  assert(visualWords.includes("here"), "Visual anchor 'here' detected");

  // Human experience verbs SHOULD be detected
  const humanText = "She believed in something. He feared the worst but survived.";
  const humanWords = detectEmphasisWords(humanText);
  assert(humanWords.includes("believed"), "Human verb 'believed' detected");
  assert(humanWords.includes("feared"), "Human verb 'feared' detected");
  assert(humanWords.includes("survived"), "Human verb 'survived' detected");

  // Temporal anchors
  const temporalText = "Finally the work was complete. Then it was destroyed.";
  const temporalWords = detectEmphasisWords(temporalText);
  assert(temporalWords.includes("finally"), "Temporal 'finally' detected");
  assert(temporalWords.includes("then"), "Temporal 'then' detected");
}

// =============================================================================
// 2. PAUSE NORMALIZATION — single contract
// =============================================================================

section("2. Pause normalization — single contract");

{
  // [SILENCE: N seconds] → <break>
  const silence = convertToSSML("Hello. [SILENCE: 3 seconds] World.");
  assert(silence.includes('<break time="3s"/>'), "[SILENCE:] converts to <break>");
  assert(!silence.includes("[SILENCE"), "No residual [SILENCE] marker");

  // [PAUSE] → <break time="600ms"/>
  const pause = convertToSSML("Hello. [PAUSE] World.");
  assert(pause.includes('<break time="600ms"/>'), "[PAUSE] converts to medium break");
  assert(!pause.includes("[PAUSE]"), "No residual [PAUSE] marker");

  // [PAUSE: 400ms] → <break time="400ms"/>
  const pauseMs = convertToSSML("Hello. [PAUSE: 400ms] World.");
  assert(pauseMs.includes('<break time="400ms"/>'), "[PAUSE: 400ms] converts correctly");

  // [BREATH] → <break time="200ms"/>
  const breath = convertToSSML("Hello. [BREATH] World.");
  assert(breath.includes('<break time="200ms"/>'), "[BREATH] converts to breath break");

  // Ellipsis → <break time="800ms"/>
  const ellipsis = convertToSSML("The artist... was lost.");
  assert(ellipsis.includes('<break time="800ms"/>'), "Ellipsis converts to long break");
  assert(!ellipsis.includes("..."), "No residual ellipsis");

  // Em-dash → <break time="600ms"/>
  const emDash = convertToSSML("The work — a masterpiece.");
  assert(emDash.includes('<break time="600ms"/>'), "Em-dash converts to medium break");
}

// =============================================================================
// 3. NO DOUBLE-WRAPPING
// =============================================================================

section("3. No double-wrapping");

{
  // No nested <speak> tags
  const alreadyWrapped = wrapInSSML("Hello world", "en-US");
  const doubleWrapped = convertToSSML(alreadyWrapped, "en");
  const speakCount = (doubleWrapped.match(/<speak/g) || []).length;
  assert(speakCount === 1, `Only 1 <speak> tag (got ${speakCount})`);

  // convertToSSML is idempotent
  const once = convertToSSML("But notice this. The artist feared the worst.", "en");
  const twice = convertToSSML(once, "en");
  // Both should have exactly 1 <speak> and 1 </speak>
  const onceOpens = (once.match(/<speak/g) || []).length;
  const twiceOpens = (twice.match(/<speak/g) || []).length;
  assert(onceOpens === 1, `First pass: 1 <speak> tag`);
  assert(twiceOpens === 1, `Second pass: still 1 <speak> tag`);

  // No nested <emphasis>
  const nestedEmphasis = `<emphasis level="moderate"><emphasis level="moderate">word</emphasis></emphasis>`;
  const sanitized = sanitizeSSML(nestedEmphasis);
  const emphasisOpens = (sanitized.match(/<emphasis/g) || []).length;
  assert(emphasisOpens === 1, `Nested emphasis flattened to 1 (got ${emphasisOpens})`);
}

// =============================================================================
// 4. SSML VALIDATION
// =============================================================================

section("4. SSML validation");

{
  // Valid SSML
  const valid = convertToSSML("Notice the brushwork. But look closer. The artist feared failure.", "en");
  const validResult = validateSSML(valid);
  assert(validResult.isValid, "Well-formed SSML validates as valid");
  assert(validResult.errors.length === 0, `No validation errors (got ${validResult.errors.length})`);

  // Missing <speak>
  const noSpeak = "Just plain text with some <break time=\"600ms\"/> breaks.";
  const noSpeakResult = validateSSML(noSpeak);
  assert(!noSpeakResult.isValid, "Missing <speak> detected as invalid");

  // Nested <speak>
  const nestedSpeak = '<speak version="1.0"><speak>Hello</speak></speak>';
  const nestedResult = validateSSML(nestedSpeak);
  assert(!nestedResult.isValid, "Nested <speak> detected as invalid");

  // Unbalanced emphasis
  const unbalanced = '<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xml:lang="en-US"><emphasis level="moderate">word</speak>';
  const unbalancedResult = validateSSML(unbalanced);
  assert(!unbalancedResult.isValid, "Unbalanced emphasis detected as invalid");

  // Invalid break time
  const invalidBreak = '<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xml:lang="en-US"><break time="hello"/></speak>';
  const invalidResult = validateSSML(invalidBreak);
  assert(invalidResult.errors.some(e => e.includes("Invalid")), "Invalid break time detected");

  // Hype word in emphasis (warning)
  const hypeEmphasis = '<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xml:lang="en-US"><emphasis level="moderate">incredible</emphasis></speak>';
  const hypeResult = validateSSML(hypeEmphasis);
  assert(hypeResult.warnings.some(w => w.includes("incredible")), "Hype word emphasis produces warning");
}

// =============================================================================
// 5. CONSECUTIVE BREAK COLLAPSING
// =============================================================================

section("5. Consecutive break collapsing");

{
  const doubled = `Hello. ${ssmlBreak("600ms")} ${ssmlBreak("800ms")} World.`;
  const cleaned = sanitizeSSML(doubled);
  const breakCount = (cleaned.match(/<break/g) || []).length;
  assert(breakCount === 1, `Consecutive breaks collapsed to 1 (got ${breakCount})`);
  assert(cleaned.includes('800ms'), "Longer break survives collapsing");
}

// =============================================================================
// 6. PER-SENTENCE EMPHASIS BUDGET
// =============================================================================

section("6. Per-sentence emphasis budget");

{
  // A sentence with many emphable words should have at most 3 emphasized
  const manyWords = "But notice this here, however, look at it, yet still, finally the first and last true thing.";
  const result = convertToSSML(manyWords, "en");
  const emphasisCount = (result.match(/<emphasis/g) || []).length;
  assert(emphasisCount <= 3, `Emphasis budget: at most 3 per sentence (got ${emphasisCount})`);
  assert(emphasisCount > 0, `At least some emphasis applied (got ${emphasisCount})`);
}

// =============================================================================
// 7. MULTILINGUAL SSML
// =============================================================================

section("7. Multilingual SSML");

{
  const enSSML = convertToSSML("Notice the light. But look closer.", "en");
  assert(enSSML.includes('xml:lang="en-US"'), "English SSML has en-US lang");

  const esSSML = convertToSSML("Mira la luz. Pero observa más de cerca.", "es");
  assert(esSSML.includes('xml:lang="es-ES"'), "Spanish SSML has es-ES lang");

  const heSSML = convertToSSML("שימו לב לאור. אבל תסתכלו מקרוב.", "he");
  assert(heSSML.includes('xml:lang="he-IL"'), "Hebrew SSML has he-IL lang");

  // All should be valid
  for (const ssml of [enSSML, esSSML, heSSML]) {
    const v = validateSSML(ssml);
    assert(v.isValid, `Multilingual SSML is valid`);
  }
}

// =============================================================================
// 8. STRIP SSML
// =============================================================================

section("8. Strip SSML");

{
  const ssml = convertToSSML("Notice the brushwork. The artist feared failure.", "en");
  const plain = stripSSML(ssml);
  assert(!plain.includes("<"), "Stripped text has no tags");
  assert(plain.includes("brushwork"), "Stripped text preserves content");
  assert(plain.includes("feared"), "Stripped text preserves content");
}

// =============================================================================
// 9. BENCH REPORT: 20 narration samples → humanity scores before/after
// =============================================================================

section("9. Bench report: 20 narration samples");

const NARRATION_SAMPLES = [
  // 1. Rich stop narration
  `Stand with me here for a moment. I want to show you something special. This is Claude Monet's Water Lilies from 1906. Notice how the brushwork dissolves into pure light — there's no clear horizon line, just color floating on water. Monet painted this in his garden at Giverny, where he'd built those famous Japanese bridges. By this point in his life, his eyesight was failing, but look at what he achieved. The lilies aren't just flowers, they're an argument that painting doesn't need to show you a thing to make you feel something. Take a moment with this one.`,
  // 2. Walking transition
  `Okay, we're going to walk this way. Follow me. The next piece is just around the corner, and it's going to change the mood completely.`,
  // 3. Expert-mode stop
  `This bronze dates to roughly the 2nd century BCE. Hellenistic period. The contraposto stance here borrows from Lysippan proportions, but notice the slightly exaggerated musculature — that's a later development. We don't have a firm attribution. The patina tells us it was buried, probably for centuries.`,
  // 4. Family-mode stop
  `See this big horse? It's really, really old — about two thousand years old! Can you imagine? When this horse was made, there were no cars, no phones, nothing like that. Someone made this with their hands, from a metal called bronze. Touch your arm — feel how warm you are? Bronze starts out cold, but the artist had to melt it until it was hotter than an oven to shape it.`,
  // 5. Short Q&A answer
  `The artist behind this piece is unknown. That's not unusual for works this old — many artists didn't sign their work, and records from that era are sparse.`,
  // 6. Cultural sensitivity
  `This object has a complicated history. It was removed from its original context during a period of colonial acquisition, and there are ongoing discussions about its return. I'll share what we know, but it's worth being aware of that context.`,
  // 7. Contemplative moment
  `Let's stop talking for a moment and just look. Sometimes the best thing I can do is shut up. Look. ... Take a few seconds. Really see it.`,
  // 8. Longer narrative
  `Here's what I love about this painting. In 1888, Van Gogh arrived in Arles with a suitcase and a dream. He wanted to start an artists' colony. He rented a yellow house, painted the rooms, bought furniture, and waited. Gauguin came, and for two months they painted side by side. But it ended badly. They argued, drank too much, and then came that night with the razor. This painting was made in the middle of all that. You can feel it in the color.`,
  // 9. Sparse data stop
  `I don't have much background on this piece. What I can tell you is that it's from the museum's permanent collection, and it dates to roughly the 15th century. The label next to it should have more.`,
  // 10. Hebrew narration
  `עמדו איתי כאן רגע. אני רוצה להראות לכם משהו מיוחד. שימו לב למשיכות המכחול — הן מתמוססות לאור טהור. אין קו אופק ברור, רק צבע צף על המים. מונה צייר את זה בגן שלו בז'יברני. עד לנקודה הזו בחייו, הראייה שלו נחלשה, אבל תסתכלו מה הוא השיג.`,
  // 11. Spanish narration
  `Quédate aquí conmigo un momento. Quiero mostrarte algo especial. Mira cómo las pinceladas se disuelven en luz pura. No hay línea de horizonte clara, solo color flotando sobre el agua. Monet pintó esto en su jardín de Giverny, donde había construido esos famosos puentes japoneses.`,
  // 12. Short hook
  `Right here. This is one of my favorites. Let me share it with you.`,
  // 13. Observation prompt
  `Take a step closer. Notice the texture of the surface. Run your eyes along the edge. What do you see? The material tells a story that words can't.`,
  // 14. Flat / monotone text (should score low)
  `This is a painting. It was made by an artist. The artist used paint. The painting is on a canvas. The canvas is on a wall. The wall is in a museum. The museum is in a city.`,
  // 15. Good variation text
  `Imagine. A cold studio, 1907. She's nineteen, just arrived in Paris, and nobody knows her name yet. But she picks up that brush — and this is what comes out. Look at the confidence in those strokes. That's not training. That's fire.`,
  // 16. Question-heavy text
  `What do you see when you look at this? No, really — what's the first thing your eye goes to? Is it the color? The shape? The way it seems to move? Everyone sees something different. That's the whole point.`,
  // 17. Factual / date-heavy
  `Created in 1485, this altarpiece was commissioned by the Portinari family for the chapel of Sant'Egidio in Florence. Hugo van der Goes painted it in Bruges, and it arrived in Florence in 1483, two years before its official installation.`,
  // 18. Emotional / reflective
  `I've stood in front of this piece many times, and every time I notice something new. Today it's the hands. Look at the hands. There's a gentleness there that gets me every time. It makes me think about the person who modeled for this — who were they? What were they feeling?`,
  // 19. Transition with reconnection
  `Good question. The exact date isn't in my notes, but it's from the late medieval period, roughly 1400s. The museum label should confirm. Now, back to what we were looking at — that's the thing about this piece.`,
  // 20. Full-stop-with-closing
  `And that brings us to the end. We've walked through five centuries, from medieval altarpieces to modern abstraction. I hope something stuck with you. Not the dates — forget those. But the feeling of standing in front of something real. That's what museums are for. Take your time on the way out. There's no rush.`,
];

console.log("\n  ┌──────────────────────────────────────────────────────────────────┐");
console.log("  │ Sample │ Before │ After  │ Δ   │ Pass? │ SSML Valid │ Notes     │");
console.log("  ├──────────────────────────────────────────────────────────────────┤");

let totalBefore = 0;
let totalAfter = 0;
let passedBefore = 0;
let passedAfter = 0;

for (let i = 0; i < NARRATION_SAMPLES.length; i++) {
  const sample = NARRATION_SAMPLES[i];
  
  // Before: humanity score on plain text
  const beforeResult = performHumanityCheck(sample, { language: "en" });
  
  // After: convert to SSML, strip to plain (simulates pipeline processing)
  const ssml = convertToSSML(sample, "en");
  const ssmlValid = validateSSML(ssml);
  
  // Enhanced: if humanity check would fail, enhance
  let afterText = sample;
  if (!beforeResult.passed && beforeResult.recommendedAction === "add_pauses") {
    afterText = enhanceForHumanity(sample, "en");
  }
  const afterResult = performHumanityCheck(afterText, { language: "en" });
  
  const delta = afterResult.score - beforeResult.score;
  const deltaStr = delta > 0 ? `+${delta}` : `${delta}`;
  
  totalBefore += beforeResult.score;
  totalAfter += afterResult.score;
  if (beforeResult.passed) passedBefore++;
  if (afterResult.passed) passedAfter++;
  
  const num = String(i + 1).padStart(2);
  const bScore = String(beforeResult.score).padStart(3);
  const aScore = String(afterResult.score).padStart(3);
  const dStr = deltaStr.padStart(4);
  const pass = afterResult.passed ? "  ✓  " : "  ✗  ";
  const valid = ssmlValid.isValid ? "     ✓     " : "     ✗     ";
  const notes = ssmlValid.warnings.length > 0 ? ssmlValid.warnings[0].slice(0, 25) : "";
  
  console.log(`  │   ${num}  │  ${bScore}  │  ${aScore}  │${dStr} │${pass}│${valid}│ ${notes}`);
}

const avgBefore = Math.round(totalBefore / NARRATION_SAMPLES.length);
const avgAfter = Math.round(totalAfter / NARRATION_SAMPLES.length);
const avgDelta = avgAfter - avgBefore;

console.log("  ├──────────────────────────────────────────────────────────────────┤");
console.log(`  │  AVG   │  ${String(avgBefore).padStart(3)}  │  ${String(avgAfter).padStart(3)}  │ ${avgDelta > 0 ? "+" : ""}${String(avgDelta).padStart(3)} │${passedAfter}/${NARRATION_SAMPLES.length} P │            │`);
console.log("  └──────────────────────────────────────────────────────────────────┘");
console.log(`\n  Passed before: ${passedBefore}/${NARRATION_SAMPLES.length}`);
console.log(`  Passed after:  ${passedAfter}/${NARRATION_SAMPLES.length}`);

// Bench assertions
assert(avgAfter >= avgBefore, `Average score should not decrease (${avgBefore} → ${avgAfter})`);
assert(passedAfter >= passedBefore, `Pass count should not decrease (${passedBefore} → ${passedAfter})`);

// All SSML output should be valid
for (let i = 0; i < NARRATION_SAMPLES.length; i++) {
  const ssml = convertToSSML(NARRATION_SAMPLES[i], "en");
  const v = validateSSML(ssml);
  assert(v.isValid, `Sample ${i + 1} SSML is valid`);
}

// No hype emphasis in any sample
for (let i = 0; i < NARRATION_SAMPLES.length; i++) {
  const ssml = convertToSSML(NARRATION_SAMPLES[i], "en");
  const v = validateSSML(ssml);
  const hypeWarnings = v.warnings.filter(w => w.includes("Hype word"));
  assert(hypeWarnings.length === 0, `Sample ${i + 1}: no hype word emphasis`);
}

// =============================================================================
// SUMMARY
// =============================================================================

console.log("\n══════════════════════════════════════════════════════════");
console.log(`  SSML PIPELINE TESTS: ${passCount} passed, ${failCount} failed`);
console.log("══════════════════════════════════════════════════════════");

if (failCount > 0) {
}


    expect(failCount).toBe(0);
  });
});
