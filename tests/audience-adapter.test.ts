/**
 * =============================================================================
 * AUDIENCE ADAPTER — TONE & QUALITY TESTS
 * =============================================================================
 *
 * Verifies that audience adaptation:
 *   1. Never produces banned phrases (hype, cringe, fake authority)
 *   2. Produces idiomatic text in all languages (en/es/he)
 *   3. Returns correct shaping config per audience type
 *   4. Preserves story-first structure (hook is not replaced)
 *   5. Generates distinct but consistently warm output per mode
 *
 * Run: npx tsx tests/audience-adapter.test.ts
 */

import {
  getOpeningPhrase,
  getTransition,
  getInteractiveQuestion,
  getFunFactIntro,
  getActivity,
  getAcademicTemplate,
  adaptComplexity,
  adaptContentForAudience,
  getAudienceShapingConfig,
  auditAudiencePhrases,
  BANNED_AUDIENCE_PHRASES,
  type AudienceShapingConfig,
  type AdaptedContent,
} from "../src/lib/audience/content-adapter";

import {
  getAudienceProfile,
  type AudienceType,
  type AudienceConfig,
} from "../src/lib/audience/types";

import type { Language } from "../src/lib/i18n/languages";
import { describe, it, expect } from "vitest";

describe("Audience Adapter", () => {
  it("passes all assertions", () => {

// =============================================================================
// HELPERS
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

function section(label: string): void {
  console.log(`\n\x1b[1m── ${label} ${"─".repeat(60 - label.length)}\x1b[0m`);
}

const AUDIENCE_TYPES: AudienceType[] = ["family", "expert", "casual", "group", "student", "accessible"];
const LANGUAGES: Language[] = ["en", "es", "he"];

// =============================================================================
// 1. BANNED PHRASE AUDIT — No template output may contain banned phrases
// =============================================================================

function testBannedPhrasesNeverAppear(): void {
  section("1. Banned phrases never appear in any template output");

  // Sample each function many times (50 per combo) to catch random selection
  const allOutputs: string[] = [];

  for (const audience of AUDIENCE_TYPES) {
    for (const lang of LANGUAGES) {
      for (let i = 0; i < 50; i++) {
        allOutputs.push(getOpeningPhrase(audience, lang));
        allOutputs.push(getTransition(audience, lang));
      }
    }
  }

  for (const lang of LANGUAGES) {
    for (let i = 0; i < 30; i++) {
      allOutputs.push(getFunFactIntro(lang));
      allOutputs.push(getActivity(lang));
      for (const qType of ["lookFor", "count", "imagine", "feel"] as const) {
        allOutputs.push(getInteractiveQuestion(qType, lang));
      }
      for (const tType of ["attribution", "technique", "historical", "comparative"] as const) {
        allOutputs.push(getAcademicTemplate(tType, lang));
      }
    }
  }

  let totalViolations = 0;
  for (const output of allOutputs) {
    const violations = auditAudiencePhrases(output);
    if (violations.length > 0) {
      totalViolations += violations.length;
      for (const v of violations) {
        console.error(`    VIOLATION: "${v.match}" (${v.reason}) in: "${output}"`);
      }
    }
  }

  assert(
    totalViolations === 0,
    `No banned phrases in ${allOutputs.length} sampled outputs (found ${totalViolations} violations)`
  );
}

// =============================================================================
// 2. SPECIFIC BANNED PHRASES — Named checks from the requirements
// =============================================================================

function testSpecificBannedPhrases(): void {
  section("2. Specific banned phrases from requirements");

  // Collect ALL template strings by exhaustively sampling
  const allTexts: string[] = [];
  for (let i = 0; i < 200; i++) {
    for (const audience of AUDIENCE_TYPES) {
      for (const lang of LANGUAGES) {
        allTexts.push(getOpeningPhrase(audience, lang));
        allTexts.push(getTransition(audience, lang));
      }
    }
    for (const lang of LANGUAGES) {
      allTexts.push(getFunFactIntro(lang));
      allTexts.push(getActivity(lang));
    }
  }

  const joined = allTexts.join("\n");

  // English banned phrases from requirements
  assert(!joined.includes("You're going to love this one"), "No 'You're going to love this one'");
  assert(!joined.includes("The scholarly consensus suggests"), "No 'The scholarly consensus suggests'");
  assert(!joined.includes("Okay kids, gather around"), "No 'Okay kids, gather around'");
  assert(!/Art historians have long debated/i.test(joined), "No 'Art historians have long debated'");
  assert(!/Race you to the next one/i.test(joined), "No 'Race you to the next one'");
  assert(!/Who's excited/i.test(joined), "No 'Who's excited'");
  assert(!/Guess what\?/i.test(joined), "No 'Guess what?'");
  assert(!/This is one of my favorites to share/i.test(joined), "No 'This is one of my favorites to share'");
  assert(!/This is a highlight of our collection/i.test(joined), "No 'This is a highlight of our collection'");

  // Spanish banned phrases
  assert(!/¡Niños, vengan aquí!/i.test(joined), "No '¡Niños, vengan aquí!' (es)");
  assert(!/Te va a encantar esto/i.test(joined), "No 'Te va a encantar esto' (es)");
  assert(!/¿Adivinen qué\?/i.test(joined), "No '¿Adivinen qué?' (es)");

  // Hebrew banned phrases
  assert(!joined.includes("בואו הנה ילדים"), "No 'בואו הנה ילדים' (he)");
  assert(!joined.includes("אתם תאהבו את זה"), "No 'אתם תאהבו את זה' (he)");
  assert(!joined.includes("נחשו מה"), "No 'נחשו מה' (he)");
}

// =============================================================================
// 3. AUDIENCE SHAPING CONFIG — Correct parameters per audience
// =============================================================================

function testAudienceShapingConfig(): void {
  section("3. AudienceShapingConfig correctness");

  const family = getAudienceShapingConfig("family");
  assert(family.sentenceLengthTarget <= 10, "Family: short sentence target (≤10)");
  assert(family.sentenceLengthMax <= 16, "Family: short sentence max (≤16)");
  assert(family.allowJargon === false, "Family: no jargon");
  assert(family.includeQuestions === true, "Family: includes questions");
  assert(family.includeActivities === true, "Family: includes activities");
  assert(family.register === "everyday", "Family: everyday register");

  const expert = getAudienceShapingConfig("expert");
  assert(expert.sentenceLengthTarget >= 14, "Expert: longer sentence target (≥14)");
  assert(expert.allowJargon === true, "Expert: allows jargon");
  assert(expert.includeQuestions === false, "Expert: no interactive questions");
  assert(expert.includeActivities === false, "Expert: no activities");
  assert(expert.includeReferences === true, "Expert: includes references");
  assert(expert.hedgingLevel === 2, "Expert: careful hedging");
  assert(expert.register === "precise", "Expert: precise register");

  const casual = getAudienceShapingConfig("casual");
  assert(casual.allowJargon === false, "Casual: no jargon");
  assert(casual.includeActivities === false, "Casual: no activities");
  assert(casual.register === "conversational", "Casual: conversational register");
  assert(casual.hedgingLevel === 1, "Casual: moderate hedging");

  const student = getAudienceShapingConfig("student");
  assert(student.includeQuestions === true, "Student: includes questions");
  assert(student.includeReferences === true, "Student: includes references");
  assert(student.register === "accessible-precise", "Student: accessible-precise register");
  assert(student.allowJargon === false, "Student: no jargon");

  const accessible = getAudienceShapingConfig("accessible");
  assert(accessible.sentenceLengthMax <= 16, "Accessible: short sentence max");
  assert(accessible.register === "everyday", "Accessible: everyday register");
  assert(accessible.includeActivities === false, "Accessible: no physical activities");
}

// =============================================================================
// 4. adaptComplexity — Sentence shortening for family/accessible
// =============================================================================

function testAdaptComplexity(): void {
  section("4. adaptComplexity sentence adaptation");

  const longText =
    "The artist, who was born in 1632, employed a technique (known as chiaroscuro) which creates dramatic contrasts between light and dark, and this approach became the defining characteristic of his later work.";

  const familyProfile = getAudienceProfile("family");
  const familyResult = adaptComplexity(longText, familyProfile, "en");
  // Should remove parenthetical and break long sentences
  assert(!familyResult.includes("(known as chiaroscuro)"), "Family: parenthetical removed");
  assert(familyResult.length > 0, "Family: non-empty result");

  const expertProfile = getAudienceProfile("expert");
  const expertResult = adaptComplexity(longText, expertProfile, "en");
  // Expert mode should preserve more complexity
  assert(expertResult.length > 0, "Expert: non-empty result");

  // Short text should pass through without damage
  const shortText = "This was made in 1885.";
  const shortResult = adaptComplexity(shortText, familyProfile, "en");
  assert(shortResult.includes("1885"), "Short text preserved intact");
}

// =============================================================================
// 5. adaptContentForAudience — Correct structure per audience
// =============================================================================

function testAdaptContentForAudience(): void {
  section("5. adaptContentForAudience structure");

  const baseNarrative =
    "In 1889, a young painter stood at the window of an asylum, gazing at the swirling sky above the Rhône valley. This moment of quiet observation produced one of the most recognizable images in art history.";

  const familyConfig: AudienceConfig = { type: "family" };
  const familyResult = adaptContentForAudience(baseNarrative, "Starry Night", "Van Gogh", familyConfig, "en");
  assert(familyResult.narrative.length > 0, "Family: has narrative");
  assert(familyResult.transition.length > 0, "Family: has transition");
  assert(familyResult.interactiveQuestion !== undefined, "Family: has interactive question");
  assert(familyResult.funFact !== undefined, "Family: has fun fact intro");
  assert(familyResult.activity !== undefined, "Family: has activity");
  assert(familyResult.reference === undefined, "Family: no academic reference");

  const expertConfig: AudienceConfig = { type: "expert" };
  const expertResult = adaptContentForAudience(baseNarrative, "Starry Night", "Van Gogh", expertConfig, "en");
  assert(expertResult.narrative.length > 0, "Expert: has narrative");
  assert(expertResult.reference !== undefined, "Expert: has academic reference");
  assert(expertResult.interactiveQuestion === undefined, "Expert: no interactive question");
  assert(expertResult.activity === undefined, "Expert: no activity");

  const casualConfig: AudienceConfig = { type: "casual" };
  const casualResult = adaptContentForAudience(baseNarrative, "Starry Night", "Van Gogh", casualConfig, "en");
  assert(casualResult.narrative.length > 0, "Casual: has narrative");
  assert(casualResult.funFact !== undefined, "Casual: has fun fact intro");
  assert(casualResult.activity === undefined, "Casual: no activity");

  const studentConfig: AudienceConfig = { type: "student" };
  const studentResult = adaptContentForAudience(baseNarrative, "Starry Night", "Van Gogh", studentConfig, "en");
  assert(studentResult.interactiveQuestion !== undefined, "Student: has interactive question");
  assert(studentResult.reference !== undefined, "Student: has academic reference");
  assert(studentResult.funFact !== undefined, "Student: has fun fact intro");
}

// =============================================================================
// 6. MULTILINGUAL IDIOMATIC — Templates produce non-empty content in all langs
// =============================================================================

function testMultilingualCoverage(): void {
  section("6. Multilingual coverage (en/es/he)");

  for (const lang of LANGUAGES) {
    for (const audience of AUDIENCE_TYPES) {
      const opening = getOpeningPhrase(audience, lang);
      assert(opening.length > 5, `${audience}/${lang}: opening non-empty (${opening.length} chars)`);

      const transition = getTransition(audience, lang);
      assert(transition.length > 3, `${audience}/${lang}: transition non-empty`);
    }

    const funFact = getFunFactIntro(lang);
    assert(funFact.length > 5, `${lang}: fun fact non-empty`);

    const activity = getActivity(lang);
    assert(activity.length > 5, `${lang}: activity non-empty`);

    for (const qType of ["lookFor", "count", "imagine", "feel"] as const) {
      const q = getInteractiveQuestion(qType, lang);
      assert(q.length > 5, `${lang}: interactive question (${qType}) non-empty`);
    }

    for (const tType of ["attribution", "technique", "historical", "comparative"] as const) {
      const t = getAcademicTemplate(tType, lang);
      assert(t.length > 5, `${lang}: academic template (${tType}) non-empty`);
    }
  }
}

// =============================================================================
// 7. auditAudiencePhrases — Catches known violations
// =============================================================================

function testAuditCatchesViolations(): void {
  section("7. auditAudiencePhrases catches known violations");

  const hype = "You're going to love this amazing piece!";
  const hypeViolations = auditAudiencePhrases(hype);
  assert(hypeViolations.length >= 2, `Hype text caught (${hypeViolations.length} violations)`);

  const cringe = "Okay kids, gather around! Guess what?";
  const cringeViolations = auditAudiencePhrases(cringe);
  assert(cringeViolations.length >= 2, `Cringe text caught (${cringeViolations.length} violations)`);

  const fakeAuthority = "The scholarly consensus suggests this is important.";
  const authorityViolations = auditAudiencePhrases(fakeAuthority);
  assert(authorityViolations.length >= 1, `Fake authority caught (${authorityViolations.length} violations)`);

  const clean = "Take a look at this together. There's a story here.";
  const cleanViolations = auditAudiencePhrases(clean);
  assert(cleanViolations.length === 0, "Clean text passes audit");
}

// =============================================================================
// 8. MODE DIFFERENTIATION — Same stop, different modes sound different
// =============================================================================

function testModeDifferentiation(): void {
  section("8. Mode differentiation — same stop, different modes");

  const baseNarrative =
    "A painter once spent three years working on a single canvas, convinced that the light would never be exactly right again. The result captures an ordinary morning in extraordinary detail.";

  const configs: Record<string, AudienceConfig> = {
    family: { type: "family" },
    expert: { type: "expert" },
    casual: { type: "casual" },
    student: { type: "student" },
  };

  const results: Record<string, AdaptedContent> = {};
  for (const [mode, config] of Object.entries(configs)) {
    results[mode] = adaptContentForAudience(baseNarrative, "Morning Light", "Unknown", config, "en");
  }

  // They should all have narrative content
  for (const [mode, result] of Object.entries(results)) {
    assert(result.narrative.length > 20, `${mode}: has substantial narrative`);
  }

  // Family should have interactive question, expert should not
  assert(results.family.interactiveQuestion !== undefined, "Family has interactive question");
  assert(results.expert.interactiveQuestion === undefined, "Expert has no interactive question");

  // Expert should have reference, casual should not
  assert(results.expert.reference !== undefined, "Expert has reference");
  assert(results.casual.reference === undefined, "Casual has no reference");
}

// =============================================================================
// 9. NO HYPE IN ADAPTED OUTPUT — Full adaptContentForAudience output is clean
// =============================================================================

function testAdaptedOutputIsClean(): void {
  section("9. Full adapted output passes banned phrase audit");

  const baseNarrative =
    "This sculpture was created in 1450 by an unknown artist. The materials suggest it traveled across trade routes before arriving here.";

  for (const audience of AUDIENCE_TYPES) {
    for (const lang of LANGUAGES) {
      const config: AudienceConfig = { type: audience };
      // Sample 10 times (randomness in phrase selection)
      for (let i = 0; i < 10; i++) {
        const result = adaptContentForAudience(baseNarrative, "Bronze Figure", undefined, config, lang);
        const allText = [
          result.narrative,
          result.transition,
          result.interactiveQuestion || "",
          result.funFact || "",
          result.activity || "",
          result.reference || "",
        ].join(" ");

        const violations = auditAudiencePhrases(allText);
        if (violations.length > 0) {
          console.error(`    VIOLATION in ${audience}/${lang}: ${violations.map(v => v.match).join(", ")}`);
        }
        assert(
          violations.length === 0,
          `${audience}/${lang} sample ${i}: clean output`
        );
      }
    }
  }
}

// =============================================================================
// 10. EXAMPLE OUTPUTS — Same stop in 4 modes × 3 languages (before/after)
// =============================================================================

function printExampleOutputs(): void {
  section("10. Example outputs (same stop, 4 modes × 3 languages)");
  console.log("\n  ─── BEFORE (old banned phrases) ───");
  console.log('  family/en: "Okay kids, gather around! You\'re going to love this one."');
  console.log('  expert/en: "The scholarly consensus suggests this piece presents a case study."');
  console.log('  casual/en: "You\'re going to love this one. This is one of my favorites to share."');
  console.log('  student/en: "Here\'s a learning moment..."');
  console.log('  family/es: "¡Niños, vengan aquí! ¿Listos para un descubrimiento genial?"');
  console.log('  expert/es: "El consenso académico sugiere..."');
  console.log('  casual/es: "Te va a encantar esto."');
  console.log('  family/he: "בואו הנה ילדים! מוכנים לגילוי מגניב?"');
  console.log('  expert/he: "הקונצנזוס האקדמי מציע..."');
  console.log('  casual/he: "אתם תאהבו את זה."');

  console.log("\n  ─── AFTER (new clean phrases) ───");

  const baseNarrative =
    "In 1503, a young woman sat for a portrait that would take the artist four years to finish. He carried it with him until the day he died.";

  const modes: Array<{ label: string; config: AudienceConfig }> = [
    { label: "family", config: { type: "family" } },
    { label: "expert", config: { type: "expert" } },
    { label: "casual", config: { type: "casual" } },
    { label: "student", config: { type: "student" } },
  ];

  for (const lang of LANGUAGES) {
    for (const { label, config } of modes) {
      const result = adaptContentForAudience(
        baseNarrative,
        "Mona Lisa",
        "Leonardo da Vinci",
        config,
        lang
      );
      // Truncate for display
      const narrative = result.narrative.length > 120
        ? result.narrative.substring(0, 120) + "..."
        : result.narrative;
      console.log(`  ${label}/${lang}: "${narrative}"`);

      // Verify clean
      const violations = auditAudiencePhrases(result.narrative);
      assert(violations.length === 0, `Example ${label}/${lang}: passes audit`);
    }
  }
}

// =============================================================================
// RUN ALL TESTS
// =============================================================================

console.log("\x1b[1m╔═══════════════════════════════════════════════════════════╗\x1b[0m");
console.log("\x1b[1m║  AUDIENCE ADAPTER — TONE & QUALITY TESTS                 ║\x1b[0m");
console.log("\x1b[1m╚═══════════════════════════════════════════════════════════╝\x1b[0m");

testBannedPhrasesNeverAppear();
testSpecificBannedPhrases();
testAudienceShapingConfig();
testAdaptComplexity();
testAdaptContentForAudience();
testMultilingualCoverage();
testAuditCatchesViolations();
testModeDifferentiation();
testAdaptedOutputIsClean();
printExampleOutputs();

// =============================================================================
// SUMMARY
// =============================================================================

console.log("\n\x1b[1m══════════════════════════════════════════════════════════════\x1b[0m");
console.log(`\x1b[1m  TOTAL: ${passCount + failCount} assertions  |  ` +
  `\x1b[32m✅ ${passCount} passed\x1b[0m  |  ` +
  `\x1b[31m❌ ${failCount} failed\x1b[0m`);
console.log("\x1b[1m══════════════════════════════════════════════════════════════\x1b[0m\n");

if (failCount > 0) {
}


    expect(failCount).toBe(0);
  });
});
