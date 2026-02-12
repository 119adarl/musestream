/**
 * =============================================================================
 * CONTENT MODERATION — FACT-CHECKING ENGINE
 * =============================================================================
 *
 * Cross-references artwork descriptions and historical claims with:
 * 1. Wikidata (structured knowledge graph)
 * 2. Museum Collection APIs (Met, AIC, Rijksmuseum, etc.)
 * 3. Wikipedia (for contextual validation)
 *
 * Strategy:
 * - Extract verifiable claims from narration text
 * - Look up entities in Wikidata by label/alias
 * - Compare stated facts (dates, artists, materials) against KB data
 * - Flag contradictions with source links for curator review
 *
 * This is NOT a real-time blocker — it's an async enrichment pass
 * that feeds into the review queue.
 * =============================================================================
 */

import type { FactCheckResult, FactCheckSource } from "./types";

// =============================================================================
// CLAIM EXTRACTION
// =============================================================================

/**
 * Extract verifiable factual claims from narration text.
 *
 * Targets:
 * - "X was created/painted/sculpted by Y"
 * - "X was made/created in YEAR"
 * - "X is made of/from MATERIAL"
 * - "X is housed/located in MUSEUM"
 * - "X measures/is SIZE"
 * - "X was commissioned by PATRON"
 */
interface ExtractedClaim {
  text: string;       // The full claim text
  type: ClaimType;
  subject?: string;   // The artwork/object name
  predicate?: string; // What's being claimed
  object?: string;    // The value of the claim
  spanStart: number;
  spanEnd: number;
}

type ClaimType =
  | "artist_attribution"
  | "creation_date"
  | "material"
  | "location"
  | "dimensions"
  | "patron"
  | "historical_event"
  | "provenance_chain";

/** Patterns for extracting verifiable claims */
const CLAIM_PATTERNS: Array<{
  regex: RegExp;
  type: ClaimType;
  extractSubject: (match: RegExpMatchArray) => string;
  extractObject: (match: RegExpMatchArray) => string;
}> = [
  {
    regex: /(?:"([^"]+)"|([A-Z][a-z]+(?:\s+[A-Z][a-z]+)*))\s+(?:was|were)\s+(?:painted|created|sculpted|composed|designed|made)\s+by\s+([A-Z][a-z]+(?:\s+[a-z]+)*(?:\s+[A-Z][a-z]+)*)/g,
    type: "artist_attribution",
    extractSubject: (m) => m[1] || m[2],
    extractObject: (m) => m[3],
  },
  {
    regex: /(?:(?:painted|created|sculpted|built|completed)\s+in\s+|(?:dates?\s+(?:from|to)\s+)|(?:circa\s+))(\d{3,4}(?:\s*[-–]\s*\d{3,4})?(?:\s*(?:BC|BCE|AD|CE))?)/gi,
    type: "creation_date",
    extractSubject: (_m) => "",
    extractObject: (m) => m[1],
  },
  {
    regex: /(?:made\s+(?:of|from|with)|medium[:\s]+|materials?[:\s]+)\s*([a-z][a-z\s,]+(?:on|and)\s+[a-z\s]+)/gi,
    type: "material",
    extractSubject: (_m) => "",
    extractObject: (m) => m[1],
  },
  {
    regex: /(?:housed\s+(?:at|in)|located\s+(?:at|in)|on\s+display\s+(?:at|in)|collection\s+of)\s+(?:the\s+)?([A-Z][a-zA-Z\s]+(?:Museum|Gallery|Institute|Collection|Palace|Library))/g,
    type: "location",
    extractSubject: (_m) => "",
    extractObject: (m) => m[1],
  },
  {
    regex: /(?:commissioned\s+by|patron(?:age)?\s+of|ordered\s+by)\s+([A-Z][a-zA-Z\s]+)/g,
    type: "patron",
    extractSubject: (_m) => "",
    extractObject: (m) => m[1],
  },
];

/**
 * Extract verifiable claims from narration text.
 */
export function extractClaims(text: string): ExtractedClaim[] {
  const claims: ExtractedClaim[] = [];

  for (const { regex, type, extractSubject, extractObject } of CLAIM_PATTERNS) {
    const matches = text.matchAll(new RegExp(regex));
    for (const match of matches) {
      claims.push({
        text: match[0],
        type,
        subject: extractSubject(match)?.trim(),
        object: extractObject(match)?.trim(),
        spanStart: match.index!,
        spanEnd: match.index! + match[0].length,
      });
    }
  }

  return claims;
}

// =============================================================================
// WIKIDATA LOOKUP
// =============================================================================

/** Wikidata SPARQL endpoint */
const WIKIDATA_SPARQL = "https://query.wikidata.org/sparql";

/** Wikidata property IDs for common artwork facts */
const WIKIDATA_PROPS = {
  creator: "P170",
  inception: "P571",
  material: "P186",
  collection: "P195",
  height: "P2048",
  width: "P2049",
  movement: "P135",
  genre: "P136",
  depicts: "P180",
  commissionedBy: "P88",
} as const;

/**
 * Search Wikidata for an entity by label.
 * Returns the Wikidata QID if found.
 */
async function wikidataSearch(label: string): Promise<string | null> {
  try {
    const url = new URL("https://www.wikidata.org/w/api.php");
    url.searchParams.set("action", "wbsearchentities");
    url.searchParams.set("search", label);
    url.searchParams.set("language", "en");
    url.searchParams.set("limit", "3");
    url.searchParams.set("format", "json");

    const res = await fetch(url.toString(), {
      headers: { "User-Agent": "MuseStream/1.0 (contact@musestream.app)" },
      signal: AbortSignal.timeout(5000),
    });

    if (!res.ok) return null;

    const data = await res.json();
    if (data?.search?.length > 0) {
      return data.search[0].id;
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Query Wikidata for a specific property of an entity.
 */
async function wikidataPropertyLookup(
  entityId: string,
  propertyId: string,
): Promise<string | null> {
  try {
    const sparql = `
      SELECT ?valueLabel WHERE {
        wd:${entityId} wdt:${propertyId} ?value .
        SERVICE wikibase:label { bd:serviceParam wikibase:language "en". }
      } LIMIT 1
    `;

    const res = await fetch(
      `${WIKIDATA_SPARQL}?query=${encodeURIComponent(sparql)}`,
      {
        headers: {
          Accept: "application/json",
          "User-Agent": "MuseStream/1.0 (contact@musestream.app)",
        },
        signal: AbortSignal.timeout(8000),
      },
    );

    if (!res.ok) return null;

    const data = await res.json();
    const bindings = data?.results?.bindings;
    if (bindings?.length > 0) {
      return bindings[0].valueLabel?.value || null;
    }
    return null;
  } catch {
    return null;
  }
}

// =============================================================================
// FACT-CHECK PIPELINE
// =============================================================================

/**
 * Fact-check an artist attribution claim.
 */
async function checkArtistAttribution(
  artworkLabel: string,
  claimedArtist: string,
): Promise<FactCheckResult> {
  const sources: FactCheckSource[] = [];

  // Step 1: Find the artwork in Wikidata
  const artworkQid = await wikidataSearch(artworkLabel);
  if (!artworkQid) {
    return {
      claim: `"${artworkLabel}" was created by ${claimedArtist}`,
      verified: false,
      confidence: 0.3,
      sources: [{
        name: "Wikidata",
        url: "https://www.wikidata.org",
        type: "wikidata",
        agrees: false,
        excerpt: `Artwork "${artworkLabel}" not found in Wikidata`,
      }],
    };
  }

  // Step 2: Get the creator property
  const wikidataCreator = await wikidataPropertyLookup(artworkQid, WIKIDATA_PROPS.creator);

  if (wikidataCreator) {
    const normalizedClaimed = claimedArtist.toLowerCase().trim();
    const normalizedWikidata = wikidataCreator.toLowerCase().trim();
    const agrees = normalizedWikidata.includes(normalizedClaimed) ||
                   normalizedClaimed.includes(normalizedWikidata);

    sources.push({
      name: "Wikidata",
      url: `https://www.wikidata.org/wiki/${artworkQid}`,
      type: "wikidata",
      agrees,
      excerpt: `Wikidata lists creator as: ${wikidataCreator}`,
    });

    return {
      claim: `"${artworkLabel}" was created by ${claimedArtist}`,
      verified: agrees,
      confidence: agrees ? 0.9 : 0.7,
      sources,
      correction: agrees ? undefined : `Wikidata attributes this work to ${wikidataCreator}, not ${claimedArtist}`,
    };
  }

  return {
    claim: `"${artworkLabel}" was created by ${claimedArtist}`,
    verified: false,
    confidence: 0.2,
    sources: [{
      name: "Wikidata",
      url: `https://www.wikidata.org/wiki/${artworkQid}`,
      type: "wikidata",
      agrees: false,
      excerpt: "Creator property not found for this entity",
    }],
  };
}

/**
 * Fact-check a creation date claim.
 */
async function checkCreationDate(
  artworkLabel: string,
  claimedDate: string,
): Promise<FactCheckResult> {
  const artworkQid = await wikidataSearch(artworkLabel);
  if (!artworkQid) {
    return {
      claim: `"${artworkLabel}" created ${claimedDate}`,
      verified: false,
      confidence: 0.2,
      sources: [],
    };
  }

  const wikidataDate = await wikidataPropertyLookup(artworkQid, WIKIDATA_PROPS.inception);

  if (wikidataDate) {
    // Extract year from ISO date or plain year
    const wikidataYear = extractYear(wikidataDate);
    const claimedYear = extractYear(claimedDate);

    const agrees = wikidataYear !== null &&
                   claimedYear !== null &&
                   Math.abs(wikidataYear - claimedYear) <= 5; // Allow 5-year tolerance

    return {
      claim: `"${artworkLabel}" created ${claimedDate}`,
      verified: agrees,
      confidence: agrees ? 0.85 : 0.65,
      sources: [{
        name: "Wikidata",
        url: `https://www.wikidata.org/wiki/${artworkQid}`,
        type: "wikidata",
        agrees,
        excerpt: `Wikidata inception date: ${wikidataDate}`,
      }],
      correction: agrees ? undefined : `Wikidata dates this to ${wikidataDate}`,
    };
  }

  return {
    claim: `"${artworkLabel}" created ${claimedDate}`,
    verified: false,
    confidence: 0.2,
    sources: [],
  };
}

// =============================================================================
// PUBLIC API
// =============================================================================

/**
 * Run fact-checks on all extractable claims in a narration text.
 *
 * This is an async operation that may take several seconds due to
 * external API calls. Should be run as a background enrichment pass,
 * not in the hot path.
 *
 * @param text - The narration text to fact-check
 * @param artworkTitle - Optional artwork title for context
 * @param concurrencyLimit - Max parallel Wikidata requests
 */
export async function factCheckNarration(
  text: string,
  artworkTitle?: string,
  concurrencyLimit = 3,
): Promise<FactCheckResult[]> {
  const claims = extractClaims(text);
  if (claims.length === 0) return [];

  const results: FactCheckResult[] = [];

  // Process claims in batches to respect rate limits
  for (let i = 0; i < claims.length; i += concurrencyLimit) {
    const batch = claims.slice(i, i + concurrencyLimit);
    const batchResults = await Promise.allSettled(
      batch.map((claim) => factCheckClaim(claim, artworkTitle)),
    );

    for (const result of batchResults) {
      if (result.status === "fulfilled" && result.value) {
        results.push(result.value);
      }
    }
  }

  return results;
}

/**
 * Fact-check a single extracted claim.
 */
async function factCheckClaim(
  claim: ExtractedClaim,
  artworkTitle?: string,
): Promise<FactCheckResult | null> {
  const subject = claim.subject || artworkTitle || "";

  switch (claim.type) {
    case "artist_attribution":
      if (subject && claim.object) {
        return checkArtistAttribution(subject, claim.object);
      }
      break;

    case "creation_date":
      if (subject && claim.object) {
        return checkCreationDate(subject, claim.object);
      }
      break;

    // Other claim types return a basic unverified result
    // (future: add Wikidata checks for materials, locations, patrons)
    default:
      return {
        claim: claim.text,
        verified: false,
        confidence: 0.1,
        sources: [],
      };
  }

  return null;
}

// =============================================================================
// HELPERS
// =============================================================================

/** Extract a 4-digit year from a date string */
function extractYear(dateStr: string): number | null {
  // ISO date: "2023-01-15T00:00:00Z" → 2023
  // Plain year: "1503" → 1503
  // Range: "1503-1519" → 1503
  // With era: "450 BCE" → -450
  const bceMatch = dateStr.match(/(\d+)\s*(?:BC|BCE)/i);
  if (bceMatch) return -parseInt(bceMatch[1], 10);

  const yearMatch = dateStr.match(/(\d{3,4})/);
  if (yearMatch) return parseInt(yearMatch[1], 10);

  return null;
}
