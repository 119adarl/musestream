/**
 * =============================================================================
 * PATH PERSONALIZATION
 * =============================================================================
 *
 * Personalization must affect the WALKING PATH — not just the narration.
 *
 * This module translates visitor preferences into concrete route-shaping
 * weights and constraints that alter WHICH stops are selected, HOW MANY
 * stops to include, and WHICH galleries the visitor physically walks through.
 *
 * Three axes of personalization:
 *
 *   1. INTEREST-BASED ROUTING
 *      A visitor interested in mythology → more ancient artifacts, fewer paintings.
 *      A visitor interested in modern art → skip the Egyptian wing, hit the modern wing.
 *
 *   2. TIME-BUDGET PATH COMPRESSION
 *      A visitor short on time → tighter route, fewer detours, skip distant galleries.
 *      A visitor with all day → allow scenic detours, more galleries.
 *
 *   3. ENGAGEMENT-STYLE DENSITY
 *      A curious-but-casual visitor → more pass-by commentary, fewer deep stops.
 *      A deep/expert visitor → fewer stops, longer at each, more scholarly context.
 *      A family visitor → skip fragile galleries, favor interactive/visual.
 *
 * =============================================================================
 */

import type { Language, FullLanguageRecord } from "./i18n/languages";
import { langRecord, getLocalizedTemplate, langRecordMap } from "./i18n/languages";
import type { ExhibitCandidate } from "./narrative-first-builder";

// =============================================================================
// TYPES
// =============================================================================

/**
 * Visitor interests that affect which galleries and exhibits are prioritized.
 */
export type VisitorInterest =
  | "mythology"        // Ancient myths, gods, heroes
  | "ancient-world"    // Egypt, Greece, Rome, Mesopotamia
  | "renaissance"      // Italian/Northern Renaissance
  | "impressionism"    // Impressionism and Post-Impressionism
  | "modern-art"       // 20th century modernism
  | "contemporary"     // Contemporary / installation art
  | "photography"      // Photography
  | "sculpture"        // Three-dimensional works
  | "painting"         // Paintings specifically
  | "decorative-arts"  // Furniture, ceramics, textiles
  | "asian-art"        // East Asian and South Asian art
  | "american-art"     // American art and culture
  | "european-art"     // European art broadly
  | "architecture"     // Building and architectural details
  | "social-history"   // Social movements, political art
  | "religion"         // Religious art and iconography
  | "portraits"        // Portraiture
  | "landscapes"       // Landscape painting and photography
  | "war-and-conflict" // War, conflict, resistance
  | "science-and-art"; // Intersection of science and creativity

/**
 * Engagement style — how the visitor wants to experience the tour.
 */
export type EngagementStyle =
  | "deep"      // Fewer stops, more time at each, scholarly depth
  | "explorer"  // Moderate stops, good mix of depth and breadth
  | "casual"    // More pass-by commentary, lighter stops, keep moving
  | "quick"     // Minimum stops, fastest route, just the essentials
  | "family"    // Interactive, visual, skip fragile/dark galleries
  | "social";   // Good for conversation, Instagram-worthy, interactive

/**
 * The route-shaping profile derived from visitor preferences.
 * This is what actually changes the walking path.
 */
export interface VisitorPathProfile {
  /**
   * Keyword affinities (0-1): how strongly each keyword boosts an exhibit.
   * Built from the visitor's declared interests.
   */
  keywordAffinities: Map<string, number>;

  /**
   * Gallery type preferences (0-1): how much to prefer/avoid gallery types.
   * E.g., mythology interest → "egyptian" gallery gets 0.9, "photography" gets 0.3.
   */
  galleryAffinities: Map<string, number>;

  /**
   * Medium preferences (0-1): how much to prefer certain media.
   * E.g., "sculpture" interest → "sculpture" medium gets 1.0, "oil on canvas" gets 0.5.
   */
  mediumAffinities: Map<string, number>;

  /**
   * Period preferences (0-1): how much to prefer certain time periods.
   * E.g., "ancient-world" → "ancient" period gets 1.0, "20th century" gets 0.3.
   */
  periodAffinities: Map<string, number>;

  /**
   * Route constraints derived from time budget and engagement style.
   */
  routeConstraints: RouteConstraints;

  /**
   * Pass-by ratio: what fraction of passed galleries get verbal commentary.
   * 0.0 = silent walking, 1.0 = mention everything we pass.
   */
  passByRatio: number;

  /**
   * How many minutes per deep stop (affects stop duration).
   */
  minutesPerDeepStop: number;

  /**
   * Target number of "deep" stops (where we actually pause and talk).
   * The rest become pass-by or brief-mention stops.
   */
  targetDeepStops: number;

  /**
   * Target total stops (deep + brief).
   */
  targetTotalStops: number;

  /**
   * Whether to allow detours to distant galleries for high-interest exhibits.
   */
  allowDetours: boolean;

  /**
   * Maximum walking-order gap allowed between consecutive stops.
   * Smaller = tighter route. Larger = allows jumping across the museum.
   */
  maxWalkingOrderGap: number;
}

/**
 * Route constraints that shape the physical path.
 */
export interface RouteConstraints {
  /** Maximum total walking time in minutes */
  maxWalkingMinutes: number;
  /** Prefer galleries closer to entrance (0-1, higher = stay near entrance) */
  proximityBias: number;
  /** Skip galleries that require backtracking */
  avoidBacktracking: boolean;
  /** Prefer linear (one-way) routes */
  preferLinearRoute: boolean;
}

// =============================================================================
// INTEREST → KEYWORD MAPPINGS
// =============================================================================

/**
 * Each interest maps to a set of keywords and gallery/period/medium affinities.
 */
const INTEREST_PROFILES: Record<VisitorInterest, {
  keywords: string[];
  galleries: string[];      // Gallery name/ID fragments that match
  periods: string[];        // Period fragments
  media: string[];          // Medium fragments
  avoidKeywords: string[];  // Keywords that indicate LESS interest
}> = {
  "mythology": {
    keywords: ["myth", "god", "goddess", "hero", "legend", "temple", "oracle", "sacrifice", "ritual", "deity", "olymp", "zeus", "athena", "apollo", "sphinx", "pharaoh", "afterlife"],
    galleries: ["egyptian", "greek", "roman", "ancient", "near-east", "mesopotamia", "classical"],
    periods: ["ancient", "classical", "bronze age", "iron age", "bce", "bc"],
    media: ["sculpture", "relief", "sarcophagus", "vase", "fresco", "mosaic"],
    avoidKeywords: ["photograph", "installation", "video", "digital"],
  },
  "ancient-world": {
    keywords: ["ancient", "egypt", "rome", "greece", "mesopotamia", "pharaoh", "sphinx", "temple", "amphora", "sarcophagus", "cuneiform", "hieroglyph", "dynasty", "empire", "bronze", "marble"],
    galleries: ["egyptian", "greek", "roman", "near-east", "ancient", "classical", "mesopotamia", "sully"],
    periods: ["ancient", "classical", "hellenistic", "bronze age", "iron age", "medieval", "bce", "bc"],
    media: ["sculpture", "relief", "ceramic", "bronze", "marble", "stone", "pottery", "gold"],
    avoidKeywords: ["modern", "contemporary", "installation", "video", "photography"],
  },
  "renaissance": {
    keywords: ["renaissance", "humanism", "perspective", "fresco", "altar", "madonna", "crucifixion", "patron", "medici", "da vinci", "raphael", "michelangelo", "botticelli", "flemish", "oil"],
    galleries: ["european", "italian", "renaissance", "northern", "flemish", "denon"],
    periods: ["renaissance", "15th century", "16th century", "1400", "1500", "quattrocento", "cinquecento"],
    media: ["oil on canvas", "oil on panel", "tempera", "fresco", "marble", "bronze"],
    avoidKeywords: ["modern", "contemporary", "installation", "video", "photography"],
  },
  "impressionism": {
    keywords: ["impressionist", "light", "plein air", "brushstroke", "monet", "renoir", "degas", "cézanne", "manet", "pissarro", "sisley", "pointillism", "post-impressionist", "seurat"],
    galleries: ["impressionist", "impressionism", "modern-wing", "post-impressionist", "european-painting"],
    periods: ["19th century", "1800", "1870", "1880", "1890", "impressionist"],
    media: ["oil on canvas", "pastel", "watercolor"],
    avoidKeywords: ["ancient", "medieval", "egyptian", "sculpture"],
  },
  "modern-art": {
    keywords: ["modern", "abstract", "cubism", "expressionism", "surrealism", "dadaism", "picasso", "matisse", "kandinsky", "mondrian", "pollock", "rothko", "warhol"],
    galleries: ["modern", "contemporary", "20th-century"],
    periods: ["20th century", "1900", "modern", "interwar", "postwar"],
    media: ["oil on canvas", "mixed media", "collage", "print", "lithograph"],
    avoidKeywords: ["ancient", "medieval", "egyptian"],
  },
  "contemporary": {
    keywords: ["contemporary", "installation", "conceptual", "performance", "digital", "video", "multimedia", "political", "identity", "globalization", "paik", "hirst", "koons"],
    galleries: ["contemporary", "installation", "media", "new-media"],
    periods: ["21st century", "2000", "contemporary", "postmodern"],
    media: ["installation", "video", "mixed media", "digital", "neon", "found object"],
    avoidKeywords: ["ancient", "medieval", "renaissance"],
  },
  "photography": {
    keywords: ["photograph", "camera", "darkroom", "exposure", "print", "negative", "portrait", "landscape", "documentary", "street"],
    galleries: ["photography", "photo"],
    periods: ["19th century", "20th century", "modern", "contemporary"],
    media: ["photograph", "gelatin silver", "daguerreotype", "chromogenic", "digital print", "photogravure"],
    avoidKeywords: ["sculpture", "painting", "oil on canvas"],
  },
  "sculpture": {
    keywords: ["sculpture", "marble", "bronze", "stone", "carved", "cast", "statue", "figure", "bust", "relief", "monumental", "three-dimensional"],
    galleries: ["sculpture", "greek", "roman", "garden", "courtyard"],
    periods: [],
    media: ["sculpture", "marble", "bronze", "stone", "plaster", "terra cotta", "wood", "iron"],
    avoidKeywords: ["painting", "photograph", "print"],
  },
  "painting": {
    keywords: ["painting", "canvas", "oil", "watercolor", "fresco", "portrait", "landscape", "still life", "genre", "history painting", "mural"],
    galleries: ["painting", "european", "american-art", "gallery"],
    periods: [],
    media: ["oil on canvas", "oil on panel", "tempera", "acrylic", "watercolor", "gouache", "pastel", "encaustic"],
    avoidKeywords: ["sculpture", "photograph", "installation"],
  },
  "decorative-arts": {
    keywords: ["decorative", "furniture", "ceramic", "textile", "porcelain", "silver", "glass", "tapestry", "clock", "jewelry", "enamel", "lacquer", "ivory"],
    galleries: ["decorative", "design", "applied", "period-room", "furniture"],
    periods: [],
    media: ["porcelain", "silver", "glass", "textile", "wood", "ceramic", "enamel", "silk"],
    avoidKeywords: [],
  },
  "asian-art": {
    keywords: ["japan", "china", "korea", "india", "buddhist", "zen", "scroll", "calligraphy", "lacquer", "jade", "silk", "woodblock", "ukiyo-e", "ceramic"],
    galleries: ["asian", "japanese", "chinese", "korean", "indian", "east-asian", "south-asian"],
    periods: ["tang", "ming", "qing", "edo", "meiji", "mughal"],
    media: ["ink", "silk", "scroll", "woodblock", "lacquer", "jade", "ceramic", "bronze"],
    avoidKeywords: [],
  },
  "american-art": {
    keywords: ["american", "colonial", "frontier", "civil war", "native", "folk", "hudson river", "abstract expressionism", "pop", "jazz age"],
    galleries: ["american", "early-american", "folk-art", "civil-war"],
    periods: ["colonial", "19th century", "civil war", "gilded age", "20th century"],
    media: ["oil on canvas", "watercolor", "quilt", "photograph", "mixed media"],
    avoidKeywords: [],
  },
  "european-art": {
    keywords: ["european", "french", "italian", "dutch", "spanish", "german", "british", "baroque", "rococo", "neoclassical", "romantic"],
    galleries: ["european", "french", "italian", "dutch", "spanish", "german", "british", "denon", "richelieu"],
    periods: ["medieval", "renaissance", "baroque", "rococo", "neoclassical", "romantic", "19th century"],
    media: ["oil on canvas", "oil on panel", "fresco", "marble", "bronze", "tapestry"],
    avoidKeywords: [],
  },
  "architecture": {
    keywords: ["architecture", "building", "column", "vault", "dome", "facade", "courtyard", "entrance", "staircase", "ceiling", "foundation", "fortress"],
    galleries: ["entrance", "courtyard", "hall", "staircase"],
    periods: [],
    media: ["architecture", "stone", "marble", "glass", "steel"],
    avoidKeywords: [],
  },
  "social-history": {
    keywords: ["social", "political", "revolution", "protest", "labor", "immigration", "civil rights", "equality", "freedom", "oppression", "slavery", "suffrage"],
    galleries: ["american", "contemporary", "folk-art", "civil-war"],
    periods: ["18th century", "19th century", "20th century", "civil war", "revolution"],
    media: [],
    avoidKeywords: [],
  },
  "religion": {
    keywords: ["religious", "sacred", "altar", "icon", "madonna", "crucifixion", "buddha", "temple", "church", "mosque", "cathedral", "saint", "angel", "heaven", "prayer"],
    galleries: ["medieval", "byzantine", "islamic", "asian", "european", "renaissance"],
    periods: ["medieval", "byzantine", "renaissance", "baroque"],
    media: ["tempera", "gold", "mosaic", "fresco", "ivory", "icon"],
    avoidKeywords: ["modern", "contemporary", "installation"],
  },
  "portraits": {
    keywords: ["portrait", "face", "likeness", "sitter", "commission", "bust", "self-portrait", "identity", "nobility", "royal"],
    galleries: ["portrait", "european", "american"],
    periods: [],
    media: ["oil on canvas", "photograph", "marble", "bronze", "pastel", "miniature"],
    avoidKeywords: ["landscape", "still life", "abstract"],
  },
  "landscapes": {
    keywords: ["landscape", "nature", "sky", "mountain", "river", "sea", "coast", "garden", "field", "horizon", "sunset", "plein air", "hudson river"],
    galleries: ["landscape", "american", "european", "impressionist"],
    periods: ["romantic", "19th century", "impressionist"],
    media: ["oil on canvas", "watercolor", "photograph", "print"],
    avoidKeywords: ["portrait", "still life", "abstract", "sculpture"],
  },
  "war-and-conflict": {
    keywords: ["war", "battle", "soldier", "conflict", "resistance", "revolution", "military", "weapon", "armor", "siege", "victory", "defeat", "propaganda"],
    galleries: ["arms-and-armor", "military", "civil-war", "american", "european"],
    periods: ["medieval", "renaissance", "18th century", "19th century", "20th century", "civil war", "world war"],
    media: ["oil on canvas", "steel", "iron", "armor", "sword", "photograph"],
    avoidKeywords: ["still life", "decorative", "floral"],
  },
  "science-and-art": {
    keywords: ["science", "anatomy", "optics", "perspective", "camera obscura", "mathematics", "geometry", "engineering", "invention", "experiment", "observation"],
    galleries: ["renaissance", "modern", "contemporary"],
    periods: ["renaissance", "enlightenment", "19th century", "20th century"],
    media: ["oil on canvas", "drawing", "print", "instrument", "model"],
    avoidKeywords: [],
  },
};

// =============================================================================
// ENGAGEMENT STYLE → ROUTE PARAMETERS
// =============================================================================

const ENGAGEMENT_PARAMS: Record<EngagementStyle, {
  passByRatio: number;
  minutesPerDeepStop: number;
  deepStopFraction: number;   // What fraction of total stops are "deep" stops
  maxWalkingOrderGap: number;
  allowDetours: boolean;
  proximityBias: number;
  avoidBacktracking: boolean;
  preferLinearRoute: boolean;
}> = {
  deep: {
    passByRatio: 0.3,
    minutesPerDeepStop: 12,
    deepStopFraction: 0.9,
    maxWalkingOrderGap: 5,
    allowDetours: true,
    proximityBias: 0.2,
    avoidBacktracking: false,
    preferLinearRoute: false,
  },
  explorer: {
    passByRatio: 0.5,
    minutesPerDeepStop: 8,
    deepStopFraction: 0.7,
    maxWalkingOrderGap: 4,
    allowDetours: true,
    proximityBias: 0.3,
    avoidBacktracking: false,
    preferLinearRoute: false,
  },
  casual: {
    passByRatio: 0.8,
    minutesPerDeepStop: 5,
    deepStopFraction: 0.5,
    maxWalkingOrderGap: 3,
    allowDetours: false,
    proximityBias: 0.5,
    avoidBacktracking: true,
    preferLinearRoute: true,
  },
  quick: {
    passByRatio: 0.4,
    minutesPerDeepStop: 4,
    deepStopFraction: 1.0,   // All stops are deep but there are very few
    maxWalkingOrderGap: 2,
    allowDetours: false,
    proximityBias: 0.8,
    avoidBacktracking: true,
    preferLinearRoute: true,
  },
  family: {
    passByRatio: 0.6,
    minutesPerDeepStop: 6,
    deepStopFraction: 0.6,
    maxWalkingOrderGap: 3,
    allowDetours: false,
    proximityBias: 0.6,
    avoidBacktracking: true,
    preferLinearRoute: true,
  },
  social: {
    passByRatio: 0.7,
    minutesPerDeepStop: 5,
    deepStopFraction: 0.6,
    maxWalkingOrderGap: 4,
    allowDetours: true,
    proximityBias: 0.3,
    avoidBacktracking: false,
    preferLinearRoute: false,
  },
};

// =============================================================================
// PROFILE BUILDER
// =============================================================================

/**
 * Build a VisitorPathProfile from visitor preferences.
 * This is the SINGLE function that translates preferences into route-shaping data.
 */
export function buildVisitorPathProfile(options: {
  interests: VisitorInterest[];
  engagementStyle: EngagementStyle;
  durationMinutes: number;
  language: Language;
}): VisitorPathProfile {
  const { interests, engagementStyle, durationMinutes } = options;
  const engagement = ENGAGEMENT_PARAMS[engagementStyle];

  // ── Build keyword / gallery / period / medium affinities ──

  const keywordAffinities = new Map<string, number>();
  const galleryAffinities = new Map<string, number>();
  const periodAffinities = new Map<string, number>();
  const mediumAffinities = new Map<string, number>();

  // Each interest contributes to the affinity maps.
  // Multiple interests can reinforce each other (capped at 1.0).
  const interestWeight = interests.length > 0 ? 1.0 / Math.sqrt(interests.length) : 0;

  for (const interest of interests) {
    const profile = INTEREST_PROFILES[interest];
    if (!profile) continue;

    for (const kw of profile.keywords) {
      const current = keywordAffinities.get(kw) || 0;
      keywordAffinities.set(kw, Math.min(1.0, current + interestWeight * 0.8));
    }
    for (const kw of profile.avoidKeywords) {
      const current = keywordAffinities.get(kw) || 0;
      keywordAffinities.set(kw, Math.max(-0.5, current - interestWeight * 0.4));
    }
    for (const g of profile.galleries) {
      const current = galleryAffinities.get(g) || 0;
      galleryAffinities.set(g, Math.min(1.0, current + interestWeight * 0.9));
    }
    for (const p of profile.periods) {
      const current = periodAffinities.get(p) || 0;
      periodAffinities.set(p, Math.min(1.0, current + interestWeight * 0.7));
    }
    for (const m of profile.media) {
      const current = mediumAffinities.get(m) || 0;
      mediumAffinities.set(m, Math.min(1.0, current + interestWeight * 0.7));
    }
  }

  // ── Compute stop counts from time budget + engagement style ──

  // Walking time = roughly 2 min per gallery transition
  const walkingTimeEstimate = Math.floor(durationMinutes * 0.25); // 25% walking
  const stopTime = durationMinutes - walkingTimeEstimate;
  const targetDeepStops = Math.max(3, Math.floor(stopTime / engagement.minutesPerDeepStop));
  const targetTotalStops = Math.floor(targetDeepStops / engagement.deepStopFraction);

  // Time-budget route constraints
  const maxWalkingMinutes = walkingTimeEstimate;

  return {
    keywordAffinities,
    galleryAffinities,
    mediumAffinities,
    periodAffinities,
    routeConstraints: {
      maxWalkingMinutes,
      proximityBias: engagement.proximityBias,
      avoidBacktracking: engagement.avoidBacktracking,
      preferLinearRoute: engagement.preferLinearRoute,
    },
    passByRatio: engagement.passByRatio,
    minutesPerDeepStop: engagement.minutesPerDeepStop,
    targetDeepStops,
    targetTotalStops,
    allowDetours: engagement.allowDetours,
    maxWalkingOrderGap: engagement.maxWalkingOrderGap,
  };
}

// =============================================================================
// EXHIBIT SCORING (route-shaping)
// =============================================================================

/**
 * Score an exhibit candidate based on the visitor's path profile.
 *
 * Returns a value from -0.5 to +1.0 that gets ADDED to the exhibit's
 * existing spine score. This means:
 *   - High affinity exhibits get boosted higher in the selection pool
 *   - Low affinity exhibits drop down (or out)
 *   - The walking path physically changes because different exhibits win
 *
 * This function considers:
 *   1. Keyword matches in the exhibit's title, description, tags
 *   2. Gallery/section affinity
 *   3. Period affinity
 *   4. Medium affinity
 *   5. Route constraints (proximity, backtracking)
 */
export function scoreExhibitForProfile(
  exhibit: ExhibitCandidate,
  profile: VisitorPathProfile,
): number {
  let score = 0;
  let matchCount = 0;

  // ── 1. Keyword matching ──
  const text = `${exhibit.title} ${exhibit.description} ${(exhibit.tags || []).join(" ")}`.toLowerCase();

  for (const [keyword, affinity] of profile.keywordAffinities) {
    if (text.includes(keyword.toLowerCase())) {
      score += affinity * 0.3;
      matchCount++;
    }
  }

  // ── 2. Gallery / section affinity ──
  const sectionText = `${exhibit.section || ""} ${exhibit.sectionId || ""} ${exhibit.location || ""}`.toLowerCase();

  for (const [gallery, affinity] of profile.galleryAffinities) {
    if (sectionText.includes(gallery.toLowerCase())) {
      score += affinity * 0.25;
      matchCount++;
      break; // One gallery match is enough
    }
  }

  // ── 3. Period affinity ──
  if (exhibit.period) {
    const periodLower = exhibit.period.toLowerCase();
    for (const [period, affinity] of profile.periodAffinities) {
      if (periodLower.includes(period.toLowerCase())) {
        score += affinity * 0.2;
        matchCount++;
        break;
      }
    }
  }

  // Also check year in description for period matching
  if (exhibit.year) {
    const yearText = exhibit.year.toLowerCase();
    for (const [period, affinity] of profile.periodAffinities) {
      if (yearText.includes(period.toLowerCase())) {
        score += affinity * 0.1;
        matchCount++;
        break;
      }
    }
  }

  // ── 4. Medium affinity ──
  if (exhibit.medium) {
    const mediumLower = exhibit.medium.toLowerCase();
    for (const [medium, affinity] of profile.mediumAffinities) {
      if (mediumLower.includes(medium.toLowerCase())) {
        score += affinity * 0.2;
        matchCount++;
        break;
      }
    }
  }

  // ── 5. Proximity bias (prefer near-entrance exhibits for time-constrained visitors) ──
  if (exhibit.walkingOrder !== undefined && profile.routeConstraints.proximityBias > 0) {
    // Higher walkingOrder = farther from entrance = penalize more
    const distancePenalty = Math.min(0.3, (exhibit.walkingOrder / 10) * profile.routeConstraints.proximityBias * 0.1);
    score -= distancePenalty;
  }

  // ── Normalize: if many keywords matched, don't let score explode ──
  if (matchCount > 3) {
    score = score * (3 / matchCount) + (score - score * (3 / matchCount)) * 0.3;
  }

  // Clamp to [-0.5, 1.0]
  return Math.max(-0.5, Math.min(1.0, score));
}

// =============================================================================
// PATH COMPRESSION (time-budget)
// =============================================================================

/**
 * Given a walking path, compress it to fit the time budget.
 *
 * Strategy:
 *   - Remove stops that create large walking-order gaps
 *   - Favor contiguous gallery clusters
 *   - Keep high-affinity stops even if they're distant
 *   - Never remove the entrance or warm-up stops
 *
 * Returns a filtered and reordered walking path.
 */
export function compressPathForTimeBudget<T extends { exhibit: ExhibitCandidate; profileScore?: number }>(
  walkingPath: T[],
  profile: VisitorPathProfile,
): T[] {
  if (walkingPath.length <= profile.targetTotalStops) {
    return walkingPath; // Already within budget
  }

  // Score every stop for retention priority
  const scored = walkingPath.map((entry, idx) => {
    let retentionScore = 0;

    // Entrance is always kept
    if (entry.exhibit.isEntrance) retentionScore += 100;

    // Warm-up slots (indices 1-2) are highly valued
    if (idx <= 2) retentionScore += 10;

    // Famous works get moderate boost (they're the payoffs)
    if (entry.exhibit.isFamous) retentionScore += 5;

    // Profile affinity is the main driver
    retentionScore += (entry.profileScore ?? 0) * 8;

    // Penalize large walking-order gaps from the previous stop
    if (idx > 0) {
      const prevOrder = walkingPath[idx - 1].exhibit.walkingOrder ?? 0;
      const currOrder = entry.exhibit.walkingOrder ?? 0;
      const gap = Math.abs(currOrder - prevOrder);
      if (gap > profile.maxWalkingOrderGap) {
        retentionScore -= (gap - profile.maxWalkingOrderGap) * 2;
      }
    }

    return { entry, retentionScore, idx };
  });

  // Sort by retention score (desc), but keep entrance at the top
  scored.sort((a, b) => b.retentionScore - a.retentionScore);

  // Take the top N stops
  const kept = scored
    .slice(0, profile.targetTotalStops)
    .sort((a, b) => a.idx - b.idx) // Restore original walking order
    .map(s => s.entry);

  console.log(
    `[PathPersonalization] Compressed path from ${walkingPath.length} to ${kept.length} stops ` +
    `(budget=${profile.targetTotalStops}, maxGap=${profile.maxWalkingOrderGap})`
  );

  return kept;
}

// =============================================================================
// ENGAGEMENT-STYLE ADJUSTMENTS
// =============================================================================

/**
 * Determine whether a stop should be a "deep" stop or a "brief mention".
 * Deep stops get full narration; brief stops get 1-2 sentences.
 *
 * Returns true if the stop should be deep.
 */
export function isDeepStop(
  exhibit: ExhibitCandidate,
  stopIndex: number,
  totalStops: number,
  profile: VisitorPathProfile,
): boolean {
  // Entrance is always deep (it's the orientation)
  if (exhibit.isEntrance) return true;

  // First 2-3 warm-up stops are always deep (short but meaningful)
  if (stopIndex <= 2) return true;

  // Famous works are always deep (these are the payoffs)
  if (exhibit.isFamous) return true;

  // For "deep" engagement style, almost everything is deep
  if (profile.targetDeepStops >= totalStops * 0.9) return true;

  // For "casual" / "quick" styles, only the top-scored stops are deep
  const deepBudget = profile.targetDeepStops;
  // We're already past the guaranteed-deep stops (entrance + warm-ups + famous).
  // Use a simple threshold: if the stop index is within the deep budget, it's deep.
  return stopIndex < deepBudget;
}

/**
 * Determine whether pass-by narration should be included for a walking transition.
 * Uses the profile's passByRatio and the visitor's gallery affinities.
 */
export function shouldIncludePassBy(
  fromSectionId: string | undefined,
  toSectionId: string | undefined,
  profile: VisitorPathProfile,
): boolean {
  // Base probability from engagement style
  let probability = profile.passByRatio;

  // Boost probability if the passed gallery is high-affinity for the visitor
  if (toSectionId) {
    const sectionLower = toSectionId.toLowerCase();
    for (const [gallery, affinity] of profile.galleryAffinities) {
      if (sectionLower.includes(gallery.toLowerCase())) {
        probability = Math.min(1.0, probability + affinity * 0.3);
        break;
      }
    }
  }

  return Math.random() < probability;
}

// =============================================================================
// CONVENIENCE: INFER ENGAGEMENT STYLE FROM EXISTING PREFERENCES
// =============================================================================

/**
 * Infer EngagementStyle from the existing vibe + audience type.
 * This bridges the old preference system to the new path personalization.
 */
export function inferEngagementStyle(
  vibe: string,
  audienceType: string,
  isFirstTimer: boolean,
): EngagementStyle {
  // Audience type overrides in specific cases
  if (audienceType === "family") return "family";
  if (audienceType === "expert") return "deep";
  if (audienceType === "group") return "social";

  // Vibe-based inference
  switch (vibe) {
    case "deep": return "deep";
    case "chill": return "casual";
    case "highlights":
      return isFirstTimer ? "explorer" : "quick";
    default:
      return "explorer";
  }
}

/**
 * Infer VisitorInterests from available exhibit tags, audience options, etc.
 * This provides a default when the visitor hasn't explicitly stated interests.
 */
export function inferInterestsFromContext(
  audienceType: string,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  audienceOptions?: any,
  forceTheme?: string,
): VisitorInterest[] {
  const interests: VisitorInterest[] = [];

  // Theme → interest mapping
  if (forceTheme) {
    const themeMap: Record<string, VisitorInterest[]> = {
      "human-condition": ["portraits", "social-history"],
      "power-and-resistance": ["war-and-conflict", "social-history"],
      "beauty-and-obsession": ["painting", "sculpture", "impressionism"],
      "innovation-and-tradition": ["science-and-art", "renaissance"],
      "sacred-and-profane": ["religion", "mythology"],
      "identity-and-belonging": ["portraits", "social-history", "american-art"],
    };
    interests.push(...(themeMap[forceTheme] || []));
  }

  // Audience-specific defaults
  if (audienceType === "family") {
    interests.push("mythology", "sculpture"); // Kids love stories and 3D objects
  }
  if (audienceType === "expert" && audienceOptions?.specialization) {
    const specMap: Record<string, VisitorInterest[]> = {
      "art-history": ["european-art", "renaissance"],
      "archaeology": ["ancient-world", "mythology"],
      "conservation": ["painting", "sculpture"],
      "cultural-studies": ["social-history", "asian-art"],
      "architecture": ["architecture"],
    };
    interests.push(...(specMap[audienceOptions.specialization] || []));
  }

  return interests;
}

// =============================================================================
// PERSONALIZED OPENING LINE
// =============================================================================
// The guide must tell the visitor WHY this specific tour was chosen for them.
// "Because you like [interest], we'll begin here."
// If time constraints are given, acknowledge them explicitly.
// This is NOT optional — every tour with personalization must begin this way.
// =============================================================================

/**
 * Human-readable names for each interest, by language.
 */
const INTEREST_DISPLAY_NAMES: Record<VisitorInterest, FullLanguageRecord<string>> = langRecordMap({
  "mythology":        langRecord({ en: "mythology and ancient stories", es: "mitología e historias antiguas", he: "מיתולוגיה וסיפורים עתיקים" }),
  "ancient-world":    langRecord({ en: "the ancient world", es: "el mundo antiguo", he: "העולם העתיק" }),
  "renaissance":      langRecord({ en: "the Renaissance", es: "el Renacimiento", he: "הרנסנס" }),
  "impressionism":    langRecord({ en: "Impressionism", es: "el Impresionismo", he: "האימפרסיוניזם" }),
  "modern-art":       langRecord({ en: "modern art", es: "el arte moderno", he: "אמנות מודרנית" }),
  "contemporary":     langRecord({ en: "contemporary art", es: "el arte contemporáneo", he: "אמנות עכשווית" }),
  "photography":      langRecord({ en: "photography", es: "la fotografía", he: "צילום" }),
  "sculpture":        langRecord({ en: "sculpture", es: "la escultura", he: "פיסול" }),
  "painting":         langRecord({ en: "painting", es: "la pintura", he: "ציור" }),
  "decorative-arts":  langRecord({ en: "decorative arts", es: "las artes decorativas", he: "אמנות דקורטיבית" }),
  "asian-art":        langRecord({ en: "Asian art", es: "el arte asiático", he: "אמנות אסייתית" }),
  "american-art":     langRecord({ en: "American art", es: "el arte americano", he: "אמנות אמריקאית" }),
  "european-art":     langRecord({ en: "European art", es: "el arte europeo", he: "אמנות אירופית" }),
  "architecture":     langRecord({ en: "architecture", es: "la arquitectura", he: "אדריכלות" }),
  "social-history":   langRecord({ en: "social history", es: "la historia social", he: "היסטוריה חברתית" }),
  "religion":         langRecord({ en: "religious art", es: "el arte religioso", he: "אמנות דתית" }),
  "portraits":        langRecord({ en: "portraits", es: "los retratos", he: "דיוקנאות" }),
  "landscapes":       langRecord({ en: "landscapes", es: "los paisajes", he: "נופים" }),
  "war-and-conflict": langRecord({ en: "war and conflict", es: "la guerra y el conflicto", he: "מלחמה וסכסוך" }),
  "science-and-art":  langRecord({ en: "the intersection of science and art", es: "la intersección de ciencia y arte", he: "המפגש בין מדע ואמנות" }),
});

/**
 * Personalized opening result.
 */
export interface PersonalizedOpening {
  /** The spoken line: "Because you like [interest], we'll begin here at [first stop]." */
  spoken: string;
  /** The interests used to shape the tour */
  interests: VisitorInterest[];
  /** Whether time constraints were acknowledged */
  timeAcknowledged: boolean;
  /** The engagement style applied */
  engagementStyle: EngagementStyle;
}

/**
 * Generate a personalized opening line for the tour.
 *
 * The guide must explicitly tell the visitor:
 *   1. WHAT interest(s) shaped this tour
 *   2. WHERE we're starting and WHY
 *   3. TIME acknowledgment (if constrained)
 *
 * This line is injected at the very start of the first stop's narration.
 */
export function generatePersonalizedOpening(options: {
  interests: VisitorInterest[];
  engagementStyle: EngagementStyle;
  durationMinutes: number;
  firstStopTitle: string;
  firstStopReason?: string;
  totalStops: number;
  language: Language;
}): PersonalizedOpening {
  const { interests, engagementStyle, durationMinutes, firstStopTitle, firstStopReason, totalStops, language } = options;

  const parts: string[] = [];

  // ── 1. Interest-based opening ──
  if (interests.length > 0) {
    const interestNames = interests.slice(0, 2).map(i => INTEREST_DISPLAY_NAMES[i]?.[language] || i);
    const interestPhrase = interestNames.length === 2
      ? (language === "he" ? `${interestNames[0]} ו${interestNames[1]}` : language === "es" ? `${interestNames[0]} y ${interestNames[1]}` : `${interestNames[0]} and ${interestNames[1]}`)
      : interestNames[0];

    const templates: FullLanguageRecord<string[]> = langRecord({
      en: [
        `Because you're interested in ${interestPhrase}, I've planned something specific for you. We'll start here at ${firstStopTitle} — it's the perfect entry point for what we're about to explore.`,
        `I know you care about ${interestPhrase}, so I've shaped this tour around that. We're beginning at ${firstStopTitle} because it sets up everything that follows.`,
        `You mentioned ${interestPhrase}, so I built this route for you. Starting here at ${firstStopTitle} isn't random — it's where the story you'll care about begins.`,
        `Your interest in ${interestPhrase} changes everything about how we walk through this museum. That's why we're starting right here, at ${firstStopTitle}.`,
      ],
      es: [
        `Como te interesa ${interestPhrase}, he planeado algo específico para ti. Empezaremos aquí en ${firstStopTitle} — es el punto de entrada perfecto para lo que vamos a explorar.`,
        `Sé que te importa ${interestPhrase}, así que he diseñado este recorrido en torno a eso. Comenzamos en ${firstStopTitle} porque prepara todo lo que sigue.`,
        `Mencionaste ${interestPhrase}, así que construí esta ruta para ti. Empezar aquí en ${firstStopTitle} no es al azar — es donde comienza la historia que te importará.`,
      ],
      he: [
        `בגלל שאתה מתעניין ב${interestPhrase}, תכננתי משהו ספציפי בשבילך. נתחיל כאן ב${firstStopTitle} — זו נקודת הכניסה המושלמת למה שאנחנו עומדים לחקור.`,
        `אני יודע שאכפת לך מ${interestPhrase}, אז עיצבתי את הסיור הזה סביב זה. אנחנו מתחילים ב${firstStopTitle} כי זה מכין את הקרקע לכל מה שבא אחר כך.`,
        `הזכרת ${interestPhrase}, אז בניתי את המסלול הזה בשבילך. להתחיל כאן ב${firstStopTitle} זה לא מקרי — כאן מתחיל הסיפור שיהיה חשוב לך.`,
      ],
    });

    parts.push(pickRandom(templates[language]));
  }

  // ── 2. Time-budget acknowledgment ──
  let timeAcknowledged = false;
  if (durationMinutes <= 30) {
    const timeTemplates: FullLanguageRecord<string[]> = langRecord({
      en: [
        `I know you have about ${durationMinutes} minutes, so I've tightened the route — ${totalStops} stops, no detours, and every one of them counts.`,
        `With ${durationMinutes} minutes, we need to be focused. I've picked ${totalStops} stops that give you the essence without wasting a step.`,
        `Short on time? No problem. I've built a ${durationMinutes}-minute route with ${totalStops} carefully chosen stops. You'll see the best of what matters to you.`,
      ],
      es: [
        `Sé que tienes unos ${durationMinutes} minutos, así que he ajustado la ruta — ${totalStops} paradas, sin desvíos, y cada una cuenta.`,
        `Con ${durationMinutes} minutos, necesitamos ser enfocados. He elegido ${totalStops} paradas que te dan la esencia sin desperdiciar un paso.`,
      ],
      he: [
        `אני יודע שיש לך בערך ${durationMinutes} דקות, אז צמצמתי את המסלול — ${totalStops} תחנות, בלי עיקופים, וכל אחת חשובה.`,
        `עם ${durationMinutes} דקות, צריך להיות ממוקדים. בחרתי ${totalStops} תחנות שנותנות לך את המהות בלי לבזבז צעד.`,
      ],
    });
    parts.push(pickRandom(timeTemplates[language]));
    timeAcknowledged = true;
  } else if (durationMinutes <= 45) {
    const timeTemplates: FullLanguageRecord<string[]> = langRecord({
      en: [
        `We have about ${durationMinutes} minutes together — enough for a focused tour with ${totalStops} meaningful stops. I'll keep us moving, but we won't rush the important moments.`,
      ],
      es: [
        `Tenemos unos ${durationMinutes} minutos juntos — suficiente para un recorrido enfocado con ${totalStops} paradas significativas.`,
      ],
      he: [
        `יש לנו בערך ${durationMinutes} דקות ביחד — מספיק לסיור ממוקד עם ${totalStops} תחנות משמעותיות.`,
      ],
    });
    parts.push(pickRandom(timeTemplates[language]));
    timeAcknowledged = true;
  } else if (durationMinutes >= 90) {
    const timeTemplates: FullLanguageRecord<string[]> = langRecord({
      en: [
        `We have the luxury of ${durationMinutes} minutes. That means we can take our time, explore some hidden corners, and really let the important pieces breathe.`,
        `With ${durationMinutes} minutes, there's no rush. I'll take you through ${totalStops} stops, with room for scenic detours and quiet moments where they matter.`,
      ],
      es: [
        `Tenemos el lujo de ${durationMinutes} minutos. Eso significa que podemos tomarnos nuestro tiempo, explorar rincones ocultos, y realmente dejar respirar las piezas importantes.`,
      ],
      he: [
        `יש לנו את הפריבילגיה של ${durationMinutes} דקות. זה אומר שנוכל לקחת את הזמן שלנו, לחקור פינות נסתרות, ובאמת לתת ליצירות החשובות לנשום.`,
      ],
    });
    parts.push(pickRandom(timeTemplates[language]));
    timeAcknowledged = true;
  }

  // ── 3. Engagement-style acknowledgment ──
  if (engagementStyle === "quick") {
    const quickTemplates: FullLanguageRecord<string[]> = langRecord({
      en: [
        "I'll keep it lean — just the highlights, explained well.",
      ],
      es: [
        "Lo mantendré conciso — solo lo mejor, bien explicado.",
      ],
      he: [
        "אשמור על זה תמציתי — רק ההיילייטים, מוסברים היטב.",
      ],
    });
    parts.push(pickRandom(quickTemplates[language]));
  } else if (engagementStyle === "deep") {
    const deepTemplates: FullLanguageRecord<string[]> = langRecord({
      en: [
        "I know you want depth, not breadth. So we'll linger where it matters — fewer stops, but each one will give you something real.",
      ],
      es: [
        "Sé que quieres profundidad, no amplitud. Así que nos detendremos donde importa.",
      ],
      he: [
        "אני יודע שאתה רוצה עומק, לא רוחב. אז נשהה איפה שזה חשוב — פחות תחנות, אבל כל אחת תיתן לך משהו אמיתי.",
      ],
    });
    parts.push(pickRandom(deepTemplates[language]));
  } else if (engagementStyle === "family") {
    const familyTemplates: FullLanguageRecord<string[]> = langRecord({
      en: [
        "I've planned this with your family in mind — we'll stick to galleries that are comfortable for everyone, with plenty of stories that even kids will love.",
      ],
      es: [
        "He planeado esto pensando en tu familia — nos quedaremos en galerías cómodas para todos, con muchas historias que hasta los niños amarán.",
      ],
      he: [
        "תכננתי את זה עם המשפחה שלך בראש — נישאר בגלריות נוחות לכולם, עם הרבה סיפורים שגם ילדים יאהבו.",
      ],
    });
    parts.push(pickRandom(familyTemplates[language]));
  }

  // ── 4. First-stop reason (if provided) ──
  if (firstStopReason && !parts.some(p => p.includes(firstStopTitle))) {
    parts.push(firstStopReason);
  }

  const spoken = parts.join(" ");

  return {
    spoken,
    interests,
    timeAcknowledged,
    engagementStyle,
  };
}

function pickRandom<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

// =============================================================================
// PERSONALIZATION VALIDATION
// =============================================================================

/**
 * Check if a tour's stops actually reflect the visitor's declared interests.
 *
 * Returns a score 0-1 indicating how well the tour matches.
 * Used by the quality gate to reject tours that ignore personalization.
 */
export function measurePersonalizationFit(
  stops: ExhibitCandidate[],
  profile: VisitorPathProfile,
): { score: number; matchedStops: number; totalStops: number; topAffinities: string[] } {
  if (profile.keywordAffinities.size === 0) {
    // No personalization requested — everything fits
    return { score: 1, matchedStops: stops.length, totalStops: stops.length, topAffinities: [] };
  }

  let matchedStops = 0;
  const matchedKeywords = new Set<string>();

  for (const stop of stops) {
    const text = `${stop.title} ${stop.description} ${(stop.tags || []).join(" ")} ${stop.section || ""} ${stop.period || ""} ${stop.medium || ""}`.toLowerCase();
    let stopMatched = false;

    for (const [keyword, affinity] of profile.keywordAffinities) {
      if (affinity > 0.3 && text.includes(keyword.toLowerCase())) {
        stopMatched = true;
        matchedKeywords.add(keyword);
      }
    }
    for (const [gallery, affinity] of profile.galleryAffinities) {
      if (affinity > 0.3 && text.includes(gallery.toLowerCase())) {
        stopMatched = true;
      }
    }
    if (stopMatched) matchedStops++;
  }

  const score = stops.length > 0 ? matchedStops / stops.length : 0;
  const topAffinities = Array.from(matchedKeywords).slice(0, 5);

  return { score, matchedStops, totalStops: stops.length, topAffinities };
}
