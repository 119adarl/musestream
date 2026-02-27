/**
 * =============================================================================
 * AGENT D32: TOUR MEMORY & SOUVENIR ENGINE — 30-CYCLE TEST SUITE
 * =============================================================================
 *
 * Cycle  1-7:  Personal Tour Journal Generator
 * Cycle  8-13: Highlight Reel Creator
 * Cycle 14-19: Learning Path Continuator
 * Cycle 20-24: Return Visit Incentivizer
 * Cycle 25-30: Hard-Fail Validators + End-to-End
 *
 * =============================================================================
 */

import {
  type TourSession,
  type VisitedStop,
  type VisitorPrivacySettings,
  type TourJournal,
  type HighlightReel,

  detectPII,
  sanitizePII,
  generateTourJournal,
  selectHighlightMoments,
  generateSocialCards,
  generateAudioHighlightScript,
  createHighlightReel,
  generateLearningPath,
  generateReturnIncentives,
  validateSouvenirOutput,
} from "../src/lib/planner/tour-memory-souvenir-engine";
import { describe, it, expect } from "vitest";

describe("Tour Memory Souvenir Engine", () => {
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

const CONSENT_ALL: VisitorPrivacySettings = {
  dataCollectionConsent: true,
  tourHistoryConsent: true,
  shareableContentConsent: true,
  notificationConsent: true,
};

const CONSENT_NONE: VisitorPrivacySettings = {
  dataCollectionConsent: false,
  tourHistoryConsent: false,
  shareableContentConsent: false,
  notificationConsent: false,
};

const CONSENT_NO_SHARE: VisitorPrivacySettings = {
  dataCollectionConsent: true,
  tourHistoryConsent: true,
  shareableContentConsent: false,
  notificationConsent: false,
};

function makeStop(title: string, overrides: Partial<VisitedStop> = {}): VisitedStop {
  return {
    stopId: title.toLowerCase().replace(/\s/g, "-"),
    title,
    dwellTimeSeconds: 300,
    engagementScore: 0.7,
    questionsAsked: [],
    themes: ["Impressionism"],
    didScan: false,
    ...overrides,
  };
}

function makeSession(overrides: Partial<TourSession> = {}): TourSession {
  return {
    sessionId: "sess-abc-123",
    museumName: "The Metropolitan Museum of Art",
    museumCity: "New York",
    tourDate: "2026-02-12T14:00:00Z",
    totalDurationMinutes: 90,
    stops: [
      makeStop("Water Lilies", { artist: "Claude Monet", dwellTimeSeconds: 480, engagementScore: 0.95, questionsAsked: ["What inspired the water lily series?"], themes: ["Impressionism"], imageUrl: "https://example.com/waterlilies.jpg" }),
      makeStop("Starry Night", { artist: "Vincent van Gogh", dwellTimeSeconds: 360, engagementScore: 0.88, themes: ["Post-Impressionism"], imageUrl: "https://example.com/starrynight.jpg" }),
      makeStop("The Great Wave", { artist: "Katsushika Hokusai", dwellTimeSeconds: 240, engagementScore: 0.75, didScan: true, themes: ["Japanese Art"] }),
      makeStop("American Gothic", { artist: "Grant Wood", dwellTimeSeconds: 180, engagementScore: 0.60, themes: ["American Art"] }),
      makeStop("Guernica", { artist: "Pablo Picasso", dwellTimeSeconds: 420, engagementScore: 0.92, questionsAsked: ["Why only black and white?", "Was it really about the bombing?"], themes: ["Modern Art", "Cubism"], imageUrl: "https://example.com/guernica.jpg" }),
      makeStop("Girl with Pearl Earring", { artist: "Johannes Vermeer", dwellTimeSeconds: 300, engagementScore: 0.80, themes: ["Dutch Golden Age"] }),
    ],
    topThemes: ["Impressionism", "Modern Art"],
    language: "en",
    privacy: CONSENT_ALL,
    collectionCoveragePct: 40,
    ...overrides,
  };
}

// =============================================================================
// CYCLE 1: JOURNAL — BASIC GENERATION
// =============================================================================
console.log("\n═══ CYCLE 1: Journal — Basic Generation ═══");

(() => {
  const session = makeSession();
  const journal = generateTourJournal(session);

  assert(!("error" in journal), "C1: Journal generated without error");
  if (!("error" in journal)) {
    assert(journal.title.includes("Metropolitan"), "C1: Title includes museum name");
    assert(journal.entries.length === 6, `C1: Journal has 6 entries (actual: ${journal.entries.length})`);
    assert(journal.openingNarrative.length > 50, "C1: Opening narrative is substantial");
    assert(journal.closingReflection.length > 50, "C1: Closing reflection is substantial");
    assert(journal.generatedAt.length > 0, "C1: Has generation timestamp");
  }
})();

// =============================================================================
// CYCLE 2: JOURNAL — OPENING NARRATIVE
// =============================================================================
console.log("\n═══ CYCLE 2: Journal — Opening Narrative ═══");

(() => {
  const journal = generateTourJournal(makeSession()) as TourJournal;

  assert(journal.openingNarrative.includes("Water Lilies"), "C2: Opening mentions first stop");
  assert(journal.openingNarrative.includes("Girl with Pearl Earring"), "C2: Opening mentions last stop");
  assert(journal.openingNarrative.includes("Impressionism"), "C2: Opening mentions top theme");
  assert(journal.openingNarrative.includes("90"), "C2: Opening mentions duration");
})();

// =============================================================================
// CYCLE 3: JOURNAL — STOP ENTRIES
// =============================================================================
console.log("\n═══ CYCLE 3: Journal — Stop Entries ═══");

(() => {
  const journal = generateTourJournal(makeSession()) as TourJournal;

  const waterLilies = journal.entries[0];
  assert(waterLilies.stopTitle === "Water Lilies", "C3: First entry is Water Lilies");
  assert(waterLilies.artist === "Claude Monet", "C3: Artist included");
  assert(waterLilies.timeSpent.includes("8"), "C3: Time spent is ~8 minutes");
  assert(waterLilies.narrative.includes("captivated"), "C3: High engagement narrative");
  assert(waterLilies.questionsAsked.length === 1, "C3: Questions recorded");
})();

// =============================================================================
// CYCLE 4: JOURNAL — STATS
// =============================================================================
console.log("\n═══ CYCLE 4: Journal — Stats ═══");

(() => {
  const journal = generateTourJournal(makeSession()) as TourJournal;

  assert(journal.stats.totalStops === 6, "C4: Stats: 6 stops");
  assert(journal.stats.totalMinutes === 90, "C4: Stats: 90 minutes");
  assert(journal.stats.totalQuestions === 3, "C4: Stats: 3 total questions");
  assert(journal.stats.topTheme === "Impressionism", "C4: Stats: top theme");
  assert(journal.stats.longestDwell === "Water Lilies", "C4: Stats: longest dwell");
})();

// =============================================================================
// CYCLE 5: JOURNAL — CLOSING REFLECTION
// =============================================================================
console.log("\n═══ CYCLE 5: Journal — Closing ═══");

(() => {
  const journal = generateTourJournal(makeSession()) as TourJournal;

  assert(journal.closingReflection.includes("Metropolitan"), "C5: Closing mentions museum");
  assert(journal.closingReflection.includes("Impressionism"), "C5: Closing mentions theme");
  assert(journal.closingReflection.includes("6 stops"), "C5: Closing mentions stop count");
})();

// =============================================================================
// CYCLE 6: JOURNAL — SCAN AND Q&A NARRATIVES
// =============================================================================
console.log("\n═══ CYCLE 6: Journal — Scan & Q&A ═══");

(() => {
  const journal = generateTourJournal(makeSession()) as TourJournal;

  // Great Wave had a scan
  const wave = journal.entries[2];
  assert(wave.narrative.includes("scan"), "C6: Scan activity mentioned in narrative");

  // Guernica had 2 questions
  const guernica = journal.entries[4];
  assert(guernica.narrative.includes("question"), "C6: Q&A mentioned in narrative");
})();

// =============================================================================
// CYCLE 7: JOURNAL — EMPTY STOPS
// =============================================================================
console.log("\n═══ CYCLE 7: Journal — Edge Cases ═══");

(() => {
  const emptySession = makeSession({ stops: [] });
  const result = generateTourJournal(emptySession);
  assert("error" in result, "C7: Empty stops produces error");

  // Single stop
  const singleSession = makeSession({ stops: [makeStop("Solo Piece")] });
  const singleJournal = generateTourJournal(singleSession);
  assert(!("error" in singleJournal), "C7: Single stop generates journal");
})();

// =============================================================================
// CYCLE 8: HIGHLIGHTS — MOMENT SELECTION
// =============================================================================
console.log("\n═══ CYCLE 8: Highlights — Selection ═══");

(() => {
  const session = makeSession();
  const moments = selectHighlightMoments(session.stops);

  assert(moments.length >= 3, `C8: At least 3 highlights (actual: ${moments.length})`);
  assert(moments.length <= 5, `C8: At most 5 highlights (actual: ${moments.length})`);

  // Water Lilies (high dwell + high engagement + Q&A) should be top
  assert(moments[0].stopTitle === "Water Lilies" || moments[0].stopTitle === "Guernica",
    "C8: Top highlight is Water Lilies or Guernica (both high engagement + Q&A)");
})();

// =============================================================================
// CYCLE 9: HIGHLIGHTS — REASONS
// =============================================================================
console.log("\n═══ CYCLE 9: Highlights — Reasons ═══");

(() => {
  const moments = selectHighlightMoments(makeSession().stops);
  const reasons = new Set(moments.map(m => m.reason));

  assert(reasons.size >= 2, `C9: At least 2 different highlight reasons (actual: ${reasons.size})`);

  // Each moment has a caption
  for (const m of moments) {
    assert(m.caption.length > 20, `C9: Caption for "${m.stopTitle}" is substantial`);
    assert(m.engagementScore >= 0, "C9: Engagement score is non-negative");
  }
})();

// =============================================================================
// CYCLE 10: SOCIAL CARDS
// =============================================================================
console.log("\n═══ CYCLE 10: Social Cards ═══");

(() => {
  const moments = selectHighlightMoments(makeSession().stops);
  const cards = generateSocialCards(moments, "The Met");

  assert(cards.length === moments.length, "C10: One card per moment");
  for (const card of cards) {
    assert(card.exhibitTitle.length > 0, "C10: Card has exhibit title");
    assert(card.insightText.length > 10, "C10: Card has insight text");
    assert(card.hashtags.includes("#MuseStream"), "C10: Card has #MuseStream hashtag");
    assert(card.museumTag.startsWith("@"), "C10: Museum tag starts with @");
  }
})();

// =============================================================================
// CYCLE 11: AUDIO HIGHLIGHT SCRIPT
// =============================================================================
console.log("\n═══ CYCLE 11: Audio Script ═══");

(() => {
  const moments = selectHighlightMoments(makeSession().stops);
  const script = generateAudioHighlightScript(moments, "The Met");

  assert(script.includes("The Met"), "C11: Script mentions museum");
  assert(script.includes("moments"), "C11: Script has framing language");
  assert(script.length > 100, "C11: Script is substantial");
})();

// =============================================================================
// CYCLE 12: HIGHLIGHT REEL — FULL
// =============================================================================
console.log("\n═══ CYCLE 12: Highlight Reel — Full ═══");

(() => {
  const reel = createHighlightReel(makeSession()) as HighlightReel;

  assert(!("error" in reel), "C12: Reel generated without error");
  assert(reel.moments.length >= 3, "C12: At least 3 moments");
  assert(reel.socialCards.length >= 3, "C12: Social cards generated");
  assert(reel.audioHighlightScript.length > 50, "C12: Audio script generated");
})();

// =============================================================================
// CYCLE 13: HIGHLIGHT REEL — NO SHARE CONSENT
// =============================================================================
console.log("\n═══ CYCLE 13: Reel — No Share Consent ═══");

(() => {
  const reel = createHighlightReel(makeSession({ privacy: CONSENT_NO_SHARE })) as HighlightReel;

  assert(!("error" in reel), "C13: Reel generated (data consent exists)");
  assert(reel.socialCards.length === 0, "C13: No social cards without share consent");
  assert(reel.moments.length >= 3, "C13: Moments still generated (private)");
})();

// =============================================================================
// CYCLE 14: LEARNING PATH — IMPRESSIONISM
// =============================================================================
console.log("\n═══ CYCLE 14: Learning Path — Impressionism ═══");

(() => {
  const paths = generateLearningPath(makeSession());

  assert(paths.length >= 1, "C14: At least 1 learning path");
  const impPath = paths.find(p => p.theme === "Impressionism");
  assert(impPath !== undefined, "C14: Impressionism path exists");
  if (impPath) {
    assert(impPath.resources.length >= 3, `C14: At least 3 resources (actual: ${impPath.resources.length})`);

    const books = impPath.resources.filter(r => r.type === "book");
    assert(books.length >= 1, "C14: At least 1 book");

    const docs = impPath.resources.filter(r => r.type === "documentary");
    assert(docs.length >= 1, "C14: At least 1 documentary");

    assert(impPath.nextMuseumSuggestions.length >= 1, "C14: Museum suggestions included");
    assert(impPath.nextMuseumSuggestions.some(m => m.city === "Paris"), "C14: Paris museum suggested");
  }
})();

// =============================================================================
// CYCLE 15: LEARNING PATH — MODERN ART
// =============================================================================
console.log("\n═══ CYCLE 15: Learning Path — Modern Art ═══");

(() => {
  const paths = generateLearningPath(makeSession());

  const modPath = paths.find(p => p.theme === "Modern Art");
  assert(modPath !== undefined, "C15: Modern Art path exists");
  if (modPath) {
    assert(modPath.resources.length >= 2, "C15: At least 2 resources");
  }
})();

// =============================================================================
// CYCLE 16: LEARNING PATH — UNKNOWN THEME FALLBACK
// =============================================================================
console.log("\n═══ CYCLE 16: Learning Path — Fallback ═══");

(() => {
  const session = makeSession({ topThemes: ["Obscure Theme Nobody Knows"] });
  const paths = generateLearningPath(session);

  assert(paths.length >= 1, "C16: Fallback path generated");
  assert(paths[0].theme === "Art Exploration", "C16: Fallback theme is 'Art Exploration'");
  assert(paths[0].resources.length >= 1, "C16: Fallback has resources");
})();

// =============================================================================
// CYCLE 17: LEARNING RESOURCES — RELEVANCE REASONS
// =============================================================================
console.log("\n═══ CYCLE 17: Relevance Reasons ═══");

(() => {
  const paths = generateLearningPath(makeSession());
  for (const path of paths) {
    for (const res of path.resources) {
      assert(res.relevanceReason.length > 10, `C17: "${res.title}" has relevance reason`);
      assert(res.description.length > 10, `C17: "${res.title}" has description`);
    }
  }
})();

// =============================================================================
// CYCLE 18: MUSEUM SUGGESTIONS
// =============================================================================
console.log("\n═══ CYCLE 18: Museum Suggestions ═══");

(() => {
  const paths = generateLearningPath(makeSession());
  const impPath = paths.find(p => p.theme === "Impressionism")!;

  for (const museum of impPath.nextMuseumSuggestions) {
    assert(museum.name.length > 0, `C18: Museum has name`);
    assert(museum.city.length > 0, `C18: Museum has city`);
    assert(museum.reason.length > 10, `C18: Museum has reason`);
  }
})();

// =============================================================================
// CYCLE 19: LEARNING PATH — RESOURCE TYPES
// =============================================================================
console.log("\n═══ CYCLE 19: Resource Types ═══");

(() => {
  const paths = generateLearningPath(makeSession());
  const allResources = paths.flatMap(p => p.resources);
  const types = new Set(allResources.map(r => r.type));

  assert(types.size >= 3, `C19: At least 3 resource types (actual: ${types.size})`);
  assert(types.has("book"), "C19: Books included");
  assert(types.has("documentary"), "C19: Documentaries included");
})();

// =============================================================================
// CYCLE 20: RETURN VISIT — MISSED EXHIBITS
// =============================================================================
console.log("\n═══ CYCLE 20: Return Visit — Missed ═══");

(() => {
  const session = makeSession();
  const available = [
    { title: "Water Lilies", themes: ["Impressionism"] },
    { title: "Impression, Sunrise", themes: ["Impressionism"] },
    { title: "The Dance", themes: ["Modern Art"] },
    { title: "Random Sculpture", themes: ["Sculpture"] },
  ];

  const incentives = generateReturnIncentives(session, available);

  // Water Lilies was visited, so it shouldn't be missed
  assert(!incentives.missedExhibits.some(m => m.title === "Water Lilies"), "C20: Visited exhibits not in missed list");

  // Impression, Sunrise matches Impressionism interest
  assert(incentives.missedExhibits.some(m => m.title === "Impression, Sunrise"), "C20: Matching missed exhibit found");

  // Random Sculpture doesn't match interests
  assert(!incentives.missedExhibits.some(m => m.title === "Random Sculpture"), "C20: Non-matching exhibit excluded");
})();

// =============================================================================
// CYCLE 21: RETURN VISIT — COVERAGE SUMMARY
// =============================================================================
console.log("\n═══ CYCLE 21: Coverage Summary ═══");

(() => {
  const session = makeSession({ collectionCoveragePct: 40 });
  const incentives = generateReturnIncentives(session, [
    { title: "Missed Piece", themes: ["Impressionism"] },
  ]);

  assert(incentives.coverageSummary.includes("40%"), "C21: Coverage mentions percentage");
  assert(incentives.coverageSummary.includes("missed"), "C21: Coverage mentions missed items");
})();

// =============================================================================
// CYCLE 22: RETURN VISIT — SEASONAL ALERTS
// =============================================================================
console.log("\n═══ CYCLE 22: Seasonal Alerts ═══");

(() => {
  const session = makeSession();
  const upcoming = [
    { title: "Monet: A Retrospective", description: "A comprehensive look at Monet's career.", dateRange: "March 2026 - June 2026" },
  ];

  const incentives = generateReturnIncentives(session, [], upcoming);

  assert(incentives.seasonalAlerts.length === 1, "C22: 1 seasonal alert");
  assert(incentives.seasonalAlerts[0].title === "Monet: A Retrospective", "C22: Alert has correct title");
  assert(incentives.seasonalAlerts[0].dateRange.includes("March"), "C22: Alert has date range");
})();

// =============================================================================
// CYCLE 23: RETURN VISIT — ANNIVERSARY
// =============================================================================
console.log("\n═══ CYCLE 23: Anniversary Reminders ═══");

(() => {
  const today = new Date();
  const oneYearAgo = new Date(today);
  oneYearAgo.setFullYear(today.getFullYear() - 1);

  const session = makeSession();
  const incentives = generateReturnIncentives(session, [], [], [oneYearAgo.toISOString()]);

  assert(incentives.anniversaryReminders.length >= 1, "C23: Anniversary reminder generated");
  if (incentives.anniversaryReminders.length > 0) {
    assert(incentives.anniversaryReminders[0].yearsAgo === 1, "C23: 1 year ago");
    assert(incentives.anniversaryReminders[0].message.includes("1 year"), "C23: Message mentions 1 year");
  }
})();

// =============================================================================
// CYCLE 24: RETURN VISIT — NO ANNIVERSARY ON WRONG DATE
// =============================================================================
console.log("\n═══ CYCLE 24: No Anniversary — Wrong Date ═══");

(() => {
  const wrongDate = new Date();
  wrongDate.setFullYear(wrongDate.getFullYear() - 2);
  wrongDate.setMonth((wrongDate.getMonth() + 3) % 12); // Different month

  const session = makeSession();
  const incentives = generateReturnIncentives(session, [], [], [wrongDate.toISOString()]);

  assert(incentives.anniversaryReminders.length === 0, "C24: No anniversary on wrong date");
})();

// =============================================================================
// CYCLE 25: PII DETECTION
// =============================================================================
console.log("\n═══ CYCLE 25: PII Detection ═══");

(() => {
  assert(detectPII("user@example.com").includes("email"), "C25: Email detected");
  assert(detectPII("Call me at 555-123-4567").includes("phone"), "C25: Phone detected");
  assert(detectPII("Card: 4111-1111-1111-1111").includes("credit_card"), "C25: Credit card detected");
  assert(detectPII("IP: 192.168.1.1").includes("ip_address"), "C25: IP detected");
  assert(detectPII("GPS: 40.7128, -74.0060").includes("location_precise"), "C25: Precise location detected");
  assert(detectPII("This painting is beautiful.").length === 0, "C25: Clean text has no PII");
})();

// =============================================================================
// CYCLE 26: PII SANITIZATION
// =============================================================================
console.log("\n═══ CYCLE 26: PII Sanitization ═══");

(() => {
  const dirty = "Contact user@test.com or call 555-123-4567 for info.";
  const clean = sanitizePII(dirty);

  assert(!clean.includes("user@test.com"), "C26: Email redacted");
  assert(!clean.includes("555-123-4567"), "C26: Phone redacted");
  assert(clean.includes("REDACTED"), "C26: Redaction markers present");
})();

// =============================================================================
// CYCLE 27: HARD FAIL — OPT-OUT JOURNAL
// =============================================================================
console.log("\n═══ CYCLE 27: Hard Fail — Opt-Out Journal ═══");

(() => {
  const session = makeSession({ privacy: CONSENT_NONE });
  const journal = generateTourJournal(session);

  assert("error" in journal, "C27: Opt-out visitor → journal blocked");
  if ("error" in journal) {
    assert(journal.error.includes("CONSENT_VIOLATION"), "C27: Error code is CONSENT_VIOLATION");
  }

  // Reel also blocked
  const reel = createHighlightReel(session);
  assert("error" in reel, "C27: Opt-out visitor → reel blocked");
})();

// =============================================================================
// CYCLE 28: HARD FAIL — PII IN SHAREABLE
// =============================================================================
console.log("\n═══ CYCLE 28: Hard Fail — PII in Shareable ═══");

(() => {
  const session = makeSession();

  // Clean journal and reel
  const journal = generateTourJournal(session) as TourJournal;
  const reel = createHighlightReel(session) as HighlightReel;

  const v1 = validateSouvenirOutput(session, journal, reel, null);
  assert(v1.valid, "C28: Clean content passes validation");

  // Now inject PII into a social card
  const badReel: HighlightReel = {
    ...reel,
    socialCards: [{
      exhibitTitle: "Water Lilies",
      insightText: "Contact user@example.com for more info about this painting.",
      hashtags: [],
      museumTag: "@Met",
    }],
    audioHighlightScript: reel.audioHighlightScript,
  };

  const v2 = validateSouvenirOutput(session, journal, badReel, null);
  assert(!v2.valid, "C28: PII in social card → validation fails");
  assert(v2.errors.some(e => e.code === "PII_IN_SHAREABLE"), "C28: PII_IN_SHAREABLE error present");
})();

// =============================================================================
// CYCLE 29: VALIDATION — GOOD OUTPUT
// =============================================================================
console.log("\n═══ CYCLE 29: Validation — Good Output ═══");

(() => {
  const session = makeSession();
  const journal = generateTourJournal(session) as TourJournal;
  const reel = createHighlightReel(session) as HighlightReel;
  const paths = generateLearningPath(session);

  const validation = validateSouvenirOutput(session, journal, reel, paths);
  assert(validation.valid, `C29: Full output passes (errors: ${validation.errors.length})`);
  if (!validation.valid) {
    for (const e of validation.errors) {
      console.error(`    ERROR: ${e.code}: ${e.message}`);
    }
  }
})();

// =============================================================================
// CYCLE 30: END-TO-END COMPREHENSIVE
// =============================================================================
console.log("\n═══ CYCLE 30: End-to-End ═══");

(() => {
  const session = makeSession();

  // 1. Journal
  const journal = generateTourJournal(session) as TourJournal;
  assert(journal.title.includes("Metropolitan"), "C30: Journal title");
  assert(journal.entries.length === 6, "C30: Journal entries");

  // 2. Highlight reel
  const reel = createHighlightReel(session) as HighlightReel;
  assert(reel.moments.length >= 3, "C30: Highlight moments");
  assert(reel.socialCards.length >= 3, "C30: Social cards");

  // 3. Learning paths
  const paths = generateLearningPath(session);
  assert(paths.length >= 2, "C30: Learning paths (Impressionism + Modern Art)");

  // 4. Return incentives
  const incentives = generateReturnIncentives(session, [
    { title: "Impression, Sunrise", themes: ["Impressionism"] },
  ], [
    { title: "New Exhibition", description: "Exciting new show.", dateRange: "April 2026" },
  ]);
  assert(incentives.missedExhibits.length >= 1, "C30: Missed exhibits");
  assert(incentives.seasonalAlerts.length >= 1, "C30: Seasonal alerts");
  assert(incentives.coverageSummary.includes("40%"), "C30: Coverage");

  // 5. Validation passes
  const validation = validateSouvenirOutput(session, journal, reel, paths);
  assert(validation.valid, "C30: Full validation passes");

  // 6. PII check
  const allText = journal.openingNarrative + " " + journal.closingReflection + " " +
    journal.entries.map(e => e.narrative).join(" ") + " " +
    reel.audioHighlightScript + " " +
    reel.socialCards.map(c => c.insightText).join(" ");
  assert(detectPII(allText).length === 0, "C30: Zero PII in all generated content");

  console.log(`\n  Journal: ${journal.entries.length} entries, ${journal.stats.totalQuestions} questions`);
  console.log(`  Highlights: ${reel.moments.length} moments, ${reel.socialCards.length} cards`);
  console.log(`  Learning: ${paths.length} paths, ${paths.reduce((s, p) => s + p.resources.length, 0)} resources`);
  console.log(`  Return: ${incentives.missedExhibits.length} missed, ${incentives.seasonalAlerts.length} alerts`);
})();

// =============================================================================
// SUMMARY
// =============================================================================

console.log("\n" + "═".repeat(70));
console.log(`  AGENT D32 — TOUR MEMORY & SOUVENIR ENGINE`);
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
