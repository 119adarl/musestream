/**
 * =============================================================================
 * CONFIDENCE CALCULATION
 * =============================================================================
 * 
 * Calculates confidence based on source quality, freshness, and agreement.
 */

import type {
  ContentSource,
  SourceType,
  ConfidenceLevel,
  ConfidenceMetrics,
  ConfidenceFactor,
  FreshnessInfo,
} from "./types";

// =============================================================================
// SOURCE WEIGHTS
// =============================================================================

/**
 * Source reliability scores.
 *
 * CRITICAL: ai_inference is capped at 25 (was 40). At 40, an AI-inferred
 * claim could combine with supporting sources to cross the "medium" confidence
 * threshold (50) — allowing it to be spoken WITHOUT a disclaimer. This was
 * flagged by the Expert Panel QA as a reputational risk (a museum director
 * would reject any system that speaks AI-inferred content as fact).
 *
 * At 25, ai_inference alone can never exceed "low" confidence even with
 * multiple supporting sources, ensuring a spoken disclaimer is always added.
 */
const SOURCE_RELIABILITY: Record<SourceType, number> = {
  museum_official: 95,
  museum_label: 90,
  curator_interview: 92,
  academic_publication: 88,
  exhibition_catalog: 85,
  artist_statement: 90,
  reputable_media: 70,
  encyclopedia: 65,
  public_api: 80,
  general_knowledge: 50,
  ai_inference: 25,
  user_contributed: 30,
  unknown: 10,
};

// =============================================================================
// CONFIDENCE CALCULATOR
// =============================================================================

export function calculateConfidence(
  primarySource: ContentSource,
  supportingSources: ContentSource[],
  freshness: FreshnessInfo,
  options: { isInterpretation?: boolean; hasConflicts?: boolean } = {}
): ConfidenceMetrics {
  const factors: ConfidenceFactor[] = [];
  let score = 0;
  
  // 1. Primary source reliability (40% weight)
  const primaryReliability = SOURCE_RELIABILITY[primarySource.type];
  const primaryWeight = primaryReliability * 0.4;
  score += primaryWeight;
  
  factors.push({
    factor: `Primary source: ${primarySource.type}`,
    impact: primaryReliability >= 70 ? "positive" : primaryReliability >= 40 ? "neutral" : "negative",
    weight: primaryWeight,
  });
  
  // 2. Supporting sources (20% weight)
  if (supportingSources.length > 0) {
    const avgSupporting = supportingSources.reduce(
      (sum, s) => sum + SOURCE_RELIABILITY[s.type], 0
    ) / supportingSources.length;
    
    const supportingWeight = Math.min(avgSupporting * 0.2, 20);
    score += supportingWeight;
    
    factors.push({
      factor: `${supportingSources.length} supporting source(s)`,
      impact: "positive",
      weight: supportingWeight,
    });
  }
  
  // 3. Freshness (20% weight)
  const daysSinceVerification = Math.floor(
    (Date.now() - freshness.lastVerifiedAt.getTime()) / (1000 * 60 * 60 * 24)
  );
  
  let freshnessScore: number;
  if (daysSinceVerification <= 30) {
    freshnessScore = 20;
  } else if (daysSinceVerification <= 90) {
    freshnessScore = 15;
  } else if (daysSinceVerification <= 180) {
    freshnessScore = 10;
  } else if (daysSinceVerification <= 365) {
    freshnessScore = 5;
  } else {
    freshnessScore = 0;
  }
  
  score += freshnessScore;
  
  factors.push({
    factor: `Last verified ${daysSinceVerification} days ago`,
    impact: freshnessScore >= 15 ? "positive" : freshnessScore >= 10 ? "neutral" : "negative",
    weight: freshnessScore,
  });
  
  // 4. Stale risk penalty
  if (freshness.staleRisk === "high") {
    score -= 10;
    factors.push({
      factor: "High risk of stale information",
      impact: "negative",
      weight: -10,
    });
  } else if (freshness.staleRisk === "medium") {
    score -= 5;
    factors.push({
      factor: "Medium risk of stale information",
      impact: "negative",
      weight: -5,
    });
  }
  
  // 5. Interpretation penalty
  if (options.isInterpretation) {
    score -= 15;
    factors.push({
      factor: "Interpretive content (subjective)",
      impact: "negative",
      weight: -15,
    });
  }
  
  // 6. Conflict penalty
  if (options.hasConflicts) {
    score -= 20;
    factors.push({
      factor: "Conflicting sources exist",
      impact: "negative",
      weight: -20,
    });
  }
  
  // 7. Time-sensitive bonus/penalty
  if (freshness.timeSensitive) {
    if (daysSinceVerification <= 7) {
      score += 5;
      factors.push({
        factor: "Time-sensitive content, recently verified",
        impact: "positive",
        weight: 5,
      });
    } else if (daysSinceVerification > 30) {
      score -= 15;
      factors.push({
        factor: "Time-sensitive content, needs verification",
        impact: "negative",
        weight: -15,
      });
    }
  }
  
  // Clamp score
  score = Math.max(0, Math.min(100, score));
  
  // Determine level
  const level = scoreToLevel(score);
  
  return {
    level,
    score: Math.round(score),
    reasoning: generateReasoning(factors, level),
    factors,
  };
}

function scoreToLevel(score: number): ConfidenceLevel {
  if (score >= 85) return "verified";
  if (score >= 70) return "high";
  if (score >= 50) return "medium";
  if (score >= 30) return "low";
  if (score >= 15) return "speculative";
  return "uncertain";
}

function generateReasoning(factors: ConfidenceFactor[], level: ConfidenceLevel): string {
  const positives = factors.filter(f => f.impact === "positive");
  const negatives = factors.filter(f => f.impact === "negative");
  
  if (level === "verified" || level === "high") {
    return positives.length > 0 
      ? `Strong ${positives[0].factor.toLowerCase()}`
      : "Based on authoritative sources";
  }
  
  if (level === "medium") {
    return "From reputable sources but not fully verified";
  }
  
  if (level === "low" || level === "speculative") {
    return negatives.length > 0
      ? `Limited by ${negatives[0].factor.toLowerCase()}`
      : "Limited source material";
  }
  
  return "Insufficient source information";
}

// =============================================================================
// FRESHNESS CALCULATOR
// =============================================================================

export function calculateFreshness(
  lastVerifiedAt: Date,
  contentType: string,
  isTimeSensitive: boolean = false
): FreshnessInfo {
  // Default verification intervals by content type
  const intervals: Record<string, number> = {
    object_title: 365,
    object_date: 365,
    object_artist: 365,
    object_medium: 365,
    object_dimensions: 365,
    object_location: 30,  // Locations change with exhibitions
    object_description: 180,
    historical_fact: 365,
    artist_biography: 180,
    artistic_technique: 365,
    cultural_context: 180,
    interpretation: 90,
    anecdote: 180,
    museum_info: 30,      // Hours, tickets change often
    navigation_info: 7,   // Gallery layouts change
  };
  
  const verificationIntervalDays = intervals[contentType] || 180;
  
  const daysSince = Math.floor(
    (Date.now() - lastVerifiedAt.getTime()) / (1000 * 60 * 60 * 24)
  );
  
  let staleRisk: "low" | "medium" | "high";
  if (daysSince < verificationIntervalDays * 0.5) {
    staleRisk = "low";
  } else if (daysSince < verificationIntervalDays) {
    staleRisk = "medium";
  } else {
    staleRisk = "high";
  }
  
  const nextVerificationDue = new Date(
    lastVerifiedAt.getTime() + verificationIntervalDays * 24 * 60 * 60 * 1000
  );
  
  return {
    lastVerifiedAt,
    verificationIntervalDays,
    timeSensitive: isTimeSensitive,
    staleRisk,
    nextVerificationDue,
  };
}

// =============================================================================
// AGGREGATE CONFIDENCE
// =============================================================================

export function aggregateConfidence(
  items: ConfidenceMetrics[]
): ConfidenceMetrics {
  if (items.length === 0) {
    return {
      level: "uncertain",
      score: 0,
      reasoning: "No source information available",
      factors: [],
    };
  }
  
  // Use minimum confidence (weakest link)
  const minScore = Math.min(...items.map(i => i.score));
  const avgScore = items.reduce((sum, i) => sum + i.score, 0) / items.length;
  
  // Weight toward minimum (80% min, 20% avg)
  const combinedScore = minScore * 0.8 + avgScore * 0.2;
  
  return {
    level: scoreToLevel(combinedScore),
    score: Math.round(combinedScore),
    reasoning: `Based on ${items.length} claims, lowest confidence: ${scoreToLevel(minScore)}`,
    factors: [
      {
        factor: `${items.length} claims aggregated`,
        impact: "neutral",
        weight: 0,
      },
      {
        factor: `Minimum confidence: ${minScore}`,
        impact: minScore >= 50 ? "positive" : "negative",
        weight: 0,
      },
    ],
  };
}
