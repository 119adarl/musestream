"use client";

/**
 * Wayfinding Editor — Visual floor plan editor with drag-drop waypoints
 */

import { useEffect, useState, useCallback, useRef } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useAdminContext } from "../layout";

interface FloorPlan {
  id: string;
  floor: string;
  floorLabel: string | null;
  imageUrl: string;
  imageWidth: number;
  imageHeight: number;
}

interface WaypointPin {
  id: string;
  type: "object" | "anchor";
  title: string;
  pinFloor: string | null;
  pinX: number | null;
  pinY: number | null;
  extra?: string;
}

export default function WayfindingPage() {
  const { selectedMuseumId } = useAdminContext();
  const [floorplans, setFloorplans] = useState<FloorPlan[]>([]);
  const [pins, setPins] = useState<WaypointPin[]>([]);
  const [selectedFloor, setSelectedFloor] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [draggingPin, setDraggingPin] = useState<string | null>(null);
  const canvasRef = useRef<HTMLDivElement>(null);

  const fetchWayfinding = useCallback(async () => {
    if (!selectedMuseumId) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/dashboard?view=wayfinding&museumId=${selectedMuseumId}`);
      const json = await res.json();
      if (json.success) {
        setFloorplans(json.floorplans);

        // Merge objects and anchors into pins
        const objPins: WaypointPin[] = (json.objects || []).map((o: Record<string, unknown>) => ({
          id: o.id as string,
          type: "object" as const,
          title: o.title as string,
          pinFloor: o.pinFloor as string,
          pinX: o.pinX as number,
          pinY: o.pinY as number,
          extra: o.galleryLocation as string,
        }));
        const anchorPins: WaypointPin[] = (json.anchors || []).map((a: Record<string, unknown>) => ({
          id: a.id as string,
          type: "anchor" as const,
          title: a.locationName as string,
          pinFloor: a.floor as string,
          pinX: a.pinX as number,
          pinY: a.pinY as number,
          extra: a.code as string,
        }));
        setPins([...objPins, ...anchorPins]);

        if (json.floorplans.length > 0 && !selectedFloor) {
          setSelectedFloor(json.floorplans[0].floor);
        }
      }
    } catch (e) { console.error(e); }
    finally { setLoading(false); }
  }, [selectedMuseumId, selectedFloor]);

  useEffect(() => { fetchWayfinding(); }, [fetchWayfinding]);

  const currentFloorplan = floorplans.find((f) => f.floor === selectedFloor);
  const currentPins = pins.filter((p) => p.pinFloor === selectedFloor);
  const unplacedPins = pins.filter((p) => !p.pinFloor || (p.pinX === null && p.pinY === null));

  const handleDrop = async (pinId: string, x: number, y: number) => {
    if (!canvasRef.current || !currentFloorplan) return;

    const rect = canvasRef.current.getBoundingClientRect();
    const relX = (x - rect.left) / rect.width;
    const relY = (y - rect.top) / rect.height;

    // Clamp to 0-1
    const pinX = Math.max(0, Math.min(1, relX));
    const pinY = Math.max(0, Math.min(1, relY));

    const pin = pins.find((p) => p.id === pinId);
    if (!pin) return;

    const action = pin.type === "object" ? "wayfinding:update-pin" : "wayfinding:update-anchor";
    const idKey = pin.type === "object" ? "objectId" : "anchorId";

    await fetch("/api/admin/dashboard/mutations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action,
        museumId: selectedMuseumId,
        [idKey]: pinId,
        pinFloor: selectedFloor,
        pinX,
        pinY,
      }),
    });

    // Update local state
    setPins((prev) =>
      prev.map((p) =>
        p.id === pinId ? { ...p, pinFloor: selectedFloor, pinX, pinY } : p
      )
    );
    setDraggingPin(null);
  };

  if (!selectedMuseumId) {
    return (
      <div className="flex h-96 items-center justify-center">
        <p className="text-lg font-medium text-foreground">Select a museum first</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-foreground">Wayfinding Editor</h1>
        <p className="text-sm text-muted-foreground">Drag and drop objects and QR anchors onto your floor plans.</p>
      </div>

      {/* Floor selector */}
      {floorplans.length > 0 && (
        <div className="flex gap-2">
          {floorplans.map((fp) => (
            <Button
              key={fp.floor}
              variant={selectedFloor === fp.floor ? "default" : "outline"}
              size="sm"
              onClick={() => setSelectedFloor(fp.floor)}
            >
              {fp.floorLabel || `Floor ${fp.floor}`}
            </Button>
          ))}
        </div>
      )}

      {loading ? (
        <div className="h-96 animate-pulse rounded-xl bg-muted" />
      ) : floorplans.length === 0 ? (
        <Card>
          <CardContent className="py-16 text-center">
            <p className="text-lg font-medium text-foreground">No floor plans uploaded</p>
            <p className="mt-1 text-sm text-muted-foreground">Upload floor plan images in your museum profile to use the wayfinding editor.</p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_280px]">
          {/* Floor plan canvas */}
          <Card className="overflow-hidden">
            <CardHeader className="pb-2">
              <CardTitle className="text-base">
                {currentFloorplan?.floorLabel || `Floor ${selectedFloor}`}
              </CardTitle>
              <CardDescription>
                {currentPins.length} pins placed · Click to move, drag from the sidebar to place new pins
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div
                ref={canvasRef}
                className="relative aspect-[4/3] w-full overflow-hidden rounded-lg border bg-white"
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  const pinId = e.dataTransfer.getData("pinId");
                  if (pinId) handleDrop(pinId, e.clientX, e.clientY);
                }}
              >
                {/* Floor plan image */}
                {currentFloorplan && (
                  <img
                    src={currentFloorplan.imageUrl}
                    alt={`Floor ${selectedFloor}`}
                    className="absolute inset-0 h-full w-full object-contain"
                    draggable={false}
                  />
                )}

                {/* Placed pins */}
                {currentPins
                  .filter((p) => p.pinX !== null && p.pinY !== null)
                  .map((pin) => (
                    <div
                      key={pin.id}
                      className={`absolute z-10 -translate-x-1/2 -translate-y-1/2 cursor-move transition-transform hover:scale-110 ${
                        draggingPin === pin.id ? "scale-125 opacity-70" : ""
                      }`}
                      style={{ left: `${(pin.pinX || 0) * 100}%`, top: `${(pin.pinY || 0) * 100}%` }}
                      draggable
                      onDragStart={(e) => {
                        setDraggingPin(pin.id);
                        e.dataTransfer.setData("pinId", pin.id);
                      }}
                      onDragEnd={() => setDraggingPin(null)}
                      title={pin.title}
                    >
                      <div className={`flex h-6 w-6 items-center justify-center rounded-full border-2 border-white shadow-md text-[10px] font-bold text-white ${
                        pin.type === "object" ? "bg-blue-500" : "bg-orange-500"
                      }`}>
                        {pin.type === "object" ? "O" : "Q"}
                      </div>
                    </div>
                  ))}
              </div>
            </CardContent>
          </Card>

          {/* Sidebar — unplaced pins + legend */}
          <div className="space-y-4">
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm">Legend</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                <div className="flex items-center gap-2 text-xs">
                  <div className="h-3 w-3 rounded-full bg-blue-500" />
                  <span>Artwork / Object</span>
                </div>
                <div className="flex items-center gap-2 text-xs">
                  <div className="h-3 w-3 rounded-full bg-orange-500" />
                  <span>QR Anchor</span>
                </div>
              </CardContent>
            </Card>

            {unplacedPins.length > 0 && (
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm">Unplaced ({unplacedPins.length})</CardTitle>
                  <CardDescription className="text-xs">Drag these onto the floor plan</CardDescription>
                </CardHeader>
                <CardContent className="max-h-64 overflow-y-auto space-y-1">
                  {unplacedPins.slice(0, 30).map((pin) => (
                    <div
                      key={pin.id}
                      className="flex items-center gap-2 rounded-md px-2 py-1.5 text-xs hover:bg-muted cursor-grab transition-colors"
                      draggable
                      onDragStart={(e) => {
                        setDraggingPin(pin.id);
                        e.dataTransfer.setData("pinId", pin.id);
                      }}
                      onDragEnd={() => setDraggingPin(null)}
                    >
                      <Badge variant={pin.type === "object" ? "default" : "secondary"} className="text-[10px]">
                        {pin.type === "object" ? "Art" : "QR"}
                      </Badge>
                      <span className="truncate">{pin.title}</span>
                    </div>
                  ))}
                  {unplacedPins.length > 30 && (
                    <p className="px-2 text-[10px] text-muted-foreground">+{unplacedPins.length - 30} more</p>
                  )}
                </CardContent>
              </Card>
            )}

            {/* Placed pins list */}
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm">Placed on This Floor ({currentPins.filter(p => p.pinX !== null).length})</CardTitle>
              </CardHeader>
              <CardContent className="max-h-48 overflow-y-auto space-y-1">
                {currentPins
                  .filter((p) => p.pinX !== null)
                  .slice(0, 20)
                  .map((pin) => (
                    <div key={pin.id} className="flex items-center gap-2 rounded-md px-2 py-1 text-xs text-muted-foreground">
                      <div className={`h-2 w-2 rounded-full ${pin.type === "object" ? "bg-blue-500" : "bg-orange-500"}`} />
                      <span className="truncate">{pin.title}</span>
                    </div>
                  ))}
              </CardContent>
            </Card>
          </div>
        </div>
      )}
    </div>
  );
}
