import { defineConfig } from "vitest/config";
import path from "path";

export default defineConfig({
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  test: {
    // ── Test file discovery ──────────────────────────────────────────────
    //
    // Only Vitest-native test files (using describe/it/expect from vitest)
    // are included here. Legacy raw-script tests using process.exit() can
    // still be run individually via their package.json tsx scripts
    // (e.g. npm run test:harness, npm run test:refresh, etc.).
    //
    // MIGRATION PATH: To add a legacy test to Vitest:
    //   1. Replace `import { describe, test } from "node:test"` with vitest
    //   2. Replace `assert(...)` / `assert.equal(...)` with expect(...)
    //   3. Remove `process.exit()` calls
    //   4. Add the filename to the include list below
    //
    include: [
      "tests/invariants.test.ts",
      "tests/regressions.test.ts",
      "tests/tts-quality-gate.test.ts",
      "tests/narration-quality.test.ts",
      "tests/artwork-grounding.test.ts",
      "tests/conflict-engine.test.ts",
      "tests/pacing-enforcement.test.ts",
      "tests/silence-moment.test.ts",
      "tests/tour-closing-policy.test.ts",
      "tests/museum-onboarding.test.ts",
      "tests/iiif-provider.test.ts",
      "tests/exhibition-scraper.test.ts",
      "tests/resilient-fetch.test.ts",
      "tests/data-quality.test.ts",
      "tests/pin-resolver.test.ts",
      "tests/natural-script.test.ts",
      "tests/reliability.test.ts",
      "tests/security-audit.test.ts",
      "tests/semantic-consistency-qa.test.ts",
      "tests/ssml-prosody.test.ts",
      "tests/e2e-tour-generation.test.ts",
      // E2E tests require database/API access — run separately:
      //   npm run test:e2e
      // "tests/e2e/tour-quality.test.ts",
    ],

    // ── Timeouts ─────────────────────────────────────────────────────────
    // Some tests may import large modules — generous timeouts.
    testTimeout: 120_000,
    hookTimeout: 30_000,

    // ── Execution order ──────────────────────────────────────────────────
    // Sequential execution — tests share filesystem state and caches.
    sequence: {
      concurrent: false,
    },

    // ── Reporters ────────────────────────────────────────────────────────
    reporters: ["default"],

    // JUnit XML for CI is configured via CLI:
    //   vitest run --reporter=default --reporter=junit --outputFile=...
  },
});
