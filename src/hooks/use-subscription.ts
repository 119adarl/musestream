"use client";

/**
 * =============================================================================
 * useSubscription — Client-side subscription & billing hook
 * =============================================================================
 *
 * Provides:
 *   - Current plan and subscription status
 *   - Tour usage tracking (used / remaining / limit)
 *   - Checkout, upgrade, downgrade, cancel actions
 *   - Invoice and payment method management
 */

import { useState, useEffect, useCallback } from "react";
import type { PlanId } from "@/lib/billing/plans";

// =============================================================================
// TYPES
// =============================================================================

interface PlanInfo {
  id: PlanId;
  name: string;
  description: string;
  priceDisplay: string;
  priceMonthly: number;
  tourLimit: number;
  tourLimitDisplay: string;
  features: string[];
  popular?: boolean;
}

interface SubscriptionInfo {
  planId: PlanId;
  planName: string;
  status: string;
  tourLimit: number;
  priceMonthly: number;
  currentPeriodStart: string;
  currentPeriodEnd: string;
  cancelAtPeriodEnd: boolean;
  canceledAt: string | null;
  trialEnd: string | null;
}

interface UsageInfo {
  toursUsed: number;
  tourLimit: number;
  planId: PlanId;
  limitReached: boolean;
  toursRemaining: number;
  cycleEnd: string;
  usagePercent: number;
}

interface Invoice {
  id: string;
  number: string | null;
  amountDue: number;
  amountPaid: number;
  status: string | null;
  created: string;
  pdfUrl: string | null;
  hostedUrl: string | null;
}

export interface UseSubscriptionReturn {
  /** Whether data is loading */
  isLoading: boolean;

  /** Current subscription (null = free plan) */
  subscription: SubscriptionInfo | null;

  /** Usage in current billing cycle */
  usage: UsageInfo | null;

  /** Available plans */
  plans: PlanInfo[];

  /** Current plan ID */
  currentPlanId: PlanId;

  /** Whether user is on paid plan */
  isPaid: boolean;

  /** Whether tour limit has been reached */
  isLimitReached: boolean;

  /** Invoices (loaded separately) */
  invoices: Invoice[];

  // ── Actions ─────────────────────────────────────────────────────
  /** Start checkout for a plan */
  checkout: (planId: PlanId) => Promise<void>;
  /** Open Stripe customer portal */
  openPortal: () => Promise<void>;
  /** Change to a different plan */
  changePlan: (planId: PlanId) => Promise<{ effective: string }>;
  /** Cancel subscription */
  cancel: (immediate?: boolean, reason?: string) => Promise<void>;
  /** Reactivate pending cancellation */
  reactivate: () => Promise<void>;
  /** Load invoices */
  loadInvoices: () => Promise<void>;
  /** Refresh subscription data */
  refresh: () => Promise<void>;
}

// =============================================================================
// HOOK
// =============================================================================

export function useSubscription(): UseSubscriptionReturn {
  const [isLoading, setIsLoading] = useState(true);
  const [subscription, setSubscription] = useState<SubscriptionInfo | null>(null);
  const [usage, setUsage] = useState<UsageInfo | null>(null);
  const [plans, setPlans] = useState<PlanInfo[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);

  const fetchStatus = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await fetch("/api/billing?view=status");
      const data = await res.json();
      if (data.success) {
        setSubscription(data.subscription);
        setUsage(data.usage);
        setPlans(data.plans);
      }
    } catch (e) {
      console.error("Failed to fetch billing status:", e);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => { fetchStatus(); }, [fetchStatus]);

  const currentPlanId: PlanId = subscription?.planId as PlanId || usage?.planId || "free";
  const isPaid = currentPlanId !== "free" && subscription?.status === "active";
  const isLimitReached = usage?.limitReached ?? false;

  // ── Actions ──────────────────────────────────────────────────────────

  const checkout = useCallback(async (planId: PlanId) => {
    const res = await fetch("/api/billing", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "checkout", planId }),
    });
    const data = await res.json();
    if (data.url) {
      window.location.href = data.url;
    } else {
      throw new Error(data.error || "Failed to start checkout");
    }
  }, []);

  const openPortal = useCallback(async () => {
    const res = await fetch("/api/billing", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "portal" }),
    });
    const data = await res.json();
    if (data.url) {
      window.location.href = data.url;
    }
  }, []);

  const changePlanAction = useCallback(async (planId: PlanId) => {
    const res = await fetch("/api/billing", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "change-plan", planId }),
    });
    const data = await res.json();
    if (!data.success) throw new Error(data.error);
    await fetchStatus();
    return { effective: data.effective };
  }, [fetchStatus]);

  const cancel = useCallback(async (immediate = false, reason?: string) => {
    const res = await fetch("/api/billing", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "cancel", immediate, reason }),
    });
    const data = await res.json();
    if (!data.success) throw new Error(data.error);
    await fetchStatus();
  }, [fetchStatus]);

  const reactivate = useCallback(async () => {
    const res = await fetch("/api/billing", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "reactivate" }),
    });
    const data = await res.json();
    if (!data.success) throw new Error(data.error);
    await fetchStatus();
  }, [fetchStatus]);

  const loadInvoices = useCallback(async () => {
    const res = await fetch("/api/billing?view=invoices");
    const data = await res.json();
    if (data.success) setInvoices(data.invoices);
  }, []);

  return {
    isLoading,
    subscription,
    usage,
    plans,
    currentPlanId,
    isPaid,
    isLimitReached,
    invoices,
    checkout,
    openPortal,
    changePlan: changePlanAction,
    cancel,
    reactivate,
    loadInvoices,
    refresh: fetchStatus,
  };
}
