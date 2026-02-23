/**
 * =============================================================================
 * /api/creator — Creator mode content generation
 * =============================================================================
 *
 * GET  /api/creator?action=photo&stopId=xxx         → Photo guidance
 * GET  /api/creator?action=captions&stopId=xxx      → Caption pack
 * GET  /api/creator?action=audio&stopId=xxx         → Audio clip script
 * GET  /api/creator?action=export&stopId=xxx&platform=instagram
 * GET  /api/creator?action=package&stopId=xxx       → Full creator package
 *
 * All endpoints require museumId and museumName query params.
 * Stop data is passed as JSON in the request body for POST,
 * or retrieved from session for GET (simplified: passed as query param stopData).
 *
 * =============================================================================
 */

import { NextRequest, NextResponse } from "next/server";
import {
  generatePhotoGuidance,
  generateCaptionPack,
  generateAudioClipScript,
  generateSocialExport,
  generateCreatorPackage,
  type SocialPlatform,
} from "@/lib/creator-mode-engine";
import type { VisitPlanStop } from "@/types/tour";
import { requireCurator, isGuardError } from "@/lib/auth/route-guards";

// =============================================================================
// POST — All creator actions (stop data in body)
// =============================================================================

export async function POST(request: NextRequest) {
  const guard = await requireCurator();
  if (isGuardError(guard)) return guard;
  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const { action, stop, museumId, museumName } = body as {
    action: string;
    stop: VisitPlanStop;
    museumId: string;
    museumName: string;
  };

  if (!action || !stop) {
    return NextResponse.json(
      { error: "action and stop are required" },
      { status: 400 },
    );
  }

  switch (action) {
    case "photo": {
      const guidance = generatePhotoGuidance(stop);
      return NextResponse.json(guidance);
    }

    case "captions": {
      if (!museumName) {
        return NextResponse.json({ error: "museumName is required" }, { status: 400 });
      }
      const pack = generateCaptionPack(stop, museumName);
      return NextResponse.json(pack);
    }

    case "audio": {
      if (!museumName) {
        return NextResponse.json({ error: "museumName is required" }, { status: 400 });
      }
      const clip = generateAudioClipScript(stop, museumName);
      return NextResponse.json(clip);
    }

    case "export": {
      if (!museumId || !museumName) {
        return NextResponse.json({ error: "museumId and museumName are required" }, { status: 400 });
      }
      const platform = (body.platform as SocialPlatform) || "instagram";
      const card = generateSocialExport(stop, museumId, museumName, platform);
      return NextResponse.json(card);
    }

    case "package": {
      if (!museumId || !museumName) {
        return NextResponse.json({ error: "museumId and museumName are required" }, { status: 400 });
      }
      const pkg = generateCreatorPackage(stop, museumId, museumName);
      return NextResponse.json(pkg);
    }

    default:
      return NextResponse.json(
        { error: "Unknown action. Use: photo, captions, audio, export, package" },
        { status: 400 },
      );
  }
}
