#!/usr/bin/env tsx
/**
 * Migrates legacy test files from the custom mini-framework pattern
 * (assert/passCount/process.exit) to proper Vitest syntax (describe/it/expect).
 *
 * Strategy:
 *   1. Keep ALL original code (assert functions, helpers, test logic) intact
 *   2. Add `import { describe, it, expect } from "vitest";`
 *   3. Wrap the body in `describe("...", () => { it("...", async () => { ... }); });`
 *   4. Remove only `process.exit(...)` calls (replace with empty string)
 *   5. For main()/run() patterns: unwrap the function by removing the
 *      opening declaration AND its matching closing brace (via brace counting)
 *   6. Remove the standalone `main()`/`run()` call and `.catch(...)` blocks
 *   7. Add `expect(failVar).toBe(0);` at the end
 *
 * Run: npx tsx scripts/migrate-legacy-tests.ts
 */

import * as fs from "fs";
import * as path from "path";

const TESTS_DIR = path.resolve(__dirname, "../tests");

const SKIP_FILES = new Set([
  "invariants.test.ts",
  "regressions.test.ts",
  "tts-quality-gate.test.ts",
  "narration-quality.test.ts",
  "artwork-grounding.test.ts",
  "conflict-engine.test.ts",
  "pacing-enforcement.test.ts",
  "silence-moment.test.ts",
  "tour-closing-policy.test.ts",
  "museum-onboarding.test.ts",
  "iiif-provider.test.ts",
  "exhibition-scraper.test.ts",
  "resilient-fetch.test.ts",
  "data-quality.test.ts",
  "e2e/tour-quality.test.ts",
]);

function getTestFiles(dir: string, base: string = dir): string[] {
  const files: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      files.push(...getTestFiles(path.join(dir, entry.name), base));
    } else if (entry.name.endsWith(".test.ts")) {
      files.push(path.relative(base, path.join(dir, entry.name)));
    }
  }
  return files;
}

/**
 * Find the index of the closing brace that matches the opening `{` on `openLine`.
 * Uses simple brace counting (sufficient for these test files which don't have
 * braces inside template literals or regex that would fool the counter).
 */
function findMatchingClose(lines: string[], openLineIdx: number): number {
  let depth = 0;
  for (let i = openLineIdx; i < lines.length; i++) {
    for (const ch of lines[i]) {
      if (ch === "{") depth++;
      if (ch === "}") {
        depth--;
        if (depth === 0) return i;
      }
    }
  }
  return -1;
}

function migrateFile(content: string, relPath: string): string {
  const lines = content.split("\n");
  const basename = path.basename(relPath, ".test.ts");
  const suiteName = basename
    .split("-")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");

  // ── Determine fail variable ─────────────────────────────────────────
  let failVar = "failCount";
  if (/let\s+totalFailed\s*=\s*0/.test(content)) failVar = "totalFailed";
  else if (/let\s+failed\s*=\s*0/.test(content)) failVar = "failed";

  // ── Detect wrapper function pattern ─────────────────────────────────
  // Matches: async function main() {  OR  function main() {  OR  async function run() {
  const wrapperFnRegex = /^\s*(async\s+)?function\s+(main|run)\s*\(\s*\)\s*\{/;
  let wrapperOpenIdx = -1;
  let wrapperCloseIdx = -1;
  let wrapperIsAsync = false;

  for (let i = 0; i < lines.length; i++) {
    const m = lines[i].match(wrapperFnRegex);
    if (m) {
      wrapperOpenIdx = i;
      wrapperIsAsync = !!m[1];
      wrapperCloseIdx = findMatchingClose(lines, i);
      break;
    }
  }

  const hasWrapper = wrapperOpenIdx >= 0 && wrapperCloseIdx >= 0;

  // ── Check if we need async ──────────────────────────────────────────
  const needsAsync = wrapperIsAsync || /\bawait\s/.test(content);

  // ── Find last import line ───────────────────────────────────────────
  let lastImportIdx = -1;
  let inMultilineImport = false;
  for (let i = 0; i < lines.length; i++) {
    const trimmed = lines[i].trim();
    if (inMultilineImport) {
      if (trimmed.includes('from "') || trimmed.includes("from '")) {
        lastImportIdx = i;
        inMultilineImport = false;
      }
      continue;
    }
    if (/^\s*import\s/.test(lines[i])) {
      if (trimmed.includes('from "') || trimmed.includes("from '")) {
        lastImportIdx = i;
      } else {
        inMultilineImport = true;
      }
    }
  }

  // ── Build output ────────────────────────────────────────────────────

  // Header: original imports + vitest import
  const headerLines = lines.slice(0, lastImportIdx + 1)
    .filter((l) => !l.startsWith("#!/")); // remove shebang
  headerLines.push('import { describe, it, expect } from "vitest";');

  // Body: everything after imports, with targeted removals
  const bodyLines = lines.slice(lastImportIdx + 1);

  // Mark lines to remove
  const remove = new Set<number>();

  // Remove process.exit(...) calls
  for (let i = 0; i < bodyLines.length; i++) {
    if (/\bprocess\.exit\s*\(/.test(bodyLines[i])) {
      remove.add(i);
    }
  }

  // Adjust indices from global to body-relative
  const bodyOffset = lastImportIdx + 1;

  if (hasWrapper) {
    // Remove the wrapper function opening line
    remove.add(wrapperOpenIdx - bodyOffset);
    // Remove the wrapper function closing brace
    remove.add(wrapperCloseIdx - bodyOffset);
  }

  // Remove standalone calls: main(); or main()  or run();
  // and main().catch(...) / run().catch(...) blocks
  const callRegex = /^\s*(main|run)\s*\(\s*\)\s*;?\s*$/;
  const catchOpenRegex = /^\s*(main|run)\s*\(\s*\)\s*\.catch\s*\(/;

  for (let i = 0; i < bodyLines.length; i++) {
    if (callRegex.test(bodyLines[i])) {
      remove.add(i);
    }
    if (catchOpenRegex.test(bodyLines[i])) {
      // Remove the entire .catch(...) block
      const closeIdx = findMatchingClose(bodyLines, i);
      for (let j = i; j <= (closeIdx >= 0 ? closeIdx : i); j++) {
        remove.add(j);
      }
      // Also remove trailing semicolon if on its own line
      if (closeIdx >= 0 && closeIdx + 1 < bodyLines.length) {
        if (bodyLines[closeIdx + 1].trim() === ";") {
          remove.add(closeIdx + 1);
        }
      }
    }
  }

  // Build filtered body
  const filteredBody = bodyLines
    .filter((_, i) => !remove.has(i))
    .join("\n");

  // ── Assemble final file ─────────────────────────────────────────────
  const asyncPrefix = needsAsync ? "async " : "";

  return [
    headerLines.join("\n"),
    "",
    `describe("${suiteName}", () => {`,
    `  it("passes all assertions", ${asyncPrefix}() => {`,
    filteredBody,
    "",
    `    expect(${failVar}).toBe(0);`,
    `  });`,
    `});`,
    "",
  ].join("\n");
}

// ── Main ──────────────────────────────────────────────────────────────────
const allFiles = getTestFiles(TESTS_DIR);

let migrated = 0;
let skipped = 0;
let errors = 0;

for (const relPath of allFiles) {
  if (SKIP_FILES.has(relPath)) {
    skipped++;
    continue;
  }

  const filepath = path.join(TESTS_DIR, relPath);
  const content = fs.readFileSync(filepath, "utf-8");

  if (content.includes('from "vitest"') || content.includes("from 'vitest'")) {
    skipped++;
    continue;
  }

  try {
    const result = migrateFile(content, relPath);
    fs.writeFileSync(filepath, result, "utf-8");
    console.log(`✅ ${relPath}`);
    migrated++;
  } catch (e: any) {
    console.error(`❌ ${relPath}: ${e.message}`);
    errors++;
  }
}

console.log(
  `\nDone: ${migrated} migrated, ${skipped} skipped, ${errors} errors`,
);
