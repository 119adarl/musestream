/**
 * =============================================================================
 * NATURAL STORYTELLER SCRIPT TEST
 * =============================================================================
 *
 * Validates that the scriptwriter produces natural tour-guide narration:
 *   1. Short sentences (max 15 words)
 *   2. Context before object name
 *   3. Daily language, not academic
 *   4. Colloquial phrasing present
 *   5. Textbook definitions detected and rejected
 *
 * Run: npx tsx tests/natural-script.test.ts
 * Exit: 0 = pass, 1 = fail (blocks CI)
 */

import { naturalizeText, detectTextbookStyle, validateStopScript } from "../src/lib/tour-scriptwriter";
import { describe, it, expect } from "vitest";

describe("Natural Script", () => {
  it("passes all assertions", () => {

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

let totalPassed = 0;
let totalFailed = 0;

function assert(label: string, condition: boolean, detail?: string) {
  if (condition) {
    log(`  ✅ ${label}`, "green");
    totalPassed++;
  } else {
    log(`  ❌ ${label}`, "red");
    if (detail) log(`     ${detail}`, "yellow");
    totalFailed++;
  }
}

// =============================================================================
// TEST 1: Academic text gets de-academicized
// =============================================================================

log("\n" + "═".repeat(64), "bold");
log("  TEST 1: De-academicize textbook language", "bold");
log("═".repeat(64) + "\n", "bold");

const TEXTBOOK_INPUTS: [string, string][] = [
  [
    "It is noteworthy that this work exemplifies the Baroque style.",
    "noteworthy / exemplifies → conversational",
  ],
  [
    "The aforementioned artist is widely regarded as a master of light.",
    "aforementioned / widely regarded → daily language",
  ],
  [
    "Scholars have debated the attribution. Furthermore, critical analysis reveals multiple layers.",
    "scholars / furthermore / critical analysis → plain talk",
  ],
  [
    "This painting is characterized by exquisite craftsmanship and profound influence.",
    "characterized by / exquisite craftsmanship / profound influence → simple",
  ],
];

for (const [input, label] of TEXTBOOK_INPUTS) {
  const output = naturalizeText(input, "en");
  // The output should NOT contain the textbook phrases
  const textbookCheck = detectTextbookStyle(output);
  assert(
    `${label}`,
    !textbookCheck.isTextbook,
    `Score ${textbookCheck.score}: [${textbookCheck.signals.join(", ")}] → "${output.slice(0, 80)}…"`,
  );
}

// =============================================================================
// TEST 2: Long sentences get shortened
// =============================================================================

log("\n" + "═".repeat(64), "bold");
log("  TEST 2: Sentence shortening", "bold");
log("═".repeat(64) + "\n", "bold");

const LONG_SENTENCE_INPUTS: [string, string][] = [
  [
    "This extraordinary painting that was created during a period of great upheaval in the region depicts a scene of remarkable beauty and emotional depth that continues to move viewers to this day.",
    "45-word sentence → multiple short ones",
  ],
  [
    "The artist worked through the night, pushing past exhaustion, because she knew that the plaster would dry by morning and her chance would be lost forever.",
    "26-word sentence with clause breaks",
  ],
  [
    "A small gesture. That changed everything.",
    "Already short — should stay unchanged",
  ],
];

for (const [input, label] of LONG_SENTENCE_INPUTS) {
  const output = naturalizeText(input, "en");
  const sentences = output.split(/[.!?]+/).filter(s => s.trim().length > 0);
  const maxWords = Math.max(...sentences.map(s => s.trim().split(/\s+/).length));
  assert(
    `${label} (max ${maxWords} words/sentence)`,
    maxWords <= 15,
    `Output: "${output.slice(0, 120)}…"`,
  );
}

// =============================================================================
// TEST 3: Context before name enforcement
// =============================================================================

log("\n" + "═".repeat(64), "bold");
log("  TEST 3: Context before name", "bold");
log("═".repeat(64) + "\n", "bold");

const NAME_FIRST_INPUTS: [string, string][] = [
  [
    "Botticelli's Primavera depicts a mythological spring scene in a lush garden.",
    "Botticelli's Primavera → context first",
  ],
  [
    "The Birth of Venus shows the goddess emerging from the sea foam.",
    "The Birth of Venus → context first",
  ],
  [
    "Imagine standing here 500 years ago. The air smells of pigment.",
    "Already context-first — no change needed",
  ],
];

for (const [input, label] of NAME_FIRST_INPUTS) {
  const output = naturalizeText(input, "en");
  // The output should not start with the artwork name (first 5 words)
  const firstWords = output.split(/\s+/).slice(0, 3).join(" ").toLowerCase();
  const startsWithName = firstWords.includes("botticelli") || firstWords.includes("the birth of venus");
  assert(
    `${label}`,
    !startsWithName,
    `Output starts with: "${output.slice(0, 80)}…"`,
  );
}

// =============================================================================
// TEST 4: Textbook detection catches bad scripts
// =============================================================================

log("\n" + "═".repeat(64), "bold");
log("  TEST 4: Textbook detection rejects academic style", "bold");
log("═".repeat(64) + "\n", "bold");

const TEXTBOOK_SAMPLES: [string, boolean, string][] = [
  [
    "This painting was created in 1485. It depicts a religious scene. The artist used oil on canvas. The composition follows a triangular arrangement. The colors are muted earth tones. Scholars have debated its attribution. It was restored in 1920. It measures 180 by 240 centimeters.",
    true,
    "Dry inventory-style placard",
  ],
  [
    "It is noteworthy that this seminal work exemplifies the oeuvre of the artist. Critical analysis reveals the profound influence of earlier masters. The aforementioned technique is characterized by exquisite craftsmanship.",
    true,
    "Dense academic prose",
  ],
  [
    "Imagine standing here 600 years ago. The air smells of wet plaster and pigment. A young apprentice, barely sixteen, made a choice that would define his career. He painted his own face into the crowd — knowing he could be punished for it.",
    false,
    "Natural tour-guide narration (should pass)",
  ],
  [
    "Here's the thing. This wasn't just a painting. It was a dare. The artist looked at everything that came before and said — I can do better. And honestly? He did.",
    false,
    "Colloquial tour narration (should pass)",
  ],
];

for (const [text, shouldBeTextbook, label] of TEXTBOOK_SAMPLES) {
  const detection = detectTextbookStyle(text);
  if (shouldBeTextbook) {
    assert(
      `REJECT: ${label} (score ${detection.score})`,
      detection.isTextbook,
      `Signals: ${detection.signals.join(", ")}`,
    );
  } else {
    assert(
      `PASS: ${label} (score ${detection.score})`,
      !detection.isTextbook,
      detection.signals.length > 0
        ? `Signals found: ${detection.signals.join(", ")}`
        : undefined,
    );
  }
}

// =============================================================================
// TEST 5: validateStopScript rejects textbook scripts
// =============================================================================

log("\n" + "═".repeat(64), "bold");
log("  TEST 5: Full script validation with textbook detection", "bold");
log("═".repeat(64) + "\n", "bold");

const GOOD_SCRIPT = `Imagine standing here 600 years ago. The air smells of wet plaster. A young apprentice made a choice. He painted his face into the crowd. Notice this. See the hidden self-portrait? That defiant look is still here. Someone poured their life into this.`;

const BAD_SCRIPT = `This painting, created circa 1485, exemplifies the Florentine School. It is noteworthy that scholars have debated its attribution. The composition is characterized by exquisite craftsmanship and was commissioned by the Medici family. Critical analysis reveals the profound influence of earlier masters.`;

const goodResult = validateStopScript(GOOD_SCRIPT, "en", "Self-Portrait");
const badResult = validateStopScript(BAD_SCRIPT, "en", "Madonna and Child");

assert(
  `Good script passes validation`,
  goodResult.isValid,
  goodResult.issues.length > 0 ? `Issues: ${goodResult.issues.join("; ")}` : undefined,
);
assert(
  `Good script is natural (textbook score: ${goodResult.textbookScore})`,
  goodResult.isNatural,
);
assert(
  `Bad script fails validation`,
  !badResult.isValid,
  `Issues: ${badResult.issues.join("; ")}`,
);
assert(
  `Bad script detected as textbook (score: ${badResult.textbookScore})`,
  !badResult.isNatural,
);

// =============================================================================
// SUMMARY
// =============================================================================

log("\n" + "═".repeat(64), "bold");
log(`  RESULTS: ${totalPassed} passed, ${totalFailed} failed`, "bold");
log("═".repeat(64), "bold");

if (totalFailed > 0) {
  log(`\n❌ Natural script test FAILED (${totalFailed} failures)\n`, "red");
} else {
  log(`\n✅ All natural script tests pass.\n`, "green");
}


    expect(totalFailed).toBe(0);
  });
});
