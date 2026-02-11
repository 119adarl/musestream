/**
 * =============================================================================
 * INVARIANT ENFORCEMENT TEST SUITE
 * =============================================================================
 *
 * Compile-time and static-analysis tests for all 10 locked invariants from
 * SYSTEM_FREEZE_AND_SHIP_READINESS.md. These run as part of the build gate.
 * A single failure BLOCKS the build.
 *
 * Run: tsx tests/invariants.test.ts
 * =============================================================================
 */

import * as fs from "fs";
import * as path from "path";

// =============================================================================
// TEST FRAMEWORK
// =============================================================================

let passCount = 0;
let failCount = 0;
const failures: string[] = [];

function assert(condition: boolean, label: string): void {
  if (condition) {
    passCount++;
    console.log(`  \x1b[32m✅ ${label}\x1b[0m`);
  } else {
    failCount++;
    failures.push(label);
    console.error(`  \x1b[31m❌ INVARIANT VIOLATION: ${label}\x1b[0m`);
  }
}

function section(name: string): void {
  console.log(`\n\x1b[1m── ${name} ${"─".repeat(60 - name.length)}\x1b[0m`);
}

// =============================================================================
// HELPERS
// =============================================================================

const SRC_DIR = path.resolve(__dirname, "../src");
const LIB_DIR = path.join(SRC_DIR, "lib");

function readFile(filePath: string): string {
  return fs.readFileSync(path.resolve(__dirname, "..", filePath), "utf-8");
}

function readSrcFile(relativePath: string): string {
  return fs.readFileSync(path.join(SRC_DIR, relativePath), "utf-8");
}

/**
 * Recursively collect all .ts and .tsx files under a directory.
 */
function collectFiles(dir: string, exts: string[] = [".ts", ".tsx"]): string[] {
  const results: string[] = [];
  if (!fs.existsSync(dir)) return results;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      // Skip node_modules and .next
      if (entry.name === "node_modules" || entry.name === ".next") continue;
      results.push(...collectFiles(full, exts));
    } else if (exts.some((ext) => entry.name.endsWith(ext))) {
      results.push(full);
    }
  }
  return results;
}

// =============================================================================
// INVARIANT 1: No LLM at Runtime
// =============================================================================
// Violation surface: Any import of or HTTP call to an LLM provider in
// user-facing runtime code (src/app/api/**, src/lib/**).
// Excluded: comments, type-only references, test files, scripts.

section("INVARIANT 1: No LLM at Runtime");

(() => {
  const LLM_API_PATTERNS = [
    /from\s+["']openai["']/,
    /from\s+["']@anthropic-ai/,
    /from\s+["']@google\/generative-ai["']/,
    /from\s+["']groq-sdk["']/,
    /from\s+["']together-ai["']/,
    /new\s+OpenAI\s*\(/,
    /new\s+Anthropic\s*\(/,
    /new\s+GoogleGenerativeAI\s*\(/,
    /fetch\(\s*["']https:\/\/api\.openai\.com/,
    /fetch\(\s*["']https:\/\/api\.anthropic\.com/,
    /fetch\(\s*["']https:\/\/generativelanguage\.googleapis\.com/,
    /fetch\(\s*["']https:\/\/api\.groq\.com/,
    /fetch\(\s*["']https:\/\/api\.together\.xyz/,
    /fetch\(\s*["']https:\/\/api\.perplexity\.ai/,
  ];

  const runtimeFiles = collectFiles(SRC_DIR);
  let llmImportFound = false;
  const violations: string[] = [];

  for (const file of runtimeFiles) {
    const content = fs.readFileSync(file, "utf-8");
    const lines = content.split("\n");
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      // Skip comments
      if (line.trim().startsWith("//") || line.trim().startsWith("*")) continue;
      for (const pattern of LLM_API_PATTERNS) {
        if (pattern.test(line)) {
          llmImportFound = true;
          const rel = path.relative(SRC_DIR, file);
          violations.push(`${rel}:${i + 1}: ${line.trim()}`);
        }
      }
    }
  }

  assert(!llmImportFound,
    violations.length > 0
      ? `No LLM imports/calls in runtime code — FOUND ${violations.length}: ${violations[0]}`
      : "No LLM imports/calls in runtime code"
  );
})();

// =============================================================================
// INVARIANT 2: AI Disclosure at Tour Start
// =============================================================================
// Violation surface: CredibilityIntro interface missing aiDisclaimer,
// formatCredibilityIntro not including aiDisclaimer, spoken-script.ts
// first-stop path not calling formatCredibilityIntro.

section("INVARIANT 2: AI Disclosure at Tour Start");

(() => {
  const credibilitySource = readSrcFile("lib/credibility.ts");

  // 2a: Interface has aiDisclaimer field
  assert(
    credibilitySource.includes("aiDisclaimer: string") ||
    credibilitySource.includes("aiDisclaimer:string"),
    "CredibilityIntro interface has aiDisclaimer field"
  );

  // 2b: formatCredibilityIntro includes aiDisclaimer in output
  const formatFn = credibilitySource.slice(
    credibilitySource.indexOf("export function formatCredibilityIntro")
  );
  assert(
    formatFn.includes("intro.aiDisclaimer") || formatFn.includes("aiDisclaimer"),
    "formatCredibilityIntro() includes aiDisclaimer in output"
  );

  // 2c: All three language tiers have the disclaimer
  for (const tier of ["api-verified", "curated", "general"]) {
    for (const lang of ["en", "es", "he"]) {
      // Check that aiDisclaimer is non-empty for each tier/lang combo
      // by verifying the key exists in the template block
      const tierBlock = credibilitySource.slice(
        credibilitySource.indexOf(`"${tier}"`)
      );
      assert(
        tierBlock.includes("aiDisclaimer:") || tierBlock.includes("aiDisclaimer :"),
        `aiDisclaimer present in ${tier} tier`
      );
      break; // Only need to check the tier once, not per lang
    }
  }

  // 2d: spoken-script.ts calls formatCredibilityIntro for first stop
  const spokenScript = readSrcFile("lib/spoken-script.ts");
  assert(
    spokenScript.includes("formatCredibilityIntro") &&
    spokenScript.includes("generateCredibilityIntro"),
    "spoken-script.ts calls credibility intro for first stop"
  );

  // 2e: The locked English disclaimer text is present
  const LOCKED_DISCLAIMER_FRAGMENT = "I'm an AI-assisted guide, not a museum employee";
  assert(
    credibilitySource.includes(LOCKED_DISCLAIMER_FRAGMENT),
    "Locked English AI disclaimer text is present verbatim"
  );
})();

// =============================================================================
// INVARIANT 3: Refuse Rather Than Guess
// =============================================================================
// Violation surface: Threshold constants changed, isSnapshotSufficient
// bypassed, MIN_STOPS lowered.

section("INVARIANT 3: Refuse Rather Than Guess");

(() => {
  // 3a: MIN_STOPS is 6
  const qualityGate = readSrcFile("lib/tour-quality-gate.ts");
  const minStopsMatch = qualityGate.match(/export\s+const\s+MIN_STOPS\s*=\s*(\d+)/);
  assert(
    minStopsMatch !== null && parseInt(minStopsMatch[1]) >= 6,
    `MIN_STOPS >= 6 (actual: ${minStopsMatch?.[1] ?? "NOT FOUND"})`
  );

  // 3b: MIN_SCRIPT_WORDS is 110
  const minWordsMatch = qualityGate.match(/export\s+const\s+MIN_SCRIPT_WORDS\s*=\s*(\d+)/);
  assert(
    minWordsMatch !== null && parseInt(minWordsMatch[1]) >= 110,
    `MIN_SCRIPT_WORDS >= 110 (actual: ${minWordsMatch?.[1] ?? "NOT FOUND"})`
  );

  // 3c: isSnapshotSufficient exists and checks gallery count
  const liveMuseumData = readSrcFile("lib/live-museum-data.ts");
  assert(
    liveMuseumData.includes("export function isSnapshotSufficient"),
    "isSnapshotSufficient() function exists and is exported"
  );
  assert(
    liveMuseumData.includes("availableGalleries.length === 0"),
    "isSnapshotSufficient() checks for zero galleries"
  );
  assert(
    liveMuseumData.includes("availableExhibitCount < minExhibits"),
    "isSnapshotSufficient() checks minimum exhibit count"
  );

  // 3d: assessMuseumCoverage exists
  assert(
    liveMuseumData.includes("export function assessMuseumCoverage"),
    "assessMuseumCoverage() function exists and is exported"
  );
})();

// =============================================================================
// INVARIANT 4: Provenance on Every Claim
// =============================================================================
// Violation surface: ai_inference reliability raised, LOW_CONFIDENCE_THRESHOLD
// raised, disclaimer logic removed.

section("INVARIANT 4: Provenance on Every Claim");

(() => {
  // 4a: ai_inference SOURCE_RELIABILITY is 25
  const confidence = readSrcFile("lib/provenance/confidence.ts");
  const aiInferenceMatch = confidence.match(/ai_inference:\s*(\d+)/);
  assert(
    aiInferenceMatch !== null && parseInt(aiInferenceMatch[1]) <= 25,
    `ai_inference SOURCE_RELIABILITY <= 25 (actual: ${aiInferenceMatch?.[1] ?? "NOT FOUND"})`
  );

  // 4b: LOW_CONFIDENCE_THRESHOLD is 0.6
  const spokenScript = readSrcFile("lib/spoken-script.ts");
  const thresholdMatch = spokenScript.match(/LOW_CONFIDENCE_THRESHOLD\s*=\s*([\d.]+)/);
  assert(
    thresholdMatch !== null && parseFloat(thresholdMatch[1]) <= 0.6,
    `LOW_CONFIDENCE_THRESHOLD <= 0.6 (actual: ${thresholdMatch?.[1] ?? "NOT FOUND"})`
  );

  // 4c: LOW_CONFIDENCE_DISCLAIMERS exist for all 3 languages
  for (const lang of ["en", "es", "he"]) {
    assert(
      spokenScript.includes(`LOW_CONFIDENCE_DISCLAIMERS`) &&
      spokenScript.includes(`${lang}:`),
      `LOW_CONFIDENCE_DISCLAIMERS exist for ${lang}`
    );
  }

  // 4d: Disclaimer is actually applied when confidence is low
  assert(
    spokenScript.includes("needsDisclaimer") &&
    spokenScript.includes("provenanceInfo.confidence < LOW_CONFIDENCE_THRESHOLD"),
    "Low-confidence disclaimer logic is active in spoken-script.ts"
  );
})();

// =============================================================================
// INVARIANT 5: No Impersonation of Institutional Authority
// =============================================================================
// Violation surface: Any template string containing banned phrases.
// Scans ALL .ts/.tsx files in src/.

section("INVARIANT 5: No Impersonation of Institutional Authority");

(() => {
  const BANNED_PHRASES = [
    /curators?\s+believe/i,
    /curators?\s+think/i,
    /curators?\s+consider/i,
    /the\s+museum\s+considers/i,
    /according\s+to\s+the\s+curators/i,
    /the\s+curators?\s+feel/i,
    /curators?\s+have\s+said/i,
    /curators?\s+agree/i,
  ];

  const allFiles = collectFiles(SRC_DIR);
  const violations: string[] = [];

  for (const file of allFiles) {
    const content = fs.readFileSync(file, "utf-8");
    const lines = content.split("\n");
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      // Skip comments and the BANNED phrases list itself
      if (line.trim().startsWith("//")) continue;
      if (line.trim().startsWith("*")) continue;
      // Skip lines that are defining the ban (in this test file or docs)
      if (line.includes("BANNED_PHRASES") || line.includes("banned")) continue;
      // Skip lines that say "MUST NOT" or "NEVER" (rule declarations)
      if (line.includes("MUST NOT") || line.includes("NEVER")) continue;

      for (const pattern of BANNED_PHRASES) {
        if (pattern.test(line)) {
          const rel = path.relative(SRC_DIR, file);
          violations.push(`${rel}:${i + 1}: ${line.trim().substring(0, 100)}`);
        }
      }
    }
  }

  assert(
    violations.length === 0,
    violations.length > 0
      ? `No banned impersonation phrases in templates — FOUND ${violations.length}: ${violations[0]}`
      : "No banned impersonation phrases in templates"
  );
})();

// =============================================================================
// INVARIANT 6: Narrative Arc Structure
// =============================================================================
// Violation surface: NarrativePhase type altered, phase assignment logic
// removed, tour themes missing centralQuestion/closingReflection.

section("INVARIANT 6: Narrative Arc Structure");

(() => {
  const narrativeBuilder = readSrcFile("lib/narrative-first-builder.ts");

  // 6a: NarrativePhase type has all four phases
  const phaseTypeMatch = narrativeBuilder.match(
    /export\s+type\s+NarrativePhase\s*=\s*([^;]+);/
  );
  const phaseType = phaseTypeMatch?.[1] ?? "";
  assert(
    phaseType.includes('"orientation"') &&
    phaseType.includes('"rising"') &&
    phaseType.includes('"climax"') &&
    phaseType.includes('"reflection"'),
    "NarrativePhase type has all 4 phases: orientation, rising, climax, reflection"
  );

  // 6b: TourTheme interface has centralQuestion and closingReflection
  assert(
    narrativeBuilder.includes("centralQuestion:") &&
    narrativeBuilder.includes("closingReflection:"),
    "TourTheme interface has centralQuestion and closingReflection"
  );

  // 6c: Phase order constant exists
  assert(
    narrativeBuilder.includes('"orientation", "rising", "climax", "reflection"') ||
    narrativeBuilder.includes("'orientation', 'rising', 'climax', 'reflection'"),
    "PHASE_ORDER constant has correct sequence"
  );

  // 6d: First stop is always orientation
  assert(
    narrativeBuilder.includes('if (index === 0) return "orientation"') ||
    narrativeBuilder.includes("if (index === 0) return 'orientation'"),
    "First stop is always assigned orientation phase"
  );
})();

// =============================================================================
// INVARIANT 7: Masterpiece Approach
// =============================================================================
// Violation surface: masterpiece-approach.ts removed or not called,
// MASTERPIECE_PROFILES emptied, narrative-first-builder.ts not invoking
// planMasterpieceApproaches.

section("INVARIANT 7: Masterpiece Approach");

(() => {
  // 7a: masterpiece-approach.ts exists
  const masterpiecePath = path.join(LIB_DIR, "masterpiece-approach.ts");
  assert(
    fs.existsSync(masterpiecePath),
    "masterpiece-approach.ts exists"
  );

  const masterpieceSource = fs.readFileSync(masterpiecePath, "utf-8");

  // 7b: MASTERPIECE_PROFILES has at least one entry
  assert(
    masterpieceSource.includes("MASTERPIECE_PROFILES") &&
    masterpieceSource.includes("titleMatches:"),
    "MASTERPIECE_PROFILES is defined with at least one profile"
  );

  // 7c: Functions are exported
  assert(
    masterpieceSource.includes("export function planMasterpieceApproaches") ||
    masterpieceSource.includes("export function applyMasterpieceApproaches"),
    "planMasterpieceApproaches/applyMasterpieceApproaches are exported"
  );

  // 7d: narrative-first-builder.ts imports and calls masterpiece functions
  const narrativeBuilder = readSrcFile("lib/narrative-first-builder.ts");
  assert(
    narrativeBuilder.includes("planMasterpieceApproaches") &&
    narrativeBuilder.includes("applyMasterpieceApproaches"),
    "narrative-first-builder.ts imports and calls masterpiece approach functions"
  );

  // 7e: Foreshadow and anticipation structures exist
  assert(
    masterpieceSource.includes("foreshadow") &&
    masterpieceSource.includes("anticipation") &&
    masterpieceSource.includes("climaxArrival"),
    "MasterpieceApproach has foreshadow, anticipation, and climaxArrival fields"
  );
})();

// =============================================================================
// INVARIANT 8: Scan Confidence Thresholds
// =============================================================================
// Violation surface: Constants lowered in scan/route.ts.

section("INVARIANT 8: Scan Confidence Thresholds");

(() => {
  const scanRoute = readSrcFile("app/api/scan/route.ts");

  // 8a: SCAN_MATCH_MIN_CONFIDENCE >= 0.5
  const minConfMatch = scanRoute.match(/SCAN_MATCH_MIN_CONFIDENCE\s*=\s*([\d.]+)/);
  assert(
    minConfMatch !== null && parseFloat(minConfMatch[1]) >= 0.5,
    `SCAN_MATCH_MIN_CONFIDENCE >= 0.5 (actual: ${minConfMatch?.[1] ?? "NOT FOUND"})`
  );

  // 8b: SCAN_AUTO_NARRATE_CONFIDENCE >= 0.8
  const autoNarrateMatch = scanRoute.match(/SCAN_AUTO_NARRATE_CONFIDENCE\s*=\s*([\d.]+)/);
  assert(
    autoNarrateMatch !== null && parseFloat(autoNarrateMatch[1]) >= 0.8,
    `SCAN_AUTO_NARRATE_CONFIDENCE >= 0.8 (actual: ${autoNarrateMatch?.[1] ?? "NOT FOUND"})`
  );
})();

// =============================================================================
// INVARIANT 9: Cultural Sensitivity Detection Fires
// =============================================================================
// Violation surface: detectSensitivityNeeds removed from cultural-sensitivity.ts,
// or not called in tour-content-generator.ts.

section("INVARIANT 9: Cultural Sensitivity Detection Fires");

(() => {
  const culturalSensitivity = readSrcFile("lib/cultural-sensitivity.ts");

  // 9a: detectSensitivityNeeds is exported
  assert(
    culturalSensitivity.includes("export function detectSensitivityNeeds") ||
    culturalSensitivity.includes("export { detectSensitivityNeeds") ||
    culturalSensitivity.includes("export {detectSensitivityNeeds"),
    "detectSensitivityNeeds() is exported from cultural-sensitivity.ts"
  );

  // 9b: It checks all required sensitivity categories
  const REQUIRED_FLAGS = [
    "needsSacredContext",
    "needsAcquisitionContext",
    "needsOriginAcknowledgment",
    "needsLivingCultureNote",
  ];
  for (const flag of REQUIRED_FLAGS) {
    assert(
      culturalSensitivity.includes(flag),
      `detectSensitivityNeeds outputs ${flag}`
    );
  }

  // 9c: tour-content-generator.ts imports and calls it
  const contentGen = readSrcFile("lib/tour-content-generator.ts");
  assert(
    contentGen.includes("detectSensitivityNeeds"),
    "tour-content-generator.ts imports and calls detectSensitivityNeeds"
  );
})();

// =============================================================================
// INVARIANT 10: Q&A Grounding Gate
// =============================================================================
// Violation surface: grounded-qa.ts removed, analyzeGroundingNeeds not called
// in Q&A route, chatbotPatterns blacklist removed.

section("INVARIANT 10: Q&A Grounding Gate");

(() => {
  const groundedQA = readSrcFile("lib/grounded-qa.ts");

  // 10a: analyzeGroundingNeeds exists and is exported
  assert(
    groundedQA.includes("analyzeGroundingNeeds") ||
    groundedQA.includes("export function generateGroundedAnswer"),
    "analyzeGroundingNeeds/generateGroundedAnswer exists in grounded-qa.ts"
  );

  // 10b: generateBeyondSourcesResponse exists for "beyond" classification
  assert(
    groundedQA.includes("generateBeyondSourcesResponse"),
    "generateBeyondSourcesResponse() exists for beyond-sources refusal"
  );

  // 10c: Q&A route imports grounded-qa
  const qaRoute = readSrcFile("app/api/qa/route.ts");
  assert(
    qaRoute.includes("generateGroundedAnswer") || qaRoute.includes("grounded-qa"),
    "Q&A route imports grounded-qa module"
  );

  // 10d: chatbotPatterns blacklist is active in live-guide-qa.ts
  const liveGuide = readSrcFile("lib/live-guide-qa.ts");
  assert(
    liveGuide.includes("chatbotPatterns"),
    "chatbotPatterns blacklist exists in live-guide-qa.ts"
  );

  // 10e: validateQAResponse is exported and used
  assert(
    liveGuide.includes("export function validateQAResponse"),
    "validateQAResponse() is exported from live-guide-qa.ts"
  );
  assert(
    qaRoute.includes("validateQAResponse"),
    "Q&A route uses validateQAResponse()"
  );
})();

// =============================================================================
// REGRESSION WATCHLIST — Verify 10 previously-fixed bugs haven't returned
// =============================================================================

section("REGRESSION WATCHLIST");

(() => {
  // R1: No "Curators believe" — covered by Invariant 5 above

  // R2: ai_inference <= 25 — covered by Invariant 4 above

  // R3: SCAN_MATCH_MIN_CONFIDENCE >= 0.5 — covered by Invariant 8 above

  // R4: SCAN_AUTO_NARRATE_CONFIDENCE >= 0.8 — covered by Invariant 8 above

  // R5: No {scholar} placeholder in audience TEMPLATE STRINGS (comments explaining
  // the removal are OK — only backtick/quote strings matter)
  const contentAdapter = readSrcFile("lib/audience/content-adapter.ts");
  const adapterLines = contentAdapter.split("\n");
  let scholarInTemplate = false;
  for (const line of adapterLines) {
    const trimmed = line.trim();
    // Skip comments
    if (trimmed.startsWith("//") || trimmed.startsWith("*")) continue;
    // Check only lines that contain template literals or string literals
    if ((trimmed.includes("`") || trimmed.includes('"') || trimmed.includes("'")) && trimmed.includes("{scholar}")) {
      scholarInTemplate = true;
      break;
    }
  }
  assert(
    !scholarInTemplate,
    "No {scholar} placeholder in audience template strings (comments OK)"
  );

  // R6: addBreathingCues does NOT have the early-return bug
  const spokenScript = readSrcFile("lib/spoken-script.ts");
  // The bug was: if (text.includes("...")) return text;
  // Extract the addBreathingCues function body
  const breathingFnStart = spokenScript.indexOf("function addBreathingCues");
  if (breathingFnStart > -1) {
    // Get a reasonable chunk after the function start
    const breathingFnSlice = spokenScript.slice(breathingFnStart, breathingFnStart + 500);
    const hasEarlyReturn = /if\s*\(\s*text\.includes\(\s*["']\.\.\.["']\s*\)\s*\)\s*return/.test(breathingFnSlice);
    assert(
      !hasEarlyReturn,
      "addBreathingCues() does NOT have early-return bug for '...' text"
    );
  } else {
    assert(false, "addBreathingCues() function found in spoken-script.ts");
  }

  // R7: aiDisclaimer exists — covered by Invariant 2

  // R8: No directional inference from section names
  // The old function was generateWalkingDirection that inferred left/right
  const scriptwriter = readSrcFile("lib/tour-scriptwriter.ts");
  const hasDirectionalInference = /section.*includes.*left|section.*includes.*right/i.test(scriptwriter);
  assert(
    !hasDirectionalInference,
    "No directional inference from section name strings in tour-scriptwriter.ts"
  );

  // R9: generateHumanStory uses hedging
  const contentGen = readSrcFile("lib/tour-content-generator.ts");
  // Check that the function exists and uses hedging language
  assert(
    contentGen.includes("generateHumanStory"),
    "generateHumanStory() exists in tour-content-generator.ts"
  );
  // Verify hedging language is present ANYWHERE in the file near human story
  // templates. The function and its template pools may span thousands of lines.
  // Search the entire file for hedging patterns in string literals.
  const hasHedging = /may have|might have|is said to|possibly|perhaps|likely/.test(contentGen);
  assert(
    hasHedging,
    "tour-content-generator.ts uses hedging language (may have, might have, etc.)"
  );

  // R10: No dismissive "skippable" language
  const SKIP_PATTERNS = [
    /feel\s+free\s+to\s+skip/i,
    /this\s+is\s+optional/i,
    /you\s+don't\s+have\s+to\s+(stop|listen|look)/i,
    /you\s+can\s+skip\s+this/i,
  ];
  const allFiles = collectFiles(SRC_DIR);
  let skipViolations: string[] = [];
  for (const file of allFiles) {
    const content = fs.readFileSync(file, "utf-8");
    const lines = content.split("\n");
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (line.trim().startsWith("//") || line.trim().startsWith("*")) continue;
      if (line.includes("SKIP_PATTERNS") || line.includes("skipViolations")) continue;
      for (const pattern of SKIP_PATTERNS) {
        if (pattern.test(line)) {
          skipViolations.push(`${path.relative(SRC_DIR, file)}:${i + 1}`);
        }
      }
    }
  }
  assert(
    skipViolations.length === 0,
    skipViolations.length > 0
      ? `No dismissive "skip" language in templates — FOUND ${skipViolations.length}: ${skipViolations[0]}`
      : 'No dismissive "skip" language in templates'
  );
})();

// =============================================================================
// PUBLIC CLAIMS LINT — Blocks prohibited coverage/accuracy/authority claims
// =============================================================================

(() => {
  section("PUBLIC CLAIMS LINT");

  // ── Files that contain public-facing text ──────────────────────────────────
  const PUBLIC_FACING_FILES = [
    "lib/copy-style.ts",       // METADATA (App Store, SEO)
    "lib/museum-profiles.ts",  // Museum descriptions
    "lib/museum-personality.ts", // Share text
  ];
  // Also scan non-src files
  const EXTRA_PUBLIC_FILES = [
    "public/manifest.json",
    "README.md",
    "AGENTS.md",
  ];

  // ── PROHIBITED patterns ────────────────────────────────────────────────────
  // Any match in a non-comment, non-test line is a Hard Fail.
  const PROHIBITED_PATTERNS: { pattern: RegExp; reason: string }[] = [
    // --- Coverage claims ---
    { pattern: /\b(?:works?\s+with|supports?)\s+(?:all|every|any)\s+museums?\b/i, reason: "Implies universal museum coverage" },
    { pattern: /\bmuseums?\s+worldwide\b/i, reason: "Implies global coverage" },
    { pattern: /\bglobal\s+coverage\b/i, reason: "Implies global coverage" },
    { pattern: /\b\d{3,}\+?\s+museums?\b/i, reason: "Numeric museum count claim" },
    { pattern: /\bcomprehensive\s+(?:museum\s+)?(?:coverage|support)\b/i, reason: "Implies completeness" },

    // --- Accuracy / certainty claims ---
    { pattern: /\bnever\s+hallucinate/i, reason: "Absolute accuracy guarantee" },
    { pattern: /\bno\s+hallucination/i, reason: "Absolute accuracy guarantee" },
    { pattern: /\bguaranteed?\s+(?:accurate|correct|reliable)\b/i, reason: "Absolute accuracy guarantee" },
    { pattern: /\b100\s*%\s*(?:accurate|correct|reliable)\b/i, reason: "Absolute accuracy guarantee" },
    { pattern: /\balways\s+(?:accurate|correct|right)\b/i, reason: "Absolute accuracy guarantee" },
    { pattern: /\bnever\s+(?:wrong|incorrect|inaccurate)\b/i, reason: "Absolute accuracy guarantee" },
    { pattern: /\bzero\s+(?:errors?|mistakes?|hallucinations?)\b/i, reason: "Absolute accuracy guarantee" },
    { pattern: /\berror[- ]?free\b/i, reason: "Absolute accuracy guarantee" },

    // --- Authority / endorsement claims ---
    { pattern: /\bofficial\s+(?:museum\s+)?partner/i, reason: "Implies institutional endorsement" },
    { pattern: /\bendorsed\s+by\b/i, reason: "Implies institutional endorsement" },
    { pattern: /\brecommended\s+by\s+(?:the\s+)?(?:museum|louvre|met|moma|smithsonian|british\s+museum)/i, reason: "Implies institutional endorsement" },
    { pattern: /\bmuseum[- ]?(?:approved|sanctioned|certified)\b/i, reason: "Implies institutional endorsement" },
    { pattern: /\btrusted\s+by\s+(?:museums?|institutions?|curators?)\b/i, reason: "Implies institutional endorsement" },
    { pattern: /\bused\s+by\s+(?:the\s+)?(?:louvre|met|moma|smithsonian|british\s+museum)/i, reason: "Names specific museum as user" },
  ];

  // ── Lines to skip (comments, imports, test infrastructure, disclaimers) ─────
  function isSkippable(line: string): boolean {
    const trimmed = line.trim();
    if (
      trimmed.startsWith("//") ||
      trimmed.startsWith("*") ||
      trimmed.startsWith("/*") ||
      trimmed.startsWith("import ") ||
      trimmed.startsWith("import{") ||
      trimmed.includes("PROHIBITED_PATTERNS") ||
      trimmed.includes("prohibitedViolations") ||
      trimmed.includes("reason:")
    ) return true;
    // Lines that disclaim or negate coverage are safe (e.g. "We cannot guarantee... for every museum")
    const lower = trimmed.toLowerCase();
    if (/\bcannot\b|\bcan't\b|\bdon't\b|\bdo not\b|\bnot guarantee\b|\bnot claim\b/.test(lower)) return true;
    return false;
  }

  let prohibitedViolations: string[] = [];

  // Scan src/ public-facing files
  for (const relPath of PUBLIC_FACING_FILES) {
    const fullPath = path.join(SRC_DIR, relPath);
    if (!fs.existsSync(fullPath)) continue;
    const content = fs.readFileSync(fullPath, "utf-8");
    const lines = content.split("\n");
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (isSkippable(line)) continue;
      for (const { pattern, reason } of PROHIBITED_PATTERNS) {
        if (pattern.test(line)) {
          prohibitedViolations.push(`${relPath}:${i + 1} — ${reason} — "${line.trim().slice(0, 80)}"`);
        }
      }
    }
  }

  // Scan non-src public files
  for (const relPath of EXTRA_PUBLIC_FILES) {
    const fullPath = path.resolve(__dirname, "..", relPath);
    if (!fs.existsSync(fullPath)) continue;
    const content = fs.readFileSync(fullPath, "utf-8");
    const lines = content.split("\n");
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (isSkippable(line)) continue;
      for (const { pattern, reason } of PROHIBITED_PATTERNS) {
        if (pattern.test(line)) {
          prohibitedViolations.push(`${relPath}:${i + 1} — ${reason} — "${line.trim().slice(0, 80)}"`);
        }
      }
    }
  }

  if (prohibitedViolations.length > 0) {
    for (const v of prohibitedViolations) {
      console.error(`  \x1b[31m  ⛔ ${v}\x1b[0m`);
    }
  }
  assert(
    prohibitedViolations.length === 0,
    prohibitedViolations.length > 0
      ? `No prohibited coverage/accuracy/authority claims in public text — FOUND ${prohibitedViolations.length}`
      : "No prohibited coverage/accuracy/authority claims in public text"
  );

  // Verify METADATA in copy-style.ts exists and uses approved language
  const copyStyle = readSrcFile("lib/copy-style.ts");
  assert(
    copyStyle.includes("METADATA") && copyStyle.includes("longDescription"),
    "METADATA with longDescription exists in copy-style.ts"
  );

  // Verify the METADATA does NOT contain any museum-count claim
  const metadataMatch = copyStyle.match(/export\s+const\s+METADATA\s*=\s*\{[\s\S]*?\n\};/);
  if (metadataMatch) {
    const metadataBlock = metadataMatch[0];
    const hasCountClaim = /\d{2,}\+?\s+museums?/i.test(metadataBlock);
    assert(!hasCountClaim, "METADATA contains no numeric museum count claim");

    // Verify "select museums" or similarly qualified language is present
    const hasQualifiedCoverage = /select\s+museums?|supported?\s+museums?|available\s+museums?/i.test(metadataBlock);
    assert(hasQualifiedCoverage, "METADATA uses qualified coverage language (e.g. 'select museums')");
  } else {
    assert(false, "Could not extract METADATA block from copy-style.ts");
    assert(false, "METADATA coverage language check (block not found)");
  }
})();

// =============================================================================
// SUMMARY
// =============================================================================

console.log("\n" + "=".repeat(70));
console.log(`\x1b[1mINVARIANT ENFORCEMENT RESULTS\x1b[0m`);
console.log(`  Passed: ${passCount}`);
console.log(`  Failed: ${failCount}`);
if (failures.length > 0) {
  console.log(`\n\x1b[31mFAILURES:\x1b[0m`);
  failures.forEach((f) => console.log(`  - ${f}`));
}
console.log("=".repeat(70));

if (failCount > 0) {
  console.error(`\n\x1b[31m❌ BUILD BLOCKED: ${failCount} invariant violation(s)\x1b[0m`);
  process.exit(1);
} else {
  console.log(`\n\x1b[32m✅ All invariants enforced. Ship it.\x1b[0m`);
  process.exit(0);
}
