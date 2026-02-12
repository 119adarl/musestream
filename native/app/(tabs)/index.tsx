/**
 * =============================================================================
 * EXPLORE TAB — Museum discovery & tour start
 * =============================================================================
 *
 * Native equivalent of web /start page.
 * Shares business logic via @shared/* imports from the web project.
 */

import { useState, useEffect, useCallback } from "react";
import {
  View,
  Text,
  TextInput,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  Alert,
} from "react-native";
import { useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { MapPin, Search, Scan, ChevronRight, Sparkles } from "lucide-react-native";
import { useNativeAuth } from "@/src/hooks/use-native-auth";
import { apiClient } from "@/src/native/api-client";
import Constants from "expo-constants";

// =============================================================================
// TYPES (shared with web via @shared/*)
// =============================================================================

interface MuseumSummary {
  id: string;
  name: string;
  city: string;
  country: string;
  objectCount: number;
  image?: string;
}

// =============================================================================
// COMPONENT
// =============================================================================

export default function ExploreScreen() {
  const router = useRouter();
  const { user } = useNativeAuth();

  const [search, setSearch] = useState("");
  const [museums, setMuseums] = useState<MuseumSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchMuseums = useCallback(async () => {
    try {
      const data = await apiClient.get<{ museums: MuseumSummary[] }>(
        `/museum/discover${search ? `?q=${encodeURIComponent(search)}` : ""}`
      );
      setMuseums(data.museums || []);
    } catch (e) {
      console.warn("Failed to fetch museums:", e);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [search]);

  useEffect(() => { fetchMuseums(); }, [fetchMuseums]);

  const onRefresh = () => {
    setRefreshing(true);
    fetchMuseums();
  };

  const startTour = (museumId: string) => {
    router.push(`/visit/${museumId}`);
  };

  return (
    <SafeAreaView className="flex-1 bg-museum-100">
      {/* Header */}
      <View className="px-5 pt-4 pb-2">
        <Text className="font-serif text-3xl text-museum-800">
          MuseStream
        </Text>
        <Text className="font-sans text-sm text-museum-500 mt-1">
          {user ? `Welcome back, ${user.name || "explorer"}` : "Audio tours for every museum"}
        </Text>
      </View>

      {/* Search bar */}
      <View className="px-5 py-3">
        <View className="flex-row items-center bg-white rounded-2xl px-4 py-3 shadow-sm border border-museum-200">
          <Search color="#8B7E72" size={20} />
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder="Search museums..."
            placeholderTextColor="#B8AEA2"
            className="flex-1 ml-3 font-sans text-base text-museum-800"
            returnKeyType="search"
            onSubmitEditing={fetchMuseums}
          />
          <TouchableOpacity
            onPress={() => router.push("/scan")}
            className="ml-2 p-1"
          >
            <Scan color="#8B4513" size={22} />
          </TouchableOpacity>
        </View>
      </View>

      {/* Quick Start */}
      <TouchableOpacity
        onPress={() => Alert.alert("Quick Start", "This will use your location to find the nearest museum.")}
        className="mx-5 mb-3 bg-accent-dark rounded-2xl p-4 flex-row items-center"
      >
        <View className="bg-white/20 rounded-full p-2 mr-3">
          <Sparkles color="#FFFFFF" size={24} />
        </View>
        <View className="flex-1">
          <Text className="font-sans font-bold text-white text-base">
            Quick Start
          </Text>
          <Text className="font-sans text-white/80 text-xs mt-0.5">
            Find the nearest museum and start touring
          </Text>
        </View>
        <ChevronRight color="#FFFFFF" size={20} />
      </TouchableOpacity>

      {/* Museum List */}
      <ScrollView
        className="flex-1"
        contentContainerClassName="px-5 pb-6"
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#8B4513" />
        }
      >
        {loading ? (
          <View className="items-center justify-center py-20">
            <ActivityIndicator size="large" color="#8B4513" />
            <Text className="font-sans text-museum-500 mt-3">
              Discovering museums...
            </Text>
          </View>
        ) : museums.length === 0 ? (
          <View className="items-center justify-center py-20">
            <MapPin color="#B8AEA2" size={48} />
            <Text className="font-sans text-museum-500 mt-3 text-center">
              No museums found.{"\n"}Try a different search or check your connection.
            </Text>
          </View>
        ) : (
          museums.map((museum) => (
            <TouchableOpacity
              key={museum.id}
              onPress={() => startTour(museum.id)}
              className="bg-white rounded-2xl p-4 mb-3 shadow-sm border border-museum-200"
              activeOpacity={0.7}
            >
              <View className="flex-row items-start">
                <View className="bg-museum-200 rounded-xl w-16 h-16 items-center justify-center mr-3">
                  <MapPin color="#6B5E52" size={24} />
                </View>
                <View className="flex-1">
                  <Text className="font-sans font-bold text-museum-800 text-base">
                    {museum.name}
                  </Text>
                  <Text className="font-sans text-museum-500 text-sm mt-0.5">
                    {museum.city}, {museum.country}
                  </Text>
                  <Text className="font-sans text-museum-400 text-xs mt-1">
                    {museum.objectCount} artworks available
                  </Text>
                </View>
                <ChevronRight color="#B8AEA2" size={20} />
              </View>
            </TouchableOpacity>
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
