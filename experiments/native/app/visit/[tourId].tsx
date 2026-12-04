/**
 * =============================================================================
 * TOUR SCREEN — Full-screen audio tour experience
 * =============================================================================
 *
 * Native equivalent of web /visit page — the core MuseStream experience.
 *
 * Key differences from web:
 *   - react-native-track-player for background audio (not HTMLAudioElement)
 *   - Native maps instead of embedded Leaflet
 *   - Bluetooth beacon integration for auto-stop triggering
 *   - Haptic feedback on stop transitions
 *   - Lock-screen controls via OS media session
 */

import React, { useState, useEffect, useCallback, useRef } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  Dimensions,
  Alert,
} from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  FadeIn,
  FadeOut,
} from "react-native-reanimated";
import * as Haptics from "expo-haptics";
import {
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
  Volume2,
  MapPin,
  Share2,
  X,
  MessageCircle,
  Scan,
} from "lucide-react-native";
import { State } from "react-native-track-player";

import { useTrackPlayer, type TourTrack } from "@/src/native/audio-player";
import { apiClient } from "@/src/native/api-client";
import { shareTourLink } from "@/src/native/sharing";
import { MuseumMap, type MapStop } from "@/src/native/museum-map";
import { BeaconManager } from "@/src/native/beacon-manager";

const { width: SCREEN_WIDTH } = Dimensions.get("window");

// =============================================================================
// TYPES (matching web VisitPlan shape)
// =============================================================================

interface TourStop {
  id: string;
  order: number;
  title: string;
  artist?: string;
  room?: string;
  spokenScript: string;
  audioUrl?: string;
  imageUrl?: string;
  latitude?: number;
  longitude?: number;
}

interface TourData {
  id: string;
  museumId: string;
  museumName: string;
  stops: TourStop[];
  estimatedDuration: number;
}

// =============================================================================
// COMPONENT
// =============================================================================

export default function TourScreen() {
  const { tourId } = useLocalSearchParams<{ tourId: string }>();
  const router = useRouter();
  const {
    loadTour,
    play,
    pause,
    skipToNext,
    skipToPrevious,
    skipToStop,
    reset,
    playbackState,
    progress,
    currentTrackIndex,
  } = useTrackPlayer();

  const [tour, setTour] = useState<TourData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeStopIdx, setActiveStopIdx] = useState(0);
  const [showMap, setShowMap] = useState(false);
  const beaconRef = useRef<BeaconManager | null>(null);

  // Sync active stop with track player
  useEffect(() => {
    if (currentTrackIndex !== null && currentTrackIndex !== activeStopIdx) {
      setActiveStopIdx(currentTrackIndex);
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    }
  }, [currentTrackIndex]);

  // Fetch tour data and load audio
  useEffect(() => {
    if (!tourId) return;

    (async () => {
      try {
        setLoading(true);

        // Generate tour via the same API the web uses
        const response = await apiClient.post<{
          success: boolean;
          visitPlan: TourData;
          error?: string;
        }>("/tour/generate", {
          museumId: tourId,
          preferences: { duration: 60, vibe: "highlights" },
        });

        if (!response.success || !response.visitPlan) {
          throw new Error(response.error || "Failed to generate tour");
        }

        const tourData = response.visitPlan;
        setTour(tourData);

        // Generate TTS audio for each stop
        const tracks: TourTrack[] = [];
        for (const stop of tourData.stops) {
          let audioUrl = stop.audioUrl;

          if (!audioUrl) {
            try {
              const ttsResponse = await apiClient.post<{ audioUrl: string }>(
                "/voice/synthesize",
                {
                  text: stop.spokenScript,
                  museumId: tourData.museumId,
                  stopId: stop.id,
                }
              );
              audioUrl = ttsResponse.audioUrl;
            } catch {
              // Continue without audio for this stop
              console.warn(`TTS failed for stop ${stop.id}`);
            }
          }

          if (audioUrl) {
            tracks.push({
              id: stop.id,
              url: audioUrl,
              title: stop.title,
              artist: tourData.museumName,
              artwork: stop.imageUrl,
              stopIndex: stop.order,
            });
          }
        }

        if (tracks.length > 0) {
          await loadTour(tracks);
        }

        // Start beacon scanning in touring mode
        beaconRef.current = new BeaconManager({
          uuid: "F7826DA6-4FA2-4E98-8024-BC5B71E0893E",
          onStopTriggered: (stopIndex) => {
            if (stopIndex >= 0 && stopIndex < tourData.stops.length) {
              skipToStop(stopIndex);
              setActiveStopIdx(stopIndex);
              Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            }
          },
        });
        beaconRef.current.start("touring");
      } catch (e) {
        setError(e instanceof Error ? e.message : "Failed to load tour");
      } finally {
        setLoading(false);
      }
    })();

    return () => {
      reset();
      beaconRef.current?.stop();
    };
  }, [tourId]);

  // ── Handlers ───────────────────────────────────────────────────────

  const handlePlayPause = useCallback(async () => {
    if (playbackState === State.Playing) {
      await pause();
    } else {
      await play();
    }
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  }, [playbackState, play, pause]);

  const handleNext = useCallback(async () => {
    if (tour && activeStopIdx < tour.stops.length - 1) {
      setActiveStopIdx((i) => i + 1);
      await skipToNext();
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    }
  }, [tour, activeStopIdx, skipToNext]);

  const handlePrevious = useCallback(async () => {
    if (activeStopIdx > 0) {
      setActiveStopIdx((i) => i - 1);
      await skipToPrevious();
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    }
  }, [activeStopIdx, skipToPrevious]);

  const handleShare = useCallback(async () => {
    if (!tour) return;
    await shareTourLink({
      museumName: tour.museumName,
      tourId: tour.id,
      stopsCompleted: activeStopIdx + 1,
      totalStops: tour.stops.length,
    });
  }, [tour, activeStopIdx]);

  const handleClose = useCallback(() => {
    Alert.alert("End Tour?", "Your progress will be saved.", [
      { text: "Continue Tour", style: "cancel" },
      {
        text: "End Tour",
        style: "destructive",
        onPress: () => {
          reset();
          beaconRef.current?.stop();
          router.back();
        },
      },
    ]);
  }, [reset, router]);

  // ── Loading / Error states ─────────────────────────────────────────

  if (loading) {
    return (
      <SafeAreaView className="flex-1 bg-museum-100 items-center justify-center">
        <ActivityIndicator size="large" color="#8B4513" />
        <Text className="font-sans text-museum-600 mt-4 text-base">
          Generating your tour...
        </Text>
        <Text className="font-sans text-museum-400 mt-1 text-sm">
          This takes a few seconds
        </Text>
      </SafeAreaView>
    );
  }

  if (error || !tour) {
    return (
      <SafeAreaView className="flex-1 bg-museum-100 items-center justify-center px-8">
        <Text className="font-serif text-xl text-museum-800 text-center">
          Something went wrong
        </Text>
        <Text className="font-sans text-museum-500 text-center mt-2">
          {error || "Could not load tour data."}
        </Text>
        <TouchableOpacity
          onPress={() => router.back()}
          className="mt-6 bg-accent-dark rounded-xl px-6 py-3"
        >
          <Text className="font-sans font-bold text-white">Go Back</Text>
        </TouchableOpacity>
      </SafeAreaView>
    );
  }

  const activeStop = tour.stops[activeStopIdx];
  const isPlaying = playbackState === State.Playing;
  const progressPercent = progress.duration > 0 ? (progress.position / progress.duration) * 100 : 0;

  return (
    <View className="flex-1 bg-museum-800">
      <SafeAreaView className="flex-1">
        {/* Header */}
        <View className="flex-row items-center justify-between px-5 py-3">
          <TouchableOpacity onPress={handleClose} className="p-2">
            <X color="#F7F5F2" size={24} />
          </TouchableOpacity>
          <View className="flex-1 items-center">
            <Text className="font-sans font-bold text-white text-sm" numberOfLines={1}>
              {tour.museumName}
            </Text>
            <Text className="font-sans text-white/60 text-xs">
              Stop {activeStopIdx + 1} of {tour.stops.length}
            </Text>
          </View>
          <TouchableOpacity onPress={handleShare} className="p-2">
            <Share2 color="#F7F5F2" size={22} />
          </TouchableOpacity>
        </View>

        {/* Main content */}
        <ScrollView className="flex-1 px-5" contentContainerClassName="pb-8">
          {/* Stop title */}
          <Animated.View entering={FadeIn.duration(300)} className="mt-4">
            <Text className="font-serif text-3xl text-white">{activeStop.title}</Text>
            {activeStop.artist && (
              <Text className="font-sans text-white/70 text-base mt-1">
                {activeStop.artist}
              </Text>
            )}
            {activeStop.room && (
              <View className="flex-row items-center mt-2">
                <MapPin color="#D4A574" size={14} />
                <Text className="font-sans text-accent text-sm ml-1">
                  {activeStop.room}
                </Text>
              </View>
            )}
          </Animated.View>

          {/* Mini map toggle */}
          {tour.stops.some((s) => s.latitude) && (
            <TouchableOpacity
              onPress={() => setShowMap((v) => !v)}
              className="mt-4 bg-white/10 rounded-xl overflow-hidden"
            >
              {showMap ? (
                <View className="h-52">
                  <MuseumMap
                    center={{
                      latitude: activeStop.latitude || 0,
                      longitude: activeStop.longitude || 0,
                    }}
                    stops={tour.stops
                      .filter((s) => s.latitude && s.longitude)
                      .map((s, i) => ({
                        id: s.id,
                        index: i,
                        title: s.title,
                        latitude: s.latitude!,
                        longitude: s.longitude!,
                        isActive: i === activeStopIdx,
                        isCompleted: i < activeStopIdx,
                      }))}
                    activeStopIndex={activeStopIdx}
                    showUserLocation
                    compact
                  />
                </View>
              ) : (
                <View className="flex-row items-center p-3">
                  <MapPin color="#D4A574" size={18} />
                  <Text className="font-sans text-white/80 text-sm ml-2">
                    Tap to show map
                  </Text>
                </View>
              )}
            </TouchableOpacity>
          )}

          {/* Spoken script text (for accessibility / text-only mode) */}
          <View className="mt-6 bg-white/5 rounded-xl p-4">
            <Text className="font-sans text-white/80 text-sm leading-6">
              {activeStop.spokenScript}
            </Text>
          </View>
        </ScrollView>

        {/* Audio controls */}
        <View className="bg-museum-800 border-t border-white/10 px-5 py-4">
          {/* Progress bar */}
          <View className="h-1 bg-white/10 rounded-full mb-4 overflow-hidden">
            <View
              className="h-full bg-accent rounded-full"
              style={{ width: `${progressPercent}%` }}
            />
          </View>

          {/* Time indicators */}
          <View className="flex-row justify-between mb-3">
            <Text className="font-sans text-white/50 text-xs">
              {formatTime(progress.position)}
            </Text>
            <Text className="font-sans text-white/50 text-xs">
              {formatTime(progress.duration)}
            </Text>
          </View>

          {/* Playback controls */}
          <View className="flex-row items-center justify-center">
            <TouchableOpacity
              onPress={handlePrevious}
              disabled={activeStopIdx === 0}
              className="p-3"
              style={{ opacity: activeStopIdx === 0 ? 0.3 : 1 }}
            >
              <ChevronLeft color="#F7F5F2" size={32} />
            </TouchableOpacity>

            <TouchableOpacity
              onPress={handlePlayPause}
              className="mx-8 w-16 h-16 rounded-full bg-accent items-center justify-center"
            >
              {isPlaying ? (
                <Pause color="#FFFFFF" size={28} fill="#FFFFFF" />
              ) : (
                <Play color="#FFFFFF" size={28} fill="#FFFFFF" style={{ marginLeft: 3 }} />
              )}
            </TouchableOpacity>

            <TouchableOpacity
              onPress={handleNext}
              disabled={activeStopIdx >= tour.stops.length - 1}
              className="p-3"
              style={{ opacity: activeStopIdx >= tour.stops.length - 1 ? 0.3 : 1 }}
            >
              <ChevronRight color="#F7F5F2" size={32} />
            </TouchableOpacity>
          </View>

          {/* Stop progress dots */}
          <View className="flex-row justify-center mt-3">
            {tour.stops.map((_, i) => (
              <View
                key={i}
                className={`w-2 h-2 rounded-full mx-0.5 ${
                  i === activeStopIdx
                    ? "bg-accent"
                    : i < activeStopIdx
                      ? "bg-sage"
                      : "bg-white/20"
                }`}
              />
            ))}
          </View>
        </View>
      </SafeAreaView>
    </View>
  );
}

// =============================================================================
// HELPERS
// =============================================================================

function formatTime(seconds: number): string {
  if (!seconds || seconds < 0) return "0:00";
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${s.toString().padStart(2, "0")}`;
}
