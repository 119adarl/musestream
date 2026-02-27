// =============================================================================
// D14 Audio Service — Playback Engine
// Lock-screen support, offline bundles, pacing directives from D1
// =============================================================================

import { AudioTrack, AudioPlaybackState, AudioPlayerState } from '../types';

// ─── Constants ──────────────────────────────────────────────────────────────

const FADE_DURATION_MS = 500;
const SEEK_STEP_S = 10;
const MIN_PACING_RATE = 0.75;
const MAX_PACING_RATE = 1.5;

// ─── Audio Engine ───────────────────────────────────────────────────────────

export type AudioEventCallback = (state: AudioPlayerState) => void;

export class AudioEngine {
  private state: AudioPlayerState;
  private listeners: Set<AudioEventCallback> = new Set();
  private positionTimer: ReturnType<typeof setInterval> | null = null;
  private sound: any = null; // expo-av Audio.Sound instance

  constructor() {
    this.state = {
      currentTrack: null,
      playbackState: 'idle',
      positionS: 0,
      durationS: 0,
      volume: 1.0,
      isLockScreenActive: false,
    };
  }

  // ─── State Management ───────────────────────────────────────────────────

  getState(): AudioPlayerState {
    return { ...this.state };
  }

  subscribe(callback: AudioEventCallback): () => void {
    this.listeners.add(callback);
    return () => this.listeners.delete(callback);
  }

  private emit(): void {
    const snapshot = this.getState();
    this.listeners.forEach((cb) => cb(snapshot));
  }

  private setState(updates: Partial<AudioPlayerState>): void {
    this.state = { ...this.state, ...updates };
    this.emit();
  }

  // ─── Playback Controls ─────────────────────────────────────────────────

  async loadTrack(track: AudioTrack): Promise<void> {
    this.setState({ playbackState: 'loading', currentTrack: track });

    try {
      // Unload previous
      await this.unloadCurrent();

      // Load audio via expo-av
      const { Audio } = require('expo-av');

      // Configure audio mode for lock-screen support
      await Audio.setAudioModeAsync({
        allowsRecordingIOS: false,
        staysActiveInBackground: true, // Lock-screen support
        playsInSilentModeIOS: true,
        shouldDuckAndroid: true,
        playThroughEarpieceAndroid: false,
      });

      const source = track.isOffline
        ? { uri: track.uri } // local file URI
        : { uri: track.uri }; // remote URI

      const { sound } = await Audio.Sound.createAsync(source, {
        shouldPlay: false,
        rate: this.clampPacingRate(track.pacingRate),
        volume: this.state.volume,
        progressUpdateIntervalMillis: 500,
      });

      this.sound = sound;

      // Listen for status updates
      sound.setOnPlaybackStatusUpdate((status: any) => {
        if (status.isLoaded) {
          this.setState({
            positionS: (status.positionMillis || 0) / 1000,
            durationS: (status.durationMillis || track.durationS * 1000) / 1000,
            playbackState: status.didJustFinish
              ? 'completed'
              : status.isPlaying
              ? 'playing'
              : status.isBuffering
              ? 'buffering'
              : 'paused',
          });
        }
      });

      this.setState({
        playbackState: 'paused',
        durationS: track.durationS,
        positionS: 0,
        isLockScreenActive: true,
      });
    } catch (error) {
      console.error('[AudioEngine] Load failed:', error);
      this.setState({ playbackState: 'error' });
    }
  }

  async play(): Promise<void> {
    if (!this.sound) return;
    try {
      await this.sound.playAsync();
      this.setState({ playbackState: 'playing' });
    } catch {
      this.setState({ playbackState: 'error' });
    }
  }

  async pause(): Promise<void> {
    if (!this.sound) return;
    try {
      await this.sound.pauseAsync();
      this.setState({ playbackState: 'paused' });
    } catch {
      this.setState({ playbackState: 'error' });
    }
  }

  async stop(): Promise<void> {
    await this.unloadCurrent();
    this.setState({
      currentTrack: null,
      playbackState: 'idle',
      positionS: 0,
      durationS: 0,
      isLockScreenActive: false,
    });
  }

  async seekTo(positionS: number): Promise<void> {
    if (!this.sound) return;
    const clamped = Math.max(0, Math.min(positionS, this.state.durationS));
    try {
      await this.sound.setPositionAsync(clamped * 1000);
      this.setState({ positionS: clamped });
    } catch {
      // Seek failed silently
    }
  }

  async seekForward(): Promise<void> {
    await this.seekTo(this.state.positionS + SEEK_STEP_S);
  }

  async seekBackward(): Promise<void> {
    await this.seekTo(this.state.positionS - SEEK_STEP_S);
  }

  async setVolume(volume: number): Promise<void> {
    const clamped = Math.max(0, Math.min(1, volume));
    if (this.sound) {
      try {
        await this.sound.setVolumeAsync(clamped);
      } catch {
        // Volume change failed
      }
    }
    this.setState({ volume: clamped });
  }

  /**
   * Update pacing rate from D1 behavioral adaptation.
   * Rate is clamped to [0.75, 1.5] for intelligibility.
   */
  async setPacingRate(rate: number): Promise<void> {
    if (!this.sound) return;
    const clamped = this.clampPacingRate(rate);
    try {
      await this.sound.setRateAsync(clamped, true); // shouldCorrectPitch=true
    } catch {
      // Rate change failed
    }
  }

  // ─── Offline Bundle Support ─────────────────────────────────────────────

  /**
   * Check if an exhibit's audio is available offline.
   */
  async isOfflineAvailable(exhibitId: string): Promise<boolean> {
    try {
      const FileSystem = require('expo-file-system');
      const path = `${FileSystem.documentDirectory}audio/${exhibitId}.mp3`;
      const info = await FileSystem.getInfoAsync(path);
      return info.exists;
    } catch {
      return false;
    }
  }

  /**
   * Download audio bundle for offline playback.
   */
  async downloadForOffline(
    exhibitId: string,
    remoteUrl: string,
    onProgress?: (progress: number) => void
  ): Promise<string> {
    const FileSystem = require('expo-file-system');
    const dirPath = `${FileSystem.documentDirectory}audio/`;
    const filePath = `${dirPath}${exhibitId}.mp3`;

    // Ensure directory exists
    await FileSystem.makeDirectoryAsync(dirPath, { intermediates: true });

    const downloadResumable = FileSystem.createDownloadResumable(
      remoteUrl,
      filePath,
      {},
      (downloadProgress: { totalBytesWritten: number; totalBytesExpectedToWrite: number }) => {
        const progress =
          downloadProgress.totalBytesWritten /
          downloadProgress.totalBytesExpectedToWrite;
        onProgress?.(progress);
      }
    );

    const result = await downloadResumable.downloadAsync();
    return result?.uri || filePath;
  }

  /**
   * Remove offline audio for an exhibit.
   */
  async removeOfflineAudio(exhibitId: string): Promise<void> {
    try {
      const FileSystem = require('expo-file-system');
      const path = `${FileSystem.documentDirectory}audio/${exhibitId}.mp3`;
      await FileSystem.deleteAsync(path, { idempotent: true });
    } catch {
      // Deletion failed silently
    }
  }

  // ─── Internal Helpers ───────────────────────────────────────────────────

  private async unloadCurrent(): Promise<void> {
    if (this.sound) {
      try {
        await this.sound.unloadAsync();
      } catch {
        // Unload failed — force null
      }
      this.sound = null;
    }
    if (this.positionTimer) {
      clearInterval(this.positionTimer);
      this.positionTimer = null;
    }
  }

  private clampPacingRate(rate: number): number {
    return Math.max(MIN_PACING_RATE, Math.min(MAX_PACING_RATE, rate));
  }

  /**
   * Cleanup — call on app background or unmount.
   */
  async destroy(): Promise<void> {
    await this.stop();
    this.listeners.clear();
  }
}

// ─── Singleton Instance ─────────────────────────────────────────────────────

let _instance: AudioEngine | null = null;

export function getAudioEngine(): AudioEngine {
  if (!_instance) {
    _instance = new AudioEngine();
  }
  return _instance;
}
