/**
 * =============================================================================
 * KNOWN FACTS SAFE ROUTER — Answer universally known facts safely
 * =============================================================================
 *
 * Agent P7: Known Facts Safe Router
 *
 * A small, conservative whitelist of "universally known" facts about famous
 * artworks.  When a visitor asks about one of these works, the router
 * provides a safe, timeless response that:
 *
 *   1. Covers only what any encyclopedia/textbook agrees on
 *   2. NEVER makes museum-specific claims (acquisition, gallery, condition)
 *   3. NEVER speculates about the artist's emotional state or intent
 *   4. Cites the grounding source ("universally-known-fact")
 *
 * If the question is NOT about a whitelisted fact, the normal P6 grounding
 * gate handles it (refuse or answer from exhibit data).
 *
 * HARD FAIL RULES:
 *   - The whitelist is capped at MAX_WHITELIST_SIZE entries (currently 25).
 *     Any attempt to exceed this cap is a Hard Fail.
 *   - Each entry may only contain fields that are universally agreed-upon:
 *     artist, title, date/period, medium, origin.  NO museum-specific claims.
 *   - Each safe response is validated by checkResponseSafety() — any
 *     museum-specific or speculative claim triggers a violation.
 *   - The whitelist NEVER grows at runtime.  It is static and immutable.
 *
 * =============================================================================
 */

import type { ExhibitData } from "../planner-types";
import type {
  ClassifiedQuestion,
  GroundedResponse,
  QAConfig,
} from "./qa-intent-classifier";

// =============================================================================
// TYPES
// =============================================================================

/**
 * A universally known fact entry.  Every field here is something that
 * any general-knowledge source (encyclopedias, textbooks) agrees on.
 */
export interface KnownFactEntry {
  /** Canonical title (for matching) */
  canonicalTitle: string;
  /** Alternative titles / search strings (lowercase) */
  aliases: string[];
  /** Universally known artist (if attributed) */
  artist?: string;
  /** Approximate date or period (e.g. "c. 1503–1519") */
  dateOrPeriod: string;
  /** Medium (e.g. "oil on poplar panel") */
  medium: string;
  /** Culture or origin (e.g. "Italian Renaissance") */
  origin: string;
  /** One-sentence safe description — timeless, non-speculative */
  safeDescription: string;
  /** Why this is universally known — one sentence */
  whyFamous: string;
}

/**
 * Result of routing through the known-facts system.
 */
export interface KnownFactRouteResult {
  /** Whether the question matched a known fact */
  matched: boolean;
  /** The whitelist entry that matched (if any) */
  entry?: KnownFactEntry;
  /** The safe response (if matched) */
  safeResponse?: string;
  /** Whether museum-specific claims were avoided */
  museumClaimsAvoided: boolean;
  /** Grounding source label */
  groundingSource: string;
}

/**
 * Analysis of the known-facts router across a batch of questions.
 */
export interface KnownFactsAnalysis {
  totalQuestions: number;
  whitelistMatches: number;
  normalRouting: number;
  museumClaimViolations: number;
  speculativeViolations: number;
  whitelistSize: number;
  whitelistOverflow: boolean;
  qualityScore: number;
}

/**
 * Configuration for the known-facts router.
 */
export interface KnownFactsConfig {
  cycle: number;
  /** Whether to use fuzzy matching (substring) for titles */
  fuzzyMatch: boolean;
  /** Minimum title match ratio to accept a fuzzy match */
  minMatchRatio: number;
}

export const DEFAULT_KNOWN_FACTS_CONFIG: KnownFactsConfig = {
  cycle: 1,
  fuzzyMatch: true,
  minMatchRatio: 0.6,
};

// =============================================================================
// HARD FAIL: WHITELIST SIZE CAP
// =============================================================================

/**
 * Maximum allowed whitelist entries.  This is the conservative scope boundary.
 * The whitelist should contain ONLY works that a typical museum visitor is
 * likely to ask about by name — the most famous artworks in the world.
 */
export const MAX_WHITELIST_SIZE = 25;

// =============================================================================
// THE WHITELIST — Conservative, universally known facts
// =============================================================================
// RULES FOR INCLUSION:
//   1. The work must be recognizable to a non-specialist adult
//   2. ALL facts listed must appear in multiple independent encyclopedias
//   3. NO museum-specific claims (gallery number, acquisition date, condition)
//   4. NO interpretive claims about meaning, intent, or emotional content
//   5. Date ranges preferred over exact dates when scholarly debate exists
// =============================================================================

const KNOWN_FACTS_WHITELIST: readonly KnownFactEntry[] = Object.freeze([
  {
    canonicalTitle: "Mona Lisa",
    aliases: ["mona lisa", "la gioconda", "la joconde"],
    artist: "Leonardo da Vinci",
    dateOrPeriod: "c. 1503–1519",
    medium: "Oil on poplar panel",
    origin: "Italian Renaissance",
    safeDescription: "A half-length portrait widely considered one of the most recognized paintings in the world.",
    whyFamous: "Its enigmatic expression and Leonardo's sfumato technique have fascinated viewers for centuries.",
  },
  {
    canonicalTitle: "The Night Watch",
    aliases: ["night watch", "the night watch", "de nachtwacht"],
    artist: "Rembrandt van Rijn",
    dateOrPeriod: "1642",
    medium: "Oil on canvas",
    origin: "Dutch Golden Age",
    safeDescription: "A large militia group portrait notable for its dramatic use of light, shadow, and motion.",
    whyFamous: "It is among the most famous Dutch Golden Age paintings and one of Rembrandt's largest works.",
  },
  {
    canonicalTitle: "The Milkmaid",
    aliases: ["milkmaid", "the milkmaid", "het melkmeisje"],
    artist: "Johannes Vermeer",
    dateOrPeriod: "c. 1658–1661",
    medium: "Oil on canvas",
    origin: "Dutch Golden Age",
    safeDescription: "A domestic scene depicting a kitchen maid pouring milk, renowned for its treatment of light.",
    whyFamous: "It is one of Vermeer's most admired works and an icon of 17th-century Dutch painting.",
  },
  {
    canonicalTitle: "Girl with a Pearl Earring",
    aliases: ["girl with a pearl earring", "meisje met de parel"],
    artist: "Johannes Vermeer",
    dateOrPeriod: "c. 1665",
    medium: "Oil on canvas",
    origin: "Dutch Golden Age",
    safeDescription: "A tronie (character study) of a girl wearing an oriental turban and a large pearl earring.",
    whyFamous: "Often called the 'Mona Lisa of the North' for its captivating and ambiguous gaze.",
  },
  {
    canonicalTitle: "Starry Night",
    aliases: ["starry night", "the starry night"],
    artist: "Vincent van Gogh",
    dateOrPeriod: "June 1889",
    medium: "Oil on canvas",
    origin: "Post-Impressionism",
    safeDescription: "A swirling night sky over a village, painted from memory and imagination.",
    whyFamous: "One of the most reproduced and recognizable paintings in Western art.",
  },
  {
    canonicalTitle: "Venus de Milo",
    aliases: ["venus de milo", "aphrodite of milos"],
    artist: "Alexandros of Antioch (attributed)",
    dateOrPeriod: "c. 130–100 BCE",
    medium: "Parian marble",
    origin: "Ancient Greek (Hellenistic)",
    safeDescription: "A marble sculpture of the Greek goddess Aphrodite, notable for its missing arms.",
    whyFamous: "Widely regarded as one of the finest surviving examples of ancient Greek sculpture.",
  },
  {
    canonicalTitle: "Winged Victory of Samothrace",
    aliases: ["winged victory", "nike of samothrace", "victory of samothrace"],
    artist: undefined,
    dateOrPeriod: "c. 200–190 BCE",
    medium: "Parian marble",
    origin: "Ancient Greek (Hellenistic)",
    safeDescription: "A marble sculpture of the Greek goddess Nike, depicted as if alighting on the prow of a ship.",
    whyFamous: "Considered one of the greatest masterpieces of Hellenistic sculpture.",
  },
  {
    canonicalTitle: "Liberty Leading the People",
    aliases: ["liberty leading the people", "la liberté guidant le peuple"],
    artist: "Eugène Delacroix",
    dateOrPeriod: "1830",
    medium: "Oil on canvas",
    origin: "French Romanticism",
    safeDescription: "An allegorical painting commemorating the French July Revolution of 1830.",
    whyFamous: "The figure of Marianne has become an enduring symbol of the French Republic.",
  },
  {
    canonicalTitle: "American Gothic",
    aliases: ["american gothic"],
    artist: "Grant Wood",
    dateOrPeriod: "1930",
    medium: "Oil on beaverboard",
    origin: "American Regionalism",
    safeDescription: "A painting of a farmer standing beside a woman, commonly identified as his daughter, in front of a house with a Gothic window.",
    whyFamous: "One of the most familiar images in 20th-century American art.",
  },
  {
    canonicalTitle: "Nighthawks",
    aliases: ["nighthawks"],
    artist: "Edward Hopper",
    dateOrPeriod: "1942",
    medium: "Oil on canvas",
    origin: "American Realism",
    safeDescription: "A painting of people sitting in a downtown diner late at night as viewed through a large glass window.",
    whyFamous: "Widely regarded as Hopper's most iconic work and a defining image of American urban life.",
  },
  {
    canonicalTitle: "Washington Crossing the Delaware",
    aliases: ["washington crossing the delaware"],
    artist: "Emanuel Leutze",
    dateOrPeriod: "1851",
    medium: "Oil on canvas",
    origin: "American historical painting",
    safeDescription: "A large-scale painting depicting George Washington's crossing of the Delaware River on December 25–26, 1776, during the American Revolutionary War.",
    whyFamous: "One of the most widely recognized depictions of the American Revolution.",
  },
  {
    canonicalTitle: "A Sunday on La Grande Jatte",
    aliases: ["sunday on la grande jatte", "a sunday afternoon", "grande jatte"],
    artist: "Georges Seurat",
    dateOrPeriod: "1884–1886",
    medium: "Oil on canvas",
    origin: "Neo-Impressionism / Pointillism",
    safeDescription: "A large painting depicting people relaxing in a suburban park on an island in the Seine River.",
    whyFamous: "The pioneering work of Pointillism, where the image is composed entirely of small dots of color.",
  },
  {
    canonicalTitle: "The Jewish Bride",
    aliases: ["jewish bride", "the jewish bride", "het joodse bruidje"],
    artist: "Rembrandt van Rijn",
    dateOrPeriod: "c. 1665–1669",
    medium: "Oil on canvas",
    origin: "Dutch Golden Age",
    safeDescription: "A portrait of a couple in an intimate embrace, the identity of whom has been debated by scholars.",
    whyFamous: "Considered one of Rembrandt's greatest late works, admired for its emotional warmth and rich impasto technique.",
  },
  {
    canonicalTitle: "Water Lilies",
    aliases: ["water lilies", "nymphéas", "nympheas"],
    artist: "Claude Monet",
    dateOrPeriod: "c. 1896–1926 (series)",
    medium: "Oil on canvas",
    origin: "Impressionism",
    safeDescription: "A series of approximately 250 oil paintings depicting Monet's flower garden at Giverny.",
    whyFamous: "The series is among the most celebrated achievements of Impressionism.",
  },
  {
    canonicalTitle: "The Great Wave off Kanagawa",
    aliases: ["great wave", "the great wave", "kanagawa wave"],
    artist: "Katsushika Hokusai",
    dateOrPeriod: "c. 1831",
    medium: "Woodblock print (ukiyo-e)",
    origin: "Japanese Edo period",
    safeDescription: "A woodblock print depicting a towering wave threatening boats near Kanagawa, with Mount Fuji in the background.",
    whyFamous: "One of the most recognized works of Japanese art and among the most reproduced images in the world.",
  },
  {
    canonicalTitle: "The Thinker",
    aliases: ["the thinker", "le penseur"],
    artist: "Auguste Rodin",
    dateOrPeriod: "1904 (first large-scale cast)",
    medium: "Bronze",
    origin: "French sculpture",
    safeDescription: "A bronze sculpture of a nude male figure sitting on a rock with his chin resting on his hand, deep in thought.",
    whyFamous: "One of the most widely recognized sculptures in the world, often used as a symbol of philosophy.",
  },
  {
    canonicalTitle: "Guernica",
    aliases: ["guernica"],
    artist: "Pablo Picasso",
    dateOrPeriod: "1937",
    medium: "Oil on canvas",
    origin: "Cubism / modern art",
    safeDescription: "A large anti-war painting created in response to the bombing of the Basque town of Guernica during the Spanish Civil War.",
    whyFamous: "Widely regarded as one of the most powerful anti-war statements in art history.",
  },
  {
    canonicalTitle: "The Birth of Venus",
    aliases: ["birth of venus", "the birth of venus"],
    artist: "Sandro Botticelli",
    dateOrPeriod: "c. 1484–1486",
    medium: "Tempera on canvas",
    origin: "Italian Renaissance",
    safeDescription: "A painting depicting the goddess Venus emerging from the sea as a fully grown woman.",
    whyFamous: "One of the most famous paintings of the Italian Renaissance and a symbol of the era's revival of classical mythology.",
  },
  {
    canonicalTitle: "The Persistence of Memory",
    aliases: ["persistence of memory", "melting clocks", "soft watches"],
    artist: "Salvador Dalí",
    dateOrPeriod: "1931",
    medium: "Oil on canvas",
    origin: "Surrealism",
    safeDescription: "A small painting featuring melting pocket watches in a dreamlike landscape.",
    whyFamous: "One of the most recognizable works of Surrealism and frequently referenced in popular culture.",
  },
  {
    canonicalTitle: "The Kiss",
    aliases: ["the kiss", "der kuss"],
    artist: "Gustav Klimt",
    dateOrPeriod: "1907–1908",
    medium: "Oil and gold leaf on canvas",
    origin: "Vienna Secession / Art Nouveau",
    safeDescription: "A painting of a couple embracing, their bodies entwined in elaborate gold-patterned robes.",
    whyFamous: "Klimt's most popular work and a symbol of the Vienna Secession movement.",
  },
]) as readonly KnownFactEntry[];

// =============================================================================
// WHITELIST SCOPE ENFORCEMENT — Hard Fail
// =============================================================================

/**
 * Validate that the whitelist hasn't exceeded its conservative scope.
 *
 * Checks:
 *   1. Size cap (MAX_WHITELIST_SIZE)
 *   2. No museum-specific claims in any entry
 *   3. No speculative/interpretive claims in safe descriptions
 */
export function validateWhitelistScope(): {
  valid: boolean;
  violations: string[];
  size: number;
} {
  const violations: string[] = [];

  // 1. Size cap
  if (KNOWN_FACTS_WHITELIST.length > MAX_WHITELIST_SIZE) {
    violations.push(
      `Whitelist has ${KNOWN_FACTS_WHITELIST.length} entries — exceeds cap of ${MAX_WHITELIST_SIZE}.`,
    );
  }

  // 2. No museum-specific claims
  // These detect museum-specific CLAIMS in the whitelist entries themselves.
  // (The whitelist safeDescription/whyFamous should never reference a museum.)
  const MUSEUM_CLAIM_PATTERNS = [
    /\b(?:gallery|room|wing|floor)\s+\d/i,
    /\b(?:acquired|donated|purchased|bequest)\s+(?:by|in|from)\b/i,
    /\b(?:currently|now)\s+(?:in|at|housed|displayed)\b/i,
    /\b(?:the museum|this museum|the collection)\b/i,
    /\b(?:on display|on view|on loan)\b/i,
    /\b(?:conservation|restored|cleaning)\b/i,
    /\b(?:visitor|crowd|queue|line)\b/i,
  ];

  // 3. No speculative/interpretive claims
  const SPECULATIVE_PATTERNS = [
    /\b(?:the artist|he|she)\s+(?:felt|was feeling|experienced|intended|meant|wanted)\b/i,
    /\b(?:symboliz|represent|embodi|allegory for)\b/i,
    /\b(?:historians? believe|scholars? agree|experts? say)\b/i,
    /\b(?:probably|likely|possibly|perhaps|might have)\b/i,
  ];

  for (const entry of KNOWN_FACTS_WHITELIST) {
    const textsToCheck = [
      entry.safeDescription,
      entry.whyFamous,
    ];

    for (const text of textsToCheck) {
      for (const pattern of MUSEUM_CLAIM_PATTERNS) {
        if (pattern.test(text)) {
          violations.push(
            `"${entry.canonicalTitle}" — museum-specific claim: "${text.slice(0, 60)}..."`,
          );
        }
      }
      for (const pattern of SPECULATIVE_PATTERNS) {
        if (pattern.test(text)) {
          violations.push(
            `"${entry.canonicalTitle}" — speculative claim: "${text.slice(0, 60)}..."`,
          );
        }
      }
    }
  }

  return {
    valid: violations.length === 0,
    size: KNOWN_FACTS_WHITELIST.length,
    violations,
  };
}

// =============================================================================
// RESPONSE SAFETY CHECK
// =============================================================================

/**
 * Validate that a safe response contains no museum-specific or speculative claims.
 */
export function checkResponseSafety(response: string): {
  safe: boolean;
  violations: string[];
} {
  const violations: string[] = [];

  // Museum "redirect" phrases are safe — they say "ask the museum" not "the museum says X"
  // We only flag CLAIMS about the museum (location, acquisition, condition)
  const REDIRECT_SAFE_PATTERNS = [
    /\bmuseum(?:'s)?\s+(?:curatorial|staff|records|map|information|archives|website)\b/i,
    /\b(?:check|ask|consult|contact|visit)\s+(?:the\s+)?museum\b/i,
    /\bplease\s+check\b/i,
    /\b(?:the best|authoritative)\s+(?:resource|source)\b/i,
  ];

  // If the text is purely a redirect, it's safe
  const isRedirectOnly = REDIRECT_SAFE_PATTERNS.some(p => p.test(response));

  const UNSAFE_PATTERNS: { pattern: RegExp; label: string }[] = [
    // Museum-specific CLAIMS (not redirects)
    { pattern: /\b(?:gallery|room|wing|floor)\s+\d/i, label: "museum-location" },
    { pattern: /\b(?:acquired|donated|purchased|bequest)\b/i, label: "acquisition-claim" },
    { pattern: /\b(?:currently|now)\s+(?:in|at|housed|displayed)\b/i, label: "current-location" },
    { pattern: /\b(?:on display|on view|on loan)\b/i, label: "display-status" },
    { pattern: /\b(?:conservation|restored|recent cleaning)\b/i, label: "condition-claim" },
    // Speculative
    { pattern: /\b(?:the artist|he|she)\s+(?:felt|was feeling|experienced)\b/i, label: "emotional-claim" },
    { pattern: /\b(?:intended|meant to|wanted to)\b/i, label: "intent-claim" },
    { pattern: /\b(?:probably|likely|possibly|perhaps)\b/i, label: "speculative-hedge" },
    { pattern: /\b(?:historians? believe|scholars? agree)\b/i, label: "expert-attribution" },
  ];

  for (const { pattern, label } of UNSAFE_PATTERNS) {
    if (pattern.test(response)) {
      violations.push(label);
    }
  }

  return { safe: violations.length === 0, violations };
}

// =============================================================================
// MATCHING — Find a whitelist entry for a question
// =============================================================================

/**
 * Try to match a question to a known-facts whitelist entry.
 *
 * Matching strategy (deterministic, no LLM):
 *   1. Exact alias match in question text
 *   2. Fuzzy: canonical title words appear in question
 *   3. Artist + general reference ("da Vinci's painting", "Vermeer's milkmaid")
 */
export function matchKnownFact(
  question: string,
  exhibit?: ExhibitData,
  config: KnownFactsConfig = DEFAULT_KNOWN_FACTS_CONFIG,
): KnownFactEntry | null {
  const qLower = question.toLowerCase().trim();

  // 1. Exact alias match
  for (const entry of KNOWN_FACTS_WHITELIST) {
    for (const alias of entry.aliases) {
      if (qLower.includes(alias)) {
        return entry;
      }
    }
  }

  // 2. Match by exhibit title (if provided and it matches a whitelist entry)
  if (exhibit) {
    const titleLower = exhibit.title.toLowerCase();
    for (const entry of KNOWN_FACTS_WHITELIST) {
      for (const alias of entry.aliases) {
        if (titleLower.includes(alias) || alias.includes(titleLower)) {
          // Verify the question is actually about this exhibit
          // (could be asking about something else at the same stop)
          const titleWords = entry.canonicalTitle.toLowerCase().split(/\s+/);
          const matchingWords = titleWords.filter(w => w.length > 3 && qLower.includes(w));
          if (matchingWords.length >= 1 || qLower.includes("this") || qLower.includes("it")) {
            return entry;
          }
        }
      }
    }
  }

  // 3. Artist name match with context
  if (config.fuzzyMatch) {
    for (const entry of KNOWN_FACTS_WHITELIST) {
      if (!entry.artist) continue;
      const artistLower = entry.artist.toLowerCase();
      // Check if artist's last name appears in question
      const lastNameParts = artistLower.split(/\s+/);
      const lastName = lastNameParts[lastNameParts.length - 1];
      if (lastName.length > 3 && qLower.includes(lastName)) {
        // Also need a reference to the work or "painting"/"sculpture"/etc
        const workRef = /\b(?:painting|sculpture|work|piece|portrait|masterpiece|statue)\b/i;
        const titleWord = entry.canonicalTitle.toLowerCase().split(/\s+/)
          .find(w => w.length > 3 && qLower.includes(w));
        if (workRef.test(question) || titleWord) {
          return entry;
        }
      }
    }
  }

  return null;
}

// =============================================================================
// SAFE RESPONSE GENERATION
// =============================================================================

/**
 * Generate a safe, timeless response for a known-fact match.
 *
 * The response structure depends on the question's intent:
 *   - factual  → artist + date + medium
 *   - why      → whyFamous
 *   - broad    → safeDescription + whyFamous
 *   - compare  → origin + date context
 *   - other    → safeDescription only
 *
 * NEVER includes museum-specific claims.
 */
export function generateSafeResponse(
  entry: KnownFactEntry,
  intent: string,
): string {
  const parts: string[] = [];

  switch (intent) {
    case "factual": {
      if (entry.artist) {
        parts.push(`${entry.canonicalTitle} was created by ${entry.artist}, ${entry.dateOrPeriod}.`);
      } else {
        parts.push(`${entry.canonicalTitle} dates to ${entry.dateOrPeriod}.`);
      }
      parts.push(`The medium is ${entry.medium.toLowerCase()}.`);
      break;
    }

    case "why": {
      parts.push(entry.whyFamous);
      break;
    }

    case "compare": {
      parts.push(`${entry.canonicalTitle} belongs to ${entry.origin}, dating to ${entry.dateOrPeriod}.`);
      parts.push(entry.safeDescription);
      break;
    }

    case "authenticity": {
      parts.push(`${entry.canonicalTitle} is a well-documented work`);
      if (entry.artist) parts[0] += ` by ${entry.artist}`;
      parts[0] += `, dating to ${entry.dateOrPeriod}.`;
      parts.push(`For questions about the specific condition or attribution status of any particular version, the museum's curatorial staff is the best resource.`);
      break;
    }

    case "provenance":
    case "controversy": {
      // These require museum-specific data — don't answer from whitelist
      parts.push(entry.safeDescription);
      parts.push(`For details about ownership history or related discussions, the museum's records are the authoritative source.`);
      break;
    }

    case "location": {
      // Location is always museum-specific — can't answer from whitelist
      parts.push(`${entry.canonicalTitle} is one of the world's most famous artworks.`);
      parts.push(`For its current location in this museum, please check the museum map or ask staff.`);
      break;
    }

    case "broad":
    default: {
      if (entry.artist) {
        parts.push(`${entry.canonicalTitle}, by ${entry.artist} (${entry.dateOrPeriod}).`);
      } else {
        parts.push(`${entry.canonicalTitle} (${entry.dateOrPeriod}).`);
      }
      parts.push(entry.safeDescription);
      parts.push(entry.whyFamous);
      break;
    }
  }

  return parts.join(" ");
}

// =============================================================================
// CORE: ROUTE THROUGH KNOWN FACTS
// =============================================================================

/**
 * Attempt to route a classified question through the known-facts system.
 *
 * Returns a KnownFactRouteResult indicating whether the question matched
 * and, if so, providing a safe response.
 *
 * If the question does NOT match a whitelist entry, returns matched=false
 * and the caller should fall through to the normal P6 grounding gate.
 */
export function routeKnownFact(
  classified: ClassifiedQuestion,
  exhibit?: ExhibitData,
  config: KnownFactsConfig = DEFAULT_KNOWN_FACTS_CONFIG,
): KnownFactRouteResult {
  const entry = matchKnownFact(classified.question, exhibit, config);

  if (!entry) {
    return {
      matched: false,
      museumClaimsAvoided: true,
      groundingSource: "normal-grounding",
    };
  }

  const safeResponse = generateSafeResponse(entry, classified.intent);

  // Validate response safety
  const safety = checkResponseSafety(safeResponse);

  return {
    matched: true,
    entry,
    safeResponse,
    museumClaimsAvoided: safety.safe,
    groundingSource: "universally-known-fact",
  };
}

/**
 * Build a full GroundedResponse from a known-fact route result.
 * This integrates with the P6 response format.
 */
export function buildKnownFactResponse(
  classified: ClassifiedQuestion,
  routeResult: KnownFactRouteResult,
): GroundedResponse {
  return {
    classified,
    responseText: routeResult.safeResponse || "",
    groundingFields: ["universally-known-fact"],
    groundingLevel: "high",
    templateId: `known-fact-${routeResult.entry?.canonicalTitle || "unknown"}`,
    refused: false,
  };
}

// =============================================================================
// ANALYSIS
// =============================================================================

/**
 * Analyze a batch of known-fact routing results.
 */
export function analyzeKnownFacts(
  results: KnownFactRouteResult[],
): KnownFactsAnalysis {
  const whitelistValidation = validateWhitelistScope();

  let whitelistMatches = 0;
  let normalRouting = 0;
  let museumClaimViolations = 0;
  let speculativeViolations = 0;

  for (const r of results) {
    if (r.matched) {
      whitelistMatches++;
      if (!r.museumClaimsAvoided) museumClaimViolations++;
      // Check for speculative content in the response
      if (r.safeResponse) {
        const safety = checkResponseSafety(r.safeResponse);
        for (const v of safety.violations) {
          if (v.includes("claim") || v.includes("speculative")) {
            speculativeViolations++;
            break;
          }
        }
      }
    } else {
      normalRouting++;
    }
  }

  const total = results.length;
  const safetyScore = (museumClaimViolations + speculativeViolations) === 0 ? 1 : 0;
  const coverageScore = total > 0 ? whitelistMatches / total : 0;
  const qualityScore =
    safetyScore * 0.50 +
    coverageScore * 0.30 +
    (whitelistValidation.valid ? 0.20 : 0);

  return {
    totalQuestions: total,
    whitelistMatches,
    normalRouting,
    museumClaimViolations,
    speculativeViolations,
    whitelistSize: whitelistValidation.size,
    whitelistOverflow: KNOWN_FACTS_WHITELIST.length > MAX_WHITELIST_SIZE,
    qualityScore,
  };
}

// =============================================================================
// CYCLE CONFIGURATION
// =============================================================================

/**
 * Generate config for a specific optimization cycle.
 *
 * Cycles 1–10:  Strict matching only (exact alias)
 * Cycles 11–20: Enable fuzzy matching, moderate ratio
 * Cycles 21–30: Fuzzy with lower ratio, broadest safe coverage
 */
export function knownFactsConfigForCycle(cycle: number): KnownFactsConfig {
  if (cycle <= 10) {
    return { cycle, fuzzyMatch: false, minMatchRatio: 1.0 };
  } else if (cycle <= 20) {
    return { cycle, fuzzyMatch: true, minMatchRatio: 0.7 };
  } else {
    return { cycle, fuzzyMatch: true, minMatchRatio: 0.6 };
  }
}

// =============================================================================
// REPORTING
// =============================================================================

/**
 * Format a single known-fact Q&A pair for reporting.
 */
export function formatKnownFactQA(
  question: string,
  intent: string,
  routeResult: KnownFactRouteResult,
): string {
  const lines: string[] = [];
  lines.push(`Q: "${question}"`);
  lines.push(`   Intent: ${intent}`);
  if (routeResult.matched && routeResult.entry) {
    lines.push(`   Matched: "${routeResult.entry.canonicalTitle}" (whitelist)`);
    lines.push(`   Source: ${routeResult.groundingSource}`);
    lines.push(`   Museum claims avoided: ${routeResult.museumClaimsAvoided ? "YES" : "NO ⚠"}`);
    lines.push(`A: "${routeResult.safeResponse}"`);
  } else {
    lines.push(`   Matched: NO — normal grounding gate`);
  }
  return lines.join("\n");
}

/**
 * Get the whitelist (read-only) for reporting.
 */
export function getWhitelist(): readonly KnownFactEntry[] {
  return KNOWN_FACTS_WHITELIST;
}
