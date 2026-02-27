import { NextRequest, NextResponse } from "next/server";
import {
  getTermsOfService,
  getTermsTableOfContents,
  getTermsSection,
  TOS_VERSION,
  TOS_EFFECTIVE_DATE,
  TOS_LAST_UPDATED,
} from "@/lib/legal/terms-of-service";

/**
 * GET /api/legal/terms
 *
 * Returns the Terms of Service. Supports:
 *   ?format=json  — structured JSON (default)
 *   ?format=text  — plain text download
 *   ?section=3    — single section by number
 *   ?toc=true     — table of contents only
 */
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const format = searchParams.get("format") || "json";
  const sectionNum = searchParams.get("section");
  const tocOnly = searchParams.get("toc") === "true";

  if (tocOnly) {
    return NextResponse.json({
      version: TOS_VERSION,
      effectiveDate: TOS_EFFECTIVE_DATE,
      lastUpdated: TOS_LAST_UPDATED,
      tableOfContents: getTermsTableOfContents(),
    });
  }

  if (sectionNum) {
    const num = parseInt(sectionNum, 10);
    const section = getTermsSection(num);
    if (!section) {
      return NextResponse.json(
        { error: `Section ${sectionNum} not found` },
        { status: 404 },
      );
    }
    return NextResponse.json({
      version: TOS_VERSION,
      section,
    });
  }

  const tos = getTermsOfService();

  if (format === "text") {
    return new NextResponse(tos.fullText, {
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Content-Disposition": `attachment; filename="MuseStream-Terms-of-Service-v${TOS_VERSION}.txt"`,
      },
    });
  }

  return NextResponse.json({
    version: tos.version,
    effectiveDate: tos.effectiveDate,
    lastUpdated: tos.lastUpdated,
    sectionCount: tos.sections.length,
    sections: tos.sections,
  });
}
