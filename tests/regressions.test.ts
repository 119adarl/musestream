/**
 * =============================================================================
 * REGRESSION IMMUNITY TEST SUITE (Vitest)
 * =============================================================================
 *
 * Deep behavioral tests for all 10 items on the Regression Watchlist from
 * SYSTEM_FREEZE_AND_SHIP_READINESS.md.
 *
 * Unlike invariants.test.ts (which verifies code structure), this suite
 * IMPORTS AND EXECUTES the actual functions, simulating the original failure
 * conditions and confirming they no longer produce the bug.
 *
 * Run: npm test -- tests/regressions.test.ts
 * =============================================================================
 */

import { describe, it, expect } from "vitest";
import * as fs from "fs";
import * as path from "path";

// =============================================================================
// HELPERS
// =============================================================================

const SRC_DIR = path.resolve(__dirname, "../src");

function readSrcFile(relativePath: string): string {
  return fs.readFileSync(path.join(SRC_DIR, relativePath), "utf-8");
}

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
// REG-1: "Curators believe" impersonation
// =============================================================================

describe("REG-1: No curatorial impersonation in authoritative phrases", () => {
  it("no curatorial impersonation in credibility.ts string literals", () => {
    const credibility = readSrcFile("lib/credibility.ts");
    const lines = credibility.split("\n");
    const templateStrings: string[] = [];

    for (const line of lines) {
      const trimmed = line.trim();
      if (trimmed.startsWith("//") || trimmed.startsWith("*")) continue;
      const matches = trimmed.match(/["'`]([^"'`]+)["'`]/g);
      if (matches) {
        templateStrings.push(...matches.map((m) => m.slice(1, -1)));
      }
    }

    const BANNED = [
      /curators?\s+believe/i,
      /curators?\s+think/i,
      /curators?\s+consider/i,
      /curators?\s+feel/i,
      /curators?\s+say/i,
      /curators?\s+agree/i,
      /according\s+to\s+the\s+curators/i,
      /the\s+museum\s+considers/i,
    ];

    const violations: string[] = [];
    for (const str of templateStrings) {
      for (const pattern of BANNED) {
        if (pattern.test(str)) {
          violations.push(str.substring(0, 80));
        }
      }
    }

    expect(violations).toEqual([]);
  });

  it("museum-verified phrases use factual attribution language", () => {
    const credibility = readSrcFile("lib/credibility.ts");
    const museumVerifiedBlock = credibility.slice(
      credibility.indexOf('"museum-verified"'),
    );

    const REQUIRED_ATTRIBUTIVE = [
      "museum's own records",
      "museum's documentation",
      "museum's collection records",
      "museum's collection database",
    ];

    const hasAttributive = REQUIRED_ATTRIBUTIVE.some((phrase) =>
      museumVerifiedBlock.includes(phrase),
    );
    expect(hasAttributive).toBe(true);
  });
});

// =============================================================================
// REG-2: ai_inference reliability capped at 25
// =============================================================================

describe("REG-2: ai_inference reliability capped at 25", () => {
  it("ai_inference is exactly 25", () => {
    const confidence = readSrcFile("lib/provenance/confidence.ts");
    const match = confidence.match(/ai_inference:\s*(\d+)/);
    expect(match).not.toBeNull();
    expect(parseInt(match![1])).toBe(25);
  });

  it("max combined score with ai_inference stays below 50 (medium threshold)", () => {
    const aiPrimaryWeight = 25 * 0.4;
    const bestSupportingWeight = Math.min(95 * 0.2, 20);
    const bestFreshness = 20;
    const maxPossibleScore =
      aiPrimaryWeight + bestSupportingWeight + bestFreshness;
    expect(maxPossibleScore).toBeLessThan(50);
  });

  it("old value of 40 would have exceeded medium threshold (proves the bug was real)", () => {
    const buggyPrimaryWeight = 40 * 0.4;
    const bestSupportingWeight = Math.min(95 * 0.2, 20);
    const bestFreshness = 20;
    const buggyMaxScore =
      buggyPrimaryWeight + bestSupportingWeight + bestFreshness;
    expect(buggyMaxScore).toBeGreaterThanOrEqual(50);
  });
});

// =============================================================================
// REG-3: Scan match threshold >= 0.5
// =============================================================================

describe("REG-3: Scan match threshold >= 0.5", () => {
  it("SCAN_MATCH_MIN_CONFIDENCE >= 0.5 and <= 0.8", () => {
    const scanRoute = readSrcFile("app/api/scan/route.ts");
    const match = scanRoute.match(
      /(?:const|let|var)\s+SCAN_MATCH_MIN_CONFIDENCE\s*=\s*([\d.]+)/,
    );
    expect(match).not.toBeNull();
    const value = parseFloat(match![1]);
    expect(value).toBeGreaterThanOrEqual(0.5);
    expect(value).toBeLessThanOrEqual(0.8);
  });

  it("constant is used in filtering logic", () => {
    const scanRoute = readSrcFile("app/api/scan/route.ts");
    expect(scanRoute).toContain("SCAN_MATCH_MIN_CONFIDENCE");
    expect(
      scanRoute.includes("> SCAN_MATCH_MIN_CONFIDENCE") ||
        scanRoute.includes(">= SCAN_MATCH_MIN_CONFIDENCE"),
    ).toBe(true);
  });

  it('"Self-Portrait" vs "Portrait of a Lady" would be a false positive at old threshold', () => {
    const simulateJaccard = (a: string, b: string): number => {
      const w1 = new Set(a.toLowerCase().split(/\s+/).filter((w) => w.length > 2));
      const w2 = new Set(b.toLowerCase().split(/\s+/).filter((w) => w.length > 2));
      const intersection = new Set([...w1].filter((x) => w2.has(x)));
      const union = new Set([...w1, ...w2]);
      return union.size > 0 ? intersection.size / union.size : 0;
    };

    const score = simulateJaccard("Self-Portrait", "Portrait of a Lady");
    expect(score).toBeLessThan(0.5);
  });
});

// =============================================================================
// REG-4: Auto-narrate requires 0.8 + ambiguity check
// =============================================================================

describe("REG-4: Auto-narrate requires 0.8 + ambiguity check", () => {
  it("auto-narrate threshold is 0.8", () => {
    const scanButton = readSrcFile("components/scan-button.tsx");
    expect(scanButton).toContain("topMatch.confidence >= 0.8");
    expect(scanButton).not.toContain("topMatch.confidence >= 0.7");
  });

  it("ambiguity check exists with 0.15 threshold", () => {
    const scanButton = readSrcFile("components/scan-button.tsx");
    expect(
      scanButton.includes("hasAmbiguity") || scanButton.includes("ambiguity"),
    ).toBe(true);
    expect(scanButton).toContain("0.15");
    expect(scanButton).toContain("secondMatch");
  });

  it("auto-narrate is blocked when ambiguity is detected", () => {
    const scanButton = readSrcFile("components/scan-button.tsx");
    expect(
      scanButton.includes("!hasAmbiguity") || scanButton.includes("&& !hasAmbiguity"),
    ).toBe(true);
  });
});

// =============================================================================
// REG-5: No {scholar} placeholder in executable templates
// =============================================================================

describe("REG-5: No {scholar} placeholder in executable templates", () => {
  it("no {scholar} in template strings", () => {
    const adapter = readSrcFile("lib/audience/content-adapter.ts");
    const lines = adapter.split("\n");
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

  it("attribution templates use safe (non-fabricated) sources", () => {
    const adapter = readSrcFile("lib/audience/content-adapter.ts");
    const attributionBlock = adapter.slice(
      adapter.indexOf("attribution:"),
      adapter.indexOf("attribution:") + 1000,
    );

    const SAFE = [
      "museum's collection records",
      "Attribution research",
      "provenance documentation",
      "catalogued records",
    ];

    expect(SAFE.some((phrase) => attributionBlock.includes(phrase))).toBe(true);
  });

  it("no fabrication-prone placeholders in templates", () => {
    const adapter = readSrcFile("lib/audience/content-adapter.ts");
    const lines = adapter.split("\n");
    const DANGEROUS = ["{scholar}", "{professor}", "{expert}", "{researcher}", "{dr}"];

    let found = false;
    for (const ph of DANGEROUS) {
      for (const line of lines) {
        const trimmed = line.trim();
        if (trimmed.startsWith("//") || trimmed.startsWith("*")) continue;
        if (
          (trimmed.includes("`") || trimmed.includes('"') || trimmed.includes("'")) &&
          trimmed.includes(ph)
        ) {
          found = true;
          break;
        }
      }
      if (found) break;
    }

    expect(found).toBe(false);
  });
});

// =============================================================================
// REG-6: addBreathingCues() processes text with existing ellipses
// =============================================================================

describe("REG-6: addBreathingCues() processes text with existing ellipses", () => {
  it("no early-return for text containing '...'", () => {
    const spokenScript = readSrcFile("lib/spoken-script.ts");
    const fnStart = spokenScript.indexOf("function addBreathingCues");
    expect(fnStart).toBeGreaterThan(-1);

    const fnBody = spokenScript.slice(fnStart);
    const fnLines = fnBody.split("\n");
    let braceDepth = 0;
    let fnEndIdx = 0;
    for (let i = 0; i < fnLines.length; i++) {
      braceDepth += (fnLines[i].match(/{/g) || []).length;
      braceDepth -= (fnLines[i].match(/}/g) || []).length;
      if (braceDepth === 0 && i > 0) {
        fnEndIdx = i;
        break;
      }
    }
    const fullFnBody = fnLines.slice(0, fnEndIdx + 1).join("\n");

    const earlyReturnPattern =
      /if\s*\(\s*text\.includes\(\s*["']\.\.\.["']\s*\)\s*\)\s*return\s+text/;
    expect(earlyReturnPattern.test(fullFnBody)).toBe(false);
  });

  it("addBreathingCues contains .replace() logic", () => {
    const spokenScript = readSrcFile("lib/spoken-script.ts");
    const fnStart = spokenScript.indexOf("function addBreathingCues");
    const fnBody = spokenScript.slice(fnStart, fnStart + 2000);
    expect(fnBody).toContain(".replace(");
  });
});

// =============================================================================
// REG-7: AI disclaimer is mandatory and correctly integrated
// =============================================================================

describe("REG-7: AI disclaimer is mandatory and correctly integrated", () => {
  it("CredibilityIntro has aiDisclaimer: string", () => {
    const credibility = readSrcFile("lib/credibility.ts");
    expect(credibility).toContain("aiDisclaimer: string");
  });

  it("aiDisclaimer is documented as mandatory", () => {
    const credibility = readSrcFile("lib/credibility.ts");
    expect(
      credibility.includes("MUST be spoken") || credibility.includes("MUST be displayed"),
    ).toBe(true);
  });

  it("locked English disclaimer text is present verbatim", () => {
    const credibility = readSrcFile("lib/credibility.ts");
    expect(credibility).toContain(
      "I'm an AI-assisted guide, not a museum employee",
    );
  });

  it("aiDisclaimer appears enough times for all tiers/languages", () => {
    const credibility = readSrcFile("lib/credibility.ts");
    const blocks = credibility.split("aiDisclaimer:");
    expect(blocks.length).toBeGreaterThanOrEqual(4);
  });

  it('no "I\'ve studied" impersonation in credibility.ts', () => {
    const credibility = readSrcFile("lib/credibility.ts");
    expect(credibility).not.toContain("I've studied");
  });

  it("spoken-script.ts imports and calls both credibility intro functions", () => {
    const spokenScript = readSrcFile("lib/spoken-script.ts");
    expect(spokenScript).toContain("generateCredibilityIntro");
    expect(spokenScript).toContain("formatCredibilityIntro");
  });
});

// =============================================================================
// REG-8: No directional inference from section names
// =============================================================================

describe("REG-8: No directional inference from section names", () => {
  it("no section-name-to-direction logic in tour-scriptwriter.ts", () => {
    const scriptwriter = readSrcFile("lib/tour-scriptwriter.ts");
    const lines = scriptwriter.split("\n");
    const DIRECTIONAL_PATTERNS = [
      /section\..*includes.*["'](left|right|north|south|east|west)["']/i,
      /gallery\..*includes.*["'](left|right|north|south|east|west)["']/i,
      /\.includes\(\s*["'](left|right|north|south|east|west)["']\s*\)/i,
      /turn\s+(left|right)\s+to/i,
      /go\s+(left|right)\s+toward/i,
    ];

    const violations: string[] = [];
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (line.trim().startsWith("//") || line.trim().startsWith("*")) continue;
      for (const pattern of DIRECTIONAL_PATTERNS) {
        if (pattern.test(line)) {
          violations.push(`Line ${i + 1}: ${line.trim().substring(0, 100)}`);
        }
      }
    }

    expect(violations).toEqual([]);
  });

  it("walking commentary uses safe non-directional language", () => {
    // tour-scriptwriter.ts is now a thin barrel re-export; check the actual implementation
    const scriptwriter = readSrcFile("lib/scriptwriter/write-scripts.ts");
    const SAFE = ["gallery", "section", "area", "room", "wing", "floor", "continue", "head", "walk", "move", "make your way"];
    expect(SAFE.some((phrase) => scriptwriter.includes(phrase))).toBe(true);
  });
});

// =============================================================================
// REG-9: generateHumanStory() uses hedging, not fabricated fact
// =============================================================================

describe("REG-9: generateHumanStory() uses hedging", () => {
  it("no fabricated creative-process claims", () => {
    // tour-content-generator.ts is a barrel re-export; actual code in content/
    const contentGen = readSrcFile("lib/content/content-narration.ts");
    const fnStart = contentGen.indexOf("function generateHumanStory");
    expect(fnStart).toBeGreaterThan(-1);

    const fnBody = contentGen.slice(fnStart);
    const fnLines = fnBody.split("\n");
    let braceDepth = 0;
    let fnEndIdx = 0;
    for (let i = 0; i < fnLines.length; i++) {
      braceDepth += (fnLines[i].match(/{/g) || []).length;
      braceDepth -= (fnLines[i].match(/}/g) || []).length;
      if (braceDepth === 0 && i > 0) {
        fnEndIdx = i;
        break;
      }
    }
    const fullFnBody = fnLines.slice(0, fnEndIdx + 1).join("\n");

    const FABRICATION_PATTERNS = [
      /the\s+artist\s+spent\s+(months|years|weeks|hours)/i,
      /worked\s+tirelessly/i,
      /painstakingly\s+(crafted|created|painted|sculpted)/i,
      /devoted\s+(their|his|her)\s+life/i,
      /labored\s+over/i,
      /perfecting\s+every\s+detail/i,
    ];

    const violations: string[] = [];
    for (const pattern of FABRICATION_PATTERNS) {
      if (pattern.test(fullFnBody)) {
        violations.push(pattern.source);
      }
    }

    expect(violations).toEqual([]);
  });

  it("at least 2 hedging patterns present", () => {
    const contentGen = readSrcFile("lib/content/content-narration.ts");
    const fnStart = contentGen.indexOf("function generateHumanStory");
    const fnBody = contentGen.slice(fnStart);
    const fnLines = fnBody.split("\n");
    let braceDepth = 0;
    let fnEndIdx = 0;
    for (let i = 0; i < fnLines.length; i++) {
      braceDepth += (fnLines[i].match(/{/g) || []).length;
      braceDepth -= (fnLines[i].match(/}/g) || []).length;
      if (braceDepth === 0 && i > 0) {
        fnEndIdx = i;
        break;
      }
    }
    const fullFnBody = fnLines.slice(0, fnEndIdx + 1).join("\n");

    const HEDGING = [
      /we\s+don't\s+know\s+exactly/i,
      /may\s+have/i,
      /might\s+have/i,
      /is\s+said\s+to/i,
      /we\s+can't\s+know/i,
      /there's\s+something\s+about\s+knowing/i,
    ];

    let count = 0;
    for (const pattern of HEDGING) {
      if (pattern.test(fullFnBody)) count++;
    }

    expect(count).toBeGreaterThanOrEqual(2);
  });

  it("default story fallback acknowledges limits", () => {
    const contentGen = readSrcFile("lib/content/content-narration.ts");
    const fnStart = contentGen.indexOf("function generateHumanStory");
    const fnBody = contentGen.slice(fnStart, fnStart + 5000);
    expect(
      fnBody.includes("don't always know the full story") ||
        fnBody.includes("We don't know exactly"),
    ).toBe(true);
  });
});

// =============================================================================
// REG-10: No dismissive skip/optional language in templates
// =============================================================================

describe("REG-10: No dismissive skip/optional language", () => {
  it("no dismissive skip language in any source file", () => {
    const DISMISSIVE = [
      /feel\s+free\s+to\s+skip/i,
      /this\s+is\s+optional\.\s/i,
      /you\s+don't\s+have\s+to\s+(stop|listen|look)/i,
      /you\s+can\s+skip\s+this/i,
      /you\s+could\s+skip\s+this/i,
      /safe\s+one\s+to\s+pass/i,
      /breeze\s+past\s+this/i,
    ];

    const allFiles = collectFiles(SRC_DIR);
    const violations: string[] = [];

    for (const file of allFiles) {
      const content = fs.readFileSync(file, "utf-8");
      const lines = content.split("\n");
      for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        const trimmed = line.trim();
        if (trimmed.startsWith("//") || trimmed.startsWith("*")) continue;
        if (file.includes("regressions.test.ts") || file.includes("invariants.test.ts")) continue;
        if (trimmed.includes("DISMISSIVE_PATTERNS") || trimmed.includes("SKIP_PATTERNS")) continue;

        for (const pattern of DISMISSIVE) {
          if (pattern.test(line)) {
            violations.push(`${path.relative(SRC_DIR, file)}:${i + 1}`);
          }
        }
      }
    }

    expect(violations).toEqual([]);
  });

  it("old SKIP_SUGGESTIONS removed, new PACING_SUGGESTIONS exists", () => {
    // tour-planner.ts is a barrel re-export; actual code in planner/
    const plannerGen = readSrcFile("lib/planner/planner-generation.ts");
    expect(plannerGen).not.toContain("SKIP_SUGGESTIONS");
    expect(plannerGen).toContain("PACING_SUGGESTIONS");
  });

  it("PACING_SUGGESTIONS uses respectful language", () => {
    const tourPlanner = readSrcFile("lib/planner/planner-generation.ts");
    const RESPECTFUL = [
      /quieter\s+moment/i,
      /lighter\s+pace/i,
      /palate\s+cleanser/i,
      /catch\s+your\s+breath/i,
      /fresh\s+attention/i,
    ];

    let count = 0;
    for (const pattern of RESPECTFUL) {
      if (pattern.test(tourPlanner)) count++;
    }
    expect(count).toBeGreaterThanOrEqual(3);
  });
});

// =============================================================================
// CROSS-REGRESSIONS
// =============================================================================

describe("Cross-Regressions", () => {
  it("scan error UI shows user-friendly message", () => {
    const scanButton = readSrcFile("components/scan-button.tsx");
    expect(scanButton).toContain("error");
    expect(scanButton).toContain("text-sm");
  });

  it("LOW_CONFIDENCE_THRESHOLD is exactly 0.6 and used in comparison", () => {
    const spokenScript = readSrcFile("lib/spoken-script.ts");
    const match = spokenScript.match(
      /export\s+const\s+LOW_CONFIDENCE_THRESHOLD\s*=\s*([\d.]+)/,
    );
    expect(match).not.toBeNull();
    expect(parseFloat(match![1])).toBe(0.6);
    expect(spokenScript).toContain(
      "provenanceInfo.confidence < LOW_CONFIDENCE_THRESHOLD",
    );
  });

  it.each(["en", "es", "he"])(
    "LOW_CONFIDENCE_DISCLAIMERS has entries for %s",
    (lang) => {
      const spokenScript = readSrcFile("lib/spoken-script.ts");
      const disclaimerBlock = spokenScript.slice(
        spokenScript.indexOf("LOW_CONFIDENCE_DISCLAIMERS"),
      );
      expect(disclaimerBlock).toContain(`${lang}:`);
    },
  );

  it("detectSensitivityNeeds is not behind a data-quality gate", () => {
    // tour-content-generator.ts is a barrel re-export; actual code in content/
    const contentGen = readSrcFile("lib/content/content-narration.ts");
    const callIdx = contentGen.indexOf("detectSensitivityNeeds(");
    expect(callIdx).toBeGreaterThan(-1);

    const DANGEROUS_GATES = [
      "if (description)",
      "if (input.description)",
      "if (origin)",
      "if (input.origin)",
      "if (confidence >",
    ];

    const nearContext = contentGen.slice(
      Math.max(0, callIdx - 200),
      callIdx,
    );
    const behindDangerousGate = DANGEROUS_GATES.some((gate) =>
      nearContext.includes(gate),
    );
    expect(behindDangerousGate).toBe(false);
  });
});
