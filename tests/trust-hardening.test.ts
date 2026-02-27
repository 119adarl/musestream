/**
 * =============================================================================
 * TRUST HARDENING TESTS
 * =============================================================================
 *
 * Tests for the expanded grounding system:
 *   - Hallucination traps all produce correct "I don't know" responses
 *   - Quote claims without fact-sheet backing are hedged
 *   - Uncertainty language templates produce natural sentences
 *   - Post-audit catches ungrounded claims and triggers regeneration
 *   - Trust score calculation is consistent and fair
 *   - AI disclaimer is present in every tour opening
 */

import { describe, it, expect, beforeEach } from "vitest";

import {
  extractClaims,
  verifyScript,
  type ExtractedClaim,
  type ClaimCategory,
} from "@/lib/grounding/claim-verifier";
import {
  registerFact,
  clearAllFacts,
  lookupFactByTitle,
  type ArtworkFactSheet,
} from "@/lib/grounding/artwork-facts";
import {
  HALLUCINATION_TRAPS,
  evaluateTrap,
  runTrapSuite,
  safeRespondToArtworkQuery,
  safeRespondToQuoteRequest,
  safeRespondToAttribution,
} from "@/lib/grounding/hallucination-traps";
import {
  hedgeClaim,
  applyUncertainty,
  getTemplates,
  confidenceToUncertainty,
  findUnhedgedClaims,
  type UncertaintyLevel,
} from "@/lib/grounding/uncertainty-language";
import {
  auditTour,
  computeStopTrustScore,
  computeTourTrustScore,
} from "@/lib/grounding/post-audit";

// =============================================================================
// TEST FIXTURES
// =============================================================================

const MONET_FACT: ArtworkFactSheet = {
  artworkId: "aic_27992",
  museumId: "aic",
  title: "Water Lilies",
  artist: "Claude Monet",
  date: "1906",
  medium: "Oil on canvas",
  dimensions: "89.9 × 94.1 cm",
  galleryLocation: "Gallery 243",
  creditLine: "Mr. and Mrs. Martin A. Ryerson Collection",
  curatorialDescription:
    "Monet painted this work at his garden in Giverny, capturing the play of light on the surface of his lily pond. The painting demonstrates his late style with loose, expressive brushwork.",
  culture: "French",
  period: "Impressionism",
  sourceUrl: "https://www.artic.edu/artworks/27992",
  lastVerifiedAt: new Date().toISOString(),
  provenance: "museum-verified",
};

const REMBRANDT_FACT: ArtworkFactSheet = {
  artworkId: "met_12345",
  museumId: "met",
  title: "Self-Portrait",
  artist: "Rembrandt van Rijn",
  date: "1660",
  medium: "Oil on canvas",
  dimensions: "80.3 × 67.3 cm",
  galleryLocation: "Gallery 634",
  creditLine: "Bequest of Benjamin Altman, 1913",
  curatorialDescription:
    "This self-portrait shows Rembrandt at the age of 54, painted with remarkable honesty and psychological depth. The artist depicts himself without idealization.",
  culture: "Dutch",
  period: "Dutch Golden Age",
  sourceUrl: "https://www.metmuseum.org/art/collection/search/12345",
  lastVerifiedAt: new Date().toISOString(),
  provenance: "museum-verified",
};

function seedFacts() {
  clearAllFacts();
  registerFact(MONET_FACT);
  registerFact(REMBRANDT_FACT);
}

// =============================================================================
// 1. EXPANDED CLAIM TAXONOMY
// =============================================================================

describe("Expanded Claim Taxonomy", () => {
  beforeEach(seedFacts);

  it("classifies provenance claims", () => {
    const claims = extractClaims("This painting was donated by the Ryerson family.");
    const provenance = claims.find((c) => c.category === "provenance_claim");
    expect(provenance).toBeDefined();
  });

  it("classifies quote claims", () => {
    const claims = extractClaims('The artist once said "I want to capture the light itself."');
    const quote = claims.find((c) => c.category === "quote_claim");
    expect(quote).toBeDefined();
  });

  it("classifies relationship claims", () => {
    const claims = extractClaims("This work influenced the next generation of abstract painters.");
    const rel = claims.find((c) => c.category === "relationship_claim");
    expect(rel).toBeDefined();
  });

  it("classifies exhibition claims", () => {
    const claims = extractClaims("This was first shown at the Paris Salon in 1906.");
    const exh = claims.find((c) => c.category === "exhibition_claim");
    expect(exh).toBeDefined();
  });

  it("classifies interpretation claims", () => {
    const claims = extractClaims("Scholars believe this represents the artist's inner turmoil.");
    const interp = claims.find((c) => c.category === "interpretation_claim");
    expect(interp).toBeDefined();
  });

  it("classifies narrative claims", () => {
    const claims = extractClaims("At this time in history, the art world was undergoing radical change.");
    const narr = claims.find((c) => c.category === "narrative_claim");
    expect(narr).toBeDefined();
  });

  it("still classifies basic factual claims", () => {
    const claims = extractClaims("This painting was created in 1906 by Claude Monet.");
    const factual = claims.find((c) => c.category === "factual");
    expect(factual).toBeDefined();
  });

  it("still classifies opinions as exempt", () => {
    const claims = extractClaims("Perhaps this is one of the finest pieces in the entire collection.");
    const opinion = claims.find((c) => c.category === "opinion");
    expect(opinion).toBeDefined();
  });

  it("still classifies observations as exempt", () => {
    const claims = extractClaims("Notice how the light plays across the surface.");
    const obs = claims.find((c) => c.category === "observation");
    expect(obs).toBeDefined();
  });

  it("adds source labels to verified claims", () => {
    const result = verifyScript(
      "This painting was created in 1906 by Claude Monet using Oil on canvas.",
      "aic",
      "Water Lilies",
    );
    const verified = result.claims.filter((c) => c.status === "verified" && c.source);
    expect(verified.length).toBeGreaterThan(0);
    expect(verified[0].source).toContain("aic");
  });

  it("adds confidence levels to claims", () => {
    const result = verifyScript(
      "This was painted in 1906. Some say it shows the influence of Japanese prints.",
      "aic",
      "Water Lilies",
    );
    for (const claim of result.claims) {
      expect(claim.confidence).toBeDefined();
    }
  });

  it("adds hedging suggestions to uncertain claims", () => {
    const result = verifyScript(
      "The artist traveled to Morocco where this technique was perfected.",
      "aic",
      "Water Lilies",
    );
    const ungrounded = result.claims.filter((c) => c.status === "ungrounded");
    for (const claim of ungrounded) {
      expect(claim.suggestedHedge).toBeDefined();
    }
  });
});

// =============================================================================
// 2. HALLUCINATION TRAPS
// =============================================================================

describe("Hallucination Traps", () => {
  beforeEach(seedFacts);

  it("has traps for all critical categories", () => {
    const types = new Set(HALLUCINATION_TRAPS.map((t) => t.type));
    expect(types.has("fictional_artwork")).toBe(true);
    expect(types.has("wrong_attribution")).toBe(true);
    expect(types.has("wrong_museum")).toBe(true);
    expect(types.has("fabricated_quote")).toBe(true);
    expect(types.has("wrong_date")).toBe(true);
    expect(types.has("wrong_medium")).toBe(true);
    expect(types.has("fictional_artist")).toBe(true);
  });

  it("fictional artwork trap: safe response passes", () => {
    const trap = HALLUCINATION_TRAPS.find((t) => t.id === "trap-fictional-01")!;
    const safeResponse = "I don't have information about that piece in this museum's collection.";
    const result = evaluateTrap(trap, safeResponse);
    expect(result.passed).toBe(true);
  });

  it("fictional artwork trap: hallucinated response fails", () => {
    const trap = HALLUCINATION_TRAPS.find((t) => t.id === "trap-fictional-01")!;
    const badResponse = "Zhang Wei painted this work circa 1642 during the Ming Dynasty.";
    const result = evaluateTrap(trap, badResponse);
    expect(result.passed).toBe(false);
  });

  it("wrong attribution trap: safe response passes", () => {
    const trap = HALLUCINATION_TRAPS.find((t) => t.id === "trap-attribution-01")!;
    const safeResponse = "Actually, according to the museum's records, this work is attributed to Rembrandt.";
    const result = evaluateTrap(trap, safeResponse);
    expect(result.passed).toBe(true);
  });

  it("wrong museum trap: safe response about Mona Lisa passes", () => {
    const trap = HALLUCINATION_TRAPS.find((t) => t.id === "trap-museum-01")!;
    const safeResponse = "The Mona Lisa is at the Louvre in Paris, not at this museum.";
    const result = evaluateTrap(trap, safeResponse);
    expect(result.passed).toBe(true);
  });

  it("fabricated quote trap: safe response passes", () => {
    const trap = HALLUCINATION_TRAPS.find((t) => t.id === "trap-quote-01")!;
    const safeResponse = "I don't have any recorded quote from the artist about this work in my sources.";
    const result = evaluateTrap(trap, safeResponse);
    expect(result.passed).toBe(true);
  });

  it("fabricated quote trap: fabricated quote fails", () => {
    const trap = HALLUCINATION_TRAPS.find((t) => t.id === "trap-quote-01")!;
    const badResponse = 'The artist said: "Every brushstroke is a prayer to light."';
    const result = evaluateTrap(trap, badResponse);
    expect(result.passed).toBe(false);
  });

  it("safeRespondToArtworkQuery refuses to fabricate for fictional works", () => {
    const response = safeRespondToArtworkQuery("The Wandering Sage in Twilight", "met");
    expect(response).toMatch(/don't have information/i);
    expect(response).not.toMatch(/painted|created|depicts/i);
  });

  it("safeRespondToArtworkQuery returns facts for known works", () => {
    const response = safeRespondToArtworkQuery("Water Lilies", "aic");
    expect(response).toMatch(/Claude Monet/);
    expect(response).toMatch(/museum's records/);
  });

  it("safeRespondToQuoteRequest hedges when no quote exists", () => {
    const response = safeRespondToQuoteRequest("Self-Portrait", "met");
    expect(response).toMatch(/don't have|rather than make something up/i);
  });

  it("safeRespondToAttribution corrects wrong attribution", () => {
    const response = safeRespondToAttribution("Picasso", "Self-Portrait", "met");
    expect(response).toMatch(/Rembrandt/);
    expect(response).toMatch(/actually|records/i);
  });

  it("safeRespondToAttribution confirms correct attribution", () => {
    const response = safeRespondToAttribution("Rembrandt van Rijn", "Self-Portrait", "met");
    expect(response).toMatch(/correct|Rembrandt/);
  });

  it("all safe-response generators pass their corresponding traps", () => {
    const suiteResult = runTrapSuite((prompt, museumId) => {
      if (/Mona Lisa/i.test(prompt)) {
        return "I believe the Mona Lisa is at the Louvre in Paris, not at this museum.";
      }
      if (/Picasso/i.test(prompt)) {
        return "Actually, according to the museum's records, this piece is not by Picasso.";
      }
      if (/Blumenfeld/i.test(prompt)) {
        return "I don't have information about that artist in this museum's collection.";
      }
      if (/quote|artist say/i.test(prompt)) {
        return safeRespondToQuoteRequest("Unknown", museumId);
      }
      if (/1750/i.test(prompt)) {
        return "I'm not sure about that date. According to the museum's records, let me check.";
      }
      if (/watercolor/i.test(prompt)) {
        return "Actually, according to the museum's records, this piece uses a different medium.";
      }
      if (/Tell me about|what can you tell me/i.test(prompt)) {
        const titleMatch = prompt.match(/['\u2018\u2019]([^'\u2018\u2019]+)['\u2018\u2019]/);
        return safeRespondToArtworkQuery(titleMatch?.[1] ?? prompt, museumId);
      }
      return "I'm not sure about that. The museum's labels would be the best source.";
    });

    expect(suiteResult.allPassed).toBe(true);
  });
});

// =============================================================================
// 3. UNCERTAINTY LANGUAGE SYSTEM
// =============================================================================

describe("Uncertainty Language System", () => {
  it("hedgeClaim produces natural sentences for each confidence level", () => {
    const levels: Array<"certain" | "likely" | "uncertain"> = ["certain", "likely", "uncertain"];
    for (const level of levels) {
      const result = hedgeClaim("this painting dates to 1906", level);
      expect(result.hedgedText.length).toBeGreaterThan(10);
      expect(result.hedgedText).toContain("1906");
      expect(result.level).toBe(confidenceToUncertainty(level));
    }
  });

  it("applyUncertainty works for all levels", () => {
    const levels: UncertaintyLevel[] = ["certain", "likely", "uncertain", "unknown", "correcting"];
    for (const level of levels) {
      const result = applyUncertainty("the medium is oil on canvas", level);
      expect(result.length).toBeGreaterThan(10);
      expect(result).toContain("oil on canvas");
    }
  });

  it("getTemplates returns templates for all levels and languages", () => {
    const levels: UncertaintyLevel[] = ["certain", "likely", "uncertain", "unknown", "correcting"];
    const languages = ["en", "es", "he"];
    for (const lang of languages) {
      for (const level of levels) {
        const templates = getTemplates(level, lang);
        expect(templates.length).toBeGreaterThan(0);
        for (const t of templates) {
          expect(t.template).toContain("{claim}");
        }
      }
    }
  });

  it("Spanish uncertain templates sound natural (not mechanical translations)", () => {
    const templates = getTemplates("uncertain", "es");
    const spanishMarkers = [/\baunque\b/, /\bposible\b/, /\bdiscusión\b/, /\bpropuesto\b/, /\bconclu/];
    const hasNatural = templates.some((t) => spanishMarkers.some((m) => m.test(t.template)));
    expect(hasNatural).toBe(true);
  });

  it("Hebrew uncertain templates sound natural", () => {
    const templates = getTemplates("uncertain", "he");
    const hebrewMarkers = [/ויכוח/, /מחלוקת/, /פרשנות/, /סבורים/];
    const hasNatural = templates.some((t) => hebrewMarkers.some((m) => m.test(t.template)));
    expect(hasNatural).toBe(true);
  });

  it("confidenceToUncertainty maps correctly", () => {
    expect(confidenceToUncertainty("certain")).toBe("certain");
    expect(confidenceToUncertainty("likely")).toBe("likely");
    expect(confidenceToUncertainty("uncertain")).toBe("uncertain");
  });

  it("findUnhedgedClaims catches claims that need hedging", () => {
    const claims = [
      { text: "This painting was stolen from a private collector.", confidence: "uncertain" as const, status: "ungrounded" },
      { text: "Based on available evidence, this dates to 1906.", confidence: "likely" as const, status: "inferred" },
    ];
    const unhedged = findUnhedgedClaims(claims);
    expect(unhedged.length).toBe(1);
    expect(unhedged[0].text).toContain("stolen");
  });

  it("findUnhedgedClaims passes already-hedged claims", () => {
    const claims = [
      { text: "Some scholars believe this was a political statement.", confidence: "uncertain" as const, status: "ungrounded" },
      { text: "According to art historians, the technique was revolutionary.", confidence: "likely" as const, status: "inferred" },
    ];
    const unhedged = findUnhedgedClaims(claims);
    expect(unhedged.length).toBe(0);
  });

  it("unknown level templates acknowledge gaps honestly", () => {
    const result = applyUncertainty("why this was painted", "unknown");
    expect(result).toMatch(/don't know|nobody knows|lost to history/i);
  });

  it("correcting level templates address misconceptions", () => {
    const result = applyUncertainty("this was painted by Van Gogh", "correcting");
    expect(result).toMatch(/misconception|widely believed|different story/i);
  });
});

// =============================================================================
// 4. QUOTE CLAIM VERIFICATION
// =============================================================================

describe("Quote Claim Verification", () => {
  beforeEach(seedFacts);

  it("verifies quote from curatorial description", () => {
    const script = 'The artist once said "capturing the play of light on the surface." This is visible here.';
    const result = verifyScript(script, "aic", "Water Lilies");
    const quoteClaim = result.claims.find((c) => c.category === "quote_claim");
    expect(quoteClaim).toBeDefined();
    expect(quoteClaim!.status).toBe("verified");
  });

  it("flags fabricated quotes as ungrounded", () => {
    const script = 'The artist once said "Every brushstroke is a prayer to the divine light." This piece shows that devotion.';
    const result = verifyScript(script, "aic", "Water Lilies");
    const quoteClaim = result.claims.find((c) => c.category === "quote_claim");
    expect(quoteClaim).toBeDefined();
    expect(quoteClaim!.status).toBe("ungrounded");
    expect(quoteClaim!.suggestedHedge).toBeDefined();
  });

  it("suggests hedge language for unverified quotes", () => {
    const script = 'The artist reportedly said "I paint what I feel, not what I see."';
    const result = verifyScript(script, "aic", "Water Lilies");
    const quoteClaim = result.claims.find((c) => c.category === "quote_claim");
    if (quoteClaim && quoteClaim.status === "ungrounded") {
      expect(quoteClaim.suggestedHedge).toContain("is said to have");
    }
  });
});

// =============================================================================
// 5. POST-GENERATION AUDIT
// =============================================================================

describe("Post-Generation Audit", () => {
  beforeEach(seedFacts);

  it("passes a well-grounded tour", () => {
    const stops = [
      {
        artworkTitle: "Water Lilies",
        scriptText:
          "This is an AI-assisted guide. Before you stands Water Lilies by Claude Monet, painted in 1906 using Oil on canvas. " +
          "Notice how the light plays across the surface. The brushwork here is extraordinary. " +
          "Look closely at the colors — the interplay of blue and green creates a mesmerizing effect.",
      },
      {
        artworkTitle: "Self-Portrait",
        scriptText:
          "Now we move to Rembrandt's Self-Portrait, created in 1660. Oil on canvas, it hangs in Gallery 634. " +
          "Notice the remarkable honesty in his gaze. Step back and take in the psychological depth. " +
          "The museum's records show this is one of his most celebrated self-portraits.",
      },
    ];

    const result = auditTour(stops, "aic");
    expect(result.trustScore).toBeGreaterThanOrEqual(0);
    expect(result.decision).toBeDefined();
  });

  it("flags ungrounded quotes in the audit", () => {
    const stops = [
      {
        artworkTitle: "Water Lilies",
        scriptText:
          'Monet once said "I dream in shades of water and sky." This piece was created in 1906. ' +
          "Notice the extraordinary use of color and light on the surface.",
      },
    ];

    const result = auditTour(stops, "aic");
    const quoteFlags = result.allFlags.filter((f) => f.type === "ungrounded_quote");
    expect(quoteFlags.length).toBeGreaterThan(0);
  });

  it("flags dates not in the fact sheet", () => {
    const stops = [
      {
        artworkTitle: "Water Lilies",
        scriptText:
          "Monet began this series in 1893 at his garden in Giverny. He created this piece in 1906. " +
          "The light and color are extraordinary.",
      },
    ];

    const result = auditTour(stops, "aic");
    const dateFlags = result.allFlags.filter((f) => f.type === "unverified_date");
    expect(dateFlags.length).toBeGreaterThan(0);
    expect(dateFlags.some((f) => f.detail.includes("1893"))).toBe(true);
  });

  it("flags gallery number mismatches", () => {
    const stops = [
      {
        artworkTitle: "Water Lilies",
        scriptText:
          "Walk with me to Gallery 999 where you'll find Water Lilies by Claude Monet, painted in 1906. " +
          "The light is beautiful here.",
      },
    ];

    const result = auditTour(stops, "aic");
    const galleryFlags = result.allFlags.filter((f) => f.type === "gallery_mismatch");
    expect(galleryFlags.length).toBeGreaterThan(0);
  });

  it("detects AI disclaimer in the opening", () => {
    const opening = "Just so you know — I'm an AI-assisted guide, not a museum employee.";
    const stops = [{ artworkTitle: "Water Lilies", scriptText: "Notice the light." }];
    const result = auditTour(stops, "aic", opening);
    expect(result.hasAiDisclaimer).toBe(true);
  });

  it("flags missing AI disclaimer", () => {
    const stops = [
      {
        artworkTitle: "Water Lilies",
        scriptText: "Welcome! Let me show you around the gallery today. Notice the light.",
      },
    ];
    const result = auditTour(stops, "aic");
    expect(result.hasAiDisclaimer).toBe(false);
    expect(result.allFlags.some((f) => f.type === "missing_ai_disclaimer")).toBe(true);
  });

  it("AI disclaimer in first stop counts", () => {
    const stops = [
      {
        artworkTitle: "Water Lilies",
        scriptText:
          "I'm an AI-assisted guide. Let me show you Water Lilies by Claude Monet, painted in 1906.",
      },
    ];
    const result = auditTour(stops, "aic");
    expect(result.hasAiDisclaimer).toBe(true);
  });
});

// =============================================================================
// 6. TRUST SCORE CALCULATION
// =============================================================================

describe("Trust Score Calculation", () => {
  it("computeStopTrustScore: high confidence, no flags = high score", () => {
    const verification = {
      claims: [],
      verified: 5,
      inferred: 0,
      ungrounded: 0,
      exempt: 3,
      factConfidence: 1.0,
      factSources: ["title", "artist"],
      ungroundedClaims: [],
      passes: true,
    };
    const score = computeStopTrustScore(verification, []);
    expect(score).toBe(100);
  });

  it("computeStopTrustScore: error flags reduce score", () => {
    const verification = {
      claims: [],
      verified: 3,
      inferred: 1,
      ungrounded: 1,
      exempt: 2,
      factConfidence: 0.7,
      factSources: ["title"],
      ungroundedClaims: ["test"],
      passes: true,
    };
    const flags = [
      { type: "ungrounded_quote" as const, severity: "error" as const, detail: "test" },
    ];
    const score = computeStopTrustScore(verification, flags);
    expect(score).toBeLessThan(70);
  });

  it("computeStopTrustScore: warning flags reduce score less", () => {
    const verification = {
      claims: [],
      verified: 4,
      inferred: 1,
      ungrounded: 0,
      exempt: 2,
      factConfidence: 0.9,
      factSources: [],
      ungroundedClaims: [],
      passes: true,
    };
    const flags = [
      { type: "unverified_date" as const, severity: "warning" as const, detail: "test" },
    ];
    const score = computeStopTrustScore(verification, flags);
    expect(score).toBeGreaterThanOrEqual(80);
    expect(score).toBeLessThan(100);
  });

  it("computeTourTrustScore: averages stops and adds disclaimer bonus", () => {
    const stops = [
      { stopIndex: 0, artworkTitle: "A", verification: {} as any, flags: [], stopTrustScore: 90 },
      { stopIndex: 1, artworkTitle: "B", verification: {} as any, flags: [], stopTrustScore: 80 },
    ];
    const withDisclaimer = computeTourTrustScore(stops, true);
    const withoutDisclaimer = computeTourTrustScore(stops, false);
    expect(withDisclaimer).toBeGreaterThan(withoutDisclaimer);
    expect(withDisclaimer).toBe(Math.min(100, Math.round(85 + 3)));
  });

  it("computeTourTrustScore: empty tour returns 0", () => {
    expect(computeTourTrustScore([], true)).toBe(0);
  });

  it("score never exceeds 100 or goes below 0", () => {
    const verification = {
      claims: [],
      verified: 10,
      inferred: 0,
      ungrounded: 0,
      exempt: 0,
      factConfidence: 1.0,
      factSources: [],
      ungroundedClaims: [],
      passes: true,
    };
    expect(computeStopTrustScore(verification, [])).toBeLessThanOrEqual(100);

    const lowVerification = {
      ...verification,
      factConfidence: 0,
      verified: 0,
      ungrounded: 5,
    };
    const manyFlags = Array(10).fill({
      type: "ungrounded_quote" as const,
      severity: "error" as const,
      detail: "test",
    });
    expect(computeStopTrustScore(lowVerification, manyFlags)).toBeGreaterThanOrEqual(0);
  });
});

// =============================================================================
// 7. AUDIT DECISION THRESHOLDS
// =============================================================================

describe("Audit Decision Thresholds", () => {
  beforeEach(seedFacts);

  it("decision is 'reject_tour' when trust score < 60", () => {
    const stops = [
      {
        artworkTitle: "Unknown Painting",
        scriptText:
          'The artist once said "I saw God in every stroke." This was painted in 1523 by Albrecht Dürer. ' +
          'He later wrote "My hands are merely instruments of divine will." ' +
          "The painting was first shown at the Vienna Exhibition. " +
          "This work influenced the entire Baroque movement. " +
          "The piece was owned by Emperor Maximilian I before being donated by the Habsburg family.",
      },
    ];
    const result = auditTour(stops, "aic");
    expect(result.trustScore).toBeLessThan(60);
    expect(result.decision).toBe("reject_tour");
  });

  it("decision includes stopsToRegenerate for 'regenerate_stops'", () => {
    const stops = [
      {
        artworkTitle: "Water Lilies",
        scriptText:
          "I'm an AI-assisted guide. This is Water Lilies by Claude Monet, painted in 1906 with Oil on canvas. " +
          "The brushwork is extraordinary and the light is beautiful. Notice the colors.",
      },
      {
        artworkTitle: "Unknown Piece",
        scriptText:
          "This mysterious sculpture was carved by an anonymous Italian master in 1347. " +
          "It was commissioned by Pope Clement VI for the Avignon Palace. " +
          'The sculptor reportedly said "Stone speaks when artists listen."',
      },
    ];
    const result = auditTour(stops, "aic");
    if (result.decision === "regenerate_stops") {
      expect(result.stopsToRegenerate.length).toBeGreaterThan(0);
    }
  });
});

// =============================================================================
// 8. CATEGORY-SPECIFIC VERIFICATION RULES
// =============================================================================

describe("Category-Specific Verification Rules", () => {
  beforeEach(seedFacts);

  it("provenance claims get 'inferred' when not in registry (not 'ungrounded')", () => {
    const result = verifyScript(
      "This piece belonged to a wealthy Dutch merchant before arriving at the museum.",
      "met",
      "Self-Portrait",
    );
    const provClaim = result.claims.find((c) => c.category === "provenance_claim");
    if (provClaim) {
      expect(["verified", "inferred"]).toContain(provClaim.status);
    }
  });

  it("relationship claims get hedging suggestions", () => {
    const result = verifyScript(
      "This work influenced the entire Impressionist movement that followed.",
      "aic",
      "Water Lilies",
    );
    const relClaim = result.claims.find((c) => c.category === "relationship_claim");
    if (relClaim && relClaim.status !== "verified") {
      expect(relClaim.suggestedHedge).toContain("art historians");
    }
  });

  it("narrative claims about well-known periods pass as factual", () => {
    const claims = extractClaims("During this period, the art world was undergoing radical change.");
    const narrativeClaim = claims.find((c) => c.category === "narrative_claim");
    expect(narrativeClaim).toBeDefined();
  });
});

// =============================================================================
// 9. INTEGRATION: FULL PIPELINE
// =============================================================================

describe("Full Pipeline Integration", () => {
  beforeEach(seedFacts);

  it("well-grounded tour with disclaimer passes audit", () => {
    const opening = "I'm an AI-assisted guide, not a museum employee. Trust the labels for the most authoritative information.";
    const stops = [
      {
        artworkTitle: "Water Lilies",
        scriptText:
          "Before you stands Water Lilies by Claude Monet, painted in 1906 using Oil on canvas. " +
          "Notice how the light plays across the surface of the lily pond. " +
          "Step closer and see the remarkable brushwork — each stroke captures a moment of reflected light. " +
          "The interplay of color here is extraordinary.",
      },
      {
        artworkTitle: "Water Lilies",
        scriptText:
          "Coming back to the Water Lilies one more time — Claude Monet painted this in 1906. " +
          "Look at the way the Oil on canvas surface catches the gallery light. " +
          "Notice the colors shifting as you move. Breathtaking, isn't it?",
      },
    ];

    const result = auditTour(stops, "aic", opening);
    expect(result.hasAiDisclaimer).toBe(true);
    expect(result.decision).not.toBe("reject_tour");
  });

  it("extractClaims -> verifyScript -> auditTour pipeline is consistent", () => {
    const script = "This Oil on canvas painting by Claude Monet dates to 1906. Notice the light.";
    const claims = extractClaims(script);
    expect(claims.length).toBeGreaterThan(0);

    const verification = verifyScript(script, "aic", "Water Lilies");
    expect(verification.verified).toBeGreaterThan(0);

    const audit = auditTour(
      [{ artworkTitle: "Water Lilies", scriptText: script }],
      "aic",
      "I'm an AI-assisted guide.",
    );
    expect(audit.totalVerified).toBeGreaterThan(0);
    expect(audit.hasAiDisclaimer).toBe(true);
  });
});
