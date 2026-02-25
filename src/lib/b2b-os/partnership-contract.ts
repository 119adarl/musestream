/**
 * =============================================================================
 * PARTNERSHIP CONTRACT TEMPLATE — Museum partnership agreements
 * =============================================================================
 *
 * Generates tier-specific partnership contracts that museums can review,
 * customize, and sign. Each contract is built from the museum's selected
 * tier (Explore / Growth / Enterprise) and includes:
 *
 *   - Service description & scope
 *   - Pricing & revenue sharing
 *   - Features & SLA commitments
 *   - Data ownership, privacy & security
 *   - Content licensing & IP
 *   - Term, renewal & termination
 *   - Liability & indemnification
 *   - Exhibit A: Technical specifications
 *   - Exhibit B: Data processing addendum (GDPR/CCPA)
 *
 * =============================================================================
 */

import {
  type PartnerTierId,
  type PartnerTier,
  PARTNER_TIERS,
} from "../gtm/partnership-tiers";

import {
  CONTRACT_FEATURES,
  type ContractFeatureFlag,
  TIER_SECURITY_POLICIES,
} from "./contract-feature-flags";

// =============================================================================
// TYPES
// =============================================================================

export interface ContractParty {
  legalName: string;
  address: string;
  city: string;
  state?: string;
  country: string;
  postalCode: string;
  contactName: string;
  contactEmail: string;
  contactTitle: string;
  taxId?: string;
}

export interface ContractTerms {
  tier: PartnerTierId;
  startDate: string;
  /** Auto-calculated from tier.contractMonths */
  endDate: string;
  /** Auto-renew at end of term */
  autoRenew: boolean;
  /** Custom pricing overrides (Enterprise only) */
  customPricing?: {
    monthlyFeeCents: number;
    setupFeeCents: number;
    revenueSharePct: number;
  };
  /** Custom feature overrides negotiated in contract */
  featureOverrides?: Record<string, boolean>;
  /** Additional custom clauses */
  customClauses?: string[];
  /** Governing law jurisdiction */
  governingLaw: string;
  /** Arbitration venue */
  arbitrationVenue: string;
  /** Data residency region */
  dataResidencyRegion?: string;
}

export interface GeneratedContract {
  id: string;
  version: string;
  generatedAt: string;
  tier: PartnerTierId;
  museum: ContractParty;
  provider: ContractParty;
  terms: ContractTerms;
  sections: ContractSection[];
  exhibits: ContractExhibit[];
  /** Fully rendered plain-text contract */
  fullText: string;
  /** Signature block */
  signatureBlock: SignatureBlock;
}

export interface ContractSection {
  number: string;
  title: string;
  body: string;
  subsections?: ContractSubsection[];
}

export interface ContractSubsection {
  number: string;
  title: string;
  body: string;
}

export interface ContractExhibit {
  id: string;
  title: string;
  body: string;
}

export interface SignatureBlock {
  museumSignatory: string;
  museumTitle: string;
  providerSignatory: string;
  providerTitle: string;
  effectiveDate: string;
}

// =============================================================================
// CONSTANTS
// =============================================================================

const CONTRACT_VERSION = "2.1";

const MUSESTREAM_ENTITY: ContractParty = {
  legalName: "MuseStream, Inc.",
  address: "548 Market Street, Suite 92301",
  city: "San Francisco",
  state: "CA",
  country: "United States",
  postalCode: "94104",
  contactName: "Partnerships Team",
  contactEmail: "partnerships@musestream.app",
  contactTitle: "VP of Partnerships",
};

const SLA_COMMITMENTS: Record<PartnerTierId, {
  uptime: string;
  responseTime: string;
  tourGeneration: string;
  supportHours: string;
  incidentResponse: string;
}> = {
  explore: {
    uptime: "99.0%",
    responseTime: "< 5 seconds (p95)",
    tourGeneration: "< 30 seconds",
    supportHours: "Community forum, business hours",
    incidentResponse: "Best effort, next business day",
  },
  growth: {
    uptime: "99.5%",
    responseTime: "< 3 seconds (p95)",
    tourGeneration: "< 20 seconds",
    supportHours: "Email support, Mon–Fri 9am–6pm ET",
    incidentResponse: "4 hours (P1), 8 hours (P2), 24 hours (P3)",
  },
  enterprise: {
    uptime: "99.9%",
    responseTime: "< 2 seconds (p95)",
    tourGeneration: "< 15 seconds (priority queue)",
    supportHours: "Dedicated CSM, 24/7 for P1 incidents",
    incidentResponse: "1 hour (P1), 4 hours (P2), 8 hours (P3)",
  },
};

// =============================================================================
// CONTRACT GENERATION
// =============================================================================

function generateContractId(): string {
  const date = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  const rand = Math.random().toString(36).slice(2, 8).toUpperCase();
  return `MS-${date}-${rand}`;
}

function calculateEndDate(startDate: string, months: number): string {
  if (months <= 0) return "Month-to-month (no fixed term)";
  const start = new Date(startDate);
  start.setMonth(start.getMonth() + months);
  return start.toISOString().slice(0, 10);
}

function formatCents(cents: number): string {
  if (cents <= 0) return "Custom (see Section 4)";
  return `$${(cents / 100).toLocaleString("en-US", { minimumFractionDigits: 2 })}`;
}

function formatDate(dateStr: string): string {
  if (dateStr.includes("Month-to-month")) return dateStr;
  const d = new Date(dateStr);
  return d.toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" });
}

function getEnabledFeatureNames(
  tier: PartnerTierId,
  overrides?: Record<string, boolean>,
): string[] {
  return CONTRACT_FEATURES
    .filter((f) => {
      if (overrides && f.id in overrides) return overrides[f.id];
      return f.tierDefaults[tier];
    })
    .map((f) => f.name);
}

function getDisabledFeatureNames(
  tier: PartnerTierId,
  overrides?: Record<string, boolean>,
): string[] {
  return CONTRACT_FEATURES
    .filter((f) => {
      if (overrides && f.id in overrides) return !overrides[f.id];
      return !f.tierDefaults[tier];
    })
    .map((f) => f.name);
}

// =============================================================================
// SECTION BUILDERS
// =============================================================================

function buildRecitals(museum: ContractParty, tier: PartnerTier): string {
  return [
    `WHEREAS, ${MUSESTREAM_ENTITY.legalName} ("Provider") operates a voice-first AI museum tour guide platform known as "MuseStream" that creates personalized, spoken audio tours for museum visitors;`,
    "",
    `WHEREAS, ${museum.legalName} ("Museum Partner" or "Partner") operates a cultural institution and desires to enhance its visitor experience through AI-powered audio tour technology;`,
    "",
    `WHEREAS, Provider offers its ${tier.name} tier partnership program, and Museum Partner wishes to participate under the terms set forth herein;`,
    "",
    `NOW, THEREFORE, in consideration of the mutual covenants contained herein, the parties agree as follows:`,
  ].join("\n");
}

function buildSection1_Definitions(): ContractSection {
  return {
    number: "1",
    title: "DEFINITIONS",
    body: "",
    subsections: [
      {
        number: "1.1",
        title: "Platform",
        body: `"Platform" means the MuseStream software-as-a-service platform, including all web applications, mobile interfaces, APIs, and associated infrastructure used to deliver AI-powered audio tours to museum visitors.`,
      },
      {
        number: "1.2",
        title: "Tour Content",
        body: `"Tour Content" means AI-generated narration scripts, spoken audio, walking directions, artwork descriptions, and any other content produced by the Platform for the Museum Partner's collection.`,
      },
      {
        number: "1.3",
        title: "Visitor Data",
        body: `"Visitor Data" means information collected from or about museum visitors who use the Platform during their visit, including but not limited to: tour preferences, engagement metrics, session duration, question transcripts, feedback ratings, and device/browser information. Visitor Data expressly excludes personally identifiable information ("PII") unless the visitor has provided explicit consent.`,
      },
      {
        number: "1.4",
        title: "Museum Content",
        body: `"Museum Content" means artwork metadata, exhibition descriptions, floor plans, gallery layouts, images, and any other content provided by the Museum Partner for use in generating tours.`,
      },
      {
        number: "1.5",
        title: "Co-Branded Experience",
        body: `"Co-Branded Experience" means the visitor-facing tour interface that displays the Museum Partner's branding (logo, colors, name) alongside or in place of Provider branding, as defined by the tier.`,
      },
      {
        number: "1.6",
        title: "SLA",
        body: `"Service Level Agreement" or "SLA" means the uptime, performance, and support commitments specified in Exhibit A.`,
      },
    ],
  };
}

function buildSection2_Services(tier: PartnerTier, features: string[]): ContractSection {
  const featureList = features.map((f) => `    • ${f}`).join("\n");

  return {
    number: "2",
    title: "SERVICES",
    body: "",
    subsections: [
      {
        number: "2.1",
        title: "Platform Access",
        body: `Provider shall grant Museum Partner access to the Platform at the "${tier.name}" tier level, enabling AI-powered audio tour generation and delivery for the Museum Partner's visitors.`,
      },
      {
        number: "2.2",
        title: "Tour Generation",
        body: `Provider shall generate personalized audio tours based on Museum Content and visitor preferences. Tours shall include spoken narration, walking directions, and interactive Q&A capabilities. All narration shall be delivered via neural text-to-speech technology (not browser-default voices).`,
      },
      {
        number: "2.3",
        title: "Included Features",
        body: `The following features are included in Museum Partner's ${tier.name} tier:\n\n${featureList}`,
      },
      {
        number: "2.4",
        title: "Content Accuracy",
        body: `Provider shall use commercially reasonable efforts to ensure Tour Content accuracy. All claims in narration shall be grounded with data provenance labels ("Museum-Verified," "Web-Sourced," or "General Context"). Museum Partner may review and approve Tour Content prior to publication when Content Modification Rights are enabled.`,
      },
      {
        number: "2.5",
        title: "Multi-Language Support",
        body: `Provider supports tour generation in up to 8 languages (English, Spanish, French, German, Chinese, Japanese, Arabic, Hebrew). Museum Partner may select which languages to enable for their visitors.`,
      },
      {
        number: "2.6",
        title: "Onboarding",
        body: `Provider shall onboard Museum Partner according to the "${tier.onboardingPlaybook}" playbook, which includes: data ingestion setup, floor plan configuration, voice selection, and initial tour quality review.`,
      },
    ],
  };
}

function buildSection3_Term(terms: ContractTerms, tier: PartnerTier): ContractSection {
  const termLength = tier.contractMonths > 0
    ? `${tier.contractMonths} months`
    : "month-to-month (no minimum commitment)";

  return {
    number: "3",
    title: "TERM AND TERMINATION",
    body: "",
    subsections: [
      {
        number: "3.1",
        title: "Initial Term",
        body: `This Agreement shall commence on ${formatDate(terms.startDate)} (the "Effective Date") and continue for ${termLength}${tier.contractMonths > 0 ? `, ending on ${formatDate(terms.endDate)}` : ""} (the "Initial Term").`,
      },
      {
        number: "3.2",
        title: "Renewal",
        body: terms.autoRenew
          ? `This Agreement shall automatically renew for successive ${tier.contractMonths}-month periods (each a "Renewal Term") unless either party provides written notice of non-renewal at least sixty (60) days prior to the end of the then-current term.`
          : `This Agreement shall not automatically renew. Any continuation of services beyond the Initial Term requires a new written agreement.`,
      },
      {
        number: "3.3",
        title: "Termination for Cause",
        body: `Either party may terminate this Agreement immediately upon written notice if the other party: (a) materially breaches this Agreement and fails to cure within thirty (30) days of written notice; (b) becomes insolvent or files for bankruptcy; or (c) ceases to operate in the ordinary course of business.`,
      },
      {
        number: "3.4",
        title: "Termination for Convenience",
        body: tier.contractMonths > 0
          ? `Museum Partner may terminate this Agreement for convenience upon ninety (90) days' written notice, subject to payment of any remaining fees for the current term. Provider may terminate for convenience upon one hundred eighty (180) days' written notice.`
          : `Either party may terminate this Agreement for convenience upon thirty (30) days' written notice.`,
      },
      {
        number: "3.5",
        title: "Effect of Termination",
        body: `Upon termination: (a) Provider shall cease generating new Tour Content; (b) Museum Partner's access to the Platform shall end within 30 days; (c) Provider shall make available for download any Museum Content and, where contractually entitled, Visitor Data and Tour Content, in standard formats (JSON, CSV, MP3); (d) Provider shall delete Museum Partner's data within ${TIER_SECURITY_POLICIES[terms.tier].retentionPolicy.postContractRetentionDays} days of termination, unless a longer retention is required by law.`,
      },
    ],
  };
}

function buildSection4_Pricing(terms: ContractTerms, tier: PartnerTier): ContractSection {
  const pricing = terms.customPricing ?? {
    monthlyFeeCents: tier.monthlyFeeCents,
    setupFeeCents: tier.setupFeeCents,
    revenueSharePct: tier.revenueSharePct,
  };

  return {
    number: "4",
    title: "FEES AND PAYMENT",
    body: "",
    subsections: [
      {
        number: "4.1",
        title: "Platform Fee",
        body: tier.monthlyFeeCents === 0
          ? `The ${tier.name} tier is provided at no cost during the pilot period. No monthly platform fee applies.`
          : `Museum Partner shall pay a monthly platform fee of ${formatCents(pricing.monthlyFeeCents)} (the "Platform Fee"), billed monthly in advance. All fees are in US dollars.`,
      },
      {
        number: "4.2",
        title: "Setup Fee",
        body: pricing.setupFeeCents > 0
          ? `A one-time setup fee of ${formatCents(pricing.setupFeeCents)} is due upon execution of this Agreement. The setup fee covers: onboarding, data ingestion, floor plan configuration, initial tour generation and QA, voice selection, and staff training.`
          : `No setup fee applies to the ${tier.name} tier.`,
      },
      {
        number: "4.3",
        title: "Revenue Share",
        body: pricing.revenueSharePct > 0
          ? `Museum Partner shall receive ${pricing.revenueSharePct}% of net visitor subscription revenue attributable to tours taken at the Museum Partner's institution. Revenue share is calculated monthly and paid quarterly within thirty (30) days of quarter end. "Net revenue" means gross subscription fees less payment processing fees, refunds, and applicable taxes.`
          : `No revenue sharing applies to the ${tier.name} tier.`,
      },
      {
        number: "4.4",
        title: "Payment Terms",
        body: tier.monthlyFeeCents > 0
          ? `All invoices are due within thirty (30) days of receipt. Late payments shall accrue interest at 1.5% per month or the maximum rate permitted by law, whichever is less. Provider may suspend services if payment is more than forty-five (45) days overdue.`
          : `Not applicable for the ${tier.name} tier.`,
      },
      {
        number: "4.5",
        title: "Price Adjustments",
        body: `Provider may adjust Platform Fees upon renewal with at least sixty (60) days' prior written notice. Fee increases shall not exceed 5% annually unless mutually agreed.`,
      },
    ],
  };
}

function buildSection5_DataAndPrivacy(terms: ContractTerms, tier: PartnerTier): ContractSection {
  const security = TIER_SECURITY_POLICIES[terms.tier];

  return {
    number: "5",
    title: "DATA OWNERSHIP, PRIVACY, AND SECURITY",
    body: "",
    subsections: [
      {
        number: "5.1",
        title: "Museum Content Ownership",
        body: `Museum Partner retains all right, title, and interest in Museum Content. Museum Partner grants Provider a non-exclusive, worldwide license to use, reproduce, and create derivative works from Museum Content solely for the purpose of generating Tour Content and providing the Platform services during the term of this Agreement.`,
      },
      {
        number: "5.2",
        title: "Tour Content Ownership",
        body: tier.id === "enterprise"
          ? `AI-generated Tour Content is co-owned by Provider and Museum Partner. Museum Partner receives an exclusive, perpetual license to use Tour Content created for their collection, including after termination. Provider retains the right to use anonymized narration techniques and patterns for platform improvement.`
          : `Provider retains ownership of AI-generated Tour Content. Museum Partner receives a non-exclusive license to use Tour Content for their institution during the term of this Agreement. Upon termination, Museum Partner may continue to use previously generated Tour Content for twelve (12) months.`,
      },
      {
        number: "5.3",
        title: "Visitor Data",
        body: `Provider collects Visitor Data as a processor on behalf of Museum Partner (the controller), in accordance with Exhibit B (Data Processing Addendum). Museum Partner owns aggregated, anonymized visitor engagement analytics. Provider may use anonymized, aggregated Visitor Data to improve the Platform, provided no individual visitor or Museum Partner can be identified.`,
      },
      {
        number: "5.4",
        title: "Privacy Compliance",
        body: `Both parties shall comply with applicable data protection laws, including GDPR (where applicable), CCPA, and any local privacy regulations. Provider shall maintain appropriate technical and organizational measures as described in Exhibit B. Provider shall notify Museum Partner of any data breach affecting Museum Partner's data within seventy-two (72) hours of discovery.`,
      },
      {
        number: "5.5",
        title: "Data Security",
        body: `Provider shall maintain security measures including: encryption at rest and in transit, ${security.isolation.dbStrategy.replace(/_/g, " ")} database isolation, ${security.encryption.keyManagement.replace(/_/g, " ")} key management with key rotation every ${security.encryption.keyRotationDays} days, and ${security.accessControls.mfaRequired ? "mandatory" : "optional"} multi-factor authentication for administrative access.`,
      },
      {
        number: "5.6",
        title: "Data Residency",
        body: terms.dataResidencyRegion
          ? `All Museum Partner data shall be stored and processed within the ${terms.dataResidencyRegion} region. Cross-region transfer is ${security.dataResidency.crossRegionAllowed ? "permitted with encryption" : "not permitted"} unless required by law.`
          : `Museum Partner data shall be stored in Provider's primary region (${security.dataResidency.region}). Museum Partner may request a specific data residency region where available.`,
      },
      {
        number: "5.7",
        title: "Data Retention",
        body: `Upon termination, Provider shall retain Museum Partner data for ${security.retentionPolicy.postContractRetentionDays} days to facilitate data export, after which ${security.retentionPolicy.autoDeleteOnChurn ? "all data shall be automatically deleted" : "Museum Partner may request deletion"}. During the retention period, Museum Partner may export their data in standard formats.`,
      },
    ],
  };
}

function buildSection6_SLA(terms: ContractTerms): ContractSection {
  const sla = SLA_COMMITMENTS[terms.tier];

  return {
    number: "6",
    title: "SERVICE LEVEL AGREEMENT",
    body: "",
    subsections: [
      {
        number: "6.1",
        title: "Uptime",
        body: `Provider shall maintain Platform availability of at least ${sla.uptime} measured monthly, excluding scheduled maintenance windows. Scheduled maintenance shall occur during off-peak hours (2am–6am ET) with at least 48 hours' notice.`,
      },
      {
        number: "6.2",
        title: "Performance",
        body: `Provider shall maintain: page load time ${sla.responseTime}, tour generation time ${sla.tourGeneration}. Performance metrics are measured at the 95th percentile over a calendar month.`,
      },
      {
        number: "6.3",
        title: "Support",
        body: `Provider shall provide support via: ${sla.supportHours}. Incident response times: ${sla.incidentResponse}.`,
      },
      {
        number: "6.4",
        title: "Service Credits",
        body: terms.tier === "explore"
          ? `No service credits apply to the ${PARTNER_TIERS[terms.tier].name} tier.`
          : `If Provider fails to meet the uptime SLA in any calendar month, Museum Partner shall receive service credits: 10% of monthly fee for 99.0%–${sla.uptime} uptime, 25% for 98.0%–99.0%, 50% for below 98.0%. Service credits are the Museum Partner's sole remedy for SLA failures.`,
      },
    ],
  };
}

function buildSection7_IP(): ContractSection {
  return {
    number: "7",
    title: "INTELLECTUAL PROPERTY",
    body: "",
    subsections: [
      {
        number: "7.1",
        title: "Provider IP",
        body: `Provider retains all right, title, and interest in the Platform, including its AI models, algorithms, narration techniques, voice synthesis technology, and underlying software. Nothing in this Agreement grants Museum Partner any rights to Provider's proprietary technology beyond the license to use the Platform as described herein.`,
      },
      {
        number: "7.2",
        title: "Museum Partner IP",
        body: `Museum Partner retains all right, title, and interest in its trademarks, logos, artwork images, curatorial content, and other intellectual property. Provider shall use Museum Partner's marks only as authorized and in accordance with Museum Partner's brand guidelines.`,
      },
      {
        number: "7.3",
        title: "Feedback",
        body: `If Museum Partner provides suggestions, ideas, or feedback regarding the Platform ("Feedback"), Provider may use such Feedback without restriction or obligation. Museum Partner assigns to Provider all right, title, and interest in Feedback.`,
      },
    ],
  };
}

function buildSection8_Representations(): ContractSection {
  return {
    number: "8",
    title: "REPRESENTATIONS AND WARRANTIES",
    body: "",
    subsections: [
      {
        number: "8.1",
        title: "Mutual Representations",
        body: `Each party represents and warrants that: (a) it has the authority to enter into this Agreement; (b) its performance will not violate any other agreement; (c) it shall comply with all applicable laws and regulations.`,
      },
      {
        number: "8.2",
        title: "Provider Warranties",
        body: `Provider warrants that: (a) the Platform shall perform substantially in accordance with the documentation; (b) services shall be performed in a professional and workmanlike manner; (c) Provider shall maintain commercially reasonable security measures; (d) Provider has the right to grant the licenses contained herein.`,
      },
      {
        number: "8.3",
        title: "Museum Partner Warranties",
        body: `Museum Partner warrants that: (a) it has the right to provide Museum Content to Provider; (b) Museum Content does not infringe any third-party intellectual property rights; (c) it shall obtain necessary consents from visitors regarding data collection and use.`,
      },
      {
        number: "8.4",
        title: "Disclaimer",
        body: `EXCEPT AS EXPRESSLY SET FORTH HEREIN, PROVIDER MAKES NO WARRANTIES, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO IMPLIED WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE, OR NON-INFRINGEMENT. PROVIDER DOES NOT WARRANT THAT THE PLATFORM WILL BE ERROR-FREE OR UNINTERRUPTED.`,
      },
    ],
  };
}

function buildSection9_Liability(tier: PartnerTier): ContractSection {
  const capDescription = tier.monthlyFeeCents > 0
    ? "the total fees paid by Museum Partner in the twelve (12) months preceding the claim"
    : "$10,000 USD";

  return {
    number: "9",
    title: "LIMITATION OF LIABILITY AND INDEMNIFICATION",
    body: "",
    subsections: [
      {
        number: "9.1",
        title: "Limitation of Liability",
        body: `TO THE MAXIMUM EXTENT PERMITTED BY LAW, NEITHER PARTY SHALL BE LIABLE FOR ANY INDIRECT, INCIDENTAL, SPECIAL, CONSEQUENTIAL, OR PUNITIVE DAMAGES, REGARDLESS OF THE CAUSE OF ACTION OR THEORY OF LIABILITY. EACH PARTY'S TOTAL AGGREGATE LIABILITY UNDER THIS AGREEMENT SHALL NOT EXCEED ${capDescription.toUpperCase()}.`,
      },
      {
        number: "9.2",
        title: "Indemnification by Provider",
        body: `Provider shall indemnify, defend, and hold harmless Museum Partner from and against any third-party claims arising from: (a) Provider's breach of this Agreement; (b) infringement of any third-party intellectual property right by the Platform (excluding Museum Content); (c) Provider's negligence or willful misconduct.`,
      },
      {
        number: "9.3",
        title: "Indemnification by Museum Partner",
        body: `Museum Partner shall indemnify, defend, and hold harmless Provider from and against any third-party claims arising from: (a) Museum Partner's breach of this Agreement; (b) infringement of any third-party intellectual property right by Museum Content; (c) Museum Partner's failure to obtain required visitor consents.`,
      },
    ],
  };
}

function buildSection10_General(terms: ContractTerms): ContractSection {
  return {
    number: "10",
    title: "GENERAL PROVISIONS",
    body: "",
    subsections: [
      {
        number: "10.1",
        title: "Governing Law",
        body: `This Agreement shall be governed by the laws of ${terms.governingLaw}, without regard to conflict of law principles.`,
      },
      {
        number: "10.2",
        title: "Dispute Resolution",
        body: `Any dispute arising under this Agreement shall be resolved through binding arbitration administered by the American Arbitration Association in ${terms.arbitrationVenue}. The arbitrator's decision shall be final and binding.`,
      },
      {
        number: "10.3",
        title: "Confidentiality",
        body: `Each party shall maintain the confidentiality of the other party's Confidential Information for five (5) years following disclosure. Confidential Information excludes information that is: (a) publicly available; (b) independently developed; (c) received from a third party without restriction; or (d) required to be disclosed by law.`,
      },
      {
        number: "10.4",
        title: "Force Majeure",
        body: `Neither party shall be liable for failure to perform due to causes beyond its reasonable control, including natural disasters, pandemics, war, government action, or internet/infrastructure failures, provided the affected party gives prompt notice and uses reasonable efforts to resume performance.`,
      },
      {
        number: "10.5",
        title: "Assignment",
        body: `Neither party may assign this Agreement without the other party's prior written consent, except in connection with a merger, acquisition, or sale of substantially all of its assets.`,
      },
      {
        number: "10.6",
        title: "Notices",
        body: `All notices under this Agreement shall be in writing and delivered by email (with confirmation of receipt) or registered mail to the contact addresses specified in the preamble.`,
      },
      {
        number: "10.7",
        title: "Entire Agreement",
        body: `This Agreement, including all exhibits, constitutes the entire agreement between the parties and supersedes all prior negotiations, representations, or agreements relating to its subject matter. This Agreement may only be amended by written instrument signed by both parties.`,
      },
      {
        number: "10.8",
        title: "Severability",
        body: `If any provision of this Agreement is held unenforceable, the remaining provisions shall continue in full force and effect.`,
      },
    ],
  };
}

function buildExhibitA_Technical(terms: ContractTerms, tier: PartnerTier): ContractExhibit {
  const sla = SLA_COMMITMENTS[terms.tier];
  const features = getEnabledFeatureNames(terms.tier, terms.featureOverrides);
  const security = TIER_SECURITY_POLICIES[terms.tier];

  return {
    id: "A",
    title: "TECHNICAL SPECIFICATIONS AND SLA",
    body: [
      "1. PLATFORM SPECIFICATIONS",
      `   Tier: ${tier.name}`,
      `   Max concurrent visitors: ${tier.maxConcurrentVisitors > 0 ? tier.maxConcurrentVisitors.toLocaleString() : "Unlimited"}`,
      `   Max curated tours: ${tier.maxTours > 0 ? tier.maxTours : "Unlimited"}`,
      `   Tour languages: Up to 8 (en, es, fr, de, zh, ja, ar, he)`,
      `   TTS engine: Neural cloud-based (ElevenLabs, Google WaveNet, OpenAI TTS)`,
      `   Tour modes: Solo, Date, Kids, Field Trip, Speed, Scholarly`,
      "",
      "2. SERVICE LEVELS",
      `   Uptime: ${sla.uptime}`,
      `   Page response time: ${sla.responseTime}`,
      `   Tour generation: ${sla.tourGeneration}`,
      `   Support: ${sla.supportHours}`,
      `   Incident response: ${sla.incidentResponse}`,
      "",
      "3. ENABLED FEATURES",
      ...features.map((f) => `   • ${f}`),
      "",
      "4. SECURITY",
      `   Database isolation: ${security.isolation.dbStrategy.replace(/_/g, " ")}`,
      `   Encryption: AES-256 at rest, TLS 1.3 in transit`,
      `   Key management: ${security.encryption.keyManagement.replace(/_/g, " ")}`,
      `   MFA: ${security.accessControls.mfaRequired ? "Required" : "Optional"}`,
      `   Audit logging: ${security.auditConfig.auditDataAccess ? "Full (data + admin + API)" : "Admin actions only"}`,
      "",
      "5. DATA RETENTION",
      `   Default retention: ${security.retentionPolicy.defaultRetentionDays > 0 ? security.retentionPolicy.defaultRetentionDays + " days" : "Indefinite"}`,
      `   PII retention: ${security.retentionPolicy.piiRetentionDays} days`,
      `   Post-termination: ${security.retentionPolicy.postContractRetentionDays} days`,
    ].join("\n"),
  };
}

function buildExhibitB_DPA(museum: ContractParty): ContractExhibit {
  return {
    id: "B",
    title: "DATA PROCESSING ADDENDUM",
    body: [
      "This Data Processing Addendum (\"DPA\") supplements the Partnership Agreement",
      `between ${MUSESTREAM_ENTITY.legalName} (\"Processor\") and ${museum.legalName} (\"Controller\").`,
      "",
      "1. SCOPE OF PROCESSING",
      "   Processor shall process Visitor Data solely for the purpose of providing",
      "   the Platform services described in the Agreement, including:",
      "   • Generating personalized audio tours based on visitor preferences",
      "   • Collecting engagement metrics (stops visited, duration, ratings)",
      "   • Processing voice queries (speech-to-text and response generation)",
      "   • Producing aggregated analytics for the Museum Partner dashboard",
      "",
      "2. CATEGORIES OF DATA",
      "   • Visitor preferences (language, tour mode, interests)",
      "   • Session data (tour stops, duration, navigation patterns)",
      "   • Feedback data (ratings, text reviews, NPS scores)",
      "   • Voice data (transcribed questions, processed and deleted within 24 hours)",
      "   • Device data (browser, OS, screen size — no persistent identifiers)",
      "",
      "3. DATA SUBJECT RIGHTS",
      "   Processor shall assist Controller in responding to data subject requests",
      "   (access, rectification, erasure, portability) within the timeframes required",
      "   by applicable law. Processor maintains automated tools for data export and",
      "   deletion upon Controller's instruction.",
      "",
      "4. SUB-PROCESSORS",
      "   Processor uses the following sub-processors:",
      "   • Cloud hosting: Vercel / AWS (compute, storage, CDN)",
      "   • TTS: ElevenLabs / Google Cloud / OpenAI (audio generation)",
      "   • Database: Managed PostgreSQL (visitor data, analytics)",
      "   • Monitoring: Structured logging platform (anonymized metrics only)",
      "   Controller shall be notified of sub-processor changes 30 days in advance.",
      "",
      "5. SECURITY MEASURES",
      "   Processor shall implement and maintain measures including:",
      "   • Encryption of personal data at rest (AES-256) and in transit (TLS 1.3)",
      "   • Access controls with role-based permissions and MFA",
      "   • Regular security assessments and vulnerability scanning",
      "   • Employee security training and confidentiality agreements",
      "   • Incident response plan with 72-hour breach notification",
      "",
      "6. DATA TRANSFERS",
      "   Where personal data is transferred outside the EEA, Processor shall ensure",
      "   appropriate safeguards (Standard Contractual Clauses or adequacy decision).",
      "",
      "7. AUDIT RIGHTS",
      "   Controller may audit Processor's compliance with this DPA once per year,",
      "   with thirty (30) days' written notice, during business hours. Processor",
      "   shall make available all information necessary to demonstrate compliance.",
      "",
      "8. TERM",
      "   This DPA shall remain in effect for the duration of the Agreement and",
      "   for as long as Processor processes personal data on Controller's behalf.",
    ].join("\n"),
  };
}

// =============================================================================
// RENDERING
// =============================================================================

function renderSection(section: ContractSection): string {
  const lines: string[] = [];
  lines.push(`SECTION ${section.number}: ${section.title}`);
  lines.push("");

  if (section.body) {
    lines.push(section.body);
    lines.push("");
  }

  if (section.subsections) {
    for (const sub of section.subsections) {
      lines.push(`${sub.number} ${sub.title}`);
      lines.push(sub.body);
      lines.push("");
    }
  }

  return lines.join("\n");
}

function renderExhibit(exhibit: ContractExhibit): string {
  return [
    `EXHIBIT ${exhibit.id}: ${exhibit.title}`,
    "",
    exhibit.body,
    "",
  ].join("\n");
}

function renderSignatureBlock(block: SignatureBlock, museum: ContractParty): string {
  return [
    "═══════════════════════════════════════════════════════════════════════",
    "SIGNATURE PAGE",
    "═══════════════════════════════════════════════════════════════════════",
    "",
    `IN WITNESS WHEREOF, the parties have executed this Agreement as of the`,
    `Effective Date set forth above.`,
    "",
    "",
    `${MUSESTREAM_ENTITY.legalName.toUpperCase()}`,
    "",
    "Signature: ____________________________________",
    "",
    `Name: ${block.providerSignatory}`,
    `Title: ${block.providerTitle}`,
    "Date: ____________________________________",
    "",
    "",
    `${museum.legalName.toUpperCase()}`,
    "",
    "Signature: ____________________________________",
    "",
    `Name: ${block.museumSignatory}`,
    `Title: ${block.museumTitle}`,
    "Date: ____________________________________",
  ].join("\n");
}

// =============================================================================
// PUBLIC API
// =============================================================================

/**
 * Generate a complete partnership contract for a museum.
 *
 * @param museum - Museum party details
 * @param terms - Contract terms (tier, dates, pricing overrides)
 * @returns Fully rendered contract with all sections and exhibits
 */
export function generatePartnershipContract(
  museum: ContractParty,
  terms: ContractTerms,
): GeneratedContract {
  const tier = PARTNER_TIERS[terms.tier];
  const contractId = generateContractId();
  const endDate = calculateEndDate(terms.startDate, tier.contractMonths);
  const resolvedTerms: ContractTerms = { ...terms, endDate };

  const enabledFeatures = getEnabledFeatureNames(terms.tier, terms.featureOverrides);

  const sections: ContractSection[] = [
    buildSection1_Definitions(),
    buildSection2_Services(tier, enabledFeatures),
    buildSection3_Term(resolvedTerms, tier),
    buildSection4_Pricing(resolvedTerms, tier),
    buildSection5_DataAndPrivacy(resolvedTerms, tier),
    buildSection6_SLA(resolvedTerms),
    buildSection7_IP(),
    buildSection8_Representations(),
    buildSection9_Liability(tier),
    buildSection10_General(resolvedTerms),
  ];

  const exhibits: ContractExhibit[] = [
    buildExhibitA_Technical(resolvedTerms, tier),
    buildExhibitB_DPA(museum),
  ];

  const signatureBlock: SignatureBlock = {
    museumSignatory: museum.contactName,
    museumTitle: museum.contactTitle,
    providerSignatory: "___________________",
    providerTitle: "VP of Partnerships",
    effectiveDate: terms.startDate,
  };

  const header = [
    "═══════════════════════════════════════════════════════════════════════",
    `MUSESTREAM PARTNERSHIP AGREEMENT — ${tier.name.toUpperCase()} TIER`,
    `Contract ID: ${contractId}`,
    `Version: ${CONTRACT_VERSION}`,
    "═══════════════════════════════════════════════════════════════════════",
    "",
    `This Museum Partnership Agreement ("Agreement") is entered into as of`,
    `${formatDate(terms.startDate)} (the "Effective Date") by and between:`,
    "",
    `Provider:`,
    `  ${MUSESTREAM_ENTITY.legalName}`,
    `  ${MUSESTREAM_ENTITY.address}`,
    `  ${MUSESTREAM_ENTITY.city}, ${MUSESTREAM_ENTITY.state} ${MUSESTREAM_ENTITY.postalCode}`,
    `  ${MUSESTREAM_ENTITY.country}`,
    "",
    `Museum Partner:`,
    `  ${museum.legalName}`,
    `  ${museum.address}`,
    `  ${museum.city}${museum.state ? ", " + museum.state : ""} ${museum.postalCode}`,
    `  ${museum.country}`,
    "",
    "RECITALS",
    "",
    buildRecitals(museum, tier),
    "",
    "═══════════════════════════════════════════════════════════════════════",
    "",
  ].join("\n");

  const body = sections.map(renderSection).join("\n");
  const exhibitText = exhibits.map(renderExhibit).join("\n");
  const customClausesText = resolvedTerms.customClauses?.length
    ? [
        "ADDENDUM: CUSTOM CLAUSES",
        "",
        ...resolvedTerms.customClauses.map((c, i) => `${i + 1}. ${c}`),
        "",
      ].join("\n")
    : "";
  const sigText = renderSignatureBlock(signatureBlock, museum);

  const fullText = [header, body, exhibitText, customClausesText, sigText].join("\n");

  return {
    id: contractId,
    version: CONTRACT_VERSION,
    generatedAt: new Date().toISOString(),
    tier: terms.tier,
    museum,
    provider: MUSESTREAM_ENTITY,
    terms: resolvedTerms,
    sections,
    exhibits,
    fullText,
    signatureBlock,
  };
}

/**
 * Get a summary of what each tier includes (for pre-contract comparison).
 */
export function getTierComparisonSummary(): Array<{
  tier: PartnerTierId;
  name: string;
  price: string;
  term: string;
  features: string[];
  sla: typeof SLA_COMMITMENTS.explore;
}> {
  return (["explore", "growth", "enterprise"] as PartnerTierId[]).map((tierId) => {
    const tier = PARTNER_TIERS[tierId];
    return {
      tier: tierId,
      name: tier.name,
      price: tier.priceDisplay,
      term: tier.contractMonths > 0 ? `${tier.contractMonths} months` : "No commitment",
      features: getEnabledFeatureNames(tierId),
      sla: SLA_COMMITMENTS[tierId],
    };
  });
}

/**
 * Validate contract terms before generation.
 */
export function validateContractTerms(
  museum: ContractParty,
  terms: ContractTerms,
): { valid: boolean; errors: string[] } {
  const errors: string[] = [];

  if (!museum.legalName?.trim()) errors.push("Museum legal name is required");
  if (!museum.address?.trim()) errors.push("Museum address is required");
  if (!museum.city?.trim()) errors.push("Museum city is required");
  if (!museum.country?.trim()) errors.push("Museum country is required");
  if (!museum.contactName?.trim()) errors.push("Contact name is required");
  if (!museum.contactEmail?.trim()) errors.push("Contact email is required");
  if (!museum.contactTitle?.trim()) errors.push("Contact title is required");

  if (!terms.startDate) errors.push("Start date is required");
  if (!terms.governingLaw?.trim()) errors.push("Governing law jurisdiction is required");
  if (!terms.arbitrationVenue?.trim()) errors.push("Arbitration venue is required");

  if (terms.customPricing) {
    if (terms.tier !== "enterprise") {
      errors.push("Custom pricing is only available for Enterprise tier");
    }
    if (terms.customPricing.revenueSharePct < 0 || terms.customPricing.revenueSharePct > 50) {
      errors.push("Revenue share must be between 0% and 50%");
    }
  }

  const startDate = new Date(terms.startDate);
  if (isNaN(startDate.getTime())) errors.push("Invalid start date");

  return { valid: errors.length === 0, errors };
}
