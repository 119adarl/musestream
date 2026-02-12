/**
 * =============================================================================
 * MARKET SIZING & WHITE-SPACE ANALYSIS
 * =============================================================================
 *
 * TAM/SAM/SOM estimation for museum tourism + digital guide market.
 *
 * Data sources:
 *   - UNWTO World Tourism Barometer (international tourism stats)
 *   - Statista / IBISWorld (museum industry reports)
 *   - AAM (American Alliance of Museums) annual survey
 *   - ICOM global museum directory
 *   - UNESCO World Heritage List
 *
 * White-space: Identifies museums with high visitor traffic but
 * no existing digital tour solution — prime targets for outreach.
 * =============================================================================
 */

import type { MarketData, MarketSize, WhiteSpaceOpportunity, CompetitorId } from "./types";

// =============================================================================
// MARKET SIZING
// =============================================================================

/**
 * Generate TAM/SAM/SOM estimates based on public industry data.
 *
 * Methodology:
 * TAM = Global museum visitors × willingness to pay for digital guide
 * SAM = Museums in MuseStream-supported languages × reachable audience
 * SOM = Realistic capture over 3 years given competitive landscape
 */
export function estimateMarketSize(year = 2026): MarketData {
  // ── Base assumptions (sourced from UNWTO, Statista, AAM) ──────────
  const GLOBAL_MUSEUMS = 104_000;              // ICOM estimate
  const MUSEUMS_WITH_50K_PLUS_VISITORS = 18_000; // Museums with 50K+ annual visitors
  const GLOBAL_MUSEUM_VISITORS_ANNUAL = 2_500_000_000; // 2.5B visits/year (post-COVID recovery)
  const DIGITAL_ADOPTION_RATE = 0.08;          // 8% of visitors use a digital guide
  const AVERAGE_WILLINGNESS_TO_PAY = 3.50;     // USD per tour (freemium blend)
  const B2B_ARPU_MONTHLY = 350;                // Average museum SaaS payment

  const ENGLISH_SPANISH_REACHABLE = 0.55;      // % of museums reachable in en/es
  const REACHABLE_VISITOR_FRACTION = 0.35;      // % of visitors at reachable museums
  const ACHIEVABLE_MARKET_SHARE_3Y = 0.025;    // 2.5% in 3 years

  const GROWTH_RATE = 0.12;                     // 12% YoY growth (digital tourism)

  // ── TAM (Total Addressable Market) ────────────────────────────────
  const tamVisitorRevenue = GLOBAL_MUSEUM_VISITORS_ANNUAL * DIGITAL_ADOPTION_RATE * AVERAGE_WILLINGNESS_TO_PAY;
  const tamB2BRevenue = MUSEUMS_WITH_50K_PLUS_VISITORS * B2B_ARPU_MONTHLY * 12;
  const tam: MarketSize = {
    revenueUsd: Math.round(tamVisitorRevenue + tamB2BRevenue),
    institutionCount: MUSEUMS_WITH_50K_PLUS_VISITORS,
    userCount: Math.round(GLOBAL_MUSEUM_VISITORS_ANNUAL * DIGITAL_ADOPTION_RATE),
    growthRate: GROWTH_RATE,
  };

  // ── SAM (Serviceable Addressable Market) ──────────────────────────
  const samMuseums = Math.round(MUSEUMS_WITH_50K_PLUS_VISITORS * ENGLISH_SPANISH_REACHABLE);
  const samVisitors = Math.round(GLOBAL_MUSEUM_VISITORS_ANNUAL * DIGITAL_ADOPTION_RATE * REACHABLE_VISITOR_FRACTION);
  const samVisitorRevenue = samVisitors * AVERAGE_WILLINGNESS_TO_PAY;
  const samB2BRevenue = samMuseums * B2B_ARPU_MONTHLY * 12;
  const sam: MarketSize = {
    revenueUsd: Math.round(samVisitorRevenue + samB2BRevenue),
    institutionCount: samMuseums,
    userCount: samVisitors,
    growthRate: GROWTH_RATE,
  };

  // ── SOM (Serviceable Obtainable Market) ───────────────────────────
  const somMuseums = Math.round(samMuseums * ACHIEVABLE_MARKET_SHARE_3Y);
  const somVisitors = Math.round(samVisitors * ACHIEVABLE_MARKET_SHARE_3Y);
  const somRevenue = Math.round(sam.revenueUsd * ACHIEVABLE_MARKET_SHARE_3Y);
  const som: MarketSize = {
    revenueUsd: somRevenue,
    institutionCount: somMuseums,
    userCount: somVisitors,
    growthRate: GROWTH_RATE * 1.5, // Faster than market if gaining share
  };

  return {
    year,
    tam,
    sam,
    som,
    assumptions: [
      `Global museums: ${GLOBAL_MUSEUMS.toLocaleString()} (ICOM estimate)`,
      `Museums with 50K+ visitors/year: ${MUSEUMS_WITH_50K_PLUS_VISITORS.toLocaleString()}`,
      `Global museum visits: ${(GLOBAL_MUSEUM_VISITORS_ANNUAL / 1e9).toFixed(1)}B/year`,
      `Digital guide adoption rate: ${(DIGITAL_ADOPTION_RATE * 100).toFixed(0)}%`,
      `Average willingness to pay: $${AVERAGE_WILLINGNESS_TO_PAY.toFixed(2)}/tour`,
      `B2B ARPU: $${B2B_ARPU_MONTHLY}/museum/month`,
      `English/Spanish reachable: ${(ENGLISH_SPANISH_REACHABLE * 100).toFixed(0)}%`,
      `3-year achievable share: ${(ACHIEVABLE_MARKET_SHARE_3Y * 100).toFixed(1)}%`,
      `Market growth rate: ${(GROWTH_RATE * 100).toFixed(0)}% YoY`,
    ],
    sources: [
      "UNWTO World Tourism Barometer 2025",
      "Statista: Museum Industry Report 2025",
      "American Alliance of Museums (AAM) Annual Survey",
      "ICOM Museum Directory",
      "Company estimates based on public data",
    ],
  };
}

// =============================================================================
// WHITE-SPACE OPPORTUNITIES
// =============================================================================

/**
 * Identify underserved museums — high visitor traffic, no digital tour app.
 * In production, this cross-references museum directories against
 * known competitor partnership lists.
 */
export function identifyWhiteSpace(): WhiteSpaceOpportunity[] {
  return [
    {
      museumName: "Museo del Prado",
      city: "Madrid",
      country: "ES",
      annualVisitors: 3_200_000,
      museumType: "Art",
      digitalPresenceScore: 35,
      competitorsPresent: ["google_arts_culture"],
      priority: "high",
      notes: "Only virtual tours via Google, no in-museum audio guide app",
    },
    {
      museumName: "National Museum of China",
      city: "Beijing",
      country: "CN",
      annualVisitors: 7_600_000,
      museumType: "History/Art",
      digitalPresenceScore: 20,
      competitorsPresent: [],
      priority: "high",
      notes: "World's most visited museum with no major English digital guide",
    },
    {
      museumName: "Egyptian Museum",
      city: "Cairo",
      country: "EG",
      annualVisitors: 2_500_000,
      museumType: "Archaeology",
      digitalPresenceScore: 15,
      competitorsPresent: [],
      priority: "high",
      notes: "Massive tourist draw, no modern digital guide solution",
    },
    {
      museumName: "Hermitage Museum",
      city: "St. Petersburg",
      country: "RU",
      annualVisitors: 4_900_000,
      museumType: "Art/History",
      digitalPresenceScore: 30,
      competitorsPresent: ["google_arts_culture"],
      priority: "high",
      notes: "Virtual tours only, no in-person audio guide app",
    },
    {
      museumName: "Art Institute of Chicago",
      city: "Chicago",
      country: "US",
      annualVisitors: 1_700_000,
      museumType: "Art",
      digitalPresenceScore: 40,
      competitorsPresent: ["bloomberg_connects"],
      priority: "medium",
      notes: "Bloomberg Connects only — opportunity for richer personalized experience",
    },
    {
      museumName: "Musée d'Orsay",
      city: "Paris",
      country: "FR",
      annualVisitors: 3_700_000,
      museumType: "Art",
      digitalPresenceScore: 35,
      competitorsPresent: ["google_arts_culture"],
      priority: "high",
      notes: "No dedicated audio guide app, virtual tours only",
    },
    {
      museumName: "National Palace Museum",
      city: "Taipei",
      country: "TW",
      annualVisitors: 4_400_000,
      museumType: "Art/History",
      digitalPresenceScore: 25,
      competitorsPresent: [],
      priority: "high",
      notes: "Major Asian museum with no Western digital guide presence",
    },
    {
      museumName: "Natural History Museum",
      city: "London",
      country: "UK",
      annualVisitors: 5_200_000,
      museumType: "Natural History",
      digitalPresenceScore: 45,
      competitorsPresent: ["google_arts_culture"],
      priority: "medium",
      notes: "Family-heavy audience — ideal for kids mode + gamification",
    },
    {
      museumName: "Acropolis Museum",
      city: "Athens",
      country: "GR",
      annualVisitors: 1_800_000,
      museumType: "Archaeology",
      digitalPresenceScore: 20,
      competitorsPresent: [],
      priority: "high",
      notes: "Top tourist destination, no digital tour solution",
    },
    {
      museumName: "National Museum of Korea",
      city: "Seoul",
      country: "KR",
      annualVisitors: 3_500_000,
      museumType: "History/Art",
      digitalPresenceScore: 30,
      competitorsPresent: [],
      priority: "high",
      notes: "Tech-savvy audience, no Western audio guide app",
    },
  ];
}

/** Sort opportunities by priority and visitor count */
export function rankOpportunities(
  opportunities: WhiteSpaceOpportunity[]
): WhiteSpaceOpportunity[] {
  const priorityOrder = { high: 0, medium: 1, low: 2 };
  return [...opportunities].sort((a, b) => {
    const pDiff = priorityOrder[a.priority] - priorityOrder[b.priority];
    if (pDiff !== 0) return pDiff;
    return b.annualVisitors - a.annualVisitors;
  });
}
