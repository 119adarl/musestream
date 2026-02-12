/**
 * =============================================================================
 * COMPETITIVE INTELLIGENCE — REPORT GENERATOR
 * =============================================================================
 *
 * Produces a monthly competitive intelligence report with:
 * - Executive summary (AI-generated or template-based)
 * - App store metrics (ratings, downloads, review trends)
 * - Sentiment analysis (pain points per competitor)
 * - Feature parity matrix (scores + gaps)
 * - Pricing landscape
 * - Partnership changes
 * - Market sizing (TAM/SAM/SOM)
 * - White-space opportunities
 * - Actionable recommendations
 *
 * Output format: JSON (rendered by the admin dashboard or exported as PDF)
 * Cadence: Monthly (triggered by cron or manual admin action)
 * =============================================================================
 */

import type {
  CompetitiveReport,
  CompetitorId,
  AppStoreSnapshot,
  SentimentSummary,
  PricingSnapshot,
} from "./types";
import { getAllCompetitors } from "./competitors";
import { collectAllAppStoreData, getKnownPartnerships, scrapePricingPage } from "./scrapers";
import { aggregateSentiment } from "./sentiment";
import { buildFeatureMatrix, FEATURE_COMPARISONS } from "./feature-matrix";
import { estimateMarketSize, identifyWhiteSpace, rankOpportunities } from "./market-sizing";

// =============================================================================
// REPORT GENERATION
// =============================================================================

/**
 * Generate a complete monthly competitive intelligence report.
 * This is the main entry point, called by the API route or cron job.
 */
export async function generateMonthlyReport(): Promise<CompetitiveReport> {
  const period = new Date().toISOString().slice(0, 7); // "2026-02"
  const competitors = getAllCompetitors();

  // ── Collect data ────────────────────────────────────────────────────
  const { snapshots, reviews } = await collectAllAppStoreData();

  // Sentiment analysis per competitor
  const sentimentAnalysis: SentimentSummary[] = [];
  for (const c of competitors) {
    const competitorReviews = reviews.filter((r) => r.competitorId === c.id);
    if (competitorReviews.length > 0) {
      sentimentAnalysis.push(aggregateSentiment(c.id, competitorReviews, period));
    }
  }

  // Pricing snapshots
  const pricing: PricingSnapshot[] = [];
  for (const c of competitors) {
    const p = await scrapePricingPage(c.id);
    if (p) pricing.push(p);
  }

  // Feature matrix
  const featureMatrix = buildFeatureMatrix();

  // Market sizing
  const marketData = estimateMarketSize();

  // White space
  const whiteSpaceOpportunities = rankOpportunities(identifyWhiteSpace()).slice(0, 10);

  // Partnerships
  const partnerships = getKnownPartnerships();

  // ── Generate insights ──────────────────────────────────────────────
  const recommendations = generateRecommendations(
    snapshots,
    sentimentAnalysis,
    featureMatrix,
    whiteSpaceOpportunities
  );

  const keyFindings = generateKeyFindings(
    snapshots,
    sentimentAnalysis,
    featureMatrix,
    whiteSpaceOpportunities
  );

  const executiveSummary = generateExecutiveSummary(
    period,
    featureMatrix.scores["musestream"] ?? 0,
    sentimentAnalysis,
    whiteSpaceOpportunities.length
  );

  return {
    id: `report_${period}`,
    period,
    generatedAt: new Date().toISOString(),
    executiveSummary,
    keyFindings,
    appStoreMetrics: snapshots,
    sentimentAnalysis,
    featureMatrix,
    pricing,
    partnershipChanges: [], // Diff against previous report in production
    marketData,
    whiteSpaceOpportunities,
    recommendations,
  };
}

// =============================================================================
// INSIGHT GENERATION
// =============================================================================

function generateExecutiveSummary(
  period: string,
  museStreamScore: number,
  sentiment: SentimentSummary[],
  whiteSpaceCount: number
): string {
  const topCompetitor = sentiment.reduce(
    (best, s) => (s.estimatedNPS > best.nps ? { id: s.competitorId, nps: s.estimatedNPS } : best),
    { id: "none" as CompetitorId | "none", nps: -100 }
  );

  const avgCompetitorNPS = sentiment.length > 0
    ? Math.round(sentiment.reduce((sum, s) => sum + s.estimatedNPS, 0) / sentiment.length)
    : 0;

  return (
    `Monthly Competitive Intelligence Report for ${period}. ` +
    `MuseStream's feature parity score is ${museStreamScore}/100, leading the market in personalization, ` +
    `conversational AI, and group tour sync. ` +
    `Competitor sentiment analysis shows an average NPS of ${avgCompetitorNPS}, ` +
    `with top pain points in offline support, audio quality, and museum coverage. ` +
    `${whiteSpaceCount} high-value museums have been identified without digital tour solutions. ` +
    `See recommendations below for actionable product roadmap items.`
  );
}

function generateKeyFindings(
  snapshots: AppStoreSnapshot[],
  sentiment: SentimentSummary[],
  featureMatrix: ReturnType<typeof buildFeatureMatrix>,
  whiteSpace: ReturnType<typeof identifyWhiteSpace>
): string[] {
  const findings: string[] = [];

  // Feature advantage
  findings.push(
    `MuseStream leads with ${featureMatrix.uniqueAdvantages.length} unique features: ${featureMatrix.uniqueAdvantages.slice(0, 3).join(", ")}.`
  );

  // Feature gaps
  if (featureMatrix.competitiveGaps.length > 0) {
    findings.push(
      `${featureMatrix.competitiveGaps.length} feature gap(s) where competitors lead: ${featureMatrix.competitiveGaps.slice(0, 3).join(", ")}.`
    );
  }

  // Top pain points across all competitors
  const allPainPoints = sentiment.flatMap((s) => s.painPoints);
  const painPointCounts = new Map<string, number>();
  for (const pp of allPainPoints) {
    painPointCounts.set(pp.topic, (painPointCounts.get(pp.topic) ?? 0) + pp.mentionCount);
  }
  const topPain = Array.from(painPointCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3);

  if (topPain.length > 0) {
    findings.push(
      `Top competitor pain points: ${topPain.map(([t, c]) => `${t} (${c} mentions)`).join(", ")}. These represent conversion opportunities for MuseStream.`
    );
  }

  // Ratings
  const iosSnapshots = snapshots.filter((s) => s.platform === "ios");
  if (iosSnapshots.length > 0) {
    const avgRating = iosSnapshots.reduce((sum, s) => sum + s.rating, 0) / iosSnapshots.length;
    findings.push(
      `Average competitor iOS rating: ${avgRating.toFixed(1)}/5.0 across ${iosSnapshots.length} apps.`
    );
  }

  // White space
  const highPriority = whiteSpace.filter((w) => w.priority === "high");
  if (highPriority.length > 0) {
    const totalVisitors = highPriority.reduce((sum, w) => sum + w.annualVisitors, 0);
    findings.push(
      `${highPriority.length} high-priority museums identified with ${(totalVisitors / 1e6).toFixed(1)}M combined annual visitors and no digital tour solution.`
    );
  }

  return findings;
}

function generateRecommendations(
  snapshots: AppStoreSnapshot[],
  sentiment: SentimentSummary[],
  featureMatrix: ReturnType<typeof buildFeatureMatrix>,
  whiteSpace: ReturnType<typeof identifyWhiteSpace>
): CompetitiveReport["recommendations"] {
  const recs: CompetitiveReport["recommendations"] = [];

  // Exploit competitor pain points
  const allPainPoints = sentiment.flatMap((s) => s.painPoints);
  const offlinePain = allPainPoints.filter((p) => p.topic === "offline_support");
  if (offlinePain.length > 0) {
    recs.push({
      priority: "high",
      title: "Promote offline-first positioning in marketing",
      rationale: `${offlinePain.reduce((sum, p) => sum + p.mentionCount, 0)} competitor reviews complain about lack of offline support. MuseStream already has full offline — highlight this in App Store listing and landing pages.`,
      effort: "small",
      impact: "high",
    });
  }

  const audioPain = allPainPoints.filter((p) => p.topic === "audio_quality");
  if (audioPain.length > 0) {
    recs.push({
      priority: "high",
      title: "Highlight neural TTS quality in demo videos",
      rationale: `Competitor users frequently complain about "robotic" audio. MuseStream's neural TTS is a differentiator — create comparison audio samples.`,
      effort: "small",
      impact: "high",
    });
  }

  // White-space outreach
  const topTargets = whiteSpace.filter((w) => w.priority === "high").slice(0, 3);
  if (topTargets.length > 0) {
    recs.push({
      priority: "critical",
      title: `Initiate partnerships with ${topTargets.map((t) => t.museumName).join(", ")}`,
      rationale: `These ${topTargets.length} museums have ${(topTargets.reduce((s, t) => s + t.annualVisitors, 0) / 1e6).toFixed(1)}M combined annual visitors and no digital guide. First-mover advantage is significant.`,
      effort: "large",
      impact: "high",
    });
  }

  // Feature gaps
  for (const gap of featureMatrix.competitiveGaps.slice(0, 2)) {
    recs.push({
      priority: "medium",
      title: `Close feature gap: ${gap}`,
      rationale: `At least one competitor has full support for "${gap}" while MuseStream does not. Evaluate priority based on user demand.`,
      effort: "medium",
      impact: "medium",
    });
  }

  // Maintain unique advantages
  recs.push({
    priority: "high",
    title: "Protect unique advantages through patents/moats",
    rationale: `MuseStream's unique features (${featureMatrix.uniqueAdvantages.slice(0, 3).join(", ")}) are not replicated by any competitor. Invest in deepening these moats.`,
    effort: "medium",
    impact: "high",
  });

  return recs;
}
