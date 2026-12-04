// =============================================================================
// D14 useAudio Hook — Audio Playback State & Controls
// Wraps AudioEngine with React lifecycle
// =============================================================================

import { useEffect, useState, useCallback, useRef } from 'react';
import { useAppContext } from '../context/AppContext';
import { getAudioEngine, AudioEngine } from '../services/audio';
import { AudioTrack, AudioPlayerState, Exhibit } from '../types';

export function useAudio() {
  const { dispatch } = useAppContext();
  const engineRef = useRef<AudioEngine>(getAudioEngine());
  const [playerState, setPlayerState] = useState<AudioPlayerState>(
    engineRef.current.getState()
  );

  // Subscribe to audio state changes
  useEffect(() => {
    const engine = engineRef.current;
    const unsubscribe = engine.subscribe((state) => {
      setPlayerState(state);
      dispatch({ type: 'SET_AUDIO_STATE', payload: state });
    });
    return () => {
      unsubscribe();
    };
  }, [dispatch]);

  // ─── Load & Play ────────────────────────────────────────────────────

  const loadAndPlay = useCallback(
    async (track: AudioTrack) => {
      const engine = engineRef.current;
      await engine.loadTrack(track);
      await engine.play();
    },
    []
  );

  /**
   * Build an AudioTrack from an Exhibit and start playback.
   * Checks for offline availability first.
   */
  const playExhibit = useCallback(
    async (exhibit: Exhibit, pacingRate: number = 1.0) => {
      const engine = engineRef.current;
      const isOffline = await engine.isOfflineAvailable(exhibit.id);

      const track: AudioTrack = {
        exhibitId: exhibit.id,
        uri: isOffline
          ? `file://audio/${exhibit.id}.mp3` // Local path
          : exhibit.audioUrl,
        isOffline,
        durationS: 120, // Default; real duration comes from metadata
        ssml: '',
        pacingRate,
      };

      await loadAndPlay(track);
    },
    [loadAndPlay]
  );

  // ─── Controls ───────────────────────────────────────────────────────

  const play = useCallback(() => engineRef.current.play(), []);
  const pause = useCallback(() => engineRef.current.pause(), []);
  const stop = useCallback(() => engineRef.current.stop(), []);
  const seekTo = useCallback(
    (posS: number) => engineRef.current.seekTo(posS),
    []
  );
  const seekForward = useCallback(() => engineRef.current.seekForward(), []);
  const seekBackward = useCallback(() => engineRef.current.seekBackward(), []);
  const setVolume = useCallback(
    (vol: number) => engineRef.current.setVolume(vol),
    []
  );
  const setPacingRate = useCallback(
    (rate: number) => engineRef.current.setPacingRate(rate),
    []
  );

  // ─── Offline Downloads ──────────────────────────────────────────────

  const downloadOffline = useCallback(
    async (
      exhibitId: string,
      remoteUrl: string,
      onProgress?: (p: number) => void
    ): Promise<string> => {
      const engine = engineRef.current;
      const localUri = await engine.downloadForOffline(
        exhibitId,
        remoteUrl,
        onProgress
      );
      dispatch({ type: 'ADD_OFFLINE_EXHIBIT', payload: exhibitId });
      return localUri;
    },
    [dispatch]
  );

  const removeOffline = useCallback(
    async (exhibitId: string) => {
      const engine = engineRef.current;
      await engine.removeOfflineAudio(exhibitId);
      dispatch({ type: 'REMOVE_OFFLINE_EXHIBIT', payload: exhibitId });
    },
    [dispatch]
  );

  // ─── Computed ───────────────────────────────────────────────────────

  const isPlaying = playerState.playbackState === 'playing';
  const isPaused = playerState.playbackState === 'paused';
  const isLoading =
    playerState.playbackState === 'loading' ||
    playerState.playbackState === 'buffering';
  const isIdle = playerState.playbackState === 'idle';
  const hasError = playerState.playbackState === 'error';
  const isComplete = playerState.playbackState === 'completed';

  const progressPercent =
    playerState.durationS > 0
      ? playerState.positionS / playerState.durationS
      : 0;

  return {
    // State
    playerState,
    isPlaying,
    isPaused,
    isLoading,
    isIdle,
    hasError,
    isComplete,
    progressPercent,
    // Actions
    playExhibit,
    loadAndPlay,
    play,
    pause,
    stop,
    seekTo,
    seekForward,
    seekBackward,
    setVolume,
    setPacingRate,
    // Offline
    downloadOffline,
    removeOffline,
  };
}
