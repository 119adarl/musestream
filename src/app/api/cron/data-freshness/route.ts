/**
 * =============================================================================
 * POST /api/cron/data-freshness — Daily museum data freshness check
 * =============================================================================
 *
 * Intended to be called by a cron scheduler (Vercel cron, GitHub Actions, etc.)
 * once daily. Checks all museums and fires alerts for any that drop to RED.
 *
 * Alert channels (configurable via env vars):
 *   - SLACK_WEBHOOK_URL — Posts to a Slack channel
 *   - ALERT_EMAIL       — Sends via configured email provider
 *   - Falls back to structured console logging if neither is set
 *
 * Auth: Protected by CRON_SECRET header to prevent public access.
 *
 * =============================================================================
 */

import { NextResponse, type NextRequest } from "next/server";
import { prismaRead } from "@/lib/db";
import {
  computeHealthLevel,
  type HealthLevel,
  type DataFreshnessAlert,
} from "@/lib/data-quality/health";

// =============================================================================
// AUTH — Cron secret or super_admin
// =============================================================================

function isAuthorized(request: NextRequest): boolean {
  // Cron secret (set in Vercel cron config)
  const cronSecret = request.headers.get("authorization")?.replace("Bearer ", "");
  if (cronSecret && cronSecret === process.env.CRON_SECRET) return true;

  // Admin header
  const adminRole = request.headers.get("x-admin-role");
  if (adminRole === "super_admin") return true;

  // Dev mode
  if (process.env.NODE_ENV === "development") return true;

  return false;
}

// =============================================================================
// POST HANDLER
// =============================================================================

export async function POST(request: NextRequest) {
  if (!isAuthorized(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const startTime = Date.now();

  try {
    // Fetch all museums
    const museums = await prismaRead.museum.findMany({
      include: {
        _count: { select: { objects: true } },
      },
    });

    const alerts: DataFreshnessAlert[] = [];
    const results: Array<{
      museumId: string;
      name: string;
      level: HealthLevel;
      reasons: string[];
    }> = [];

    for (const museum of museums) {
      const { level, reasons } = computeHealthLevel(
        museum._count.objects,
        museum.lastSyncedAt,
        museum.syncStatus,
      );

      results.push({
        museumId: museum.externalId,
        name: museum.name,
        level,
        reasons,
      });

      // Fire alert if museum is RED
      if (level === "red") {
        alerts.push({
          museumId: museum.externalId,
          museumName: museum.name,
          previousLevel: "yellow", // We don't store previous level; assumed
          currentLevel: "red",
          reasons,
          timestamp: new Date().toISOString(),
        });
      }
    }

    // Send alerts
    if (alerts.length > 0) {
      await sendAlerts(alerts);
    }

    const summary = {
      totalMuseums: museums.length,
      green: results.filter((r) => r.level === "green").length,
      yellow: results.filter((r) => r.level === "yellow").length,
      red: results.filter((r) => r.level === "red").length,
      alertsSent: alerts.length,
      durationMs: Date.now() - startTime,
    };

    console.log(
      `[DataFreshness] Cron complete: ${summary.green} green, ${summary.yellow} yellow, ${summary.red} red, ${alerts.length} alerts sent`,
    );

    return NextResponse.json({
      success: true,
      summary,
      alerts: alerts.map((a) => ({
        museumId: a.museumId,
        museumName: a.museumName,
        reasons: a.reasons,
      })),
      results,
    });
  } catch (err) {
    console.error("[DataFreshness] Cron failed:", err);
    return NextResponse.json(
      { error: "Data freshness check failed" },
      { status: 500 },
    );
  }
}

// =============================================================================
// ALERT SYSTEM
// =============================================================================

async function sendAlerts(alerts: DataFreshnessAlert[]): Promise<void> {
  // ── Slack webhook ───────────────────────────────────────────────────
  if (process.env.SLACK_WEBHOOK_URL) {
    try {
      await sendSlackAlert(alerts);
    } catch (err) {
      console.error("[DataFreshness] Slack alert failed:", err);
    }
  }

  // ── Email alert ─────────────────────────────────────────────────────
  if (process.env.ALERT_EMAIL) {
    try {
      await sendEmailAlert(alerts);
    } catch (err) {
      console.error("[DataFreshness] Email alert failed:", err);
    }
  }

  // ── Always log to console (structured) ──────────────────────────────
  for (const alert of alerts) {
    console.warn(
      `[DataFreshness:ALERT] ${alert.museumName} (${alert.museumId}) is RED: ${alert.reasons.join("; ")}`,
    );
  }
}

async function sendSlackAlert(alerts: DataFreshnessAlert[]): Promise<void> {
  const webhookUrl = process.env.SLACK_WEBHOOK_URL;
  if (!webhookUrl) return;

  const blocks = [
    {
      type: "header",
      text: {
        type: "plain_text",
        text: `🔴 ${alerts.length} museum${alerts.length > 1 ? "s" : ""} need attention`,
      },
    },
    {
      type: "section",
      text: {
        type: "mrkdwn",
        text: "The daily data freshness check found museums with degraded data quality.",
      },
    },
    { type: "divider" },
    ...alerts.flatMap((alert) => [
      {
        type: "section",
        text: {
          type: "mrkdwn",
          text: `*${alert.museumName}* (\`${alert.museumId}\`)\n${alert.reasons.map((r) => `• ${r}`).join("\n")}`,
        },
      },
    ]),
    { type: "divider" },
    {
      type: "context",
      elements: [
        {
          type: "mrkdwn",
          text: `Checked at ${new Date().toISOString()} | <${process.env.NEXT_PUBLIC_BASE_URL || "https://musestream.app"}/admin/data-quality|View Dashboard>`,
        },
      ],
    },
  ];

  await fetch(webhookUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ blocks }),
  });
}

async function sendEmailAlert(alerts: DataFreshnessAlert[]): Promise<void> {
  const email = process.env.ALERT_EMAIL;
  if (!email) return;

  // Use a generic email API endpoint if configured
  const emailApiUrl = process.env.EMAIL_API_URL;
  if (!emailApiUrl) {
    console.log(
      `[DataFreshness] Would email ${email}: ${alerts.length} museum(s) need attention`,
    );
    return;
  }

  const subject = `[MuseStream] ${alerts.length} museum${alerts.length > 1 ? "s" : ""} need attention`;
  const body = [
    "Daily Data Freshness Report",
    "===========================",
    "",
    ...alerts.flatMap((a) => [
      `${a.museumName} (${a.museumId})`,
      ...a.reasons.map((r) => `  - ${r}`),
      "",
    ]),
    `Dashboard: ${process.env.NEXT_PUBLIC_BASE_URL || "https://musestream.app"}/admin/data-quality`,
  ].join("\n");

  await fetch(emailApiUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ to: email, subject, body }),
  });
}
