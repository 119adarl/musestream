import { NextRequest, NextResponse } from "next/server";
import {
  generatePartnershipContract,
  validateContractTerms,
  getTierComparisonSummary,
  type ContractParty,
  type ContractTerms,
} from "@/lib/b2b-os/partnership-contract";
import { requireCurator, isGuardError } from "@/lib/auth/route-guards";

/**
 * GET /api/partner/contract
 * Returns tier comparison summary (for pre-contract review).
 * Requires curator role or above, like the rest of /api/partner.
 */
export async function GET() {
  const guard = await requireCurator();
  if (isGuardError(guard)) return guard;

  const summary = getTierComparisonSummary();
  return NextResponse.json({ success: true, tiers: summary });
}

/**
 * POST /api/partner/contract
 * Generates a partnership contract for a museum. Requires curator role or above.
 *
 * Body:
 *   museum: ContractParty — museum details
 *   terms: ContractTerms — tier, dates, pricing overrides
 *   format?: "json" | "text" — response format (default: json)
 */
export async function POST(request: NextRequest) {
  const guard = await requireCurator();
  if (isGuardError(guard)) return guard;

  try {
    const body = await request.json();
    const { museum, terms, format = "json" } = body as {
      museum: ContractParty;
      terms: ContractTerms;
      format?: "json" | "text";
    };

    if (!museum || !terms) {
      return NextResponse.json(
        { success: false, error: "Both 'museum' and 'terms' are required" },
        { status: 400 },
      );
    }

    const validation = validateContractTerms(museum, terms);
    if (!validation.valid) {
      return NextResponse.json(
        { success: false, error: "Validation failed", details: validation.errors },
        { status: 400 },
      );
    }

    const contract = generatePartnershipContract(museum, terms);

    if (format === "text") {
      return new NextResponse(contract.fullText, {
        headers: {
          "Content-Type": "text/plain; charset=utf-8",
          "Content-Disposition": `attachment; filename="MuseStream-Partnership-${contract.id}.txt"`,
        },
      });
    }

    return NextResponse.json({
      success: true,
      contract: {
        id: contract.id,
        version: contract.version,
        generatedAt: contract.generatedAt,
        tier: contract.tier,
        museum: contract.museum,
        terms: contract.terms,
        sectionCount: contract.sections.length,
        exhibitCount: contract.exhibits.length,
        fullText: contract.fullText,
      },
    });
  } catch (err) {
    console.error("[/api/partner/contract] Error:", err);
    return NextResponse.json(
      { success: false, error: "Failed to generate contract" },
      { status: 500 },
    );
  }
}
