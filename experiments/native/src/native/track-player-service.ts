/**
 * =============================================================================
 * TRACK PLAYER SERVICE — Background playback handler
 * =============================================================================
 *
 * This service runs in the background and handles media controls from:
 *   - Lock screen controls (iOS Control Center, Android notification)
 *   - Headphone button presses
 *   - Bluetooth headset controls
 *   - CarPlay / Android Auto
 *
 * Registered in app.json's expo-plugins or index.js for bare workflow.
 */

import TrackPlayer, { Event } from "react-native-track-player";

export default async function PlaybackService() {
  // Remote play button (lock screen, notification)
  TrackPlayer.addEventListener(Event.RemotePlay, () => {
    TrackPlayer.play();
  });

  // Remote pause button
  TrackPlayer.addEventListener(Event.RemotePause, () => {
    TrackPlayer.pause();
  });

  // Remote stop button
  TrackPlayer.addEventListener(Event.RemoteStop, () => {
    TrackPlayer.stop();
  });

  // Remote skip to next (swipe right on lock screen, headphone double-click)
  TrackPlayer.addEventListener(Event.RemoteNext, () => {
    TrackPlayer.skipToNext();
  });

  // Remote skip to previous (swipe left, headphone triple-click)
  TrackPlayer.addEventListener(Event.RemotePrevious, () => {
    TrackPlayer.skipToPrevious();
  });

  // Remote seek (scrubbing on lock screen progress bar)
  TrackPlayer.addEventListener(Event.RemoteSeek, (event) => {
    TrackPlayer.seekTo(event.position);
  });

  // Track ended — auto-advance is handled by the queue, but we can
  // add analytics tracking here
  TrackPlayer.addEventListener(Event.PlaybackActiveTrackChanged, (event) => {
    if (event.index !== undefined && event.index !== null) {
      console.log(`[TrackPlayer] Now playing track index: ${event.index}`);
    }
  });

  // Playback error
  TrackPlayer.addEventListener(Event.PlaybackError, (event) => {
    console.error(`[TrackPlayer] Playback error: ${event.message}`);
  });

  // Audio ducking (lower volume when a notification or phone call comes in)
  TrackPlayer.addEventListener(Event.RemoteDuck, (event) => {
    if (event.paused) {
      TrackPlayer.pause();
    } else if (event.permanent) {
      TrackPlayer.stop();
    } else {
      // Volume was ducked temporarily (e.g., navigation prompt)
      // Track Player handles this automatically
      TrackPlayer.play();
    }
  });
}
