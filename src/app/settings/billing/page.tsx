"use client";

/**
 * =============================================================================
 * BILLING SETTINGS PAGE — /settings/billing
 * =============================================================================
 *
 * Displays:
 *   - Current plan and usage meter
 *   - Pricing comparison cards
 *   - Invoice history
 *   - Payment methods via Stripe Portal
 *   - Cancel/reactivate subscription
 */

import { useState, useEffect } from "react";
import { useSubscription } from "@/hooks/use-subscription";

// =============================================================================
// COMPONENT
// =============================================================================

export default function BillingPage() {
  const {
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
    changePlan,
    cancel,
    reactivate,
    loadInvoices,
  } = useSubscription();

  const [showCancelDialog, setShowCancelDialog] = useState(false);
  const [cancelImmediate, setCancelImmediate] = useState(false);
  const [cancelReason, setCancelReason] = useState("");
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");

  // Load invoices on mount
  useEffect(() => { loadInvoices(); }, [loadInvoices]);

  const showMessage = (msg: string, type: "success" | "error") => {
    if (type === "success") { setSuccessMessage(msg); setErrorMessage(""); }
    else { setErrorMessage(msg); setSuccessMessage(""); }
    setTimeout(() => { setSuccessMessage(""); setErrorMessage(""); }, 5000);
  };

  const handleCheckout = async (planId: string) => {
    setActionLoading(planId);
    try {
      await checkout(planId as "plus" | "pro");
    } catch (e) {
      showMessage(e instanceof Error ? e.message : "Checkout failed", "error");
    } finally {
      setActionLoading(null);
    }
  };

  const handleChangePlan = async (planId: string) => {
    setActionLoading(planId);
    try {
      const result = await changePlan(planId as "free" | "plus" | "pro");
      showMessage(
        result.effective === "immediate"
          ? "Plan upgraded! Changes are effective immediately."
          : "Plan change scheduled for the end of your billing period.",
        "success"
      );
    } catch (e) {
      showMessage(e instanceof Error ? e.message : "Plan change failed", "error");
    } finally {
      setActionLoading(null);
    }
  };

  const handleCancel = async () => {
    setActionLoading("cancel");
    try {
      await cancel(cancelImmediate, cancelReason);
      showMessage(
        cancelImmediate
          ? "Subscription canceled."
          : "Subscription will cancel at the end of your billing period.",
        "success"
      );
      setShowCancelDialog(false);
    } catch (e) {
      showMessage(e instanceof Error ? e.message : "Cancellation failed", "error");
    } finally {
      setActionLoading(null);
    }
  };

  const handleReactivate = async () => {
    setActionLoading("reactivate");
    try {
      await reactivate();
      showMessage("Subscription reactivated!", "success");
    } catch (e) {
      showMessage(e instanceof Error ? e.message : "Reactivation failed", "error");
    } finally {
      setActionLoading(null);
    }
  };

  // ── Loading state ──────────────────────────────────────────────────
  if (isLoading) {
    return (
      <div className="max-w-4xl mx-auto p-6">
        <div className="animate-pulse space-y-6">
          <div className="h-8 bg-neutral-200 rounded w-48" />
          <div className="h-32 bg-neutral-200 rounded" />
          <div className="grid grid-cols-3 gap-4">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-64 bg-neutral-200 rounded" />
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto p-6 space-y-8">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-neutral-900">Billing & Subscription</h1>
        <p className="text-neutral-600 mt-1">
          Manage your plan, usage, and payment methods.
        </p>
      </div>

      {/* Status messages */}
      {successMessage && (
        <div className="p-4 bg-green-50 border border-green-200 rounded-lg text-green-700">
          {successMessage}
        </div>
      )}
      {errorMessage && (
        <div className="p-4 bg-red-50 border border-red-200 rounded-lg text-red-700">
          {errorMessage}
        </div>
      )}

      {/* ── Current Plan & Usage ────────────────────────────────────── */}
      <div className="bg-white border border-neutral-200 rounded-xl p-6">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-lg font-semibold text-neutral-900">
              Current Plan: {subscription?.planName || "Free"}
            </h2>
            {subscription?.cancelAtPeriodEnd && (
              <span className="inline-block mt-1 px-2 py-0.5 text-xs font-medium bg-amber-100 text-amber-700 rounded-full">
                Cancels {new Date(subscription.currentPeriodEnd).toLocaleDateString()}
              </span>
            )}
            {subscription?.status === "past_due" && (
              <span className="inline-block mt-1 px-2 py-0.5 text-xs font-medium bg-red-100 text-red-700 rounded-full">
                Payment past due
              </span>
            )}
          </div>
          <div className="flex gap-2">
            {isPaid && (
              <button
                onClick={() => openPortal()}
                className="px-4 py-2 text-sm bg-neutral-100 hover:bg-neutral-200 rounded-lg transition-colors"
              >
                Manage Payment Methods
              </button>
            )}
          </div>
        </div>

        {/* Usage meter */}
        {usage && (
          <div className="mt-4">
            <div className="flex justify-between text-sm mb-2">
              <span className="text-neutral-600">
                Tours used this period
              </span>
              <span className="font-medium text-neutral-900">
                {usage.toursUsed} / {usage.tourLimit === -1 ? "∞" : usage.tourLimit}
              </span>
            </div>
            {usage.tourLimit !== -1 && (
              <div className="w-full bg-neutral-100 rounded-full h-3 overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-500 ${
                    usage.usagePercent >= 90
                      ? "bg-red-500"
                      : usage.usagePercent >= 70
                        ? "bg-amber-500"
                        : "bg-emerald-500"
                  }`}
                  style={{ width: `${Math.min(usage.usagePercent, 100)}%` }}
                />
              </div>
            )}
            {usage.tourLimit === -1 && (
              <div className="w-full bg-emerald-100 rounded-full h-3">
                <div className="h-full bg-emerald-500 rounded-full w-full opacity-30" />
              </div>
            )}
            <p className="text-xs text-neutral-500 mt-2">
              {usage.tourLimit === -1
                ? "Unlimited tours with your Pro plan"
                : usage.toursRemaining === 0
                  ? "No tours remaining — upgrade for more"
                  : `${usage.toursRemaining} tour${usage.toursRemaining === 1 ? "" : "s"} remaining`}
              {" · "}
              Resets {new Date(usage.cycleEnd).toLocaleDateString()}
            </p>
          </div>
        )}

        {/* Cancel / Reactivate */}
        {isPaid && !subscription?.cancelAtPeriodEnd && (
          <div className="mt-6 pt-4 border-t border-neutral-100">
            <button
              onClick={() => setShowCancelDialog(true)}
              className="text-sm text-red-600 hover:text-red-700"
            >
              Cancel subscription
            </button>
          </div>
        )}
        {subscription?.cancelAtPeriodEnd && (
          <div className="mt-6 pt-4 border-t border-neutral-100 flex items-center justify-between">
            <p className="text-sm text-neutral-600">
              Your subscription will end on{" "}
              {new Date(subscription.currentPeriodEnd).toLocaleDateString()}.
            </p>
            <button
              onClick={handleReactivate}
              disabled={actionLoading === "reactivate"}
              className="px-4 py-2 text-sm bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 transition-colors disabled:opacity-50"
            >
              {actionLoading === "reactivate" ? "Reactivating..." : "Keep Subscription"}
            </button>
          </div>
        )}
      </div>

      {/* ── Pricing Plans ───────────────────────────────────────────── */}
      <div>
        <h2 className="text-lg font-semibold text-neutral-900 mb-4">Plans</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {plans.map((plan) => {
            const isCurrent = plan.id === currentPlanId;
            const isDowngrade = ["pro"].includes(currentPlanId) && plan.id === "plus"
              || ["pro", "plus"].includes(currentPlanId) && plan.id === "free";

            return (
              <div
                key={plan.id}
                className={`relative border rounded-xl p-6 ${
                  plan.popular
                    ? "border-blue-300 bg-blue-50/30 shadow-sm"
                    : "border-neutral-200 bg-white"
                } ${isCurrent ? "ring-2 ring-emerald-400" : ""}`}
              >
                {plan.popular && (
                  <span className="absolute -top-3 left-1/2 -translate-x-1/2 px-3 py-0.5 text-xs font-semibold bg-blue-600 text-white rounded-full">
                    Most Popular
                  </span>
                )}
                {isCurrent && (
                  <span className="absolute -top-3 right-4 px-3 py-0.5 text-xs font-semibold bg-emerald-600 text-white rounded-full">
                    Current
                  </span>
                )}

                <h3 className="text-xl font-bold text-neutral-900">{plan.name}</h3>
                <p className="text-sm text-neutral-500 mt-1">{plan.description}</p>

                <div className="mt-4">
                  <span className="text-3xl font-bold text-neutral-900">
                    {plan.priceDisplay}
                  </span>
                  {plan.priceMonthly > 0 && (
                    <span className="text-neutral-500">/month</span>
                  )}
                </div>

                <p className="text-sm font-medium text-neutral-700 mt-2">
                  {plan.tourLimitDisplay}
                </p>

                <ul className="mt-4 space-y-2">
                  {plan.features.map((feature, i) => (
                    <li key={i} className="flex items-start gap-2 text-sm text-neutral-600">
                      <span className="text-emerald-500 mt-0.5 shrink-0">✓</span>
                      {feature}
                    </li>
                  ))}
                </ul>

                <div className="mt-6">
                  {isCurrent ? (
                    <button
                      disabled
                      className="w-full py-2 px-4 text-sm font-medium bg-neutral-100 text-neutral-400 rounded-lg cursor-not-allowed"
                    >
                      Current Plan
                    </button>
                  ) : plan.id === "free" && isPaid ? (
                    <button
                      onClick={() => handleChangePlan("free")}
                      disabled={actionLoading === "free"}
                      className="w-full py-2 px-4 text-sm font-medium border border-neutral-300 text-neutral-700 rounded-lg hover:bg-neutral-50 transition-colors disabled:opacity-50"
                    >
                      {actionLoading === "free" ? "Processing..." : "Downgrade to Free"}
                    </button>
                  ) : isPaid && !isDowngrade ? (
                    <button
                      onClick={() => handleChangePlan(plan.id)}
                      disabled={actionLoading === plan.id}
                      className="w-full py-2 px-4 text-sm font-medium bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50"
                    >
                      {actionLoading === plan.id ? "Processing..." : "Upgrade"}
                    </button>
                  ) : isPaid && isDowngrade ? (
                    <button
                      onClick={() => handleChangePlan(plan.id)}
                      disabled={actionLoading === plan.id}
                      className="w-full py-2 px-4 text-sm font-medium border border-neutral-300 text-neutral-700 rounded-lg hover:bg-neutral-50 transition-colors disabled:opacity-50"
                    >
                      {actionLoading === plan.id ? "Processing..." : "Downgrade"}
                    </button>
                  ) : (
                    <button
                      onClick={() => handleCheckout(plan.id)}
                      disabled={actionLoading === plan.id}
                      className={`w-full py-2 px-4 text-sm font-medium rounded-lg transition-colors disabled:opacity-50 ${
                        plan.popular
                          ? "bg-blue-600 text-white hover:bg-blue-700"
                          : "bg-neutral-900 text-white hover:bg-neutral-800"
                      }`}
                    >
                      {actionLoading === plan.id ? "Redirecting..." : "Subscribe"}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* ── Invoices ────────────────────────────────────────────────── */}
      {invoices.length > 0 && (
        <div>
          <h2 className="text-lg font-semibold text-neutral-900 mb-4">Invoices</h2>
          <div className="bg-white border border-neutral-200 rounded-xl overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-neutral-50 text-left">
                  <th className="px-4 py-3 font-medium text-neutral-600">Date</th>
                  <th className="px-4 py-3 font-medium text-neutral-600">Invoice</th>
                  <th className="px-4 py-3 font-medium text-neutral-600">Amount</th>
                  <th className="px-4 py-3 font-medium text-neutral-600">Status</th>
                  <th className="px-4 py-3 font-medium text-neutral-600" />
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {invoices.map((inv) => (
                  <tr key={inv.id} className="hover:bg-neutral-50">
                    <td className="px-4 py-3 text-neutral-700">
                      {new Date(inv.created).toLocaleDateString()}
                    </td>
                    <td className="px-4 py-3 text-neutral-700 font-mono text-xs">
                      {inv.number || inv.id}
                    </td>
                    <td className="px-4 py-3 text-neutral-900 font-medium">
                      ${(inv.amountPaid / 100).toFixed(2)}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`px-2 py-0.5 text-xs font-medium rounded-full ${
                          inv.status === "paid"
                            ? "bg-emerald-100 text-emerald-700"
                            : inv.status === "open"
                              ? "bg-amber-100 text-amber-700"
                              : "bg-neutral-100 text-neutral-600"
                        }`}
                      >
                        {inv.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      {inv.pdfUrl && (
                        <a
                          href={inv.pdfUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-blue-600 hover:text-blue-700 text-xs"
                        >
                          PDF
                        </a>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ── Cancel Dialog ───────────────────────────────────────────── */}
      {showCancelDialog && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
          <div className="bg-white rounded-xl p-6 max-w-md w-full mx-4 shadow-xl">
            <h3 className="text-lg font-semibold text-neutral-900">Cancel Subscription</h3>
            <p className="text-sm text-neutral-600 mt-2">
              Are you sure? You&apos;ll lose access to your plan features.
            </p>

            <div className="mt-4 space-y-3">
              <label className="flex items-center gap-3 p-3 border rounded-lg cursor-pointer hover:bg-neutral-50">
                <input
                  type="radio"
                  name="cancelTiming"
                  checked={!cancelImmediate}
                  onChange={() => setCancelImmediate(false)}
                  className="text-blue-600"
                />
                <div>
                  <p className="text-sm font-medium text-neutral-900">Cancel at end of period</p>
                  <p className="text-xs text-neutral-500">
                    Keep access until {subscription?.currentPeriodEnd
                      ? new Date(subscription.currentPeriodEnd).toLocaleDateString()
                      : "end of period"}
                  </p>
                </div>
              </label>

              <label className="flex items-center gap-3 p-3 border rounded-lg cursor-pointer hover:bg-neutral-50">
                <input
                  type="radio"
                  name="cancelTiming"
                  checked={cancelImmediate}
                  onChange={() => setCancelImmediate(true)}
                  className="text-blue-600"
                />
                <div>
                  <p className="text-sm font-medium text-neutral-900">Cancel immediately</p>
                  <p className="text-xs text-neutral-500">
                    Lose access right now (no refund for remaining period)
                  </p>
                </div>
              </label>
            </div>

            <textarea
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
              placeholder="Optional: tell us why you're leaving..."
              className="mt-4 w-full p-3 border rounded-lg text-sm resize-none h-20 focus:outline-none focus:ring-2 focus:ring-blue-400"
            />

            <div className="mt-4 flex gap-3 justify-end">
              <button
                onClick={() => setShowCancelDialog(false)}
                className="px-4 py-2 text-sm text-neutral-700 hover:bg-neutral-100 rounded-lg"
              >
                Keep Subscription
              </button>
              <button
                onClick={handleCancel}
                disabled={actionLoading === "cancel"}
                className="px-4 py-2 text-sm bg-red-600 text-white rounded-lg hover:bg-red-700 disabled:opacity-50"
              >
                {actionLoading === "cancel" ? "Canceling..." : "Confirm Cancellation"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
