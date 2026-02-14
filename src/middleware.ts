/**
 * =============================================================================
 * MIDDLEWARE — Simplified for local development (no DB required)
 * =============================================================================
 *
 * The full auth middleware (with Prisma/RBAC) requires a running database.
 * This passthrough version allows the app to run locally without PostgreSQL.
 *
 * To restore full auth: replace this file with middleware.full.ts
 */

import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

export default function middleware(_request: NextRequest) {
  return NextResponse.next();
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|sitemap.xml|robots.txt|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
