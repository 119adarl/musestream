"use client";

/**
 * Revenue Dashboard — Revenue tracking and split display for paid tours
 */

import { useEffect, useState, useCallback } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useAdminContext } from "../layout";

interface RevenueData {
  period: number;
  totals: { gross: number; net: number; fees: number; transactions: number };
  byType: Array<{ type: string; gross: number; net: number; count: number }>;
  dailyTrend: Array<{ date: string; net: number; count: number }>;
  recentTransactions: Array<{
    id: string;
    transactionType: string;
    grossAmount: number;
    platformFee: number;
    netAmount: number;
    currency: string;
    status: string;
    createdAt: string;
  }>;
}

const TYPE_LABELS: Record<string, string> = {
  tour_purchase: "Tour Purchase",
  tip: "Tip",
  subscription: "Subscription",
  refund: "Refund",
};

export default function RevenuePage() {
  const { selectedMuseumId } = useAdminContext();
  const [data, setData] = useState<RevenueData | null>(null);
  const [period, setPeriod] = useState(30);
  const [loading, setLoading] = useState(true);

  const fetchRevenue = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ view: "revenue", period: String(period) });
      if (selectedMuseumId) params.set("museumId", selectedMuseumId);
      const res = await fetch(`/api/admin/dashboard?${params}`);
      const json = await res.json();
      if (json.success) setData(json.revenue);
    } catch (e) { console.error(e); }
    finally { setLoading(false); }
  }, [selectedMuseumId, period]);

  useEffect(() => { fetchRevenue(); }, [fetchRevenue]);

  const maxDailyNet = Math.max(...(data?.dailyTrend.map((d) => d.net) || [1]));

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Revenue</h1>
          <p className="text-sm text-muted-foreground">Track earnings from paid tours and tips.</p>
        </div>
        <div className="flex gap-1 rounded-lg bg-muted p-1">
          {[7, 30, 90].map((p) => (
            <Button key={p} variant={period === p ? "default" : "ghost"} size="sm" onClick={() => setPeriod(p)}>
              {p}d
            </Button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          {[...Array(3)].map((_, i) => <div key={i} className="h-28 animate-pulse rounded-xl bg-muted" />)}
        </div>
      ) : data ? (
        <>
          {/* Revenue KPIs */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <Card className="py-4">
              <CardContent>
                <p className="text-2xl font-bold text-foreground">${data.totals.gross.toFixed(2)}</p>
                <p className="text-xs text-muted-foreground">Gross Revenue</p>
                <p className="mt-1 text-[10px] text-muted-foreground/70">{data.totals.transactions} transactions</p>
              </CardContent>
            </Card>
            <Card className="py-4 border-green-200">
              <CardContent>
                <p className="text-2xl font-bold text-green-700">${data.totals.net.toFixed(2)}</p>
                <p className="text-xs text-muted-foreground">Your Earnings (Net)</p>
                <p className="mt-1 text-[10px] text-muted-foreground/70">After platform fees</p>
              </CardContent>
            </Card>
            <Card className="py-4">
              <CardContent>
                <p className="text-2xl font-bold text-foreground">${data.totals.fees.toFixed(2)}</p>
                <p className="text-xs text-muted-foreground">Platform Fees</p>
                <p className="mt-1 text-[10px] text-muted-foreground/70">
                  {data.totals.gross > 0
                    ? `${Math.round((data.totals.fees / data.totals.gross) * 100)}% of gross`
                    : "—"}
                </p>
              </CardContent>
            </Card>
          </div>

          {/* Revenue by type */}
          {data.byType.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Revenue by Type</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {data.byType.map((item) => (
                    <div key={item.type} className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <Badge variant="outline">{TYPE_LABELS[item.type] || item.type}</Badge>
                        <span className="text-xs text-muted-foreground">{item.count} transactions</span>
                      </div>
                      <div className="text-right">
                        <p className="text-sm font-semibold text-foreground">${item.net.toFixed(2)}</p>
                        <p className="text-[10px] text-muted-foreground">${item.gross.toFixed(2)} gross</p>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          {/* Daily revenue trend */}
          {data.dailyTrend.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Daily Revenue</CardTitle>
                <CardDescription>Net earnings per day</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="flex h-48 items-end gap-1">
                  {data.dailyTrend.map((day) => {
                    const height = maxDailyNet > 0 ? (day.net / maxDailyNet) * 100 : 0;
                    return (
                      <div key={day.date} className="group relative flex-1 min-w-0">
                        <div
                          className="w-full rounded-t bg-green-500/70 transition-colors group-hover:bg-green-500"
                          style={{ height: `${Math.max(2, height)}%` }}
                        />
                        <div className="absolute -top-8 left-1/2 -translate-x-1/2 hidden rounded bg-foreground px-2 py-1 text-[10px] text-background group-hover:block whitespace-nowrap">
                          {day.date}: ${day.net.toFixed(2)}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </CardContent>
            </Card>
          )}

          {/* Recent transactions */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Recent Transactions</CardTitle>
            </CardHeader>
            <CardContent>
              {data.recentTransactions.length > 0 ? (
                <div className="overflow-hidden rounded-lg border">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b bg-muted/30">
                        <th className="px-3 py-2 text-left font-medium text-muted-foreground">Type</th>
                        <th className="px-3 py-2 text-left font-medium text-muted-foreground">Date</th>
                        <th className="px-3 py-2 text-right font-medium text-muted-foreground">Gross</th>
                        <th className="px-3 py-2 text-right font-medium text-muted-foreground">Fee</th>
                        <th className="px-3 py-2 text-right font-medium text-muted-foreground">Net</th>
                        <th className="px-3 py-2 text-right font-medium text-muted-foreground">Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.recentTransactions.map((tx) => (
                        <tr key={tx.id} className="border-b last:border-0">
                          <td className="px-3 py-2">
                            <Badge variant="outline" className="text-[10px]">
                              {TYPE_LABELS[tx.transactionType] || tx.transactionType}
                            </Badge>
                          </td>
                          <td className="px-3 py-2 text-muted-foreground">
                            {new Date(tx.createdAt).toLocaleDateString()}
                          </td>
                          <td className="px-3 py-2 text-right font-mono">${tx.grossAmount.toFixed(2)}</td>
                          <td className="px-3 py-2 text-right font-mono text-muted-foreground">-${tx.platformFee.toFixed(2)}</td>
                          <td className="px-3 py-2 text-right font-mono font-semibold text-green-700">${tx.netAmount.toFixed(2)}</td>
                          <td className="px-3 py-2 text-right">
                            <Badge variant={tx.status === "completed" ? "default" : tx.status === "refunded" ? "destructive" : "secondary"}>
                              {tx.status}
                            </Badge>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="py-8 text-center text-sm text-muted-foreground">No transactions yet.</p>
              )}
            </CardContent>
          </Card>
        </>
      ) : null}
    </div>
  );
}
