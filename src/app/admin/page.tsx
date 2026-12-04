"use client";

/**
 * Admin Dashboard — Overview page with KPIs and museum selector
 */

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useAdminContext } from "./layout";

interface OverviewData {
  museums: Array<{
    id: string;
    name: string;
    externalId: string;
    city: string;
    country?: string;
    objectCount: number;
    galleryCount: number;
    syncStatus: string;
  }>;
  museumCount: number;
  totalObjects: number;
  totalSessions: number;
  pendingApprovals: number;
  completionRate: number;
  revenue30d: { gross: number; net: number };
}

export default function AdminDashboard() {
  const { selectedMuseumId, setSelectedMuseum } = useAdminContext();
  const [data, setData] = useState<OverviewData | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchOverview = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ view: "overview" });
      if (selectedMuseumId) params.set("museumId", selectedMuseumId);
      const res = await fetch(`/api/admin/dashboard?${params}`);
      const json = await res.json();
      if (json.success) setData(json.overview);
    } catch (e) {
      console.error("Failed to fetch overview:", e);
    } finally {
      setLoading(false);
    }
  }, [selectedMuseumId]);

  useEffect(() => { fetchOverview(); }, [fetchOverview]);

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="h-8 w-48 animate-pulse rounded-lg bg-muted" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="h-28 animate-pulse rounded-xl bg-muted" />
          ))}
        </div>
      </div>
    );
  }

  const kpis = [
    {
      label: "Total Objects",
      value: data?.totalObjects.toLocaleString() || "0",
      icon: "M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z",
      color: "text-blue-600 bg-blue-50",
    },
    {
      label: "Tour Sessions",
      value: data?.totalSessions.toLocaleString() || "0",
      icon: "M15 19l-7-7 7-7",
      color: "text-green-600 bg-green-50",
    },
    {
      label: "Completion Rate",
      value: `${data?.completionRate || 0}%`,
      icon: "M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z",
      color: "text-amber-600 bg-amber-50",
    },
    {
      label: "Revenue (30d)",
      value: `$${(data?.revenue30d.net || 0).toFixed(2)}`,
      icon: "M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z",
      color: "text-purple-600 bg-purple-50",
    },
  ];

  return (
    <div className="space-y-8">
      {/* Page header */}
      <div>
        <h1 className="text-2xl font-bold text-foreground">Dashboard</h1>
        <p className="text-sm text-muted-foreground">
          Overview of your museum{(data?.museumCount || 0) > 1 ? "s" : ""} and visitor activity.
        </p>
      </div>

      {/* Museum selector (if multiple) */}
      {data && data.museums.length > 1 && (
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => setSelectedMuseum("", "All Museums")}
            className={`rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
              !selectedMuseumId
                ? "bg-primary text-primary-foreground"
                : "bg-muted text-muted-foreground hover:bg-muted/80"
            }`}
          >
            All Museums
          </button>
          {data.museums.map((m) => (
            <button
              key={m.id}
              onClick={() => setSelectedMuseum(m.id, m.name)}
              className={`rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
                selectedMuseumId === m.id
                  ? "bg-primary text-primary-foreground"
                  : "bg-muted text-muted-foreground hover:bg-muted/80"
              }`}
            >
              {m.name}
            </button>
          ))}
        </div>
      )}

      {/* KPI cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {kpis.map((kpi) => (
          <Card key={kpi.label} className="py-4">
            <CardContent className="flex items-center gap-4">
              <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${kpi.color}`}>
                <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d={kpi.icon} />
                </svg>
              </div>
              <div>
                <p className="text-2xl font-bold text-foreground">{kpi.value}</p>
                <p className="text-xs text-muted-foreground">{kpi.label}</p>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Pending approvals banner */}
      {(data?.pendingApprovals || 0) > 0 && (
        <Card className="border-amber-200 bg-amber-50/50 py-4">
          <CardContent className="flex items-center gap-3">
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-amber-100">
              <svg className="h-4 w-4 text-amber-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m9-.75a9 9 0 11-18 0 9 9 0 0118 0zm-9 3.75h.008v.008H12v-.008z" />
              </svg>
            </div>
            <div>
              <p className="text-sm font-medium text-amber-900">
                {data?.pendingApprovals} content approval{(data?.pendingApprovals || 0) > 1 ? "s" : ""} pending review
              </p>
              <Link href="/admin/content" className="text-xs text-amber-700 underline hover:text-amber-900">Review now</Link>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Museum list */}
      <div>
        <h2 className="mb-4 text-lg font-semibold text-foreground">Your Museums</h2>
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {data?.museums.map((museum) => (
            <Card key={museum.id} className="py-4 transition-shadow hover:shadow-md">
              <CardHeader className="pb-2">
                <div className="flex items-start justify-between">
                  <div>
                    <CardTitle className="text-base">{museum.name}</CardTitle>
                    <CardDescription>
                      {museum.city}{museum.country ? `, ${museum.country}` : ""}
                    </CardDescription>
                  </div>
                  <Badge
                    variant={museum.syncStatus === "synced" ? "default" : museum.syncStatus === "failed" ? "destructive" : "secondary"}
                  >
                    {museum.syncStatus}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent>
                <div className="flex gap-6 text-sm text-muted-foreground">
                  <span>{museum.objectCount.toLocaleString()} objects</span>
                  <span>{museum.galleryCount} galleries</span>
                  <span className="font-mono text-xs">{museum.externalId}</span>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </div>
  );
}
