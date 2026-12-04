/**
 * =============================================================================
 * SETTINGS TAB — Account, billing, preferences
 * =============================================================================
 */

import { View, Text, ScrollView, TouchableOpacity, Alert, Linking } from "react-native";
import { useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  User,
  CreditCard,
  Bell,
  Volume2,
  Globe,
  Shield,
  LogOut,
  ChevronRight,
  ExternalLink,
} from "lucide-react-native";
import { useNativeAuth } from "@/src/hooks/use-native-auth";
import Constants from "expo-constants";

interface SettingsRow {
  icon: React.ReactNode;
  label: string;
  subtitle?: string;
  onPress: () => void;
  destructive?: boolean;
}

export default function SettingsScreen() {
  const router = useRouter();
  const { user, isAuthenticated, signOut } = useNativeAuth();

  const handleSignOut = () => {
    Alert.alert("Sign Out", "Are you sure you want to sign out?", [
      { text: "Cancel", style: "cancel" },
      { text: "Sign Out", style: "destructive", onPress: signOut },
    ]);
  };

  const sections: { title: string; rows: SettingsRow[] }[] = [
    {
      title: "Account",
      rows: [
        ...(isAuthenticated
          ? [
              {
                icon: <User color="#6B5E52" size={20} />,
                label: user?.name || "Profile",
                subtitle: user?.email || undefined,
                onPress: () => router.push("/auth/login"),
              },
              {
                icon: <CreditCard color="#6B5E52" size={20} />,
                label: "Billing & Subscription",
                subtitle: `${user?.planId === "pro" ? "Pro" : user?.planId === "plus" ? "Plus" : "Free"} plan`,
                onPress: () => {
                  const apiUrl = Constants.expoConfig?.extra?.apiUrl || "https://musestream.app";
                  Linking.openURL(`${apiUrl.replace("/api", "")}/settings/billing`);
                },
              },
            ]
          : [
              {
                icon: <User color="#6B5E52" size={20} />,
                label: "Sign In",
                subtitle: "Sync tours across devices",
                onPress: () => router.push("/auth/login"),
              },
            ]),
      ],
    },
    {
      title: "Preferences",
      rows: [
        {
          icon: <Volume2 color="#6B5E52" size={20} />,
          label: "Audio & Voice",
          subtitle: "Guide character, pacing, volume",
          onPress: () => Alert.alert("Coming Soon"),
        },
        {
          icon: <Globe color="#6B5E52" size={20} />,
          label: "Language",
          subtitle: "Tour narration language",
          onPress: () => Alert.alert("Coming Soon"),
        },
        {
          icon: <Bell color="#6B5E52" size={20} />,
          label: "Notifications",
          subtitle: "Tour reminders, museum alerts",
          onPress: () => Alert.alert("Coming Soon"),
        },
      ],
    },
    {
      title: "About",
      rows: [
        {
          icon: <Shield color="#6B5E52" size={20} />,
          label: "Privacy Policy",
          onPress: () => Linking.openURL("https://musestream.app/privacy"),
        },
        {
          icon: <ExternalLink color="#6B5E52" size={20} />,
          label: "Terms of Service",
          onPress: () => Linking.openURL("https://musestream.app/terms"),
        },
      ],
    },
  ];

  if (isAuthenticated) {
    sections.push({
      title: "",
      rows: [
        {
          icon: <LogOut color="#DC2626" size={20} />,
          label: "Sign Out",
          onPress: handleSignOut,
          destructive: true,
        },
      ],
    });
  }

  return (
    <SafeAreaView className="flex-1 bg-museum-100">
      <View className="px-5 pt-4 pb-2">
        <Text className="font-serif text-2xl text-museum-800">Settings</Text>
      </View>

      <ScrollView className="flex-1" contentContainerClassName="px-5 pb-6">
        {sections.map((section, si) => (
          <View key={si} className="mb-6">
            {section.title ? (
              <Text className="font-sans font-bold text-museum-500 text-xs uppercase tracking-wider mb-2 ml-1">
                {section.title}
              </Text>
            ) : null}
            <View className="bg-white rounded-2xl border border-museum-200 overflow-hidden">
              {section.rows.map((row, ri) => (
                <TouchableOpacity
                  key={ri}
                  onPress={row.onPress}
                  className={`flex-row items-center px-4 py-3.5 ${
                    ri < section.rows.length - 1 ? "border-b border-museum-100" : ""
                  }`}
                  activeOpacity={0.6}
                >
                  <View className="mr-3">{row.icon}</View>
                  <View className="flex-1">
                    <Text
                      className={`font-sans text-base ${
                        row.destructive ? "text-red-600 font-bold" : "text-museum-800"
                      }`}
                    >
                      {row.label}
                    </Text>
                    {row.subtitle && (
                      <Text className="font-sans text-museum-400 text-xs mt-0.5">
                        {row.subtitle}
                      </Text>
                    )}
                  </View>
                  {!row.destructive && <ChevronRight color="#B8AEA2" size={18} />}
                </TouchableOpacity>
              ))}
            </View>
          </View>
        ))}

        <Text className="font-sans text-museum-400 text-xs text-center mt-2">
          MuseStream v{Constants.expoConfig?.version || "1.0.0"}
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}
