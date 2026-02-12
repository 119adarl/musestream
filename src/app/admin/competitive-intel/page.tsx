"use client";

/**
 * =============================================================================
 * ADMIN: Competitive Intelligence Dashboard
 * =============================================================================
 *
 * Tracks rival museum apps and identifies gaps & opportunities:
 * - Feature Parity Matrix (MuseStream vs. competitors)
 * - App Store Ratings & Sentiment Analysis
 * - Market Sizing (TAM/SAM/SOM)
 * - White-Space Opportunities (underserved museums)
 * - Museum Partnership Tracker
 * - Pricing Landscape
 * - Actionable Recommendations
 * =============================================================================
 */

import { useEffect, useState, useCallback } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

// ─── Types (subset needed for the dashboard) ────────────────────────
interface CompetitorProfile {
  id: string;
  name: string;
  website: string;
  primaryMarket: string;
  revenueModel: string;
  foundedYear: number;
}

interface AppStoreSnapshot {
  competitorId: string;
  platform: string;
  rating: number;
  ratingCount: number;
  currentVersion: string;
  lastUpdateDate: string;
  estimatedDownloads?: string;
}

interface SentimentSummary {
  competitorId: string;
  totalReviews: number;
  sentimentBreakdown: Record<string, number>;
  painPoints: Array<{ topic: string; mentionCount: number; quotes: string[] }>;
  praises: Array<{ topic: string; mentionCount: number }>;
  estimatedNPS: number;
  trend: string;
}

interface FeatureComparison {
  name: string;
  category: string;
  description: string;
  support: Record<string, string>;
  weight: number;
  notes?: string;
}

interface FeatureMatrix {
  features: FeatureComparison[];
  scores: Record<string, number>;
  uniqueAdvantages: string[];
  competitiveGaps: string[];
}

interface MarketSize {
  revenueUsd: number;
  institutionCount: number;
  userCount: number;
  growthRate: number;
}

interface MarketData {
  year: number;
  tam: MarketSize;
  sam: MarketSize;
  som: MarketSize;
  assumptions: string[];
  sources: string[];
}

interface WhiteSpaceOpportunity {
  museumName: string;
  city: string;
  country: string;
  annualVisitors: number;
  museumType: string;
  digitalPresenceScore: number;
  competitorsPresent: string[];
  priority: string;
  notes?: string;
}

interface PricingSnapshot {
  competitorId: string;
  model: string;
  tiers: Array<{ name: string; priceMonthly?: number; features: string[]; currency: string }>;
  estimatedPerMuseumCost?: string;
}

interface MuseumPartnership {
  museumName: string;
  city: string;
  country: string;
  annualVisitors?: number;
  platforms: string[];
  exclusive: boolean;
  museStreamPresent: boolean;
  opportunityScore: number;
}

interface Recommendation {
  priority: string;
  title: string;
  rationale: string;
  effort: string;
  impact: string;
}

interface CompetitiveReport {
  id: string;
  period: string;
  generatedAt: string;
  executiveSummary: string;
  keyFindings: string[];
  appStoreMetrics: AppStoreSnapshot[];
  sentimentAnalysis: SentimentSummary[];
  featureMatrix: FeatureMatrix;
  pricing: PricingSnapshot[];
  marketData: MarketData;
  whiteSpaceOpportunities: WhiteSpaceOpportunity[];
  recommendations: Recommendation[];
}

// ─── Tab types ───────────────────────────────────────────────────────
type TabId = "overview" | "features" | "sentiment" | "market" | "whitespace" | "partnerships" | "pricing" | "recommendations";

const TABS: { id: TabId; label: string }[] = [
  { id: "overview", label: "Overview" },
  { id: "features", label: "Feature Matrix" },
  { id: "sentiment", label: "Sentiment" },
  { id: "market", label: "Market Size" },
  { id: "whitespace", label: "White Space" },
  { id: "partnerships", label: "Partnerships" },
  { id: "pricing", label: "Pricing" },
  { id: "recommendations", label: "Recommendations" },
];

// ─── Helpers ─────────────────────────────────────────────────────────
function formatCurrency(value: number): string {
  if (value >= 1e9) return `$${(value / 1e9).toFixed(1)}B`;
  if (value >= 1e6) return `$${(value / 1e6).toFixed(1)}M`;
  if (value >= 1e3) return `$${(value / 1e3).toFixed(0)}K`;
  return `$${value.toFixed(0)}`;
}

function formatNumber(value: number): string {
  if (value >= 1e9) return `${(value / 1e9).toFixed(1)}B`;
  if (value >= 1e6) return `${(value / 1e6).toFixed(1)}M`;
  if (value >= 1e3) return `${(value / 1e3).toFixed(0)}K`;
  return value.toLocaleString();
}

function supportBadge(support: string) {
  const colors: Record<string, string> = {
    full: "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200",
    partial: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200",
    planned: "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200",
    none: "bg-red-100 text-red-700 dark:bg-red-900 dark:text-red-300",
    unknown: "bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-400",
  };
  const icons: Record<string, string> = {
    full: "✓",
    partial: "◐",
    planned: "◷",
    none: "✗",
    unknown: "?",
  };
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ${colors[support] || colors.unknown}`}>
      {icons[support] || "?"} {support}
    </span>
  );
}

function priorityBadge(priority: string) {
  const colors: Record<string, string> = {
    critical: "bg-red-600 text-white",
    high: "bg-orange-500 text-white",
    medium: "bg-yellow-500 text-black",
    low: "bg-gray-400 text-white",
  };
  return (
    <span className={`rounded-full px-2 py-0.5 text-xs font-bold uppercase ${colors[priority] || "bg-gray-400 text-white"}`}>
      {priority}
    </span>
  );
}

// =============================================================================
// MAIN COMPONENT
// =============================================================================

export default function CompetitiveIntelPage() {
  const [report, setReport] = useState<CompetitiveReport | null>(null);
  const [partnerships, setPartnerships] = useState<MuseumPartnership[]>([]);
  const [loading, setLoading] = useState(true);
  const [regenerating, setRegenerating] = useState(false);
  const [activeTab, setActiveTab] = useState<TabId>("overview");

  // ── Data fetching ──────────────────────────────────────────────────
  const fetchReport = useCallback(async () => {
    setLoading(true);
    try {
      const [reportRes, partnerRes] = await Promise.all([
        fetch("/api/admin/competitive-intel?view=report"),
        fetch("/api/admin/competitive-intel?view=partnerships"),
      ]);
      const reportJson = await reportRes.json();
      const partnerJson = await partnerRes.json();

      if (reportJson.success) setReport(reportJson.report);
      if (partnerJson.success) setPartnerships(partnerJson.partnerships);
    } catch (e) {
      console.error("Failed to fetch CI data:", e);
    } finally {
      setLoading(false);
    }
  }, []);

  const regenerateReport = useCallback(async () => {
    setRegenerating(true);
    try {
      const res = await fetch("/api/admin/competitive-intel", { method: "POST" });
      const json = await res.json();
      if (json.success) setReport(json.report);
    } catch (e) {
      console.error("Failed to regenerate report:", e);
    } finally {
      setRegenerating(false);
    }
  }, []);

  useEffect(() => { fetchReport(); }, [fetchReport]);

  // ── Loading state ──────────────────────────────────────────────────
  if (loading) {
    return (
      <div className="space-y-6">
        <div className="h-8 w-64 animate-pulse rounded-lg bg-muted" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="h-28 animate-pulse rounded-xl bg-muted" />
          ))}
        </div>
        <div className="h-64 animate-pulse rounded-xl bg-muted" />
      </div>
    );
  }

  if (!report) {
    return (
      <div className="flex flex-col items-center justify-center gap-4 py-20">
        <p className="text-muted-foreground">No competitive intelligence data available.</p>
        <Button onClick={regenerateReport} disabled={regenerating}>
          {regenerating ? "Generating…" : "Generate Report"}
        </Button>
      </div>
    );
  }

  // ── Render ─────────────────────────────────────────────────────────
  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">
            Competitive Intelligence
          </h1>
          <p className="text-sm text-muted-foreground">
            Report period: {report.period} · Generated:{" "}
            {new Date(report.generatedAt).toLocaleDateString()}
          </p>
        </div>
        <Button
          onClick={regenerateReport}
          disabled={regenerating}
          variant="outline"
          className="shrink-0"
        >
          {regenerating ? "Regenerating…" : "Refresh Data"}
        </Button>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 overflow-x-auto rounded-lg border border-border bg-muted/50 p-1">
        {TABS.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`whitespace-nowrap rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
              activeTab === tab.id
                ? "bg-background text-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      {activeTab === "overview" && <OverviewTab report={report} />}
      {activeTab === "features" && <FeatureMatrixTab matrix={report.featureMatrix} />}
      {activeTab === "sentiment" && <SentimentTab analysis={report.sentimentAnalysis} metrics={report.appStoreMetrics} />}
      {activeTab === "market" && <MarketTab data={report.marketData} />}
      {activeTab === "whitespace" && <WhiteSpaceTab opportunities={report.whiteSpaceOpportunities} />}
      {activeTab === "partnerships" && <PartnershipsTab partnerships={partnerships} />}
      {activeTab === "pricing" && <PricingTab pricing={report.pricing} />}
      {activeTab === "recommendations" && <RecommendationsTab recommendations={report.recommendations} />}
    </div>
  );
}

// =============================================================================
// TAB: OVERVIEW
// =============================================================================

function OverviewTab({ report }: { report: CompetitiveReport }) {
  const museStreamScore = report.featureMatrix.scores["musestream"] ?? 0;

  return (
    <div className="space-y-6">
      {/* Executive Summary */}
      <Card>
        <CardHeader>
          <CardTitle>Executive Summary</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-foreground leading-relaxed">{report.executiveSummary}</p>
        </CardContent>
      </Card>

      {/* KPIs */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="py-4">
          <CardContent>
            <p className="text-3xl font-bold text-foreground">{museStreamScore}</p>
            <p className="text-xs font-medium text-muted-foreground">MuseStream Feature Score</p>
            <p className="mt-1 text-[10px] text-green-600 dark:text-green-400">
              #1 in market
            </p>
          </CardContent>
        </Card>
        <Card className="py-4">
          <CardContent>
            <p className="text-3xl font-bold text-foreground">
              {report.featureMatrix.uniqueAdvantages.length}
            </p>
            <p className="text-xs font-medium text-muted-foreground">Unique Advantages</p>
            <p className="mt-1 text-[10px] text-muted-foreground/70">
              No competitor replicates
            </p>
          </CardContent>
        </Card>
        <Card className="py-4">
          <CardContent>
            <p className="text-3xl font-bold text-foreground">
              {report.whiteSpaceOpportunities.filter((w) => w.priority === "high").length}
            </p>
            <p className="text-xs font-medium text-muted-foreground">High-Priority Targets</p>
            <p className="mt-1 text-[10px] text-muted-foreground/70">
              Museums without digital tours
            </p>
          </CardContent>
        </Card>
        <Card className="py-4">
          <CardContent>
            <p className="text-3xl font-bold text-foreground">
              {formatCurrency(report.marketData.som.revenueUsd)}
            </p>
            <p className="text-xs font-medium text-muted-foreground">SOM (3-Year)</p>
            <p className="mt-1 text-[10px] text-muted-foreground/70">
              {(report.marketData.som.growthRate * 100).toFixed(0)}% YoY growth
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Key Findings */}
      <Card>
        <CardHeader>
          <CardTitle>Key Findings</CardTitle>
        </CardHeader>
        <CardContent>
          <ul className="space-y-2">
            {report.keyFindings.map((finding, i) => (
              <li key={i} className="flex gap-2 text-sm text-foreground">
                <span className="shrink-0 mt-1 h-1.5 w-1.5 rounded-full bg-primary" />
                {finding}
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>

      {/* Competitor Scores */}
      <Card>
        <CardHeader>
          <CardTitle>Feature Scores by Competitor</CardTitle>
          <CardDescription>
            Weighted score across {report.featureMatrix.features.length} features
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {Object.entries(report.featureMatrix.scores)
              .sort((a, b) => b[1] - a[1])
              .map(([id, score]) => (
                <div key={id} className="flex items-center gap-3">
                  <span className={`w-40 truncate text-sm font-medium ${id === "musestream" ? "text-primary font-bold" : "text-foreground"}`}>
                    {id === "musestream" ? "MuseStream" : id.replace(/_/g, " ")}
                  </span>
                  <div className="flex-1 h-4 rounded-full bg-muted overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${id === "musestream" ? "bg-primary" : "bg-muted-foreground/30"}`}
                      style={{ width: `${score}%` }}
                    />
                  </div>
                  <span className={`w-10 text-right text-sm font-mono ${id === "musestream" ? "text-primary font-bold" : "text-muted-foreground"}`}>
                    {score}
                  </span>
                </div>
              ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

// =============================================================================
// TAB: FEATURE MATRIX
// =============================================================================

function FeatureMatrixTab({ matrix }: { matrix: FeatureMatrix }) {
  const [filter, setFilter] = useState<string>("all");

  const categories = ["all", ...new Set(matrix.features.map((f) => f.category))];
  const filteredFeatures = filter === "all"
    ? matrix.features
    : matrix.features.filter((f) => f.category === filter);

  const competitorIds = Object.keys(matrix.features[0]?.support || {}).filter(
    (k) => k !== "musestream"
  );

  // Shorten competitor names for the table
  const shortName = (id: string) => {
    const map: Record<string, string> = {
      bloomberg_connects: "Bloomberg",
      smartguide: "SmartGuide",
      google_arts_culture: "Google A&C",
      vox_city: "Vox City",
      izi_travel: "izi.TRAVEL",
      acoustiguide: "Acoustiguide",
      guide_id: "GuideID",
      detour: "Detour",
      cuseum: "Cuseum",
    };
    return map[id] || id;
  };

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle>Feature Parity Matrix</CardTitle>
              <CardDescription>
                {matrix.features.length} features compared across {competitorIds.length + 1} platforms
              </CardDescription>
            </div>
            <div className="flex gap-1 flex-wrap">
              {categories.map((cat) => (
                <button
                  key={cat}
                  onClick={() => setFilter(cat)}
                  className={`rounded-md px-2 py-1 text-xs font-medium transition-colors ${
                    filter === cat
                      ? "bg-primary text-primary-foreground"
                      : "bg-muted text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border">
                  <th className="py-2 text-left font-medium text-foreground sticky left-0 bg-card min-w-[200px]">
                    Feature
                  </th>
                  <th className="py-2 px-2 text-center font-bold text-primary min-w-[80px]">
                    MuseStream
                  </th>
                  {competitorIds.map((id) => (
                    <th key={id} className="py-2 px-2 text-center font-medium text-muted-foreground min-w-[80px]">
                      {shortName(id)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filteredFeatures.map((f) => (
                  <tr key={f.name} className="border-b border-border/50 hover:bg-muted/50">
                    <td className="py-2 pr-4 sticky left-0 bg-card">
                      <span className="font-medium text-foreground">{f.name}</span>
                      <span className="ml-2 text-[10px] text-muted-foreground">
                        w:{f.weight}
                      </span>
                      {f.notes && (
                        <p className="text-[10px] text-muted-foreground/70 mt-0.5">
                          {f.notes}
                        </p>
                      )}
                    </td>
                    <td className="py-2 px-2 text-center">
                      {supportBadge(f.support["musestream"])}
                    </td>
                    {competitorIds.map((id) => (
                      <td key={id} className="py-2 px-2 text-center">
                        {supportBadge(f.support[id] || "unknown")}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* Advantages & Gaps */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-green-600 dark:text-green-400">
              Unique Advantages ({matrix.uniqueAdvantages.length})
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="space-y-1">
              {matrix.uniqueAdvantages.map((adv) => (
                <li key={adv} className="flex items-center gap-2 text-sm text-foreground">
                  <span className="text-green-600">✓</span> {adv}
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-orange-600 dark:text-orange-400">
              Competitive Gaps ({matrix.competitiveGaps.length})
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="space-y-1">
              {matrix.competitiveGaps.map((gap) => (
                <li key={gap} className="flex items-center gap-2 text-sm text-foreground">
                  <span className="text-orange-600">!</span> {gap}
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

// =============================================================================
// TAB: SENTIMENT ANALYSIS
// =============================================================================

function SentimentTab({ analysis, metrics }: { analysis: SentimentSummary[]; metrics: AppStoreSnapshot[] }) {
  return (
    <div className="space-y-6">
      {/* App Store Ratings */}
      <Card>
        <CardHeader>
          <CardTitle>App Store Ratings</CardTitle>
          <CardDescription>iOS and Android ratings across competitors</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {metrics.map((m) => (
              <div
                key={`${m.competitorId}_${m.platform}`}
                className="rounded-lg border border-border p-3"
              >
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium text-foreground capitalize">
                    {m.competitorId.replace(/_/g, " ")}
                  </span>
                  <Badge variant="outline" className="text-[10px]">
                    {m.platform.toUpperCase()}
                  </Badge>
                </div>
                <div className="mt-2 flex items-baseline gap-2">
                  <span className="text-2xl font-bold text-foreground">
                    {m.rating.toFixed(1)}
                  </span>
                  <span className="text-xs text-muted-foreground">
                    / 5.0 ({formatNumber(m.ratingCount)} ratings)
                  </span>
                </div>
                <p className="mt-1 text-[10px] text-muted-foreground">
                  v{m.currentVersion} · Downloads: {m.estimatedDownloads || "N/A"}
                </p>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Sentiment per Competitor */}
      {analysis.map((s) => (
        <Card key={s.competitorId}>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="capitalize">
                {s.competitorId.replace(/_/g, " ")}
              </CardTitle>
              <div className="flex items-center gap-2">
                <span className={`text-lg font-bold ${s.estimatedNPS >= 0 ? "text-green-600" : "text-red-600"}`}>
                  NPS: {s.estimatedNPS > 0 ? "+" : ""}{s.estimatedNPS}
                </span>
                <Badge variant="outline">
                  {s.trend === "improving" ? "↑" : s.trend === "declining" ? "↓" : "→"} {s.trend}
                </Badge>
              </div>
            </div>
            <CardDescription>
              {s.totalReviews} reviews analyzed ·{" "}
              <span className="text-green-600">{s.sentimentBreakdown.positive || 0} positive</span> ·{" "}
              <span className="text-red-600">{s.sentimentBreakdown.negative || 0} negative</span> ·{" "}
              <span className="text-muted-foreground">{s.sentimentBreakdown.neutral || 0} neutral</span>
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {/* Pain Points */}
              <div>
                <h4 className="mb-2 text-sm font-semibold text-red-600 dark:text-red-400">
                  Pain Points
                </h4>
                {s.painPoints.length === 0 ? (
                  <p className="text-xs text-muted-foreground">No pain points detected</p>
                ) : (
                  <ul className="space-y-2">
                    {s.painPoints.slice(0, 5).map((pp) => (
                      <li key={pp.topic} className="text-sm">
                        <div className="flex items-center gap-2">
                          <span className="font-medium text-foreground capitalize">
                            {pp.topic.replace(/_/g, " ")}
                          </span>
                          <Badge variant="outline" className="text-[10px]">
                            {pp.mentionCount}x
                          </Badge>
                        </div>
                        {pp.quotes[0] && (
                          <p className="mt-0.5 text-[10px] text-muted-foreground italic truncate">
                            &ldquo;{pp.quotes[0]}&rdquo;
                          </p>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {/* Praises */}
              <div>
                <h4 className="mb-2 text-sm font-semibold text-green-600 dark:text-green-400">
                  Praises
                </h4>
                {s.praises.length === 0 ? (
                  <p className="text-xs text-muted-foreground">No praises detected</p>
                ) : (
                  <ul className="space-y-2">
                    {s.praises.slice(0, 5).map((pr) => (
                      <li key={pr.topic} className="flex items-center gap-2 text-sm">
                        <span className="font-medium text-foreground capitalize">
                          {pr.topic.replace(/_/g, " ")}
                        </span>
                        <Badge variant="outline" className="text-[10px]">
                          {pr.mentionCount}x
                        </Badge>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

// =============================================================================
// TAB: MARKET SIZING
// =============================================================================

function MarketTab({ data }: { data: MarketData }) {
  return (
    <div className="space-y-6">
      {/* TAM / SAM / SOM Cards */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {[
          { label: "TAM", sub: "Total Addressable Market", data: data.tam, color: "text-blue-600 dark:text-blue-400" },
          { label: "SAM", sub: "Serviceable Addressable", data: data.sam, color: "text-purple-600 dark:text-purple-400" },
          { label: "SOM", sub: "Serviceable Obtainable", data: data.som, color: "text-green-600 dark:text-green-400" },
        ].map((m) => (
          <Card key={m.label}>
            <CardHeader>
              <CardTitle className={m.color}>{m.label}</CardTitle>
              <CardDescription>{m.sub}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <div>
                <p className="text-3xl font-bold text-foreground">
                  {formatCurrency(m.data.revenueUsd)}
                </p>
                <p className="text-xs text-muted-foreground">Revenue potential</p>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <p className="text-lg font-semibold text-foreground">
                    {formatNumber(m.data.institutionCount)}
                  </p>
                  <p className="text-[10px] text-muted-foreground">Institutions</p>
                </div>
                <div>
                  <p className="text-lg font-semibold text-foreground">
                    {formatNumber(m.data.userCount)}
                  </p>
                  <p className="text-[10px] text-muted-foreground">End users</p>
                </div>
              </div>
              <div className="rounded-md bg-muted px-2 py-1">
                <p className="text-xs text-muted-foreground">
                  Growth: <span className="font-medium text-green-600">{(m.data.growthRate * 100).toFixed(0)}% YoY</span>
                </p>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Assumptions & Sources */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Key Assumptions</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="space-y-1">
              {data.assumptions.map((a, i) => (
                <li key={i} className="text-sm text-foreground flex gap-2">
                  <span className="shrink-0 text-muted-foreground">{i + 1}.</span>
                  {a}
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Data Sources</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="space-y-1">
              {data.sources.map((s, i) => (
                <li key={i} className="text-sm text-foreground flex gap-2">
                  <span className="shrink-0 text-muted-foreground">•</span>
                  {s}
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

// =============================================================================
// TAB: WHITE SPACE
// =============================================================================

function WhiteSpaceTab({ opportunities }: { opportunities: WhiteSpaceOpportunity[] }) {
  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle>White-Space Opportunities</CardTitle>
          <CardDescription>
            Museums with high visitor traffic but no digital tour solution
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border">
                  <th className="py-2 text-left font-medium text-foreground">Museum</th>
                  <th className="py-2 text-left font-medium text-foreground">Location</th>
                  <th className="py-2 text-left font-medium text-foreground">Type</th>
                  <th className="py-2 text-right font-medium text-foreground">Annual Visitors</th>
                  <th className="py-2 text-center font-medium text-foreground">Digital Score</th>
                  <th className="py-2 text-center font-medium text-foreground">Competitors</th>
                  <th className="py-2 text-center font-medium text-foreground">Priority</th>
                </tr>
              </thead>
              <tbody>
                {opportunities.map((opp) => (
                  <tr key={opp.museumName} className="border-b border-border/50 hover:bg-muted/50">
                    <td className="py-2 pr-3">
                      <span className="font-medium text-foreground">{opp.museumName}</span>
                      {opp.notes && (
                        <p className="text-[10px] text-muted-foreground mt-0.5">{opp.notes}</p>
                      )}
                    </td>
                    <td className="py-2 text-muted-foreground">
                      {opp.city}, {opp.country}
                    </td>
                    <td className="py-2 text-muted-foreground">{opp.museumType}</td>
                    <td className="py-2 text-right font-mono text-foreground">
                      {formatNumber(opp.annualVisitors)}
                    </td>
                    <td className="py-2 text-center">
                      <div className="inline-flex items-center gap-1">
                        <div className="h-2 w-16 rounded-full bg-muted overflow-hidden">
                          <div
                            className={`h-full rounded-full ${
                              opp.digitalPresenceScore < 25
                                ? "bg-red-500"
                                : opp.digitalPresenceScore < 50
                                  ? "bg-yellow-500"
                                  : "bg-green-500"
                            }`}
                            style={{ width: `${opp.digitalPresenceScore}%` }}
                          />
                        </div>
                        <span className="text-xs text-muted-foreground">{opp.digitalPresenceScore}</span>
                      </div>
                    </td>
                    <td className="py-2 text-center">
                      {opp.competitorsPresent.length === 0 ? (
                        <span className="text-xs text-green-600">None</span>
                      ) : (
                        <span className="text-xs text-muted-foreground">
                          {opp.competitorsPresent.length}
                        </span>
                      )}
                    </td>
                    <td className="py-2 text-center">
                      {priorityBadge(opp.priority)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

// =============================================================================
// TAB: PARTNERSHIPS
// =============================================================================

function PartnershipsTab({ partnerships }: { partnerships: MuseumPartnership[] }) {
  const sorted = [...partnerships].sort((a, b) => b.opportunityScore - a.opportunityScore);

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle>Museum Partnership Tracker</CardTitle>
          <CardDescription>
            Which museums are exclusive to competitors and where are opportunities?
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border">
                  <th className="py-2 text-left font-medium text-foreground">Museum</th>
                  <th className="py-2 text-left font-medium text-foreground">Location</th>
                  <th className="py-2 text-right font-medium text-foreground">Visitors</th>
                  <th className="py-2 text-center font-medium text-foreground">Platforms</th>
                  <th className="py-2 text-center font-medium text-foreground">Exclusive?</th>
                  <th className="py-2 text-center font-medium text-foreground">MuseStream?</th>
                  <th className="py-2 text-center font-medium text-foreground">Opp. Score</th>
                </tr>
              </thead>
              <tbody>
                {sorted.map((p) => (
                  <tr key={p.museumName} className="border-b border-border/50 hover:bg-muted/50">
                    <td className="py-2 font-medium text-foreground">{p.museumName}</td>
                    <td className="py-2 text-muted-foreground">
                      {p.city}, {p.country}
                    </td>
                    <td className="py-2 text-right font-mono text-foreground">
                      {p.annualVisitors ? formatNumber(p.annualVisitors) : "N/A"}
                    </td>
                    <td className="py-2 text-center">
                      <div className="flex flex-wrap gap-1 justify-center">
                        {p.platforms.map((pl) => (
                          <Badge key={pl} variant="outline" className="text-[10px]">
                            {pl.replace(/_/g, " ")}
                          </Badge>
                        ))}
                      </div>
                    </td>
                    <td className="py-2 text-center">
                      {p.exclusive ? (
                        <span className="text-red-600 font-semibold">Yes</span>
                      ) : (
                        <span className="text-muted-foreground">No</span>
                      )}
                    </td>
                    <td className="py-2 text-center">
                      {p.museStreamPresent ? (
                        <span className="text-green-600 font-semibold">✓</span>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </td>
                    <td className="py-2 text-center">
                      <span className={`font-mono font-semibold ${p.opportunityScore >= 90 ? "text-green-600" : p.opportunityScore >= 80 ? "text-yellow-600" : "text-muted-foreground"}`}>
                        {p.opportunityScore}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

// =============================================================================
// TAB: PRICING
// =============================================================================

function PricingTab({ pricing }: { pricing: PricingSnapshot[] }) {
  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle>Pricing Landscape</CardTitle>
          <CardDescription>Competitor pricing models and tiers</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {pricing.map((p) => (
              <div key={p.competitorId} className="rounded-lg border border-border p-4">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-sm font-semibold text-foreground capitalize">
                    {p.competitorId.replace(/_/g, " ")}
                  </h3>
                  <Badge variant="outline">{p.model}</Badge>
                </div>
                <div className="space-y-2">
                  {p.tiers.map((tier) => (
                    <div key={tier.name} className="rounded-md bg-muted/50 p-2">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-medium text-foreground">{tier.name}</span>
                        {tier.priceMonthly ? (
                          <span className="text-xs font-mono text-foreground">
                            {tier.currency === "EUR" ? "€" : "$"}{tier.priceMonthly}/mo
                          </span>
                        ) : (
                          <span className="text-[10px] text-muted-foreground">Free</span>
                        )}
                      </div>
                      <div className="mt-1 flex flex-wrap gap-1">
                        {tier.features.slice(0, 4).map((f) => (
                          <span key={f} className="text-[10px] text-muted-foreground">
                            {f}
                          </span>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
                {p.estimatedPerMuseumCost && (
                  <p className="mt-2 text-[10px] text-muted-foreground">
                    B2B cost: ~{p.estimatedPerMuseumCost}
                  </p>
                )}
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

// =============================================================================
// TAB: RECOMMENDATIONS
// =============================================================================

function RecommendationsTab({ recommendations }: { recommendations: Recommendation[] }) {
  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle>Actionable Recommendations</CardTitle>
          <CardDescription>
            Data-driven recommendations for the product roadmap
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {recommendations.map((rec, i) => (
              <div key={i} className="rounded-lg border border-border p-4">
                <div className="flex flex-wrap items-center gap-2 mb-2">
                  {priorityBadge(rec.priority)}
                  <h3 className="text-sm font-semibold text-foreground">{rec.title}</h3>
                </div>
                <p className="text-sm text-muted-foreground leading-relaxed mb-3">
                  {rec.rationale}
                </p>
                <div className="flex gap-3">
                  <div className="flex items-center gap-1">
                    <span className="text-[10px] text-muted-foreground">Effort:</span>
                    <Badge variant="outline" className="text-[10px]">{rec.effort}</Badge>
                  </div>
                  <div className="flex items-center gap-1">
                    <span className="text-[10px] text-muted-foreground">Impact:</span>
                    <Badge variant="outline" className="text-[10px]">{rec.impact}</Badge>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
