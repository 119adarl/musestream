import { describe, it, expect } from "vitest";
import {
  generatePartnershipContract,
  validateContractTerms,
  getTierComparisonSummary,
  type ContractParty,
  type ContractTerms,
} from "../src/lib/b2b-os/partnership-contract";

const SAMPLE_MUSEUM: ContractParty = {
  legalName: "Museo Nacional de Antropología, A.C.",
  address: "Av. Paseo de la Reforma s/n",
  city: "Mexico City",
  state: "CDMX",
  country: "Mexico",
  postalCode: "11560",
  contactName: "María García López",
  contactEmail: "mgarcia@mna.gob.mx",
  contactTitle: "Director of Digital Strategy",
};

function makeTerms(tier: "explore" | "growth" | "enterprise"): ContractTerms {
  return {
    tier,
    startDate: "2026-04-01",
    endDate: "",
    autoRenew: true,
    governingLaw: "the State of California, United States",
    arbitrationVenue: "San Francisco, California",
  };
}

// =============================================================================
// CONTRACT GENERATION
// =============================================================================

describe("Partnership contract generation", () => {
  it("generates a valid Explore tier contract", () => {
    const contract = generatePartnershipContract(SAMPLE_MUSEUM, makeTerms("explore"));

    expect(contract.id).toMatch(/^MS-\d{8}-[A-Z0-9]+$/);
    expect(contract.version).toBeTruthy();
    expect(contract.tier).toBe("explore");
    expect(contract.museum.legalName).toBe(SAMPLE_MUSEUM.legalName);
    expect(contract.provider.legalName).toBe("MuseStream, Inc.");
    expect(contract.sections.length).toBeGreaterThanOrEqual(10);
    expect(contract.exhibits.length).toBe(2);
    expect(contract.fullText.length).toBeGreaterThan(5000);
  });

  it("generates a valid Growth tier contract", () => {
    const contract = generatePartnershipContract(SAMPLE_MUSEUM, makeTerms("growth"));

    expect(contract.tier).toBe("growth");
    expect(contract.fullText).toContain("$499");
    expect(contract.fullText).toContain("12 months");
    expect(contract.fullText).toContain("99.5%");
  });

  it("generates a valid Enterprise tier contract", () => {
    const contract = generatePartnershipContract(SAMPLE_MUSEUM, makeTerms("enterprise"));

    expect(contract.tier).toBe("enterprise");
    expect(contract.fullText).toContain("99.9%");
    expect(contract.fullText).toContain("24 months");
    expect(contract.fullText).toContain("co-owned");
  });

  it("includes museum name throughout the contract", () => {
    const contract = generatePartnershipContract(SAMPLE_MUSEUM, makeTerms("growth"));
    const occurrences = contract.fullText.split(SAMPLE_MUSEUM.legalName).length - 1;
    expect(occurrences).toBeGreaterThanOrEqual(3);
  });

  it("includes all required sections", () => {
    const contract = generatePartnershipContract(SAMPLE_MUSEUM, makeTerms("growth"));
    const sectionTitles = contract.sections.map(s => s.title);

    expect(sectionTitles).toContain("DEFINITIONS");
    expect(sectionTitles).toContain("SERVICES");
    expect(sectionTitles).toContain("TERM AND TERMINATION");
    expect(sectionTitles).toContain("FEES AND PAYMENT");
    expect(sectionTitles).toContain("DATA OWNERSHIP, PRIVACY, AND SECURITY");
    expect(sectionTitles).toContain("SERVICE LEVEL AGREEMENT");
    expect(sectionTitles).toContain("INTELLECTUAL PROPERTY");
    expect(sectionTitles).toContain("REPRESENTATIONS AND WARRANTIES");
    expect(sectionTitles).toContain("LIMITATION OF LIABILITY AND INDEMNIFICATION");
    expect(sectionTitles).toContain("GENERAL PROVISIONS");
  });

  it("includes Exhibit A (Technical) and Exhibit B (DPA)", () => {
    const contract = generatePartnershipContract(SAMPLE_MUSEUM, makeTerms("growth"));

    expect(contract.exhibits[0].id).toBe("A");
    expect(contract.exhibits[0].title).toContain("TECHNICAL");
    expect(contract.exhibits[1].id).toBe("B");
    expect(contract.exhibits[1].title).toContain("DATA PROCESSING");
  });

  it("includes signature block", () => {
    const contract = generatePartnershipContract(SAMPLE_MUSEUM, makeTerms("growth"));

    expect(contract.signatureBlock.museumSignatory).toBe(SAMPLE_MUSEUM.contactName);
    expect(contract.signatureBlock.museumTitle).toBe(SAMPLE_MUSEUM.contactTitle);
    expect(contract.fullText).toContain("SIGNATURE PAGE");
    expect(contract.fullText).toContain("Signature: ____");
  });
});

// =============================================================================
// TIER-SPECIFIC CONTENT
// =============================================================================

describe("Tier-specific contract content", () => {
  it("Explore tier: free, no commitment, no revenue share", () => {
    const contract = generatePartnershipContract(SAMPLE_MUSEUM, makeTerms("explore"));
    const text = contract.fullText;

    expect(text).toContain("no cost");
    expect(text).toContain("No revenue sharing");
    expect(text).toContain("month-to-month");
  });

  it("Growth tier: includes co-branding and analytics features", () => {
    const contract = generatePartnershipContract(SAMPLE_MUSEUM, makeTerms("growth"));
    const text = contract.fullText;

    expect(text).toContain("Co-Brand");
    expect(text).toContain("Analytics");
    expect(text).toContain("15%");
  });

  it("Enterprise tier: includes white label, API, dedicated CSM", () => {
    const contract = generatePartnershipContract(SAMPLE_MUSEUM, makeTerms("enterprise"));
    const text = contract.fullText;

    expect(text).toContain("White Label");
    expect(text).toContain("API");
    expect(text).toContain("SSO");
    expect(text).toContain("dedicated");
  });

  it("SLA commitments differ by tier", () => {
    const explore = generatePartnershipContract(SAMPLE_MUSEUM, makeTerms("explore"));
    const growth = generatePartnershipContract(SAMPLE_MUSEUM, makeTerms("growth"));
    const enterprise = generatePartnershipContract(SAMPLE_MUSEUM, makeTerms("enterprise"));

    expect(explore.fullText).toContain("99.0%");
    expect(growth.fullText).toContain("99.5%");
    expect(enterprise.fullText).toContain("99.9%");
  });

  it("data retention differs by tier", () => {
    const explore = generatePartnershipContract(SAMPLE_MUSEUM, makeTerms("explore"));
    const enterprise = generatePartnershipContract(SAMPLE_MUSEUM, makeTerms("enterprise"));

    expect(explore.fullText).toContain("30 days");
    expect(enterprise.fullText).toContain("365 days");
  });
});

// =============================================================================
// CUSTOM TERMS
// =============================================================================

describe("Custom contract terms", () => {
  it("includes custom clauses in addendum", () => {
    const terms = makeTerms("growth");
    terms.customClauses = [
      "Museum retains right of first refusal on all narration content.",
      "Provider shall conduct quarterly on-site check-ins.",
    ];

    const contract = generatePartnershipContract(SAMPLE_MUSEUM, terms);
    expect(contract.fullText).toContain("CUSTOM CLAUSES");
    expect(contract.fullText).toContain("right of first refusal");
    expect(contract.fullText).toContain("quarterly on-site");
  });

  it("supports custom pricing for Enterprise", () => {
    const terms = makeTerms("enterprise");
    terms.customPricing = {
      monthlyFeeCents: 150000,
      setupFeeCents: 250000,
      revenueSharePct: 25,
    };

    const contract = generatePartnershipContract(SAMPLE_MUSEUM, terms);
    expect(contract.fullText).toContain("$1,500.00");
    expect(contract.fullText).toContain("$2,500.00");
    expect(contract.fullText).toContain("25%");
  });

  it("supports data residency region override", () => {
    const terms = makeTerms("enterprise");
    terms.dataResidencyRegion = "eu-central-1";

    const contract = generatePartnershipContract(SAMPLE_MUSEUM, terms);
    expect(contract.fullText).toContain("eu-central-1");
  });

  it("auto-renew vs no auto-renew produces different text", () => {
    const renewTerms = makeTerms("growth");
    renewTerms.autoRenew = true;
    const noRenewTerms = makeTerms("growth");
    noRenewTerms.autoRenew = false;

    const renew = generatePartnershipContract(SAMPLE_MUSEUM, renewTerms);
    const noRenew = generatePartnershipContract(SAMPLE_MUSEUM, noRenewTerms);

    expect(renew.fullText).toContain("automatically renew");
    expect(noRenew.fullText).toContain("shall not automatically renew");
  });
});

// =============================================================================
// VALIDATION
// =============================================================================

describe("Contract terms validation", () => {
  it("accepts valid museum + terms", () => {
    const result = validateContractTerms(SAMPLE_MUSEUM, makeTerms("growth"));
    expect(result.valid).toBe(true);
    expect(result.errors).toEqual([]);
  });

  it("rejects missing museum legal name", () => {
    const museum = { ...SAMPLE_MUSEUM, legalName: "" };
    const result = validateContractTerms(museum, makeTerms("growth"));
    expect(result.valid).toBe(false);
    expect(result.errors).toContain("Museum legal name is required");
  });

  it("rejects missing contact info", () => {
    const museum = { ...SAMPLE_MUSEUM, contactName: "", contactEmail: "" };
    const result = validateContractTerms(museum, makeTerms("growth"));
    expect(result.valid).toBe(false);
    expect(result.errors.length).toBeGreaterThanOrEqual(2);
  });

  it("rejects custom pricing on non-Enterprise tier", () => {
    const terms = makeTerms("growth");
    (terms as any).customPricing = { monthlyFeeCents: 100000, setupFeeCents: 0, revenueSharePct: 10 };
    const result = validateContractTerms(SAMPLE_MUSEUM, terms);
    expect(result.valid).toBe(false);
    expect(result.errors).toContain("Custom pricing is only available for Enterprise tier");
  });

  it("rejects revenue share over 50%", () => {
    const terms = makeTerms("enterprise");
    (terms as any).customPricing = { monthlyFeeCents: 100000, setupFeeCents: 0, revenueSharePct: 60 };
    const result = validateContractTerms(SAMPLE_MUSEUM, terms);
    expect(result.valid).toBe(false);
    expect(result.errors).toContain("Revenue share must be between 0% and 50%");
  });

  it("rejects missing governing law", () => {
    const terms = makeTerms("growth");
    terms.governingLaw = "";
    const result = validateContractTerms(SAMPLE_MUSEUM, terms);
    expect(result.valid).toBe(false);
    expect(result.errors).toContain("Governing law jurisdiction is required");
  });
});

// =============================================================================
// TIER COMPARISON SUMMARY
// =============================================================================

describe("Tier comparison summary", () => {
  it("returns all three tiers", () => {
    const summary = getTierComparisonSummary();
    expect(summary.length).toBe(3);
    expect(summary.map(t => t.tier)).toEqual(["explore", "growth", "enterprise"]);
  });

  it("each tier has features and SLA info", () => {
    const summary = getTierComparisonSummary();
    for (const tier of summary) {
      expect(tier.name).toBeTruthy();
      expect(tier.price).toBeTruthy();
      expect(tier.term).toBeTruthy();
      expect(tier.features.length).toBeGreaterThan(0);
      expect(tier.sla.uptime).toBeTruthy();
      expect(tier.sla.supportHours).toBeTruthy();
    }
  });

  it("Enterprise has more features than Growth", () => {
    const summary = getTierComparisonSummary();
    const growth = summary.find(t => t.tier === "growth")!;
    const enterprise = summary.find(t => t.tier === "enterprise")!;
    expect(enterprise.features.length).toBeGreaterThan(growth.features.length);
  });
});

// =============================================================================
// CONTRACT STRUCTURE
// =============================================================================

describe("Contract structural integrity", () => {
  it("sections are numbered sequentially", () => {
    const contract = generatePartnershipContract(SAMPLE_MUSEUM, makeTerms("growth"));
    for (let i = 0; i < contract.sections.length; i++) {
      expect(contract.sections[i].number).toBe(String(i + 1));
    }
  });

  it("each section has subsections with proper numbering", () => {
    const contract = generatePartnershipContract(SAMPLE_MUSEUM, makeTerms("growth"));
    for (const section of contract.sections) {
      if (section.subsections) {
        for (const sub of section.subsections) {
          expect(sub.number).toMatch(new RegExp(`^${section.number}\\.\\d+$`));
          expect(sub.title).toBeTruthy();
          expect(sub.body).toBeTruthy();
        }
      }
    }
  });

  it("contract IDs are unique", () => {
    const c1 = generatePartnershipContract(SAMPLE_MUSEUM, makeTerms("growth"));
    const c2 = generatePartnershipContract(SAMPLE_MUSEUM, makeTerms("growth"));
    expect(c1.id).not.toBe(c2.id);
  });

  it("full text is non-empty and contains key markers", () => {
    const contract = generatePartnershipContract(SAMPLE_MUSEUM, makeTerms("growth"));
    const text = contract.fullText;

    expect(text).toContain("PARTNERSHIP AGREEMENT");
    expect(text).toContain("RECITALS");
    expect(text).toContain("DEFINITIONS");
    expect(text).toContain("SERVICES");
    expect(text).toContain("FEES AND PAYMENT");
    expect(text).toContain("DATA PROCESSING ADDENDUM");
    expect(text).toContain("SIGNATURE PAGE");
    expect(text).toContain("EXHIBIT A");
    expect(text).toContain("EXHIBIT B");
  });
});
