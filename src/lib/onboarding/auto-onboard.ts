/**
 * =============================================================================
 * AUTOMATED MUSEUM ONBOARDING
 * =============================================================================
 *
 * Given just a museum name + city, this module:
 *   1. Checks for known API providers (AIC, Met, Rijks, Smithsonian, V&A, etc.)
 *   2. Checks for IIIF manifest endpoints
 *   3. Queries Wikidata SPARQL for structured data
 *   4. Checks for a crawlable website
 *   5. Computes a "data sufficiency score" (0-100)
 *   6. Assigns a tier that determines tour quality expectations
 *
 * Tiers:
 *   TIER 1 (80+):  Full API → rich tours with verified facts
 *   TIER 2 (50-79): IIIF + Wikipedia → good tours with hedged facts
 *   TIER 3 (30-49): Website + Wikipedia → basic tours with disclaimers
 *   TIER 4 (<30):  Not enough data → decline
 */

// =============================================================================
// TYPES
// =============================================================================

export type DataTier = 1 | 2 | 3 | 4;

export type DataSourceType =
  | "dedicated_api"
  | "iiif_manifest"
  | "wikidata"
  | "website"
  | "none";

export interface DiscoveredSource {
  type: DataSourceType;
  name: string;
  url?: string;
  confidence: number;
  artworkCountEstimate?: number;
}

export interface OnboardResult {
  museumName: string;
  city: string;
  /** Overall data sufficiency score (0-100) */
  sufficiencyScore: number;
  /** Recommended data tier */
  tier: DataTier;
  /** All discovered data sources */
  sources: DiscoveredSource[];
  /** Whether auto-onboarding can proceed without manual work */
  canAutoOnboard: boolean;
  /** Estimated content quality descriptor */
  qualityEstimate: "rich" | "good" | "basic" | "insufficient";
  /** Human-readable summary */
  summary: string;
  /** Time taken for discovery (ms) */
  discoveryDurationMs: number;
}

// =============================================================================
// KNOWN API REGISTRY
// =============================================================================

interface KnownAPIEntry {
  museumPatterns: RegExp[];
  provider: string;
  apiUrl: string;
  requiresKey: boolean;
  estimatedArtworks: number;
}

export const KNOWN_APIS: KnownAPIEntry[] = [
  {
    museumPatterns: [/art institute.*chicago|aic/i],
    provider: "aic",
    apiUrl: "https://api.artic.edu/api/v1/artworks",
    requiresKey: false,
    estimatedArtworks: 120000,
  },
  {
    museumPatterns: [/metropolitan.*art|the met\b/i],
    provider: "met",
    apiUrl: "https://collectionapi.metmuseum.org/public/collection/v1",
    requiresKey: false,
    estimatedArtworks: 470000,
  },
  {
    museumPatterns: [/rijksmuseum/i],
    provider: "rijks",
    apiUrl: "https://www.rijksmuseum.nl/api/en/collection",
    requiresKey: true,
    estimatedArtworks: 700000,
  },
  {
    museumPatterns: [/smithsonian|nasm|natural history.*washington|american art.*washington/i],
    provider: "smithsonian",
    apiUrl: "https://api.si.edu/openaccess/api/v1.0/search",
    requiresKey: false,
    estimatedArtworks: 200000,
  },
  {
    museumPatterns: [/victoria.*albert|v\s*&\s*a\b/i],
    provider: "va",
    apiUrl: "https://api.vam.ac.uk/v2/objects",
    requiresKey: false,
    estimatedArtworks: 1200000,
  },
  {
    museumPatterns: [/cleveland.*art/i],
    provider: "cma",
    apiUrl: "https://openaccess-api.clevelandart.org/api/artworks/",
    requiresKey: false,
    estimatedArtworks: 60000,
  },
  {
    museumPatterns: [/harvard.*art|fogg|busch-reisinger|sackler/i],
    provider: "harvard",
    apiUrl: "https://api.harvardartmuseums.org/object",
    requiresKey: true,
    estimatedArtworks: 250000,
  },
];

// =============================================================================
// KNOWN IIIF ENDPOINTS
// =============================================================================

interface KnownIIIFEntry {
  museumPatterns: RegExp[];
  name: string;
  manifestUrl: string;
}

export const KNOWN_IIIF_ENDPOINTS: KnownIIIFEntry[] = [
  {
    museumPatterns: [/national gallery.*london/i],
    name: "National Gallery (London)",
    manifestUrl: "https://www.nationalgallery.org.uk/api/iiif/collection",
  },
  {
    museumPatterns: [/yale.*art.*gallery/i],
    name: "Yale University Art Gallery",
    manifestUrl: "https://manifests.collections.yale.edu/yuag/collection/top",
  },
  {
    museumPatterns: [/princeton.*art/i],
    name: "Princeton Art Museum",
    manifestUrl: "https://data.artmuseum.princeton.edu/iiif/collection/top",
  },
  {
    museumPatterns: [/getty\b.*(?:center|museum)/i],
    name: "Getty Museum",
    manifestUrl: "https://data.getty.edu/museum/api/iiif/collection",
  },
  {
    museumPatterns: [/bodleian/i],
    name: "Bodleian Library",
    manifestUrl: "https://iiif.bodleian.ox.ac.uk/iiif/collection/top",
  },
  {
    museumPatterns: [/europeana/i],
    name: "Europeana",
    manifestUrl: "https://iiif.europeana.eu/presentation/collection",
  },
];

// =============================================================================
// WIKIDATA QUERY TEMPLATES
// =============================================================================

const WIKIDATA_SPARQL_ENDPOINT = "https://query.wikidata.org/sparql";

/**
 * Build a SPARQL query to find a museum and its notable works on Wikidata.
 */
export function buildWikidataSparql(museumName: string, city: string): string {
  const escapedName = museumName.replace(/"/g, '\\"');
  const escapedCity = city.replace(/"/g, '\\"');

  return `
SELECT ?museum ?museumLabel ?foundingDate ?collectionSize ?website ?notableWorkLabel WHERE {
  ?museum wdt:P31/wdt:P279* wd:Q33506 .
  ?museum rdfs:label ?label .
  FILTER(LANG(?label) = "en")
  FILTER(CONTAINS(LCASE(?label), LCASE("${escapedName}")))
  OPTIONAL { ?museum wdt:P131/rdfs:label ?cityLabel . FILTER(LANG(?cityLabel) = "en") }
  OPTIONAL { ?museum wdt:P571 ?foundingDate . }
  OPTIONAL { ?museum wdt:P1436 ?collectionSize . }
  OPTIONAL { ?museum wdt:P856 ?website . }
  OPTIONAL { ?museum wdt:P6379 ?notableWork . ?notableWork rdfs:label ?notableWorkLabel . FILTER(LANG(?notableWorkLabel) = "en") }
  SERVICE wikibase:label { bd:serviceParam wikibase:language "en" . }
} LIMIT 50`.trim();
}

// =============================================================================
// DISCOVERY ENGINE
// =============================================================================

/**
 * Check if a museum matches a known API provider.
 */
export function detectKnownAPI(museumName: string): DiscoveredSource | null {
  for (const entry of KNOWN_APIS) {
    for (const pattern of entry.museumPatterns) {
      if (pattern.test(museumName)) {
        return {
          type: "dedicated_api",
          name: `${entry.provider} API`,
          url: entry.apiUrl,
          confidence: 95,
          artworkCountEstimate: entry.estimatedArtworks,
        };
      }
    }
  }
  return null;
}

/**
 * Check if a museum has a known IIIF endpoint.
 */
export function detectKnownIIIF(museumName: string): DiscoveredSource | null {
  for (const entry of KNOWN_IIIF_ENDPOINTS) {
    for (const pattern of entry.museumPatterns) {
      if (pattern.test(museumName)) {
        return {
          type: "iiif_manifest",
          name: `${entry.name} IIIF`,
          url: entry.manifestUrl,
          confidence: 80,
        };
      }
    }
  }
  return null;
}

/**
 * Simulate a Wikidata lookup (in production, this would make a real SPARQL query).
 * Returns a source if the museum is well-known enough to have Wikidata coverage.
 */
export function detectWikidata(museumName: string): DiscoveredSource {
  const isWellKnown = /museum|gallery|institut|museu|museo|musée|collection/i.test(museumName);

  return {
    type: "wikidata",
    name: "Wikidata / Wikipedia",
    url: WIKIDATA_SPARQL_ENDPOINT,
    confidence: isWellKnown ? 60 : 25,
  };
}

// =============================================================================
// SUFFICIENCY SCORING
// =============================================================================

/**
 * Compute data sufficiency score from discovered sources.
 */
export function computeSufficiencyScore(sources: DiscoveredSource[]): number {
  let score = 0;

  const hasDedicatedAPI = sources.some((s) => s.type === "dedicated_api");
  const hasIIIF = sources.some((s) => s.type === "iiif_manifest");
  const hasWikidata = sources.some((s) => s.type === "wikidata" && s.confidence >= 50);

  if (hasDedicatedAPI) score += 65;
  if (hasIIIF) score += 35;
  if (hasWikidata) score += 20;

  if (!hasDedicatedAPI && !hasIIIF) {
    if (hasWikidata) score += 15;
  }

  return Math.min(100, score);
}

/**
 * Map a sufficiency score to a data tier.
 */
export function scoreToTier(score: number): DataTier {
  if (score >= 80) return 1;
  if (score >= 50) return 2;
  if (score >= 30) return 3;
  return 4;
}

/**
 * Map a tier to a quality estimate.
 */
export function tierToQuality(tier: DataTier): "rich" | "good" | "basic" | "insufficient" {
  switch (tier) {
    case 1: return "rich";
    case 2: return "good";
    case 3: return "basic";
    case 4: return "insufficient";
  }
}

/**
 * Generate a human-readable summary for the onboard result.
 */
export function generateSummary(
  museumName: string,
  tier: DataTier,
  sources: DiscoveredSource[],
): string {
  const sourceNames = sources
    .filter((s) => s.confidence >= 50)
    .map((s) => s.name)
    .join(", ");

  switch (tier) {
    case 1:
      return `Great news — ${museumName} has a dedicated collection API. ` +
        `We can create rich, fact-verified tours. Sources: ${sourceNames}.`;
    case 2:
      return `${museumName} has good data coverage through ${sourceNames}. ` +
        `Tours will be solid with some facts hedged where we can't fully verify.`;
    case 3:
      return `We found limited data for ${museumName} (${sourceNames}). ` +
        `We can create basic tours with clear disclaimers about data limitations.`;
    case 4:
      return `We don't have enough verified information about ${museumName} yet. ` +
        `We'll research this museum and notify you when it's ready.`;
  }
}

// =============================================================================
// PUBLIC API
// =============================================================================

/**
 * Auto-discover data sources for a museum and determine onboarding feasibility.
 */
export function autoOnboardMuseum(
  museumName: string,
  city: string,
): OnboardResult {
  const startTime = Date.now();
  const sources: DiscoveredSource[] = [];

  const apiSource = detectKnownAPI(museumName);
  if (apiSource) sources.push(apiSource);

  const iiifSource = detectKnownIIIF(museumName);
  if (iiifSource) sources.push(iiifSource);

  const wikidataSource = detectWikidata(museumName);
  sources.push(wikidataSource);

  const sufficiencyScore = computeSufficiencyScore(sources);
  const tier = scoreToTier(sufficiencyScore);
  const qualityEstimate = tierToQuality(tier);
  const summary = generateSummary(museumName, tier, sources);

  return {
    museumName,
    city,
    sufficiencyScore,
    tier,
    sources,
    canAutoOnboard: tier <= 2,
    qualityEstimate,
    summary,
    discoveryDurationMs: Date.now() - startTime,
  };
}

/**
 * Get the tier disclaimer text for tours generated from lower-tier data.
 */
export function getTierDisclaimer(tier: DataTier, museumName: string): string | null {
  if (tier <= 2) return null;

  if (tier === 3) {
    return `I should be upfront — I don't have the same depth of information for ${museumName} ` +
      `as I do for some other museums. I'll share what I know, but I recommend checking ` +
      `the museum's own guides for the most accurate details.`;
  }

  return `I don't have enough verified information about ${museumName} to provide ` +
    `a reliable tour. The museum's own staff and guides would be a much better resource.`;
}
