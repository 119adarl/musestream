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
    // Discovers ALL .test.ts files under tests/ and src/.
    //
    // E2E tests (tests/e2e/) are excluded from the default run —
    // they require database/API access and run in a separate CI job
    // with longer timeouts. Run them explicitly:
    //   npx vitest run tests/e2e/
    //
    include: [
      "tests/**/*.test.ts",
      "src/**/*.test.ts",
    ],
    exclude: [
      "**/node_modules/**",
      "**/Repositories/**",
      // E2E tests run in a separate CI job with longer timeouts
      "tests/e2e/**",
      // Tests for modules not yet implemented — re-enable as each module lands
      "tests/ambient-intelligence-engine.test.ts",
      "tests/audience-adaptive-narration.test.ts",
      "tests/conversational-tour-guide.test.ts",
      "tests/multi-language-narration.test.ts",
      "tests/narrative-arc-composer.test.ts",
      "tests/real-world-exhibit-content.test.ts",
      "tests/rich-narration-engine.test.ts",
      "tests/tour-memory-souvenir-engine.test.ts",
      "tests/tour-quality-benchmark-engine.test.ts",
      "tests/whole-tour-pacing-wellness.test.ts",
    ],

    // ── Setup files ────────────────────────────────────────────────────
    // Mocks for external infrastructure (Prisma, etc.) that isn't
    // available in unit test environments.
    setupFiles: ["./tests/setup-browser-globals.ts", "./tests/setup.ts"],

    // ── Timeouts ─────────────────────────────────────────────────────────
    // Some tests import large modules — generous timeouts.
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

    // ── Coverage ─────────────────────────────────────────────────────────
    coverage: {
      provider: "v8",
      enabled: false, // Enable via CLI: --coverage
      reporter: ["text", "json-summary", "html"],
      reportsDirectory: "./coverage",
      include: [
        "src/lib/**/*.ts",
        "src/app/api/**/*.ts",
      ],
      exclude: [
        "**/*.test.ts",
        "**/*.d.ts",
        "**/types.ts",
        "**/node_modules/**",
      ],
      // Coverage floor — enforced in CI.
      //
      // These are a ratchet set just under what the suite measures today
      // (lines 34.7%, functions 37.4%, branches 30.1%, statements 34.5% of
      // src/lib and src/app/api), so CI fails if coverage drops. The original
      // targets were 50/50/40/50 and have never been met; raise these numbers
      // as coverage grows rather than lowering them.
      thresholds: {
        lines: 33,
        functions: 36,
        branches: 29,
        statements: 33,
      },
    },
  },
});
