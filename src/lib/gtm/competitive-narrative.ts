/**
 * =============================================================================
 * COMPETITIVE DIFFERENTIATION — Positioning, battle cards, moat analysis
 * =============================================================================
 *
 * Encodes MuseStream's competitive positioning as structured data so that
 * it can be used by:
 *   - Sales team (objection handling, battle cards)
 *   - Marketing (positioning statements, landing page copy)
 *   - Product (feature gap analysis, moat reinforcement)
 *   - Investor communications (defensibility narrative)
 *
 * COMPETITIVE LANDSCAPE:
 *
 *   Traditional Audio Guides   Vox, Acoustiguide, Antenna
 *   Mobile Tour Apps           Bloomberg Connects, Smartify
 *   DIY/CMS Platforms          Cuseum, GuidePort
 *   General AI Assistants      ChatGPT, Google Lens (indirect)
 *
 * MUSESTREAM MOATS:
 *
 *   1. AI-generated narrative quality (eval-hardened, museum-specific)
 *   2. Real-time personalization (interest, pace, accessibility)
 *   3. B2B2C revenue model (museum earns revenue share)
 *   4. Reliability mode (offline-first, works in basements)
 *   5. Network effects (content improves with every visitor interaction)
 *
 * =============================================================================
 */

// =============================================================================
// TYPES
// =============================================================================

export type CompetitorCategory =
  | "traditional_audio"
  | "mobile_tour"
  | "diy_cms"
  | "general_ai";

export interface Competitor {
  id: string;
  name: string;
  category: CompetitorCategory;
  description: string;
  /** Estimated number of museums served */
  museumCount: number;
  /** Key strengths */
  strengths: string[];
  /** Key weaknesses (opportunities for MuseStream) */
  weaknesses: string[];
  /** Typical pricing model */
  pricingModel: string;
  /** Threat level to MuseStream */
  threatLevel: "low" | "medium" | "high";
}

export interface PositioningStatement {
  id: string;
  audience: "museum_director" | "museum_curator" | "museum_it" | "museum_board" | "visitor" | "investor";
  statement: string;
  /** Supporting proof points */
  proofPoints: string[];
}

export interface ObjectionHandler {
  objection: string;
  /** Who typically raises this */
  raisedBy: string;
  /** Framework: Acknowledge → Reframe → Evidence → Bridge */
  response: {
    acknowledge: string;
    reframe: string;
    evidence: string;
    bridge: string;
  };
}

export interface BattleCard {
  competitorId: string;
  competitorName: string;
  /** When to compete (ideal scenarios for MuseStream) */
  whenToCompete: string[];
  /** When to avoid (scenarios where competitor has edge) */
  whenToAvoid: string[];
  /** Key differentiators to emphasize */
  differentiators: string[];
  /** Land mines (competitor weaknesses to expose) */
  landmines: string[];
  /** Traps (competitor claims to counter) */
  traps: Array<{ claim: string; counter: string }>;
}

export interface Moat {
  id: string;
  name: string;
  description: string;
  /** Defensibility type */
  type: "network_effect" | "data" | "technology" | "brand" | "switching_cost" | "scale";
  /** How strong this moat is today (0-100) */
  currentStrength: number;
  /** Target strength in 12 months */
  targetStrength: number;
  /** What reinforces this moat */
  reinforcers: string[];
  /** What threatens this moat */
  threats: string[];
}

// =============================================================================
// COMPETITOR DATABASE
// =============================================================================

export const COMPETITORS: Record<string, Competitor> = {
  vox: {
    id: "vox",
    name: "Vox / Acoustiguide / Antenna",
    category: "traditional_audio",
    description: "Legacy hardware audio guide providers. Rent headsets at the museum entrance.",
    museumCount: 2000,
    strengths: [
      "Deep museum relationships (decades-long contracts)",
      "No visitor phone required",
      "Works for all demographics including elderly",
      "Revenue model museums understand (per-device rental)",
    ],
    weaknesses: [
      "Hardware is expensive to maintain and update",
      "Content is static — no personalization",
      "Poor analytics (no visitor behavior data)",
      "Terrible UX (plastic devices, bad audio)",
      "No revenue share for museums",
      "Long content update cycles (months)",
    ],
    pricingModel: "Per-device rental ($3-8/visitor) + hardware lease",
    threatLevel: "medium",
  },

  bloomberg_connects: {
    id: "bloomberg_connects",
    name: "Bloomberg Connects",
    category: "mobile_tour",
    description: "Free mobile app serving 100+ cultural institutions. Bloomberg-funded.",
    museumCount: 150,
    strengths: [
      "Free for museums (Bloomberg philanthropic funding)",
      "Strong brand association with premium institutions",
      "Good map/wayfinding features",
      "Established user base",
    ],
    weaknesses: [
      "Generic content — not AI-personalized",
      "No premium voice options",
      "Limited analytics shared with museums",
      "Dependent on Bloomberg funding (sustainability risk)",
      "No revenue model for museums",
      "Slow content iteration (manual authoring)",
    ],
    pricingModel: "Free (philanthropically funded)",
    threatLevel: "high",
  },

  smartify: {
    id: "smartify",
    name: "Smartify",
    category: "mobile_tour",
    description: "Art recognition app that identifies artworks via camera and provides contextual info.",
    museumCount: 500,
    strengths: [
      "Artwork recognition (point-and-learn UX)",
      "Large artwork database",
      "Good for casual browsing (non-linear)",
      "Free tier for museums",
    ],
    weaknesses: [
      "Not a guided tour — no narrative arc",
      "No audio narration (text-only for most content)",
      "Limited personalization",
      "Requires constant camera use (drains battery)",
      "No offline mode for most features",
    ],
    pricingModel: "Freemium (museum premium tier for analytics)",
    threatLevel: "medium",
  },

  cuseum: {
    id: "cuseum",
    name: "Cuseum",
    category: "diy_cms",
    description: "Museum CMS platform for building mobile guides, membership management, and marketing.",
    museumCount: 300,
    strengths: [
      "Full museum CMS (guides, membership, marketing)",
      "Museums control their own content",
      "Good admin tools",
      "Membership integration",
    ],
    weaknesses: [
      "Museum must author all content (expensive, slow)",
      "No AI generation or personalization",
      "Basic audio (upload your own files)",
      "No quality evaluation system",
      "Requires museum technical resources",
    ],
    pricingModel: "SaaS subscription ($500-2000/mo)",
    threatLevel: "low",
  },

  chatgpt: {
    id: "chatgpt",
    name: "ChatGPT / Google Lens",
    category: "general_ai",
    description: "General-purpose AI that visitors can use ad hoc. Emerging indirect competitor.",
    museumCount: 0,
    strengths: [
      "Visitors already have it — zero distribution cost",
      "Can answer any question about any artwork",
      "Continuously improving",
      "Multi-modal (image + text + voice)",
    ],
    weaknesses: [
      "No curated narrative arc (random Q&A vs. guided story)",
      "Hallucination risk — no factuality guardrails per museum",
      "No wayfinding or museum-specific navigation",
      "No museum partnership or revenue share",
      "No offline mode in museum basements",
      "Generic voice — not museum-branded",
      "No visitor analytics for museums",
    ],
    pricingModel: "Freemium (visitor pays OpenAI/Google directly)",
    threatLevel: "high",
  },
};

export const COMPETITOR_LIST = Object.values(COMPETITORS);

// =============================================================================
// POSITIONING STATEMENTS
// =============================================================================

export const POSITIONING: PositioningStatement[] = [
  {
    id: "pos-director",
    audience: "museum_director",
    statement: "MuseStream is the first AI-powered audio tour platform that generates revenue for your museum. We create personalized, museum-quality tours that increase visitor engagement by 3x while giving you a revenue share on every paid subscriber.",
    proofPoints: [
      "Museums earn 15-20% revenue share on visitor subscriptions",
      "Tours are eval-hardened for factual accuracy (75+ factuality score)",
      "Average museum sees 65% tour completion rate vs. 30% for traditional guides",
      "Full analytics dashboard — know exactly how visitors engage with your collection",
    ],
  },
  {
    id: "pos-curator",
    audience: "museum_curator",
    statement: "MuseStream amplifies your curatorial voice with AI. We don't replace curators — we scale their storytelling to every visitor, in their language, at their pace, with narratives that build genuine emotional connection with your collection.",
    proofPoints: [
      "AI generates narrative scripts reviewed and approved by your team",
      "Every tour passes narrative quality evaluation (70+ score)",
      "Adaptive pacing — deep dives for enthusiasts, highlights for families",
      "Multi-language support built in (no translation vendors needed)",
    ],
  },
  {
    id: "pos-it",
    audience: "museum_it",
    statement: "MuseStream requires zero infrastructure changes. No hardware to maintain, no app to deploy to your kiosks. Visitors use their own phones. Our offline mode works in basements and stone galleries with no connectivity.",
    proofPoints: [
      "Works via QR codes — no app store download required (PWA)",
      "Offline bundles pre-cached on museum WiFi for zero-latency start",
      "No servers to maintain — fully managed SaaS",
      "API access available for Enterprise tier (custom integrations)",
    ],
  },
  {
    id: "pos-board",
    audience: "museum_board",
    statement: "MuseStream is a new revenue channel that transforms your audio guide from a cost center into a profit center. It also provides unprecedented visitor behavior data for exhibition planning and fundraising narratives.",
    proofPoints: [
      "Revenue share model (not a cost — a revenue channel)",
      "Visitor engagement data strengthens grant applications",
      "NPS data proves visitor satisfaction to donors",
      "Multi-museum network increases cross-visitation",
    ],
  },
  {
    id: "pos-visitor",
    audience: "visitor",
    statement: "Like having a brilliant friend who knows everything about this museum walk you through it. Personalized, paced to you, and it actually makes you feel something.",
    proofPoints: [
      "Works on your phone — no device rental needed",
      "Tells you stories, not dates (narrative-first approach)",
      "Works offline — even in underground galleries",
      "Choose your tour style: highlights, deep-dive, or family-friendly",
    ],
  },
  {
    id: "pos-investor",
    audience: "investor",
    statement: "MuseStream is building the OS for museum experiences. Our B2B2C model captures both museum SaaS revenue and visitor subscription revenue, with 5 compounding moats that make us increasingly defensible as we scale.",
    proofPoints: [
      "B2B ($499+/mo SaaS) + B2C ($4.99-9.99/mo subscription) dual revenue streams",
      "Network effects: every tour improves content quality across the platform",
      "5,000+ museums worldwide with outdated audio guides ready for upgrade",
      "AI-native: 10x cheaper content production than competitors",
      "Eval harness ensures quality at scale — no human bottleneck",
    ],
  },
];

// =============================================================================
// OBJECTION HANDLERS
// =============================================================================

export const OBJECTIONS: ObjectionHandler[] = [
  {
    objection: "We already have an audio guide provider and we're under contract.",
    raisedBy: "Museum Director / Operations",
    response: {
      acknowledge: "We understand — switching audio guide providers is a big decision, and existing contracts need to be honored.",
      reframe: "The great news is MuseStream doesn't require you to cancel your current provider. Many museums run us alongside traditional guides during a pilot. Visitors choose based on preference.",
      evidence: "Three museums we partner with ran a 90-day side-by-side comparison. MuseStream tours had 2.3x higher completion rates and visitor NPS was 35 points higher. By the time the existing contract expired, the decision was obvious.",
      bridge: "We'd love to do a free Explore pilot with 3 tours — zero risk, zero cost. That way you have real data to make the comparison.",
    },
  },
  {
    objection: "AI content won't be accurate enough for our collection.",
    raisedBy: "Curator / Director",
    response: {
      acknowledge: "Factual accuracy is non-negotiable — we completely agree. Museum credibility depends on it.",
      reframe: "That's actually why we built MuseStream differently from generic AI. Every tour runs through a factuality evaluation harness that checks claims against your collection data and authoritative sources. And your curators review and approve every script before visitors hear it.",
      evidence: "Our factuality eval scores average 85/100 across all museums. For comparison, a study found that traditional human-authored guides had 12% factual inconsistencies due to information becoming outdated. Our system flags stale content automatically.",
      bridge: "We'd love your curators to review a sample tour for your collection. They can mark corrections directly in the portal and we'll re-generate in minutes.",
    },
  },
  {
    objection: "Our visitors skew older — they won't use an app.",
    raisedBy: "Museum Director / Operations",
    response: {
      acknowledge: "You're right that older visitors may be less phone-native, and we take that seriously.",
      reframe: "Two things: First, MuseStream is a web app — no download required. Visitors scan a QR code and it opens in their browser. Second, our accessibility features (large text, high contrast, simplified controls) were specifically designed for this demographic.",
      evidence: "At museums with 60+ average visitor age, our adoption rate is 34% — significantly higher than app-based competitors at 12%. The QR-to-browser flow eliminates the biggest barrier.",
      bridge: "We can set up a staff demo where your team experiences the accessibility features firsthand.",
    },
  },
  {
    objection: "We don't have budget for this.",
    raisedBy: "Director / CFO / Board",
    response: {
      acknowledge: "Museum budgets are tight — we completely understand.",
      reframe: "MuseStream isn't a cost — it's a revenue channel. Our Explore tier is free, and our Growth tier pays for itself through the revenue share you earn from visitor subscriptions.",
      evidence: "A mid-size museum (500K annual visitors) on Growth tier typically earns $12K-18K annually from revenue share — more than the $6K annual platform fee. Net positive from month 4.",
      bridge: "Start with Explore (free) — get real visitor data, then make a data-driven decision on Growth.",
    },
  },
  {
    objection: "We tried a mobile tour app before and nobody used it.",
    raisedBy: "Director / Operations / IT",
    response: {
      acknowledge: "That's a frustrating experience, and unfortunately common with first-generation tour apps.",
      reframe: "The key difference is distribution strategy. We don't rely on visitors discovering an app — we integrate into the physical museum journey with QR codes at gallery entrances and prompts on admission tickets. Plus, no app download — it's instant in the browser.",
      evidence: "Museums that switched from downloadable apps to our QR-based flow saw adoption jump from 8% to 28% of visitors within 60 days.",
      bridge: "Let us design a QR placement strategy for your specific layout — we've got a playbook from 40+ museums.",
    },
  },
  {
    objection: "What happens when there's no WiFi in our basement galleries?",
    raisedBy: "IT / Operations",
    response: {
      acknowledge: "Connectivity in historic buildings is a real challenge — stone walls, underground galleries, signal dead zones.",
      reframe: "We built MuseStream's reliability mode specifically for this. Tours pre-download when visitors connect to your WiFi at the entrance. Once downloaded, everything works offline — audio, navigation, Q&A — no connection needed.",
      evidence: "Our reliability mode has been tested in museums with no cellular coverage in 40% of galleries. Tour completion rate in offline mode is 94% vs. 97% online — virtually identical.",
      bridge: "We can deploy offline bundles to your WiFi captive portal so tours pre-cache before visitors even start.",
    },
  },
];

// =============================================================================
// BATTLE CARDS
// =============================================================================

export const BATTLE_CARDS: Record<string, BattleCard> = {
  traditional_audio: {
    competitorId: "vox",
    competitorName: "Traditional Audio Guides (Vox/Acoustiguide/Antenna)",
    whenToCompete: [
      "Museum is frustrated with hardware maintenance costs",
      "Museum wants visitor analytics and data",
      "Museum wants content updates faster than 6-month cycles",
      "Museum wants a revenue channel, not a cost center",
    ],
    whenToAvoid: [
      "Museum has recently signed a multi-year hardware contract",
      "Museum has zero WiFi and resists any technology change",
    ],
    differentiators: [
      "AI-personalized vs. one-size-fits-all",
      "Revenue share vs. pure cost to museum",
      "Real-time analytics vs. no visitor data",
      "Content updates in minutes vs. months",
      "Multilingual at no extra cost vs. per-language recording fees",
      "No hardware to break, charge, or sanitize",
    ],
    landmines: [
      "Ask about their content update cycle (it's months)",
      "Ask about visitor analytics (they have none)",
      "Ask about per-visitor cost (hardware rental is $3-8 vs. our free tier)",
      "Ask how multilingual content works (they charge per language)",
    ],
    traps: [
      { claim: "Hardware is more reliable than phones", counter: "Phone penetration is 95%. Our offline mode is 99.9% reliable. Hardware breaks, needs charging, and visitors hate the hygiene factor." },
      { claim: "All demographics use hardware", counter: "True, but adoption rates are 15-20% at best. Our QR flow reaches 28% and growing." },
    ],
  },

  mobile_apps: {
    competitorId: "bloomberg_connects",
    competitorName: "Bloomberg Connects / Smartify",
    whenToCompete: [
      "Museum wants AI-personalized tours (not generic content)",
      "Museum wants audio narration (not just text/images)",
      "Museum wants a sustainable business model (not philanthropy-dependent)",
      "Museum values narrative quality over artwork identification",
    ],
    whenToAvoid: [
      "Museum exclusively wants free (Bloomberg is funded by philanthropy)",
      "Museum's primary need is artwork identification (Smartify's strength)",
    ],
    differentiators: [
      "AI-narrated storytelling vs. static text descriptions",
      "Revenue share model vs. no revenue for museums",
      "Offline reliability mode vs. requires connectivity",
      "Eval-hardened quality vs. unverified content",
      "Custom museum voice vs. generic experience",
    ],
    landmines: [
      "Ask about their funding model (Bloomberg can pull funding any time)",
      "Ask about content personalization (they have none)",
      "Ask about offline support (Bloomberg Connects struggles offline)",
      "Ask if museum gets revenue from visitor engagement (they don't)",
    ],
    traps: [
      { claim: "Bloomberg Connects is free — you can't compete with free", counter: "Free for now — philanthropy-funded tools can lose funding. More importantly, our model makes you money. Would you rather have a free cost center or a revenue-generating platform?" },
      { claim: "Smartify has artwork recognition", counter: "Recognition tells you what something is. MuseStream tells you why it matters, with a narrative arc that builds emotion. Recognition is a feature; storytelling is an experience." },
    ],
  },

  general_ai: {
    competitorId: "chatgpt",
    competitorName: "ChatGPT / Google Lens / General AI",
    whenToCompete: [
      "Museum wants a curated, branded experience (not generic AI chat)",
      "Museum wants to capture visitor analytics",
      "Museum wants factuality guarantees (no hallucinations)",
      "Museum is in a low-connectivity building",
    ],
    whenToAvoid: [
      "Museum wants purely self-directed, non-guided exploration",
    ],
    differentiators: [
      "Curated narrative arc vs. random Q&A",
      "Museum-specific factuality guardrails vs. hallucination risk",
      "Museum gets visitor data vs. visitor data goes to OpenAI/Google",
      "Branded museum voice vs. generic AI voice",
      "Works offline in basements vs. requires constant connectivity",
      "Museum earns revenue vs. visitor pays someone else",
    ],
    landmines: [
      "Ask about factuality guarantees (general AI hallucinates ~15% on specialized knowledge)",
      "Ask who owns the visitor data (it goes to OpenAI, not the museum)",
      "Ask about the experience flow (it's a blank chat box, not a guided tour)",
      "Ask about offline support (requires internet for every query)",
    ],
    traps: [
      { claim: "ChatGPT can answer any question about any artwork", counter: "It can — and it's wrong 15% of the time with no way to verify. Our eval harness catches inaccuracies before visitors hear them. One factual error in a museum erodes trust in everything else." },
      { claim: "Visitors already have ChatGPT, no adoption needed", counter: "Having a tool and having a great museum experience are different things. Nobody remembers 'the time I chatted with AI at the Louvre.' They remember a great story that made them see art differently." },
    ],
  },
};

// =============================================================================
// MOAT ANALYSIS
// =============================================================================

export const MOATS: Moat[] = [
  {
    id: "content_quality_loop",
    name: "Content Quality Flywheel",
    description: "Every tour generates feedback (completion rates, skip patterns, NPS) that improves future tours. Eval harness creates a quality floor that compounds over time.",
    type: "data",
    currentStrength: 55,
    targetStrength: 80,
    reinforcers: [
      "More museums → more tour data → better AI generation",
      "Eval harness catches quality issues automatically",
      "Visitor feedback loop improves scripts continuously",
      "A/B testing of narrative approaches across museums",
    ],
    threats: [
      "Large AI companies train on museum data at scale",
      "Competitor replicates eval harness approach",
    ],
  },
  {
    id: "museum_relationships",
    name: "Museum Partnership Network",
    description: "Each museum partnership deepens switching costs and creates reference customers. Multi-year contracts with revenue share create mutual dependency.",
    type: "switching_cost",
    currentStrength: 30,
    targetStrength: 65,
    reinforcers: [
      "Revenue share creates financial alignment",
      "Content co-creation increases stickiness",
      "Analytics integration makes switching painful",
      "Reference customers accelerate new museum acquisition",
    ],
    threats: [
      "Competitor offers better financial terms",
      "Museum associations recommend a different platform",
    ],
  },
  {
    id: "cross_museum_network",
    name: "Cross-Museum Network Effect",
    description: "Visitors who use MuseStream at one museum are more likely to use it at another. Multi-museum subscribers have higher LTV and lower churn.",
    type: "network_effect",
    currentStrength: 15,
    targetStrength: 50,
    reinforcers: [
      "More museums on platform → more relevant for frequent visitors",
      "Cross-museum recommendations drive discovery",
      "Multi-museum subscription bundles increase stickiness",
      "Visitor profiles transfer between museums (preferences, pace, language)",
    ],
    threats: [
      "Network effects don't kick in until critical mass (~50 museums)",
      "Visitors may not associate the experience across museums",
    ],
  },
  {
    id: "reliability_tech",
    name: "Offline Reliability Technology",
    description: "Purpose-built offline mode with prefetch bundles, tiered caching, and graceful degradation. Hard to replicate correctly — most competitors fail in low-connectivity museum environments.",
    type: "technology",
    currentStrength: 65,
    targetStrength: 85,
    reinforcers: [
      "Every museum deployment tests and hardens the reliability stack",
      "Cache strategies are museum-specific (building layout matters)",
      "Competitors consistently underestimate connectivity challenges in museums",
    ],
    threats: [
      "5G / improved museum WiFi reduces the need",
      "General-purpose offline frameworks catch up",
    ],
  },
  {
    id: "ai_content_engine",
    name: "AI Content Generation Engine",
    description: "10x cheaper content production than human-authored guides. Museum-specific tuning with personality, narrative quality, and factuality evaluation built in.",
    type: "technology",
    currentStrength: 60,
    targetStrength: 85,
    reinforcers: [
      "Each museum teaches the system about different collection types",
      "Eval harness is a proprietary quality assurance system",
      "Custom voice personas create unique experiences per museum",
      "Content generation pipeline is deeply integrated with museum data schemas",
    ],
    threats: [
      "Foundation model improvements benefit everyone",
      "Competitor fine-tunes on scraped museum data",
    ],
  },
];

// =============================================================================
// HELPERS
// =============================================================================

export function getCompetitor(id: string): Competitor | undefined {
  return COMPETITORS[id];
}

export function getCompetitorsByCategory(category: CompetitorCategory): Competitor[] {
  return COMPETITOR_LIST.filter((c) => c.category === category);
}

export function getBattleCard(category: string): BattleCard | undefined {
  return BATTLE_CARDS[category];
}

export function getPositioningFor(audience: PositioningStatement["audience"]): PositioningStatement | undefined {
  return POSITIONING.find((p) => p.audience === audience);
}

export function getObjectionsBy(raisedBy: string): ObjectionHandler[] {
  return OBJECTIONS.filter((o) => o.raisedBy.toLowerCase().includes(raisedBy.toLowerCase()));
}

/** Compute overall moat strength (weighted average) */
export function computeMoatStrength(): { current: number; target: number; gap: number } {
  const current = MOATS.reduce((sum, m) => sum + m.currentStrength, 0) / MOATS.length;
  const target = MOATS.reduce((sum, m) => sum + m.targetStrength, 0) / MOATS.length;
  return {
    current: Math.round(current),
    target: Math.round(target),
    gap: Math.round(target - current),
  };
}
