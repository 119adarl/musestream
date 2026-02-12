/**
 * =============================================================================
 * TRACK PLAYER — Native background audio with lock-screen controls
 * =============================================================================
 *
 * Uses react-native-track-player for:
 *   - Background audio playback (continues when app is backgrounded)
 *   - Lock-screen controls (play/pause/skip on iOS & Android)
 *   - Notification controls (Android media notification)
 *   - Gapless playback between tour stops
 *   - Audio focus management (duck other apps)
 *
 * This replaces the web's HTMLAudioElement-based approach with a fully
 * native audio pipeline that works with the OS media session.
 */

import React, { createContext, useContext, useEffect, useRef, useCallback, useState } from "react";
import TrackPlayer, {
  Capability,
  AppKilledPlaybackBehavior,
  Event,
  RepeatMode,
  State,
  usePlaybackState,
  useProgress,
  useTrackPlayerEvents,
} from "react-native-track-player";

// =============================================================================
// TYPES
// =============================================================================

export interface TourTrack {
  id: string;
  url: string;        // Audio file URL from TTS API
  title: string;      // Stop title (shown on lock screen)
  artist: string;     // Museum name
  artwork?: string;   // Stop/museum image URL
  duration?: number;
  stopIndex: number;   // For mapping back to tour stops
}

interface TrackPlayerContextValue {
  /** Whether the player is ready */
  isReady: boolean;
  /** Load a tour's audio stops into the queue */
  loadTour: (tracks: TourTrack[]) => Promise<void>;
  /** Play / resume */
  play: () => Promise<void>;
  /** Pause */
  pause: () => Promise<void>;
  /** Skip to next stop */
  skipToNext: () => Promise<void>;
  /** Skip to previous stop */
  skipToPrevious: () => Promise<void>;
  /** Skip to a specific stop */
  skipToStop: (stopIndex: number) => Promise<void>;
  /** Clear the queue and stop */
  reset: () => Promise<void>;
  /** Current playback state */
  playbackState: State;
  /** Current progress */
  progress: { position: number; duration: number; buffered: number };
  /** Current track index */
  currentTrackIndex: number | null;
  /** All loaded tracks */
  tracks: TourTrack[];
}

const TrackPlayerContext = createContext<TrackPlayerContextValue | null>(null);

// =============================================================================
// PLAYER SETUP (called once at app startup)
// =============================================================================

let isSetup = false;

async function setupPlayer(): Promise<void> {
  if (isSetup) return;

  try {
    await TrackPlayer.setupPlayer({
      // Audio processing options
      maxCacheSize: 1024 * 50, // 50MB cache for audio files
    });

    await TrackPlayer.updateOptions({
      android: {
        appKilledPlaybackBehavior: AppKilledPlaybackBehavior.ContinuePlayback,
      },
      capabilities: [
        Capability.Play,
        Capability.Pause,
        Capability.SkipToNext,
        Capability.SkipToPrevious,
        Capability.SeekTo,
        Capability.Stop,
      ],
      compactCapabilities: [
        Capability.Play,
        Capability.Pause,
        Capability.SkipToNext,
      ],
      progressUpdateEventInterval: 1,
    });

    await TrackPlayer.setRepeatMode(RepeatMode.Off);

    isSetup = true;
  } catch (e) {
    console.error("Failed to setup TrackPlayer:", e);
  }
}

// =============================================================================
// PROVIDER
// =============================================================================

export function TrackPlayerProvider({ children }: { children: React.ReactNode }) {
  const [isReady, setIsReady] = useState(false);
  const [tracks, setTracks] = useState<TourTrack[]>([]);
  const [currentTrackIndex, setCurrentTrackIndex] = useState<number | null>(null);
  const playbackState = usePlaybackState();
  const progress = useProgress(1000);

  useEffect(() => {
    setupPlayer().then(() => setIsReady(true));
  }, []);

  // Track change listener
  useTrackPlayerEvents([Event.PlaybackActiveTrackChanged], async (event) => {
    if (event.index !== undefined && event.index !== null) {
      setCurrentTrackIndex(event.index);
    }
  });

  const loadTour = useCallback(async (newTracks: TourTrack[]) => {
    await TrackPlayer.reset();
    const queue = newTracks.map((t) => ({
      id: t.id,
      url: t.url,
      title: t.title,
      artist: t.artist,
      artwork: t.artwork,
      duration: t.duration,
    }));
    await TrackPlayer.add(queue);
    setTracks(newTracks);
    setCurrentTrackIndex(0);
  }, []);

  const play = useCallback(async () => {
    await TrackPlayer.play();
  }, []);

  const pause = useCallback(async () => {
    await TrackPlayer.pause();
  }, []);

  const skipToNext = useCallback(async () => {
    await TrackPlayer.skipToNext();
  }, []);

  const skipToPrevious = useCallback(async () => {
    await TrackPlayer.skipToPrevious();
  }, []);

  const skipToStop = useCallback(async (stopIndex: number) => {
    const trackIdx = tracks.findIndex((t) => t.stopIndex === stopIndex);
    if (trackIdx >= 0) {
      await TrackPlayer.skip(trackIdx);
      await TrackPlayer.play();
    }
  }, [tracks]);

  const reset = useCallback(async () => {
    await TrackPlayer.reset();
    setTracks([]);
    setCurrentTrackIndex(null);
  }, []);

  return (
    <TrackPlayerContext.Provider
      value={{
        isReady,
        loadTour,
        play,
        pause,
        skipToNext,
        skipToPrevious,
        skipToStop,
        reset,
        playbackState: playbackState.state,
        progress: {
          position: progress.position,
          duration: progress.duration,
          buffered: progress.buffered,
        },
        currentTrackIndex,
        tracks,
      }}
    >
      {children}
    </TrackPlayerContext.Provider>
  );
}

export function useTrackPlayer() {
  const ctx = useContext(TrackPlayerContext);
  if (!ctx) throw new Error("useTrackPlayer must be used within TrackPlayerProvider");
  return ctx;
}
