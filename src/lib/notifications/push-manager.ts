/**
 * =============================================================================
 * PUSH NOTIFICATION MANAGER — Web Push API Integration
 * =============================================================================
 *
 * Opt-in notification system requested AFTER first successful tour.
 * Content is always warm and specific — never generic marketing.
 * Each notification references something personal from the visitor's journey.
 *
 * Notification types:
 *   - exhibition_ending   — 3 days before a relevant exhibition closes
 *   - new_exhibition      — matches art personality
 *   - inactivity_nudge    — gentle after 30 days
 *   - weekend_suggestion  — Saturday morning personalized nudge
 *
 * Users get granular opt-in/out per notification type.
 * =============================================================================
 */

import type { ArtJourneyProfile } from "../journey/art-journey";
import type { ExhibitionInfo } from "../journey/post-tour-cliffhangers";

// =============================================================================
// TYPES
// =============================================================================

export type NotificationType =
  | "exhibition_ending"
  | "new_exhibition"
  | "inactivity_nudge"
  | "weekend_suggestion";

export interface NotificationPreferences {
  /** Master switch */
  enabled: boolean;
  /** Per-type opt-in */
  types: Record<NotificationType, boolean>;
  /** Push subscription (serialized PushSubscription) */
  subscription?: PushSubscriptionData;
  /** When permission was granted */
  grantedAt?: string;
}

export interface PushSubscriptionData {
  endpoint: string;
  keys: {
    p256dh: string;
    auth: string;
  };
}

export interface NotificationPayload {
  type: NotificationType;
  title: string;
  body: string;
  /** Deep-link URL within the app */
  url: string;
  /** Personalization context */
  personalRef?: string;
  icon?: string;
}

// =============================================================================
// STORAGE
// =============================================================================

const PREFS_KEY = "musestream-notification-prefs";

function isServer(): boolean {
  return typeof window === "undefined";
}

export function loadNotificationPreferences(): NotificationPreferences {
  if (isServer()) return createDefaultPreferences();
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (raw) return JSON.parse(raw) as NotificationPreferences;
  } catch {
    /* ignore */
  }
  return createDefaultPreferences();
}

export function saveNotificationPreferences(prefs: NotificationPreferences): void {
  if (isServer()) return;
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {
    /* ignore */
  }
}

export function createDefaultPreferences(): NotificationPreferences {
  return {
    enabled: false,
    types: {
      exhibition_ending: true,
      new_exhibition: true,
      inactivity_nudge: true,
      weekend_suggestion: true,
    },
  };
}

// =============================================================================
// PERMISSION FLOW
// =============================================================================

export function canRequestPermission(): boolean {
  if (isServer()) return false;
  return "Notification" in window && "serviceWorker" in navigator;
}

export function getPermissionState(): NotificationPermission | "unsupported" {
  if (!canRequestPermission()) return "unsupported";
  return Notification.permission;
}

export async function requestPushPermission(): Promise<{
  granted: boolean;
  subscription?: PushSubscriptionData;
}> {
  if (!canRequestPermission()) return { granted: false };

  const permission = await Notification.requestPermission();
  if (permission !== "granted") return { granted: false };

  try {
    const registration = await navigator.serviceWorker.ready;
    const subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: getVapidPublicKey(),
    });

    const json = subscription.toJSON();
    const data: PushSubscriptionData = {
      endpoint: json.endpoint || "",
      keys: {
        p256dh: json.keys?.p256dh || "",
        auth: json.keys?.auth || "",
      },
    };

    return { granted: true, subscription: data };
  } catch {
    return { granted: true };
  }
}

function getVapidPublicKey(): string | undefined {
  if (isServer()) return undefined;
  return (
    (typeof process !== "undefined" &&
      process.env?.NEXT_PUBLIC_VAPID_PUBLIC_KEY) ||
    undefined
  );
}

// =============================================================================
// OPT-IN / OPT-OUT
// =============================================================================

export function updateTypePreference(
  prefs: NotificationPreferences,
  type: NotificationType,
  enabled: boolean,
): NotificationPreferences {
  return {
    ...prefs,
    types: {
      ...prefs.types,
      [type]: enabled,
    },
  };
}

export function disableAllNotifications(
  prefs: NotificationPreferences,
): NotificationPreferences {
  return {
    ...prefs,
    enabled: false,
  };
}

// =============================================================================
// NOTIFICATION CONTENT GENERATORS
// =============================================================================

export function generateExhibitionEndingNotification(
  exhibition: ExhibitionInfo,
  profile: ArtJourneyProfile,
): NotificationPayload {
  const museumRef = profile.museumsVisited.length > 0
    ? profile.museumsVisited[profile.museumsVisited.length - 1].museumName
    : "the museum";
  const favoriteRef = profile.favoriteArtworks.length > 0
    ? profile.favoriteArtworks[0].title
    : undefined;

  const body = favoriteRef
    ? `"${exhibition.name}" closes in 3 days. Since you loved "${favoriteRef}", this exhibition is practically made for you.`
    : `"${exhibition.name}" closes in 3 days. Based on your interests, you won't want to miss it.`;

  return {
    type: "exhibition_ending",
    title: "Exhibition ending soon",
    body,
    url: `/visit?museum=${encodeURIComponent(museumRef)}`,
    personalRef: favoriteRef,
    icon: "🎨",
  };
}

export function generateNewExhibitionNotification(
  exhibition: ExhibitionInfo,
  profile: ArtJourneyProfile,
): NotificationPayload {
  const personality = profile.personality.type;
  const body = `"${exhibition.name}" just opened, and as ${personality === "The Scholar" ? "a scholar" : personality === "The Explorer" ? "an explorer" : "someone who loves art"}, I think you'll find it fascinating.`;

  return {
    type: "new_exhibition",
    title: "New exhibition alert",
    body,
    url: "/start",
    personalRef: personality,
    icon: "✨",
  };
}

export function generateInactivityNudge(
  profile: ArtJourneyProfile,
): NotificationPayload {
  const lastVisit = profile.museumsVisited.length > 0
    ? profile.museumsVisited[profile.museumsVisited.length - 1]
    : undefined;
  const museumName = lastVisit?.museumName || "the museum";
  const artworkCount = profile.totalArtworksSeen;

  const body = lastVisit
    ? `It's been a while! There are new artworks on display at ${museumName} since your last visit. Your journey of ${artworkCount} artworks is waiting to continue.`
    : `Your art journey awaits. Ready to discover something beautiful today?`;

  return {
    type: "inactivity_nudge",
    title: "We found something for you",
    body,
    url: "/start",
    personalRef: museumName,
    icon: "🏛️",
  };
}

export function generateWeekendSuggestion(
  profile: ArtJourneyProfile,
  museumName?: string,
): NotificationPayload {
  const favMuseum = museumName ||
    (profile.museumsVisited.length > 0
      ? profile.museumsVisited[profile.museumsVisited.length - 1].museumName
      : "your nearest museum");

  const personality = profile.personality.type;
  const personalLine = personality === "The Contemplator"
    ? "A quiet morning, a peaceful gallery — your kind of Saturday."
    : personality === "The Explorer"
    ? "Perfect day to discover a new corner of the collection."
    : `${favMuseum} has something new I want to show you.`;

  return {
    type: "weekend_suggestion",
    title: "Perfect museum weather today",
    body: personalLine,
    url: `/visit?museum=${encodeURIComponent(favMuseum)}`,
    personalRef: favMuseum,
    icon: "☀️",
  };
}

// =============================================================================
// ELIGIBILITY CHECKS
// =============================================================================

export function shouldRequestPermission(profile: ArtJourneyProfile): boolean {
  return profile.toursCompleted >= 1;
}

export function shouldSendInactivityNudge(
  profile: ArtJourneyProfile,
  now: Date = new Date(),
): boolean {
  if (profile.museumsVisited.length === 0) return false;
  const lastDate = new Date(
    profile.museumsVisited[profile.museumsVisited.length - 1].visitDate,
  );
  const daysSince = (now.getTime() - lastDate.getTime()) / (1000 * 60 * 60 * 24);
  return daysSince >= 30;
}

export function shouldSendWeekendSuggestion(now: Date = new Date()): boolean {
  return now.getDay() === 6; // Saturday
}

// =============================================================================
// TYPE LABELS (for settings UI)
// =============================================================================

export const NOTIFICATION_TYPE_LABELS: Record<
  NotificationType,
  { label: string; description: string }
> = {
  exhibition_ending: {
    label: "Exhibition ending soon",
    description: "3 days before a relevant exhibition closes",
  },
  new_exhibition: {
    label: "New exhibition alerts",
    description: "When a new exhibition matches your interests",
  },
  inactivity_nudge: {
    label: "Gentle reminders",
    description: "A nudge after 30 days with new things to see",
  },
  weekend_suggestion: {
    label: "Weekend suggestions",
    description: "Saturday morning museum inspiration",
  },
};
