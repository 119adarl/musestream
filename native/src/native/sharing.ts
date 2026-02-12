/**
 * =============================================================================
 * NATIVE SHARING — iOS Share Sheet / Android Share Intent
 * =============================================================================
 *
 * Uses expo-sharing for native share dialogs:
 *   - Share tour links
 *   - Share tour summaries as images
 *   - Share shareable cards with artwork highlights
 *
 * Falls back to Clipboard if sharing is unavailable.
 */

import { Share, Platform } from "react-native";
import * as Sharing from "expo-sharing";
import * as FileSystem from "expo-file-system";
import * as Haptics from "expo-haptics";

// =============================================================================
// TYPES
// =============================================================================

export interface ShareContent {
  /** Title for the share sheet */
  title: string;
  /** Primary message / description */
  message: string;
  /** URL to share */
  url?: string;
  /** Image URL to include (will be downloaded first) */
  imageUrl?: string;
}

// =============================================================================
// SHARE FUNCTIONS
// =============================================================================

/**
 * Share a tour link with the native share sheet.
 */
export async function shareTourLink(params: {
  museumName: string;
  tourId: string;
  stopsCompleted?: number;
  totalStops?: number;
}): Promise<boolean> {
  const url = `https://musestream.app/visit?tour=${params.tourId}`;
  const message = params.stopsCompleted
    ? `I just completed ${params.stopsCompleted}/${params.totalStops} stops at ${params.museumName} with MuseStream!`
    : `Check out this audio tour of ${params.museumName} on MuseStream!`;

  return shareContent({
    title: `MuseStream — ${params.museumName}`,
    message,
    url,
  });
}

/**
 * Share a specific artwork/stop.
 */
export async function shareArtwork(params: {
  title: string;
  artistName?: string;
  museumName: string;
  imageUrl?: string;
  stopId: string;
  museumId: string;
}): Promise<boolean> {
  const url = `https://musestream.app/visit?museum=${params.museumId}&stop=${params.stopId}`;
  const artist = params.artistName ? ` by ${params.artistName}` : "";
  const message = `"${params.title}"${artist} at ${params.museumName} — hear the story on MuseStream`;

  return shareContent({
    title: params.title,
    message,
    url,
    imageUrl: params.imageUrl,
  });
}

/**
 * Share an image file (e.g., visit summary card).
 */
export async function shareImage(params: {
  imageUri: string; // Local file URI
  title: string;
  message?: string;
}): Promise<boolean> {
  try {
    const isAvailable = await Sharing.isAvailableAsync();
    if (!isAvailable) {
      return shareContent({ title: params.title, message: params.message || params.title });
    }

    await Sharing.shareAsync(params.imageUri, {
      mimeType: "image/png",
      dialogTitle: params.title,
      UTI: "public.png",
    });

    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    return true;
  } catch {
    return false;
  }
}

// =============================================================================
// CORE SHARE FUNCTION
// =============================================================================

async function shareContent(content: ShareContent): Promise<boolean> {
  try {
    // If we have an image URL, try to share it natively via expo-sharing
    if (content.imageUrl) {
      const isAvailable = await Sharing.isAvailableAsync();
      if (isAvailable) {
        const localUri = `${FileSystem.cacheDirectory}share-image-${Date.now()}.jpg`;
        const download = await FileSystem.downloadAsync(content.imageUrl, localUri);

        await Sharing.shareAsync(download.uri, {
          mimeType: "image/jpeg",
          dialogTitle: content.title,
        });

        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        return true;
      }
    }

    // Standard text/URL sharing via React Native Share API
    const shareMessage = content.url
      ? `${content.message}\n\n${content.url}`
      : content.message;

    const result = await Share.share(
      Platform.OS === "ios"
        ? {
            message: content.message,
            url: content.url,
          }
        : {
            title: content.title,
            message: shareMessage,
          },
      {
        dialogTitle: content.title,
        subject: content.title, // For email sharing
      }
    );

    if (result.action === Share.sharedAction) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      return true;
    }

    return false;
  } catch (error) {
    console.warn("Share failed:", error);
    return false;
  }
}
