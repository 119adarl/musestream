/**
 * POST /api/webhooks/email
 *
 * Receives bounce/complaint webhooks from Resend (or other providers).
 *
 * Security:
 *   - Verifies Svix HMAC-SHA256 signature (RESEND_WEBHOOK_SECRET)
 *   - Rejects unsigned requests in production
 *   - Allows unsigned in development for testing
 *
 * Processes:
 *   - email.bounced    → Adds to suppression list (hard_bounce, 365 days)
 *   - email.complained → Adds to suppression list (complaint, 365 days)
 *   - Other events     → Acknowledged but not processed
 */

import { NextRequest, NextResponse } from "next/server";
import {
  verifyResendWebhook,
  parseResendEvent,
  processBounceEvent,
} from "@/lib/email/bounce-handler";

export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    // 1. Read raw body for signature verification
    const rawBody = await request.text();

    // 2. Verify webhook signature
    const isValid = await verifyResendWebhook(rawBody, {
      "svix-id": request.headers.get("svix-id"),
      "svix-timestamp": request.headers.get("svix-timestamp"),
      "svix-signature": request.headers.get("svix-signature"),
    });

    if (!isValid) {
      console.warn("[Webhook/Email] Invalid signature — rejecting");
      return NextResponse.json(
        { error: "Invalid webhook signature" },
        { status: 401 },
      );
    }

    // 3. Parse event
    let body: Record<string, unknown>;
    try {
      body = JSON.parse(rawBody) as Record<string, unknown>;
    } catch {
      return NextResponse.json(
        { error: "Invalid JSON body" },
        { status: 400 },
      );
    }

    const eventType = body.type as string;

    // 4. Process bounce/complaint events
    const bounceEvent = parseResendEvent(body);
    if (bounceEvent) {
      await processBounceEvent(bounceEvent);
      console.log(
        `[Webhook/Email] Processed ${bounceEvent.type} for ${bounceEvent.email}`,
      );
      return NextResponse.json({
        processed: true,
        type: bounceEvent.type,
        email: bounceEvent.email,
      });
    }

    // 5. Acknowledge non-bounce events
    console.log(`[Webhook/Email] Received ${eventType} — no action needed`);
    return NextResponse.json({
      processed: false,
      type: eventType,
      message: "Event acknowledged but not processed",
    });
  } catch (error) {
    console.error("[Webhook/Email] Error processing webhook:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}
