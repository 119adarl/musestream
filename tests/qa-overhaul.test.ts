/**
 * =============================================================================
 * Q&A OVERHAUL TESTS
 * =============================================================================
 *
 * Tests for the overhauled Q&A text generation:
 *   1. grounded-qa.ts — answer quality per question category
 *   2. grounded-qa.ts — source note strategy
 *   3. grounded-qa.ts — uncertainty when data is missing
 *   4. grounded-qa.ts — no generic filler, no invented scholars
 *   5. grounded-qa.ts — multilingual coverage (en/es/he)
 *   6. Reconnection phrases (route-level helpers tested via grounded-qa reconnection)
 *   7. Example Q&A transcripts for en/es/he, with and without grounded data
 *
 * Run: npx tsx tests/qa-overhaul.test.ts
 */

import {
  generateGroundedAnswer,
  analyzeGroundingNeeds,
  canGroundAnswer,
  buildSourceNote,
  type GroundedObjectData,
  type GroundedMuseumData,
  type GroundedQAResponse,
  type SourceCitation,
} from "../src/lib/grounded-qa";
import { describe, it, expect } from "vitest";

describe("Qa Overhaul", () => {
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
// TEST FIXTURES
// =============================================================================

const RICH_OBJECT: GroundedObjectData = {
  id: "obj-1",
  title: "Water Lilies",
  artist: "Claude Monet",
  artistBio: "French Impressionist painter (1840–1926) known for plein air landscapes.",
  date: "1906",
  period: "Impressionism",
  medium: "Oil on canvas",
  dimensions: "89.9 × 94.1 cm",
  description: "One of a series depicting Monet's flower garden at Giverny, emphasizing the interplay of light and reflection on water.",
  shortDescription: "Part of the Water Lilies series from Monet's garden.",
  significance: "Marks the transition from Impressionism toward abstraction.",
  visualDetails: "the loose brushwork in the water reflections and how the lilies float without clear horizon line",
  department: "European Paintings",
  culture: "French",
  objectType: "Painting",
  galleryLocation: "Gallery 819, European Paintings Wing",
  galleryName: "Gallery 819",
  galleryNumber: "819",
  imageUrl: "https://example.com/water-lilies.jpg",
  dataSource: "museum-api",
  sourceUrl: "https://www.metmuseum.org/art/collection/search/123",
  confidence: 0.95,
};

const SPARSE_OBJECT: GroundedObjectData = {
  id: "obj-2",
  title: "Figurine of a Standing Woman",
  dataSource: "web-scraped",
  confidence: 0.4,
};

const PARTIAL_OBJECT: GroundedObjectData = {
  id: "obj-3",
  title: "Bronze Horse",
  date: "2nd century BCE",
  period: "Hellenistic",
  medium: "Bronze",
  culture: "Greek",
  dataSource: "iiif",
  confidence: 0.7,
};

const MUSEUM: GroundedMuseumData = {
  id: "m-1",
  externalId: "met",
  name: "The Metropolitan Museum of Art",
  city: "New York",
  country: "US",
  address: "1000 Fifth Avenue, New York, NY 10028",
  officialWebsite: "https://www.metmuseum.org",
  openingHours: { "Mon-Thu": "10am–5pm", "Fri-Sat": "10am–9pm", "Sun": "10am–5pm" },
  layoutNotes: "Main building has two floors; most galleries are on the second floor.",
  floorCount: 2,
  entranceInfo: "Enter from Fifth Avenue; suggested admission applies.",
};

const LANGUAGES = ["en", "es", "he"] as const;

// =============================================================================
// BANNED PATTERNS — these must never appear in any Q&A output
// =============================================================================

const BANNED_PATTERNS = [
  /curators? believe/i,
  /scholars? (?:believe|suggest|argue)/i,
  /experts? agree/i,
  /art historians? (?:believe|suggest)/i,
  /consensus (?:among|of) (?:experts?|scholars?)/i,
  /Take a moment to observe the details/i,
  /Every artwork has a story behind it/i,
  /Consider how this makes you feel/i,
  /Let me share something fascinating/i,
  /This piece is significant\./i,  // the exact generic filler
  /is part of the permanent collection\./i,
  /was created during a significant historical period\./i,
  /represents a key moment in art history/i,
  /is important in art history/i,
  /You're going to love/i,
];

function assertNoBannedPhrases(text: string, context: string): void {
  for (const pattern of BANNED_PATTERNS) {
    assert(
      !pattern.test(text),
      `${context}: found banned pattern ${pattern} in "${text.slice(0, 80)}…"`,
    );
  }
}

// =============================================================================
// 1. GROUNDING NEEDS ANALYSIS
// =============================================================================

section("1. Grounding needs analysis");

{
  const artistNeed = analyzeGroundingNeeds("Who created this painting?", "en");
  assert(artistNeed.type === "artist", "Artist question detected");
  assert(artistNeed.canBeGrounded === true, "Artist questions are groundable");

  const dateNeed = analyzeGroundingNeeds("When was this made?", "en");
  assert(dateNeed.type === "date", "Date question detected");

  const mediumNeed = analyzeGroundingNeeds("What is it made of?", "en");
  assert(mediumNeed.type === "medium", "Medium question detected");

  const meaningNeed = analyzeGroundingNeeds("What does this symbolize?", "en");
  assert(meaningNeed.type === "meaning", "Meaning question detected");

  const visualNeed = analyzeGroundingNeeds("What should I look at?", "en");
  assert(visualNeed.type === "visual", "Visual question detected");

  const locationNeed = analyzeGroundingNeeds("Where can I find it?", "en");
  assert(locationNeed.type === "location", "Location question detected");

  const museumNeed = analyzeGroundingNeeds("What time does the museum close?", "en");
  assert(museumNeed.type === "museum-info", "Museum-info question detected");

  const deeperNeed = analyzeGroundingNeeds("Tell me more about this", "en");
  assert(deeperNeed.type === "deeper", "Deeper question detected");

  const beyondNeed = analyzeGroundingNeeds("What is consciousness?", "en");
  assert(beyondNeed.type === "beyond", "Beyond question detected");
  assert(beyondNeed.canBeGrounded === false, "Beyond questions are not groundable");

  // Spanish
  const artistEs = analyzeGroundingNeeds("¿Quién pintó esto?", "es");
  assert(artistEs.type === "artist", "Spanish artist question detected");

  const dateEs = analyzeGroundingNeeds("¿Cuándo fue hecho?", "es");
  assert(dateEs.type === "date", "Spanish date question detected");

  // Hebrew
  const artistHe = analyzeGroundingNeeds("מי צייר את זה?", "he");
  assert(artistHe.type === "artist", "Hebrew artist question detected");

  const dateHe = analyzeGroundingNeeds("מתי זה נוצר?", "he");
  assert(dateHe.type === "date", "Hebrew date question detected");
}

// =============================================================================
// 2. CAN GROUND ANSWER
// =============================================================================

section("2. Data availability checking");

{
  const artistNeed = analyzeGroundingNeeds("Who made this?", "en");
  const richGround = canGroundAnswer(artistNeed, RICH_OBJECT, MUSEUM);
  assert(richGround.hasData === true, "Rich object has artist data");
  assert(richGround.missingFields.length === 0, "Rich object missing nothing for artist");

  const sparseGround = canGroundAnswer(artistNeed, SPARSE_OBJECT, MUSEUM);
  assert(sparseGround.missingFields.includes("object.artist"), "Sparse object misses artist");
  assert(sparseGround.missingFields.includes("object.artistBio"), "Sparse object misses artistBio");

  const partialGround = canGroundAnswer(
    analyzeGroundingNeeds("When was this made?", "en"),
    PARTIAL_OBJECT,
    MUSEUM,
  );
  assert(partialGround.hasData === true, "Partial object has date data");
}

// =============================================================================
// 3. GROUNDED ANSWER GENERATION — RICH OBJECT
// =============================================================================

section("3. Grounded answers with rich object data");

for (const lang of LANGUAGES) {
  // Artist
  const artistResp = generateGroundedAnswer({
    question: lang === "es" ? "¿Quién pintó esto?" : lang === "he" ? "מי צייר את זה?" : "Who painted this?",
    language: lang,
    object: RICH_OBJECT,
    museum: MUSEUM,
  });
  assert(artistResp.isGrounded === true, `[${lang}] Artist answer is grounded`);
  assert(artistResp.answer.includes("Monet"), `[${lang}] Artist answer mentions Monet`);
  assertNoBannedPhrases(artistResp.fullResponse, `[${lang}] artist fullResponse`);

  // Date
  const dateResp = generateGroundedAnswer({
    question: lang === "es" ? "¿Cuándo fue hecho?" : lang === "he" ? "מתי זה נוצר?" : "When was this made?",
    language: lang,
    object: RICH_OBJECT,
    museum: MUSEUM,
  });
  assert(dateResp.isGrounded === true, `[${lang}] Date answer is grounded`);
  assert(dateResp.answer.includes("1906"), `[${lang}] Date answer mentions 1906`);
  assertNoBannedPhrases(dateResp.fullResponse, `[${lang}] date fullResponse`);

  // Medium
  const mediumResp = generateGroundedAnswer({
    question: lang === "es" ? "¿De qué material es?" : lang === "he" ? "מה החומר של זה?" : "What is it made of?",
    language: lang,
    object: RICH_OBJECT,
    museum: MUSEUM,
  });
  assert(mediumResp.isGrounded === true, `[${lang}] Medium answer is grounded`);
  assert(
    mediumResp.answer.toLowerCase().includes("oil") || mediumResp.answer.toLowerCase().includes("canvas") || mediumResp.answer.includes("Oil"),
    `[${lang}] Medium answer mentions oil/canvas`,
  );
  assertNoBannedPhrases(mediumResp.fullResponse, `[${lang}] medium fullResponse`);

  // Meaning
  const meaningResp = generateGroundedAnswer({
    question: lang === "es" ? "¿Por qué es importante?" : lang === "he" ? "למה זה חשוב?" : "Why is this important?",
    language: lang,
    object: RICH_OBJECT,
    museum: MUSEUM,
  });
  assert(meaningResp.isGrounded === true, `[${lang}] Meaning answer is grounded`);
  assertNoBannedPhrases(meaningResp.fullResponse, `[${lang}] meaning fullResponse`);

  // Visual
  const visualResp = generateGroundedAnswer({
    question: lang === "es" ? "¿Qué debo notar?" : lang === "he" ? "על מה לשים לב?" : "What should I notice?",
    language: lang,
    object: RICH_OBJECT,
    museum: MUSEUM,
  });
  assert(visualResp.isGrounded === true, `[${lang}] Visual answer is grounded`);
  assert(
    visualResp.answer.includes("brushwork") || visualResp.answer.includes("lilies") || visualResp.answer.includes("Water Lilies"),
    `[${lang}] Visual answer references actual visual details`,
  );
  assertNoBannedPhrases(visualResp.fullResponse, `[${lang}] visual fullResponse`);

  // Location
  const locResp = generateGroundedAnswer({
    question: lang === "es" ? "¿Dónde puedo encontrar esto?" : lang === "he" ? "איפה אפשר למצוא את זה?" : "Where can I find this?",
    language: lang,
    object: RICH_OBJECT,
    museum: MUSEUM,
  });
  assert(locResp.isGrounded === true, `[${lang}] Location answer is grounded`);
  assert(
    locResp.answer.includes("819") || locResp.answer.includes("Gallery"),
    `[${lang}] Location answer references gallery number`,
  );
  assertNoBannedPhrases(locResp.fullResponse, `[${lang}] location fullResponse`);
}

// =============================================================================
// 4. GROUNDED ANSWER GENERATION — SPARSE OBJECT (UNCERTAINTY)
// =============================================================================

section("4. Uncertainty with sparse object data");

for (const lang of LANGUAGES) {
  const artistResp = generateGroundedAnswer({
    question: lang === "es" ? "¿Quién hizo esto?" : lang === "he" ? "מי עשה את זה?" : "Who made this?",
    language: lang,
    object: SPARSE_OBJECT,
    museum: MUSEUM,
  });
  // Should express uncertainty or point to next steps
  assert(
    artistResp.uncertaintyExpressed || !artistResp.isGrounded || artistResp.answer.includes("label") || artistResp.answer.includes("etiqueta") || artistResp.answer.includes("תווית") || artistResp.answer.includes("records") || artistResp.answer.includes("registros") || artistResp.answer.includes("רשומות"),
    `[${lang}] Sparse artist answer expresses uncertainty or points to next steps`,
  );
  assertNoBannedPhrases(artistResp.fullResponse, `[${lang}] sparse artist`);

  const dateResp = generateGroundedAnswer({
    question: lang === "es" ? "¿Cuándo fue hecho?" : lang === "he" ? "מתי זה נוצר?" : "When was this made?",
    language: lang,
    object: SPARSE_OBJECT,
    museum: MUSEUM,
  });
  assertNoBannedPhrases(dateResp.fullResponse, `[${lang}] sparse date`);
}

// =============================================================================
// 5. GROUNDED ANSWER — PARTIAL OBJECT (culture/period present, no artist)
// =============================================================================

section("5. Partial object data");

for (const lang of LANGUAGES) {
  const artistResp = generateGroundedAnswer({
    question: lang === "es" ? "¿Quién hizo esto?" : lang === "he" ? "מי עשה את זה?" : "Who made this?",
    language: lang,
    object: PARTIAL_OBJECT,
    museum: MUSEUM,
  });
  // Should mention Greek tradition or culture when artist is unknown
  assert(
    artistResp.answer.includes("Greek") || artistResp.answer.includes("grieg") || artistResp.answer.includes("יוונ") ||
    artistResp.answer.includes("label") || artistResp.answer.includes("etiqueta") || artistResp.answer.includes("תווית") ||
    artistResp.answer.includes("records") || artistResp.answer.includes("registros") || artistResp.answer.includes("רשומות"),
    `[${lang}] Partial object artist answer mentions culture or redirects`,
  );
  assertNoBannedPhrases(artistResp.fullResponse, `[${lang}] partial artist`);

  const dateResp = generateGroundedAnswer({
    question: lang === "es" ? "¿Cuándo fue hecho?" : lang === "he" ? "מתי זה נוצר?" : "When was this made?",
    language: lang,
    object: PARTIAL_OBJECT,
    museum: MUSEUM,
  });
  assert(dateResp.isGrounded === true, `[${lang}] Partial date answer is grounded`);
  assert(
    dateResp.answer.includes("2nd century") || dateResp.answer.includes("Hellenistic") || dateResp.answer.includes("BCE") || dateResp.answer.includes("Bronze Horse"),
    `[${lang}] Partial date answer references actual date or period`,
  );
  assertNoBannedPhrases(dateResp.fullResponse, `[${lang}] partial date`);
}

// =============================================================================
// 6. SOURCE NOTE STRATEGY
// =============================================================================

section("6. Source note strategy");

{
  // High confidence source
  const highSources: SourceCitation[] = [
    { type: "museum-api", name: "The Metropolitan Museum of Art collection database", confidence: "high" },
  ];
  const enNote = buildSourceNote(highSources, "en");
  assert(enNote.startsWith("Source:"), "English source note starts with Source:");
  assert(enNote.includes("Metropolitan"), "English source note contains museum name");

  const esNote = buildSourceNote(highSources, "es");
  assert(esNote.startsWith("Fuente:"), "Spanish source note starts with Fuente:");

  const heNote = buildSourceNote(highSources, "he");
  assert(heNote.startsWith("מקור:"), "Hebrew source note starts with מקור:");

  // No high confidence sources → empty
  const lowSources: SourceCitation[] = [
    { type: "web", name: "some web page", confidence: "low" },
  ];
  const emptyNote = buildSourceNote(lowSources, "en");
  assert(emptyNote === "", "Low confidence sources produce empty source note");

  // Full response should NOT contain source parenthetical
  const resp = generateGroundedAnswer({
    question: "Who painted this?",
    language: "en",
    object: RICH_OBJECT,
    museum: MUSEUM,
  });
  assert(
    !resp.fullResponse.includes("(Based on information from"),
    "fullResponse (spoken) does not contain parenthetical source note",
  );
  // sourceNote is populated
  assert(resp.sourceNote.length > 0, "sourceNote is populated for high-confidence data");
  // fullResponseWithSource contains the source note
  assert(
    resp.fullResponseWithSource.includes("Source:"),
    "fullResponseWithSource includes source note for UI",
  );
}

// =============================================================================
// 7. BEYOND-SOURCES RESPONSES
// =============================================================================

section("7. Beyond-sources responses");

// When we have rich object data, a "beyond" question still gets a general
// grounded answer using available object fields — that's correct behavior.
// True "beyond sources" only happens when object data can't help either.

// Test with NO object → should flag beyondSources
for (const lang of LANGUAGES) {
  const resp = generateGroundedAnswer({
    question: lang === "es" ? "¿Cuántos electrones tiene el hidrógeno?" : lang === "he" ? "כמה אלקטרונים יש למימן?" : "How many electrons does hydrogen have?",
    language: lang,
    museum: MUSEUM,
  });
  assert(resp.beyondSources === true, `[${lang}] Beyond-sources question flagged (no object)`);
  assert(
    resp.answer.includes("metmuseum") || resp.answer.includes("staff") || resp.answer.includes("personal") ||
    resp.answer.includes("צוות") || resp.answer.includes("fuentes") || resp.answer.includes("מקורות") ||
    resp.answer.includes("sources") || resp.answer.includes("guess") || resp.answer.includes("adivinar") || resp.answer.includes("לנחש"),
    `[${lang}] Beyond-sources answer offers useful next steps`,
  );
  assertNoBannedPhrases(resp.fullResponse, `[${lang}] beyond-sources`);
}

// Test with rich object but beyond question — the system correctly identifies
// that the question can't be answered from our art/museum data, even though
// we have object records.  It should still flag beyondSources.
for (const lang of LANGUAGES) {
  const resp = generateGroundedAnswer({
    question: lang === "es" ? "¿Cuántos electrones tiene el hidrógeno?" : lang === "he" ? "כמה אלקטרונים יש למימן?" : "How many electrons does hydrogen have?",
    language: lang,
    object: RICH_OBJECT,
    museum: MUSEUM,
  });
  assert(resp.beyondSources === true, `[${lang}] Beyond question with object data still flags beyondSources`);
  assertNoBannedPhrases(resp.fullResponse, `[${lang}] beyond-with-object`);
}

// =============================================================================
// 8. MUSEUM-INFO ANSWERS
// =============================================================================

section("8. Museum info answers");

for (const lang of LANGUAGES) {
  const resp = generateGroundedAnswer({
    question: lang === "es" ? "¿A qué hora cierra?" : lang === "he" ? "מתי סוגרים?" : "What time does the museum close?",
    language: lang,
    museum: MUSEUM,
  });
  assert(resp.isGrounded === true, `[${lang}] Museum info answer is grounded`);
  assert(
    resp.answer.includes("10am") || resp.answer.includes("5pm") || resp.answer.includes("9pm"),
    `[${lang}] Museum info includes actual hours`,
  );
  assertNoBannedPhrases(resp.fullResponse, `[${lang}] museum-info`);
}

// =============================================================================
// 9. RECONNECTION PHRASES (from grounded-qa)
// =============================================================================

section("9. Reconnection phrases");

for (const lang of LANGUAGES) {
  const resp = generateGroundedAnswer({
    question: "Who made this?",
    language: lang,
    object: RICH_OBJECT,
    museum: MUSEUM,
  });
  assert(resp.narrativeReconnection.length > 0, `[${lang}] Reconnection phrase is non-empty`);
  assertNoBannedPhrases(resp.narrativeReconnection, `[${lang}] reconnection`);
}

// =============================================================================
// 10. NO GENERIC FILLER — systematic scan of all answer types
// =============================================================================

section("10. No generic filler across all question types");

const QUESTION_TYPES = [
  { q: { en: "Who painted this?", es: "¿Quién pintó esto?", he: "מי צייר את זה?" }, type: "artist" },
  { q: { en: "When was this made?", es: "¿Cuándo fue hecho?", he: "מתי זה נוצר?" }, type: "date" },
  { q: { en: "What is it made of?", es: "¿De qué material es?", he: "מה החומר?" }, type: "medium" },
  { q: { en: "Why is this important?", es: "¿Por qué es importante?", he: "למה זה חשוב?" }, type: "meaning" },
  { q: { en: "What should I look at?", es: "¿Qué debo notar?", he: "על מה לשים לב?" }, type: "visual" },
  { q: { en: "Where is this located?", es: "¿Dónde está ubicado?", he: "איפה זה נמצא?" }, type: "location" },
  { q: { en: "Tell me more", es: "Cuéntame más", he: "ספר לי עוד" }, type: "deeper" },
  { q: { en: "What is time?", es: "¿Qué es el tiempo?", he: "מה זה זמן?" }, type: "beyond" },
];

for (const qt of QUESTION_TYPES) {
  for (const lang of LANGUAGES) {
    // With rich object
    const richResp = generateGroundedAnswer({
      question: qt.q[lang],
      language: lang,
      object: RICH_OBJECT,
      museum: MUSEUM,
    });
    assertNoBannedPhrases(richResp.fullResponse, `[${lang}/${qt.type}] rich object`);

    // With sparse object
    const sparseResp = generateGroundedAnswer({
      question: qt.q[lang],
      language: lang,
      object: SPARSE_OBJECT,
      museum: MUSEUM,
    });
    assertNoBannedPhrases(sparseResp.fullResponse, `[${lang}/${qt.type}] sparse object`);

    // With no object (museum only)
    const noObjResp = generateGroundedAnswer({
      question: qt.q[lang],
      language: lang,
      museum: MUSEUM,
    });
    assertNoBannedPhrases(noObjResp.fullResponse, `[${lang}/${qt.type}] no object`);
  }
}

// =============================================================================
// 11. EXAMPLE Q&A TRANSCRIPTS
// =============================================================================

section("11. Example Q&A transcripts");

console.log("\n--- EXAMPLE: Rich object (Water Lilies) ---\n");
for (const lang of LANGUAGES) {
  console.log(`  Language: ${lang}`);
  for (const q of ["Who painted this?", "When was this made?", "What is it made of?", "Why is this important?", "What should I notice?"]) {
    const resp = generateGroundedAnswer({
      question: q,
      language: lang,
      object: RICH_OBJECT,
      museum: MUSEUM,
    });
    console.log(`  Q: ${q}`);
    console.log(`  A: ${resp.fullResponse}`);
    if (resp.sourceNote) console.log(`  [${resp.sourceNote}]`);
    console.log();
  }
}

console.log("\n--- EXAMPLE: Sparse object (Figurine of a Standing Woman) ---\n");
for (const lang of LANGUAGES) {
  console.log(`  Language: ${lang}`);
  for (const q of ["Who made this?", "When was this made?", "What does this mean?"]) {
    const resp = generateGroundedAnswer({
      question: q,
      language: lang,
      object: SPARSE_OBJECT,
      museum: MUSEUM,
    });
    console.log(`  Q: ${q}`);
    console.log(`  A: ${resp.fullResponse}`);
    if (resp.sourceNote) console.log(`  [${resp.sourceNote}]`);
    console.log();
  }
}

console.log("\n--- EXAMPLE: No object data (museum only) ---\n");
for (const lang of LANGUAGES) {
  console.log(`  Language: ${lang}`);
  for (const q of ["What time do you close?", "Where is the bathroom?"]) {
    const resp = generateGroundedAnswer({
      question: q,
      language: lang,
      museum: MUSEUM,
    });
    console.log(`  Q: ${q}`);
    console.log(`  A: ${resp.fullResponse}`);
    console.log();
  }
}

// =============================================================================
// SUMMARY
// =============================================================================

console.log("\n══════════════════════════════════════════════════════════");
console.log(`  Q&A OVERHAUL TESTS: ${passCount} passed, ${failCount} failed`);
console.log("══════════════════════════════════════════════════════════");

if (failCount > 0) {
}


    expect(failCount).toBe(0);
  });
});
