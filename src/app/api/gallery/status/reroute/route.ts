/**
 * =============================================================================
 * GALLERY REROUTE API — /api/gallery/status/reroute
 * =============================================================================
 *
 * POST { visitPlan, currentStopIndex, language }
 *   → Checks the tour against current gallery status (server-side store)
 *   → Returns a ReroutePlan with swap/defer/skip actions + voice notifications
 *
 * Called by the useGalleryStatus hook when it detects gallery issues.
 * This keeps all reroute computation server-side where the status store lives.
 *
 * =============================================================================
 */

import type { Language } from "@/lib/i18n/languages";
import { NextRequest, NextResponse } from "next/server";
import { generateReroutePlan } from "@/lib/gallery-status";
import type { VisitPlan } from "@/types/tour";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { visitPlan, currentStopIndex, language } = body;

    // Validate
    if (!visitPlan || typeof visitPlan !== "object" || !visitPlan.museumId) {
      return NextResponse.json(
        { success: false, error: "Missing or invalid visitPlan" },
        { status: 400 },
      );
    }

    if (typeof currentStopIndex !== "number" || currentStopIndex < 0) {
      return NextResponse.json(
        { success: false, error: "Missing or invalid currentStopIndex" },
        { status: 400 },
      );
    }

    const validLanguages = ["en", "es", "he"];
    const lang = validLanguages.includes(language) ? language : "en";

    // Generate reroute plan using the server-side gallery status store
    const plan = generateReroutePlan(
      visitPlan as VisitPlan,
      currentStopIndex,
      lang as Language,
    );

    return NextResponse.json({
      success: true,
      reroutePlan: plan,
    });
  } catch (err) {
    console.error("[Reroute] Error:", err);
    return NextResponse.json(
      { success: false, error: "Failed to compute reroute" },
      { status: 500 },
    );
  }
}
