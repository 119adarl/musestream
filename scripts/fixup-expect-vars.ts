#!/usr/bin/env tsx
/**
 * Fix the `expect(failCount).toBe(0)` line in migrated tests where `failCount`
 * doesn't exist. Replaces with the correct assertion based on the file's pattern:
 *
 *   - "throws" pattern: remove the expect (test fails on any thrown error)
 *   - "allPassed" pattern: expect(allPassed).toBe(true)
 *   - "failures.length" pattern: find the right variable name
 *   - "node:assert" pattern: remove the expect (node assert throws on failure)
 */

import * as fs from "fs";
import * as path from "path";

const TESTS_DIR = path.resolve(__dirname, "../tests");

// Files that use throwing assertions or node:assert — no counter needed
const THROW_PATTERN_FILES = [
  "after-dark-engine.test.ts",
  "couple-experience.test.ts",
  "creator-mode-engine.test.ts",
  "exhibition-engine.test.ts",
  "express-mode-engine.test.ts",
  "eyes-free-engine.test.ts",
  "field-trip-engine.test.ts",
  "first-timer-experience.test.ts",
  "gallery-status.test.ts",
  "live-floor-engine.test.ts",
  "multilingual-engine.test.ts",
  "rich-text-mode.test.ts",
  "scholarly-engine.test.ts",
  "serendipity-engine.test.ts",
  "museum-launch-sprint.test.ts",
  "reliability.test.ts",
  "tour-quality-benchmark-engine.test.ts",
];

let fixed = 0;

for (const file of THROW_PATTERN_FILES) {
  const filepath = path.join(TESTS_DIR, file);
  if (!fs.existsSync(filepath)) continue;
  let content = fs.readFileSync(filepath, "utf-8");
  // Remove the expect(failCount).toBe(0) line — test passes if no error thrown
  content = content.replace(
    /\n\s*expect\(failCount\)\.toBe\(0\);/,
    "",
  );
  fs.writeFileSync(filepath, content, "utf-8");
  console.log(`✅ ${file} → removed expect(failCount)`);
  fixed++;
}

// adaptive-qa uses allPassed boolean
{
  const filepath = path.join(TESTS_DIR, "adaptive-qa.test.ts");
  let content = fs.readFileSync(filepath, "utf-8");
  content = content.replace(
    "expect(failCount).toBe(0);",
    "expect(allPassed).toBe(true);",
  );
  fs.writeFileSync(filepath, content, "utf-8");
  console.log(`✅ adaptive-qa.test.ts → expect(allPassed).toBe(true)`);
  fixed++;
}

// Files with failures array
const FAILURES_FILES: Record<string, string> = {
  "educational-depth-qa.test.ts": "allPassed",
  "meaning-amplification-qa.test.ts": "allPassed",
  "narrative-intelligence-qa.test.ts": "allPassed",
  "semantic-consistency-qa.test.ts": "allPassed",
};

for (const [file, varName] of Object.entries(FAILURES_FILES)) {
  const filepath = path.join(TESTS_DIR, file);
  if (!fs.existsSync(filepath)) continue;
  let content = fs.readFileSync(filepath, "utf-8");

  // First check what variable actually exists
  let actualVar = varName;
  if (content.includes("allPassed")) {
    actualVar = "allPassed";
  } else if (content.includes("const passed =") || content.includes("let passed =")) {
    actualVar = "passed";
  }

  content = content.replace(
    "expect(failCount).toBe(0);",
    `expect(${actualVar}).toBe(true);`,
  );
  fs.writeFileSync(filepath, content, "utf-8");
  console.log(`✅ ${file} → expect(${actualVar}).toBe(true)`);
  fixed++;
}

console.log(`\nFixed ${fixed} files.`);
