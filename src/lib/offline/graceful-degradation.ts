/**
 * =============================================================================
 * GRACEFUL DEGRADATION ENGINE
 * =============================================================================
 *
 * When offline, the app degrades features transparently:
 *
 *   FULLY AVAILABLE:
 *     - Tour playback (audio + text)
 *     - Stop navigation (walking directions)
 *     - Floor plan maps (cached SVGs)
 *     - Stop images (cached)
 *     - Tour progress tracking
 *     - Pacing adjustments
 *
 *   DISABLED (with explanation):
 *     - Q&A (requires AI backend)
 *     - Generate new tour
 *     - Voice input
 *     - Share/export (queued for later)
 *
 *   QUEUED (synced when online):
 *     - Behavior analytics
 *     - Session updates
 *     - Feedback submission
 *     - Tour completion events
 *
 * Feature gates are reactive — they automatically unlock when online again.
 */

import { getTourDb } from "./tour-db";
import { getConnectivityMonitor } from "./connectivity";

// =============================================================================
// TYPES
// =============================================================================

export type FeatureStatus = "available" | "cached" | "disabled" | "queued";

export interface FeatureGate {
  id: string;
  label: string;
  status: FeatureStatus;
  /** Message shown to user when feature is limited */
  offlineMessage: string;
  /** Whether this feature requires network */
  requiresNetwork: boolean;
}

export interface DegradationState {
  /** Whether the app is in offline/degraded mode */
  isOfflineMode: boolean;
  /** Whether a tour is available offline */
  hasCachedTour: boolean;
  /** Feature gates */
  features: FeatureGate[];
  /** Quick lookups */
  canPlayAudio: boolean;
  canNavigate: boolean;
  canAskQuestions: boolean;
  canGenerateTour: boolean;
  canShareTour: boolean;
  canSubmitFeedback: boolean;
  canViewFloorPlan: boolean;
}

// =============================================================================
// FEATURE DEFINITIONS
// =============================================================================

const FEATURE_DEFINITIONS: Array<{
  id: string;
  label: string;
  requiresNetwork: boolean;
  offlineMessage: string;
  /** Check if available offline (tour-specific) */
  offlineCheck?: (tourId: string) => Promise<boolean>;
}> = [
  {
    id: "playAudio",
    label: "Audio playback",
    requiresNetwork: false,
    offlineMessage: "Audio plays from your downloaded tour",
    offlineCheck: async (tourId) => {
      const db = getTourDb();
      const count = await db.audio.where("tourId").equals(tourId).count();
      return count > 0;
    },
  },
  {
    id: "navigate",
    label: "Navigation",
    requiresNetwork: false,
    offlineMessage: "Directions are saved with your tour",
  },
  {
    id: "viewFloorPlan",
    label: "Floor plans",
    requiresNetwork: false,
    offlineMessage: "Floor plans are saved with your tour",
    offlineCheck: async (tourId) => {
      const db = getTourDb();
      const tour = await db.tours.get(tourId);
      if (!tour) return false;
      const plans = await db.floorPlans.where("museumId").equals(tour.museumId).count();
      return plans > 0;
    },
  },
  {
    id: "viewImages",
    label: "Artwork images",
    requiresNetwork: false,
    offlineMessage: "Images are saved with your tour",
    offlineCheck: async (tourId) => {
      const db = getTourDb();
      const count = await db.images.where("tourId").equals(tourId).count();
      return count > 0;
    },
  },
  {
    id: "askQuestions",
    label: "Ask questions (Q&A)",
    requiresNetwork: true,
    offlineMessage: "Questions need WiFi — available when you reconnect",
  },
  {
    id: "generateTour",
    label: "Generate new tour",
    requiresNetwork: true,
    offlineMessage: "New tours need WiFi to create",
  },
  {
    id: "voiceInput",
    label: "Voice input",
    requiresNetwork: true,
    offlineMessage: "Voice input needs WiFi for processing",
  },
  {
    id: "shareTour",
    label: "Share tour",
    requiresNetwork: true,
    offlineMessage: "Sharing will be available when you reconnect",
  },
  {
    id: "submitFeedback",
    label: "Feedback",
    requiresNetwork: false,
    offlineMessage: "Your feedback is saved and will sync when online",
  },
  {
    id: "analytics",
    label: "Visit tracking",
    requiresNetwork: false,
    offlineMessage: "Your visit is being tracked and will sync later",
  },
];

// =============================================================================
// DEGRADATION STATE BUILDER
// =============================================================================

/**
 * Compute the current degradation state for a tour.
 * Call this reactively when connectivity changes.
 */
export async function computeDegradationState(
  tourId?: string
): Promise<DegradationState> {
  const monitor = getConnectivityMonitor();
  const connectivity = monitor.getInfo();
  const isOfflineMode = connectivity.state === "offline" || connectivity.state === "intermittent";

  let hasCachedTour = false;
  if (tourId) {
    const db = getTourDb();
    const tour = await db.tours.get(tourId);
    hasCachedTour = tour?.status === "complete" || tour?.status === "partial";
  }

  const features: FeatureGate[] = [];

  for (const def of FEATURE_DEFINITIONS) {
    let status: FeatureStatus;

    if (!isOfflineMode) {
      // Online — everything works
      status = "available";
    } else if (def.requiresNetwork) {
      // Offline + requires network = disabled
      // Exception: feedback/analytics are queued
      if (def.id === "submitFeedback" || def.id === "analytics") {
        status = "queued";
      } else {
        status = "disabled";
      }
    } else {
      // Offline + doesn't require network = check cache
      if (tourId && def.offlineCheck) {
        const available = await def.offlineCheck(tourId);
        status = available ? "cached" : "disabled";
      } else if (hasCachedTour) {
        status = "cached";
      } else {
        status = "disabled";
      }
    }

    features.push({
      id: def.id,
      label: def.label,
      status,
      offlineMessage: def.offlineMessage,
      requiresNetwork: def.requiresNetwork,
    });
  }

  const getStatus = (id: string) =>
    features.find((f) => f.id === id)?.status ?? "disabled";

  return {
    isOfflineMode,
    hasCachedTour,
    features,
    canPlayAudio: getStatus("playAudio") !== "disabled",
    canNavigate: getStatus("navigate") !== "disabled",
    canAskQuestions: getStatus("askQuestions") !== "disabled",
    canGenerateTour: getStatus("generateTour") !== "disabled",
    canShareTour: getStatus("shareTour") !== "disabled",
    canSubmitFeedback: true, // Always true — queued when offline
    canViewFloorPlan: getStatus("viewFloorPlan") !== "disabled",
  };
}

/**
 * Get a user-friendly explanation of what works offline.
 * For the offline indicator component.
 */
export function getOfflineSummary(state: DegradationState): {
  available: string[];
  limited: string[];
  disabled: string[];
} {
  const available: string[] = [];
  const limited: string[] = [];
  const disabled: string[] = [];

  for (const feature of state.features) {
    switch (feature.status) {
      case "available":
      case "cached":
        available.push(feature.label);
        break;
      case "queued":
        limited.push(`${feature.label} (saved for later)`);
        break;
      case "disabled":
        disabled.push(feature.label);
        break;
    }
  }

  return { available, limited, disabled };
}
