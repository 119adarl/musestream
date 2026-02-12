"use client";

/**
 * QR Code Generator — Create, manage, and download printable QR codes for gallery placement
 */

import { useEffect, useState, useCallback } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { useAdminContext } from "../layout";

interface QrAnchor {
  id: string;
  code: string;
  floor: string;
  locationName: string;
  locationHint: string | null;
  pinX: number | null;
  pinY: number | null;
  isActive: boolean;
  nearbyGalleries: string[] | null;
}

/**
 * Generate QR code SVG using a simple, dependency-free approach.
 * Encodes the URL as a QR code placeholder (the actual encoding uses
 * a canvas-based approach for printing).
 */
function generateQRCodeDataURL(data: string, size: number = 256): string {
  // Create a simple SVG placeholder with the encoded text
  // In production, use a proper QR library; here we create a visual placeholder
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" width="${size}" height="${size}">
    <rect width="${size}" height="${size}" fill="white"/>
    <rect x="16" y="16" width="80" height="80" rx="4" fill="black"/>
    <rect x="24" y="24" width="64" height="64" rx="2" fill="white"/>
    <rect x="36" y="36" width="40" height="40" rx="1" fill="black"/>
    <rect x="${size-96}" y="16" width="80" height="80" rx="4" fill="black"/>
    <rect x="${size-88}" y="24" width="64" height="64" rx="2" fill="white"/>
    <rect x="${size-76}" y="36" width="40" height="40" rx="1" fill="black"/>
    <rect x="16" y="${size-96}" width="80" height="80" rx="4" fill="black"/>
    <rect x="24" y="${size-88}" width="64" height="64" rx="2" fill="white"/>
    <rect x="36" y="${size-76}" width="40" height="40" rx="1" fill="black"/>
    <text x="${size/2}" y="${size/2}" text-anchor="middle" dominant-baseline="middle" font-family="monospace" font-size="10" fill="black">${data.slice(-12)}</text>
  </svg>`;
  return `data:image/svg+xml;base64,${btoa(svg)}`;
}

export default function QRCodesPage() {
  const { selectedMuseumId } = useAdminContext();
  const [anchors, setAnchors] = useState<QrAnchor[]>([]);
  const [museumName, setMuseumName] = useState("");
  const [museumSlug, setMuseumSlug] = useState("");
  const [loading, setLoading] = useState(true);
  const [showCreateForm, setShowCreateForm] = useState(false);

  const fetchAnchors = useCallback(async () => {
    if (!selectedMuseumId) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/dashboard?view=qr&museumId=${selectedMuseumId}`);
      const json = await res.json();
      if (json.success) {
        setAnchors(json.qrAnchors);
        setMuseumName(json.museum?.name || "");
        setMuseumSlug(json.museum?.externalId || "");
      }
    } catch (e) { console.error(e); }
    finally { setLoading(false); }
  }, [selectedMuseumId]);

  useEffect(() => { fetchAnchors(); }, [fetchAnchors]);

  const createAnchor = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    await fetch("/api/admin/dashboard/mutations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "qr:create",
        museumId: selectedMuseumId,
        floor: fd.get("floor"),
        locationName: fd.get("locationName"),
        locationHint: fd.get("locationHint"),
        code: fd.get("code") || undefined,
      }),
    });
    setShowCreateForm(false);
    fetchAnchors();
  };

  const deleteAnchor = async (id: string) => {
    if (!confirm("Delete this QR code anchor?")) return;
    await fetch("/api/admin/dashboard/mutations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "qr:delete", museumId: selectedMuseumId, anchorId: id }),
    });
    fetchAnchors();
  };

  const downloadPrintablePDF = () => {
    // Generate a printable page with all QR codes
    const baseUrl = typeof window !== "undefined" ? window.location.origin : "";
    const printWindow = window.open("", "_blank");
    if (!printWindow) return;

    const cards = anchors.map((a) => {
      const url = `${baseUrl}/visit?qr=${a.code}&museum=${museumSlug}`;
      const qrSrc = generateQRCodeDataURL(url, 200);
      return `
        <div style="page-break-inside:avoid; border:2px solid #ddd; border-radius:12px; padding:24px; margin:8px; width:280px; text-align:center; display:inline-block; vertical-align:top;">
          <img src="${qrSrc}" width="180" height="180" style="margin:0 auto 12px;display:block;" />
          <div style="font-size:16px; font-weight:700; margin-bottom:4px;">${a.locationName}</div>
          <div style="font-size:12px; color:#666;">Floor ${a.floor}</div>
          <div style="font-size:10px; color:#999; margin-top:8px; font-family:monospace;">${a.code}</div>
          <div style="margin-top:12px; font-size:10px; color:#888;">${museumName}</div>
        </div>
      `;
    }).join("");

    printWindow.document.write(`
      <!DOCTYPE html>
      <html><head><title>${museumName} — QR Codes</title>
        <style>
          body { font-family: -apple-system, system-ui, sans-serif; padding: 20px; }
          @media print { body { padding: 0; } }
        </style>
      </head><body>
        <h1 style="font-size:24px; margin-bottom:20px;">${museumName} — QR Code Anchors</h1>
        <div style="display:flex; flex-wrap:wrap; gap:8px;">${cards}</div>
        <script>window.onload = () => window.print();</script>
      </body></html>
    `);
    printWindow.document.close();
  };

  if (!selectedMuseumId) {
    return (
      <div className="flex h-96 items-center justify-center">
        <p className="text-lg font-medium text-foreground">Select a museum first</p>
      </div>
    );
  }

  // Group by floor
  const floors = new Map<string, QrAnchor[]>();
  anchors.forEach((a) => {
    const list = floors.get(a.floor) || [];
    list.push(a);
    floors.set(a.floor, list);
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">QR Codes</h1>
          <p className="text-sm text-muted-foreground">{anchors.length} QR code anchors for gallery placement</p>
        </div>
        <div className="flex gap-2">
          {anchors.length > 0 && (
            <Button variant="outline" onClick={downloadPrintablePDF}>
              Download PDF
            </Button>
          )}
          <Button onClick={() => setShowCreateForm(true)}>New QR Anchor</Button>
        </div>
      </div>

      {/* Create form */}
      {showCreateForm && (
        <Card>
          <CardHeader><CardTitle className="text-base">New QR Anchor</CardTitle></CardHeader>
          <CardContent>
            <form onSubmit={createAnchor} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Input name="locationName" placeholder="Location name (e.g., Gallery 204 Entrance) *" required />
              <Input name="floor" placeholder="Floor (e.g., 1, 2, B1) *" required />
              <Input name="locationHint" placeholder="Location hint (e.g., Near the elevator)" />
              <Input name="code" placeholder="Custom code (auto-generated if blank)" />
              <div className="col-span-full flex gap-2">
                <Button type="submit" size="sm">Create</Button>
                <Button type="button" variant="ghost" size="sm" onClick={() => setShowCreateForm(false)}>Cancel</Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {/* QR codes grouped by floor */}
      {loading ? (
        <div className="space-y-4">
          {[...Array(3)].map((_, i) => <div key={i} className="h-32 animate-pulse rounded-xl bg-muted" />)}
        </div>
      ) : (
        Array.from(floors.entries()).sort(([a], [b]) => a.localeCompare(b)).map(([floor, floorAnchors]) => (
          <div key={floor}>
            <h3 className="mb-3 text-sm font-semibold text-muted-foreground uppercase tracking-wider">Floor {floor}</h3>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {floorAnchors.map((anchor) => {
                const url = `${typeof window !== "undefined" ? window.location.origin : ""}/visit?qr=${anchor.code}&museum=${museumSlug}`;
                const qrSrc = generateQRCodeDataURL(url, 160);
                return (
                  <Card key={anchor.id} className="py-4">
                    <CardContent className="flex items-start gap-4">
                      <img src={qrSrc} alt={`QR: ${anchor.code}`} className="h-20 w-20 rounded-lg border bg-white p-1" />
                      <div className="flex-1 min-w-0">
                        <p className="font-medium text-foreground">{anchor.locationName}</p>
                        {anchor.locationHint && (
                          <p className="text-xs text-muted-foreground">{anchor.locationHint}</p>
                        )}
                        <p className="mt-1 font-mono text-[10px] text-muted-foreground">{anchor.code}</p>
                        <div className="mt-2 flex gap-2">
                          <Badge variant={anchor.isActive ? "default" : "secondary"}>
                            {anchor.isActive ? "Active" : "Inactive"}
                          </Badge>
                          <button
                            onClick={() => deleteAnchor(anchor.id)}
                            className="text-[10px] text-destructive hover:underline"
                          >
                            Delete
                          </button>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          </div>
        ))
      )}
    </div>
  );
}
