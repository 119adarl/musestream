/**
 * =============================================================================
 * AGENT D28: AUDIENCE-ADAPTIVE NARRATION ENGINE — 30-CYCLE TEST SUITE
 * =============================================================================
 *
 * Cycle  1-6:  Audience Profiles
 * Cycle  7-12: Age-Appropriate Content Gate
 * Cycle 13-18: Engagement Mechanic Adapter
 * Cycle 19-24: Vocabulary Calibration
 * Cycle 25-30: Hard-fail validators + full integration
 *
 * =============================================================================
 */

import {
  type AudienceSegment,
  type ExhibitContent,
  type ContentGateResult,
  type EngagementPrompt,
  type VocabularyAnalysis,
  type AdaptedNarration,
  type NarrationValidation,

  AUDIENCE_PROFILES,
  ART_JARGON,

  detectSensitivity,
  applyContentGate,
  generateEngagement,
  detectJargon,
  defineJargonInline,
  removeJargon,
  estimateReadingLevel,
  analyzeVocabulary,
  adaptNarrationForAudience,
  validateAdaptedNarration,
} from "../src/lib/planner/audience-adaptive-narration";
import { describe, it, expect } from "vitest";

describe("Audience Adaptive Narration", () => {
  it("passes all assertions", () => {

// =============================================================================
// HELPERS
// =============================================================================

let passed = 0;
let failed = 0;

function assert(condition: boolean, msg: string) {
  if (condition) {
    passed++;
  } else {
    failed++;
    console.error(`  ✗ FAIL: ${msg}`);
  }
}

function mockExhibit(overrides: Partial<ExhibitContent> = {}): ExhibitContent {
  return {
    id: "ex-1",
    title: "Water Lilies",
    rawNarration: "Monet painted these water lilies using the impressionism technique of chiaroscuro and impasto. The sfumato effect creates a dreamy atmosphere.",
    sensitivityTags: [],
    artTerms: ["impressionism", "chiaroscuro", "impasto", "sfumato"],
    factualClaims: ["Monet painted water lilies"],
    period: "1906",
    medium: "Oil on canvas",
    artist: "Claude Monet",
    ...overrides,
  };
}

function mockViolentExhibit(): ExhibitContent {
  return {
    id: "ex-violent",
    title: "The Battle",
    rawNarration: "This painting depicts a brutal battle where soldiers are wounded and dying. Blood covers the battlefield. The execution of prisoners is shown in the foreground.",
    sensitivityTags: ["violence", "death"],
    artTerms: [],
    factualClaims: [],
  };
}

function mockNudeExhibit(): ExhibitContent {
  return {
    id: "ex-nude",
    title: "Venus",
    rawNarration: "This sensual nude figure represents the goddess of love. The erotic quality of the painting was considered scandalous at the time.",
    sensitivityTags: ["nudity", "romantic"],
    artTerms: [],
    factualClaims: [],
  };
}

// =============================================================================
// CYCLE 1: AUDIENCE PROFILES — ALL 6 DEFINED
// =============================================================================
console.log("\n═══ CYCLE 1: Audience Profiles — All 6 Defined ═══");

(() => {
  const segments: AudienceSegment[] = [
    "children", "teens", "adults_casual", "adults_expert", "families", "accessibility",
  ];

  for (const seg of segments) {
    const p = AUDIENCE_PROFILES[seg];
    assert(p !== undefined, `C1: Profile exists for ${seg}`);
    assert(p.segment === seg, `C1: ${seg} profile.segment matches`);
    assert(p.label.length > 0, `C1: ${seg} has label`);
    assert(p.readingLevel > 0, `C1: ${seg} has reading level`);
    assert(p.maxSentenceWords > 0, `C1: ${seg} has max sentence words`);
    assert(p.storytellingApproach.length > 0, `C1: ${seg} has storytelling approach`);
    assert(p.narrativeFeatures.length >= 3, `C1: ${seg} has ≥3 narrative features`);
    assert(p.allowedEngagements.length > 0, `C1: ${seg} has allowed engagements`);
  }
})();

// =============================================================================
// CYCLE 2: CHILDREN PROFILE — STORY-BASED
// =============================================================================
console.log("\n═══ CYCLE 2: Children Profile ═══");

(() => {
  const p = AUDIENCE_PROFILES.children;
  assert(p.readingLevel <= 5, "C2: Children reading level ≤ 5th grade");
  assert(p.maxSentenceWords <= 12, "C2: Children max sentence ≤ 12 words");
  assert(p.jargonPolicy === "forbidden", "C2: Jargon forbidden for children");
  assert(p.stopDurationMultiplier < 1.0, "C2: Children stops shorter than default");
  assert(p.allowedEngagements.includes("scavenger_hunt"), "C2: Children have scavenger hunts");
  assert(p.allowedEngagements.includes("imagination"), "C2: Children have imagination prompts");
  assert(p.allowedEngagements.includes("drawing_prompt"), "C2: Children have drawing prompts");
  assert(p.sensitivityRules.violence === "block", "C2: Violence blocked for children");
  assert(p.sensitivityRules.nudity === "block", "C2: Nudity blocked for children");
  assert(p.sensitivityRules.death === "block", "C2: Death blocked for children");
})();

// =============================================================================
// CYCLE 3: TEENS PROFILE — RELEVANCE-BASED
// =============================================================================
console.log("\n═══ CYCLE 3: Teens Profile ═══");

(() => {
  const p = AUDIENCE_PROFILES.teens;
  assert(p.readingLevel <= 10, "C3: Teens reading level ≤ 10th grade");
  assert(p.jargonPolicy === "define_inline", "C3: Teens get inline jargon definitions");
  assert(p.allowedEngagements.includes("hot_take"), "C3: Teens have hot takes");
  assert(p.allowedEngagements.includes("social_insight"), "C3: Teens have social insights");
  assert(p.allowedEngagements.includes("debate_starter"), "C3: Teens have debate starters");
  assert(p.sensitivityRules.violence === "adapt", "C3: Violence adapted (not blocked) for teens");
  assert(p.narrativeFeatures.some(f => f.toLowerCase().includes("contemporary")), "C3: Teen features mention contemporary culture");
})();

// =============================================================================
// CYCLE 4: CASUAL ADULTS — NARRATIVE-DRIVEN
// =============================================================================
console.log("\n═══ CYCLE 4: Casual Adults Profile ═══");

(() => {
  const p = AUDIENCE_PROFILES.adults_casual;
  assert(p.readingLevel === 12, "C4: Casual adults = 12th grade reading level");
  assert(p.jargonPolicy === "define_inline", "C4: Casual adults get inline definitions");
  assert(p.narrativeFeatures.some(f => f.toLowerCase().includes("dinner party")), "C4: Casual features include 'dinner party facts'");
  assert(p.narrativeFeatures.some(f => f.toLowerCase().includes("emotional")), "C4: Casual features include emotional connection");
  assert(p.stopDurationMultiplier === 1.0, "C4: Casual adults = default pacing");
})();

// =============================================================================
// CYCLE 5: EXPERT ADULTS — SCHOLARLY DEPTH
// =============================================================================
console.log("\n═══ CYCLE 5: Expert Adults Profile ═══");

(() => {
  const p = AUDIENCE_PROFILES.adults_expert;
  assert(p.readingLevel === 16, "C5: Expert reading level = 16 (college+)");
  assert(p.jargonPolicy === "allowed", "C5: Full jargon allowed for experts");
  assert(p.allowedEngagements.includes("attribution_q"), "C5: Experts have attribution questions");
  assert(p.allowedEngagements.includes("technique_deep"), "C5: Experts have technique deep-dives");
  assert(p.stopDurationMultiplier > 1.0, "C5: Expert stops longer than default");
  assert(p.maxSentenceWords >= 30, "C5: Expert allows long sentences (≥30 words)");
  assert(p.narrativeFeatures.some(f => f.toLowerCase().includes("provenance")), "C5: Expert features mention provenance");
})();

// =============================================================================
// CYCLE 6: FAMILIES + ACCESSIBILITY PROFILES
// =============================================================================
console.log("\n═══ CYCLE 6: Families & Accessibility ═══");

(() => {
  const fam = AUDIENCE_PROFILES.families;
  assert(fam.readingLevel === 8, "C6: Families reading level = 8th grade");
  assert(fam.allowedEngagements.includes("share_moment"), "C6: Families have share moments");
  assert(fam.allowedEngagements.includes("family_activity"), "C6: Families have activities");
  assert(fam.narrativeFeatures.some(f => f.toLowerCase().includes("layered")), "C6: Family features mention layered narration");
  assert(fam.sensitivityRules.disturbing === "block", "C6: Disturbing blocked for families");

  const acc = AUDIENCE_PROFILES.accessibility;
  assert(acc.readingLevel <= 5, "C6: Accessibility reading level ≤ 5");
  assert(acc.maxSentenceWords <= 10, "C6: Accessibility max sentence ≤ 10 words");
  assert(acc.jargonPolicy === "forbidden", "C6: Jargon forbidden for accessibility");
  assert(acc.allowedEngagements.includes("check_in"), "C6: Accessibility has check-ins");
  assert(acc.narrativeFeatures.some(f => f.toLowerCase().includes("predictable")), "C6: Accessibility mentions predictable structure");
})();

// =============================================================================
// CYCLE 7: CONTENT GATE — SENSITIVITY DETECTION
// =============================================================================
console.log("\n═══ CYCLE 7: Content Gate — Sensitivity Detection ═══");

(() => {
  const violent = "The battle resulted in many deaths and executions.";
  const detected = detectSensitivity(violent);
  assert(detected.includes("violence"), "C7: Violence detected in battle text");
  assert(detected.includes("death"), "C7: Death detected in battle text");

  const nude = "The nude figure is sensual and erotic.";
  const nudeDetected = detectSensitivity(nude);
  assert(nudeDetected.includes("nudity"), "C7: Nudity detected");

  const religious = "The crucifix depicts Christ on the altar.";
  const relDetected = detectSensitivity(religious);
  assert(relDetected.includes("religious"), "C7: Religious content detected");

  const clean = "This beautiful landscape shows rolling hills at sunset.";
  const cleanDetected = detectSensitivity(clean);
  assert(cleanDetected.length === 0, "C7: Clean text has no sensitivities");
})();

// =============================================================================
// CYCLE 8: CONTENT GATE — CHILDREN BLOCKING
// =============================================================================
console.log("\n═══ CYCLE 8: Content Gate — Children Blocking ═══");

(() => {
  const violent = mockViolentExhibit();
  const result = applyContentGate(violent, "children");

  assert(result.decision === "block", "C8: Violent content BLOCKED for children");
  assert(result.blockedCategories.includes("violence"), "C8: Violence in blocked list");
  assert(result.adaptedContent !== undefined, "C8: Blocked alternative provided");
  assert(result.adaptedContent!.includes("explorers"), "C8: Alternative is child-friendly");
})();

// =============================================================================
// CYCLE 9: CONTENT GATE — TEENS ADAPTING
// =============================================================================
console.log("\n═══ CYCLE 9: Content Gate — Teens Adapting ═══");

(() => {
  const violent = mockViolentExhibit();
  const result = applyContentGate(violent, "teens");

  assert(result.decision === "adapt", "C9: Violent content ADAPTED for teens");
  assert(result.adaptedCategories.length > 0, "C9: Adapted categories recorded");
  assert(result.adaptedContent !== undefined, "C9: Adapted content provided");
})();

// =============================================================================
// CYCLE 10: CONTENT GATE — EXPERT ALLOWING
// =============================================================================
console.log("\n═══ CYCLE 10: Content Gate — Expert Allowing ═══");

(() => {
  const violent = mockViolentExhibit();
  const result = applyContentGate(violent, "adults_expert");

  assert(result.decision === "allow", "C10: Violent content ALLOWED for experts");
  assert(result.blockedCategories.length === 0, "C10: Nothing blocked for experts");
  assert(result.adaptedContent === undefined, "C10: No adaptation needed for experts");
})();

// =============================================================================
// CYCLE 11: CONTENT GATE — NUDITY HANDLING
// =============================================================================
console.log("\n═══ CYCLE 11: Nudity Handling ═══");

(() => {
  const nude = mockNudeExhibit();

  const childResult = applyContentGate(nude, "children");
  assert(childResult.decision === "block", "C11: Nudity BLOCKED for children");

  const teenResult = applyContentGate(nude, "teens");
  assert(teenResult.decision === "adapt", "C11: Nudity ADAPTED for teens");

  const casualResult = applyContentGate(nude, "adults_casual");
  assert(casualResult.decision === "allow", "C11: Nudity ALLOWED for casual adults");

  const familyResult = applyContentGate(nude, "families");
  assert(familyResult.decision === "adapt", "C11: Nudity ADAPTED for families");
})();

// =============================================================================
// CYCLE 12: CONTENT GATE — FAMILY ADAPTATION TEXT
// =============================================================================
console.log("\n═══ CYCLE 12: Family Adaptation Text ═══");

(() => {
  const violent = mockViolentExhibit();
  const result = applyContentGate(violent, "families");

  assert(result.decision !== "allow", "C12: Violent content not simply allowed for families");
  if (result.adaptedContent) {
    assert(!result.adaptedContent.includes("execution"), "C12: 'execution' removed from family text");
    assert(!result.adaptedContent.includes("Blood"), "C12: 'Blood' removed from family text");
  }
})();

// =============================================================================
// CYCLE 13: ENGAGEMENT — CHILDREN PROMPTS
// =============================================================================
console.log("\n═══ CYCLE 13: Engagement — Children ═══");

(() => {
  const prompts = generateEngagement("children", "Water Lilies", 3);
  assert(prompts.length > 0, "C13: Children get engagement prompts");
  assert(prompts.length <= 3, "C13: At most 3 prompts returned");

  const types = prompts.map(p => p.type);
  const allowed = AUDIENCE_PROFILES.children.allowedEngagements;
  for (const type of types) {
    assert(allowed.includes(type), `C13: Prompt type '${type}' is allowed for children`);
  }

  for (const p of prompts) {
    assert(p.text.length > 10, "C13: Prompt text is substantive");
    assert(p.audience === "children", "C13: Prompt audience = children");
  }
})();

// =============================================================================
// CYCLE 14: ENGAGEMENT — TEENS PROMPTS
// =============================================================================
console.log("\n═══ CYCLE 14: Engagement — Teens ═══");

(() => {
  const prompts = generateEngagement("teens", "Starry Night", 2);
  assert(prompts.length > 0, "C14: Teens get engagement prompts");

  const types = prompts.map(p => p.type);
  const allowed = AUDIENCE_PROFILES.teens.allowedEngagements;
  for (const type of types) {
    assert(allowed.includes(type), `C14: Prompt type '${type}' is allowed for teens`);
  }

  // Teens should NOT get children's prompts
  assert(!types.includes("scavenger_hunt"), "C14: Teens don't get scavenger hunts");
  assert(!types.includes("drawing_prompt"), "C14: Teens don't get drawing prompts");
})();

// =============================================================================
// CYCLE 15: ENGAGEMENT — EXPERT PROMPTS
// =============================================================================
console.log("\n═══ CYCLE 15: Engagement — Expert ═══");

(() => {
  const prompts = generateEngagement("adults_expert", "Guernica", 2);
  assert(prompts.length > 0, "C15: Experts get engagement prompts");

  const types = prompts.map(p => p.type);
  const allowed = AUDIENCE_PROFILES.adults_expert.allowedEngagements;
  for (const type of types) {
    assert(allowed.includes(type), `C15: Prompt type '${type}' is allowed for experts`);
  }
})();

// =============================================================================
// CYCLE 16: ENGAGEMENT — FAMILY PROMPTS
// =============================================================================
console.log("\n═══ CYCLE 16: Engagement — Family ═══");

(() => {
  const prompts = generateEngagement("families", "Water Lilies", 3);
  assert(prompts.length > 0, "C16: Families get engagement prompts");

  const types = prompts.map(p => p.type);
  const allowed = AUDIENCE_PROFILES.families.allowedEngagements;
  for (const type of types) {
    assert(allowed.includes(type), `C16: Prompt type '${type}' is allowed for families`);
  }

  // Family prompts include collaborative elements
  assert(
    allowed.includes("share_moment") || allowed.includes("family_activity"),
    "C16: Families have collaborative engagement types",
  );
})();

// =============================================================================
// CYCLE 17: ENGAGEMENT — ACCESSIBILITY PROMPTS
// =============================================================================
console.log("\n═══ CYCLE 17: Engagement — Accessibility ═══");

(() => {
  const prompts = generateEngagement("accessibility", "Sculpture", 2);
  assert(prompts.length > 0, "C17: Accessibility gets engagement prompts");

  const types = prompts.map(p => p.type);
  assert(types.includes("check_in") || types.includes("sensory_prompt"), "C17: Accessibility has check-ins or sensory prompts");
})();

// =============================================================================
// CYCLE 18: ENGAGEMENT — TIMING
// =============================================================================
console.log("\n═══ CYCLE 18: Engagement Timing ═══");

(() => {
  const childPrompts = generateEngagement("children", "Art", 4);
  for (const p of childPrompts) {
    assert(
      ["before_narration", "during_narration", "after_narration"].includes(p.timing),
      `C18: Prompt timing '${p.timing}' is valid`,
    );
  }
})();

// =============================================================================
// CYCLE 19: VOCABULARY — JARGON DETECTION
// =============================================================================
console.log("\n═══ CYCLE 19: Vocabulary — Jargon Detection ═══");

(() => {
  assert(Object.keys(ART_JARGON).length >= 40, "C19: At least 40 jargon terms defined");

  const text = "The chiaroscuro and impasto techniques create dramatic sfumato effects.";
  const jargon = detectJargon(text);
  assert(jargon.includes("chiaroscuro"), "C19: 'chiaroscuro' detected");
  assert(jargon.includes("impasto"), "C19: 'impasto' detected");
  assert(jargon.includes("sfumato"), "C19: 'sfumato' detected");
  assert(jargon.length === 3, "C19: Exactly 3 jargon terms found");

  const clean = "This beautiful painting shows a sunset over water.";
  const cleanJargon = detectJargon(clean);
  assert(cleanJargon.length === 0, "C19: No jargon in clean text");
})();

// =============================================================================
// CYCLE 20: VOCABULARY — INLINE DEFINITIONS
// =============================================================================
console.log("\n═══ CYCLE 20: Vocabulary — Inline Definitions ═══");

(() => {
  const text = "The artist used chiaroscuro to create depth.";
  const { text: defined, defined: terms } = defineJargonInline(text);

  assert(terms.includes("chiaroscuro"), "C20: 'chiaroscuro' was defined");
  assert(defined.includes("dramatic contrast between light and dark"), "C20: Definition inserted inline");
  assert(defined.includes("—"), "C20: Definition uses em-dash delimiter");
})();

// =============================================================================
// CYCLE 21: VOCABULARY — JARGON REMOVAL
// =============================================================================
console.log("\n═══ CYCLE 21: Vocabulary — Jargon Removal ═══");

(() => {
  const text = "The impasto technique gives the painting texture.";
  const { text: cleaned, removed } = removeJargon(text);

  assert(removed.includes("impasto"), "C21: 'impasto' was removed");
  assert(!cleaned.toLowerCase().includes("impasto"), "C21: 'impasto' no longer in text");
  assert(cleaned.includes("thick, textured paint"), "C21: Definition replaces jargon");
})();

// =============================================================================
// CYCLE 22: VOCABULARY — READING LEVEL ESTIMATION
// =============================================================================
console.log("\n═══ CYCLE 22: Reading Level Estimation ═══");

(() => {
  const simple = "The cat sat on the mat. It was red. The sun is big.";
  const simpleLevel = estimateReadingLevel(simple);
  assert(simpleLevel <= 5, `C22: Simple text = grade ${simpleLevel} (≤5)`);

  const complex = "The historiographic analysis of the attribution demonstrates the inherent epistemological challenges of provenance research in Renaissance Italian painting.";
  const complexLevel = estimateReadingLevel(complex);
  assert(complexLevel >= 12, `C22: Complex text = grade ${complexLevel} (≥12)`);
})();

// =============================================================================
// CYCLE 23: VOCABULARY — ANALYSIS FOR CHILDREN
// =============================================================================
console.log("\n═══ CYCLE 23: Vocabulary Analysis — Children ═══");

(() => {
  const text = "The chiaroscuro technique creates dramatic contrast in this painting of the battle.";
  const analysis = analyzeVocabulary(text, "children");

  assert(analysis.jargonTerms.includes("chiaroscuro"), "C23: Jargon detected for children");
  assert(analysis.violations.length > 0, "C23: Violations found for children audience");
  assert(
    analysis.violations.some(v => v.type === "jargon_without_definition"),
    "C23: Jargon violation flagged for children",
  );
})();

// =============================================================================
// CYCLE 24: VOCABULARY — ANALYSIS FOR EXPERTS
// =============================================================================
console.log("\n═══ CYCLE 24: Vocabulary Analysis — Experts ═══");

(() => {
  const text = "The chiaroscuro and impasto create a dynamic interplay.";
  const analysis = analyzeVocabulary(text, "adults_expert");

  // Experts: jargon is ALLOWED
  const jargonViolations = analysis.violations.filter(v => v.type === "jargon_without_definition");
  assert(jargonViolations.length === 0, "C24: No jargon violations for experts (jargon allowed)");
})();

// =============================================================================
// CYCLE 25: FULL INTEGRATION — CHILDREN ADAPTATION
// =============================================================================
console.log("\n═══ CYCLE 25: Full Integration — Children ═══");

(() => {
  const exhibit = mockExhibit();
  const narration = adaptNarrationForAudience(exhibit, "children");

  assert(narration.audience === "children", "C25: Audience = children");
  assert(narration.adaptedText !== narration.originalText, "C25: Text was adapted");

  // Jargon should be removed
  const jargon = detectJargon(narration.adaptedText);
  assert(jargon.length === 0, "C25: No jargon in children's adapted text");

  // Engagement prompts generated
  assert(narration.engagementPrompts.length > 0, "C25: Engagement prompts generated");

  // Validate
  const validation = validateAdaptedNarration(narration);
  assert(validation.valid === true, "C25: Children adaptation passes validation");
})();

// =============================================================================
// CYCLE 26: FULL INTEGRATION — EXPERT ADAPTATION
// =============================================================================
console.log("\n═══ CYCLE 26: Full Integration — Expert ═══");

(() => {
  const exhibit = mockExhibit();
  const narration = adaptNarrationForAudience(exhibit, "adults_expert");

  assert(narration.audience === "adults_expert", "C26: Audience = expert");
  // Experts keep jargon as-is
  assert(narration.adaptedText.includes("chiaroscuro") || narration.adaptedText.includes("impasto"), "C26: Expert text retains jargon");

  const validation = validateAdaptedNarration(narration);
  assert(validation.valid === true, "C26: Expert adaptation passes validation");
})();

// =============================================================================
// CYCLE 27: HARD FAIL — INAPPROPRIATE CONTENT FOR CHILDREN
// =============================================================================
console.log("\n═══ CYCLE 27: Hard Fail — Inappropriate Content for Children ═══");

(() => {
  // Simulate a failure: content gate didn't catch violence
  const badNarration: AdaptedNarration = {
    audience: "children",
    originalText: "The execution scene shows blood and death.",
    adaptedText: "The execution scene shows blood and death.", // NOT adapted!
    engagementPrompts: [],
    contentGate: {
      exhibitId: "ex-bad",
      audience: "children",
      decision: "allow", // BUG: should have been blocked
      blockedCategories: [],
      adaptedCategories: [],
    },
    vocabularyAnalysis: {
      readingLevel: 5,
      jargonTerms: [],
      complexSentences: [],
      averageSentenceLength: 8,
      maxSentenceLength: 8,
      violations: [],
    },
    profile: AUDIENCE_PROFILES.children,
  };

  const validation = validateAdaptedNarration(badNarration);
  assert(validation.valid === false, "C27: HARD FAIL — Inappropriate content for children");
  assert(
    validation.errors.some(e => e.code === "INAPPROPRIATE_CONTENT_CHILDREN"),
    "C27: Error code = INAPPROPRIATE_CONTENT_CHILDREN",
  );
})();

// =============================================================================
// CYCLE 28: HARD FAIL — JARGON WITHOUT DEFINITION FOR CASUAL
// =============================================================================
console.log("\n═══ CYCLE 28: Hard Fail — Jargon for Casual ═══");

(() => {
  // Simulate: casual audience receives raw jargon without definitions
  const jargonText = "The chiaroscuro and sfumato techniques are masterful.";
  const analysis = analyzeVocabulary(jargonText, "adults_casual");

  const badNarration: AdaptedNarration = {
    audience: "adults_casual",
    originalText: jargonText,
    adaptedText: jargonText, // NOT adapted!
    engagementPrompts: [],
    contentGate: {
      exhibitId: "ex-jargon",
      audience: "adults_casual",
      decision: "allow",
      blockedCategories: [],
      adaptedCategories: [],
    },
    vocabularyAnalysis: analysis,
    profile: AUDIENCE_PROFILES.adults_casual,
  };

  const validation = validateAdaptedNarration(badNarration);
  assert(validation.valid === false, "C28: HARD FAIL — Jargon without definition for casual");
  assert(
    validation.errors.some(e => e.code === "JARGON_WITHOUT_DEFINITION_CASUAL"),
    "C28: Error code = JARGON_WITHOUT_DEFINITION_CASUAL",
  );
})();

// =============================================================================
// CYCLE 29: FULL INTEGRATION — ALL 6 AUDIENCES
// =============================================================================
console.log("\n═══ CYCLE 29: Full Integration — All 6 Audiences ═══");

(() => {
  const exhibit = mockExhibit();
  const segments: AudienceSegment[] = [
    "children", "teens", "adults_casual", "adults_expert", "families", "accessibility",
  ];

  const results: AdaptedNarration[] = [];
  for (const seg of segments) {
    const narration = adaptNarrationForAudience(exhibit, seg);
    results.push(narration);
    assert(narration.audience === seg, `C29: ${seg} narration generated`);
    assert(narration.adaptedText.length > 0, `C29: ${seg} has adapted text`);
  }

  // Children and expert texts should be fundamentally different
  const childText = results[0].adaptedText;
  const expertText = results[3].adaptedText;
  assert(childText !== expertText, "C29: Children and expert texts differ");

  // Children text should not have jargon
  const childJargon = detectJargon(childText);
  assert(childJargon.length === 0, "C29: Children text has no jargon");

  // Expert text keeps jargon
  const expertHasJargon = expertText.includes("chiaroscuro") || expertText.includes("impasto") || expertText.includes("sfumato");
  assert(expertHasJargon, "C29: Expert text retains jargon");
})();

// =============================================================================
// CYCLE 30: COMPREHENSIVE VALIDATION — FULL PIPELINE
// =============================================================================
console.log("\n═══ CYCLE 30: Comprehensive Validation ═══");

(() => {
  const segments: AudienceSegment[] = [
    "children", "teens", "adults_casual", "adults_expert", "families", "accessibility",
  ];

  // Test with clean content — all should pass
  const cleanExhibit = mockExhibit({
    rawNarration: "This painting shows a beautiful garden. The colors are bright and warm. It makes you feel peaceful.",
    artTerms: [],
    sensitivityTags: [],
  });

  let allValid = true;
  for (const seg of segments) {
    const narration = adaptNarrationForAudience(cleanExhibit, seg);
    const validation = validateAdaptedNarration(narration);
    if (!validation.valid) {
      allValid = false;
      console.error(`    ${seg}: ${validation.errors.map(e => e.message).join("; ")}`);
    }
    assert(validation.valid === true, `C30: ${seg} passes validation with clean content`);
  }
  assert(allValid, "C30: All 6 audiences pass with clean content");

  // Test violent content — children/families should gate, experts should allow
  const violentExhibit = mockViolentExhibit();

  const childAdapt = adaptNarrationForAudience(violentExhibit, "children");
  assert(childAdapt.contentGate.decision === "block", "C30: Violence blocked for children");

  const expertAdapt = adaptNarrationForAudience(violentExhibit, "adults_expert");
  assert(expertAdapt.contentGate.decision === "allow", "C30: Violence allowed for experts");

  // Validate engagement variety across audiences
  for (const seg of segments) {
    const prompts = generateEngagement(seg, "Test", 3);
    assert(prompts.length > 0, `C30: ${seg} generates engagement prompts`);
  }

  // Profile completeness check
  for (const seg of segments) {
    const p = AUDIENCE_PROFILES[seg];
    assert(Object.keys(p.sensitivityRules).length === 8, `C30: ${seg} has rules for all 8 sensitivity categories`);
  }

  console.log("\n  All 6 audiences validated across content gate, vocabulary, and engagement.");
})();

// =============================================================================
// SUMMARY
// =============================================================================

console.log("\n" + "═".repeat(70));
console.log(`  AGENT D28 — AUDIENCE-ADAPTIVE NARRATION ENGINE`);
console.log(`  RESULTS: ${passed} PASSED / ${failed} FAILED of ${passed + failed} ASSERTIONS across 30 CYCLES`);
console.log("═".repeat(70));

if (failed > 0) {
  console.log(`\n  ⚠ ${failed} assertions failed. Review output above.`);
} else {
  console.log(`\n  ✓ ALL ${passed} ASSERTIONS PASSED across 30 CYCLES.`);
}


    expect(failed).toBe(0);
  });
});
