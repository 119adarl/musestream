"use client";

/**
 * =============================================================================
 * ADMIN REFUND MANAGEMENT — /admin/refunds
 * =============================================================================
 *
 * Customer service UI for processing partial and full refunds.
 * Restricted to super_admin role.
 */

import { useState } from "react";

// =============================================================================
// TYPES
// =============================================================================

interface RefundResult {
  refundId: string;
  amount: number;
  status: string;
}

// =============================================================================
// COMPONENT
// =============================================================================

export default function RefundsPage() {
  const [paymentIntentId, setPaymentIntentId] = useState("");
  const [refundType, setRefundType] = useState<"full" | "partial">("full");
  const [partialAmount, setPartialAmount] = useState("");
  const [reason, setReason] = useState<"requested_by_customer" | "duplicate" | "fraudulent">(
    "requested_by_customer"
  );
  const [adminNote, setAdminNote] = useState("");
  const [isProcessing, setIsProcessing] = useState(false);
  const [result, setResult] = useState<RefundResult | null>(null);
  const [error, setError] = useState("");

  const handleRefund = async () => {
    if (!paymentIntentId.trim()) {
      setError("Payment Intent ID is required");
      return;
    }
    if (refundType === "partial" && (!partialAmount || Number(partialAmount) <= 0)) {
      setError("Enter a valid refund amount");
      return;
    }

    setIsProcessing(true);
    setError("");
    setResult(null);

    try {
      const body: Record<string, unknown> = {
        action: "refund",
        paymentIntentId: paymentIntentId.trim(),
        reason,
        adminNote,
      };

      if (refundType === "partial") {
        body.amount = Math.round(Number(partialAmount) * 100); // Convert dollars to cents
      }

      const res = await fetch("/api/billing", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });

      const data = await res.json();
      if (!data.success) throw new Error(data.error || "Refund failed");

      setResult(data.refund);
      setPaymentIntentId("");
      setPartialAmount("");
      setAdminNote("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Refund failed");
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto p-6 space-y-8">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-neutral-900">Process Refund</h1>
        <p className="text-neutral-600 mt-1">
          Issue full or partial refunds for Stripe payments. All refunds are logged.
        </p>
      </div>

      {/* Refund Form */}
      <div className="bg-white border border-neutral-200 rounded-xl p-6 space-y-5">
        {/* Payment Intent ID */}
        <div>
          <label className="block text-sm font-medium text-neutral-700 mb-1">
            Payment Intent ID
          </label>
          <input
            type="text"
            value={paymentIntentId}
            onChange={(e) => setPaymentIntentId(e.target.value)}
            placeholder="pi_3Nxxxxxxxxxxxxxxxxx"
            className="w-full px-4 py-2 border border-neutral-300 rounded-lg text-sm font-mono focus:outline-none focus:ring-2 focus:ring-blue-400"
          />
          <p className="text-xs text-neutral-500 mt-1">
            Find this in the Stripe Dashboard under Payments → Payment details
          </p>
        </div>

        {/* Refund Type */}
        <div>
          <label className="block text-sm font-medium text-neutral-700 mb-2">
            Refund Type
          </label>
          <div className="flex gap-4">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="radio"
                name="refundType"
                checked={refundType === "full"}
                onChange={() => setRefundType("full")}
                className="text-blue-600"
              />
              <span className="text-sm text-neutral-700">Full refund</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="radio"
                name="refundType"
                checked={refundType === "partial"}
                onChange={() => setRefundType("partial")}
                className="text-blue-600"
              />
              <span className="text-sm text-neutral-700">Partial refund</span>
            </label>
          </div>
        </div>

        {/* Partial Amount */}
        {refundType === "partial" && (
          <div>
            <label className="block text-sm font-medium text-neutral-700 mb-1">
              Amount (USD)
            </label>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-500">$</span>
              <input
                type="number"
                value={partialAmount}
                onChange={(e) => setPartialAmount(e.target.value)}
                placeholder="0.00"
                step="0.01"
                min="0.01"
                className="w-full pl-7 pr-4 py-2 border border-neutral-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-400"
              />
            </div>
          </div>
        )}

        {/* Reason */}
        <div>
          <label className="block text-sm font-medium text-neutral-700 mb-1">
            Reason
          </label>
          <select
            value={reason}
            onChange={(e) => setReason(e.target.value as typeof reason)}
            className="w-full px-4 py-2 border border-neutral-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-400"
          >
            <option value="requested_by_customer">Requested by customer</option>
            <option value="duplicate">Duplicate payment</option>
            <option value="fraudulent">Fraudulent</option>
          </select>
        </div>

        {/* Admin Note */}
        <div>
          <label className="block text-sm font-medium text-neutral-700 mb-1">
            Internal Note
          </label>
          <textarea
            value={adminNote}
            onChange={(e) => setAdminNote(e.target.value)}
            placeholder="Why is this refund being issued? (internal only)"
            className="w-full px-4 py-2 border border-neutral-300 rounded-lg text-sm resize-none h-20 focus:outline-none focus:ring-2 focus:ring-blue-400"
          />
        </div>

        {/* Error */}
        {error && (
          <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm">
            {error}
          </div>
        )}

        {/* Success */}
        {result && (
          <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-emerald-700 text-sm">
            Refund processed! ID: <code className="font-mono">{result.refundId}</code>
            {" · "}Amount: ${(result.amount / 100).toFixed(2)}
            {" · "}Status: {result.status}
          </div>
        )}

        {/* Submit */}
        <button
          onClick={handleRefund}
          disabled={isProcessing || !paymentIntentId.trim()}
          className="w-full py-3 px-4 text-sm font-medium bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {isProcessing ? "Processing Refund..." : "Issue Refund"}
        </button>
      </div>

      {/* Guidelines */}
      <div className="bg-amber-50 border border-amber-200 rounded-xl p-5">
        <h3 className="text-sm font-semibold text-amber-800 mb-2">Refund Guidelines</h3>
        <ul className="text-xs text-amber-700 space-y-1.5">
          <li>• Full refunds are returned to the original payment method within 5-10 business days.</li>
          <li>• Partial refunds can be issued for any amount up to the original charge.</li>
          <li>• Refunds on subscriptions do not automatically cancel the subscription — cancel separately if needed.</li>
          <li>• All refund actions are logged with admin ID and timestamp.</li>
          <li>• Card data is never stored on our servers (PCI DSS Level 1 compliant via Stripe).</li>
        </ul>
      </div>
    </div>
  );
}
