import { describe, it, expect } from "vitest";
import {
  getTermsOfService,
  getTermsSection,
  getTermsTableOfContents,
  isTermsAcceptanceCurrent,
  TOS_VERSION,
  TOS_EFFECTIVE_DATE,
  TOS_LAST_UPDATED,
} from "../src/lib/legal/terms-of-service";

// =============================================================================
// DOCUMENT GENERATION
// =============================================================================

describe("Terms of Service document", () => {
  it("generates a complete ToS document", () => {
    const tos = getTermsOfService();
    expect(tos.version).toBe(TOS_VERSION);
    expect(tos.effectiveDate).toBe(TOS_EFFECTIVE_DATE);
    expect(tos.lastUpdated).toBe(TOS_LAST_UPDATED);
    expect(tos.sections.length).toBeGreaterThanOrEqual(20);
    expect(tos.fullText.length).toBeGreaterThan(20000);
  });

  it("full text contains header and footer", () => {
    const tos = getTermsOfService();
    expect(tos.fullText).toContain("MUSESTREAM TERMS OF SERVICE");
    expect(tos.fullText).toContain(`Version ${TOS_VERSION}`);
    expect(tos.fullText).toContain("All rights reserved");
  });

  it("sections are numbered sequentially from 1", () => {
    const tos = getTermsOfService();
    for (let i = 0; i < tos.sections.length; i++) {
      expect(tos.sections[i].number).toBe(i + 1);
    }
  });

  it("every section has a title and non-empty body", () => {
    const tos = getTermsOfService();
    for (const section of tos.sections) {
      expect(section.title).toBeTruthy();
      expect(section.title.length).toBeGreaterThan(3);
      expect(section.body).toBeTruthy();
      expect(section.body.length).toBeGreaterThan(100);
    }
  });
});

// =============================================================================
// CRITICAL LEGAL SECTIONS PRESENT
// =============================================================================

describe("Critical legal coverage", () => {
  const tos = getTermsOfService();
  const allText = tos.fullText.toLowerCase();
  const sectionTitles = tos.sections.map((s) => s.title);

  it("has Acceptance of Terms section", () => {
    expect(sectionTitles).toContain("ACCEPTANCE OF TERMS");
  });

  it("has AI Content Disclaimer section", () => {
    expect(sectionTitles).toContain("AI-GENERATED CONTENT DISCLAIMER");
  });

  it("has Museum Relationship Disclaimer section", () => {
    expect(sectionTitles).toContain("MUSEUM RELATIONSHIP DISCLAIMER");
  });

  it("has Physical Safety Disclaimer section", () => {
    expect(sectionTitles).toContain("PHYSICAL SAFETY AND NAVIGATION DISCLAIMER");
  });

  it("has Disclaimer of Warranties section", () => {
    expect(sectionTitles).toContain("DISCLAIMER OF WARRANTIES");
  });

  it("has Limitation of Liability section", () => {
    expect(sectionTitles).toContain("LIMITATION OF LIABILITY");
  });

  it("has Indemnification section", () => {
    expect(sectionTitles).toContain("INDEMNIFICATION");
  });

  it("has Dispute Resolution / Arbitration section", () => {
    expect(sectionTitles).toContain("DISPUTE RESOLUTION AND ARBITRATION");
  });

  it("has Privacy section", () => {
    expect(sectionTitles).toContain("PRIVACY AND DATA COLLECTION");
  });

  it("has IP section", () => {
    expect(sectionTitles).toContain("INTELLECTUAL PROPERTY");
  });

  it("has DMCA section", () => {
    expect(sectionTitles).toContain("COPYRIGHT AND DMCA");
  });

  it("has Subscription/Billing section", () => {
    expect(sectionTitles).toContain("SUBSCRIPTION, FEES, AND BILLING");
  });

  it("has Acceptable Use section", () => {
    expect(sectionTitles).toContain("ACCEPTABLE USE POLICY");
  });

  it("has Termination section", () => {
    expect(sectionTitles).toContain("TERMINATION");
  });
});

// =============================================================================
// AI CONTENT DISCLAIMER — KEY PROTECTIONS
// =============================================================================

describe("AI Content Disclaimer protections", () => {
  const section = getTermsSection(3)!;
  const text = section.body.toLowerCase();

  it("warns that AI content may contain errors", () => {
    expect(text).toContain("may contain errors");
  });

  it("states content is not museum-endorsed", () => {
    expect(text).toContain("not museum-endorsed");
  });

  it("includes provenance labels explanation", () => {
    expect(text).toContain("museum-verified");
    expect(text).toContain("web-sourced");
    expect(text).toContain("general context");
  });

  it("warns against reliance for academic/legal use", () => {
    expect(text).toContain("academic research");
    expect(text).toContain("legal proceedings");
  });

  it("warns content may differ between sessions", () => {
    expect(text).toContain("may differ between sessions");
  });

  it("explicitly says reliance is at user's own risk", () => {
    expect(text).toContain("at your own risk");
  });
});

// =============================================================================
// MUSEUM RELATIONSHIP DISCLAIMER
// =============================================================================

describe("Museum Relationship Disclaimer", () => {
  const section = getTermsSection(4)!;
  const text = section.body.toLowerCase();

  it("states MuseStream is independent from museums", () => {
    expect(text).toContain("independent");
  });

  it("disclaims affiliation unless explicitly stated", () => {
    expect(text).toContain("not affiliated");
  });

  it("states Service is not a museum ticket", () => {
    expect(text).toContain("admission ticket");
  });

  it("makes user responsible for museum rules compliance", () => {
    expect(text).toContain("your sole responsibility");
  });

  it("warns museums may restrict third-party apps", () => {
    expect(text).toContain("restrict the use of third-party");
  });

  it("identifies partner museums with badge", () => {
    expect(text).toContain("partner museum");
  });
});

// =============================================================================
// LIABILITY AND INDEMNIFICATION
// =============================================================================

describe("Liability and Indemnification protections", () => {
  const liability = getTermsSection(16)!;
  const indemnification = getTermsSection(17)!;

  it("caps aggregate liability", () => {
    expect(liability.body).toContain("$100");
    expect(liability.body.toLowerCase()).toContain("twelve (12) months");
  });

  it("excludes consequential damages", () => {
    expect(liability.body.toUpperCase()).toContain("CONSEQUENTIAL");
    expect(liability.body.toUpperCase()).toContain("PUNITIVE");
    expect(liability.body.toUpperCase()).toContain("INCIDENTAL");
  });

  it("disclaims liability for AI content reliance", () => {
    expect(liability.body.toLowerCase()).toContain("ai-generated content");
  });

  it("disclaims liability for physical injury at museum", () => {
    expect(liability.body.toLowerCase()).toContain("physical injury");
  });

  it("disclaims liability for museum denying entry", () => {
    expect(liability.body.toLowerCase()).toContain("museum denying entry");
  });

  it("user indemnifies company for museum rule violations", () => {
    expect(indemnification.body.toLowerCase()).toContain("museum's rules");
  });

  it("user indemnifies for reliance on AI content", () => {
    expect(indemnification.body.toLowerCase()).toContain("ai-generated content");
  });

  it("indemnification survives termination", () => {
    expect(indemnification.body.toLowerCase()).toContain("survives the termination");
  });
});

// =============================================================================
// DISPUTE RESOLUTION
// =============================================================================

describe("Dispute Resolution", () => {
  const section = getTermsSection(18)!;
  const text = section.body.toLowerCase();

  it("requires informal resolution first", () => {
    expect(text).toContain("30 days");
    expect(text).toContain("informally");
  });

  it("mandates binding arbitration", () => {
    expect(text).toContain("binding");
    expect(text).toContain("arbitration");
  });

  it("includes class action waiver", () => {
    expect(text).toContain("class action waiver");
  });

  it("specifies governing law (California)", () => {
    expect(text).toContain("california");
  });

  it("includes opt-out provision", () => {
    expect(text).toContain("opt out");
    expect(text).toContain("30 days");
  });

  it("includes 1-year limitation period", () => {
    expect(text).toContain("one (1) year");
  });
});

// =============================================================================
// VOICE / AUDIO / CAMERA PROTECTIONS
// =============================================================================

describe("Voice and Camera protections", () => {
  const section = getTermsSection(8)!;
  const text = section.body.toLowerCase();

  it("states voices are AI-generated, not human", () => {
    expect(text).toContain("no human narrators");
  });

  it("voice recordings deleted within 24 hours", () => {
    expect(text).toContain("deleted within 24 hours");
  });

  it("no voice cloning", () => {
    expect(text).toContain("do not clone");
  });

  it("scan images deleted within 24 hours", () => {
    expect(text).toContain("deleted from our servers within 24 hours");
  });

  it("no facial recognition", () => {
    expect(text).toContain("not used for facial recognition");
  });
});

// =============================================================================
// PHYSICAL SAFETY DISCLAIMERS
// =============================================================================

describe("Physical Safety Disclaimers", () => {
  const section = getTermsSection(5)!;
  const text = section.body.toLowerCase();

  it("states walking directions are approximate", () => {
    expect(text).toContain("approximate");
  });

  it("reminds users to watch where they walk", () => {
    expect(text).toContain("watch where you walk");
  });

  it("disclaims liability for physical injury", () => {
    expect(text).toContain("not liable for any physical injury");
  });

  it("warns about headphone safety", () => {
    expect(text).toContain("headphone");
    expect(text).toContain("safe volume");
  });
});

// =============================================================================
// HELPER FUNCTIONS
// =============================================================================

describe("ToS helper functions", () => {
  it("getTermsSection returns correct section", () => {
    const section = getTermsSection(1);
    expect(section).toBeDefined();
    expect(section!.title).toBe("ACCEPTANCE OF TERMS");
  });

  it("getTermsSection returns undefined for invalid number", () => {
    expect(getTermsSection(999)).toBeUndefined();
  });

  it("getTermsTableOfContents returns all sections", () => {
    const toc = getTermsTableOfContents();
    const tos = getTermsOfService();
    expect(toc.length).toBe(tos.sections.length);
    expect(toc[0]).toEqual({ number: 1, title: "ACCEPTANCE OF TERMS" });
  });

  it("isTermsAcceptanceCurrent returns true for current version", () => {
    expect(isTermsAcceptanceCurrent(TOS_VERSION)).toBe(true);
  });

  it("isTermsAcceptanceCurrent returns false for old version", () => {
    expect(isTermsAcceptanceCurrent("0.9")).toBe(false);
  });

  it("isTermsAcceptanceCurrent returns false for null", () => {
    expect(isTermsAcceptanceCurrent(null)).toBe(false);
  });
});

// =============================================================================
// WARRANTY DISCLAIMERS
// =============================================================================

describe("Warranty Disclaimers", () => {
  const section = getTermsSection(15)!;
  const text = section.body.toUpperCase();

  it("disclaims all warranties with AS-IS language", () => {
    expect(text).toContain("AS IS");
    expect(text).toContain("AS AVAILABLE");
  });

  it("disclaims implied warranties", () => {
    expect(text).toContain("MERCHANTABILITY");
    expect(text).toContain("FITNESS FOR A PARTICULAR PURPOSE");
    expect(text).toContain("NON-INFRINGEMENT");
  });

  it("disclaims accuracy of AI content", () => {
    expect(text).toContain("ACCURACY");
    expect(text).toContain("AI-GENERATED CONTENT");
  });

  it("disclaims accuracy of museum information", () => {
    expect(text).toContain("MUSEUM INFORMATION");
    expect(text).toContain("GALLERY LAYOUTS");
  });
});
