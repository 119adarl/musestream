import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    "coverage/**",
    // Not part of the web app: separate packages with their own toolchains
    // (Expo / React Native, Vite), Checkly definitions and a Python prototype.
    // The Next.js rule set does not apply to them and their dependencies are
    // not installed at the root; they are also excluded from the root tsconfig.
    "experiments/**",
  ]),
  {
    // Tracked debt: test fixtures and one-off maintenance scripts still use
    // `any` (~375 occurrences) to build partial objects. It is reported as a
    // warning there so it stays visible; application code under src/ keeps the
    // rule as an error.
    files: ["tests/**", "scripts/**"],
    rules: {
      "@typescript-eslint/no-explicit-any": "warn",
    },
  },
]);

export default eslintConfig;
