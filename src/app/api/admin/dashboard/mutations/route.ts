/**
 * =============================================================================
 * ADMIN DASHBOARD MUTATIONS — Create, update, delete operations
 * =============================================================================
 *
 * POST /api/admin/dashboard/mutations
 *   Body: { action, museumId, ...data }
 *
 * Actions:
 *   objects:create, objects:update, objects:delete, objects:bulk-import
 *   approvals:submit, approvals:review, approvals:publish
 *   branding:update
 *   museum:update
 *   qr:create, qr:update, qr:delete
 *   wayfinding:update-pin
 *   revenue:record
 */

import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { can } from "@/lib/auth/rbac";
import type { UserRole } from "@/lib/auth/rbac";
import { requireAdmin, isGuardError } from "@/lib/auth/route-guards";

async function getAuthedAdmin() {
  const session = await auth();
  if (!session?.user?.id) return null;
  if (!can(session.user.role as UserRole, "museum:manage")) return null;
  return { userId: session.user.id, role: session.user.role as UserRole, isSuperAdmin: session.user.role === "super_admin" };
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  // Defense-in-depth: standardized guard (in addition to middleware)
  const guard = await requireAdmin();
  if (isGuardError(guard)) return guard;

  const admin = await getAuthedAdmin();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const body = await request.json();
    const { action, museumId } = body;

    if (!action) return NextResponse.json({ error: "action is required" }, { status: 400 });

    switch (action) {
      // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
      // OBJECT CRUD
      // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

      case "objects:create": {
        const obj = await prisma.museumObject.create({
          data: {
            museumId,
            title: body.title,
            artist: body.artist,
            date: body.date,
            medium: body.medium,
            dimensions: body.dimensions,
            description: body.description,
            shortDescription: body.shortDescription,
            department: body.department,
            culture: body.culture,
            period: body.period,
            objectType: body.objectType,
            isOnView: body.isOnView ?? true,
            galleryLocation: body.galleryLocation,
            galleryId: body.galleryId,
            primaryImageUrl: body.primaryImageUrl,
            thumbnailUrl: body.thumbnailUrl,
            accessionNumber: body.accessionNumber,
            externalId: body.externalId,
            dataSource: "admin",
            confidence: 1.0,
          },
        });

        // Update museum object count
        await prisma.museum.update({
          where: { id: museumId },
          data: { objectCount: { increment: 1 } },
        });

        return NextResponse.json({ success: true, object: obj });
      }

      case "objects:update": {
        const { objectId, ...updateData } = body;
        delete updateData.action;
        delete updateData.museumId;

        const obj = await prisma.museumObject.update({
          where: { id: objectId },
          data: updateData,
        });
        return NextResponse.json({ success: true, object: obj });
      }

      case "objects:delete": {
        await prisma.museumObject.delete({ where: { id: body.objectId } });
        await prisma.museum.update({
          where: { id: museumId },
          data: { objectCount: { decrement: 1 } },
        });
        return NextResponse.json({ success: true });
      }

      case "objects:bulk-import": {
        const { objects: rawObjects } = body;
        if (!Array.isArray(rawObjects) || rawObjects.length === 0) {
          return NextResponse.json({ error: "objects array is required" }, { status: 400 });
        }

        const MAX_BULK = 500;
        const toImport = rawObjects.slice(0, MAX_BULK);
        let created = 0;
        let updated = 0;
        let skipped = 0;
        const errors: string[] = [];

        for (const raw of toImport) {
          try {
            if (!raw.title) { skipped++; continue; }

            // Dedup by accessionNumber or externalId
            let existing = null;
            if (raw.accessionNumber) {
              existing = await prisma.museumObject.findFirst({
                where: { museumId, accessionNumber: raw.accessionNumber },
              });
            }
            if (!existing && raw.externalId) {
              existing = await prisma.museumObject.findFirst({
                where: { museumId, externalId: raw.externalId },
              });
            }

            if (existing) {
              await prisma.museumObject.update({
                where: { id: existing.id },
                data: {
                  title: raw.title || existing.title,
                  artist: raw.artist ?? existing.artist,
                  date: raw.date ?? existing.date,
                  medium: raw.medium ?? existing.medium,
                  department: raw.department ?? existing.department,
                  description: raw.description ?? existing.description,
                  isOnView: raw.isOnView ?? existing.isOnView,
                  galleryLocation: raw.galleryLocation ?? existing.galleryLocation,
                  primaryImageUrl: raw.primaryImageUrl ?? existing.primaryImageUrl,
                  dataSource: "csv-import",
                },
              });
              updated++;
            } else {
              await prisma.museumObject.create({
                data: {
                  museumId,
                  title: raw.title,
                  artist: raw.artist || null,
                  date: raw.date || null,
                  medium: raw.medium || null,
                  dimensions: raw.dimensions || null,
                  description: raw.description || null,
                  department: raw.department || null,
                  culture: raw.culture || null,
                  period: raw.period || null,
                  isOnView: raw.isOnView ?? true,
                  galleryLocation: raw.galleryLocation || null,
                  primaryImageUrl: raw.primaryImageUrl || null,
                  accessionNumber: raw.accessionNumber || null,
                  externalId: raw.externalId || null,
                  dataSource: "csv-import",
                  confidence: 0.8,
                },
              });
              created++;
            }
          } catch (err) {
            errors.push(`Row "${raw.title || "untitled"}": ${err instanceof Error ? err.message : "Unknown"}`);
            skipped++;
          }
        }

        // Update museum object count
        await prisma.museum.update({
          where: { id: museumId },
          data: { objectCount: await prisma.museumObject.count({ where: { museumId } }) },
        });

        return NextResponse.json({
          success: true,
          import: { total: toImport.length, created, updated, skipped, errors: errors.slice(0, 10) },
        });
      }

      // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
      // CONTENT APPROVALS
      // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

      case "approvals:submit": {
        const approval = await prisma.contentApproval.create({
          data: {
            museumId,
            contentType: body.contentType,
            contentId: body.contentId,
            contentTitle: body.contentTitle,
            contentPreview: body.contentPreview,
            changesSummary: body.changesSummary,
            diffJson: body.diffJson,
            status: "submitted",
            submittedBy: admin.userId,
            submittedAt: new Date(),
          },
        });
        return NextResponse.json({ success: true, approval });
      }

      case "approvals:review": {
        const { approvalId, decision, reviewNotes, rejectionReason } = body;
        const newStatus = decision === "approve" ? "approved" : "rejected";

        const approval = await prisma.contentApproval.update({
          where: { id: approvalId },
          data: {
            status: newStatus,
            reviewedBy: admin.userId,
            reviewedAt: new Date(),
            reviewNotes,
            rejectionReason: decision === "reject" ? rejectionReason : undefined,
          },
        });
        return NextResponse.json({ success: true, approval });
      }

      case "approvals:publish": {
        const approval = await prisma.contentApproval.update({
          where: { id: body.approvalId },
          data: {
            status: "published",
            publishedBy: admin.userId,
            publishedAt: new Date(),
          },
        });
        return NextResponse.json({ success: true, approval });
      }

      // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
      // BRANDING
      // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

      case "branding:update": {
        const brandingData = { ...body };
        delete brandingData.action;
        delete brandingData.museumId;

        const branding = await prisma.museumBranding.upsert({
          where: { museumId },
          create: { museumId, ...brandingData },
          update: brandingData,
        });
        return NextResponse.json({ success: true, branding });
      }

      // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
      // MUSEUM PROFILE
      // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

      case "museum:update": {
        const updateData = { ...body };
        delete updateData.action;
        delete updateData.museumId;

        const museum = await prisma.museum.update({
          where: { id: museumId },
          data: updateData,
        });
        return NextResponse.json({ success: true, museum });
      }

      // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
      // QR CODES
      // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

      case "qr:create": {
        const anchor = await prisma.qrAnchor.create({
          data: {
            museumId,
            code: body.code || `qr-${Date.now().toString(36)}`,
            floor: body.floor,
            locationName: body.locationName,
            locationHint: body.locationHint,
            pinX: body.pinX,
            pinY: body.pinY,
            nearbyGalleries: body.nearbyGalleries,
            nearestStopSection: body.nearestStopSection,
          },
        });
        return NextResponse.json({ success: true, anchor });
      }

      case "qr:update": {
        const { anchorId, ...anchorData } = body;
        delete anchorData.action;
        delete anchorData.museumId;

        const anchor = await prisma.qrAnchor.update({
          where: { id: anchorId },
          data: anchorData,
        });
        return NextResponse.json({ success: true, anchor });
      }

      case "qr:delete": {
        await prisma.qrAnchor.delete({ where: { id: body.anchorId } });
        return NextResponse.json({ success: true });
      }

      // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
      // WAYFINDING
      // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

      case "wayfinding:update-pin": {
        const { objectId, pinFloor, pinX, pinY } = body;
        await prisma.museumObject.update({
          where: { id: objectId },
          data: { pinFloor, pinX, pinY, pinVerified: true },
        });
        return NextResponse.json({ success: true });
      }

      case "wayfinding:update-anchor": {
        const { anchorId: wAnchorId, pinX: wPinX, pinY: wPinY } = body;
        await prisma.qrAnchor.update({
          where: { id: wAnchorId },
          data: { pinX: wPinX, pinY: wPinY },
        });
        return NextResponse.json({ success: true });
      }

      // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
      // ONBOARDING (new museum signup)
      // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

      case "onboarding:create": {
        // Create new museum + assign admin
        const museum = await prisma.museum.create({
          data: {
            externalId: body.externalId,
            name: body.name,
            city: body.city,
            country: body.country,
            address: body.address,
            officialWebsite: body.officialWebsite,
            apiEndpoint: body.apiEndpoint,
            iiifManifest: body.iiifManifest,
            floorCount: body.floorCount,
            entranceInfo: body.entranceInfo,
            adminUserId: admin.userId,
            syncStatus: "pending",
          },
        });

        // Create default branding
        await prisma.museumBranding.create({
          data: {
            museumId: museum.id,
            primaryColor: body.primaryColor || "#8B4513",
            secondaryColor: body.secondaryColor || "#6B8E6B",
          },
        });

        return NextResponse.json({ success: true, museum });
      }

      default:
        return NextResponse.json({ error: `Unknown action: ${action}` }, { status: 400 });
    }
  } catch (error) {
    console.error("[Admin Mutations] Error:", error);
    return NextResponse.json(
      { error: "Operation failed", details: error instanceof Error ? error.message : "Unknown" },
      { status: 500 }
    );
  }
}
