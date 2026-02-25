/**
 * =============================================================================
 * USER-CENTRIC ERROR CONTRACT — TEST SUITE
 * =============================================================================
 *
 * Verifies:
 *   1. Every contract code has complete en/es/he copy
 *   2. Every pipeline FailureCode maps to a known contract entry
 *   3. resolveFailure() returns correct types and content
 *   4. resolveError() direct usage
 *   5. Category and severity helpers
 *   6. UI action consistency (every entry has at least one action)
 *   7. Specific user-facing error codes from the spec
 *   8. Language fallback behavior
 *
 * Run: npx vitest run tests/error-contract.test.ts
 * =============================================================================
 */

import { describe, it, expect } from "vitest";
import {
  ERROR_CODES,
  ERROR_CONTRACT,
  resolveFailure,
  resolveError,
  isKnownFailure,
  getCodesByCategory,
  getCodesBySeverity,
} from "@/lib/errors/error-contract";
import type {
  ErrorContractCode,
  ErrorContractEntry,
  ContractLanguage,
  UIAction,
  ResolvedError,
} from "@/lib/errors/error-contract";
import { FAILURE_CODES } from "@/lib/pipeline-telemetry";

// =============================================================================
// HELPERS
// =============================================================================

const ALL_CONTRACT_CODES = Object.values(ERROR_CODES) as ErrorContractCode[];
const ALL_FAILURE_CODES = Object.values(FAILURE_CODES) as string[];
const LANGUAGES: ContractLanguage[] = ["en", "es", "he"];

// =============================================================================
// TESTS
// =============================================================================

describe("Error Contract", () => {
  // ── REGISTRY COMPLETENESS ────────────────────────────────────────────────

  describe("Registry completeness", () => {
    it("every ERROR_CODES value has a matching ERROR_CONTRACT entry", () => {
      for (const code of ALL_CONTRACT_CODES) {
        expect(ERROR_CONTRACT[code], `Missing contract entry for ${code}`).toBeDefined();
        expect(ERROR_CONTRACT[code].code).toBe(code);
      }
    });

    it("every ERROR_CONTRACT entry has complete en/es/he copy", () => {
      for (const [code, entry] of Object.entries(ERROR_CONTRACT)) {
        for (const lang of LANGUAGES) {
          const copy = entry.copy[lang];
          expect(copy, `${code} missing ${lang} copy`).toBeDefined();
          expect(copy.userMessage.length, `${code}.${lang}.userMessage is empty`).toBeGreaterThan(0);
          expect(copy.nextAction.length, `${code}.${lang}.nextAction is empty`).toBeGreaterThan(0);
        }
      }
    });

    it("every entry has a valid severity", () => {
      const validSeverities = ["critical", "blocking", "degraded", "info"];
      for (const [code, entry] of Object.entries(ERROR_CONTRACT)) {
        expect(validSeverities, `${code} has invalid severity "${entry.severity}"`).toContain(entry.severity);
      }
    });

    it("every entry has a valid category", () => {
      const validCategories = ["museum", "data", "generation", "voice", "rate_limit", "network", "auth", "validation", "navigation", "unknown"];
      for (const [code, entry] of Object.entries(ERROR_CONTRACT)) {
        expect(validCategories, `${code} has invalid category "${entry.category}"`).toContain(entry.category);
      }
    });

    it("every entry has a valid suggestedAction", () => {
      const validActions: UIAction[] = [
        "retry", "retry_later", "change_museum", "change_preferences",
        "text_mode", "check_connection", "sign_in", "contact_support",
        "dismiss", "force_try",
      ];
      for (const [code, entry] of Object.entries(ERROR_CONTRACT)) {
        expect(validActions, `${code} has invalid suggestedAction "${entry.suggestedAction}"`).toContain(entry.suggestedAction);
        if (entry.alternativeActions) {
          for (const alt of entry.alternativeActions) {
            expect(validActions, `${code} has invalid alternativeAction "${alt}"`).toContain(alt);
          }
        }
      }
    });
  });

  // ── PIPELINE FAILURE CODE MAPPING ────────────────────────────────────────

  describe("Pipeline FailureCode mapping", () => {
    it("every FAILURE_CODES value is recognized by isKnownFailure()", () => {
      const unmapped: string[] = [];
      for (const failureCode of ALL_FAILURE_CODES) {
        if (!isKnownFailure(failureCode)) {
          unmapped.push(failureCode);
        }
      }
      expect(unmapped, `Unmapped failure codes: ${unmapped.join(", ")}`).toHaveLength(0);
    });

    it("resolveFailure() maps every FAILURE_CODES value to a non-UNKNOWN entry", () => {
      const unknownMappings: string[] = [];
      for (const failureCode of ALL_FAILURE_CODES) {
        const resolved = resolveFailure(failureCode);
        if (resolved.code === "UNKNOWN") {
          unknownMappings.push(failureCode);
        }
      }
      expect(unknownMappings, `Failure codes mapping to UNKNOWN: ${unknownMappings.join(", ")}`).toHaveLength(0);
    });
  });

  // ── resolveFailure() ─────────────────────────────────────────────────────

  describe("resolveFailure()", () => {
    it("returns correct structure", () => {
      const result = resolveFailure("TOUR_GEN.QUALITY_GATE_FAILED", "en");
      expect(result.code).toBe("QUALITY_REJECTED");
      expect(result.entry).toBeDefined();
      expect(result.userMessage).toBeTruthy();
      expect(result.nextAction).toBeTruthy();
      expect(result.suggestedAction).toBe("retry");
      expect(result.allActions).toContain("retry");
      expect(result.originalFailureCode).toBe("TOUR_GEN.QUALITY_GATE_FAILED");
    });

    it("returns localized copy for Spanish", () => {
      const result = resolveFailure("TOUR_GEN.QUALITY_GATE_FAILED", "es");
      expect(result.userMessage).toContain("calidad");
    });

    it("returns localized copy for Hebrew", () => {
      const result = resolveFailure("TOUR_GEN.QUALITY_GATE_FAILED", "he");
      expect(result.userMessage).toBeTruthy();
      expect(result.userMessage).not.toBe(resolveFailure("TOUR_GEN.QUALITY_GATE_FAILED", "en").userMessage);
    });

    it("falls back to UNKNOWN for unrecognized codes", () => {
      const result = resolveFailure("TOTALLY.MADE_UP_CODE", "en");
      expect(result.code).toBe("UNKNOWN");
      expect(result.userMessage).toBeTruthy();
    });

    it("defaults to English when no language specified", () => {
      const result = resolveFailure("TTS.ALL_PROVIDERS_DOWN");
      expect(result.code).toBe("TTS_UNAVAILABLE");
      expect(result.userMessage).toContain("unavailable");
    });
  });

  // ── resolveError() ───────────────────────────────────────────────────────

  describe("resolveError()", () => {
    it("resolves a contract code directly", () => {
      const result = resolveError("MUSEUM_UNSUPPORTED", "en");
      expect(result.code).toBe("MUSEUM_UNSUPPORTED");
      expect(result.userMessage).toContain("supported");
      expect(result.suggestedAction).toBe("change_museum");
    });

    it("returns allActions with primary + alternatives", () => {
      const result = resolveError("MUSEUM_SYNC_FAILED", "en");
      expect(result.allActions).toContain("retry");
      expect(result.allActions).toContain("force_try");
      expect(result.allActions.length).toBe(2);
    });

    it("returns allActions with only primary when no alternatives", () => {
      const result = resolveError("MUSEUM_NOT_FOUND", "en");
      expect(result.allActions).toEqual(["change_museum"]);
    });

    it("carries originalFailureCode when provided", () => {
      const result = resolveError("RATE_LIMITED", "en", "TTS.RATE_LIMITED");
      expect(result.originalFailureCode).toBe("TTS.RATE_LIMITED");
    });

    it("does not include originalFailureCode when not provided", () => {
      const result = resolveError("RATE_LIMITED", "en");
      expect(result.originalFailureCode).toBeUndefined();
    });
  });

  // ── SPECIFIC CODES FROM THE SPEC ─────────────────────────────────────────

  describe("Required codes from the spec", () => {
    it("MUSEUM_UNSUPPORTED exists and suggests change_museum", () => {
      const entry = ERROR_CONTRACT.MUSEUM_UNSUPPORTED;
      expect(entry).toBeDefined();
      expect(entry.suggestedAction).toBe("change_museum");
      expect(entry.severity).toBe("blocking");
    });

    it("INSUFFICIENT_DATA exists and is not recoverable", () => {
      const entry = ERROR_CONTRACT.INSUFFICIENT_DATA;
      expect(entry).toBeDefined();
      expect(entry.recoverable).toBe(false);
      expect(entry.suggestedAction).toBe("change_museum");
    });

    it("QUALITY_REJECTED exists and is recoverable with retry", () => {
      const entry = ERROR_CONTRACT.QUALITY_REJECTED;
      expect(entry).toBeDefined();
      expect(entry.recoverable).toBe(true);
      expect(entry.suggestedAction).toBe("retry");
      expect(entry.alternativeActions).toContain("change_preferences");
    });

    it("TTS_UNAVAILABLE exists and suggests text_mode", () => {
      const entry = ERROR_CONTRACT.TTS_UNAVAILABLE;
      expect(entry).toBeDefined();
      expect(entry.suggestedAction).toBe("text_mode");
      expect(entry.alternativeActions).toContain("retry");
    });

    it("RATE_LIMITED exists and suggests retry_later", () => {
      const entry = ERROR_CONTRACT.RATE_LIMITED;
      expect(entry).toBeDefined();
      expect(entry.suggestedAction).toBe("retry_later");
    });

    it("NETWORK_OFFLINE suggests check_connection", () => {
      const entry = ERROR_CONTRACT.NETWORK_OFFLINE;
      expect(entry).toBeDefined();
      expect(entry.suggestedAction).toBe("check_connection");
    });

    it("GENERATION_FAILED is critical and recoverable", () => {
      const entry = ERROR_CONTRACT.GENERATION_FAILED;
      expect(entry.severity).toBe("critical");
      expect(entry.recoverable).toBe(true);
    });
  });

  // ── SPECIFIC PIPELINE MAPPINGS ───────────────────────────────────────────

  describe("Key pipeline code → contract mappings", () => {
    const cases: [string, string][] = [
      ["TOUR_GEN.MUSEUM_NOT_COVERED",    "MUSEUM_UNSUPPORTED"],
      ["TOUR_GEN.DATA_INSUFFICIENT",     "INSUFFICIENT_DATA"],
      ["TOUR_GEN.MUSEUM_DATA_UNAVAILABLE", "INSUFFICIENT_DATA"],
      ["TOUR_GEN.QUALITY_GATE_FAILED",   "QUALITY_REJECTED"],
      ["TOUR_GEN.INTERNAL_ERROR",        "GENERATION_FAILED"],
      ["TTS.ALL_PROVIDERS_DOWN",          "TTS_UNAVAILABLE"],
      ["TTS.INTERNAL_ERROR",              "TTS_SYNTHESIS_FAILED"],
      ["TTS.CHAR_BUDGET_EXCEEDED",        "TTS_QUOTA_EXCEEDED"],
      ["TOUR_GEN.RATE_LIMITED",           "RATE_LIMITED"],
      ["TOUR_GEN.BILLING_LIMIT",         "BILLING_LIMIT"],
      ["TOUR_GEN.VISITOR_CAP",            "VISITOR_CAP"],
      ["CLIENT.NETWORK_OFFLINE",          "NETWORK_OFFLINE"],
      ["MW.AUTH_REQUIRED",                "AUTH_REQUIRED"],
      ["MW.INSUFFICIENT_ROLE",            "PERMISSION_DENIED"],
      ["SYNC.EXTERNAL_SYNC_FAILED",       "MUSEUM_SYNC_FAILED"],
      ["TOUR_GEN.SNAPSHOT_INSUFFICIENT",  "SNAPSHOT_INSUFFICIENT"],
    ];

    for (const [failureCode, expectedContractCode] of cases) {
      it(`${failureCode} → ${expectedContractCode}`, () => {
        const result = resolveFailure(failureCode);
        expect(result.code).toBe(expectedContractCode);
      });
    }
  });

  // ── CATEGORY & SEVERITY HELPERS ──────────────────────────────────────────

  describe("getCodesByCategory()", () => {
    it("returns museum codes", () => {
      const codes = getCodesByCategory("museum");
      expect(codes).toContain("MUSEUM_UNSUPPORTED");
      expect(codes).toContain("MUSEUM_NOT_FOUND");
      expect(codes).toContain("MUSEUM_SYNC_FAILED");
      expect(codes.length).toBe(3);
    });

    it("returns voice codes", () => {
      const codes = getCodesByCategory("voice");
      expect(codes).toContain("TTS_UNAVAILABLE");
      expect(codes).toContain("TTS_SYNTHESIS_FAILED");
      expect(codes).toContain("TTS_VOICE_MISSING");
      expect(codes).toContain("TTS_QUOTA_EXCEEDED");
    });

    it("returns network codes", () => {
      const codes = getCodesByCategory("network");
      expect(codes).toContain("NETWORK_OFFLINE");
      expect(codes).toContain("NETWORK_TIMEOUT");
      expect(codes).toContain("SERVER_ERROR");
    });
  });

  describe("getCodesBySeverity()", () => {
    it("critical codes include GENERATION_FAILED and MUSEUM_NOT_FOUND", () => {
      const codes = getCodesBySeverity("critical");
      expect(codes).toContain("GENERATION_FAILED");
      expect(codes).toContain("MUSEUM_NOT_FOUND");
    });

    it("blocking codes include MUSEUM_UNSUPPORTED and INSUFFICIENT_DATA", () => {
      const codes = getCodesBySeverity("blocking");
      expect(codes).toContain("MUSEUM_UNSUPPORTED");
      expect(codes).toContain("INSUFFICIENT_DATA");
    });

    it("no code appears in multiple severity levels", () => {
      const seen = new Set<string>();
      for (const sev of ["critical", "blocking", "degraded", "info"] as const) {
        for (const code of getCodesBySeverity(sev)) {
          expect(seen.has(code), `${code} appears in multiple severity levels`).toBe(false);
          seen.add(code);
        }
      }
    });
  });

  // ── LANGUAGE FALLBACK ────────────────────────────────────────────────────

  describe("Language fallback", () => {
    it("falls back to English for unsupported language", () => {
      const result = resolveError("MUSEUM_UNSUPPORTED", "fr" as ContractLanguage);
      expect(result.userMessage).toBeTruthy();
      expect(result.userMessage).toBe(ERROR_CONTRACT.MUSEUM_UNSUPPORTED.copy.en.userMessage);
    });

    it("uses correct language when available", () => {
      const en = resolveError("MUSEUM_UNSUPPORTED", "en");
      const es = resolveError("MUSEUM_UNSUPPORTED", "es");
      const he = resolveError("MUSEUM_UNSUPPORTED", "he");
      expect(en.userMessage).not.toBe(es.userMessage);
      expect(en.userMessage).not.toBe(he.userMessage);
      expect(es.userMessage).not.toBe(he.userMessage);
    });
  });

  // ── EXHAUSTIVE COVERAGE ──────────────────────────────────────────────────

  describe("Exhaustive coverage", () => {
    it("ERROR_CODES has at least 20 entries", () => {
      expect(ALL_CONTRACT_CODES.length).toBeGreaterThanOrEqual(20);
    });

    it("every entry has recoverable as a boolean", () => {
      for (const [code, entry] of Object.entries(ERROR_CONTRACT)) {
        expect(typeof entry.recoverable, `${code}.recoverable is not boolean`).toBe("boolean");
      }
    });

    it("non-recoverable entries suggest change_museum or contact_support, not retry", () => {
      for (const [code, entry] of Object.entries(ERROR_CONTRACT)) {
        if (!entry.recoverable) {
          expect(
            ["change_museum", "contact_support", "dismiss"].includes(entry.suggestedAction),
            `${code} is non-recoverable but suggests "${entry.suggestedAction}"`,
          ).toBe(true);
        }
      }
    });

    it("no userMessage contains raw code strings", () => {
      for (const [code, entry] of Object.entries(ERROR_CONTRACT)) {
        for (const lang of LANGUAGES) {
          const msg = entry.copy[lang].userMessage;
          expect(msg).not.toContain("TOUR_GEN.");
          expect(msg).not.toContain("TTS.");
          expect(msg).not.toContain("CLIENT.");
          expect(msg).not.toContain("MW.");
          expect(msg).not.toContain("SYNC.");
        }
      }
    });

    it("every nextAction is actionable (contains a verb or suggestion)", () => {
      for (const [code, entry] of Object.entries(ERROR_CONTRACT)) {
        const action = entry.copy.en.nextAction;
        expect(action.length, `${code} has empty nextAction`).toBeGreaterThan(5);
      }
    });
  });

  // ── ResolvedError SHAPE ──────────────────────────────────────────────────

  describe("ResolvedError shape contract", () => {
    it("has all required fields", () => {
      const result = resolveFailure("TOUR_GEN.INTERNAL_ERROR", "en");
      expect(result).toHaveProperty("code");
      expect(result).toHaveProperty("entry");
      expect(result).toHaveProperty("userMessage");
      expect(result).toHaveProperty("nextAction");
      expect(result).toHaveProperty("suggestedAction");
      expect(result).toHaveProperty("allActions");
    });

    it("entry is the full ErrorContractEntry", () => {
      const result = resolveFailure("TOUR_GEN.INTERNAL_ERROR", "en");
      expect(result.entry).toHaveProperty("severity");
      expect(result.entry).toHaveProperty("category");
      expect(result.entry).toHaveProperty("recoverable");
      expect(result.entry).toHaveProperty("copy");
    });

    it("allActions is always a non-empty array", () => {
      for (const code of ALL_CONTRACT_CODES) {
        const result = resolveError(code);
        expect(result.allActions.length).toBeGreaterThanOrEqual(1);
      }
    });
  });
});
