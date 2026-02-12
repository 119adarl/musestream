/**
 * =============================================================================
 * ADMIN DASHBOARD API — Unified endpoint for museum admin operations
 * =============================================================================
 *
 * GET  /api/admin/dashboard?view=overview|objects|analytics|approvals|revenue|qr|branding
 *                          &museumId=xxx &page=1 &limit=20
 *
 * All endpoints require museum_admin+ role (enforced by middleware).
 */

import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { can } from "@/lib/auth/rbac";
import type { UserRole } from "@/lib/auth/rbac";
import { requireAdmin, isGuardError } from "@/lib/auth/route-guards";

// =============================================================================
// AUTH HELPER
// =============================================================================

async function getAuthedAdmin(request: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) return null;
  if (!can(session.user.role as UserRole, "museum:manage")) return null;

  // For museum_admin: they can only see their own museums
  // For super_admin: they can see all museums
  return {
    userId: session.user.id,
    role: session.user.role as UserRole,
    isSuperAdmin: session.user.role === "super_admin",
  };
}

function museumFilter(admin: { userId: string; isSuperAdmin: boolean }, museumId?: string) {
  if (museumId) return { id: museumId };
  if (admin.isSuperAdmin) return {};
  return { adminUserId: admin.userId };
}

// =============================================================================
// GET — Dashboard views
// =============================================================================

export async function GET(request: NextRequest): Promise<NextResponse> {
  // Defense-in-depth: standardized guard (in addition to middleware)
  const guard = await requireAdmin();
  if (isGuardError(guard)) return guard;

  const admin = await getAuthedAdmin(request);
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const view = searchParams.get("view") || "overview";
  const museumId = searchParams.get("museumId") || undefined;
  const page = Math.max(1, parseInt(searchParams.get("page") || "1", 10));
  const limit = Math.min(100, parseInt(searchParams.get("limit") || "20", 10));
  const skip = (page - 1) * limit;

  try {
    switch (view) {
      // ── Overview KPIs ─────────────────────────────────────────────
      case "overview": {
        const filter = museumFilter(admin, museumId);

        const [museums, totalObjects, totalSessions, pendingApprovals, recentRevenue] =
          await Promise.all([
            prisma.museum.findMany({
              where: filter,
              select: {
                id: true, name: true, externalId: true, city: true, country: true,
                objectCount: true, galleryCount: true, syncStatus: true, lastSyncedAt: true,
              },
              orderBy: { name: "asc" },
            }),
            prisma.museumObject.count({
              where: museumId ? { museumId } : (admin.isSuperAdmin ? {} : { museum: { adminUserId: admin.userId } }),
            }),
            prisma.visitSession.count({
              where: {
                status: { in: ["active", "completed"] },
                ...(museumId ? { visitPlan: { museumId } } : {}),
              },
            }),
            prisma.contentApproval.count({
              where: {
                status: { in: ["submitted", "in_review"] },
                ...(museumId ? { museumId } : (admin.isSuperAdmin ? {} : { museum: { adminUserId: admin.userId } })),
              },
            }),
            prisma.museumRevenue.aggregate({
              _sum: { netAmount: true, grossAmount: true },
              where: {
                createdAt: { gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) },
                status: "completed",
                ...(museumId ? { museumId } : (admin.isSuperAdmin ? {} : { museum: { adminUserId: admin.userId } })),
              },
            }),
          ]);

        // Completion rate
        const [completedSessions, totalSessionsForRate] = await Promise.all([
          prisma.visitSession.count({
            where: {
              status: "completed",
              ...(museumId ? { visitPlan: { museumId } } : {}),
            },
          }),
          prisma.visitSession.count({
            where: museumId ? { visitPlan: { museumId } } : {},
          }),
        ]);

        return NextResponse.json({
          success: true,
          overview: {
            museums: museums,
            museumCount: museums.length,
            totalObjects,
            totalSessions,
            pendingApprovals,
            completionRate: totalSessionsForRate > 0
              ? Math.round((completedSessions / totalSessionsForRate) * 100)
              : 0,
            revenue30d: {
              gross: recentRevenue._sum.grossAmount || 0,
              net: recentRevenue._sum.netAmount || 0,
            },
          },
        });
      }

      // ── Museum list ───────────────────────────────────────────────
      case "museums": {
        const filter = museumFilter(admin, museumId);
        const [museums, total] = await Promise.all([
          prisma.museum.findMany({
            where: filter,
            include: {
              branding: { select: { logoUrl: true, primaryColor: true } },
              _count: { select: { objects: true, galleries: true, contentApprovals: true } },
            },
            orderBy: { name: "asc" },
            skip,
            take: limit,
          }),
          prisma.museum.count({ where: filter }),
        ]);

        return NextResponse.json({ success: true, museums, pagination: { page, limit, total } });
      }

      // ── Objects (artworks) CRUD listing ────────────────────────────
      case "objects": {
        if (!museumId) {
          return NextResponse.json({ error: "museumId is required for objects view" }, { status: 400 });
        }

        const search = searchParams.get("search") || undefined;
        const department = searchParams.get("department") || undefined;
        const onView = searchParams.get("onView");

        const where: Record<string, unknown> = { museumId };
        if (search) {
          where.OR = [
            { title: { contains: search, mode: "insensitive" } },
            { artist: { contains: search, mode: "insensitive" } },
            { accessionNumber: { contains: search, mode: "insensitive" } },
          ];
        }
        if (department) where.department = department;
        if (onView !== null && onView !== undefined) where.isOnView = onView === "true";

        const [objects, total, departments] = await Promise.all([
          prisma.museumObject.findMany({
            where,
            include: { gallery: { select: { name: true, galleryNumber: true } } },
            orderBy: { updatedAt: "desc" },
            skip,
            take: limit,
          }),
          prisma.museumObject.count({ where }),
          prisma.museumObject.groupBy({
            by: ["department"],
            where: { museumId },
            _count: true,
            orderBy: { _count: { department: "desc" } },
          }),
        ]);

        return NextResponse.json({
          success: true,
          objects,
          departments: departments.filter((d) => d.department).map((d) => ({
            name: d.department,
            count: d._count,
          })),
          pagination: { page, limit, total },
        });
      }

      // ── Tour analytics ────────────────────────────────────────────
      case "analytics": {
        const period = parseInt(searchParams.get("period") || "30", 10);
        const since = new Date(Date.now() - period * 24 * 60 * 60 * 1000);

        const tourFilter = museumId ? { visitPlan: { museumId } } : {};

        const [
          totalTours,
          completedTours,
          activeTours,
          abandonedTours,
          averageDuration,
          popularStops,
          dailyTrend,
          feedbackBehaviors,
        ] = await Promise.all([
          prisma.visitSession.count({
            where: { ...tourFilter, startedAt: { gte: since } },
          }),
          prisma.visitSession.count({
            where: { ...tourFilter, status: "completed", startedAt: { gte: since } },
          }),
          prisma.visitSession.count({
            where: { ...tourFilter, status: "active" },
          }),
          prisma.visitSession.count({
            where: { ...tourFilter, status: "abandoned", startedAt: { gte: since } },
          }),
          prisma.visitSession.findMany({
            where: { ...tourFilter, status: "completed", completedAt: { not: null }, startedAt: { gte: since } },
            select: { startedAt: true, completedAt: true },
          }),
          // Popular stops: group by stop title across plans
          prisma.visitPlanStop.groupBy({
            by: ["title"],
            ...(museumId ? { where: { visitPlan: { museumId } } } : {}),
            _count: true,
            orderBy: { _count: { title: "desc" } },
            take: 20,
          }),
          // Daily trend: sessions per day
          prisma.visitSession.groupBy({
            by: ["startedAt"],
            where: { ...tourFilter, startedAt: { gte: since } },
            _count: true,
          }),
          // Visitor feedback behaviors
          prisma.visitBehavior.count({
            where: {
              behaviorType: { in: ["feedback", "question", "thumbs_up", "thumbs_down"] },
              timestamp: { gte: since },
            },
          }),
        ]);

        // Compute average duration
        let avgDurationMin = 0;
        if (averageDuration.length > 0) {
          const totalMs = averageDuration.reduce((sum, s) => {
            if (!s.completedAt) return sum;
            return sum + (s.completedAt.getTime() - s.startedAt.getTime());
          }, 0);
          avgDurationMin = Math.round(totalMs / averageDuration.length / 60000);
        }

        // Aggregate daily counts
        const dailyCounts = new Map<string, number>();
        for (const row of dailyTrend) {
          const day = row.startedAt.toISOString().slice(0, 10);
          dailyCounts.set(day, (dailyCounts.get(day) || 0) + row._count);
        }

        return NextResponse.json({
          success: true,
          analytics: {
            period,
            totalTours,
            completedTours,
            activeTours,
            abandonedTours,
            completionRate: totalTours > 0 ? Math.round((completedTours / totalTours) * 100) : 0,
            averageDurationMin: avgDurationMin,
            feedbackCount: feedbackBehaviors,
            popularStops: popularStops.map((s) => ({ title: s.title, count: s._count })),
            dailyTrend: Array.from(dailyCounts.entries())
              .sort(([a], [b]) => a.localeCompare(b))
              .map(([date, count]) => ({ date, count })),
          },
        });
      }

      // ── Content approvals ─────────────────────────────────────────
      case "approvals": {
        const status = searchParams.get("status") || undefined;
        const where: Record<string, unknown> = {};
        if (museumId) where.museumId = museumId;
        if (!admin.isSuperAdmin) where.museum = { adminUserId: admin.userId };
        if (status) where.status = status;

        const [approvals, total, statusCounts] = await Promise.all([
          prisma.contentApproval.findMany({
            where,
            orderBy: { updatedAt: "desc" },
            skip,
            take: limit,
          }),
          prisma.contentApproval.count({ where }),
          prisma.contentApproval.groupBy({
            by: ["status"],
            where: { ...(museumId ? { museumId } : {}), ...(admin.isSuperAdmin ? {} : { museum: { adminUserId: admin.userId } }) },
            _count: true,
          }),
        ]);

        return NextResponse.json({
          success: true,
          approvals,
          statusCounts: Object.fromEntries(statusCounts.map((s) => [s.status, s._count])),
          pagination: { page, limit, total },
        });
      }

      // ── Revenue ───────────────────────────────────────────────────
      case "revenue": {
        const period = parseInt(searchParams.get("period") || "30", 10);
        const since = new Date(Date.now() - period * 24 * 60 * 60 * 1000);

        const revenueFilter: Record<string, unknown> = { createdAt: { gte: since }, status: "completed" };
        if (museumId) revenueFilter.museumId = museumId;
        else if (!admin.isSuperAdmin) revenueFilter.museum = { adminUserId: admin.userId };

        const [totals, byType, daily, recentTransactions] = await Promise.all([
          prisma.museumRevenue.aggregate({
            _sum: { grossAmount: true, netAmount: true, platformFee: true },
            _count: true,
            where: revenueFilter,
          }),
          prisma.museumRevenue.groupBy({
            by: ["transactionType"],
            where: revenueFilter,
            _sum: { grossAmount: true, netAmount: true },
            _count: true,
          }),
          prisma.museumRevenue.groupBy({
            by: ["createdAt"],
            where: revenueFilter,
            _sum: { netAmount: true },
            _count: true,
          }),
          prisma.museumRevenue.findMany({
            where: revenueFilter,
            orderBy: { createdAt: "desc" },
            take: 20,
          }),
        ]);

        // Aggregate daily revenue
        const dailyRevenue = new Map<string, { net: number; count: number }>();
        for (const row of daily) {
          const day = row.createdAt.toISOString().slice(0, 10);
          const existing = dailyRevenue.get(day) || { net: 0, count: 0 };
          dailyRevenue.set(day, {
            net: existing.net + (row._sum.netAmount || 0),
            count: existing.count + row._count,
          });
        }

        return NextResponse.json({
          success: true,
          revenue: {
            period,
            totals: {
              gross: totals._sum.grossAmount || 0,
              net: totals._sum.netAmount || 0,
              fees: totals._sum.platformFee || 0,
              transactions: totals._count,
            },
            byType: byType.map((t) => ({
              type: t.transactionType,
              gross: t._sum.grossAmount || 0,
              net: t._sum.netAmount || 0,
              count: t._count,
            })),
            dailyTrend: Array.from(dailyRevenue.entries())
              .sort(([a], [b]) => a.localeCompare(b))
              .map(([date, data]) => ({ date, ...data })),
            recentTransactions,
          },
        });
      }

      // ── QR codes ──────────────────────────────────────────────────
      case "qr": {
        if (!museumId) {
          return NextResponse.json({ error: "museumId is required" }, { status: 400 });
        }

        const anchors = await prisma.qrAnchor.findMany({
          where: { museumId },
          orderBy: [{ floor: "asc" }, { locationName: "asc" }],
        });

        const museum = await prisma.museum.findUnique({
          where: { id: museumId },
          select: { name: true, externalId: true },
        });

        return NextResponse.json({
          success: true,
          qrAnchors: anchors,
          museum,
        });
      }

      // ── Branding ──────────────────────────────────────────────────
      case "branding": {
        if (!museumId) {
          return NextResponse.json({ error: "museumId is required" }, { status: 400 });
        }

        const branding = await prisma.museumBranding.findUnique({ where: { museumId } });
        const museum = await prisma.museum.findUnique({
          where: { id: museumId },
          select: { name: true, externalId: true },
        });

        return NextResponse.json({ success: true, branding, museum });
      }

      // ── Wayfinding ────────────────────────────────────────────────
      case "wayfinding": {
        if (!museumId) {
          return NextResponse.json({ error: "museumId is required" }, { status: 400 });
        }

        const [floorplans, anchors, edges, objects] = await Promise.all([
          prisma.floorplanImage.findMany({
            where: { museumId },
            orderBy: { floorOrder: "asc" },
          }),
          prisma.qrAnchor.findMany({
            where: { museumId, isActive: true },
            orderBy: { floor: "asc" },
          }),
          prisma.anchorEdge.findMany({
            where: { fromAnchor: { museumId } },
          }),
          prisma.museumObject.findMany({
            where: { museumId, pinX: { not: null }, pinY: { not: null } },
            select: { id: true, title: true, pinFloor: true, pinX: true, pinY: true, galleryLocation: true },
          }),
        ]);

        return NextResponse.json({ success: true, floorplans, anchors, edges, objects });
      }

      default:
        return NextResponse.json({ error: `Unknown view: ${view}` }, { status: 400 });
    }
  } catch (error) {
    console.error(`[Admin Dashboard] ${view} error:`, error);
    return NextResponse.json(
      { error: "Dashboard query failed", details: error instanceof Error ? error.message : "Unknown" },
      { status: 500 }
    );
  }
}
