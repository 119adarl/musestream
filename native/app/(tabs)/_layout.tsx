/**
 * =============================================================================
 * TAB NAVIGATOR — Bottom tab bar matching iOS/Android conventions
 * =============================================================================
 *
 * Tabs:
 *   1. Explore   — Museum discovery + tour start (≈ web /start)
 *   2. Visit     — Active tour screen (≈ web /visit)
 *   3. History   — Past tours and bookmarks (≈ web /history)
 *   4. Settings  — Account, billing, preferences (≈ web /settings)
 */

import { Tabs } from "expo-router";
import { Platform } from "react-native";
import { Compass, Headphones, Clock, Settings } from "lucide-react-native";

const TAB_COLORS = {
  active: "#8B4513",
  inactive: "#8B7E72",
  background: Platform.OS === "ios" ? "#F7F5F2" : "#FFFFFF",
};

export default function TabLayout() {
  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: TAB_COLORS.active,
        tabBarInactiveTintColor: TAB_COLORS.inactive,
        tabBarStyle: {
          backgroundColor: TAB_COLORS.background,
          borderTopColor: "#E8E2DB",
          borderTopWidth: 1,
          paddingBottom: Platform.OS === "ios" ? 28 : 8,
          paddingTop: 8,
          height: Platform.OS === "ios" ? 88 : 64,
        },
        tabBarLabelStyle: {
          fontFamily: "DMSans-Medium",
          fontSize: 11,
        },
        headerShown: false,
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: "Explore",
          tabBarIcon: ({ color, size }) => (
            <Compass color={color} size={size} />
          ),
        }}
      />
      <Tabs.Screen
        name="visit"
        options={{
          title: "Tour",
          tabBarIcon: ({ color, size }) => (
            <Headphones color={color} size={size} />
          ),
        }}
      />
      <Tabs.Screen
        name="history"
        options={{
          title: "History",
          tabBarIcon: ({ color, size }) => (
            <Clock color={color} size={size} />
          ),
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          title: "Settings",
          tabBarIcon: ({ color, size }) => (
            <Settings color={color} size={size} />
          ),
        }}
      />
    </Tabs>
  );
}
