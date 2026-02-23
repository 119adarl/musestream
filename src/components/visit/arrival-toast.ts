/**
 * Arrival proximity check — detects when the user is near the next stop.
 *
 * Returns the stop name if the user is within `thresholdFP` (normalized
 * floorplan distance) of the next stop's pin position, or null.
 *
 * 20 meters ≈ 0.02 in a ~1000m-wide museum, but we use 0.04 to account
 * for GPS jitter and the fact that museums vary in size.
 */

import type { FloorplanPosition } from "@/lib/map/geo-transform";
import type { VisitPlanStop } from "@/types/tour";

const ARRIVAL_THRESHOLD_FP = 0.04;

export function checkArrivalProximity(
  userPos: FloorplanPosition | null,
  stops: VisitPlanStop[],
  currentStopIndex: number,
): { arrived: boolean; stopName: string; stopIndex: number } | null {
  if (!userPos) return null;

  const nextIndex = currentStopIndex + 1;
  if (nextIndex >= stops.length) return null;

  const nextStop = stops[nextIndex];
  const pinX = nextStop.pinX;
  const pinY = nextStop.pinY;
  const pinFloor = nextStop.pinFloor;

  if (pinX == null || pinY == null || pinX < 0 || pinY < 0) return null;
  if (pinFloor && pinFloor !== userPos.floor) return null;

  const dist = Math.hypot(userPos.x - pinX, userPos.y - pinY);

  if (dist <= ARRIVAL_THRESHOLD_FP) {
    return {
      arrived: true,
      stopName: nextStop.title,
      stopIndex: nextIndex,
    };
  }

  return null;
}
