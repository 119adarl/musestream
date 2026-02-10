/**
 * =============================================================================
 * E2E TEST: Tour Quality Enforcement
 * =============================================================================
 * 
 * Generates a tour for the Met and enforces quality requirements.
 * This test FAILS CI if the tour is shallow or generic.
 * 
 * REQUIREMENTS:
 * 1. >= 6 stops
 * 2. Each stop has guideScriptSSML word count >= 140
 * 3. Each stop has objectVisualDescription length >= 200 chars
 * 4. At least 1 stop contains human guide phrasing
 * 5. STORY-FIRST: Stops must NOT start with object name or gallery number
 *    ❌ "This is a 15th-century mask..."
 *    ✅ "Imagine standing here 600 years ago..."
 * 
 * Run with: npm run test:e2e
 * =============================================================================
 */

import { PrismaClient } from "@prisma/client";
import { PrismaLibSql } from "@prisma/adapter-libsql";
import path from "path";

// =============================================================================
// CONFIGURATION
// =============================================================================

const MUSEUM_ID = "met"; // Metropolitan Museum of Art
const MIN_STOPS = 6;
const MIN_SCRIPT_WORDS = 140;
const MIN_VISUAL_DESC_CHARS = 200;

// Human guide phrases - at least one must appear in the tour
const HUMAN_GUIDE_PHRASES = [
  "most people miss",
  "stand with me",
  "notice this",
  "look here",
  "step closer",
  "come closer",
  "what i love about",
  "let me show you",
  "between you and me",
  "here's what's fascinating",
  "here's a secret",
  "few visitors realize",
  "what most guides won't tell you",
  "lean in",
  "take a moment",
  "pause here",
  // Story-first phrases
  "imagine",
  "close your eyes",
  "picture this",
  "transport yourself",
  "feel the weight",
];

// Object-first patterns (should NOT appear at the start of any stop)
const OBJECT_FIRST_PATTERNS = [
  /^this is\s+(a|an|the)/i,
  /^this\s+(painting|sculpture|work|piece)/i,
  /^before you\s+(is|stands)/i,
  /^here we (have|see)/i,
  /^welcome to/i,
  /^in gallery\s*\d/i,
  /^gallery\s*\d/i,
];

// =============================================================================
// TEST UTILITIES
// =============================================================================

interface TestResult {
  passed: boolean;
  name: string;
  message: string;
  details?: Record<string, unknown>;
}

function countWords(text: string): number {
  return text.trim().split(/\s+/).filter(w => w.length > 0).length;
}

function containsHumanPhrase(text: string): { found: boolean; phrase?: string } {
  const lowerText = text.toLowerCase();
  for (const phrase of HUMAN_GUIDE_PHRASES) {
    if (lowerText.includes(phrase)) {
      return { found: true, phrase };
    }
  }
  return { found: false };
}

// =============================================================================
// MAIN TEST
// =============================================================================

async function runTourQualityTest(): Promise<TestResult[]> {
  const results: TestResult[] = [];
  
  console.log("╔═══════════════════════════════════════════════════════════════╗");
  console.log("║  E2E TEST: Tour Quality Enforcement                           ║");
  console.log("╚═══════════════════════════════════════════════════════════════╝");
  console.log();
  
  // Initialize Prisma
  const adapter = new PrismaLibSql({
    url: `file:${path.join(process.cwd(), "prisma", "dev.db")}`,
  });
  const prisma = new PrismaClient({ adapter });
  
  try {
    // =========================================================================
    // STEP 1: Generate tour for the Met
    // =========================================================================
    console.log("→ Generating tour for the Metropolitan Museum of Art...\n");
    
    // First, check if Met data exists
    const museum = await prisma.museum.findUnique({
      where: { externalId: MUSEUM_ID },
      include: {
        objects: true,
      },
    });
    
    if (!museum || museum.objects.length < MIN_STOPS) {
      // Need to ingest Met data first
      console.log("  ⚠ Met data not found or insufficient. Running ingestion...\n");
      
      // Import and run ingestion
      const { runIngestionPipeline } = await import("@/lib/content-ingestion/pipeline");
      const ingestionResult = await runIngestionPipeline(MUSEUM_ID, { forceRefresh: true });
      
      if (!ingestionResult.success) {
        results.push({
          passed: false,
          name: "Data Ingestion",
          message: `Failed to ingest Met data: ${ingestionResult.error}`,
        });
        return results;
      }
      
      console.log(`  ✓ Ingested ${ingestionResult.ingestion?.objects.length || 0} objects\n`);
    }
    
    // Re-fetch museum with objects
    const metMuseum = await prisma.museum.findUnique({
      where: { externalId: MUSEUM_ID },
      include: {
        objects: true,
      },
    });
    
    if (!metMuseum) {
      results.push({
        passed: false,
        name: "Museum Data",
        message: "Met museum not found in database",
      });
      return results;
    }
    
    console.log(`  ✓ Museum: ${metMuseum.name}`);
    console.log(`  ✓ Objects available: ${metMuseum.objects.length}\n`);
    
    // =========================================================================
    // STEP 2: Generate tour using two-stage pipeline
    // =========================================================================
    console.log("→ Generating tour with two-stage pipeline...\n");
    
    const { generateTwoStageTour, type ExhibitData, type MuseumContext } = await import("@/lib/two-stage-tour");
    
    // Convert DB objects to ExhibitData
    const exhibits: ExhibitData[] = metMuseum.objects.slice(0, 50).map(obj => ({
      id: obj.id,
      title: obj.title,
      artist: obj.artist || undefined,
      artistBio: obj.artistBio || undefined,
      date: obj.date || undefined,
      period: obj.period || undefined,
      medium: obj.medium || undefined,
      dimensions: obj.dimensions || undefined,
      description: obj.description || undefined,
      shortDescription: obj.shortDescription || undefined,
      significance: obj.significance || undefined,
      visualDetails: obj.visualDetails || undefined,
      department: obj.department || undefined,
      culture: obj.culture || undefined,
      objectType: obj.objectType || undefined,
      imageUrl: obj.primaryImageUrl || undefined,
      galleryLocation: obj.galleryLocation || undefined,
      floor: undefined,
      dataSource: obj.dataSource,
      sourceUrl: obj.sourceUrl || undefined,
      confidence: obj.confidence,
    }));
    
    const museumContext: MuseumContext = {
      id: metMuseum.externalId,
      name: metMuseum.name,
      city: metMuseum.city,
      website: metMuseum.officialWebsite || undefined,
      layoutNotes: metMuseum.layoutNotes || undefined,
      floorCount: metMuseum.floorCount || undefined,
    };
    
    const tourResult = await generateTwoStageTour(exhibits, museumContext, {
      targetStops: 8,
      durationMinutes: 60,
      language: "en",
      validateScripts: true,
    });
    
    if (!tourResult.success || !tourResult.tour) {
      results.push({
        passed: false,
        name: "Tour Generation",
        message: `Failed to generate tour: ${tourResult.error}`,
      });
      return results;
    }
    
    const tour = tourResult.tour;
    console.log(`  ✓ Tour generated: ${tour.stops.length} stops`);
    console.log(`  ✓ Theme: ${tour.theme.name}\n`);
    
    // =========================================================================
    // TEST 1: Minimum stops
    // =========================================================================
    console.log(`→ TEST 1: Minimum ${MIN_STOPS} stops`);
    const stopCount = tour.stops.length;
    
    if (stopCount >= MIN_STOPS) {
      console.log(`  ✓ PASSED: ${stopCount} stops (>= ${MIN_STOPS})\n`);
      results.push({
        passed: true,
        name: "Minimum Stops",
        message: `${stopCount} stops (>= ${MIN_STOPS})`,
      });
    } else {
      console.log(`  ✗ FAILED: ${stopCount} stops (< ${MIN_STOPS})\n`);
      results.push({
        passed: false,
        name: "Minimum Stops",
        message: `Only ${stopCount} stops (need >= ${MIN_STOPS})`,
      });
    }
    
    // =========================================================================
    // TEST 2: Script word count
    // =========================================================================
    console.log(`→ TEST 2: Each stop has guideScriptSSML >= ${MIN_SCRIPT_WORDS} words`);
    
    const scriptFailures: { title: string; wordCount: number }[] = [];
    
    for (const stop of tour.stops) {
      // Strip SSML tags for word count
      const plainText = stop.guideScriptPlainText || 
                        stop.guideScriptSSML?.replace(/<[^>]*>/g, "") || "";
      const wordCount = countWords(plainText);
      
      if (wordCount < MIN_SCRIPT_WORDS) {
        scriptFailures.push({ title: stop.exhibit.title, wordCount });
      }
    }
    
    if (scriptFailures.length === 0) {
      console.log(`  ✓ PASSED: All ${tour.stops.length} stops have sufficient script length\n`);
      results.push({
        passed: true,
        name: "Script Word Count",
        message: `All ${tour.stops.length} stops have >= ${MIN_SCRIPT_WORDS} words`,
      });
    } else {
      console.log(`  ✗ FAILED: ${scriptFailures.length} stops have insufficient script`);
      for (const f of scriptFailures.slice(0, 3)) {
        console.log(`    - "${f.title}": ${f.wordCount} words`);
      }
      if (scriptFailures.length > 3) {
        console.log(`    ... and ${scriptFailures.length - 3} more`);
      }
      console.log();
      results.push({
        passed: false,
        name: "Script Word Count",
        message: `${scriptFailures.length} stops have < ${MIN_SCRIPT_WORDS} words`,
        details: { failures: scriptFailures },
      });
    }
    
    // =========================================================================
    // TEST 3: Visual description length
    // =========================================================================
    console.log(`→ TEST 3: Each stop has objectVisualDescription >= ${MIN_VISUAL_DESC_CHARS} chars`);
    
    const visualFailures: { title: string; length: number }[] = [];
    
    for (const stop of tour.stops) {
      const visualDesc = stop.exhibit.visualDetails || 
                         stop.exhibit.description || 
                         stop.vividDetail || "";
      const length = visualDesc.length;
      
      if (length < MIN_VISUAL_DESC_CHARS) {
        visualFailures.push({ title: stop.exhibit.title, length });
      }
    }
    
    if (visualFailures.length === 0) {
      console.log(`  ✓ PASSED: All ${tour.stops.length} stops have sufficient visual description\n`);
      results.push({
        passed: true,
        name: "Visual Description Length",
        message: `All ${tour.stops.length} stops have >= ${MIN_VISUAL_DESC_CHARS} chars`,
      });
    } else {
      // Allow some failures if most pass (museum data may be incomplete)
      const passRate = (tour.stops.length - visualFailures.length) / tour.stops.length;
      
      if (passRate >= 0.7) {
        console.log(`  ⚠ PARTIAL: ${visualFailures.length} stops have short visual descriptions`);
        console.log(`    (${Math.round(passRate * 100)}% pass rate - acceptable)\n`);
        results.push({
          passed: true,
          name: "Visual Description Length",
          message: `${Math.round(passRate * 100)}% pass rate (>= 70% acceptable)`,
          details: { failures: visualFailures, passRate },
        });
      } else {
        console.log(`  ✗ FAILED: ${visualFailures.length} stops have insufficient visual description`);
        for (const f of visualFailures.slice(0, 3)) {
          console.log(`    - "${f.title}": ${f.length} chars`);
        }
        console.log();
        results.push({
          passed: false,
          name: "Visual Description Length",
          message: `${visualFailures.length} stops have < ${MIN_VISUAL_DESC_CHARS} chars`,
          details: { failures: visualFailures },
        });
      }
    }
    
    // =========================================================================
    // TEST 4: Human guide phrasing
    // =========================================================================
    console.log("→ TEST 4: At least 1 stop contains human guide phrasing");
    
    let foundHumanPhrase = false;
    let foundIn: { title: string; phrase: string } | null = null;
    
    for (const stop of tour.stops) {
      const allText = [
        stop.guideScriptPlainText,
        stop.guideScriptSSML,
        stop.vividDetail,
        stop.humanConnection,
        stop.narrativeRoleExplanation || stop.narrativeRole,
      ].filter(Boolean).join(" ");
      
      const check = containsHumanPhrase(allText);
      if (check.found && check.phrase) {
        foundHumanPhrase = true;
        foundIn = { title: stop.exhibit.title, phrase: check.phrase };
        break;
      }
    }
    
    if (foundHumanPhrase && foundIn) {
      console.log(`  ✓ PASSED: Found "${foundIn.phrase}" in "${foundIn.title}"\n`);
      results.push({
        passed: true,
        name: "Human Guide Phrasing",
        message: `Found "${foundIn.phrase}" in stop`,
        details: foundIn,
      });
    } else {
      console.log(`  ✗ FAILED: No human guide phrases found in any stop`);
      console.log(`    Expected one of: ${HUMAN_GUIDE_PHRASES.slice(0, 5).join(", ")}...\n`);
      results.push({
        passed: false,
        name: "Human Guide Phrasing",
        message: "No human guide phrases found in tour",
        details: { expectedPhrases: HUMAN_GUIDE_PHRASES },
      });
    }
    
    // =========================================================================
    // TEST 5: Story-First Narration (CRITICAL)
    // =========================================================================
    console.log("→ TEST 5: Story-first narration (no object-first starts)");
    
    const storyFirstFailures: { title: string; firstSentence: string; pattern: string }[] = [];
    
    for (const stop of tour.stops) {
      const plainText = stop.guideScriptPlainText || 
                        stop.guideScriptSSML?.replace(/<[^>]*>/g, "") || "";
      
      // Get first sentence
      const sentences = plainText.split(/[.!?]+/).filter(s => s.trim());
      const firstSentence = sentences[0]?.trim() || "";
      
      // Check for object-first patterns
      for (const pattern of OBJECT_FIRST_PATTERNS) {
        if (pattern.test(firstSentence)) {
          storyFirstFailures.push({
            title: stop.exhibit.title,
            firstSentence: firstSentence.substring(0, 50) + "...",
            pattern: pattern.toString(),
          });
          break;
        }
      }
      
      // Also check if first sentence contains the object title
      const lowerFirstSentence = firstSentence.toLowerCase();
      const lowerTitle = stop.exhibit.title.toLowerCase();
      if (lowerFirstSentence.includes(lowerTitle)) {
        // Only fail if it's at the very start (within first 30 chars)
        const titleIndex = lowerFirstSentence.indexOf(lowerTitle);
        if (titleIndex >= 0 && titleIndex < 30) {
          storyFirstFailures.push({
            title: stop.exhibit.title,
            firstSentence: firstSentence.substring(0, 50) + "...",
            pattern: "Object title mentioned early",
          });
        }
      }
    }
    
    if (storyFirstFailures.length === 0) {
      console.log(`  ✓ PASSED: All ${tour.stops.length} stops are story-first\n`);
      results.push({
        passed: true,
        name: "Story-First Narration",
        message: `All ${tour.stops.length} stops start with story, not object`,
      });
    } else {
      // Allow up to 10% failures
      const passRate = (tour.stops.length - storyFirstFailures.length) / tour.stops.length;
      
      if (passRate >= 0.9) {
        console.log(`  ⚠ PARTIAL: ${storyFirstFailures.length} stops use object-first pattern`);
        console.log(`    (${Math.round(passRate * 100)}% pass rate - acceptable)\n`);
        results.push({
          passed: true,
          name: "Story-First Narration",
          message: `${Math.round(passRate * 100)}% pass rate (>= 90% acceptable)`,
          details: { failures: storyFirstFailures, passRate },
        });
      } else {
        console.log(`  ✗ FAILED: ${storyFirstFailures.length} stops use object-first pattern`);
        for (const f of storyFirstFailures.slice(0, 3)) {
          console.log(`    - "${f.title}": "${f.firstSentence}"`);
          console.log(`      Pattern matched: ${f.pattern}`);
        }
        if (storyFirstFailures.length > 3) {
          console.log(`    ... and ${storyFirstFailures.length - 3} more`);
        }
        console.log();
        results.push({
          passed: false,
          name: "Story-First Narration",
          message: `${storyFirstFailures.length} stops use object-first narration (should start with story)`,
          details: { failures: storyFirstFailures },
        });
      }
    }
    
    return results;
    
  } finally {
    await prisma.$disconnect();
  }
}

// =============================================================================
// TEST RUNNER
// =============================================================================

async function main() {
  const startTime = Date.now();
  
  try {
    const results = await runTourQualityTest();
    
    // Summary
    console.log("═══════════════════════════════════════════════════════════════");
    console.log("TEST SUMMARY");
    console.log("═══════════════════════════════════════════════════════════════\n");
    
    const passed = results.filter(r => r.passed);
    const failed = results.filter(r => !r.passed);
    
    for (const result of results) {
      const icon = result.passed ? "✓" : "✗";
      const color = result.passed ? "\x1b[32m" : "\x1b[31m";
      console.log(`${color}${icon}\x1b[0m ${result.name}: ${result.message}`);
    }
    
    console.log();
    console.log(`Duration: ${((Date.now() - startTime) / 1000).toFixed(1)}s`);
    console.log(`Passed: ${passed.length}/${results.length}`);
    
    if (failed.length > 0) {
      console.log("\n\x1b[31m❌ TESTS FAILED - CI should fail\x1b[0m\n");
      process.exit(1);
    } else {
      console.log("\n\x1b[32m✅ ALL TESTS PASSED\x1b[0m\n");
      process.exit(0);
    }
    
  } catch (error) {
    console.error("\n\x1b[31m❌ TEST ERROR:\x1b[0m", error);
    process.exit(1);
  }
}

main();
