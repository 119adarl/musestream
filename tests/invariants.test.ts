/**
 * =============================================================================
 * INVARIANT ENFORCEMENT TEST SUITE (Vitest)
 * =============================================================================
 *
 * Compile-time and static-analysis tests for all 10 locked invariants from
 * SYSTEM_FREEZE_AND_SHIP_READINESS.md. These run as part of the build gate.
 * A single failure BLOCKS the build.
 *
 * Run: npm test -- tests/invariants.test.ts
 * =============================================================================
 */

import { describe, it, expect } from "vitest";
import * as fs from "fs";
import * as path from "path";

// =============================================================================
// HELPERS
// =============================================================================

const SRC_DIR = path.resolve(__dirname, "../src");
const LIB_DIR = path.join(SRC_DIR, "lib");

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

describe("INVARIANT 1: No LLM at Runtime", () => {
  it("no LLM imports/calls in runtime code", () => {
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
    const violations: string[] = [];

    for (const file of runtimeFiles) {
      const content = fs.readFileSync(file, "utf-8");
      const lines = content.split("\n");
      for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        if (line.trim().startsWith("//") || line.trim().startsWith("*")) continue;
        for (const pattern of LLM_API_PATTERNS) {
          if (pattern.test(line)) {
            violations.push(`${path.relative(SRC_DIR, file)}:${i + 1}: ${line.trim()}`);
          }
        }
      }
    }

    expect(violations, `LLM imports found: ${violations[0] ?? ""}`).toEqual([]);
  });
});

// =============================================================================
// INVARIANT 2: AI Disclosure at Tour Start
// =============================================================================

describe("INVARIANT 2: AI Disclosure at Tour Start", () => {
  it("CredibilityIntro interface has aiDisclaimer field", () => {
    const credibilitySource = readSrcFile("lib/credibility.ts");
    expect(
      credibilitySource.includes("aiDisclaimer: string") ||
        credibilitySource.includes("aiDisclaimer:string"),
    ).toBe(true);
  });

  it("formatCredibilityIntro includes aiDisclaimer in output", () => {
    const credibilitySource = readSrcFile("lib/credibility.ts");
    const formatFn = credibilitySource.slice(
      credibilitySource.indexOf("export function formatCredibilityIntro"),
    );
    expect(
      formatFn.includes("intro.aiDisclaimer") || formatFn.includes("aiDisclaimer"),
    ).toBe(true);
  });

  it.each(["api-verified", "curated", "general"])(
    "aiDisclaimer present in %s tier",
    (tier) => {
      const credibilitySource = readSrcFile("lib/credibility.ts");
      const tierBlock = credibilitySource.slice(
        credibilitySource.indexOf(`"${tier}"`),
      );
      expect(
        tierBlock.includes("aiDisclaimer:") || tierBlock.includes("aiDisclaimer :"),
      ).toBe(true);
    },
  );

  it("spoken-script.ts calls credibility intro for first stop", () => {
    const spokenScript = readSrcFile("lib/spoken-script.ts");
    expect(spokenScript.includes("formatCredibilityIntro")).toBe(true);
    expect(spokenScript.includes("generateCredibilityIntro")).toBe(true);
  });

  it("locked English AI disclaimer text is present verbatim", () => {
    const credibilitySource = readSrcFile("lib/credibility.ts");
    expect(
      credibilitySource.includes(
        "I'm an AI-assisted guide, not a museum employee",
      ),
    ).toBe(true);
  });
});

// =============================================================================
// INVARIANT 3: Refuse Rather Than Guess
// =============================================================================

describe("INVARIANT 3: Refuse Rather Than Guess", () => {
  it("MIN_STOPS >= 6", () => {
    const thresholds = readSrcFile("lib/tour-readiness-thresholds.ts");
    const match = thresholds.match(/export\s+const\s+MIN_STOPS\s*=\s*(\d+)/);
    expect(match).not.toBeNull();
    expect(parseInt(match![1])).toBeGreaterThanOrEqual(6);
  });

  it("MIN_SCRIPT_WORDS >= 110", () => {
    const thresholds = readSrcFile("lib/tour-readiness-thresholds.ts");
    const match = thresholds.match(/export\s+const\s+MIN_SCRIPT_WORDS\s*=\s*(\d+)/);
    expect(match).not.toBeNull();
    expect(parseInt(match![1])).toBeGreaterThanOrEqual(110);
  });

  it("isSnapshotSufficient exists and checks gallery count", () => {
    const liveMuseumData = readSrcFile("lib/live-museum-data.ts");
    expect(liveMuseumData).toContain("export function isSnapshotSufficient");
    expect(liveMuseumData).toContain("availableGalleries.length < MIN_GALLERIES_SNAPSHOT");
    expect(liveMuseumData).toContain("availableExhibitCount < minExhibits");
  });

  it("assessMuseumCoverage exists", () => {
    const liveMuseumData = readSrcFile("lib/live-museum-data.ts");
    expect(
      liveMuseumData.includes("export function assessMuseumCoverage") ||
        liveMuseumData.includes("export async function assessMuseumCoverage"),
    ).toBe(true);
  });
});

// =============================================================================
// INVARIANT 4: Provenance on Every Claim
// =============================================================================

describe("INVARIANT 4: Provenance on Every Claim", () => {
  it("ai_inference SOURCE_RELIABILITY <= 25", () => {
    const confidence = readSrcFile("lib/provenance/confidence.ts");
    const match = confidence.match(/ai_inference:\s*(\d+)/);
    expect(match).not.toBeNull();
    expect(parseInt(match![1])).toBeLessThanOrEqual(25);
  });

  it("LOW_CONFIDENCE_THRESHOLD <= 0.6", () => {
    const spokenScript = readSrcFile("lib/spoken-script.ts");
    const match = spokenScript.match(/LOW_CONFIDENCE_THRESHOLD\s*=\s*([\d.]+)/);
    expect(match).not.toBeNull();
    expect(parseFloat(match![1])).toBeLessThanOrEqual(0.6);
  });

  it.each(["en", "es", "he"])(
    "LOW_CONFIDENCE_DISCLAIMERS exist for %s",
    (lang) => {
      const spokenScript = readSrcFile("lib/spoken-script.ts");
      expect(spokenScript).toContain("LOW_CONFIDENCE_DISCLAIMERS");
      expect(spokenScript).toContain(`${lang}:`);
    },
  );

  it("low-confidence disclaimer logic is active", () => {
    const spokenScript = readSrcFile("lib/spoken-script.ts");
    expect(spokenScript).toContain("needsDisclaimer");
    expect(spokenScript).toContain(
      "provenanceInfo.confidence < LOW_CONFIDENCE_THRESHOLD",
    );
  });
});

// =============================================================================
// INVARIANT 5: No Impersonation of Institutional Authority
// =============================================================================

describe("INVARIANT 5: No Impersonation of Institutional Authority", () => {
  it("no banned impersonation phrases in templates", () => {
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
        if (line.trim().startsWith("//")) continue;
        if (line.trim().startsWith("*")) continue;
        if (line.includes("BANNED_PHRASES") || line.includes("banned")) continue;
        if (line.includes("MUST NOT") || line.includes("NEVER")) continue;
        // Skip lines that define regex replacement rules (e.g., { pattern: /Curators believe/ })
        if (line.includes("pattern:") && line.includes("replacement:")) continue;

        for (const pattern of BANNED_PHRASES) {
          if (pattern.test(line)) {
            violations.push(`${path.relative(SRC_DIR, file)}:${i + 1}: ${line.trim().substring(0, 100)}`);
          }
        }
      }
    }

    expect(violations, `Banned phrases found: ${violations[0] ?? ""}`).toEqual([]);
  });
});

// =============================================================================
// INVARIANT 6: Narrative Arc Structure
// =============================================================================

describe("INVARIANT 6: Narrative Arc Structure", () => {
  it("NarrativePhase type has all 4 phases", () => {
    const narrativeBuilder = readSrcFile("lib/narrative-first-builder.ts");
    const match = narrativeBuilder.match(
      /export\s+type\s+NarrativePhase\s*=\s*([^;]+);/,
    );
    expect(match).not.toBeNull();
    const phaseType = match![1];
    expect(phaseType).toContain('"orientation"');
    expect(phaseType).toContain('"rising"');
    expect(phaseType).toContain('"climax"');
    expect(phaseType).toContain('"reflection"');
  });

  it("TourTheme interface has centralQuestion and closingReflection", () => {
    const narrativeBuilder = readSrcFile("lib/narrative-first-builder.ts");
    expect(narrativeBuilder).toContain("centralQuestion:");
    expect(narrativeBuilder).toContain("closingReflection:");
  });

  it("PHASE_ORDER constant has correct sequence", () => {
    const narrativeBuilder = readSrcFile("lib/narrative-first-builder.ts");
    expect(
      narrativeBuilder.includes('"orientation", "rising", "climax", "reflection"') ||
        narrativeBuilder.includes("'orientation', 'rising', 'climax', 'reflection'"),
    ).toBe(true);
  });

  it("first stop is always assigned orientation phase", () => {
    const narrativeBuilder = readSrcFile("lib/narrative-first-builder.ts");
    expect(
      narrativeBuilder.includes('if (index === 0) return "orientation"') ||
        narrativeBuilder.includes("if (index === 0) return 'orientation'"),
    ).toBe(true);
  });
});

// =============================================================================
// INVARIANT 7: Masterpiece Approach
// =============================================================================

describe("INVARIANT 7: Masterpiece Approach", () => {
  it("masterpiece-approach.ts exists", () => {
    expect(fs.existsSync(path.join(LIB_DIR, "masterpiece-approach.ts"))).toBe(true);
  });

  it("MASTERPIECE_PROFILES is defined with at least one profile", () => {
    const src = fs.readFileSync(path.join(LIB_DIR, "masterpiece-approach.ts"), "utf-8");
    expect(src).toContain("MASTERPIECE_PROFILES");
    expect(src).toContain("titleMatches:");
  });

  it("planMasterpieceApproaches or applyMasterpieceApproaches are exported", () => {
    const src = fs.readFileSync(path.join(LIB_DIR, "masterpiece-approach.ts"), "utf-8");
    expect(
      src.includes("export function planMasterpieceApproaches") ||
        src.includes("export function applyMasterpieceApproaches"),
    ).toBe(true);
  });

  it("narrative-first-builder.ts imports and calls masterpiece functions", () => {
    const narrativeBuilder = readSrcFile("lib/narrative-first-builder.ts");
    expect(narrativeBuilder).toContain("planMasterpieceApproaches");
    expect(narrativeBuilder).toContain("applyMasterpieceApproaches");
  });

  it("MasterpieceApproach has foreshadow, anticipation, and climaxArrival", () => {
    const src = fs.readFileSync(path.join(LIB_DIR, "masterpiece-approach.ts"), "utf-8");
    expect(src).toContain("foreshadow");
    expect(src).toContain("anticipation");
    expect(src).toContain("climaxArrival");
  });
});

// =============================================================================
// INVARIANT 8: Scan Confidence Thresholds
// =============================================================================

describe("INVARIANT 8: Scan Confidence Thresholds", () => {
  it("SCAN_MATCH_MIN_CONFIDENCE >= 0.5", () => {
    const scanRoute = readSrcFile("app/api/scan/route.ts");
    const match = scanRoute.match(/SCAN_MATCH_MIN_CONFIDENCE\s*=\s*([\d.]+)/);
    expect(match).not.toBeNull();
    expect(parseFloat(match![1])).toBeGreaterThanOrEqual(0.5);
  });

  it("SCAN_AUTO_NARRATE_CONFIDENCE >= 0.8", () => {
    const scanRoute = readSrcFile("app/api/scan/route.ts");
    const match = scanRoute.match(/SCAN_AUTO_NARRATE_CONFIDENCE\s*=\s*([\d.]+)/);
    expect(match).not.toBeNull();
    expect(parseFloat(match![1])).toBeGreaterThanOrEqual(0.8);
  });
});

// =============================================================================
// INVARIANT 9: Cultural Sensitivity Detection Fires
// =============================================================================

describe("INVARIANT 9: Cultural Sensitivity Detection Fires", () => {
  it("detectSensitivityNeeds is exported", () => {
    const src = readSrcFile("lib/cultural-sensitivity.ts");
    expect(
      src.includes("export function detectSensitivityNeeds") ||
        src.includes("export { detectSensitivityNeeds") ||
        src.includes("export {detectSensitivityNeeds"),
    ).toBe(true);
  });

  it.each([
    "needsSacredContext",
    "needsAcquisitionContext",
    "needsOriginAcknowledgment",
    "needsLivingCultureNote",
  ])("detectSensitivityNeeds outputs %s", (flag) => {
    const src = readSrcFile("lib/cultural-sensitivity.ts");
    expect(src).toContain(flag);
  });

  it("tour-content-generator calls detectSensitivityNeeds", () => {
    // tour-content-generator.ts is a barrel re-export; actual code in content/
    const contentNarration = readSrcFile("lib/content/content-narration.ts");
    expect(contentNarration).toContain("detectSensitivityNeeds");
  });
});

// =============================================================================
// INVARIANT 10: Q&A Grounding Gate
// =============================================================================

describe("INVARIANT 10: Q&A Grounding Gate", () => {
  it("grounded-qa.ts has analyzeGroundingNeeds or generateGroundedAnswer", () => {
    const src = readSrcFile("lib/grounded-qa.ts");
    expect(
      src.includes("analyzeGroundingNeeds") ||
        src.includes("export function generateGroundedAnswer"),
    ).toBe(true);
  });

  it("generateBeyondSourcesResponse exists", () => {
    const src = readSrcFile("lib/grounded-qa.ts");
    expect(src).toContain("generateBeyondSourcesResponse");
  });

  it("Q&A route imports grounded-qa", () => {
    const qaRoute = readSrcFile("app/api/qa/route.ts");
    expect(
      qaRoute.includes("generateGroundedAnswer") || qaRoute.includes("grounded-qa"),
    ).toBe(true);
  });

  it("chatbotPatterns blacklist is active in live-guide-qa.ts", () => {
    const liveGuide = readSrcFile("lib/live-guide-qa.ts");
    expect(liveGuide).toContain("chatbotPatterns");
  });

  it("validateQAResponse is exported and used", () => {
    const liveGuide = readSrcFile("lib/live-guide-qa.ts");
    expect(liveGuide).toContain("export function validateQAResponse");

    const qaRoute = readSrcFile("app/api/qa/route.ts");
    expect(qaRoute).toContain("validateQAResponse");
  });
});

// =============================================================================
// REGRESSION WATCHLIST
// =============================================================================

describe("Regression Watchlist (static)", () => {
  it("no {scholar} placeholder in audience template strings", () => {
    const contentAdapter = readSrcFile("lib/audience/content-adapter.ts");
    const lines = contentAdapter.split("\n");
    let found = false;
    for (const line of lines) {
      const trimmed = line.trim();
      if (trimmed.startsWith("//") || trimmed.startsWith("*")) continue;
      if (
        (trimmed.includes("`") || trimmed.includes('"') || trimmed.includes("'")) &&
        trimmed.includes("{scholar}")
      ) {
        found = true;
        break;
      }
    }
    expect(found).toBe(false);
  });

  it("addBreathingCues does NOT have early-return bug", () => {
    const spokenScript = readSrcFile("lib/spoken-script.ts");
    const fnStart = spokenScript.indexOf("function addBreathingCues");
    expect(fnStart).toBeGreaterThan(-1);

    const fnSlice = spokenScript.slice(fnStart, fnStart + 500);
    const hasEarlyReturn =
      /if\s*\(\s*text\.includes\(\s*["']\.\.\.["']\s*\)\s*\)\s*return/.test(fnSlice);
    expect(hasEarlyReturn).toBe(false);
  });

  it("no directional inference from section names in tour-scriptwriter.ts", () => {
    const scriptwriter = readSrcFile("lib/tour-scriptwriter.ts");
    const hasDirectionalInference =
      /section.*includes.*left|section.*includes.*right/i.test(scriptwriter);
    expect(hasDirectionalInference).toBe(false);
  });

  it("generateHumanStory uses hedging language", () => {
    // tour-content-generator.ts is a barrel re-export; actual code in content/
    const contentNarration = readSrcFile("lib/content/content-narration.ts");
    expect(contentNarration).toContain("generateHumanStory");
    expect(/may have|might have|is said to|possibly|perhaps|likely/.test(contentNarration)).toBe(true);
  });

  it('no dismissive "skip" language in templates', () => {
    const SKIP_PATTERNS = [
      /feel\s+free\s+to\s+skip/i,
      /this\s+is\s+optional/i,
      /you\s+don't\s+have\s+to\s+(stop|listen|look)/i,
      /you\s+can\s+skip\s+this/i,
    ];

    const allFiles = collectFiles(SRC_DIR);
    const violations: string[] = [];
    for (const file of allFiles) {
      const content = fs.readFileSync(file, "utf-8");
      const lines = content.split("\n");
      for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        if (line.trim().startsWith("//") || line.trim().startsWith("*")) continue;
        if (line.includes("SKIP_PATTERNS") || line.includes("skipViolations")) continue;
        for (const pattern of SKIP_PATTERNS) {
          if (pattern.test(line)) {
            violations.push(`${path.relative(SRC_DIR, file)}:${i + 1}`);
          }
        }
      }
    }

    expect(violations, `Skip language found: ${violations[0] ?? ""}`).toEqual([]);
  });
});

// =============================================================================
// PUBLIC CLAIMS LINT
// =============================================================================

describe("Public Claims Lint", () => {
  const PROHIBITED_PATTERNS: { pattern: RegExp; reason: string }[] = [
    { pattern: /\b(?:works?\s+with|supports?)\s+(?:all|every|any)\s+museums?\b/i, reason: "Implies universal coverage" },
    { pattern: /\bmuseums?\s+worldwide\b/i, reason: "Implies global coverage" },
    { pattern: /\bglobal\s+coverage\b/i, reason: "Implies global coverage" },
    { pattern: /\b\d{3,}\+?\s+museums?\b/i, reason: "Numeric museum count claim" },
    { pattern: /\bnever\s+hallucinate/i, reason: "Absolute accuracy guarantee" },
    { pattern: /\bno\s+hallucination/i, reason: "Absolute accuracy guarantee" },
    { pattern: /\bguaranteed?\s+(?:accurate|correct|reliable)\b/i, reason: "Absolute accuracy guarantee" },
    { pattern: /\b100\s*%\s*(?:accurate|correct|reliable)\b/i, reason: "Absolute accuracy guarantee" },
    { pattern: /\bofficial\s+(?:museum\s+)?partner/i, reason: "Implies institutional endorsement" },
    { pattern: /\bendorsed\s+by\b/i, reason: "Implies institutional endorsement" },
    { pattern: /\bmuseum[- ]?(?:approved|sanctioned|certified)\b/i, reason: "Implies institutional endorsement" },
  ];

  function isSkippable(line: string): boolean {
    const trimmed = line.trim();
    if (
      trimmed.startsWith("//") || trimmed.startsWith("*") || trimmed.startsWith("/*") ||
      trimmed.startsWith("import ") || trimmed.startsWith("import{") ||
      trimmed.includes("PROHIBITED_PATTERNS") || trimmed.includes("prohibitedViolations") ||
      trimmed.includes("reason:")
    ) return true;
    const lower = trimmed.toLowerCase();
    if (/\bcannot\b|\bcan't\b|\bdon't\b|\bdo not\b|\bnot guarantee\b|\bnot claim\b/.test(lower)) return true;
    return false;
  }

  it("no prohibited claims in public-facing source files", () => {
    const PUBLIC_FACING_FILES = [
      "lib/copy-style.ts",
      "lib/museum-profiles.ts",
      "lib/museum-personality.ts",
    ];

    const violations: string[] = [];

    for (const relPath of PUBLIC_FACING_FILES) {
      const fullPath = path.join(SRC_DIR, relPath);
      if (!fs.existsSync(fullPath)) continue;
      const content = fs.readFileSync(fullPath, "utf-8");
      const lines = content.split("\n");
      for (let i = 0; i < lines.length; i++) {
        if (isSkippable(lines[i])) continue;
        for (const { pattern, reason } of PROHIBITED_PATTERNS) {
          if (pattern.test(lines[i])) {
            violations.push(`${relPath}:${i + 1} — ${reason}`);
          }
        }
      }
    }

    expect(violations, `Prohibited claims: ${violations[0] ?? ""}`).toEqual([]);
  });

  it("no prohibited claims in non-src public files", () => {
    const EXTRA_PUBLIC_FILES = ["public/manifest.json", "README.md", "AGENTS.md"];
    const violations: string[] = [];

    for (const relPath of EXTRA_PUBLIC_FILES) {
      const fullPath = path.resolve(__dirname, "..", relPath);
      if (!fs.existsSync(fullPath)) continue;
      const content = fs.readFileSync(fullPath, "utf-8");
      const lines = content.split("\n");
      for (let i = 0; i < lines.length; i++) {
        if (isSkippable(lines[i])) continue;
        for (const { pattern, reason } of PROHIBITED_PATTERNS) {
          if (pattern.test(lines[i])) {
            violations.push(`${relPath}:${i + 1} — ${reason}`);
          }
        }
      }
    }

    expect(violations, `Prohibited claims: ${violations[0] ?? ""}`).toEqual([]);
  });

  it("METADATA uses qualified coverage language", () => {
    const copyStyle = readSrcFile("lib/copy-style.ts");
    expect(copyStyle).toContain("METADATA");
    expect(copyStyle).toContain("longDescription");

    const metadataMatch = copyStyle.match(/export\s+const\s+METADATA\s*=\s*\{[\s\S]*?\n\};/);
    expect(metadataMatch).not.toBeNull();

    const metadataBlock = metadataMatch![0];
    const hasCountClaim = /\d{2,}\+?\s+museums?/i.test(metadataBlock);
    expect(hasCountClaim).toBe(false);

    const hasQualifiedCoverage = /select\s+museums?|supported?\s+museums?|available\s+museums?/i.test(metadataBlock);
    expect(hasQualifiedCoverage).toBe(true);
  });
});
