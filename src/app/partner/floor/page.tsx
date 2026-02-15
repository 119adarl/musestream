"use client";

/**
 * =============================================================================
 * /partner/floor — Partner dashboard: Live Museum Floor View
 * =============================================================================
 *
 * URL: /partner/floor?museum=aic&name=Art+Institute+of+Chicago
 *
 * Renders the real-time floor view for a museum partner director.
 * In production, this page would be behind RBAC authentication.
 * =============================================================================
 */

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { MuseumFloorView } from "@/components/museum-floor-view";
import { RefreshCw } from "lucide-react";

function FloorContent() {
  const searchParams = useSearchParams();
  const museumId = searchParams.get("museum") || "cooper-hewitt";
  const museumName = searchParams.get("name") || undefined;

  return (
    <div className="min-h-screen bg-background">
      <MuseumFloorView
        museumId={museumId}
        museumName={museumName}
      />
    </div>
  );
}

export default function PartnerFloorPage() {
  return (
    <Suspense fallback={
      <div className="flex items-center justify-center h-screen text-muted-foreground">
        <RefreshCw className="w-5 h-5 animate-spin mr-2" />
        Loading floor dashboard...
      </div>
    }>
      <FloorContent />
    </Suspense>
  );
}
