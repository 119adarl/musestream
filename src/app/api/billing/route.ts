/**
 * =============================================================================
 * BILLING API — Subscription management endpoints
 * =============================================================================
 *
 * GET  /api/billing                     → Current subscription + usage status
 * POST /api/billing { action: ... }     → Checkout, change plan, cancel, etc.
 */

import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import {
  createCheckoutSession,
  createPortalSession,
  changePlan,
  cancelSubscription,
  reactivateSubscription,
  listInvoices,
  listPaymentMethods,
  removePaymentMethod,
  issueRefund,
  getUsageStatus,
  PLAN_LIST,
} from "@/lib/billing";
import type { PlanId } from "@/lib/billing";
import { prisma } from "@/lib/db";
import { can } from "@/lib/auth/rbac";
import type { UserRole } from "@/lib/auth/rbac";

// =============================================================================
// GET — Current subscription + usage
// =============================================================================

export async function GET(request: NextRequest): Promise<NextResponse> {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const view = searchParams.get("view") || "status";

  try {
    switch (view) {
      case "status": {
        const [subscription, usage] = await Promise.all([
          prisma.subscription.findUnique({
            where: { userId: session.user.id },
          }),
          getUsageStatus(session.user.id),
        ]);

        return NextResponse.json({
          success: true,
          subscription: subscription
            ? {
                planId: subscription.planId,
                planName: subscription.planName,
                status: subscription.status,
                tourLimit: subscription.tourLimit,
                priceMonthly: subscription.priceMonthly,
                currentPeriodStart: subscription.currentPeriodStart,
                currentPeriodEnd: subscription.currentPeriodEnd,
                cancelAtPeriodEnd: subscription.cancelAtPeriodEnd,
                canceledAt: subscription.canceledAt,
                trialEnd: subscription.trialEnd,
              }
            : null,
          usage,
          plans: PLAN_LIST.map((p) => ({
            id: p.id,
            name: p.name,
            description: p.description,
            priceDisplay: p.priceDisplay,
            priceMonthly: p.priceMonthly,
            tourLimit: p.tourLimit,
            tourLimitDisplay: p.tourLimitDisplay,
            features: p.features,
            popular: p.popular,
          })),
        });
      }

      case "invoices": {
        const invoices = await listInvoices({ userId: session.user.id });
        return NextResponse.json({ success: true, invoices });
      }

      case "payment-methods": {
        const methods = await listPaymentMethods(session.user.id);
        return NextResponse.json({ success: true, paymentMethods: methods });
      }

      default:
        return NextResponse.json({ error: `Unknown view: ${view}` }, { status: 400 });
    }
  } catch (error) {
    console.error("[Billing] GET error:", error);
    return NextResponse.json(
      { error: "Failed to fetch billing info" },
      { status: 500 }
    );
  }
}

// =============================================================================
// POST — Billing actions
// =============================================================================

export async function POST(request: NextRequest): Promise<NextResponse> {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const { action } = body;

    switch (action) {
      // ── Create Checkout Session ─────────────────────────────────────
      case "checkout": {
        const { planId } = body as { planId: PlanId; action: string };
        if (!planId || planId === "free") {
          return NextResponse.json({ error: "Invalid plan for checkout" }, { status: 400 });
        }

        const baseUrl = process.env.NEXTAUTH_URL || "http://localhost:3000";
        const result = await createCheckoutSession({
          userId: session.user.id,
          email: session.user.email || "",
          name: session.user.name,
          planId,
          successUrl: `${baseUrl}/settings/billing?success=true`,
          cancelUrl: `${baseUrl}/settings/billing?canceled=true`,
        });

        return NextResponse.json({ success: true, url: result.url, sessionId: result.sessionId });
      }

      // ── Customer Portal ─────────────────────────────────────────────
      case "portal": {
        const baseUrl = process.env.NEXTAUTH_URL || "http://localhost:3000";
        const result = await createPortalSession({
          userId: session.user.id,
          returnUrl: `${baseUrl}/settings/billing`,
        });

        return NextResponse.json({ success: true, url: result.url });
      }

      // ── Change Plan ─────────────────────────────────────────────────
      case "change-plan": {
        const { planId: newPlanId } = body as { planId: PlanId; action: string };
        const result = await changePlan({
          userId: session.user.id,
          newPlanId,
        });

        return NextResponse.json({ success: true, ...result });
      }

      // ── Cancel Subscription ─────────────────────────────────────────
      case "cancel": {
        const { immediate = false, reason } = body;
        await cancelSubscription({
          userId: session.user.id,
          immediate,
          reason,
        });

        return NextResponse.json({
          success: true,
          message: immediate
            ? "Subscription canceled immediately."
            : "Subscription will cancel at the end of your billing period.",
        });
      }

      // ── Reactivate ──────────────────────────────────────────────────
      case "reactivate": {
        await reactivateSubscription(session.user.id);
        return NextResponse.json({
          success: true,
          message: "Subscription reactivated.",
        });
      }

      // ── Remove Payment Method ───────────────────────────────────────
      case "remove-payment-method": {
        const { paymentMethodId } = body;
        if (!paymentMethodId) {
          return NextResponse.json({ error: "paymentMethodId required" }, { status: 400 });
        }
        await removePaymentMethod(paymentMethodId);
        return NextResponse.json({ success: true });
      }

      // ── Refund (admin only) ─────────────────────────────────────────
      case "refund": {
        if (!can(session.user.role as UserRole, "system:config")) {
          return NextResponse.json({ error: "Admin access required" }, { status: 403 });
        }

        const { paymentIntentId, amount, reason: refundReason, adminNote } = body;
        if (!paymentIntentId) {
          return NextResponse.json({ error: "paymentIntentId required" }, { status: 400 });
        }

        const refund = await issueRefund({
          paymentIntentId,
          amount,
          reason: refundReason,
          adminNote,
        });

        return NextResponse.json({ success: true, refund });
      }

      default:
        return NextResponse.json({ error: `Unknown action: ${action}` }, { status: 400 });
    }
  } catch (error) {
    console.error("[Billing] POST error:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Billing operation failed" },
      { status: 500 }
    );
  }
}
