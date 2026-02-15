"use client";

/**
 * =============================================================================
 * ADMIN — Museum Data Quality Dashboard
 * =============================================================================
 *
 * Protected page (super_admin only) showing:
 *   - Summary cards (total, green/yellow/red counts)
 *   - Sortable table of all museums with health indicators
 *   - "Sync Now" button per museum
 *   - "Tour Simulation" dry-run per museum
 *   - Expandable ingestion job history per museum
 *   - Color-coded health: green/yellow/red
 *
 * =============================================================================
 */

import React, { useState, useEffect, useCallback, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useAuth } from "@/hooks/use-auth";
import { resilientFetchJSON } from "@/lib/network/resilient-fetch";
import type {
  MuseumHealthRecord,
  IngestionJobSummary,
  TourSimulationResult,
  QualityGateCheck,
  HealthLevel,
} from "@/lib/data-quality/health";

// =============================================================================
// TYPES
// =============================================================================

interface DashboardData {
  museums: MuseumHealthRecord[];
  summary: {
    total: number;
    green: number;
    yellow: number;
    red: number;
    totalObjects: number;
    totalGalleries: number;
  };
  generatedAt: string;
}

type SortField =
  | "name"
  | "objectCount"
  | "galleryCount"
  | "lastSyncedAt"
  | "dataSufficiencyScore"
  | "qualityScore"
  | "healthLevel";

type SortDir = "asc" | "desc";

// =============================================================================
// HEALTH STYLES
// =============================================================================

const HEALTH_COLORS: Record<HealthLevel, { bg: string; text: string; dot: string; border: string }> = {
  green: {
    bg: "bg-emerald-50 dark:bg-emerald-900/20",
    text: "text-emerald-700 dark:text-emerald-300",
    dot: "bg-emerald-500",
    border: "border-emerald-200 dark:border-emerald-800",
  },
  yellow: {
    bg: "bg-amber-50 dark:bg-amber-900/20",
    text: "text-amber-700 dark:text-amber-300",
    dot: "bg-amber-500",
    border: "border-amber-200 dark:border-amber-800",
  },
  red: {
    bg: "bg-red-50 dark:bg-red-900/20",
    text: "text-red-700 dark:text-red-300",
    dot: "bg-red-500",
    border: "border-red-200 dark:border-red-800",
  },
};

const HEALTH_LABELS: Record<HealthLevel, string> = {
  green: "Healthy",
  yellow: "Attention",
  red: "Critical",
};

// =============================================================================
// HELPERS
// =============================================================================

function timeAgo(isoString: string | null): string {
  if (!isoString) return "Never";
  const diff = Date.now() - new Date(isoString).getTime();
  const hours = Math.floor(diff / (1000 * 60 * 60));
  if (hours < 1) return "< 1 hour ago";
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return `${Math.floor(days / 7)}w ago`;
}

function scoreBar(score: number | null): React.ReactNode {
  if (score == null) return <span className="text-xs text-muted-foreground">—</span>;
  const pct = Math.round(score * 100);
  const color =
    pct >= 70 ? "bg-emerald-500" : pct >= 40 ? "bg-amber-500" : "bg-red-500";
  return (
    <div className="flex items-center gap-2">
      <div className="h-2 w-16 rounded-full bg-muted overflow-hidden">
        <div className={`h-full rounded-full ${color}`} style={{ width: `${pct}%` }} />
      </div>
      <span className="text-xs font-medium tabular-nums">{pct}%</span>
    </div>
  );
}

function jobStatusBadge(status: string): React.ReactNode {
  const styles: Record<string, string> = {
    completed: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300",
    running: "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300",
    queued: "bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-300",
    failed: "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300",
    cancelled: "bg-gray-100 text-gray-500 dark:bg-gray-800 dark:text-gray-400",
  };
  return (
    <span className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-medium ${styles[status] || styles.queued}`}>
      {status}
    </span>
  );
}

// =============================================================================
// COMPONENTS
// =============================================================================

function SummaryCard({
  label,
  value,
  color,
  icon,
}: {
  label: string;
  value: number;
  color: string;
  icon: React.ReactNode;
}) {
  return (
    <div className={`rounded-xl border p-4 ${color}`}>
      <div className="flex items-center justify-between">
        <div>
          <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
            {label}
          </p>
          <p className="mt-1 text-2xl font-bold">{value}</p>
        </div>
        <div className="text-muted-foreground/40">{icon}</div>
      </div>
    </div>
  );
}

function HealthBadge({ level }: { level: HealthLevel }) {
  const c = HEALTH_COLORS[level];
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium ${c.bg} ${c.text} border ${c.border}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${c.dot}`} />
      {HEALTH_LABELS[level]}
    </span>
  );
}

function IngestionJobRow({ job }: { job: IngestionJobSummary }) {
  return (
    <div className="flex items-center gap-3 py-2 px-3 rounded-lg bg-muted/30 text-xs">
      {/* Source */}
      <span className="font-medium w-20 shrink-0 truncate">{job.source}</span>

      {/* Status */}
      <span className="w-20 shrink-0">{jobStatusBadge(job.status)}</span>

      {/* Progress bar */}
      <div className="flex-1 min-w-0">
        <div className="h-1.5 w-full rounded-full bg-muted overflow-hidden">
          <div
            className={`h-full rounded-full transition-all ${
              job.status === "failed" ? "bg-red-500" : "bg-primary"
            }`}
            style={{ width: `${job.progress}%` }}
          />
        </div>
      </div>

      {/* Objects */}
      <span className="w-20 shrink-0 tabular-nums text-right text-muted-foreground">
        {job.objectsIngested}/{job.objectsFound}
      </span>

      {/* Quality */}
      <span className="w-14 shrink-0">{scoreBar(job.qualityScore)}</span>

      {/* Duration */}
      <span className="w-16 shrink-0 text-right text-muted-foreground tabular-nums">
        {job.durationMs ? `${(job.durationMs / 1000).toFixed(1)}s` : "—"}
      </span>

      {/* Error */}
      {job.errorMessage && (
        <span className="text-red-500 truncate max-w-[200px]" title={job.errorMessage}>
          {job.errorMessage}
        </span>
      )}
    </div>
  );
}

function SimulationPanel({ result }: { result: TourSimulationResult }) {
  return (
    <div className="mt-3 rounded-lg border bg-card p-4">
      <div className="flex items-center gap-2 mb-3">
        <span className={`h-2.5 w-2.5 rounded-full ${result.success ? "bg-emerald-500" : "bg-red-500"}`} />
        <span className="text-sm font-medium">
          {result.success ? "Tour generation would succeed" : "Tour generation would FAIL"}
        </span>
        {result.success && (
          <span className="text-xs text-muted-foreground">
            ~{result.stopsCount} stops, ~{result.estimatedDurationMin} min
          </span>
        )}
      </div>

      <div className="space-y-1.5">
        {result.qualityGateResults.map((check, i) => (
          <div key={i} className="flex items-start gap-2 text-xs">
            <span className={`mt-0.5 shrink-0 ${check.passed ? "text-emerald-500" : "text-red-500"}`}>
              {check.passed ? "✓" : "✗"}
            </span>
            <span className="font-medium w-36 shrink-0">{check.name}</span>
            <span className="text-muted-foreground">{check.message}</span>
          </div>
        ))}
      </div>

      {result.errors.length > 0 && (
        <div className="mt-3 p-2 rounded bg-red-50 dark:bg-red-900/20 text-xs text-red-700 dark:text-red-300">
          <p className="font-medium mb-1">Errors:</p>
          {result.errors.map((e, i) => (
            <p key={i}>• {e}</p>
          ))}
        </div>
      )}

      {result.warnings.length > 0 && (
        <div className="mt-2 p-2 rounded bg-amber-50 dark:bg-amber-900/20 text-xs text-amber-700 dark:text-amber-300">
          <p className="font-medium mb-1">Warnings:</p>
          {result.warnings.map((w, i) => (
            <p key={i}>• {w}</p>
          ))}
        </div>
      )}
    </div>
  );
}

// =============================================================================
// MUSEUM ROW
// =============================================================================

function MuseumRow({
  museum,
  onSync,
  onSimulate,
  syncingId,
  simulatingId,
  simulationResult,
}: {
  museum: MuseumHealthRecord;
  onSync: (id: string) => void;
  onSimulate: (id: string) => void;
  syncingId: string | null;
  simulatingId: string | null;
  simulationResult: TourSimulationResult | null;
}) {
  const [expanded, setExpanded] = useState(false);
  const isSyncing = syncingId === museum.externalId;
  const isSimulating = simulatingId === museum.externalId;
  const hasSimulation = simulationResult?.museumId === museum.externalId;

  return (
    <div className="border-b border-border/40 last:border-0">
      {/* Main row */}
      <div className="flex items-center gap-3 px-4 py-3 hover:bg-muted/30 transition-colors">
        {/* Expand toggle */}
        <button
          onClick={() => setExpanded(!expanded)}
          className="shrink-0 p-1 rounded hover:bg-muted text-muted-foreground transition-colors"
          aria-label={expanded ? "Collapse" : "Expand"}
        >
          <svg
            className={`w-4 h-4 transition-transform ${expanded ? "rotate-90" : ""}`}
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={2}
          >
            <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
          </svg>
        </button>

        {/* Name + city */}
        <div className="min-w-0 w-48 shrink-0">
          <p className="text-sm font-medium truncate">{museum.name}</p>
          <p className="text-xs text-muted-foreground truncate">{museum.city}{museum.country ? `, ${museum.country}` : ""}</p>
        </div>

        {/* Health */}
        <div className="w-24 shrink-0">
          <HealthBadge level={museum.healthLevel} />
        </div>

        {/* Objects */}
        <div className="w-20 shrink-0 text-right">
          <p className="text-sm font-medium tabular-nums">{museum.objectCount}</p>
          <p className="text-[10px] text-muted-foreground">objects</p>
        </div>

        {/* Galleries */}
        <div className="w-20 shrink-0 text-right">
          <p className="text-sm font-medium tabular-nums">{museum.galleryCount}</p>
          <p className="text-[10px] text-muted-foreground">galleries</p>
        </div>

        {/* Last synced */}
        <div className="w-24 shrink-0">
          <p className="text-xs text-muted-foreground">{timeAgo(museum.lastSyncedAt)}</p>
          <p className="text-[10px] text-muted-foreground capitalize">{museum.syncStatus}</p>
        </div>

        {/* Data sufficiency */}
        <div className="w-24 shrink-0">{scoreBar(museum.dataSufficiencyScore)}</div>

        {/* Quality score */}
        <div className="w-24 shrink-0">{scoreBar(museum.qualityScore)}</div>

        {/* Sources */}
        <div className="w-20 shrink-0 flex gap-1">
          {museum.hasOfficialWebsite && (
            <span className="text-[10px] px-1.5 py-0.5 rounded bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300">Web</span>
          )}
          {museum.hasApi && (
            <span className="text-[10px] px-1.5 py-0.5 rounded bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-300">API</span>
          )}
          {museum.hasIiif && (
            <span className="text-[10px] px-1.5 py-0.5 rounded bg-cyan-100 text-cyan-700 dark:bg-cyan-900/30 dark:text-cyan-300">IIIF</span>
          )}
        </div>

        {/* Actions */}
        <div className="ml-auto flex gap-2 shrink-0">
          <button
            onClick={() => onSimulate(museum.externalId)}
            disabled={isSimulating}
            className="px-3 py-1.5 text-xs font-medium rounded-lg border border-border bg-card hover:bg-muted transition-colors disabled:opacity-50"
          >
            {isSimulating ? "Simulating..." : "Simulate Tour"}
          </button>
          <button
            onClick={() => onSync(museum.externalId)}
            disabled={isSyncing}
            className="px-3 py-1.5 text-xs font-medium rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 transition-colors disabled:opacity-50"
          >
            {isSyncing ? "Syncing..." : "Sync Now"}
          </button>
        </div>
      </div>

      {/* Expanded panel: health details + ingestion history + simulation */}
      <AnimatePresence>
        {expanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            <div className="px-4 pb-4 pl-12 space-y-4">
              {/* Health reasons */}
              {museum.healthReasons.length > 0 && (
                <div>
                  <p className="text-xs font-medium text-muted-foreground mb-1">Health Notes</p>
                  <ul className="space-y-0.5">
                    {museum.healthReasons.map((r, i) => (
                      <li key={i} className="text-xs text-muted-foreground">• {r}</li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Sufficiency details */}
              {museum.sufficiencyReasons.length > 0 && (
                <div>
                  <p className="text-xs font-medium text-muted-foreground mb-1">Data Sufficiency Issues</p>
                  <ul className="space-y-0.5">
                    {museum.sufficiencyReasons.map((r, i) => (
                      <li key={i} className="text-xs text-amber-600 dark:text-amber-400">• {r}</li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Sync error */}
              {museum.syncError && (
                <div className="p-2 rounded bg-red-50 dark:bg-red-900/20 text-xs text-red-700 dark:text-red-300">
                  <span className="font-medium">Sync Error: </span>{museum.syncError}
                </div>
              )}

              {/* Ingestion job history */}
              <div>
                <p className="text-xs font-medium text-muted-foreground mb-2">
                  Recent Ingestion Jobs ({museum.recentJobs.length})
                </p>
                {museum.recentJobs.length > 0 ? (
                  <div className="space-y-1">
                    {/* Header */}
                    <div className="flex items-center gap-3 px-3 text-[10px] font-medium text-muted-foreground uppercase tracking-wider">
                      <span className="w-20 shrink-0">Source</span>
                      <span className="w-20 shrink-0">Status</span>
                      <span className="flex-1 min-w-0">Progress</span>
                      <span className="w-20 shrink-0 text-right">Objects</span>
                      <span className="w-14 shrink-0">Quality</span>
                      <span className="w-16 shrink-0 text-right">Duration</span>
                    </div>
                    {museum.recentJobs.map((job) => (
                      <IngestionJobRow key={job.id} job={job} />
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-muted-foreground italic">No ingestion jobs found</p>
                )}
              </div>

              {/* Simulation results */}
              {hasSimulation && simulationResult && (
                <SimulationPanel result={simulationResult} />
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// =============================================================================
// MAIN PAGE
// =============================================================================

export default function DataQualityPage() {
  const { hasRole, isLoading: authLoading } = useAuth();
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Sort
  const [sortField, setSortField] = useState<SortField>("healthLevel");
  const [sortDir, setSortDir] = useState<SortDir>("desc");

  // Filter
  const [healthFilter, setHealthFilter] = useState<HealthLevel | "all">("all");
  const [searchQuery, setSearchQuery] = useState("");

  // Action states
  const [syncingId, setSyncingId] = useState<string | null>(null);
  const [simulatingId, setSimulatingId] = useState<string | null>(null);
  const [simulationResults, setSimulationResults] = useState<Record<string, TourSimulationResult>>({});

  // ── Load data ─────────────────────────────────────────────────────────
  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const { data: result } = await resilientFetchJSON<DashboardData & { success: boolean }>(
        "/api/admin/data-quality",
        { circuitKey: "admin:data-quality" },
      );
      if (result.success) {
        setData(result);
      } else {
        setError("Failed to load dashboard data");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Network error");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // ── Sync action ───────────────────────────────────────────────────────
  const handleSync = useCallback(async (museumId: string) => {
    setSyncingId(museumId);
    try {
      await resilientFetchJSON("/api/museum/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ museumId, forceRefresh: true }),
        circuitKey: "admin:sync",
        maxRetries: 1,
      });
      // Reload after sync
      await loadData();
    } catch (err) {
      console.error("Sync failed:", err);
    } finally {
      setSyncingId(null);
    }
  }, [loadData]);

  // ── Simulate action ───────────────────────────────────────────────────
  const handleSimulate = useCallback(async (museumId: string) => {
    setSimulatingId(museumId);
    try {
      const { data: result } = await resilientFetchJSON<{
        success: boolean;
        simulation: TourSimulationResult;
      }>("/api/admin/data-quality/simulate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ museumId }),
        circuitKey: "admin:simulate",
      });
      if (result.success) {
        setSimulationResults((prev) => ({
          ...prev,
          [museumId]: result.simulation,
        }));
      }
    } catch (err) {
      console.error("Simulation failed:", err);
    } finally {
      setSimulatingId(null);
    }
  }, []);

  // ── Sort and filter ───────────────────────────────────────────────────
  const sortedMuseums = useMemo(() => {
    if (!data) return [];

    let museums = [...data.museums];

    // Filter by health
    if (healthFilter !== "all") {
      museums = museums.filter((m) => m.healthLevel === healthFilter);
    }

    // Filter by search
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      museums = museums.filter(
        (m) =>
          m.name.toLowerCase().includes(q) ||
          m.city.toLowerCase().includes(q) ||
          m.externalId.toLowerCase().includes(q),
      );
    }

    // Sort
    const healthOrder: Record<HealthLevel, number> = { red: 3, yellow: 2, green: 1 };
    museums.sort((a, b) => {
      let cmp = 0;
      switch (sortField) {
        case "name":
          cmp = a.name.localeCompare(b.name);
          break;
        case "objectCount":
          cmp = a.objectCount - b.objectCount;
          break;
        case "galleryCount":
          cmp = a.galleryCount - b.galleryCount;
          break;
        case "lastSyncedAt":
          cmp =
            new Date(a.lastSyncedAt || 0).getTime() -
            new Date(b.lastSyncedAt || 0).getTime();
          break;
        case "dataSufficiencyScore":
          cmp = a.dataSufficiencyScore - b.dataSufficiencyScore;
          break;
        case "qualityScore":
          cmp = (a.qualityScore || 0) - (b.qualityScore || 0);
          break;
        case "healthLevel":
          cmp = healthOrder[a.healthLevel] - healthOrder[b.healthLevel];
          break;
      }
      return sortDir === "asc" ? cmp : -cmp;
    });

    return museums;
  }, [data, healthFilter, searchQuery, sortField, sortDir]);

  // ── Toggle sort ───────────────────────────────────────────────────────
  const toggleSort = useCallback(
    (field: SortField) => {
      if (sortField === field) {
        setSortDir((d) => (d === "asc" ? "desc" : "asc"));
      } else {
        setSortField(field);
        setSortDir("desc");
      }
    },
    [sortField],
  );

  const SortHeader = ({ field, children, className }: { field: SortField; children: React.ReactNode; className?: string }) => (
    <button
      onClick={() => toggleSort(field)}
      className={`flex items-center gap-1 text-[10px] font-medium uppercase tracking-wider text-muted-foreground hover:text-foreground transition-colors ${className || ""}`}
    >
      {children}
      {sortField === field && (
        <span className="text-primary">{sortDir === "asc" ? "↑" : "↓"}</span>
      )}
    </button>
  );

  // ── Auth check ────────────────────────────────────────────────────────
  if (authLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
      </div>
    );
  }

  if (!hasRole("super_admin")) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <p className="text-lg font-semibold">Access Denied</p>
          <p className="text-sm text-muted-foreground mt-1">
            This page requires super admin privileges.
          </p>
        </div>
      </div>
    );
  }

  // ── Loading ───────────────────────────────────────────────────────────
  if (loading && !data) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="flex flex-col items-center gap-3">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
          <p className="text-sm text-muted-foreground">Loading data quality metrics...</p>
        </div>
      </div>
    );
  }

  if (error && !data) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <p className="text-lg font-semibold text-destructive">Error</p>
          <p className="text-sm text-muted-foreground mt-1">{error}</p>
          <button
            onClick={loadData}
            className="mt-4 px-4 py-2 text-sm rounded-lg bg-primary text-primary-foreground hover:bg-primary/90"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  if (!data) return null;

  // ═══════════════════════════════════════════════════════════════════════
  // RENDER
  // ═══════════════════════════════════════════════════════════════════════
  return (
    <div className="space-y-6">
      {/* ── Page header ───────────────────────────────────────── */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Data Quality Dashboard</h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            Monitor museum data health, sync freshness, and tour readiness
          </p>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-xs text-muted-foreground">
            Last updated: {new Date(data.generatedAt).toLocaleTimeString()}
          </span>
          <button
            onClick={loadData}
            disabled={loading}
            className="px-3 py-1.5 text-xs font-medium rounded-lg border border-border bg-card hover:bg-muted transition-colors disabled:opacity-50"
          >
            {loading ? "Refreshing..." : "Refresh"}
          </button>
        </div>
      </div>

      {/* ── Summary cards ─────────────────────────────────────── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <SummaryCard
          label="Total Museums"
          value={data.summary.total}
          color="bg-card border"
          icon={
            <svg className="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
            </svg>
          }
        />
        <SummaryCard
          label="Healthy"
          value={data.summary.green}
          color="bg-emerald-50 dark:bg-emerald-900/10 border border-emerald-200 dark:border-emerald-800"
          icon={<span className="text-3xl">✓</span>}
        />
        <SummaryCard
          label="Needs Attention"
          value={data.summary.yellow}
          color="bg-amber-50 dark:bg-amber-900/10 border border-amber-200 dark:border-amber-800"
          icon={<span className="text-3xl">!</span>}
        />
        <SummaryCard
          label="Critical"
          value={data.summary.red}
          color="bg-red-50 dark:bg-red-900/10 border border-red-200 dark:border-red-800"
          icon={<span className="text-3xl">✗</span>}
        />
      </div>

      {/* ── Filters ───────────────────────────────────────────── */}
      <div className="flex items-center gap-3">
        <input
          type="text"
          placeholder="Search museums..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="px-3 py-2 text-sm rounded-lg border border-border bg-card w-64 focus:outline-none focus:ring-2 focus:ring-primary/30"
        />
        <div className="flex gap-1">
          {(["all", "green", "yellow", "red"] as const).map((level) => (
            <button
              key={level}
              onClick={() => setHealthFilter(level)}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors ${
                healthFilter === level
                  ? "bg-primary text-primary-foreground border-primary"
                  : "bg-card border-border text-muted-foreground hover:bg-muted"
              }`}
            >
              {level === "all" ? `All (${data.summary.total})` : `${HEALTH_LABELS[level]} (${data.summary[level]})`}
            </button>
          ))}
        </div>
      </div>

      {/* ── Table ─────────────────────────────────────────────── */}
      <div className="rounded-xl border bg-card overflow-hidden">
        {/* Column headers */}
        <div className="flex items-center gap-3 px-4 py-3 border-b bg-muted/30">
          <div className="w-5 shrink-0" /> {/* expand toggle spacer */}
          <SortHeader field="name" className="w-48 shrink-0">Museum</SortHeader>
          <span className="w-24 shrink-0 text-[10px] font-medium uppercase tracking-wider text-muted-foreground">Health</span>
          <SortHeader field="objectCount" className="w-20 shrink-0 justify-end">Objects</SortHeader>
          <SortHeader field="galleryCount" className="w-20 shrink-0 justify-end">Galleries</SortHeader>
          <SortHeader field="lastSyncedAt" className="w-24 shrink-0">Last Sync</SortHeader>
          <SortHeader field="dataSufficiencyScore" className="w-24 shrink-0">Sufficiency</SortHeader>
          <SortHeader field="qualityScore" className="w-24 shrink-0">Quality</SortHeader>
          <span className="w-20 shrink-0 text-[10px] font-medium uppercase tracking-wider text-muted-foreground">Sources</span>
          <div className="ml-auto shrink-0 w-48" />
        </div>

        {/* Rows */}
        {sortedMuseums.length > 0 ? (
          sortedMuseums.map((museum) => (
            <MuseumRow
              key={museum.id}
              museum={museum}
              onSync={handleSync}
              onSimulate={handleSimulate}
              syncingId={syncingId}
              simulatingId={simulatingId}
              simulationResult={simulationResults[museum.externalId] || null}
            />
          ))
        ) : (
          <div className="flex items-center justify-center py-12 text-sm text-muted-foreground">
            {searchQuery || healthFilter !== "all"
              ? "No museums match your filters"
              : "No museums found"}
          </div>
        )}
      </div>

      {/* ── Footer stats ──────────────────────────────────────── */}
      <div className="flex items-center justify-between text-xs text-muted-foreground px-1">
        <span>
          Showing {sortedMuseums.length} of {data.summary.total} museums
        </span>
        <span>
          {data.summary.totalObjects.toLocaleString()} total objects across{" "}
          {data.summary.totalGalleries.toLocaleString()} galleries
        </span>
      </div>
    </div>
  );
}
