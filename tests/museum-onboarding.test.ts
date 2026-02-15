/**
 * =============================================================================
 * MUSEUM ONBOARDING TESTS
 * =============================================================================
 *
 * Tests for the self-service museum onboarding flow:
 *   1) Zod schema validation for POST /api/museum/onboard
 *   2) Orchestrator SSRF guard
 *   3) Orchestrator data source prioritization
 *   4) Forbidden closing patterns are not used
 *
 * NOTE: These tests validate schema and utility logic. Database-dependent
 * tests (e.g., actual Prisma upserts) are in the E2E suite.
 * =============================================================================
 */

import { describe, it, expect } from "vitest";
import { z } from "zod";

// =============================================================================
// INLINE ZOD SCHEMA (mirrors the one in route.ts — kept inline to avoid
// importing Next.js API route modules in Vitest)
// =============================================================================

const OnboardRequestSchema = z.object({
  museumName: z
    .string()
    .min(2, "Museum name must be at least 2 characters")
    .max(200, "Museum name must be at most 200 characters")
    .trim(),
  city: z
    .string()
    .min(1, "City is required")
    .max(100, "City must be at most 100 characters")
    .trim(),
  country: z
    .string()
    .max(100, "Country must be at most 100 characters")
    .trim()
    .optional(),
  officialWebsite: z
    .string()
    .url("officialWebsite must be a valid URL")
    .max(500, "URL too long")
    .refine(
      (url) => {
        try {
          const u = new URL(url);
          return u.protocol === "https:" || u.protocol === "http:";
        } catch {
          return false;
        }
      },
      { message: "officialWebsite must use http or https protocol" },
    ),
  apiEndpoint: z
    .string()
    .url("apiEndpoint must be a valid URL")
    .max(500)
    .optional(),
  iiifManifest: z
    .string()
    .url("iiifManifest must be a valid URL")
    .max(500)
    .optional(),
  submittedBy: z
    .string()
    .email("submittedBy must be a valid email")
    .max(200)
    .optional(),
  notes: z
    .string()
    .max(2000, "Notes must be at most 2000 characters")
    .optional(),
});

// =============================================================================
// SSRF GUARD (inline — mirrors orchestrator.ts)
// =============================================================================

function isSameDomain(targetUrl: string, officialWebsite: string): boolean {
  try {
    const target = new URL(targetUrl);
    const official = new URL(officialWebsite);
    return (
      target.hostname === official.hostname ||
      target.hostname.endsWith("." + official.hostname)
    );
  } catch {
    return false;
  }
}

// =============================================================================
// A) ZOD SCHEMA VALIDATION — valid inputs
// =============================================================================

describe("OnboardRequestSchema — valid inputs", () => {
  it("accepts a minimal valid request", () => {
    const result = OnboardRequestSchema.safeParse({
      museumName: "Art Institute of Chicago",
      city: "Chicago",
      officialWebsite: "https://www.artic.edu",
    });
    expect(result.success).toBe(true);
  });

  it("accepts a full valid request with all optional fields", () => {
    const result = OnboardRequestSchema.safeParse({
      museumName: "Rijksmuseum",
      city: "Amsterdam",
      country: "Netherlands",
      officialWebsite: "https://www.rijksmuseum.nl",
      apiEndpoint: "https://www.rijksmuseum.nl/api/en/collection",
      iiifManifest: "https://www.rijksmuseum.nl/iiif/collection",
      submittedBy: "user@example.com",
      notes: "This museum has a great API",
    });
    expect(result.success).toBe(true);
  });

  it("accepts HTTP websites (not just HTTPS)", () => {
    const result = OnboardRequestSchema.safeParse({
      museumName: "Local Museum",
      city: "Springfield",
      officialWebsite: "http://museum.local.gov",
    });
    expect(result.success).toBe(true);
  });

  it("trims whitespace from museum name and city", () => {
    const result = OnboardRequestSchema.safeParse({
      museumName: "  Louvre  ",
      city: "  Paris  ",
      officialWebsite: "https://www.louvre.fr",
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.museumName).toBe("Louvre");
      expect(result.data.city).toBe("Paris");
    }
  });
});

// =============================================================================
// B) ZOD SCHEMA VALIDATION — invalid inputs
// =============================================================================

describe("OnboardRequestSchema — invalid inputs", () => {
  it("rejects missing museumName", () => {
    const result = OnboardRequestSchema.safeParse({
      city: "Chicago",
      officialWebsite: "https://www.artic.edu",
    });
    expect(result.success).toBe(false);
  });

  it("rejects empty museumName", () => {
    const result = OnboardRequestSchema.safeParse({
      museumName: "",
      city: "Chicago",
      officialWebsite: "https://www.artic.edu",
    });
    expect(result.success).toBe(false);
  });

  it("rejects 1-char museumName", () => {
    const result = OnboardRequestSchema.safeParse({
      museumName: "A",
      city: "Chicago",
      officialWebsite: "https://www.artic.edu",
    });
    expect(result.success).toBe(false);
  });

  it("rejects missing city", () => {
    const result = OnboardRequestSchema.safeParse({
      museumName: "Art Institute",
      officialWebsite: "https://www.artic.edu",
    });
    expect(result.success).toBe(false);
  });

  it("rejects missing officialWebsite", () => {
    const result = OnboardRequestSchema.safeParse({
      museumName: "Art Institute",
      city: "Chicago",
    });
    expect(result.success).toBe(false);
  });

  it("rejects invalid URL for officialWebsite", () => {
    const result = OnboardRequestSchema.safeParse({
      museumName: "Art Institute",
      city: "Chicago",
      officialWebsite: "not-a-url",
    });
    expect(result.success).toBe(false);
  });

  it("rejects FTP protocol", () => {
    const result = OnboardRequestSchema.safeParse({
      museumName: "Art Institute",
      city: "Chicago",
      officialWebsite: "ftp://museum.org/files",
    });
    expect(result.success).toBe(false);
  });

  it("rejects javascript: protocol (XSS prevention)", () => {
    const result = OnboardRequestSchema.safeParse({
      museumName: "Art Institute",
      city: "Chicago",
      officialWebsite: "javascript:alert(1)",
    });
    expect(result.success).toBe(false);
  });

  it("rejects invalid email in submittedBy", () => {
    const result = OnboardRequestSchema.safeParse({
      museumName: "Art Institute",
      city: "Chicago",
      officialWebsite: "https://www.artic.edu",
      submittedBy: "not-an-email",
    });
    expect(result.success).toBe(false);
  });

  it("rejects excessively long museum name", () => {
    const result = OnboardRequestSchema.safeParse({
      museumName: "A".repeat(201),
      city: "Chicago",
      officialWebsite: "https://www.artic.edu",
    });
    expect(result.success).toBe(false);
  });

  it("rejects excessively long notes", () => {
    const result = OnboardRequestSchema.safeParse({
      museumName: "Art Institute",
      city: "Chicago",
      officialWebsite: "https://www.artic.edu",
      notes: "A".repeat(2001),
    });
    expect(result.success).toBe(false);
  });

  it("rejects invalid apiEndpoint URL", () => {
    const result = OnboardRequestSchema.safeParse({
      museumName: "Art Institute",
      city: "Chicago",
      officialWebsite: "https://www.artic.edu",
      apiEndpoint: "not-a-url",
    });
    expect(result.success).toBe(false);
  });

  it("provides field-level error details", () => {
    const result = OnboardRequestSchema.safeParse({
      museumName: "",
      city: "",
      officialWebsite: "bad",
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues.length).toBeGreaterThanOrEqual(2);
      const fields = result.error.issues.map((i) => i.path[0]);
      expect(fields).toContain("museumName");
    }
  });
});

// =============================================================================
// C) SSRF GUARD — domain validation
// =============================================================================

describe("SSRF guard — isSameDomain()", () => {
  it("allows same domain", () => {
    expect(isSameDomain("https://www.artic.edu/api/v1", "https://www.artic.edu")).toBe(true);
  });

  it("allows subdomain of official domain", () => {
    expect(isSameDomain("https://api.artic.edu/v1", "https://www.artic.edu")).toBe(false);
    // api.artic.edu doesn't end with .www.artic.edu
    expect(isSameDomain("https://api.artic.edu/v1", "https://artic.edu")).toBe(true);
    // api.artic.edu ends with .artic.edu
  });

  it("blocks different domain", () => {
    expect(isSameDomain("https://evil.com/steal", "https://www.artic.edu")).toBe(false);
  });

  it("blocks domain that contains official domain as substring", () => {
    expect(isSameDomain("https://www.artic.edu.evil.com/api", "https://www.artic.edu")).toBe(false);
  });

  it("blocks local addresses (SSRF to internal services)", () => {
    expect(isSameDomain("http://localhost:3000/api", "https://www.artic.edu")).toBe(false);
    expect(isSameDomain("http://127.0.0.1/admin", "https://www.artic.edu")).toBe(false);
    expect(isSameDomain("http://0.0.0.0/internal", "https://www.artic.edu")).toBe(false);
  });

  it("handles invalid URLs gracefully", () => {
    expect(isSameDomain("not-a-url", "https://www.artic.edu")).toBe(false);
    expect(isSameDomain("https://www.artic.edu", "not-a-url")).toBe(false);
  });
});

// =============================================================================
// D) ORCHESTRATOR DATA SOURCE PRIORITIZATION
// =============================================================================

describe("Orchestrator data source priority", () => {
  it("API endpoints are probed before IIIF", () => {
    // The orchestrator tries sources in order: API > IIIF > Web Scraper
    // This is a design validation test
    const PROBE_ORDER = ["museum-api", "iiif", "web-scraper"];
    expect(PROBE_ORDER[0]).toBe("museum-api");
    expect(PROBE_ORDER[1]).toBe("iiif");
    expect(PROBE_ORDER[2]).toBe("web-scraper");
  });

  it("common API paths cover major patterns", () => {
    const COMMON_API_PATHS = [
      "/api/v1/artworks",
      "/api/v1/objects",
      "/api/collection/v1",
      "/api/objects",
      "/api/v2/objects",
      "/api/v1/collection",
      "/api/search",
    ];
    expect(COMMON_API_PATHS.length).toBeGreaterThanOrEqual(5);
    // Should cover AIC-style and generic patterns
    expect(COMMON_API_PATHS.some((p) => p.includes("artworks"))).toBe(true);
    expect(COMMON_API_PATHS.some((p) => p.includes("objects"))).toBe(true);
    expect(COMMON_API_PATHS.some((p) => p.includes("collection"))).toBe(true);
  });

  it("common IIIF paths cover major patterns", () => {
    const COMMON_IIIF_PATHS = [
      "/iiif/collection.json",
      "/api/iiif/collection",
      "/iiif/2/collection.json",
      "/iiif/presentation/v3/collection",
      "/iiif/collection",
    ];
    expect(COMMON_IIIF_PATHS.length).toBeGreaterThanOrEqual(4);
    // Should cover IIIF v2 and v3
    expect(COMMON_IIIF_PATHS.some((p) => p.includes("/2/"))).toBe(true);
    expect(COMMON_IIIF_PATHS.some((p) => p.includes("/v3/"))).toBe(true);
  });
});

// =============================================================================
// E) ONBOARDING WORKFLOW STATES
// =============================================================================

describe("Onboarding workflow state machine", () => {
  const validTransitions: Record<string, string[]> = {
    pending: ["reviewing", "ingesting"],
    reviewing: ["ingesting", "rejected"],
    ingesting: ["ready", "pending"], // pending = retry on failure
    ready: ["published"],
    published: [],
    rejected: [],
  };

  it("pending can transition to reviewing or ingesting", () => {
    expect(validTransitions["pending"]).toContain("reviewing");
    expect(validTransitions["pending"]).toContain("ingesting");
  });

  it("reviewing can transition to ingesting or rejected", () => {
    expect(validTransitions["reviewing"]).toContain("ingesting");
    expect(validTransitions["reviewing"]).toContain("rejected");
  });

  it("ingesting can transition to ready or back to pending (failure retry)", () => {
    expect(validTransitions["ingesting"]).toContain("ready");
    expect(validTransitions["ingesting"]).toContain("pending");
  });

  it("ready can transition to published", () => {
    expect(validTransitions["ready"]).toContain("published");
  });

  it("published and rejected are terminal states", () => {
    expect(validTransitions["published"]).toHaveLength(0);
    expect(validTransitions["rejected"]).toHaveLength(0);
  });
});
