/**
 * =============================================================================
 * ONBOARDING ACCELERATOR — Comprehensive Test Suite
 * =============================================================================
 *
 * Tests the full onboarding pipeline: source detection → dry-run ingestion →
 * quality report → go-live checklist. Target: < 45 min onboarding time.
 *
 * =============================================================================
 */

import { strict as assert } from "node:assert";

import {
  // Source detection
  detectFromURL,
  detectFromContent,
  autoMapFields,
  parseCSVLine,
  KNOWN_API_PATTERNS,
  FIELD_NAME_VARIANTS,
  // Ingestion
  runDryIngestion,
  // Quality report
  generateQualityReport,
  // Go-live checklist
  generateGoLiveChecklist,
  getChecklistByCategory,
  getBlockingFailures,
  computeReadinessPercent,
  isWithinTimeTarget,
} from "../src/lib/onboarding";

import type {
  SourceDetectionResult,
  FieldMapping,
  DryRunResult,
  QualityReport,
  GoLiveChecklist,
  NormalizedExhibit,
} from "../src/lib/onboarding";
import { describe, it, expect } from "vitest";

describe("Onboarding Accelerator", () => {
  it("passes all assertions", () => {

// =============================================================================
// TEST DATA
// =============================================================================

/** Well-formed CSV with good data (20 exhibits, 4 galleries) */
const GOOD_CSV = `title,artist,date,medium,description,gallery,floor,image,isHighlight,isOnDisplay
"Starry Night","Vincent van Gogh","1889","Oil on canvas","Van Gogh's famous swirling night sky, painted during his stay at the asylum in Saint-Rémy-de-Provence. The village is composite; the church spire resembles those of his native Holland.","Gallery A","1","https://img.example.com/starry-night.jpg","true","true"
"The Persistence of Memory","Salvador Dalí","1931","Oil on canvas","Dalí's iconic melting clocks in a dreamlike landscape, inspired by a ripe Camembert cheese melting in the sun. One of Surrealism's most recognized images.","Gallery A","1","https://img.example.com/persistence.jpg","true","true"
"Water Lilies","Claude Monet","1906","Oil on canvas","Part of Monet's famous series depicting his flower garden at Giverny, capturing the play of light on water with loose, impressionistic brushstrokes.","Gallery B","1","https://img.example.com/waterlilies.jpg","true","true"
"Girl with a Pearl Earring","Johannes Vermeer","c. 1665","Oil on canvas","Known as the 'Mona Lisa of the North', this tronie painting depicts a girl wearing an exotic turban and an impossibly large pearl earring.","Gallery B","1","https://img.example.com/pearl.jpg","true","true"
"The Great Wave","Katsushika Hokusai","c. 1831","Woodblock print","The iconic wave off Kanagawa with Mount Fuji in the background. From the series Thirty-six Views of Mount Fuji.","Gallery C","2","https://img.example.com/wave.jpg","true","true"
"The Kiss","Gustav Klimt","1907-08","Oil and gold leaf","A couple embracing in an elaborate golden pattern, representing the height of Klimt's 'Golden Phase' in Vienna.","Gallery C","2","https://img.example.com/kiss.jpg","false","true"
"American Gothic","Grant Wood","1930","Oil on beaverboard","The stern farmer and his daughter stand before a Carpenter Gothic house. An icon of American art.","Gallery D","2","https://img.example.com/gothic.jpg","false","true"
"Las Meninas","Diego Velázquez","1656","Oil on canvas","A complex composition depicting the Spanish royal family, the painter himself, and reflections in a mirror, raising questions about reality and illusion.","Gallery D","2","https://img.example.com/meninas.jpg","false","true"
"The Birth of Venus","Sandro Botticelli","c. 1485","Tempera on canvas","The goddess Venus emerges from the sea as a fully grown woman, arriving at the shore after her birth.","Gallery A","1","https://img.example.com/venus.jpg","false","true"
"Guernica","Pablo Picasso","1937","Oil on canvas","Picasso's powerful anti-war painting depicting the bombing of Guernica during the Spanish Civil War. A monumental work of modern art.","Gallery B","1","https://img.example.com/guernica.jpg","false","true"
"The Scream","Edvard Munch","1893","Tempera on cardboard","A figure with an agonized expression against a tumultuous sky, symbolizing modern anxiety and existential dread.","Gallery A","1","https://img.example.com/scream.jpg","false","true"
"Nighthawks","Edward Hopper","1942","Oil on canvas","Late-night diners sit in an all-night diner, capturing urban loneliness and the alienation of modern city life.","Gallery C","2","","false","true"
"A Sunday on La Grande Jatte","Georges Seurat","1884-86","Oil on canvas","Seurat's masterpiece of pointillism, depicting Parisians relaxing in a riverside park on a sunny afternoon.","Gallery D","2","https://img.example.com/jatte.jpg","false","true"
"The Night Watch","Rembrandt","1642","Oil on canvas","Rembrandt's most famous painting, a massive group portrait of a militia company, remarkable for its use of light and shadow.","Gallery B","1","https://img.example.com/nightwatch.jpg","false","true"
"The Arnolfini Portrait","Jan van Eyck","1434","Oil on oak panel","A double portrait believed to depict Giovanni Arnolfini and his wife. Noted for its intricate symbolism and the convex mirror on the rear wall.","Gallery A","1","https://img.example.com/arnolfini.jpg","false","true"
"Liberty Leading the People","Eugène Delacroix","1830","Oil on canvas","Commemorating the July Revolution of 1830, Marianne personifies Liberty and the French Republic in this powerful allegorical painting.","Gallery C","2","https://img.example.com/liberty.jpg","false","true"
"The Garden of Earthly Delights","Hieronymus Bosch","c. 1490-1510","Oil on oak panels","A triptych depicting Paradise, earthly pleasures, and Hell, filled with fantastic imagery and symbolic detail.","Gallery D","2","https://img.example.com/bosch.jpg","false","true"
"Whistler's Mother","James McNeill Whistler","1871","Oil on canvas","Formally titled 'Arrangement in Grey and Black No. 1', this portrait of the artist's mother is an icon of American art.","Gallery A","1","https://img.example.com/whistler.jpg","false","true"
"Impression, Sunrise","Claude Monet","1872","Oil on canvas","The painting that gave the Impressionist movement its name, depicting the harbor of Le Havre at dawn.","Gallery B","1","https://img.example.com/impression.jpg","false","true"
"The Thinker","Auguste Rodin","1904","Bronze","Rodin's famous bronze sculpture of a pensive nude male figure, originally part of his larger work The Gates of Hell.","Gallery C","2","https://img.example.com/thinker.jpg","false","true"`;

/** Poor CSV — few exhibits, missing fields */
const POOR_CSV = `title,description
"Untitled","A painting"
"Object 2",""
"",""`;

/** JSON data matching Met Open Access format */
const MET_JSON = JSON.stringify([
  {
    objectID: 1001,
    title: "Temple of Dendur",
    artistDisplayName: "Unknown",
    objectDate: "c. 15 BC",
    medium: "Aeolian sandstone",
    department: "Egyptian Art",
    galleryNumber: "131",
    primaryImage: "https://images.metmuseum.org/dendur.jpg",
    isHighlight: true,
    isPublicDomain: true,
  },
  {
    objectID: 1002,
    title: "Washington Crossing the Delaware",
    artistDisplayName: "Emanuel Leutze",
    objectDate: "1851",
    medium: "Oil on canvas",
    department: "American Wing",
    galleryNumber: "760",
    primaryImage: "https://images.metmuseum.org/washington.jpg",
    isHighlight: true,
    isPublicDomain: true,
  },
  {
    objectID: 1003,
    title: "Madame X",
    artistDisplayName: "John Singer Sargent",
    objectDate: "1883-84",
    medium: "Oil on canvas",
    department: "American Wing",
    galleryNumber: "771",
    primaryImage: "https://images.metmuseum.org/madamex.jpg",
    isHighlight: true,
    isPublicDomain: true,
  },
  {
    objectID: 1004,
    title: "The Death of Socrates",
    artistDisplayName: "Jacques Louis David",
    objectDate: "1787",
    medium: "Oil on canvas",
    department: "European Paintings",
    galleryNumber: "631",
    primaryImage: "https://images.metmuseum.org/socrates.jpg",
    isHighlight: true,
    isPublicDomain: true,
  },
  {
    objectID: 1005,
    title: "Wheat Field with Cypresses",
    artistDisplayName: "Vincent van Gogh",
    objectDate: "1889",
    medium: "Oil on canvas",
    department: "European Paintings",
    galleryNumber: "825",
    primaryImage: "https://images.metmuseum.org/wheatfield.jpg",
    isHighlight: false,
    isPublicDomain: true,
  },
  {
    objectID: 1006,
    title: "Armor of Emperor Ferdinand I",
    artistDisplayName: "Kunz Lochner",
    objectDate: "1549",
    medium: "Steel, leather, copper alloy",
    department: "Arms and Armor",
    galleryNumber: "371",
    primaryImage: "https://images.metmuseum.org/armor.jpg",
    isHighlight: false,
    isPublicDomain: true,
  },
  {
    objectID: 1007,
    title: "The Unicorn in Captivity",
    artistDisplayName: "Unknown",
    objectDate: "1495-1505",
    medium: "Wool, silk, silver, gilt",
    department: "The Cloisters",
    galleryNumber: "17",
    primaryImage: "https://images.metmuseum.org/unicorn.jpg",
    isHighlight: true,
    isPublicDomain: true,
  },
  {
    objectID: 1008,
    title: "Self-Portrait with a Straw Hat",
    artistDisplayName: "Vincent van Gogh",
    objectDate: "1887",
    medium: "Oil on canvas",
    department: "European Paintings",
    galleryNumber: "825",
    primaryImage: "https://images.metmuseum.org/straw-hat.jpg",
    isHighlight: false,
    isPublicDomain: true,
  },
]);

// =============================================================================
// TEST RUNNER
// =============================================================================

let passed = 0;
let failed = 0;
const failures: string[] = [];

function test(name: string, fn: () => void): void {
  try {
    fn();
    passed++;
  } catch (err: any) {
    failed++;
    failures.push(`FAIL: ${name}\n  ${err.message}`);
  }
}

// =============================================================================
// 1. SOURCE DETECTION TESTS
// =============================================================================

console.log("\n=== SOURCE DETECTION ===\n");

test("Detect Met Open Access from URL", () => {
  const result = detectFromURL("https://collectionapi.metmuseum.org/public/collection/v1/objects");
  assert.equal(result.format, "museum_api");
  assert.equal(result.apiProvider, "met_open_access");
  assert(result.confidence >= 90, `High confidence (got ${result.confidence})`);
  assert(result.autoMappable, "Should be auto-mappable");
});

test("Detect AIC from URL", () => {
  const result = detectFromURL("https://api.artic.edu/api/v1/artworks");
  assert.equal(result.format, "museum_api");
  assert.equal(result.apiProvider, "art_institute_chicago");
});

test("Detect Rijksmuseum from URL", () => {
  const result = detectFromURL("https://www.rijksmuseum.nl/api/en/collection");
  assert.equal(result.format, "museum_api");
  assert.equal(result.apiProvider, "rijksmuseum");
});

test("Detect V&A from URL", () => {
  const result = detectFromURL("https://api.vam.ac.uk/v2/objects/search");
  assert.equal(result.format, "museum_api");
  assert.equal(result.apiProvider, "victoria_albert");
});

test("Detect IIIF from URL", () => {
  const result = detectFromURL("https://example.org/iiif/manifest.json");
  assert.equal(result.format, "iiif_manifest");
});

test("Detect OAI-PMH from URL", () => {
  const result = detectFromURL("https://example.org/oai?verb=ListRecords&metadataPrefix=oai_dc");
  assert.equal(result.format, "xml_oai");
});

test("Unknown URL returns low confidence", () => {
  const result = detectFromURL("https://random-website.com/data");
  assert(result.confidence <= 50, `Low confidence for unknown URL (got ${result.confidence})`);
});

test("Detect CSV from content", () => {
  const result = detectFromContent(GOOD_CSV, "exhibits.csv");
  assert.equal(result.format, "csv");
  assert(result.estimatedRecordCount === 20, `Should detect 20 records (got ${result.estimatedRecordCount})`);
  assert(result.detectedFields.length > 0, "Should detect fields");
});

test("Detect JSON from content", () => {
  const result = detectFromContent(MET_JSON, "met-data.json");
  assert.equal(result.format, "json");
  assert(result.estimatedRecordCount === 8, `Should detect 8 records (got ${result.estimatedRecordCount})`);
});

test("Detect JSON from content without filename", () => {
  const result = detectFromContent(MET_JSON);
  assert.equal(result.format, "json");
});

test("Detect CSV delimiter (tab)", () => {
  const tsv = "title\tartist\nStarry Night\tVan Gogh";
  const result = detectFromContent(tsv, "data.tsv");
  assert.equal(result.format, "csv");
  assert.equal(result.delimiter, "\t");
});

test("CSV auto-mappability with good headers", () => {
  const result = detectFromContent(GOOD_CSV, "data.csv");
  assert(result.autoMappable, "Should be auto-mappable with standard headers");
});

test("JSON with Met API fields is recognized as Met provider", () => {
  const result = detectFromContent(MET_JSON);
  assert.equal(result.apiProvider, "met_open_access");
});

// =============================================================================
// 2. FIELD MAPPING TESTS
// =============================================================================

console.log("\n=== FIELD MAPPING ===\n");

test("Auto-map standard CSV headers", () => {
  const { mappings, coverage } = autoMapFields([
    "title", "artist", "date", "description", "gallery",
  ]);
  assert(mappings.length >= 4, `Should map at least 4 fields (got ${mappings.length})`);
  assert(coverage >= 0.6, `Coverage should be >= 0.6 (got ${coverage})`);
});

test("Auto-map Met API fields", () => {
  const { mappings, coverage } = autoMapFields([
    "objectID", "title", "artistDisplayName", "objectDate", "medium",
    "department", "galleryNumber", "primaryImage", "isHighlight",
  ]);
  assert(mappings.length >= 6, `Met fields should map well (got ${mappings.length})`);
  assert(coverage >= 0.8, `Good coverage for Met data (got ${coverage})`);
});

test("Auto-map AIC fields", () => {
  const { mappings } = autoMapFields([
    "id", "title", "artist_title", "date_display", "medium_display",
    "gallery_title", "gallery_id", "image_id", "is_boosted",
  ]);
  assert(mappings.length >= 6, `AIC fields should map (got ${mappings.length})`);
});

test("Poor field names have low coverage", () => {
  const { coverage } = autoMapFields(["x", "y", "z", "foo", "bar"]);
  assert(coverage < 0.3, `Unrecognized fields should have low coverage (got ${coverage})`);
});

test("FIELD_NAME_VARIANTS covers all critical fields", () => {
  const critical = ["title", "artist", "date", "description", "galleryName"];
  for (const field of critical) {
    assert(
      field in FIELD_NAME_VARIANTS,
      `Critical field '${field}' must be in FIELD_NAME_VARIANTS`,
    );
    assert(
      FIELD_NAME_VARIANTS[field as keyof typeof FIELD_NAME_VARIANTS].length > 0,
      `Field '${field}' must have at least one variant`,
    );
  }
});

// =============================================================================
// 3. CSV PARSING TESTS
// =============================================================================

console.log("\n=== CSV PARSING ===\n");

test("Parse simple CSV line", () => {
  const result = parseCSVLine("a,b,c");
  assert.deepStrictEqual(result, ["a", "b", "c"]);
});

test("Parse quoted CSV fields", () => {
  const result = parseCSVLine('"hello, world",b,"test"');
  assert.deepStrictEqual(result, ["hello, world", "b", "test"]);
});

test("Parse escaped quotes in CSV", () => {
  const result = parseCSVLine('"He said ""hello""",b');
  assert.deepStrictEqual(result, ['He said "hello"', "b"]);
});

test("Parse tab-delimited line", () => {
  const result = parseCSVLine("a\tb\tc", "\t");
  assert.deepStrictEqual(result, ["a", "b", "c"]);
});

test("Parse line with empty fields", () => {
  const result = parseCSVLine("a,,c,");
  assert.deepStrictEqual(result, ["a", "", "c", ""]);
});

// =============================================================================
// 4. DRY-RUN INGESTION TESTS
// =============================================================================

console.log("\n=== DRY-RUN INGESTION ===\n");

test("Dry run on good CSV succeeds", () => {
  const result = runDryIngestion(GOOD_CSV, "exhibits.csv");
  assert(result.success, "Should succeed");
  assert.equal(result.exhibits.length, 20);
  assert(result.parseSuccessRate === 1, `All records should parse (got ${result.parseSuccessRate})`);
  assert(result.galleries.length >= 4, `Should have 4 galleries (got ${result.galleries.length})`);
  assert(result.durationMs >= 0, "Duration should be tracked");
});

test("Dry run extracts galleries correctly", () => {
  const result = runDryIngestion(GOOD_CSV, "exhibits.csv");
  const galleryNames = result.galleries.map((g) => g.name);
  assert(galleryNames.includes("Gallery A"), "Should find Gallery A");
  assert(galleryNames.includes("Gallery B"), "Should find Gallery B");
  assert(galleryNames.includes("Gallery C"), "Should find Gallery C");
  assert(galleryNames.includes("Gallery D"), "Should find Gallery D");
});

test("Dry run detects famous exhibits", () => {
  const result = runDryIngestion(GOOD_CSV, "exhibits.csv");
  const famous = result.exhibits.filter((e) => e.isFamous);
  assert.equal(famous.length, 5, `Should detect 5 highlights (got ${famous.length})`);
});

test("Dry run computes field coverage", () => {
  const result = runDryIngestion(GOOD_CSV, "exhibits.csv");
  assert(result.fieldCoverage.overallCompleteness > 50, "Good CSV should have decent coverage");
  assert(result.fieldCoverage.fields["title"]?.coverage === 1, "All records should have titles");
});

test("Dry run on poor CSV detects missing fields", () => {
  const result = runDryIngestion(POOR_CSV, "poor.csv");
  assert(result.missingFieldSuggestions.length > 0, "Should suggest missing fields");
  const criticalMissing = result.missingFieldSuggestions.filter((s) => s.importance === "critical");
  assert(criticalMissing.length > 0, "Should flag critical missing fields");
});

test("Dry run on poor CSV has low parse success for empty rows", () => {
  const result = runDryIngestion(POOR_CSV, "poor.csv");
  // Third row has empty title — should fail
  assert(result.failedRecords.length >= 1, "Should have parse failures for empty titles");
});

test("Dry run on JSON works", () => {
  const result = runDryIngestion(MET_JSON, "data.json");
  assert(result.success, "JSON ingestion should succeed");
  assert(result.exhibits.length >= 8, `Should ingest 8 exhibits (got ${result.exhibits.length})`);
});

test("Dry run detects duplicate titles", () => {
  const csvWithDupes = `title,description,gallery
"Mona Lisa","A famous painting","Gallery 1"
"Mona Lisa","Another copy","Gallery 2"
"Starry Night","Van Gogh","Gallery 1"
"Starry Night","Duplicate","Gallery 1"
"Unique Work","Something special","Gallery 2"
"Another Unique","More content","Gallery 2"
"Third Unique","Third description","Gallery 3"
"Fourth Unique","Fourth description","Gallery 3"
"Fifth Unique","Fifth description","Gallery 3"`;
  const result = runDryIngestion(csvWithDupes, "dupes.csv");
  assert(result.duplicates.length >= 2, `Should detect 2 duplicate groups (got ${result.duplicates.length})`);
});

test("Dry run with custom mappings", () => {
  const customCSV = `artwork_name,creator,room_name,about
"The Starry Night","Vincent van Gogh","Room A","A mesmerizing night sky"
"Mona Lisa","Leonardo da Vinci","Room B","An enigmatic portrait"
"David","Michelangelo","Room C","A marble masterpiece"
"The Scream","Edvard Munch","Room A","Existential angst"
"Water Lilies","Claude Monet","Room B","Impressionist water scene"
"The Kiss","Gustav Klimt","Room C","Golden embrace"
"Guernica","Pablo Picasso","Room A","Anti-war statement"
"The Thinker","Auguste Rodin","Room B","Bronze contemplation"`;

  const customMappings: FieldMapping[] = [
    { sourceField: "artwork_name", targetField: "title", confidence: 100, autoDetected: false },
    { sourceField: "creator", targetField: "artist", confidence: 100, autoDetected: false },
    { sourceField: "room_name", targetField: "galleryName", confidence: 100, autoDetected: false },
    { sourceField: "about", targetField: "description", confidence: 100, autoDetected: false },
  ];

  const result = runDryIngestion(customCSV, "custom.csv", customMappings);
  assert(result.success, "Custom mappings should work");
  assert(result.exhibits.length >= 8, `Should parse with custom mappings (got ${result.exhibits.length})`);
  assert.equal(result.exhibits[0].title, "The Starry Night");
  assert.equal(result.exhibits[0].artist, "Vincent van Gogh");
});

test("Empty data produces failed result", () => {
  const result = runDryIngestion("", "empty.csv");
  assert(!result.success, "Empty data should fail");
});

test("Dry run on good CSV has no critical missing field suggestions", () => {
  const result = runDryIngestion(GOOD_CSV, "exhibits.csv");
  const criticalMissing = result.missingFieldSuggestions.filter(
    (s) => s.importance === "critical" && s.currentCoverage < 0.5,
  );
  assert.equal(criticalMissing.length, 0, "Good CSV should have no critical missing fields");
});

// =============================================================================
// 5. QUALITY REPORT TESTS
// =============================================================================

console.log("\n=== QUALITY REPORT ===\n");

test("Good data produces high quality score", () => {
  const dryRun = runDryIngestion(GOOD_CSV, "exhibits.csv");
  const report = generateQualityReport("museum-001", dryRun);

  assert(report.overallScore >= 70, `Good data should score 70+ (got ${report.overallScore})`);
  assert(report.overallGrade === "A" || report.overallGrade === "B", `Grade should be A or B (got ${report.overallGrade})`);
});

test("Quality report has all 5 dimensions", () => {
  const dryRun = runDryIngestion(GOOD_CSV, "exhibits.csv");
  const report = generateQualityReport("museum-001", dryRun);

  assert(report.dimensions.dataCompleteness, "Must have dataCompleteness dimension");
  assert(report.dimensions.tourReadiness, "Must have tourReadiness dimension");
  assert(report.dimensions.contentRichness, "Must have contentRichness dimension");
  assert(report.dimensions.navigationReady, "Must have navigationReady dimension");
  assert(report.dimensions.imageAvailability, "Must have imageAvailability dimension");
});

test("Good data is go-live ready", () => {
  const dryRun = runDryIngestion(GOOD_CSV, "exhibits.csv");
  const report = generateQualityReport("museum-001", dryRun);

  assert(report.goLiveReady, "Good data should be go-live ready");
  assert.equal(report.goLiveBlockers.length, 0, "No blockers for good data");
});

test("Poor data is NOT go-live ready", () => {
  const dryRun = runDryIngestion(POOR_CSV, "poor.csv");
  const report = generateQualityReport("museum-002", dryRun);

  assert(!report.goLiveReady, "Poor data should not be go-live ready");
  assert(report.goLiveBlockers.length > 0, "Should have blockers");
  assert(report.overallScore < 50, `Poor data should score < 50 (got ${report.overallScore})`);
});

test("Quality report produces stats", () => {
  const dryRun = runDryIngestion(GOOD_CSV, "exhibits.csv");
  const report = generateQualityReport("museum-001", dryRun);

  assert.equal(report.stats.totalExhibits, 20);
  assert(report.stats.exhibitsWithDescription > 0, "Should count exhibits with descriptions");
  assert(report.stats.totalGalleries >= 4, "Should count galleries");
  assert(report.stats.famousExhibits === 5, `Should count 5 highlights (got ${report.stats.famousExhibits})`);
  assert(report.stats.estimatedTourCount >= 1, "Should estimate at least 1 tour");
});

test("Quality report produces recommendations for poor data", () => {
  const dryRun = runDryIngestion(POOR_CSV, "poor.csv");
  const report = generateQualityReport("museum-002", dryRun);

  assert(report.recommendations.length > 0, "Poor data should have recommendations");
  const critical = report.recommendations.filter((r) => r.priority === "critical");
  assert(critical.length > 0, "Should have critical recommendations");
});

test("Quality report good data has low estimated fix time", () => {
  const dryRun = runDryIngestion(GOOD_CSV, "exhibits.csv");
  const report = generateQualityReport("museum-001", dryRun);

  assert(report.estimatedFixTimeMin <= 30, `Good data fix time should be <= 30 min (got ${report.estimatedFixTimeMin})`);
});

test("Each dimension has proper score range", () => {
  const dryRun = runDryIngestion(GOOD_CSV, "exhibits.csv");
  const report = generateQualityReport("museum-001", dryRun);

  for (const [key, dim] of Object.entries(report.dimensions)) {
    assert(dim.score >= 0 && dim.score <= 100, `${key} score ${dim.score} should be 0-100`);
    assert(["A", "B", "C", "D", "F"].includes(dim.grade), `${key} grade should be valid`);
    assert(dim.findings.length > 0, `${key} should have findings`);
  }
});

test("Quality grades follow A-F scale", () => {
  // Test grade boundaries via small data sets
  const dryRun = runDryIngestion(GOOD_CSV, "exhibits.csv");
  const report = generateQualityReport("museum-001", dryRun);
  const validGrades = ["A", "B", "C", "D", "F"];
  assert(validGrades.includes(report.overallGrade), "Grade should be A-F");
});

// =============================================================================
// 6. GO-LIVE CHECKLIST TESTS
// =============================================================================

console.log("\n=== GO-LIVE CHECKLIST ===\n");

test("Good data generates passing checklist", () => {
  const dryRun = runDryIngestion(GOOD_CSV, "exhibits.csv");
  const report = generateQualityReport("museum-001", dryRun);
  const checklist = generateGoLiveChecklist("museum-001", report, dryRun);

  assert(checklist.readyToLaunch, "Good data should be ready to launch");
  assert(checklist.summary.failed === 0, `No failures for good data (got ${checklist.summary.failed})`);
  assert(checklist.items.length > 0, "Should have checklist items");
});

test("Poor data generates failing checklist", () => {
  const dryRun = runDryIngestion(POOR_CSV, "poor.csv");
  const report = generateQualityReport("museum-002", dryRun);
  const checklist = generateGoLiveChecklist("museum-002", report, dryRun);

  assert(!checklist.readyToLaunch, "Poor data should not be ready");
  assert(checklist.summary.failed > 0, "Should have failures");
});

test("Checklist has all categories", () => {
  const dryRun = runDryIngestion(GOOD_CSV, "exhibits.csv");
  const report = generateQualityReport("museum-001", dryRun);
  const checklist = generateGoLiveChecklist("museum-001", report, dryRun);

  const categories = new Set(checklist.items.map((i) => i.category));
  assert(categories.has("data"), "Should have data checks");
  assert(categories.has("content"), "Should have content checks");
  assert(categories.has("quality"), "Should have quality checks");
  assert(categories.has("integration"), "Should have integration checks");
  assert(categories.has("review"), "Should have review checks");
  assert(categories.has("legal"), "Should have legal checks");
});

test("Checklist summary counts are accurate", () => {
  const dryRun = runDryIngestion(GOOD_CSV, "exhibits.csv");
  const report = generateQualityReport("museum-001", dryRun);
  const checklist = generateGoLiveChecklist("museum-001", report, dryRun);

  const { total, passed, failed, warnings, skipped, pending } = checklist.summary;
  assert.equal(total, checklist.items.length, "Total should match items count");
  assert.equal(
    passed + failed + warnings + skipped + pending,
    total,
    "Status counts should sum to total",
  );
});

test("getChecklistByCategory returns all categories", () => {
  const dryRun = runDryIngestion(GOOD_CSV, "exhibits.csv");
  const report = generateQualityReport("museum-001", dryRun);
  const checklist = generateGoLiveChecklist("museum-001", report, dryRun);
  const byCategory = getChecklistByCategory(checklist);

  assert(byCategory.data.length > 0, "Data category should have items");
  assert(byCategory.content.length > 0, "Content category should have items");
  assert(byCategory.quality.length > 0, "Quality category should have items");
});

test("getBlockingFailures returns only blocking failures", () => {
  const dryRun = runDryIngestion(POOR_CSV, "poor.csv");
  const report = generateQualityReport("museum-002", dryRun);
  const checklist = generateGoLiveChecklist("museum-002", report, dryRun);

  const blockers = getBlockingFailures(checklist);
  for (const b of blockers) {
    assert(b.blocking, "Should only return blocking items");
    assert.equal(b.status, "failed", "Should only return failed items");
  }
});

test("computeReadinessPercent gives 0 for empty checklist", () => {
  const empty: GoLiveChecklist = {
    museumId: "test",
    generatedAt: new Date(),
    readyToLaunch: false,
    estimatedMinutesToLive: 0,
    items: [],
    summary: { total: 0, passed: 0, failed: 0, warnings: 0, skipped: 0, pending: 0 },
  };
  assert.equal(computeReadinessPercent(empty), 0);
});

test("computeReadinessPercent for good data is high", () => {
  const dryRun = runDryIngestion(GOOD_CSV, "exhibits.csv");
  const report = generateQualityReport("museum-001", dryRun);
  const checklist = generateGoLiveChecklist("museum-001", report, dryRun);

  const pct = computeReadinessPercent(checklist);
  assert(pct >= 50, `Readiness should be >= 50% for good data (got ${pct})`);
});

test("isWithinTimeTarget for good data", () => {
  const dryRun = runDryIngestion(GOOD_CSV, "exhibits.csv");
  const report = generateQualityReport("museum-001", dryRun);
  const checklist = generateGoLiveChecklist("museum-001", report, dryRun);

  const target = isWithinTimeTarget(checklist, 45);
  assert(target.within, `Good data should meet 45-min target (estimate: ${target.currentEstimate})`);
});

test("Manual overrides update checklist status", () => {
  const dryRun = runDryIngestion(GOOD_CSV, "exhibits.csv");
  const report = generateQualityReport("museum-001", dryRun);
  const checklist = generateGoLiveChecklist("museum-001", report, dryRun, {
    "review-content-approved": "passed",
    "legal-terms-accepted": "passed",
    "legal-image-rights": "passed",
  });

  const reviewItem = checklist.items.find((i) => i.id === "review-content-approved");
  assert.equal(reviewItem?.status, "passed", "Override should set status to passed");
  const legalItem = checklist.items.find((i) => i.id === "legal-terms-accepted");
  assert.equal(legalItem?.status, "passed", "Override should set legal to passed");
});

test("Checklist items have proper structure", () => {
  const dryRun = runDryIngestion(GOOD_CSV, "exhibits.csv");
  const report = generateQualityReport("museum-001", dryRun);
  const checklist = generateGoLiveChecklist("museum-001", report, dryRun);

  for (const item of checklist.items) {
    assert(item.id, "Item must have ID");
    assert(item.category, "Item must have category");
    assert(item.title, "Item must have title");
    assert(item.description, "Item must have description");
    assert(typeof item.automated === "boolean", "automated must be boolean");
    assert(typeof item.blocking === "boolean", "blocking must be boolean");
    assert(["passed", "failed", "warning", "skipped", "pending"].includes(item.status), `Invalid status: ${item.status}`);
  }
});

// =============================================================================
// 7. END-TO-END PIPELINE TESTS
// =============================================================================

console.log("\n=== END-TO-END PIPELINE ===\n");

test("Full pipeline: CSV → detect → ingest → report → checklist", () => {
  // Step 1: Detect
  const detection = detectFromContent(GOOD_CSV, "collection.csv");
  assert.equal(detection.format, "csv");

  // Step 2: Ingest
  const dryRun = runDryIngestion(GOOD_CSV, "collection.csv");
  assert(dryRun.success);
  assert(dryRun.exhibits.length > 0);

  // Step 3: Quality
  const report = generateQualityReport("end-to-end-museum", dryRun);
  assert(report.overallScore >= 60);

  // Step 4: Go-live
  const checklist = generateGoLiveChecklist("end-to-end-museum", report, dryRun);
  assert(checklist.readyToLaunch);
  assert(checklist.estimatedMinutesToLive <= 45);
});

test("Full pipeline: JSON (Met) → detect → ingest → report → checklist", () => {
  const detection = detectFromContent(MET_JSON, "met-data.json");
  assert.equal(detection.format, "json");
  assert.equal(detection.apiProvider, "met_open_access");

  const dryRun = runDryIngestion(MET_JSON, "met-data.json");
  assert(dryRun.success);
  assert(dryRun.exhibits.length === 8);

  const report = generateQualityReport("met-museum", dryRun);
  assert(report.overallScore >= 40, `Met data should score >= 40 (got ${report.overallScore})`);

  const checklist = generateGoLiveChecklist("met-museum", report, dryRun);
  // Met data has 8 exhibits, should meet minimum
  assert(checklist.items.some((i) => i.id === "data-min-exhibits" && i.status === "passed"));
});

test("Full pipeline: poor data gets correct blockers", () => {
  const dryRun = runDryIngestion(POOR_CSV, "poor.csv");
  const report = generateQualityReport("poor-museum", dryRun);
  const checklist = generateGoLiveChecklist("poor-museum", report, dryRun);

  assert(!checklist.readyToLaunch);
  const blockers = getBlockingFailures(checklist);
  assert(blockers.length > 0, "Should have blocking failures");

  // Should fail on min exhibits
  assert(
    blockers.some((b) => b.id === "data-min-exhibits"),
    "Should block on insufficient exhibits",
  );
});

test("Pipeline performance: dry run under 500ms for 20 records", () => {
  const start = Date.now();
  runDryIngestion(GOOD_CSV, "exhibits.csv");
  const elapsed = Date.now() - start;
  assert(elapsed < 500, `Dry run took ${elapsed}ms (target < 500ms)`);
});

test("Pipeline performance: full pipeline under 1000ms", () => {
  const start = Date.now();
  const dryRun = runDryIngestion(GOOD_CSV, "exhibits.csv");
  generateQualityReport("perf-museum", dryRun);
  generateGoLiveChecklist("perf-museum", generateQualityReport("perf-museum", dryRun), dryRun);
  const elapsed = Date.now() - start;
  assert(elapsed < 1000, `Full pipeline took ${elapsed}ms (target < 1000ms)`);
});

// =============================================================================
// 8. EDGE CASE TESTS
// =============================================================================

console.log("\n=== EDGE CASES ===\n");

test("Single exhibit CSV", () => {
  const csv = `title,description,gallery\n"Mona Lisa","The most famous painting","Main Hall"`;
  const result = runDryIngestion(csv, "single.csv");
  assert(result.success);
  assert.equal(result.exhibits.length, 1);
});

test("CSV with many empty fields", () => {
  const csv = `title,artist,date,description,gallery\n"Work 1","Artist A","","Some description",""\n"Work 2","","","",""\n"Work 3","Artist C","","",""\n"Work 4","","","",""\n"Work 5","","","",""\n"Work 6","","","",""\n"Work 7","","","",""\n"Work 8","","","",""\n"Work 9","","","",""\n"Work 10","","","","Gallery A"`;
  const result = runDryIngestion(csv, "sparse.csv");
  assert(result.success);
  // Check field coverage flags sparse or missing fields
  const missingOrSparse = result.fieldCoverage.missingFields.length + result.fieldCoverage.sparseFields.length;
  assert(missingOrSparse > 0, "Should detect missing or sparse fields");
  // Artist has 2/10 = 20% → sparse, most other fields are fully missing
  assert(
    result.fieldCoverage.overallCompleteness < 50,
    `Mostly empty CSV should have low completeness (got ${result.fieldCoverage.overallCompleteness})`,
  );
});

test("JSON with nested artObjects wrapper", () => {
  const wrapped = JSON.stringify({
    count: 2,
    artObjects: [
      { objectNumber: "SK-A-1", title: "The Night Watch", principalOrFirstMaker: "Rembrandt" },
      { objectNumber: "SK-A-2", title: "The Milkmaid", principalOrFirstMaker: "Johannes Vermeer" },
    ],
  });
  const result = runDryIngestion(wrapped, "rijks.json");
  assert(result.success);
  assert.equal(result.exhibits.length, 2);
});

test("Very long description is handled", () => {
  const longDesc = "A".repeat(5000);
  const csv = `title,description,gallery\n"Test Work","${longDesc}","Gallery 1"\n"Test 2","Short","Gallery 1"\n"Test 3","Medium description content","Gallery 2"\n"Test 4","Another piece","Gallery 2"\n"Test 5","Fifth item","Gallery 1"\n"Test 6","Sixth item","Gallery 2"\n"Test 7","Seventh item","Gallery 1"\n"Test 8","Eighth item","Gallery 2"`;
  const result = runDryIngestion(csv, "long.csv");
  assert(result.success);
  assert(result.exhibits[0].description.length === 5000);
});

test("Unicode content is handled", () => {
  const csv = `title,artist,description,gallery\n"日本の浮世絵","葛飾北斎","富嶽三十六景の一つ","第一展示室"\n"작품","김홍도","한국의 풍속화","제2전시실"\n"Œuvre","Renoir","Les Grandes Baigneuses","Salle A"\n"Натюрморт","Малевич","Супрематизм","Зал 1"\n"Test 5","Artist 5","Description 5","Gallery 1"\n"Test 6","Artist 6","Description 6","Gallery 2"\n"Test 7","Artist 7","Description 7","Gallery 1"\n"Test 8","Artist 8","Description 8","Gallery 2"`;
  const result = runDryIngestion(csv, "unicode.csv");
  assert(result.success);
  assert(result.exhibits[0].title === "日本の浮世絵");
});

test("KNOWN_API_PATTERNS has at least 5 providers", () => {
  assert(
    KNOWN_API_PATTERNS.length >= 5,
    `Should have at least 5 known API patterns (got ${KNOWN_API_PATTERNS.length})`,
  );
});

test("All known providers have URL patterns and known fields", () => {
  for (const pattern of KNOWN_API_PATTERNS) {
    assert(pattern.urlPatterns.length > 0, `${pattern.provider} must have URL patterns`);
    assert(pattern.knownFields.length > 0, `${pattern.provider} must have known fields`);
    assert(pattern.description.length > 0, `${pattern.provider} must have a description`);
  }
});

test("IIIF manifest detection from JSON content", () => {
  const iiif = JSON.stringify({
    "@context": "http://iiif.io/api/presentation/2/context.json",
    "@type": "sc:Manifest",
    label: "Example Collection",
    sequences: [],
  });
  const result = detectFromContent(iiif, "manifest.json");
  assert.equal(result.format, "iiif_manifest");
});

test("OAI-PMH XML detection", () => {
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<OAI-PMH xmlns="http://www.openarchives.org/OAI/2.0/">
  <ListRecords>
    <record><metadata><title>Test</title></metadata></record>
    <record><metadata><title>Test2</title></metadata></record>
  </ListRecords>
</OAI-PMH>`;
  const result = detectFromContent(xml, "data.xml");
  assert.equal(result.format, "xml_oai");
  assert(result.estimatedRecordCount >= 2);
});

// =============================================================================
// RESULTS
// =============================================================================

console.log("\n==========================================================");
console.log(`  ONBOARDING ACCELERATOR TESTS: ${passed} passed, ${failed} failed, ${passed + failed} total`);
console.log("==========================================================\n");

if (failures.length > 0) {
  console.log("FAILURES:");
  for (const f of failures) console.log(`  ${f}`);
  console.log();
} else {
  console.log("All tests passed!\n");
}


    expect(failed).toBe(0);
  });
});
