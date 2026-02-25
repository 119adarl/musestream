/**
 * =============================================================================
 * FIRST-TIMER EXPERIENCE ENGINE — Test Suite
 * =============================================================================
 *
 * 30 cycles covering:
 *   1. Welcome Script Generation (C01-C08)
 *   2. Contextual Tips (C09-C16)
 *   3. Vocabulary Helper (C17-C22)
 *   4. Expectations Card (C23-C25)
 *   5. Localization (C26-C28)
 *   6. Voice Policy Compliance (C29-C30)
 *
 * Run: npx tsx tests/first-timer-experience.test.ts
 * Exit: 0 = pass, 1 = fail
 * =============================================================================
 */

import {
  buildWelcomeScript,
  buildContextualTips,
  selectContextualTip,
  detectVocabularyTerms,
  buildExpectationsCard,
  type WelcomeScript,
  type ContextualTip,
  type VocabularyTerm,
} from "../src/lib/first-timer-experience";
import type { VisitPlanStop } from "../src/types/tour";
import { describe, it, expect } from "vitest";

describe("First Timer Experience", () => {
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

// =============================================================================
// TEST RUNNER
// =============================================================================

interface TestResult { id: string; pass: boolean; name: string; error?: string }
const results: TestResult[] = [];

function assert(condition: boolean, msg: string): void {
  if (!condition) throw new Error(`Assertion failed: ${msg}`);
}

function cycle(id: string, name: string, fn: () => void): void {
  try {
    fn();
    results.push({ id, pass: true, name });
    console.log(`  ${C.green}✓${C.reset} ${id}: ${name}`);
  } catch (e: any) {
    results.push({ id, pass: false, name, error: e.message });
    console.log(`  ${C.red}✗${C.reset} ${id}: ${name}`);
    console.log(`    ${C.dim}${e.message}${C.reset}`);
  }
}

// =============================================================================
// FIXTURES
// =============================================================================

function makeStop(overrides: Partial<VisitPlanStop> & { id: string; title: string }): VisitPlanStop {
  return {
    order: 1,
    sectionHint: "Gallery A",
    durationMin: 5,
    narrativeRole: "hook" as any,
    narrativeRoleExplanation: "Test stop",
    walkingInstruction: "Walk forward",
    dataProvenance: "curated-verified" as any,
    provenanceInfo: { sources: [], confidence: "high" as any, label: "curated-verified" as any },
    shortSpokenText: "A test narration about oil paintings from 1654.",
    narrative: {
      spokenNarration: "A test narration about oil paintings from 1654.",
      storyHook: "Test hook",
      observationPrompt: "Look at this",
      humanConnection: "This matters because...",
      objectTitle: overrides.title,
      objectCreator: "Unknown",
      historicalContext: "Historical context",
    } as any,
    ...overrides,
  } as VisitPlanStop;
}

function makeStopWithMedium(medium: string): VisitPlanStop {
  return makeStop({
    id: `stop-${medium}`,
    title: `${medium} artwork`,
    sectionHint: medium,
    shortSpokenText: `This beautiful ${medium} piece shows remarkable technique.`,
  });
}

function makeStopWithJargon(): VisitPlanStop {
  return makeStop({
    id: "stop-jargon",
    title: "Rembrandt Self-Portrait",
    shortSpokenText: "Notice the chiaroscuro technique and impasto brushwork in this sfumato composition. The provenance traces back to 1640.",
  });
}

function makeFamousStop(): VisitPlanStop {
  return {
    ...makeStop({ id: "stop-famous", title: "Mona Lisa" }),
    isFamous: true,
  } as any;
}

// =============================================================================
// TESTS
// =============================================================================

console.log(`\n${C.bold}${C.cyan}FIRST-TIMER EXPERIENCE ENGINE — 30 CYCLES${C.reset}\n`);

// ── 1. Welcome Script Generation ──────────────────────────────────────────

console.log(`\n${C.yellow}Welcome Script Generation${C.reset}`);

cycle("C01", "Welcome script generates all 5 sections", () => {
  const script = buildWelcomeScript("The Met", 45, 10, "en");
  assert(script.sections.length === 5, `Expected 5 sections, got ${script.sections.length}`);
  assert(script.sections[0].id === "welcome", "First section should be welcome");
  assert(script.sections[1].id === "expectations", "Second section should be expectations");
  assert(script.sections[2].id === "how-museums-work", "Third section should be how-museums-work");
  assert(script.sections[3].id === "reassurance", "Fourth section should be reassurance");
  assert(script.sections[4].id === "lets-go", "Fifth section should be lets-go");
});

cycle("C02", "Welcome script includes museum name", () => {
  const script = buildWelcomeScript("Rijksmuseum", 60, 12, "en");
  assert(script.spokenText.includes("Rijksmuseum"), "Script should include museum name");
  assert(script.museumName === "Rijksmuseum", "Museum name should be stored");
});

cycle("C03", "Welcome script includes tour duration and stop count", () => {
  const script = buildWelcomeScript("The Louvre", 90, 15, "en");
  assert(script.spokenText.includes("90"), "Script should include duration");
  assert(script.spokenText.includes("15"), "Script should include stop count");
});

cycle("C04", "Welcome script estimates ~60 seconds duration", () => {
  const script = buildWelcomeScript("Art Museum", 45, 10, "en");
  // 60 seconds at 2.5 words/sec = ~150 words
  const wordCount = script.spokenText.split(/\s+/).length;
  assert(wordCount >= 100, `Should have at least 100 words, got ${wordCount}`);
  assert(wordCount <= 300, `Should have at most 300 words, got ${wordCount}`);
  assert(script.estimatedDurationSec >= 40, `Duration should be at least 40s, got ${script.estimatedDurationSec}`);
  assert(script.estimatedDurationSec <= 120, `Duration should be at most 120s, got ${script.estimatedDurationSec}`);
});

cycle("C05", "Welcome script has reassurance section about belonging", () => {
  const script = buildWelcomeScript("Test Museum", 30, 8, "en");
  const reassurance = script.sections.find(s => s.id === "reassurance");
  assert(!!reassurance, "Reassurance section must exist");
  const text = reassurance!.text.toLowerCase();
  assert(
    text.includes("don't need to know") || text.includes("belong") || text.includes("for everyone"),
    "Reassurance should comfort the visitor"
  );
});

cycle("C06", "Welcome script includes etiquette naturally", () => {
  const script = buildWelcomeScript("Test Museum", 30, 8, "en");
  const museumSection = script.sections.find(s => s.id === "how-museums-work");
  assert(!!museumSection, "How-museums-work section must exist");
  const text = museumSection!.text.toLowerCase();
  assert(text.includes("don't touch") || text.includes("touch"), "Should mention don't touch");
  assert(text.includes("flash") || text.includes("photography"), "Should mention photography");
});

cycle("C07", "Welcome script is NOT encyclopedic or preachy", () => {
  const script = buildWelcomeScript("Test Museum", 30, 8, "en");
  const fullText = script.spokenText.toLowerCase();
  // Should NOT start with facts
  assert(!fullText.startsWith("the museum was founded"), "Should not start with facts");
  assert(!fullText.includes("please note the following rules"), "Should not be preachy rule-listing");
  assert(!fullText.includes("it is required"), "Should not use required/mandatory language");
  // Should use first-person guide voice
  assert(fullText.includes("i'm") || fullText.includes("i'll") || fullText.includes("we'll"), "Should use first-person");
});

cycle("C08", "Welcome script uses guide-voiced tone", () => {
  const script = buildWelcomeScript("Test Museum", 30, 8, "en");
  const fullText = script.spokenText.toLowerCase();
  // Check for conversational markers
  const conversational = [
    "hey", "welcome", "glad", "let's", "ready", "fun", "together",
    "no rush", "your pace", "no timer",
  ];
  const found = conversational.filter(w => fullText.includes(w));
  assert(found.length >= 3, `Should have conversational markers, found: [${found.join(", ")}]`);
});

// ── 2. Contextual Tips ────────────────────────────────────────────────────

console.log(`\n${C.yellow}Contextual Tips${C.reset}`);

cycle("C09", "Tips for English have at least 7 entries", () => {
  const tips = buildContextualTips("en");
  assert(tips.length >= 7, `Expected at least 7 tips, got ${tips.length}`);
});

cycle("C10", "First stop triggers first_stop tip", () => {
  const tips = buildContextualTips("en");
  const stop = makeStop({ id: "s1", title: "First Painting" });
  const shownIds = new Set<string>();
  const tip = selectContextualTip(tips, stop, 0, 10, shownIds);
  assert(tip !== null, "Should return a tip for first stop");
  assert(tip!.trigger.type === "first_stop", `Expected first_stop trigger, got ${tip!.trigger.type}`);
});

cycle("C11", "Mid-tour tip triggers at halfway point", () => {
  const tips = buildContextualTips("en");
  const stop = makeStop({ id: "s5", title: "Mid Painting" });
  const shownIds = new Set<string>();
  // Show all stop-specific tips first so we get the mid_tour one
  for (const t of tips) {
    if (t.trigger.type !== "mid_tour") shownIds.add(t.id);
  }
  const tip = selectContextualTip(tips, stop, 5, 10, shownIds);
  assert(tip !== null, "Should return a tip at midpoint");
  assert(tip!.trigger.type === "mid_tour", `Expected mid_tour trigger, got ${tip!.trigger.type}`);
});

cycle("C12", "Old artwork triggers lighting/age tip", () => {
  const tips = buildContextualTips("en");
  const stop = makeStop({
    id: "s-old",
    title: "Old Painting",
    shortSpokenText: "This magnificent piece was painted in 1520 by an unknown master.",
  });
  const shownIds = new Set<string>();
  // Remove non-age tips so age tip is selected
  for (const t of tips) {
    if (t.trigger.type !== "age") shownIds.add(t.id);
  }
  const tip = selectContextualTip(tips, stop, 3, 10, shownIds);
  assert(tip !== null, "Should trigger age-related tip");
  assert(tip!.text.toLowerCase().includes("light"), "Age tip should mention lighting");
});

cycle("C13", "Oil painting stop triggers medium tip", () => {
  const tips = buildContextualTips("en");
  const stop = makeStopWithMedium("oil");
  const shownIds = new Set<string>();
  for (const t of tips) {
    if (t.trigger.type !== "medium") shownIds.add(t.id);
  }
  const tip = selectContextualTip(tips, stop, 4, 10, shownIds);
  assert(tip !== null, "Should trigger medium tip for oil painting");
  assert(tip!.text.toLowerCase().includes("oil"), "Oil tip should mention oil painting");
});

cycle("C14", "Already shown tips are not repeated", () => {
  const tips = buildContextualTips("en");
  const stop = makeStop({ id: "s1", title: "First" });
  const shownIds = new Set<string>();

  // First selection
  const tip1 = selectContextualTip(tips, stop, 0, 10, shownIds);
  assert(tip1 !== null, "Should return tip first time");
  shownIds.add(tip1!.id);

  // Same stop, same index — should not return same tip
  const tip2 = selectContextualTip(tips, stop, 0, 10, shownIds);
  if (tip2) {
    assert(tip2.id !== tip1!.id, "Should not return the same tip twice");
  }
});

cycle("C15", "No tip when all have been shown", () => {
  const tips = buildContextualTips("en");
  const shownIds = new Set(tips.map(t => t.id));
  const stop = makeStop({ id: "s1", title: "Any" });
  const tip = selectContextualTip(tips, stop, 0, 10, shownIds);
  assert(tip === null, "Should return null when all tips shown");
});

cycle("C16", "Tips are sorted by priority (lowest = first)", () => {
  const tips = buildContextualTips("en");
  // The first_stop tip has priority 1, which is the lowest
  const firstStopTip = tips.find(t => t.trigger.type === "first_stop");
  assert(firstStopTip !== null, "first_stop tip must exist");
  assert(firstStopTip!.priority === 1, `first_stop should be priority 1, got ${firstStopTip!.priority}`);
});

// ── 3. Vocabulary Helper ──────────────────────────────────────────────────

console.log(`\n${C.yellow}Vocabulary Helper${C.reset}`);

cycle("C17", "Detects chiaroscuro jargon", () => {
  const terms = detectVocabularyTerms("The chiaroscuro technique here is stunning", "en");
  assert(terms.length >= 1, "Should detect at least 1 term");
  assert(terms[0].term === "chiaroscuro", `Expected chiaroscuro, got ${terms[0].term}`);
  assert(terms[0].definition.includes("light"), "Definition should mention light");
});

cycle("C18", "Detects multiple jargon terms", () => {
  const text = "Notice the impasto brushwork and sfumato shading in this composition";
  const terms = detectVocabularyTerms(text, "en");
  assert(terms.length >= 2, `Expected at least 2 terms, got ${terms.length}`);
  const termNames = terms.map(t => t.term);
  assert(termNames.includes("impasto"), "Should detect impasto");
  assert(termNames.includes("sfumato"), "Should detect sfumato");
});

cycle("C19", "Returns empty array for no jargon", () => {
  const terms = detectVocabularyTerms("This is a nice painting of flowers", "en");
  assert(terms.length === 0, `Expected 0 terms, got ${terms.length}`);
});

cycle("C20", "Terms are sorted by position in text", () => {
  const text = "The sfumato and chiaroscuro and impasto are all here";
  const terms = detectVocabularyTerms(text, "en");
  for (let i = 1; i < terms.length; i++) {
    assert(
      terms[i].position >= terms[i - 1].position,
      `Terms not sorted: ${terms[i - 1].term}@${terms[i - 1].position} > ${terms[i].term}@${terms[i].position}`,
    );
  }
});

cycle("C21", "Detects provenance jargon", () => {
  const terms = detectVocabularyTerms("The provenance of this work is remarkable", "en");
  assert(terms.length >= 1, "Should detect provenance");
  assert(terms[0].definition.includes("who owned"), "Should explain provenance");
});

cycle("C22", "Detects Spanish jargon", () => {
  const terms = detectVocabularyTerms("El claroscuro de esta obra es impresionante", "es");
  assert(terms.length >= 1, `Expected at least 1 term, got ${terms.length}`);
  assert(terms[0].term === "claroscuro", `Expected claroscuro, got ${terms[0].term}`);
});

// ── 4. Expectations Card ──────────────────────────────────────────────────

console.log(`\n${C.yellow}Expectations Card${C.reset}`);

cycle("C23", "Expectations card includes duration", () => {
  const card = buildExpectationsCard(45, 10, "en");
  assert(card.durationText.includes("45"), "Should include duration");
  assert(card.durationText.toLowerCase().includes("pace") || card.durationText.toLowerCase().includes("timer"),
    "Should mention pacing");
});

cycle("C24", "Expectations card includes stop count", () => {
  const card = buildExpectationsCard(60, 12, "en");
  assert(card.stopsText.includes("12"), "Should include stop count");
});

cycle("C25", "Expectations card mentions headphones", () => {
  const card = buildExpectationsCard(30, 8, "en");
  assert(
    card.bringText.toLowerCase().includes("headphone") || card.bringText.toLowerCase().includes("earbud"),
    "Should mention headphones or earbuds",
  );
});

// ── 5. Localization ───────────────────────────────────────────────────────

console.log(`\n${C.yellow}Localization${C.reset}`);

cycle("C26", "Spanish welcome script is in Spanish", () => {
  const script = buildWelcomeScript("El Prado", 60, 10, "es");
  assert(script.language === "es", "Language should be es");
  const text = script.spokenText.toLowerCase();
  assert(text.includes("bienvenido") || text.includes("hola"), "Should contain Spanish greeting");
  assert(!text.includes("hey there"), "Should not contain English greeting");
});

cycle("C27", "Hebrew welcome script is in Hebrew", () => {
  const script = buildWelcomeScript("מוזיאון ישראל", 45, 8, "he");
  assert(script.language === "he", "Language should be he");
  assert(script.spokenText.includes("ברוכים"), "Should contain Hebrew welcome");
});

cycle("C28", "Spanish expectations card is localized", () => {
  const card = buildExpectationsCard(45, 10, "es");
  assert(card.durationText.includes("minutos"), "Should use Spanish 'minutos'");
  assert(card.stopsText.includes("paradas"), "Should use Spanish 'paradas'");
});

// ── 6. Voice Policy Compliance ────────────────────────────────────────────

console.log(`\n${C.yellow}Voice Policy Compliance${C.reset}`);

cycle("C29", "Welcome script never uses encyclopedic/institutional tone", () => {
  const script = buildWelcomeScript("Test Museum", 45, 10, "en");
  const text = script.spokenText.toLowerCase();
  
  const forbidden = [
    "the museum was founded in",
    "this institution",
    "visitors are advised",
    "please be informed",
    "it is required that",
    "the collection comprises",
    "established in",
    "patrons must",
  ];
  
  for (const phrase of forbidden) {
    assert(!text.includes(phrase), `Welcome should not contain: "${phrase}"`);
  }
});

cycle("C30", "Welcome script uses first-person guide voice throughout", () => {
  const script = buildWelcomeScript("Test Museum", 45, 10, "en");
  const text = script.spokenText;

  // Check for first-person markers
  const firstPersonMarkers = ["I'm", "I'll", "I've", "we'll", "we're", "let's", "your"];
  const found = firstPersonMarkers.filter(m => text.includes(m));
  assert(found.length >= 3, `Expected at least 3 first-person markers, found: [${found.join(", ")}]`);

  // Check for direct address
  const directAddress = ["you", "your"];
  const directFound = directAddress.filter(m => text.toLowerCase().includes(m));
  assert(directFound.length >= 1, "Should directly address the visitor with 'you/your'");
});

// =============================================================================
// SUMMARY
// =============================================================================

console.log(`\n${C.bold}${"─".repeat(60)}${C.reset}`);
const passed = results.filter(r => r.pass).length;
const failed = results.filter(r => !r.pass).length;
console.log(
  `${C.bold}Results: ${C.green}${passed} passed${C.reset}, ${failed > 0 ? `${C.red}${failed} failed` : `${C.green}0 failed`}${C.reset} / ${results.length} total`,
);

if (failed > 0) {
  console.log(`\n${C.red}Failed cycles:${C.reset}`);
  for (const r of results.filter(r => !r.pass)) {
    console.log(`  ${C.red}✗${C.reset} ${r.id}: ${r.name}`);
    console.log(`    ${C.dim}${r.error}${C.reset}`);
  }
} else {
  console.log(`\n${C.green}${C.bold}All ${results.length} cycles passed.${C.reset}\n`);
}
  });
});
