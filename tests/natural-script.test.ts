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
 */

import { describe, test, expect } from "vitest";
import { naturalizeText, detectTextbookStyle, validateStopScript } from "../src/lib/tour-scriptwriter";

// =============================================================================
// TEST DATA
// =============================================================================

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

const GOOD_SCRIPT = `Imagine standing here 600 years ago. The air smells of wet plaster. A young apprentice made a choice. He painted his face into the crowd. Notice this. See the hidden self-portrait? That defiant look is still here. Someone poured their life into this.`;

const BAD_SCRIPT = `This painting, created circa 1485, exemplifies the Florentine School. It is noteworthy that scholars have debated its attribution. The composition is characterized by exquisite craftsmanship and was commissioned by the Medici family. Critical analysis reveals the profound influence of earlier masters.`;

// =============================================================================
// VITEST TEST SUITE
// =============================================================================

describe("Natural Script", () => {
  describe("De-academicize textbook language", () => {
    for (const [input, label] of TEXTBOOK_INPUTS) {
      test(label, () => {
        const output = naturalizeText(input, "en");
        const textbookCheck = detectTextbookStyle(output);
        expect(textbookCheck.isTextbook).toBe(false);
      });
    }
  });

  describe("Sentence shortening", () => {
    for (const [input, label] of LONG_SENTENCE_INPUTS) {
      test(label, () => {
        const output = naturalizeText(input, "en");
        const sentences = output.split(/[.!?]+/).filter(s => s.trim().length > 0);
        const maxWords = Math.max(...sentences.map(s => s.trim().split(/\s+/).length));
        expect(maxWords).toBeLessThanOrEqual(15);
      });
    }
  });

  describe("Context before name", () => {
    for (const [input, label] of NAME_FIRST_INPUTS) {
      test(label, () => {
        const output = naturalizeText(input, "en");
        const firstWords = output.split(/\s+/).slice(0, 3).join(" ").toLowerCase();
        const startsWithName = firstWords.includes("botticelli") || firstWords.includes("the birth of venus");
        expect(startsWithName).toBe(false);
      });
    }
  });

  describe("Textbook detection", () => {
    for (const [text, shouldBeTextbook, label] of TEXTBOOK_SAMPLES) {
      test(label, () => {
        const detection = detectTextbookStyle(text);
        expect(detection.isTextbook).toBe(shouldBeTextbook);
      });
    }
  });

  describe("Full script validation", () => {
    test("Good script passes validation", () => {
      const goodResult = validateStopScript(GOOD_SCRIPT, "en", "Self-Portrait");
      expect(goodResult.isValid).toBe(true);
      expect(goodResult.isNatural).toBe(true);
    });

    test("Bad script fails validation", () => {
      const badResult = validateStopScript(BAD_SCRIPT, "en", "Madonna and Child");
      expect(badResult.isValid).toBe(false);
      expect(badResult.isNatural).toBe(false);
    });
  });
});
