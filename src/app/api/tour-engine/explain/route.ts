import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import type { GeneratedTour, TourExplanation } from "@/lib/tour-engine";

/**
 * GET /api/tour-engine/explain?tourId=xxx
 * 
 * Get the explanation for a generated tour.
 * For debugging and improvement - not user-facing.
 * 
 * Returns:
 * - Why the theme was chosen
 * - Why each stop was selected
 * - Why objects were excluded
 * - Narrative decisions made
 * - Generation stats and timings
 */
export async function GET(req: NextRequest) {
  // ── SECURITY: Debug-only endpoint — disabled in production ──
  // Exposes internal generation decisions (theme selection, exclusion
  // reasons, narrative logic) that could reveal algorithm details.
  if (process.env.NODE_ENV === "production") {
    return NextResponse.json({
      success: false,
      error: "NOT_AVAILABLE",
      message: "This endpoint is not available in production",
    }, { status: 403 });
  }

  try {
    const tourId = req.nextUrl.searchParams.get("tourId");
    const sessionId = req.nextUrl.searchParams.get("sessionId");
    
    if (!tourId && !sessionId) {
      return NextResponse.json({
        success: false,
        error: "MISSING_ID",
        message: "Either tourId or sessionId is required",
      }, { status: 400 });
    }
    
    // Try to find the tour explanation
    let explanation: TourExplanation | null = null;
    let tourMetadata: { id: string; theme: string; stopsCount: number } | null = null;
    
    if (sessionId) {
      // Load from session
      const session = await prisma.visitSession.findUnique({
        where: { id: sessionId },
        select: { visitPlan: true },
      });
      
      if (session?.visitPlan) {
        const tour = session.visitPlan as unknown as GeneratedTour;
        explanation = tour._explanation || null;
        tourMetadata = {
          id: tour.id,
          theme: tour.theme?.title || "Unknown",
          stopsCount: tour.stops?.length || 0,
        };
      }
    }
    
    if (!explanation) {
      return NextResponse.json({
        success: false,
        error: "EXPLANATION_NOT_FOUND",
        message: "No explanation found for this tour. It may have been generated before explanation tracking was added.",
      }, { status: 404 });
    }
    
    // Format explanation for debugging
    const formatted = formatExplanation(explanation);
    
    return NextResponse.json({
      success: true,
      tour: tourMetadata,
      explanation,
      formatted, // Human-readable summary
    });
    
  } catch (error) {
    console.error("[TourEngine] Explain error:", error);
    
    return NextResponse.json({
      success: false,
      error: "EXPLAIN_FAILED",
      message: error instanceof Error ? error.message : "Failed to get explanation",
    }, { status: 500 });
  }
}

/**
 * Format explanation as human-readable text
 */
function formatExplanation(exp: TourExplanation): {
  summary: string;
  themeSection: string;
  stopsSection: string;
  exclusionsSection: string;
  statsSection: string;
} {
  // Summary
  const summary = [
    `## Tour Generation Explanation`,
    ``,
    `**Theme:** ${exp.themeReasoning.chosenTheme} (score: ${exp.themeReasoning.chosenScore})`,
    `**Stops Selected:** ${exp.stopSelections.length}`,
    `**Objects Excluded:** ${exp.exclusions.length}`,
    `**Total Time:** ${exp.stats.timings.total}ms`,
    ``,
  ].join("\n");
  
  // Theme section
  const themeSection = [
    `## Theme Selection`,
    ``,
    `${exp.themeReasoning.explanation}`,
    ``,
    `### All Themes Considered:`,
    ...exp.themeReasoning.allScores.slice(0, 5).map((s, i) => 
      `${i + 1}. **${s.theme}** (score: ${s.score}) - matched: ${s.matchedKeywords.join(", ") || "none"}`
    ),
    ``,
  ].join("\n");
  
  // Stops section
  const stopsSection = [
    `## Selected Stops`,
    ``,
    ...exp.stopSelections.map(s => [
      `### Stop ${s.order}: ${s.objectTitle}`,
      `- **Phase:** ${s.assignedPhase}`,
      `- **Total Score:** ${s.totalScore.toFixed(3)}`,
      `- **Scores:** Theme: ${s.scores.themeRelevance.toFixed(2)}, Diversity: ${s.scores.sectionDiversity.toFixed(2)}, Narrative: ${s.scores.narrativeFit.toFixed(2)}, Data: ${s.scores.dataQuality.toFixed(2)}`,
      `- **Reasons:** ${s.reasons.join("; ")}`,
      ``,
    ].join("\n")),
  ].join("\n");
  
  // Exclusions section (top 10)
  const exclusionsSection = [
    `## Excluded Objects (Top 10)`,
    ``,
    ...exp.exclusions.slice(0, 10).map(e => 
      `- **${e.objectTitle}**: ${e.reason} - ${e.explanation}`
    ),
    ``,
    exp.exclusions.length > 10 
      ? `_...and ${exp.exclusions.length - 10} more excluded objects_` 
      : "",
    ``,
  ].join("\n");
  
  // Stats section
  const statsSection = [
    `## Generation Stats`,
    ``,
    `- **Total Objects Available:** ${exp.stats.totalObjectsAvailable}`,
    `- **Objects Scored:** ${exp.stats.objectsScored}`,
    `- **Objects Selected:** ${exp.stats.objectsSelected}`,
    `- **Objects Excluded:** ${exp.stats.objectsExcluded}`,
    ``,
    `### Timings:`,
    `- Theme Selection: ${exp.stats.timings.themeSelection}ms`,
    `- Stop Scoring: ${exp.stats.timings.stopScoring}ms`,
    `- Stop Selection: ${exp.stats.timings.stopSelection}ms`,
    `- Narrative Building: ${exp.stats.timings.narrativeBuilding}ms`,
    `- Script Generation: ${exp.stats.timings.scriptGeneration}ms`,
    `- Validation: ${exp.stats.timings.validation}ms`,
    `- **Total:** ${exp.stats.timings.total}ms`,
    ``,
  ].join("\n");
  
  return {
    summary,
    themeSection,
    stopsSection,
    exclusionsSection,
    statsSection,
  };
}
