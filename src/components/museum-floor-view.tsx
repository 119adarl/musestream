"use client";

/**
 * =============================================================================
 * MUSEUM FLOOR VIEW — Real-time partner dashboard for museum directors
 * =============================================================================
 *
 * Four panels:
 *   1. GALLERY HEAT MAP — Live visitor distribution across galleries
 *   2. DROP-OFF CLIFF   — Funnel chart showing where visitors leave
 *   3. LIVE NPS          — Sentiment gauge with keyword bubbles
 *   4. ACTIONABLE ALERTS — Prioritized issues requiring attention
 *
 * Designed for a large monitor on the director's desk or the operations room.
 * Auto-polls the /api/partner/floor endpoint.
 *
 * =============================================================================
 */

import React, { useState, useEffect, useCallback, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Users,
  TrendingDown,
  TrendingUp,
  Minus,
  AlertTriangle,
  AlertCircle,
  Info,
  CheckCircle,
  Eye,
  X,
  RefreshCw,
  Flame,
  ThermometerSun,
  Snowflake,
  Zap,
  MessageSquare,
  Clock,
  BarChart3,
  Activity,
} from "lucide-react";
import type {
  FloorSnapshot,
  GalleryPresence,
  StopFunnelEntry,
  LiveNPSData,
  FloorAlert,
} from "@/lib/partner-sdk/live-floor-engine";

// =============================================================================
// PROPS
// =============================================================================

export interface MuseumFloorViewProps {
  /** Museum ID to display data for */
  museumId: string;
  /** Museum display name */
  museumName?: string;
  /** Auto-poll interval override (ms). 0 = no auto-poll. */
  pollIntervalMs?: number;
}

// =============================================================================
// MAIN COMPONENT
// =============================================================================

export function MuseumFloorView({
  museumId,
  museumName,
  pollIntervalMs: overridePoll,
}: MuseumFloorViewProps) {
  const [snapshot, setSnapshot] = useState<FloorSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [lastFetched, setLastFetched] = useState<Date | null>(null);

  const fetchSnapshot = useCallback(async () => {
    try {
      const res = await fetch(`/api/partner/floor?museumId=${encodeURIComponent(museumId)}`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      setSnapshot(data);
      setError(null);
      setLastFetched(new Date());
    } catch (e: unknown) {
      setError((e instanceof Error && e.message) || "Failed to load floor data");
    } finally {
      setLoading(false);
    }
  }, [museumId]);

  // Initial fetch + auto-poll
  useEffect(() => {
    fetchSnapshot();
    const interval = overridePoll ?? snapshot?.recommendedPollIntervalMs ?? 15000;
    if (interval <= 0) return;
    const timer = setInterval(fetchSnapshot, interval);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [museumId, fetchSnapshot]);

  const acknowledgeAlert = useCallback(async (alertId: string) => {
    try {
      await fetch("/api/partner/floor", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "acknowledge", museumId, alertId }),
      });
      // Re-fetch immediately
      fetchSnapshot();
    } catch {
      // Silently fail — next poll will refresh
    }
  }, [museumId, fetchSnapshot]);

  if (loading && !snapshot) {
    return (
      <div className="flex items-center justify-center h-96 text-muted-foreground">
        <RefreshCw className="w-5 h-5 animate-spin mr-2" />
        Loading floor data...
      </div>
    );
  }

  if (error && !snapshot) {
    return (
      <div className="flex items-center justify-center h-96 text-red-500">
        <AlertCircle className="w-5 h-5 mr-2" />
        {error}
      </div>
    );
  }

  if (!snapshot) return null;

  return (
    <div className="w-full max-w-7xl mx-auto px-4 py-6 space-y-6">
      {/* ── Header ── */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">
            {museumName || museumId} — Live Floor
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            {lastFetched && `Updated ${lastFetched.toLocaleTimeString()}`}
            {snapshot.recommendedPollIntervalMs && ` • Refreshing every ${Math.round(snapshot.recommendedPollIntervalMs / 1000)}s`}
          </p>
        </div>
        <button
          onClick={fetchSnapshot}
          className="p-2 rounded-lg hover:bg-muted transition-colors"
          title="Refresh now"
        >
          <RefreshCw className="w-4 h-4 text-muted-foreground" />
        </button>
      </div>

      {/* ── Top stats row ── */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatCard
          label="Active Visitors"
          value={snapshot.totalActiveVisitors}
          icon={<Users className="w-4 h-4" />}
          color="text-blue-600 dark:text-blue-400"
        />
        <StatCard
          label="Tours Today"
          value={snapshot.totalToursToday}
          icon={<Activity className="w-4 h-4" />}
          color="text-green-600 dark:text-green-400"
        />
        <StatCard
          label="Completed"
          value={snapshot.totalCompletedToday}
          icon={<CheckCircle className="w-4 h-4" />}
          color="text-emerald-600 dark:text-emerald-400"
        />
        <StatCard
          label="Completion Rate"
          value={`${Math.round(snapshot.completionRateToday * 100)}%`}
          icon={<BarChart3 className="w-4 h-4" />}
          color={snapshot.completionRateToday >= 0.7 ? "text-green-600 dark:text-green-400" : snapshot.completionRateToday >= 0.4 ? "text-amber-600 dark:text-amber-400" : "text-red-600 dark:text-red-400"}
        />
      </div>

      {/* ── Alerts (top priority) ── */}
      {snapshot.alerts.length > 0 && (
        <AlertsPanel alerts={snapshot.alerts} onAcknowledge={acknowledgeAlert} />
      )}

      {/* ── Two-column layout: heat map + drop-off ── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <GalleryHeatMap galleries={snapshot.galleryPresence} totalActive={snapshot.totalActiveVisitors} />
        <DropOffCliff funnel={snapshot.stopFunnel} />
      </div>

      {/* ── NPS panel ── */}
      <NPSPanel nps={snapshot.nps} />
    </div>
  );
}

// =============================================================================
// STAT CARD
// =============================================================================

function StatCard({
  label,
  value,
  icon,
  color,
}: {
  label: string;
  value: string | number;
  icon: React.ReactNode;
  color: string;
}) {
  return (
    <div className="bg-card border border-border rounded-xl p-4">
      <div className={`flex items-center gap-2 mb-1 ${color}`}>
        {icon}
        <span className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
          {label}
        </span>
      </div>
      <p className={`text-2xl font-bold ${color}`}>{value}</p>
    </div>
  );
}

// =============================================================================
// GALLERY HEAT MAP
// =============================================================================

const HEAT_CONFIG = {
  packed: { bg: "bg-red-500/15 border-red-500/30", text: "text-red-700 dark:text-red-300", icon: <Flame className="w-4 h-4" />, label: "Packed" },
  hot: { bg: "bg-orange-500/15 border-orange-500/30", text: "text-orange-700 dark:text-orange-300", icon: <ThermometerSun className="w-4 h-4" />, label: "Hot" },
  warm: { bg: "bg-amber-500/10 border-amber-500/20", text: "text-amber-700 dark:text-amber-300", icon: <Zap className="w-3.5 h-3.5" />, label: "Warm" },
  cold: { bg: "bg-blue-500/10 border-blue-500/15", text: "text-blue-600 dark:text-blue-400", icon: <Snowflake className="w-3.5 h-3.5" />, label: "Cold" },
};

function GalleryHeatMap({ galleries, totalActive }: { galleries: GalleryPresence[]; totalActive: number }) {
  return (
    <div className="bg-card border border-border rounded-xl p-5">
      <div className="flex items-center gap-2 mb-4">
        <Flame className="w-5 h-5 text-orange-500" />
        <h2 className="text-lg font-semibold text-foreground">Gallery Heat Map</h2>
        <span className="text-xs text-muted-foreground ml-auto">{totalActive} active</span>
      </div>

      {galleries.length === 0 ? (
        <p className="text-sm text-muted-foreground italic py-8 text-center">
          No active visitors right now.
        </p>
      ) : (
        <div className="space-y-2">
          {galleries.map((gallery) => {
            const config = HEAT_CONFIG[gallery.heatLevel];
            const percentage = totalActive > 0 ? (gallery.activeVisitors / totalActive) * 100 : 0;

            return (
              <motion.div
                key={gallery.galleryId}
                initial={{ opacity: 0, x: -8 }}
                animate={{ opacity: 1, x: 0 }}
                className={`p-3 rounded-lg border ${config.bg} transition-all`}
              >
                <div className="flex items-center justify-between mb-1">
                  <div className="flex items-center gap-2">
                    <span className={config.text}>{config.icon}</span>
                    <span className="text-sm font-medium text-foreground truncate max-w-[200px]">
                      {gallery.galleryId}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={`text-xs font-medium ${config.text}`}>
                      {config.label}
                    </span>
                    <span className="text-sm font-bold text-foreground">
                      {gallery.activeVisitors}
                    </span>
                  </div>
                </div>

                {/* Bar */}
                <div className="h-1.5 bg-muted/30 rounded-full overflow-hidden">
                  <motion.div
                    className={`h-full rounded-full ${
                      gallery.heatLevel === "packed" ? "bg-red-500" :
                      gallery.heatLevel === "hot" ? "bg-orange-500" :
                      gallery.heatLevel === "warm" ? "bg-amber-500" : "bg-blue-400"
                    }`}
                    initial={{ width: 0 }}
                    animate={{ width: `${Math.max(3, percentage)}%` }}
                    transition={{ duration: 0.5 }}
                  />
                </div>

                {gallery.activeStopTitles.length > 0 && (
                  <p className="text-[11px] text-muted-foreground mt-1 truncate">
                    Viewing: {gallery.activeStopTitles.slice(0, 2).join(", ")}
                    {gallery.activeStopTitles.length > 2 && ` +${gallery.activeStopTitles.length - 2}`}
                  </p>
                )}
              </motion.div>
            );
          })}
        </div>
      )}

      {/* Legend */}
      <div className="flex items-center justify-center gap-4 mt-4 pt-3 border-t border-border">
        {(["cold", "warm", "hot", "packed"] as const).map((level) => (
          <div key={level} className="flex items-center gap-1">
            <div className={`w-2.5 h-2.5 rounded-full ${
              level === "packed" ? "bg-red-500" :
              level === "hot" ? "bg-orange-500" :
              level === "warm" ? "bg-amber-500" : "bg-blue-400"
            }`} />
            <span className="text-[10px] text-muted-foreground capitalize">{level}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

// =============================================================================
// DROP-OFF CLIFF
// =============================================================================

function DropOffCliff({ funnel }: { funnel: StopFunnelEntry[] }) {
  const maxReached = useMemo(
    () => Math.max(...funnel.map(f => f.reached), 1),
    [funnel],
  );

  return (
    <div className="bg-card border border-border rounded-xl p-5">
      <div className="flex items-center gap-2 mb-4">
        <TrendingDown className="w-5 h-5 text-red-500" />
        <h2 className="text-lg font-semibold text-foreground">Drop-Off Cliff</h2>
      </div>

      {funnel.length === 0 ? (
        <p className="text-sm text-muted-foreground italic py-8 text-center">
          No stop data yet.
        </p>
      ) : (
        <div className="space-y-1">
          {funnel.map((stop) => {
            const reachedWidth = (stop.reached / maxReached) * 100;
            const completedWidth = (stop.completed / maxReached) * 100;
            const isCliff = stop.isCliff;

            return (
              <motion.div
                key={stop.stopIndex}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className={`p-2 rounded-lg ${isCliff ? "bg-red-500/8 border border-red-500/20" : ""}`}
              >
                {/* Stop header */}
                <div className="flex items-center justify-between mb-1">
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs text-muted-foreground font-mono w-5">
                      {stop.stopIndex + 1}
                    </span>
                    <span className={`text-xs font-medium truncate max-w-[160px] ${isCliff ? "text-red-600 dark:text-red-400" : "text-foreground"}`}>
                      {stop.stopTitle}
                    </span>
                    {isCliff && (
                      <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-red-500/20 text-red-600 dark:text-red-400 font-bold uppercase">
                        Cliff
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2 text-[11px] text-muted-foreground">
                    <span>{stop.reached} reached</span>
                    <span className={stop.dropOffRate > 0.3 ? "text-red-500 font-medium" : ""}>
                      {Math.round(stop.dropOffRate * 100)}% drop
                    </span>
                  </div>
                </div>

                {/* Dual bar: reached (gray) with completed (green) overlay */}
                <div className="relative h-3 bg-muted/20 rounded-full overflow-hidden">
                  <motion.div
                    className="absolute inset-y-0 left-0 bg-muted/40 rounded-full"
                    initial={{ width: 0 }}
                    animate={{ width: `${reachedWidth}%` }}
                    transition={{ duration: 0.4 }}
                  />
                  <motion.div
                    className={`absolute inset-y-0 left-0 rounded-full ${
                      isCliff ? "bg-red-500/50" : "bg-green-500/50"
                    }`}
                    initial={{ width: 0 }}
                    animate={{ width: `${completedWidth}%` }}
                    transition={{ duration: 0.4, delay: 0.1 }}
                  />
                </div>

                {/* Breakdown */}
                <div className="flex items-center gap-3 mt-0.5 text-[10px] text-muted-foreground">
                  <span className="text-green-600">
                    {stop.completed} completed
                  </span>
                  {stop.skipped > 0 && (
                    <span className="text-amber-600">{stop.skipped} skipped</span>
                  )}
                  {stop.abandoned > 0 && (
                    <span className="text-red-600">{stop.abandoned} abandoned</span>
                  )}
                  {stop.avgRating !== null && (
                    <span>★ {stop.avgRating}</span>
                  )}
                </div>
              </motion.div>
            );
          })}
        </div>
      )}
    </div>
  );
}

// =============================================================================
// LIVE NPS PANEL
// =============================================================================

function NPSPanel({ nps }: { nps: LiveNPSData }) {
  const gaugeColor =
    nps.npsScore >= 50 ? "text-green-500" :
    nps.npsScore >= 20 ? "text-emerald-500" :
    nps.npsScore >= 0 ? "text-amber-500" :
    nps.npsScore >= -30 ? "text-orange-500" : "text-red-500";

  const trendIcon = nps.trend === "improving"
    ? <TrendingUp className="w-4 h-4 text-green-500" />
    : nps.trend === "declining"
      ? <TrendingDown className="w-4 h-4 text-red-500" />
      : <Minus className="w-4 h-4 text-muted-foreground" />;

  return (
    <div className="bg-card border border-border rounded-xl p-5">
      <div className="flex items-center gap-2 mb-4">
        <MessageSquare className="w-5 h-5 text-purple-500" />
        <h2 className="text-lg font-semibold text-foreground">Live NPS</h2>
        {trendIcon}
        <span className="text-xs text-muted-foreground ml-auto">
          {nps.totalResponses} responses today
        </span>
      </div>

      {nps.totalResponses === 0 ? (
        <p className="text-sm text-muted-foreground italic py-4 text-center">
          No ratings yet today.
        </p>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* NPS Score gauge */}
          <div className="flex flex-col items-center justify-center">
            <p className={`text-5xl font-bold ${gaugeColor}`}>
              {nps.npsScore > 0 ? "+" : ""}{nps.npsScore}
            </p>
            <p className="text-xs text-muted-foreground mt-1">NPS Score</p>

            {/* Promoter/Passive/Detractor bar */}
            <div className="w-full mt-3">
              <div className="flex h-2 rounded-full overflow-hidden">
                {nps.promoters > 0 && (
                  <div
                    className="bg-green-500 transition-all"
                    style={{ width: `${(nps.promoters / nps.totalResponses) * 100}%` }}
                  />
                )}
                {nps.passives > 0 && (
                  <div
                    className="bg-amber-400 transition-all"
                    style={{ width: `${(nps.passives / nps.totalResponses) * 100}%` }}
                  />
                )}
                {nps.detractors > 0 && (
                  <div
                    className="bg-red-500 transition-all"
                    style={{ width: `${(nps.detractors / nps.totalResponses) * 100}%` }}
                  />
                )}
              </div>
              <div className="flex justify-between mt-1 text-[10px] text-muted-foreground">
                <span className="text-green-600">{nps.promoters} promoters</span>
                <span className="text-amber-600">{nps.passives} passives</span>
                <span className="text-red-600">{nps.detractors} detractors</span>
              </div>
            </div>
          </div>

          {/* Keywords */}
          <div>
            {nps.topPositiveKeywords.length > 0 && (
              <div className="mb-3">
                <p className="text-[10px] uppercase tracking-wider text-muted-foreground mb-1.5 font-medium">
                  Positive themes
                </p>
                <div className="flex flex-wrap gap-1">
                  {nps.topPositiveKeywords.map((kw) => (
                    <span key={kw} className="px-2 py-0.5 text-xs rounded-full bg-green-500/10 text-green-700 dark:text-green-400">
                      {kw}
                    </span>
                  ))}
                </div>
              </div>
            )}
            {nps.topNegativeKeywords.length > 0 && (
              <div>
                <p className="text-[10px] uppercase tracking-wider text-muted-foreground mb-1.5 font-medium">
                  Concerns
                </p>
                <div className="flex flex-wrap gap-1">
                  {nps.topNegativeKeywords.map((kw) => (
                    <span key={kw} className="px-2 py-0.5 text-xs rounded-full bg-red-500/10 text-red-700 dark:text-red-400">
                      {kw}
                    </span>
                  ))}
                </div>
              </div>
            )}
            {nps.topPositiveKeywords.length === 0 && nps.topNegativeKeywords.length === 0 && (
              <p className="text-xs text-muted-foreground italic">No feedback text yet.</p>
            )}
          </div>

          {/* NPS by stop */}
          <div>
            <p className="text-[10px] uppercase tracking-wider text-muted-foreground mb-1.5 font-medium">
              NPS by stop
            </p>
            {nps.npsByStop.length === 0 ? (
              <p className="text-xs text-muted-foreground italic">No per-stop ratings yet.</p>
            ) : (
              <div className="space-y-1 max-h-32 overflow-y-auto">
                {nps.npsByStop
                  .sort((a, b) => b.nps - a.nps)
                  .map((stop) => (
                    <div key={stop.stopIndex} className="flex items-center justify-between text-xs">
                      <span className="truncate max-w-[120px] text-foreground">
                        {stop.stopTitle}
                      </span>
                      <span className={`font-medium ${
                        stop.nps >= 50 ? "text-green-600" :
                        stop.nps >= 0 ? "text-amber-600" : "text-red-600"
                      }`}>
                        {stop.nps > 0 ? "+" : ""}{stop.nps}
                        <span className="text-muted-foreground font-normal ml-1">
                          ({stop.responses})
                        </span>
                      </span>
                    </div>
                  ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

// =============================================================================
// ALERTS PANEL
// =============================================================================

const SEVERITY_CONFIG = {
  critical: { bg: "bg-red-500/10 border-red-500/30", text: "text-red-700 dark:text-red-300", icon: <AlertCircle className="w-4 h-4" /> },
  warning: { bg: "bg-amber-500/10 border-amber-500/30", text: "text-amber-700 dark:text-amber-300", icon: <AlertTriangle className="w-4 h-4" /> },
  info: { bg: "bg-blue-500/10 border-blue-500/30", text: "text-blue-700 dark:text-blue-300", icon: <Info className="w-4 h-4" /> },
};

function AlertsPanel({ alerts, onAcknowledge }: { alerts: FloorAlert[]; onAcknowledge: (id: string) => void }) {
  return (
    <div className="bg-card border border-border rounded-xl p-5">
      <div className="flex items-center gap-2 mb-3">
        <AlertTriangle className="w-5 h-5 text-amber-500" />
        <h2 className="text-lg font-semibold text-foreground">Alerts</h2>
        <span className="px-2 py-0.5 text-xs font-bold rounded-full bg-red-500/20 text-red-600">
          {alerts.length}
        </span>
      </div>

      <div className="space-y-2">
        <AnimatePresence>
          {alerts.map((alert) => {
            const config = SEVERITY_CONFIG[alert.severity];
            return (
              <motion.div
                key={alert.id}
                initial={{ opacity: 0, y: -8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, x: 100 }}
                className={`p-3 rounded-lg border ${config.bg}`}
              >
                <div className="flex items-start gap-2">
                  <span className={`mt-0.5 ${config.text}`}>{config.icon}</span>
                  <div className="flex-1 min-w-0">
                    <p className={`text-sm font-medium ${config.text}`}>
                      {alert.title}
                    </p>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      {alert.description}
                    </p>
                    {alert.suggestedAction && (
                      <p className="text-xs text-foreground mt-1 font-medium">
                        Suggested: {alert.suggestedAction}
                      </p>
                    )}
                    <div className="flex items-center gap-2 mt-1.5">
                      {alert.gallery && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-muted text-muted-foreground">
                          {alert.gallery}
                        </span>
                      )}
                      <span className="text-[10px] text-muted-foreground">
                        <Clock className="w-2.5 h-2.5 inline mr-0.5" />
                        {new Date(alert.createdAt).toLocaleTimeString()}
                      </span>
                    </div>
                  </div>
                  <button
                    onClick={() => onAcknowledge(alert.id)}
                    className="shrink-0 p-1 rounded hover:bg-muted transition-colors"
                    title="Acknowledge"
                  >
                    <X className="w-3.5 h-3.5 text-muted-foreground" />
                  </button>
                </div>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>
    </div>
  );
}
