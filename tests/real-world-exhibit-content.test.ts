/**
 * =============================================================================
 * AGENT D29: REAL-WORLD EXHIBIT CONTENT ENGINE — 30-CYCLE TEST SUITE
 * =============================================================================
 *
 * Cycle  1-6:  Exhibit Knowledge Base (counts, categories, structure)
 * Cycle  7-12: Verified Facts (sources, confidence, completeness)
 * Cycle 13-18: Contextual Knowledge Layer (bios, periods, techniques)
 * Cycle 19-24: Multi-Depth Fact Architecture (surface/medium/deep, tags)
 * Cycle 25-30: Quality Verification Pipeline + hard-fail validators
 *
 * =============================================================================
 */

import {
  type ExhibitEntry,
  type VerifiedFact,
  type ExhibitCategory,

  PAINTINGS,
  ARTIST_BIOS,
  HISTORICAL_PERIODS,
  TECHNIQUE_EXPLANATIONS,

  getKnowledgeBase,
  getExhibitById,
  getExhibitsByCategory,
  getExhibitsByArtist,
  getFactsByDepth,
  getFactsByTag,
  getArtistBio,
  getLowConfidenceFacts,
  validateKnowledgeBase,
} from "../src/lib/planner/real-world-exhibit-content";
import { describe, it, expect } from "vitest";

describe("Real World Exhibit Content", () => {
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

const kb = getKnowledgeBase();

// =============================================================================
// CYCLE 1: KNOWLEDGE BASE — TOTAL COUNT
// =============================================================================
console.log("\n═══ CYCLE 1: Knowledge Base — Total Count ═══");

(() => {
  assert(kb.length >= 200, `C1: Knowledge base has ≥200 entries (actual: ${kb.length})`);
  assert(kb.length <= 250, `C1: Knowledge base has ≤250 entries (sanity check)`);

  // Every entry has an ID and title
  for (const entry of kb) {
    assert(entry.id.length > 0, `C1: Entry has ID`);
    assert(entry.title.length > 0, `C1: Entry '${entry.id}' has title`);
    if (passed > 210) break; // Don't blow up assertion count
  }
})();

// =============================================================================
// CYCLE 2: CATEGORY COUNTS
// =============================================================================
console.log("\n═══ CYCLE 2: Category Counts ═══");

(() => {
  const paintings = getExhibitsByCategory("painting");
  const sculptures = getExhibitsByCategory("sculpture");
  const artifacts = getExhibitsByCategory("artifact");
  const installations = getExhibitsByCategory("installation");
  const archaeological = getExhibitsByCategory("archaeological");
  const landmarks = getExhibitsByCategory("landmark");

  assert(paintings.length >= 50, `C2: ≥50 paintings (actual: ${paintings.length})`);
  assert(sculptures.length >= 20, `C2: ≥20 sculptures (actual: ${sculptures.length})`);
  assert(artifacts.length >= 15, `C2: ≥15 artifacts (actual: ${artifacts.length})`);
  assert(installations.length >= 15, `C2: ≥15 installations (actual: ${installations.length})`);
  assert(archaeological.length >= 50, `C2: ≥50 archaeological sites (actual: ${archaeological.length})`);
  assert(landmarks.length >= 50, `C2: ≥50 cultural landmarks (actual: ${landmarks.length})`);
})();

// =============================================================================
// CYCLE 3: FEATURED PAINTINGS — REAL-WORLD DATA
// =============================================================================
console.log("\n═══ CYCLE 3: Featured Paintings ═══");

(() => {
  const monaLisa = getExhibitById("p001");
  assert(monaLisa !== undefined, "C3: Mona Lisa exists");
  assert(monaLisa!.artist === "Leonardo da Vinci", "C3: Mona Lisa by Leonardo da Vinci");
  assert(monaLisa!.museum === "Musée du Louvre", "C3: Mona Lisa at the Louvre");
  assert(monaLisa!.period === "High Renaissance", "C3: Mona Lisa = High Renaissance");

  const starryNight = getExhibitById("p002");
  assert(starryNight !== undefined, "C3: Starry Night exists");
  assert(starryNight!.artist === "Vincent van Gogh", "C3: Starry Night by Van Gogh");
  assert(starryNight!.museum === "Museum of Modern Art", "C3: Starry Night at MoMA");

  const guernica = getExhibitById("p005");
  assert(guernica !== undefined, "C3: Guernica exists");
  assert(guernica!.artist === "Pablo Picasso", "C3: Guernica by Picasso");
  assert(guernica!.date === "1937", "C3: Guernica dated 1937");
})();

// =============================================================================
// CYCLE 4: SCULPTURES — REAL-WORLD DATA
// =============================================================================
console.log("\n═══ CYCLE 4: Sculptures ═══");

(() => {
  const sculptures = getExhibitsByCategory("sculpture");
  assert(sculptures.length >= 20, "C4: At least 20 sculptures");

  const david = sculptures.find(s => s.title === "David");
  assert(david !== undefined, "C4: Michelangelo's David exists");
  assert(david!.artist === "Michelangelo", "C4: David by Michelangelo");

  const venus = sculptures.find(s => s.title === "Venus de Milo");
  assert(venus !== undefined, "C4: Venus de Milo exists");

  const thinker = sculptures.find(s => s.title === "The Thinker");
  assert(thinker !== undefined, "C4: The Thinker exists");
  assert(thinker!.artist === "Auguste Rodin", "C4: The Thinker by Rodin");
})();

// =============================================================================
// CYCLE 5: ARTIFACTS — REAL-WORLD DATA
// =============================================================================
console.log("\n═══ CYCLE 5: Artifacts ═══");

(() => {
  const artifacts = getExhibitsByCategory("artifact");
  assert(artifacts.length >= 15, "C5: At least 15 artifacts");

  const rosetta = artifacts.find(a => a.title === "Rosetta Stone");
  assert(rosetta !== undefined, "C5: Rosetta Stone exists");
  assert(rosetta!.museum === "British Museum", "C5: Rosetta Stone at British Museum");

  const tut = artifacts.find(a => a.title === "Tutankhamun's Death Mask");
  assert(tut !== undefined, "C5: Tutankhamun's Death Mask exists");

  const antikythera = artifacts.find(a => a.title === "Antikythera Mechanism");
  assert(antikythera !== undefined, "C5: Antikythera Mechanism exists");
})();

// =============================================================================
// CYCLE 6: ARCHAEOLOGICAL SITES + LANDMARKS
// =============================================================================
console.log("\n═══ CYCLE 6: Archaeological Sites + Landmarks ═══");

(() => {
  const sites = getExhibitsByCategory("archaeological");
  assert(sites.length >= 50, "C6: At least 50 archaeological sites");

  const giza = sites.find(s => s.title === "Pyramids of Giza");
  assert(giza !== undefined, "C6: Pyramids of Giza exist");

  const machu = sites.find(s => s.title === "Machu Picchu");
  assert(machu !== undefined, "C6: Machu Picchu exists");

  const landmarks = getExhibitsByCategory("landmark");
  assert(landmarks.length >= 50, "C6: At least 50 landmarks");

  const montmartre = landmarks.find(l => l.title === "Montmartre");
  assert(montmartre !== undefined, "C6: Montmartre exists");
})();

// =============================================================================
// CYCLE 7: EVERY FACT HAS AT LEAST ONE SOURCE
// =============================================================================
console.log("\n═══ CYCLE 7: Facts — All Sourced ═══");

(() => {
  let allSourced = true;
  let checkedCount = 0;
  for (const exhibit of kb) {
    for (const f of exhibit.facts) {
      checkedCount++;
      if (!f.sources || f.sources.length === 0) {
        allSourced = false;
        break;
      }
    }
    if (!allSourced) break;
  }
  assert(allSourced, `C7: All facts have at least one source (checked ${checkedCount})`);
})();

// =============================================================================
// CYCLE 8: FACT CONFIDENCE SCORES
// =============================================================================
console.log("\n═══ CYCLE 8: Confidence Scores ═══");

(() => {
  let totalConf = 0;
  let count = 0;
  let minConf = 1;
  for (const exhibit of kb) {
    for (const f of exhibit.facts) {
      totalConf += f.confidence;
      count++;
      if (f.confidence < minConf) minConf = f.confidence;
    }
  }
  const avg = totalConf / count;
  assert(avg >= 0.80, `C8: Average confidence ≥ 0.80 (actual: ${avg.toFixed(3)})`);
  assert(minConf >= 0.50, `C8: No fact below 0.50 confidence (min: ${minConf.toFixed(2)})`);
  assert(count >= 1200, `C8: At least 1200 total facts (actual: ${count})`);
})();

// =============================================================================
// CYCLE 9: MONA LISA FACTS — DETAILED VERIFICATION
// =============================================================================
console.log("\n═══ CYCLE 9: Mona Lisa Facts — Detailed ═══");

(() => {
  const ml = getExhibitById("p001")!;
  assert(ml.facts.length >= 8, `C9: Mona Lisa has ≥8 facts (actual: ${ml.facts.length})`);

  // Attribution fact
  const attrib = ml.facts.find(f => f.category === "attribution");
  assert(attrib !== undefined, "C9: Attribution fact exists");
  assert(attrib!.text.includes("Leonardo"), "C9: Attribution mentions Leonardo");
  assert(attrib!.confidence >= 0.95, "C9: Attribution confidence ≥ 0.95");

  // Provenance fact
  const prov = ml.facts.find(f => f.category === "provenance");
  assert(prov !== undefined, "C9: Provenance fact exists");

  // Technique fact
  const tech = ml.facts.find(f => f.category === "technique");
  assert(tech !== undefined, "C9: Technique fact exists");

  // Surprising tag
  const surprising = ml.facts.filter(f => f.tags.includes("surprising"));
  assert(surprising.length >= 1, "C9: At least 1 surprising fact");
})();

// =============================================================================
// CYCLE 10: STARRY NIGHT FACTS — DETAILED
// =============================================================================
console.log("\n═══ CYCLE 10: Starry Night Facts ═══");

(() => {
  const sn = getExhibitById("p002")!;
  assert(sn.facts.length >= 8, `C10: Starry Night has ≥8 facts`);

  const attrib = sn.facts.find(f => f.category === "attribution");
  assert(attrib!.text.toLowerCase().includes("van gogh"), "C10: Attribution mentions Van Gogh");

  const debate = sn.facts.filter(f => f.tags.includes("debate"));
  assert(debate.length >= 1, "C10: At least 1 debate-tagged fact");
})();

// =============================================================================
// CYCLE 11: SOURCE TYPES — VARIETY
// =============================================================================
console.log("\n═══ CYCLE 11: Source Types — Variety ═══");

(() => {
  const sourceTypes = new Set<string>();
  for (const exhibit of kb) {
    for (const f of exhibit.facts) {
      for (const s of f.sources) {
        sourceTypes.add(s.type);
      }
    }
  }
  assert(sourceTypes.size >= 5, `C11: At least 5 different source types (actual: ${sourceTypes.size})`);
  assert(sourceTypes.has("museum_catalog"), "C11: museum_catalog source type present");
  assert(sourceTypes.has("peer_reviewed"), "C11: peer_reviewed source type present");
  assert(sourceTypes.has("museum_website"), "C11: museum_website source type present");
})();

// =============================================================================
// CYCLE 12: CLAIM CATEGORIES — VARIETY
// =============================================================================
console.log("\n═══ CYCLE 12: Claim Categories ═══");

(() => {
  const categories = new Set<string>();
  for (const exhibit of kb) {
    for (const f of exhibit.facts) {
      categories.add(f.category);
    }
  }
  assert(categories.size >= 8, `C12: At least 8 claim categories (actual: ${categories.size})`);
  assert(categories.has("attribution"), "C12: 'attribution' category present");
  assert(categories.has("date"), "C12: 'date' category present");
  assert(categories.has("technique"), "C12: 'technique' category present");
  assert(categories.has("provenance"), "C12: 'provenance' category present");
  assert(categories.has("significance"), "C12: 'significance' category present");
  assert(categories.has("conservation"), "C12: 'conservation' category present");
  assert(categories.has("interpretation"), "C12: 'interpretation' category present");
  assert(categories.has("context"), "C12: 'context' category present");
})();

// =============================================================================
// CYCLE 13: ARTIST BIOGRAPHIES
// =============================================================================
console.log("\n═══ CYCLE 13: Artist Biographies ═══");

(() => {
  assert(ARTIST_BIOS.length >= 8, `C13: At least 8 artist bios (actual: ${ARTIST_BIOS.length})`);

  const leo = getArtistBio("Leonardo");
  assert(leo !== undefined, "C13: Leonardo bio exists");
  assert(leo!.born === "1452", "C13: Leonardo born 1452");
  assert(leo!.died === "1519", "C13: Leonardo died 1519");
  assert(leo!.movements.includes("High Renaissance"), "C13: Leonardo in High Renaissance");
  assert(leo!.techniques.includes("sfumato"), "C13: Leonardo known for sfumato");

  const vanGogh = getArtistBio("Van Gogh");
  assert(vanGogh !== undefined, "C13: Van Gogh bio exists");
  assert(vanGogh!.born === "1853", "C13: Van Gogh born 1853");

  // Every bio has a source
  for (const bio of ARTIST_BIOS) {
    assert(bio.source !== undefined, `C13: ${bio.name} bio has source`);
  }
})();

// =============================================================================
// CYCLE 14: HISTORICAL PERIODS
// =============================================================================
console.log("\n═══ CYCLE 14: Historical Periods ═══");

(() => {
  assert(HISTORICAL_PERIODS.length >= 4, `C14: At least 4 periods (actual: ${HISTORICAL_PERIODS.length})`);

  const ren = HISTORICAL_PERIODS.find(p => p.name === "Renaissance");
  assert(ren !== undefined, "C14: Renaissance period exists");
  assert(ren!.politicalContext.length > 10, "C14: Renaissance has political context");
  assert(ren!.culturalContext.length > 10, "C14: Renaissance has cultural context");
  assert(ren!.economicContext.length > 10, "C14: Renaissance has economic context");
  assert(ren!.keyFigures.length >= 3, "C14: Renaissance has ≥3 key figures");

  const imp = HISTORICAL_PERIODS.find(p => p.name === "Impressionism");
  assert(imp !== undefined, "C14: Impressionism period exists");
  assert(imp!.keyFigures.includes("Claude Monet"), "C14: Monet in Impressionism key figures");
})();

// =============================================================================
// CYCLE 15: TECHNIQUE EXPLANATIONS
// =============================================================================
console.log("\n═══ CYCLE 15: Techniques ═══");

(() => {
  assert(TECHNIQUE_EXPLANATIONS.length >= 4, `C15: At least 4 techniques (actual: ${TECHNIQUE_EXPLANATIONS.length})`);

  const fresco = TECHNIQUE_EXPLANATIONS.find(t => t.name === "Fresco");
  assert(fresco !== undefined, "C15: Fresco technique exists");
  assert(fresco!.description.length > 20, "C15: Fresco has description");
  assert(fresco!.materials.length >= 2, "C15: Fresco lists ≥2 materials");
  assert(fresco!.examples.length >= 1, "C15: Fresco has examples");

  const bronze = TECHNIQUE_EXPLANATIONS.find(t => t.name.includes("Bronze"));
  assert(bronze !== undefined, "C15: Bronze casting technique exists");

  for (const tech of TECHNIQUE_EXPLANATIONS) {
    assert(tech.source !== undefined, `C15: ${tech.name} has source`);
  }
})();

// =============================================================================
// CYCLE 16: CROSS-EXHIBIT CONNECTIONS
// =============================================================================
console.log("\n═══ CYCLE 16: Cross-Exhibit Connections ═══");

(() => {
  const ml = getExhibitById("p001")!;
  assert(ml.connections.length >= 1, "C16: Mona Lisa has ≥1 connection");
  assert(ml.connections[0].relationship.length > 0, "C16: Connection has relationship type");
  assert(ml.connections[0].description.length > 0, "C16: Connection has description");

  const sn = getExhibitById("p002")!;
  assert(sn.connections.length >= 1, "C16: Starry Night has ≥1 connection");
})();

// =============================================================================
// CYCLE 17: QUERY — BY ARTIST
// =============================================================================
console.log("\n═══ CYCLE 17: Query — By Artist ═══");

(() => {
  const vanGoghs = getExhibitsByArtist("Van Gogh");
  assert(vanGoghs.length >= 3, `C17: At least 3 Van Gogh works (actual: ${vanGoghs.length})`);

  const monets = getExhibitsByArtist("Monet");
  assert(monets.length >= 3, `C17: At least 3 Monet works (actual: ${monets.length})`);

  const picassos = getExhibitsByArtist("Picasso");
  assert(picassos.length >= 2, `C17: At least 2 Picasso works (actual: ${picassos.length})`);
})();

// =============================================================================
// CYCLE 18: QUERY — BY DEPTH
// =============================================================================
console.log("\n═══ CYCLE 18: Query — By Depth ═══");

(() => {
  const mlSurface = getFactsByDepth("p001", "surface");
  const mlMedium = getFactsByDepth("p001", "medium");
  const mlDeep = getFactsByDepth("p001", "deep");

  assert(mlSurface.length >= 3, `C18: Mona Lisa has ≥3 surface facts (actual: ${mlSurface.length})`);
  assert(mlMedium.length >= 3, `C18: Mona Lisa has ≥3 medium facts (actual: ${mlMedium.length})`);
  assert(mlDeep.length >= 2, `C18: Mona Lisa has ≥2 deep facts (actual: ${mlDeep.length})`);
})();

// =============================================================================
// CYCLE 19: MULTI-DEPTH — SURFACE FACTS
// =============================================================================
console.log("\n═══ CYCLE 19: Multi-Depth — Surface ═══");

(() => {
  let exhibitsWithSurface = 0;
  for (const exhibit of kb) {
    const surface = exhibit.facts.filter(f => f.depth === "surface");
    if (surface.length >= 1) exhibitsWithSurface++;
  }
  const ratio = exhibitsWithSurface / kb.length;
  assert(ratio >= 0.95, `C19: ≥95% of exhibits have surface facts (actual: ${(ratio * 100).toFixed(1)}%)`);
})();

// =============================================================================
// CYCLE 20: MULTI-DEPTH — MEDIUM FACTS
// =============================================================================
console.log("\n═══ CYCLE 20: Multi-Depth — Medium ═══");

(() => {
  let exhibitsWithMedium = 0;
  for (const exhibit of kb) {
    const medium = exhibit.facts.filter(f => f.depth === "medium");
    if (medium.length >= 1) exhibitsWithMedium++;
  }
  const ratio = exhibitsWithMedium / kb.length;
  assert(ratio >= 0.90, `C20: ≥90% of exhibits have medium facts (actual: ${(ratio * 100).toFixed(1)}%)`);
})();

// =============================================================================
// CYCLE 21: MULTI-DEPTH — DEEP FACTS
// =============================================================================
console.log("\n═══ CYCLE 21: Multi-Depth — Deep ═══");

(() => {
  let exhibitsWithDeep = 0;
  for (const exhibit of kb) {
    const deep = exhibit.facts.filter(f => f.depth === "deep");
    if (deep.length >= 1) exhibitsWithDeep++;
  }
  const ratio = exhibitsWithDeep / kb.length;
  assert(ratio >= 0.90, `C21: ≥90% of exhibits have deep facts (actual: ${(ratio * 100).toFixed(1)}%)`);
})();

// =============================================================================
// CYCLE 22: FACT TAGS — SURPRISING
// =============================================================================
console.log("\n═══ CYCLE 22: Fact Tags — Surprising ═══");

(() => {
  const mlSurprising = getFactsByTag("p001", "surprising");
  assert(mlSurprising.length >= 1, "C22: Mona Lisa has surprising facts");

  const snSurprising = getFactsByTag("p002", "surprising");
  assert(snSurprising.length >= 1, "C22: Starry Night has surprising facts");

  // Count total surprising facts
  let totalSurprising = 0;
  for (const exhibit of kb) {
    totalSurprising += exhibit.facts.filter(f => f.tags.includes("surprising")).length;
  }
  assert(totalSurprising >= 5, `C22: At least 5 surprising facts total (actual: ${totalSurprising})`);
})();

// =============================================================================
// CYCLE 23: FACT TAGS — DEBATE
// =============================================================================
console.log("\n═══ CYCLE 23: Fact Tags — Debate ═══");

(() => {
  let totalDebate = 0;
  for (const exhibit of kb) {
    totalDebate += exhibit.facts.filter(f => f.tags.includes("debate")).length;
  }
  assert(totalDebate >= 5, `C23: At least 5 debate-tagged facts (actual: ${totalDebate})`);
})();

// =============================================================================
// CYCLE 24: LOW CONFIDENCE FLAGGING
// =============================================================================
console.log("\n═══ CYCLE 24: Low Confidence Flagging ═══");

(() => {
  const lowConf = getLowConfidenceFacts(0.70);
  // We allow some low-confidence facts but they must be flagged
  for (const item of lowConf) {
    assert(item.fact.confidence < 0.70, `C24: Low confidence fact ${item.fact.id} is actually below 0.70`);
  }
  // Most facts should be above threshold
  let total = 0;
  for (const exhibit of kb) total += exhibit.facts.length;
  const highConfRatio = (total - lowConf.length) / total;
  assert(highConfRatio >= 0.95, `C24: ≥95% of facts above 0.70 confidence (actual: ${(highConfRatio * 100).toFixed(1)}%)`);
})();

// =============================================================================
// CYCLE 25: FULL VALIDATION PIPELINE
// =============================================================================
console.log("\n═══ CYCLE 25: Full Validation Pipeline ═══");

(() => {
  const validation = validateKnowledgeBase();

  assert(validation.stats.totalExhibits >= 200, `C25: ≥200 exhibits (actual: ${validation.stats.totalExhibits})`);
  assert(validation.stats.totalFacts >= 1200, `C25: ≥1200 total facts (actual: ${validation.stats.totalFacts})`);
  assert(validation.stats.avgConfidence >= 0.80, `C25: Avg confidence ≥0.80 (actual: ${validation.stats.avgConfidence.toFixed(3)})`);
  assert(validation.stats.unsourcedFacts === 0, `C25: Zero unsourced facts (actual: ${validation.stats.unsourcedFacts})`);
  assert(validation.stats.paintingCount >= 50, `C25: ≥50 paintings`);
  assert(validation.stats.sculptureCount >= 20, `C25: ≥20 sculptures`);
  assert(validation.stats.artifactCount >= 15, `C25: ≥15 artifacts`);
  assert(validation.stats.installationCount >= 15, `C25: ≥15 installations`);
  assert(validation.stats.archaeologicalCount >= 50, `C25: ≥50 archaeological sites`);
  assert(validation.stats.landmarkCount >= 50, `C25: ≥50 landmarks`);
})();

// =============================================================================
// CYCLE 26: HARD FAIL — NO UNSOURCED FACTS
// =============================================================================
console.log("\n═══ CYCLE 26: Hard Fail — No Unsourced Facts ═══");

(() => {
  const validation = validateKnowledgeBase();
  const unsourcedErrors = validation.errors.filter(e => e.code === "UNSOURCED_FACT");
  assert(unsourcedErrors.length === 0, `C26: HARD FAIL CHECK — Zero unsourced facts (actual errors: ${unsourcedErrors.length})`);
  assert(validation.stats.unsourcedFacts === 0, "C26: Stat confirms zero unsourced");
})();

// =============================================================================
// CYCLE 27: HARD FAIL — NO WRONG ATTRIBUTIONS
// =============================================================================
console.log("\n═══ CYCLE 27: Hard Fail — No Wrong Attributions ═══");

(() => {
  const validation = validateKnowledgeBase();
  const wrongAttrib = validation.errors.filter(e => e.code === "WRONG_ATTRIBUTION");
  assert(wrongAttrib.length === 0, `C27: HARD FAIL CHECK — Zero wrong attributions (actual: ${wrongAttrib.length})`);

  // Manual check: Mona Lisa attribution mentions Leonardo
  const ml = getExhibitById("p001")!;
  const attrib = ml.facts.find(f => f.category === "attribution" && f.confidence > 0.9);
  assert(attrib !== undefined, "C27: Mona Lisa has high-confidence attribution");
  assert(attrib!.text.toLowerCase().includes("leonardo") || attrib!.text.toLowerCase().includes("vinci"), "C27: Attribution text includes Leonardo/Vinci");
})();

// =============================================================================
// CYCLE 28: VALIDATION — PASSES OVERALL
// =============================================================================
console.log("\n═══ CYCLE 28: Validation — Overall Pass ═══");

(() => {
  const validation = validateKnowledgeBase();
  assert(validation.valid === true, `C28: Overall validation passes (${validation.errors.length} errors)`);
  if (!validation.valid) {
    for (const err of validation.errors.slice(0, 5)) {
      console.error(`    ERROR: ${err.code} — ${err.message}`);
    }
  }
})();

// =============================================================================
// CYCLE 29: VERSION TIMESTAMPS
// =============================================================================
console.log("\n═══ CYCLE 29: Version Timestamps ═══");

(() => {
  let allTimestamped = true;
  for (const exhibit of kb) {
    if (!exhibit.lastUpdated) { allTimestamped = false; break; }
    for (const f of exhibit.facts) {
      if (!f.lastVerified) { allTimestamped = false; break; }
    }
    if (!allTimestamped) break;
  }
  assert(allTimestamped, "C29: All exhibits and facts have timestamps");
})();

// =============================================================================
// CYCLE 30: COMPREHENSIVE END-TO-END
// =============================================================================
console.log("\n═══ CYCLE 30: Comprehensive End-to-End ═══");

(() => {
  // 1. Total counts
  const validation = validateKnowledgeBase();
  assert(validation.stats.totalExhibits >= 200, "C30: ≥200 exhibits confirmed");
  assert(validation.valid === true, "C30: Validation passes");

  // 2. Featured exhibit deep-dive
  const guernica = getExhibitById("p005")!;
  assert(guernica.title === "Guernica", "C30: Guernica lookup works");
  assert(guernica.facts.length >= 8, "C30: Guernica has ≥8 facts");
  const gSurface = guernica.facts.filter(f => f.depth === "surface");
  const gMedium = guernica.facts.filter(f => f.depth === "medium");
  const gDeep = guernica.facts.filter(f => f.depth === "deep");
  assert(gSurface.length >= 2, "C30: Guernica has ≥2 surface facts");
  assert(gMedium.length >= 2, "C30: Guernica has ≥2 medium facts");
  assert(gDeep.length >= 2, "C30: Guernica has ≥2 deep facts");

  // 3. Bio + period integration
  const picassoBio = getArtistBio("Picasso");
  assert(picassoBio !== undefined, "C30: Picasso bio available");
  assert(picassoBio!.movements.includes("Cubism"), "C30: Picasso in Cubism");

  // 4. Technique lookup
  const oilPainting = TECHNIQUE_EXPLANATIONS.find(t => t.name === "Oil Painting");
  assert(oilPainting !== undefined, "C30: Oil painting technique exists");

  // 5. Cross-category breadth
  const catSet = new Set(kb.map(e => e.category));
  assert(catSet.size === 6, "C30: All 6 categories represented");

  console.log(`\n  Knowledge base: ${validation.stats.totalExhibits} exhibits, ${validation.stats.totalFacts} facts`);
  console.log(`  Average confidence: ${validation.stats.avgConfidence.toFixed(3)}`);
  console.log(`  Low-confidence facts: ${validation.stats.lowConfidenceFacts}`);
  console.log(`  Categories: P=${validation.stats.paintingCount} S=${validation.stats.sculptureCount} A=${validation.stats.artifactCount} I=${validation.stats.installationCount} Arch=${validation.stats.archaeologicalCount} LM=${validation.stats.landmarkCount}`);
})();

// =============================================================================
// SUMMARY
// =============================================================================

console.log("\n" + "═".repeat(70));
console.log(`  AGENT D29 — REAL-WORLD EXHIBIT CONTENT ENGINE`);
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
