import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { handleDbError } from "@/lib/db-errors";
import type { VisitorPreferences } from "@/lib/visitor-memory";

interface PreferencesResponse {
  success: boolean;
  preferences?: VisitorPreferences;
  error?: string;
}

/**
 * GET /api/preferences
 * Get visitor preferences
 */
export async function GET(request: NextRequest): Promise<NextResponse<PreferencesResponse>> {
  try {
    const visitorId = request.headers.get("x-visitor-id");

    if (!visitorId) {
      return NextResponse.json(
        { success: false, error: "x-visitor-id header is required" },
        { status: 400 }
      );
    }

    try {
      const dbPrefs = await prisma.visitorPreferences.findUnique({
        where: { visitorId },
      });

      if (!dbPrefs) {
        // Return default preferences
        return NextResponse.json({
          success: true,
          preferences: {
            topics: [],
            interests: {},
            skippedTopics: [],
          },
        });
      }

      // Native JSON fields — cast directly, no parsing needed
      const preferences: VisitorPreferences = {
        topics: Array.isArray(dbPrefs.topics) ? dbPrefs.topics as string[] : [],
        interests: typeof dbPrefs.interests === "object" && dbPrefs.interests !== null
          ? dbPrefs.interests as Record<string, number> : {},
        preferredDuration: dbPrefs.preferredDuration || undefined,
        preferredPacing: (dbPrefs.preferredPacing as "slow" | "normal" | "fast") || undefined,
        skippedTopics: Array.isArray(dbPrefs.skippedTopics) ? dbPrefs.skippedTopics as string[] : [],
      };

      return NextResponse.json({
        success: true,
        preferences,
      });
    } catch (dbError: unknown) {
      // If table doesn't exist yet (migration not run), return default preferences
      const code =
        typeof dbError === "object" && dbError !== null && "code" in dbError
          ? (dbError as { code?: unknown }).code
          : undefined;
      const message = dbError instanceof Error ? dbError.message : "";
      if (code === "P2021" || message.includes("does not exist")) {
        console.warn("VisitorPreferences table not found, returning defaults:", message);
        return NextResponse.json({
          success: true,
          preferences: {
            topics: [],
            interests: {},
            skippedTopics: [],
          },
        });
      }
      throw dbError;
    }
  } catch (error) {
    console.error("Error fetching preferences:", error);
    return handleDbError(error, "fetch preferences");
  }
}

interface UpdatePreferencesBody {
  topics?: string[];
  interests?: Record<string, number>;
  preferredDuration?: number;
  preferredPacing?: "slow" | "normal" | "fast";
  skippedTopics?: string[];
}

/**
 * PUT /api/preferences
 * Update visitor preferences
 */
export async function PUT(request: NextRequest): Promise<NextResponse<PreferencesResponse>> {
  try {
    const visitorId = request.headers.get("x-visitor-id");

    if (!visitorId) {
      return NextResponse.json(
        { success: false, error: "x-visitor-id header is required" },
        { status: 400 }
      );
    }

    const body: UpdatePreferencesBody = await request.json();

    // Get existing preferences or create new
    const existing = await prisma.visitorPreferences.findUnique({
      where: { visitorId },
    });

    // Native JSON: read directly from DB, write directly to DB
    const topics = body.topics ?? (existing
      ? (Array.isArray(existing.topics) ? existing.topics : [])
      : []);
    const interests = body.interests ?? (existing
      ? (typeof existing.interests === "object" && existing.interests !== null ? existing.interests : {})
      : {});
    const skippedTopics = body.skippedTopics ?? (existing
      ? (Array.isArray(existing.skippedTopics) ? existing.skippedTopics : [])
      : []);

    const updated = await prisma.visitorPreferences.upsert({
      where: { visitorId },
      create: {
        visitorId,
        topics,
        interests,
        preferredDuration: body.preferredDuration,
        preferredPacing: body.preferredPacing,
        skippedTopics,
      },
      update: {
        topics,
        interests,
        preferredDuration: body.preferredDuration ?? undefined,
        preferredPacing: body.preferredPacing ?? undefined,
        skippedTopics,
      },
    });

    const preferences: VisitorPreferences = {
      topics: Array.isArray(updated.topics) ? updated.topics as string[] : [],
      interests: typeof updated.interests === "object" && updated.interests !== null
        ? updated.interests as Record<string, number> : {},
      preferredDuration: updated.preferredDuration || undefined,
      preferredPacing: (updated.preferredPacing as "slow" | "normal" | "fast") || undefined,
      skippedTopics: Array.isArray(updated.skippedTopics) ? updated.skippedTopics as string[] : [],
    };

    return NextResponse.json({
      success: true,
      preferences,
    });
  } catch (error) {
    console.error("Error updating preferences:", error);
    return handleDbError(error, "update preferences");
  }
}

/**
 * DELETE /api/preferences
 * Clear all preferences (reset memory)
 */
export async function DELETE(request: NextRequest): Promise<NextResponse<{ success: boolean; error?: string }>> {
  try {
    const visitorId = request.headers.get("x-visitor-id");

    if (!visitorId) {
      return NextResponse.json(
        { success: false, error: "x-visitor-id header is required" },
        { status: 400 }
      );
    }

    await prisma.visitorPreferences.deleteMany({
      where: { visitorId },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error clearing preferences:", error);
    return handleDbError(error, "clear preferences");
  }
}
