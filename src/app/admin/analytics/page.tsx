"use client";

/**
 * Tour Analytics — Completion rates, popular stops, visitor trends
 */

import { useEffect, useState, useCallback } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useAdminContext } from "../layout";

interface AnalyticsData {
  period: number;
  totalTours: number;
  completedTours: number;
  activeTours: number;
  abandonedTours: number;
  completionRate: number;
  averageDurationMin: number;
  feedbackCount: number;
  popularStops: Array<{ title: string; count: number }>;
  dailyTrend: Array<{ date: string; count: number }>;
}

export default function AnalyticsPage() {
  const { selectedMuseumId } = useAdminContext();
  const [data, setData] = useState<AnalyticsData | null>(null);
  const [period, setPeriod] = useState(30);
  const [loading, setLoading] = useState(true);

  const fetchAnalytics = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ view: "analytics", period: String(period) });
      if (selectedMuseumId) params.set("museumId", selectedMuseumId);
      const res = await fetch(`/api/admin/dashboard?${params}`);
      const json = await res.json();
      if (json.success) setData(json.analytics);
    } catch (e) {
      console.error("Analytics fetch error:", e);
    } finally {
      setLoading(false);
    }
  }, [selectedMuseumId, period]);

  useEffect(() => { fetchAnalytics(); }, [fetchAnalytics]);

  const maxDailyCount = Math.max(...(data?.dailyTrend.map((d) => d.count) || [1]));

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Tour Analytics</h1>
          <p className="text-sm text-muted-foreground">Visitor engagement and tour performance data.</p>
        </div>
        <div className="flex gap-1 rounded-lg bg-muted p-1">
          {[7, 30, 90].map((p) => (
            <Button
              key={p}
              variant={period === p ? "default" : "ghost"}
              size="sm"
              onClick={() => setPeriod(p)}
            >
              {p}d
            </Button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[...Array(4)].map((_, i) => <div key={i} className="h-28 animate-pulse rounded-xl bg-muted" />)}
        </div>
      ) : data ? (
        <>
          {/* KPI row */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { label: "Total Tours", value: data.totalTours.toLocaleString(), sub: `${data.activeTours} active now` },
              { label: "Completion Rate", value: `${data.completionRate}%`, sub: `${data.completedTours} completed` },
              { label: "Avg Duration", value: `${data.averageDurationMin} min`, sub: "Completed tours" },
              { label: "Feedback", value: data.feedbackCount.toLocaleString(), sub: `${data.abandonedTours} abandoned` },
            ].map((kpi) => (
              <Card key={kpi.label} className="py-4">
                <CardContent>
                  <p className="text-2xl font-bold text-foreground">{kpi.value}</p>
                  <p className="text-xs font-medium text-muted-foreground">{kpi.label}</p>
                  <p className="mt-1 text-[10px] text-muted-foreground/70">{kpi.sub}</p>
                </CardContent>
              </Card>
            ))}
          </div>

          {/* Daily trend chart (bar chart) */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Daily Tours</CardTitle>
              <CardDescription>Tour sessions started per day</CardDescription>
            </CardHeader>
            <CardContent>
              {data.dailyTrend.length > 0 ? (
                <div className="flex h-48 items-end gap-1">
                  {data.dailyTrend.map((day) => {
                    const height = maxDailyCount > 0 ? (day.count / maxDailyCount) * 100 : 0;
                    return (
                      <div key={day.date} className="group relative flex-1 min-w-0">
                        <div
                          className="w-full rounded-t bg-primary/80 transition-colors group-hover:bg-primary"
                          style={{ height: `${Math.max(2, height)}%` }}
                        />
                        <div className="absolute -top-8 left-1/2 -translate-x-1/2 hidden rounded bg-foreground px-2 py-1 text-[10px] text-background group-hover:block whitespace-nowrap">
                          {day.date}: {day.count}
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="py-8 text-center text-sm text-muted-foreground">No data for this period.</p>
              )}
            </CardContent>
          </Card>

          {/* Popular stops */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Popular Stops</CardTitle>
              <CardDescription>Most frequently included tour stops</CardDescription>
            </CardHeader>
            <CardContent>
              {data.popularStops.length > 0 ? (
                <div className="space-y-3">
                  {data.popularStops.slice(0, 15).map((stop, i) => {
                    const maxCount = data.popularStops[0]?.count || 1;
                    const width = (stop.count / maxCount) * 100;
                    return (
                      <div key={`${stop.title}-${i}`} className="flex items-center gap-3">
                        <span className="w-5 text-right text-xs font-medium text-muted-foreground">{i + 1}</span>
                        <div className="flex-1">
                          <div className="flex items-baseline justify-between gap-2">
                            <p className="truncate text-sm font-medium text-foreground">{stop.title}</p>
                            <span className="shrink-0 text-xs text-muted-foreground">{stop.count}</span>
                          </div>
                          <div className="mt-1 h-1.5 rounded-full bg-muted">
                            <div
                              className="h-full rounded-full bg-primary/60"
                              style={{ width: `${width}%` }}
                            />
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="py-8 text-center text-sm text-muted-foreground">No stop data yet.</p>
              )}
            </CardContent>
          </Card>
        </>
      ) : null}
    </div>
  );
}
