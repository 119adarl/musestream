/**
 * =============================================================================
 * AGENT D25: RICH NARRATION GENERATION ENGINE — Test Suite
 * =============================================================================
 *
 * 30 cycles testing all 4 subsystems + hard-fail validators.
 *
 * Subsystems tested:
 *   1. Narration Style Library (openings, transitions, closings)
 *   2. Rhetorical Device Engine (devices, sensory, rhythm)
 *   3. Exhibit-Specific Knowledge Templates (50 masterworks)
 *   4. Anti-Repetition System (Levenshtein, tracking, structure)
 *   5. Hard-fail validators
 *   6. Full tour narration integration
 * =============================================================================
 */

import {
  OPENING_TEMPLATES,
  TRANSITION_TEMPLATES,
  CLOSING_TEMPLATES,
  MASTERWORK_KNOWLEDGE,
  SENSORY_DENSITY,
  DEVICE_CALIBRATION,
  ARC_TEMPLATES,
  injectRhetoricalDevice,
  analyzeSentenceRhythm,
  levenshteinDistance,
  extractOpeningPattern,
  detectSentenceStructure,
  NarrationSessionTracker,
  selectOpening,
  selectTransition,
  selectClosing,
  fillSlots,
  lookupMasterwork,
  generateStopNarration,
  generateTourNarration,
  validateTourNarration,
  type NarrationInput,
  type NarrationTemplate,
  type ComplexityLevel,
  type GeneratedNarration,
  type OpeningStrategy,
  type TransitionTechnique,
  type ClosingStrategy,
} from "../src/lib/planner/rich-narration-engine";
import { describe, it, expect } from "vitest";

describe("Rich Narration Engine", () => {
  it("passes all assertions", () => {

// =============================================================================
// HELPERS
// =============================================================================

let passCount = 0;
let failCount = 0;
let cycleCount = 0;

function assert(condition: boolean, label: string): void {
  if (condition) {
    passCount++;
    console.log(`  \x1b[32m✅ ${label}\x1b[0m`);
  } else {
    failCount++;
    console.error(`  \x1b[31m❌ ${label}\x1b[0m`);
  }
}

function cycle(name: string): void {
  cycleCount++;
  console.log(`\n\x1b[1;35m═══ CYCLE ${cycleCount}: ${name} ${"═".repeat(Math.max(0, 55 - name.length))}\x1b[0m`);
}

function section(name: string): void {
  console.log(`\n\x1b[1m── ${name} ${"─".repeat(Math.max(0, 60 - name.length))}\x1b[0m`);
}

// =============================================================================
// TEST DATA FACTORIES
// =============================================================================

function makeInput(overrides: Partial<NarrationInput> = {}): NarrationInput {
  return {
    title: "The Starry Night",
    artist: "Vincent van Gogh",
    date: "1889",
    medium: "Oil on canvas",
    description: "Swirling night sky painted from the asylum window.",
    narrativeRole: "buildup",
    stopIndex: 1,
    totalStops: 8,
    complexity: "accessible",
    ...overrides,
  };
}

function makeFullTourInputs(count: number = 8): NarrationInput[] {
  const titles = [
    { title: "Mona Lisa", artist: "Leonardo da Vinci", role: "hook" as const },
    { title: "The Starry Night", artist: "Vincent van Gogh", role: "buildup" as const },
    { title: "Girl with a Pearl Earring", artist: "Johannes Vermeer", role: "buildup" as const },
    { title: "The Great Wave off Kanagawa", artist: "Katsushika Hokusai", role: "pivot" as const },
    { title: "Guernica", artist: "Pablo Picasso", role: "climax" as const },
    { title: "Water Lilies", artist: "Claude Monet", role: "denouement" as const },
    { title: "The Persistence of Memory", artist: "Salvador Dalí", role: "denouement" as const },
    { title: "The Birth of Venus", artist: "Sandro Botticelli", role: "coda" as const },
  ];

  return titles.slice(0, count).map((t, i) => makeInput({
    title: t.title,
    artist: t.artist,
    narrativeRole: t.role,
    stopIndex: i,
    totalStops: count,
    prevTitle: i > 0 ? titles[i - 1].title : undefined,
    theme: "human condition",
    centralQuestion: "What connects us across centuries?",
  }));
}

// =============================================================================
// CYCLE 1-5: NARRATION STYLE LIBRARY — Counts + Structure
// =============================================================================

cycle("Opening templates — count and variety");
{
  section("50+ opening templates");
  assert(OPENING_TEMPLATES.length >= 50, `${OPENING_TEMPLATES.length} opening templates (need ≥50)`);

  const strategies = new Set(OPENING_TEMPLATES.map(t => t.strategy));
  assert(strategies.size >= 8, `${strategies.size} distinct opening strategies (need ≥8)`);

  // All required strategies present
  const required: OpeningStrategy[] = ["question", "anecdote", "sensory", "counter_intuitive", "personal_invitation", "historical_scene"];
  for (const r of required) {
    assert(strategies.has(r), `Strategy "${r}" present`);
  }
}

cycle("Opening templates — unique pattern signatures");
{
  section("No duplicate pattern signatures");
  const signatures = OPENING_TEMPLATES.map(t => t.patternSignature);
  const uniqueSigs = new Set(signatures);
  assert(uniqueSigs.size === signatures.length, `All ${signatures.length} pattern signatures are unique`);
}

cycle("Transition templates — count and variety");
{
  section("50+ transition templates");
  assert(TRANSITION_TEMPLATES.length >= 50, `${TRANSITION_TEMPLATES.length} transition templates (need ≥50)`);

  const strategies = new Set(TRANSITION_TEMPLATES.map(t => t.strategy));
  assert(strategies.size >= 10, `${strategies.size} distinct transition techniques (need ≥10)`);

  const required: TransitionTechnique[] = ["contrast", "comparison", "cause_effect", "zoom_in", "temporal_shift", "material_focus"];
  for (const r of required) {
    assert(strategies.has(r), `Technique "${r}" present`);
  }
}

cycle("Closing templates — count and variety");
{
  section("30+ closing templates");
  assert(CLOSING_TEMPLATES.length >= 30, `${CLOSING_TEMPLATES.length} closing templates (need ≥30)`);

  const strategies = new Set(CLOSING_TEMPLATES.map(t => t.strategy));
  assert(strategies.size >= 8, `${strategies.size} distinct closing strategies (need ≥8)`);

  const required: ClosingStrategy[] = ["reflection", "callback_to_opening", "forward_look", "lingering_question", "emotional_release", "silence_invitation"];
  for (const r of required) {
    assert(strategies.has(r), `Strategy "${r}" present`);
  }
}

cycle("Template quality — no empty text, all have pattern signatures");
{
  section("Template data integrity");
  const all = [...OPENING_TEMPLATES, ...TRANSITION_TEMPLATES, ...CLOSING_TEMPLATES];
  let emptyCount = 0;
  let noPatternCount = 0;

  for (const t of all) {
    if (!t.text || t.text.trim().length < 10) emptyCount++;
    if (!t.patternSignature || t.patternSignature.trim().length < 3) noPatternCount++;
  }

  assert(emptyCount === 0, `No empty/short templates (found ${emptyCount})`);
  assert(noPatternCount === 0, `All templates have pattern signatures (missing ${noPatternCount})`);
  assert(all.every(t => t.id.length > 0), "All templates have IDs");
  assert(all.every(t => t.minComplexity), "All templates have complexity levels");
}

// =============================================================================
// CYCLE 6-10: RHETORICAL DEVICE ENGINE
// =============================================================================

cycle("Sensory density recommendations exist for all exhibit types");
{
  section("Exhibit type coverage");
  const types = ["painting", "sculpture", "textile", "ceramic", "metalwork", "photograph", "print", "manuscript", "installation", "mixed_media", "furniture", "jewelry", "armor", "fresco", "mosaic"];
  for (const t of types) {
    assert(SENSORY_DENSITY[t as keyof typeof SENSORY_DENSITY] !== undefined, `Sensory density for "${t}"`);
    assert(SENSORY_DENSITY[t as keyof typeof SENSORY_DENSITY].length > 0, `"${t}" has ≥1 recommended channel`);
  }
}

cycle("Device calibration by complexity level");
{
  section("Complexity levels");
  const levels: ComplexityLevel[] = ["accessible", "moderate", "scholarly"];
  for (const level of levels) {
    const devices = DEVICE_CALIBRATION[level];
    assert(devices.length > 0, `"${level}" has devices (${devices.length})`);
  }

  // Scholarly should have the most
  assert(
    DEVICE_CALIBRATION.scholarly.length >= DEVICE_CALIBRATION.accessible.length,
    `Scholarly (${DEVICE_CALIBRATION.scholarly.length}) ≥ accessible (${DEVICE_CALIBRATION.accessible.length})`,
  );
}

cycle("Rhetorical device injection");
{
  section("Simile, metaphor, antithesis injection");
  const base = "The painting glows.";
  const simile = injectRhetoricalDevice(base, "simile", { comparison: "a window into another world" });
  assert(simile.includes("like a window"), `Simile injected: "${simile}"`);

  const antithesis = injectRhetoricalDevice(base, "antithesis", { comparison: "the room is dark" });
  assert(antithesis.includes("And yet"), `Antithesis injected: "${antithesis}"`);
}

cycle("Sentence rhythm analysis");
{
  section("Short + long sentence mix");
  const goodRhythm = "Short. Punchy. But then a longer sentence that flows and carries you through the meaning of what you're seeing here in this extraordinary space.";
  const analysis = analyzeSentenceRhythm(goodRhythm);

  assert(analysis.hasShortPunchy, "Detected short punchy sentences");
  assert(analysis.hasFlowing, "Detected flowing sentence");
  assert(analysis.variance > 10, `High variance (${analysis.variance.toFixed(1)} > 10)`);
  assert(analysis.rhythmScore >= 50, `Good rhythm score (${analysis.rhythmScore})`);
}

cycle("Flat rhythm detection");
{
  section("Monotone sentence lengths detected");
  const flatRhythm = "This is a sentence. That is a sentence. Here is a sentence. Look at this one.";
  const analysis = analyzeSentenceRhythm(flatRhythm);

  assert(!analysis.hasFlowing, "No flowing sentences detected");
  assert(analysis.variance < 5, `Low variance (${analysis.variance.toFixed(1)} < 5)`);
}

// =============================================================================
// CYCLE 11-15: EXHIBIT-SPECIFIC KNOWLEDGE TEMPLATES
// =============================================================================

cycle("50 masterworks in knowledge base");
{
  section("Masterwork count and structure");
  assert(MASTERWORK_KNOWLEDGE.length >= 50, `${MASTERWORK_KNOWLEDGE.length} masterworks (need ≥50)`);

  const uniqueTitles = new Set(MASTERWORK_KNOWLEDGE.map(m => m.title));
  assert(uniqueTitles.size >= 50, `${uniqueTitles.size} unique titles`);
}

cycle("Masterwork data quality — factual hooks");
{
  section("All masterworks have factual hooks");
  let hookless = 0;
  let totalHooks = 0;
  for (const m of MASTERWORK_KNOWLEDGE) {
    if (!m.factualHooks || m.factualHooks.length === 0) hookless++;
    totalHooks += m.factualHooks?.length || 0;
  }
  assert(hookless === 0, `All masterworks have factual hooks (${hookless} missing)`);
  assert(totalHooks >= 100, `${totalHooks} total factual hooks across all works (need ≥100)`);
}

cycle("Masterwork data quality — required fields");
{
  section("Essential fields present");
  let issues = 0;
  for (const m of MASTERWORK_KNOWLEDGE) {
    if (!m.title || !m.artist || !m.date || !m.medium) issues++;
    if (!m.culturalContext || m.culturalContext.length < 20) issues++;
    if (!m.humanStory || m.humanStory.length < 20) issues++;
    if (!m.contemporaryRelevance || m.contemporaryRelevance.length < 20) issues++;
  }
  assert(issues === 0, `All masterworks have complete required fields (${issues} issues)`);
}

cycle("Masterwork lookup by title");
{
  section("Lookup function");
  const mona = lookupMasterwork("Mona Lisa");
  assert(mona !== null, "Found Mona Lisa by exact title");
  assert(mona?.artist === "Leonardo da Vinci", "Correct artist for Mona Lisa");

  const starry = lookupMasterwork("starry night");
  assert(starry !== null, "Found Starry Night by partial lowercase");

  const guernica = lookupMasterwork("Guernica");
  assert(guernica !== null, "Found Guernica");
  assert(guernica!.factualHooks.length >= 3, `Guernica has ${guernica!.factualHooks.length} hooks`);

  const notFound = lookupMasterwork("Totally Made Up Painting");
  assert(notFound === null, "Returns null for unknown work");
}

cycle("Major museums represented");
{
  section("Geographic diversity of masterworks");
  const locations = MASTERWORK_KNOWLEDGE.map(m => m.location);
  const hasLouvre = locations.some(l => l.includes("Louvre"));
  const hasMoMA = locations.some(l => l.includes("MoMA"));
  const hasPrado = locations.some(l => l.includes("Prado"));
  const hasUffizi = locations.some(l => l.includes("Uffizi"));
  const hasNationalGallery = locations.some(l => l.includes("National Gallery"));

  assert(hasLouvre, "Louvre represented");
  assert(hasMoMA, "MoMA represented");
  assert(hasPrado, "Prado represented");
  assert(hasUffizi, "Uffizi represented");
  assert(hasNationalGallery, "National Gallery represented");
}

// =============================================================================
// CYCLE 16-20: ANTI-REPETITION SYSTEM
// =============================================================================

cycle("Levenshtein distance — basic correctness");
{
  section("Known distance pairs");
  assert(levenshteinDistance("", "") === 0, "Empty strings: 0");
  assert(levenshteinDistance("abc", "") === 3, "'abc' vs '': 3");
  assert(levenshteinDistance("kitten", "sitting") === 3, "'kitten' vs 'sitting': 3");
  assert(levenshteinDistance("hello", "hello") === 0, "Identical: 0");
  assert(levenshteinDistance("a", "b") === 1, "Single char diff: 1");
}

cycle("Opening pattern extraction");
{
  section("Pattern normalization");
  const p1 = extractOpeningPattern("What would you risk everything for? The person who made this had an answer.");
  assert(p1.length > 0, `Pattern extracted: "${p1}"`);
  assert(!p1.includes("?"), "Question mark removed (pattern is first sentence only)");

  const p2 = extractOpeningPattern("Close your eyes for a second. Now open them.");
  assert(p2.includes("close your eyes"), `Sensory pattern: "${p2}"`);
}

cycle("Sentence structure detection");
{
  section("Structure classification");
  assert(detectSentenceStructure("What would you risk?") === "interrogative", "Question → interrogative");
  assert(detectSentenceStructure("Look at this painting.") === "imperative", "Imperative detected");
  assert(detectSentenceStructure("The painting glows.") === "deictic", "Deictic 'The' detected");
  assert(detectSentenceStructure("I love this piece.") === "first-person", "First-person detected");
  assert(detectSentenceStructure("You can see the light.") === "second-person", "Second-person detected");
  assert(detectSentenceStructure("Beauty emerges from chaos.") === "declarative", "Declarative detected");
}

cycle("Session tracker — pattern recording");
{
  section("Track and retrieve patterns");
  const tracker = new NarrationSessionTracker();

  const narration1: GeneratedNarration = {
    text: "What would you risk? This is the question.",
    openingStrategy: "question",
    openingPattern: "question-existential",
    transitionTechnique: null,
    closingStrategy: null,
    devicesUsed: ["rhetorical_question"],
    sensoryChannelsUsed: [],
    hasSpecificKnowledge: false,
    sentenceCount: 2,
    wordCount: 10,
    avgSentenceLength: 5,
    sentenceLengthVariance: 2,
  };

  tracker.record(0, narration1);
  assert(tracker.isPatternUsed("question-existential"), "Pattern recorded");
  assert(!tracker.isPatternUsed("question-perceptual"), "Unused pattern not found");
}

cycle("Session tracker — Levenshtein distance tracking");
{
  section("Minimum distance between openings");
  const tracker = new NarrationSessionTracker();

  tracker.record(0, {
    text: "What would you risk everything for?",
    openingStrategy: "question", openingPattern: "q1",
    transitionTechnique: null, closingStrategy: null,
    devicesUsed: [], sensoryChannelsUsed: [],
    hasSpecificKnowledge: false,
    sentenceCount: 1, wordCount: 7, avgSentenceLength: 7, sentenceLengthVariance: 0,
  });

  const dist = tracker.getMinLevenshteinDistance("What would you risk nothing for?");
  assert(dist > 0, `Distance > 0 (got ${dist})`);
  assert(dist < 20, `Distance < 20 (got ${dist}) — similar sentences`);

  const farDist = tracker.getMinLevenshteinDistance("Close your eyes and imagine a completely different world.");
  assert(farDist > dist, `Different opening is farther (${farDist} > ${dist})`);
}

// =============================================================================
// CYCLE 21-25: NARRATION GENERATION
// =============================================================================

cycle("Single stop narration generation");
{
  section("Generate for Mona Lisa");
  const tracker = new NarrationSessionTracker();
  const input = makeInput({
    title: "Mona Lisa",
    artist: "Leonardo da Vinci",
    narrativeRole: "hook",
    stopIndex: 0,
    totalStops: 8,
  });

  const narration = generateStopNarration(input, tracker);
  assert(narration.text.length > 50, `Narration text is substantive (${narration.text.length} chars)`);
  assert(narration.openingStrategy !== undefined, `Opening strategy: "${narration.openingStrategy}"`);
  assert(narration.openingPattern.length > 0, `Opening pattern: "${narration.openingPattern}"`);
  assert(narration.hasSpecificKnowledge, "Has exhibit-specific knowledge (Mona Lisa)");
  assert(narration.sentenceCount >= 3, `${narration.sentenceCount} sentences`);
}

cycle("Full tour narration — no duplicate openings");
{
  section("8-stop tour with unique openings");
  const inputs = makeFullTourInputs(8);
  const result = generateTourNarration(inputs);

  assert(result.narrations.length === 8, "8 narrations generated");

  // Check all openings are unique patterns
  const patterns = result.narrations.map(n => n.openingPattern);
  const uniquePatterns = new Set(patterns);
  assert(
    uniquePatterns.size === patterns.length,
    `All ${patterns.length} opening patterns unique (got ${uniquePatterns.size} unique)`,
  );
}

cycle("Full tour narration — rhetorical variation");
{
  section("Devices and sensory channels across tour");
  const inputs = makeFullTourInputs(8);
  const result = generateTourNarration(inputs);

  const allDevices = new Set(result.narrations.flatMap(n => n.devicesUsed));
  assert(allDevices.size >= 2, `${allDevices.size} distinct rhetorical devices used across tour`);

  const allSensory = new Set(result.narrations.flatMap(n => n.sensoryChannelsUsed));
  assert(allSensory.size >= 1, `${allSensory.size} sensory channels engaged`);

  // At least some stops should have specific knowledge
  const knowledgeCount = result.narrations.filter(n => n.hasSpecificKnowledge).length;
  assert(knowledgeCount >= 4, `${knowledgeCount} stops have exhibit-specific knowledge (need ≥4)`);
}

cycle("Full tour narration — closing present");
{
  section("Last stop has closing strategy");
  const inputs = makeFullTourInputs(8);
  const result = generateTourNarration(inputs);

  const lastNarration = result.narrations[7];
  assert(lastNarration.closingStrategy !== null, `Closing strategy: "${lastNarration.closingStrategy}"`);

  // Non-last stops should have transitions
  for (let i = 0; i < 7; i++) {
    assert(
      result.narrations[i].transitionTechnique !== null,
      `Stop ${i + 1} has transition: "${result.narrations[i].transitionTechnique}"`,
    );
  }
}

cycle("Slot filling works correctly");
{
  section("Template variable substitution");
  const filled = fillSlots(
    "{artist} painted this in {year}. The work titled {title} continues to resonate.",
    makeInput({ title: "Water Lilies", artist: "Monet", date: "1906" }),
  );

  assert(filled.includes("Monet"), "Artist slot filled");
  assert(filled.includes("1906"), "Year slot filled");
  assert(filled.includes("Water Lilies"), "Title slot filled");
  assert(!filled.includes("{"), "No unresolved slots");
}

// =============================================================================
// CYCLE 26-28: HARD-FAIL VALIDATORS
// =============================================================================

cycle("HARD FAIL: duplicate opening patterns");
{
  section("Manually constructed duplicate");
  const narrations: GeneratedNarration[] = [
    {
      text: "What would you risk? Narration A.",
      openingStrategy: "question", openingPattern: "question-existential",
      transitionTechnique: "contrast", closingStrategy: null,
      devicesUsed: ["rhetorical_question"], sensoryChannelsUsed: [],
      hasSpecificKnowledge: true,
      sentenceCount: 2, wordCount: 10, avgSentenceLength: 5, sentenceLengthVariance: 3,
    },
    {
      text: "What would you risk? Narration B.",
      openingStrategy: "question", openingPattern: "question-existential",
      transitionTechnique: "comparison", closingStrategy: null,
      devicesUsed: ["rhetorical_question"], sensoryChannelsUsed: [],
      hasSpecificKnowledge: true,
      sentenceCount: 2, wordCount: 10, avgSentenceLength: 5, sentenceLengthVariance: 3,
    },
  ];

  const metrics = new NarrationSessionTracker();
  narrations.forEach((n, i) => metrics.record(i, n));

  const result = validateTourNarration(narrations, metrics.getMetrics());
  assert(!result.valid, "Validation FAILS for duplicate openings");
  assert(
    result.errors.some(e => e.code === "DUPLICATE_OPENING_PATTERN"),
    "DUPLICATE_OPENING_PATTERN error present",
  );
}

cycle("HARD FAIL: no rhetorical variation");
{
  section("Flat narration with no devices or sensory language");
  const narrations: GeneratedNarration[] = [
    {
      text: "This is text. This is more text. This is even more text.",
      openingStrategy: "question", openingPattern: "pattern-a",
      transitionTechnique: null, closingStrategy: null,
      devicesUsed: [],
      sensoryChannelsUsed: [],
      hasSpecificKnowledge: false,
      sentenceCount: 3, wordCount: 15, avgSentenceLength: 5, sentenceLengthVariance: 0,
    },
  ];

  const tracker = new NarrationSessionTracker();
  narrations.forEach((n, i) => tracker.record(i, n));

  const result = validateTourNarration(narrations, tracker.getMetrics());
  assert(!result.valid, "Validation FAILS for flat narration");
  assert(
    result.errors.some(e => e.code === "NO_RHETORICAL_VARIATION"),
    "NO_RHETORICAL_VARIATION error present",
  );
}

cycle("Valid tour passes validation");
{
  section("Well-formed 8-stop tour");
  const inputs = makeFullTourInputs(8);
  const result = generateTourNarration(inputs);

  assert(result.validation.valid, `Tour is valid (score: ${result.validation.score})`);
  assert(result.validation.errors.length === 0, "No hard-fail errors");
  assert(result.validation.score >= 50, `Score ≥ 50 (got ${result.validation.score})`);
}

// =============================================================================
// CYCLE 29-30: FULL INTEGRATION + METRICS
// =============================================================================

cycle("Full integration — repetition metrics");
{
  section("Anti-repetition metrics for 8-stop tour");
  const inputs = makeFullTourInputs(8);
  const result = generateTourNarration(inputs);

  const m = result.repetitionMetrics;
  assert(m.uniqueOpeningPatterns === 8, `8 unique opening patterns (got ${m.uniqueOpeningPatterns})`);
  assert(m.totalOpenings === 8, "8 total openings");
  assert(m.minLevenshteinDistance > 0, `Min Levenshtein distance > 0 (got ${m.minLevenshteinDistance})`);
  assert(m.avgLevenshteinDistance > 10, `Avg Levenshtein distance > 10 (got ${m.avgLevenshteinDistance.toFixed(1)})`);
  assert(m.uniqueSentenceStructures >= 3, `≥3 unique sentence structures (got ${m.uniqueSentenceStructures})`);

  console.log(`\n  \x1b[36mRepetition Metrics:\x1b[0m`);
  console.log(`    Unique patterns:    ${m.uniqueOpeningPatterns}/${m.totalOpenings}`);
  console.log(`    Min Levenshtein:    ${m.minLevenshteinDistance}`);
  console.log(`    Avg Levenshtein:    ${m.avgLevenshteinDistance.toFixed(1)}`);
  console.log(`    Unique structures:  ${m.uniqueSentenceStructures}`);
  console.log(`    Phrase reuse items: ${m.phraseReuse.length}`);
}

cycle("Full integration — narration samples");
{
  section("Print sample narrations for manual inspection");
  const inputs = makeFullTourInputs(4);
  const result = generateTourNarration(inputs);

  for (let i = 0; i < result.narrations.length; i++) {
    const n = result.narrations[i];
    console.log(`\n  \x1b[36mStop ${i + 1}: ${inputs[i].title} [${n.openingStrategy}]\x1b[0m`);
    console.log(`    ${n.text.slice(0, 200)}${n.text.length > 200 ? "..." : ""}`);
    console.log(`    Devices: ${n.devicesUsed.join(", ") || "none"}`);
    console.log(`    Sensory: ${n.sensoryChannelsUsed.join(", ") || "none"}`);
    console.log(`    Knowledge: ${n.hasSpecificKnowledge ? "YES" : "no"}`);
    console.log(`    Sentences: ${n.sentenceCount}, Words: ${n.wordCount}, Variance: ${n.sentenceLengthVariance}`);
  }

  assert(result.validation.valid, `4-stop tour valid (score: ${result.validation.score})`);

  // All narrations are different
  const texts = result.narrations.map(n => n.text);
  const uniqueTexts = new Set(texts);
  assert(uniqueTexts.size === texts.length, "All narration texts are unique");
}

// =============================================================================
// FINAL REPORT
// =============================================================================

console.log("\n" + "═".repeat(70));
console.log(`\x1b[1m AGENT D25 RICH NARRATION ENGINE — TEST REPORT\x1b[0m`);
console.log("═".repeat(70));
console.log(`\x1b[1m Cycles:\x1b[0m    ${cycleCount}/30`);
console.log(`\x1b[32m Passed:\x1b[0m    ${passCount}`);
console.log(`\x1b[31m Failed:\x1b[0m    ${failCount}`);
console.log(`\x1b[1m Total:\x1b[0m     ${passCount + failCount}`);
console.log(`\x1b[1m Library:\x1b[0m   ${OPENING_TEMPLATES.length} openings, ${TRANSITION_TEMPLATES.length} transitions, ${CLOSING_TEMPLATES.length} closings`);
console.log(`\x1b[1m Knowledge:\x1b[0m ${MASTERWORK_KNOWLEDGE.length} masterworks`);
console.log("═".repeat(70));

if (failCount > 0) {
  console.error(`\n\x1b[31m❌ ${failCount} ASSERTIONS FAILED\x1b[0m`);
} else {
  console.log(`\n\x1b[32m✅ ALL ${passCount} ASSERTIONS PASSED across ${cycleCount} CYCLES\x1b[0m`);
}


    expect(failCount).toBe(0);
  });
});
