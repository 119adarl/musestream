/**
 * =============================================================================
 * HISTORY TAB — Past tours, bookmarks, favorites
 * =============================================================================
 *
 * Native equivalent of web /history page.
 * Reads tour history from secure local storage + remote API.
 */

import { useState, useEffect, useCallback } from "react";
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
} from "react-native";
import { useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { Clock, MapPin, Play, Bookmark, Trash2 } from "lucide-react-native";
import { useNativeAuth } from "@/src/hooks/use-native-auth";
import { apiClient } from "@/src/native/api-client";

interface TourHistoryItem {
  id: string;
  museumName: string;
  museumCity: string;
  date: string;
  stopsCompleted: number;
  totalStops: number;
  duration: number; // minutes
  bookmarked: boolean;
}

export default function HistoryScreen() {
  const router = useRouter();
  const { isAuthenticated } = useNativeAuth();

  const [tours, setTours] = useState<TourHistoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchHistory = useCallback(async () => {
    if (!isAuthenticated) {
      setLoading(false);
      setRefreshing(false);
      return;
    }
    try {
      const data = await apiClient.get<{ tours: TourHistoryItem[] }>("/tour/history");
      setTours(data.tours || []);
    } catch (e) {
      console.warn("Failed to fetch history:", e);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [isAuthenticated]);

  useEffect(() => { fetchHistory(); }, [fetchHistory]);

  return (
    <SafeAreaView className="flex-1 bg-museum-100">
      <View className="px-5 pt-4 pb-2">
        <Text className="font-serif text-2xl text-museum-800">Tour History</Text>
      </View>

      <ScrollView
        className="flex-1"
        contentContainerClassName="px-5 pb-6"
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); fetchHistory(); }} tintColor="#8B4513" />
        }
      >
        {loading ? (
          <View className="items-center py-20">
            <ActivityIndicator size="large" color="#8B4513" />
          </View>
        ) : !isAuthenticated ? (
          <View className="items-center py-20">
            <Clock color="#B8AEA2" size={48} />
            <Text className="font-sans text-museum-500 text-center mt-3">
              Sign in to see your tour history.
            </Text>
            <TouchableOpacity
              onPress={() => router.push("/auth/login")}
              className="mt-4 bg-accent-dark rounded-xl px-6 py-3"
            >
              <Text className="font-sans font-bold text-white">Sign In</Text>
            </TouchableOpacity>
          </View>
        ) : tours.length === 0 ? (
          <View className="items-center py-20">
            <Clock color="#B8AEA2" size={48} />
            <Text className="font-sans text-museum-500 text-center mt-3">
              No tours yet.{"\n"}Start your first tour to build your history.
            </Text>
          </View>
        ) : (
          tours.map((tour) => (
            <TouchableOpacity
              key={tour.id}
              onPress={() => router.push(`/visit/${tour.id}`)}
              className="bg-white rounded-2xl p-4 mb-3 border border-museum-200"
              activeOpacity={0.7}
            >
              <View className="flex-row items-start">
                <View className="bg-museum-200 rounded-xl w-12 h-12 items-center justify-center mr-3">
                  <MapPin color="#6B5E52" size={20} />
                </View>
                <View className="flex-1">
                  <Text className="font-sans font-bold text-museum-800 text-base">
                    {tour.museumName}
                  </Text>
                  <Text className="font-sans text-museum-500 text-xs mt-0.5">
                    {tour.museumCity} · {new Date(tour.date).toLocaleDateString()}
                  </Text>
                  <View className="flex-row items-center mt-2">
                    <Text className="font-sans text-museum-400 text-xs">
                      {tour.stopsCompleted}/{tour.totalStops} stops · {tour.duration}m
                    </Text>
                    {tour.stopsCompleted === tour.totalStops && (
                      <View className="ml-2 bg-sage/20 rounded-full px-2 py-0.5">
                        <Text className="font-sans text-sage text-[10px] font-bold">
                          COMPLETED
                        </Text>
                      </View>
                    )}
                  </View>
                </View>
                {tour.bookmarked && (
                  <Bookmark color="#D4A574" size={18} fill="#D4A574" />
                )}
              </View>
            </TouchableOpacity>
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
