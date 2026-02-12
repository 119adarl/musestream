/**
 * =============================================================================
 * COMPETITOR REGISTRY
 * =============================================================================
 *
 * Profiles for all tracked museum/tourism app competitors.
 * Data sourced from public websites, Crunchbase, and app stores.
 * =============================================================================
 */

import type { CompetitorProfile, CompetitorId } from "./types";

/** All tracked competitors */
export const COMPETITORS: Record<CompetitorId, CompetitorProfile> = {
  bloomberg_connects: {
    id: "bloomberg_connects",
    name: "Bloomberg Connects",
    website: "https://www.bloombergconnects.org",
    iosAppId: "1476456847",
    androidPackage: "org.bloomberg.connects",
    description:
      "Free digital guide app by Bloomberg Philanthropies. Provides audio tours, videos, and interactive maps for 200+ cultural institutions worldwide.",
    parentCompany: "Bloomberg Philanthropies",
    foundedYear: 2019,
    headcountRange: "20-50",
    totalFunding: "Philanthropic (undisclosed)",
    primaryMarket: "Art museums, cultural institutions",
    revenueModel: "free",
    lastUpdated: "2026-02-01",
  },

  smartguide: {
    id: "smartguide",
    name: "SmartGuide",
    website: "https://www.smartguide.org",
    iosAppId: "1232825804",
    androidPackage: "com.smartguide.app",
    description:
      "AI-powered digital travel guide for cities and tourist sites. GPS-triggered audio stories with auto-translation to 40+ languages.",
    parentCompany: "SmartGuide s.r.o.",
    foundedYear: 2015,
    headcountRange: "10-30",
    totalFunding: "€2M (Seed/Series A)",
    primaryMarket: "City tours, tourist attractions",
    revenueModel: "freemium",
    lastUpdated: "2026-02-01",
  },

  google_arts_culture: {
    id: "google_arts_culture",
    name: "Google Arts & Culture",
    website: "https://artsandculture.google.com",
    iosAppId: "1050970557",
    androidPackage: "com.google.android.apps.cultural",
    description:
      "Google's platform for exploring art, culture, and history from 2,000+ institutions. Features high-res artwork, virtual tours, and AI-powered explorations.",
    parentCompany: "Alphabet / Google",
    foundedYear: 2011,
    headcountRange: "100-200",
    totalFunding: "Internal (Google)",
    primaryMarket: "Global cultural institutions, virtual tours",
    revenueModel: "free",
    lastUpdated: "2026-02-01",
  },

  vox_city: {
    id: "vox_city",
    name: "Vox City",
    website: "https://www.vfrguide.com",
    iosAppId: "1190125667",
    androidPackage: "com.vfrguide.android",
    description:
      "Self-guided walking tour app with downloadable audio guides for 40+ cities. Combines city tours with museum content.",
    parentCompany: "Vox Group",
    foundedYear: 2013,
    headcountRange: "50-100",
    totalFunding: "Undisclosed",
    primaryMarket: "City tours, sightseeing",
    revenueModel: "paid",
    lastUpdated: "2026-02-01",
  },

  izi_travel: {
    id: "izi_travel",
    name: "izi.TRAVEL",
    website: "https://izi.travel",
    iosAppId: "594691768",
    androidPackage: "travel.izi.android",
    description:
      "User-generated audio guide platform with 15,000+ guides across museums, cities, and cultural sites. Free for visitors, SaaS for providers.",
    parentCompany: "izi.TRAVEL BV",
    foundedYear: 2011,
    headcountRange: "20-40",
    totalFunding: "€5M+",
    primaryMarket: "Museums, city tours, cultural sites",
    revenueModel: "freemium",
    lastUpdated: "2026-02-01",
  },

  acoustiguide: {
    id: "acoustiguide",
    name: "Acoustiguide",
    website: "https://www.acoustiguide.com",
    iosAppId: undefined,
    androidPackage: undefined,
    description:
      "Enterprise audio tour provider serving major museums since 1957. Hardware + software solutions. White-label mobile apps.",
    parentCompany: "Acoustiguide Corporation",
    foundedYear: 1957,
    headcountRange: "100-250",
    totalFunding: "Private",
    primaryMarket: "Major museums, enterprise",
    revenueModel: "enterprise",
    lastUpdated: "2026-02-01",
  },

  guide_id: {
    id: "guide_id",
    name: "GuideID",
    website: "https://www.guideid.com",
    iosAppId: "1476812345",
    androidPackage: "com.guideid.app",
    description:
      "White-label museum guide platform with CMS, analytics, and beacon integration. B2B focus on mid-size museums.",
    parentCompany: "GuideID Ltd",
    foundedYear: 2017,
    headcountRange: "10-25",
    totalFunding: "£1.5M",
    primaryMarket: "Mid-size museums, heritage sites",
    revenueModel: "b2b_saas",
    lastUpdated: "2026-02-01",
  },

  detour: {
    id: "detour",
    name: "Detour",
    website: "https://www.detour.com",
    iosAppId: undefined,
    androidPackage: undefined,
    description:
      "Immersive audio walking tours with cinematic production quality. Acquired by Bose in 2018. Technology now integrated into Bose AR platform.",
    parentCompany: "Bose Corporation",
    foundedYear: 2015,
    headcountRange: "Absorbed into Bose",
    totalFunding: "$3.5M",
    primaryMarket: "City walking tours",
    revenueModel: "paid",
    lastUpdated: "2026-02-01",
  },

  cuseum: {
    id: "cuseum",
    name: "Cuseum",
    website: "https://cuseum.com",
    iosAppId: undefined,
    androidPackage: undefined,
    description:
      "Museum engagement platform: membership management, digital experiences, AR/VR. B2B SaaS for mid-to-large museums.",
    parentCompany: "Cuseum Inc",
    foundedYear: 2014,
    headcountRange: "20-40",
    totalFunding: "$3M+",
    primaryMarket: "Museum membership, digital engagement",
    revenueModel: "b2b_saas",
    lastUpdated: "2026-02-01",
  },
};

/** Get a competitor by ID */
export function getCompetitor(id: CompetitorId): CompetitorProfile {
  return COMPETITORS[id];
}

/** Get all competitors as an array */
export function getAllCompetitors(): CompetitorProfile[] {
  return Object.values(COMPETITORS);
}

/** Get competitors with mobile apps (for app store monitoring) */
export function getCompetitorsWithApps(): CompetitorProfile[] {
  return Object.values(COMPETITORS).filter(
    (c) => c.iosAppId || c.androidPackage
  );
}
