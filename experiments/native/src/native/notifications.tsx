/**
 * =============================================================================
 * PUSH NOTIFICATIONS — Tour reminders & museum alerts
 * =============================================================================
 *
 * Uses expo-notifications for:
 *   - Push notifications (Expo Push Service → APNs/FCM)
 *   - Local notifications (tour reminders, nearby museum alerts)
 *   - Notification categories (with actions: "Start Tour", "Dismiss")
 *   - Background notification handling
 *
 * Push token registration flow:
 *   1. User grants permission
 *   2. Get Expo push token
 *   3. Send to backend: POST /api/notifications/register
 *   4. Backend stores token for targeting
 */

import React, {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  useCallback,
} from "react";
import { Platform, AppState } from "react-native";
import * as Notifications from "expo-notifications";
import * as Device from "expo-device";
import Constants from "expo-constants";
import { useRouter } from "expo-router";
import { apiClient } from "./api-client";

// =============================================================================
// NOTIFICATION CONFIGURATION
// =============================================================================

// Set default notification handler (shows notification when app is foregrounded)
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

// =============================================================================
// TYPES
// =============================================================================

interface NotificationContextValue {
  /** Expo push token for this device */
  pushToken: string | null;
  /** Whether push permissions are granted */
  hasPermission: boolean;
  /** Request push notification permission */
  requestPermission: () => Promise<boolean>;
  /** Schedule a local tour reminder */
  scheduleTourReminder: (params: {
    museumName: string;
    tourId: string;
    triggerAt: Date;
  }) => Promise<string>;
  /** Cancel a scheduled notification */
  cancelNotification: (id: string) => Promise<void>;
  /** Schedule a "nearby museum" alert */
  scheduleMuseumAlert: (params: {
    museumName: string;
    museumId: string;
    message: string;
  }) => Promise<void>;
}

const NotificationContext = createContext<NotificationContextValue | null>(null);

// =============================================================================
// HELPERS
// =============================================================================

async function registerForPushNotifications(): Promise<string | null> {
  if (!Device.isDevice) {
    console.log("Push notifications require a physical device");
    return null;
  }

  // Check existing permissions
  const { status: existingStatus } = await Notifications.getPermissionsAsync();
  let finalStatus = existingStatus;

  if (existingStatus !== "granted") {
    const { status } = await Notifications.requestPermissionsAsync();
    finalStatus = status;
  }

  if (finalStatus !== "granted") {
    return null;
  }

  // Android: create notification channel
  if (Platform.OS === "android") {
    await Notifications.setNotificationChannelAsync("tour-reminders", {
      name: "Tour Reminders",
      importance: Notifications.AndroidImportance.HIGH,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: "#8B4513",
      sound: "tour-reminder.wav",
    });

    await Notifications.setNotificationChannelAsync("museum-alerts", {
      name: "Museum Alerts",
      importance: Notifications.AndroidImportance.DEFAULT,
      lightColor: "#6B8E6B",
    });
  }

  // Get Expo push token
  const projectId = Constants.expoConfig?.extra?.eas?.projectId;
  const tokenData = await Notifications.getExpoPushTokenAsync({
    projectId,
  });

  return tokenData.data;
}

// =============================================================================
// PROVIDER
// =============================================================================

export function NotificationProvider({ children }: { children: React.ReactNode }) {
  const [pushToken, setPushToken] = useState<string | null>(null);
  const [hasPermission, setHasPermission] = useState(false);
  const notificationListener = useRef<Notifications.EventSubscription | null>(null);
  const responseListener = useRef<Notifications.EventSubscription | null>(null);
  const router = useRouter();

  useEffect(() => {
    // Register for push notifications
    registerForPushNotifications().then((token) => {
      if (token) {
        setPushToken(token);
        setHasPermission(true);

        // Register token with backend
        apiClient
          .post("/notifications/register", { token, platform: Platform.OS })
          .catch((e) => console.warn("Failed to register push token:", e));
      }
    });

    // Listen for incoming notifications while app is foregrounded
    notificationListener.current = Notifications.addNotificationReceivedListener(
      (notification) => {
        console.log("Notification received:", notification.request.content.title);
      }
    );

    // Listen for notification interactions (user tapped notification)
    responseListener.current = Notifications.addNotificationResponseReceivedListener(
      (response) => {
        const data = response.notification.request.content.data;
        if (data?.type === "tour_reminder" && data?.tourId) {
          router.push(`/visit/${data.tourId}`);
        } else if (data?.type === "museum_alert" && data?.museumId) {
          router.push(`/visit/${data.museumId}`);
        }
      }
    );

    return () => {
      if (notificationListener.current) {
        Notifications.removeNotificationSubscription(notificationListener.current);
      }
      if (responseListener.current) {
        Notifications.removeNotificationSubscription(responseListener.current);
      }
    };
  }, [router]);

  const requestPermission = useCallback(async () => {
    const token = await registerForPushNotifications();
    if (token) {
      setPushToken(token);
      setHasPermission(true);
      return true;
    }
    return false;
  }, []);

  const scheduleTourReminder = useCallback(
    async (params: { museumName: string; tourId: string; triggerAt: Date }) => {
      const id = await Notifications.scheduleNotificationAsync({
        content: {
          title: "Tour Reminder",
          body: `Your tour at ${params.museumName} starts soon! Put on your headphones.`,
          data: { type: "tour_reminder", tourId: params.tourId },
          sound: "tour-reminder.wav",
          ...(Platform.OS === "android" && { channelId: "tour-reminders" }),
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DATE,
          date: params.triggerAt,
        },
      });
      return id;
    },
    []
  );

  const cancelNotification = useCallback(async (id: string) => {
    await Notifications.cancelScheduledNotificationAsync(id);
  }, []);

  const scheduleMuseumAlert = useCallback(
    async (params: { museumName: string; museumId: string; message: string }) => {
      await Notifications.scheduleNotificationAsync({
        content: {
          title: params.museumName,
          body: params.message,
          data: { type: "museum_alert", museumId: params.museumId },
          ...(Platform.OS === "android" && { channelId: "museum-alerts" }),
        },
        trigger: null, // Immediate
      });
    },
    []
  );

  return (
    <NotificationContext.Provider
      value={{
        pushToken,
        hasPermission,
        requestPermission,
        scheduleTourReminder,
        cancelNotification,
        scheduleMuseumAlert,
      }}
    >
      {children}
    </NotificationContext.Provider>
  );
}

export function useNotifications() {
  const ctx = useContext(NotificationContext);
  if (!ctx) throw new Error("useNotifications must be used within NotificationProvider");
  return ctx;
}
