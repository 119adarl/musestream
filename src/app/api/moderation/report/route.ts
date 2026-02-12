/**
 * =============================================================================
 * CONTENT REPORT API — POST /api/moderation/report
 * =============================================================================
 *
 * Allows visitors to report inaccurate, offensive, or biased narration.
 * Reports are PII-safe (visitor ID is hashed) and feed into the
 * curator review queue.
 *
 * Rate limited: max 5 reports per visitor per hour.
 * =============================================================================
 */

import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { privacyHash, scrubPII } from "@/lib/planner/observability-quality-telemetry";

// =============================================================================
// TYPES
// =============================================================================

interface ReportBody {
  contentType: string;    // "narration" | "qa_answer" | "tour_description"
  contentId: string;
  museumId?: string;
  tourId?: string;
  stopIndex?: number;
  reason: string;         // "inaccurate" | "offensive" | "biased" | "outdated" | "inappropriate" | "other"
  description?: string;   // Free text (max 500 chars)
  visitorId: string;      // Anonymous visitor identifier
}

const VALID_REASONS = [
  "inaccurate",
  "offensive",
  "biased",
  "outdated",
  "inappropriate",
  "other",
] as const;

const VALID_CONTENT_TYPES = [
  "narration",
  "qa_answer",
  "tour_description",
] as const;

// =============================================================================
// RATE LIMITING (in-memory for simplicity; production uses Redis)
// =============================================================================

const reportRateMap = new Map<string, { count: number; windowStart: number }>();
const RATE_LIMIT_WINDOW_MS = 60 * 60 * 1000; // 1 hour
const RATE_LIMIT_MAX = 5;

function isRateLimited(visitorHash: string): boolean {
  const now = Date.now();
  const entry = reportRateMap.get(visitorHash);

  if (!entry || now - entry.windowStart > RATE_LIMIT_WINDOW_MS) {
    reportRateMap.set(visitorHash, { count: 1, windowStart: now });
    return false;
  }

  if (entry.count >= RATE_LIMIT_MAX) {
    return true;
  }

  entry.count++;
  return false;
}

// =============================================================================
// SEVERITY ESCALATION
// =============================================================================

/**
 * Auto-escalate severity based on report reason.
 * Multiple reports on the same content compound severity.
 */
function determineSeverity(reason: string): "low" | "medium" | "high" | "critical" {
  switch (reason) {
    case "offensive":
      return "high";
    case "biased":
      return "high";
    case "inaccurate":
      return "medium";
    case "inappropriate":
      return "high";
    case "outdated":
      return "low";
    default:
      return "medium";
  }
}

// =============================================================================
// HANDLER
// =============================================================================

export async function POST(req: NextRequest): Promise<NextResponse> {
  try {
    const body = (await req.json()) as ReportBody;

    // ── Validate ──────────────────────────────────────────────
    if (!body.contentType || !body.contentId || !body.reason || !body.visitorId) {
      return NextResponse.json(
        { error: "Missing required fields: contentType, contentId, reason, visitorId" },
        { status: 400 },
      );
    }

    if (!VALID_CONTENT_TYPES.includes(body.contentType as typeof VALID_CONTENT_TYPES[number])) {
      return NextResponse.json(
        { error: `Invalid contentType. Must be: ${VALID_CONTENT_TYPES.join(", ")}` },
        { status: 400 },
      );
    }

    if (!VALID_REASONS.includes(body.reason as typeof VALID_REASONS[number])) {
      return NextResponse.json(
        { error: `Invalid reason. Must be: ${VALID_REASONS.join(", ")}` },
        { status: 400 },
      );
    }

    // ── Privacy: hash visitor ID ────────────────────────────
    const reporterHash = privacyHash(body.visitorId);

    // ── Rate limit ──────────────────────────────────────────
    if (isRateLimited(reporterHash)) {
      return NextResponse.json(
        { error: "Too many reports. Please try again later." },
        { status: 429 },
      );
    }

    // ── Scrub PII from free-text description ────────────────
    const cleanDescription = body.description
      ? scrubPII(body.description.slice(0, 500))
      : undefined;

    // ── Content hash for deduplication ──────────────────────
    const contentHash = privacyHash(`${body.contentType}:${body.contentId}:${body.reason}`);

    // ── Create report ───────────────────────────────────────
    const report = await prisma.contentReport.create({
      data: {
        reporterHash,
        contentType: body.contentType,
        contentId: body.contentId,
        museumId: body.museumId || null,
        tourId: body.tourId || null,
        stopIndex: body.stopIndex ?? null,
        reason: body.reason,
        severity: determineSeverity(body.reason),
        description: cleanDescription,
        contentHash,
        status: "new",
      },
    });

    // ── Auto-escalate if multiple reports on same content ───
    const reportCount = await prisma.contentReport.count({
      where: {
        contentHash,
        status: { in: ["new", "triaged", "investigating"] },
      },
    });

    // Escalate to "critical" if 3+ reports on the same content
    if (reportCount >= 3) {
      await prisma.contentReport.updateMany({
        where: { contentHash, status: "new" },
        data: { severity: "critical" },
      });
    }

    return NextResponse.json({
      success: true,
      reportId: report.id,
      message: "Thank you for your report. Our curators will review it shortly.",
    });
  } catch (error) {
    console.error("[ContentReport] Error:", error);
    return NextResponse.json(
      { error: "Failed to submit report" },
      { status: 500 },
    );
  }
}
