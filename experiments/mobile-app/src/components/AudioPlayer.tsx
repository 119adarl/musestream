// =============================================================================
// D14 Audio Player Component
// Lock-screen controls, progress bar, pacing display, offline indicator
// =============================================================================

import React, { useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
} from 'react-native';
import { useAudio } from '../hooks/useAudio';
import { useAccessibility } from '../hooks/useAccessibility';

function formatTime(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}

export function AudioPlayer() {
  const { colors, fonts, haptic, announce } = useAccessibility();
  const {
    playerState,
    isPlaying,
    isPaused,
    isLoading,
    isIdle,
    hasError,
    isComplete,
    progressPercent,
    play,
    pause,
    seekForward,
    seekBackward,
  } = useAudio();

  const handlePlayPause = useCallback(() => {
    haptic('light');
    if (isPlaying) {
      pause();
      announce('Paused');
    } else {
      play();
      announce('Playing');
    }
  }, [isPlaying, play, pause, haptic, announce]);

  if (isIdle) return null;

  return (
    <View
      style={[styles.container, { backgroundColor: colors.audioBackground, borderColor: colors.border }]}
      accessibilityRole="adjustable"
      accessibilityLabel={
        `Audio player. ${
          playerState.currentTrack?.exhibitId || 'No track'
        }. ${formatTime(playerState.positionS)} of ${formatTime(
          playerState.durationS
        )}`
      }
    >
      {/* Progress Bar */}
      <View style={styles.progressContainer}>
        <View style={[styles.progressTrack, { backgroundColor: colors.border }]}>
          <View
            style={[
              styles.progressFill,
              {
                backgroundColor: colors.audioProgress,
                width: `${progressPercent * 100}%`,
              },
            ]}
          />
        </View>
      </View>

      {/* Time */}
      <View style={styles.timeRow}>
        <Text style={[styles.timeText, { color: colors.textMuted, fontSize: fonts.caption }]}>
          {formatTime(playerState.positionS)}
        </Text>
        <Text style={[styles.timeText, { color: colors.textMuted, fontSize: fonts.caption }]}>
          -{formatTime(playerState.durationS - playerState.positionS)}
        </Text>
      </View>

      {/* Controls */}
      <View style={styles.controls}>
        <TouchableOpacity
          onPress={() => { haptic('light'); seekBackward(); }}
          style={styles.controlButton}
          accessibilityRole="button"
          accessibilityLabel="Rewind 10 seconds"
        >
          <Text style={[styles.controlIcon, { color: colors.textPrimary, fontSize: fonts.h3 }]}>
            ⏪
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={handlePlayPause}
          style={[styles.playButton, { backgroundColor: colors.primary }]}
          accessibilityRole="button"
          accessibilityLabel={isPlaying ? 'Pause narration' : 'Play narration'}
          disabled={isLoading}
        >
          <Text style={[styles.playIcon, { color: colors.textInverse }]}>
            {isLoading ? '⏳' : isPlaying ? '⏸' : '▶'}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => { haptic('light'); seekForward(); }}
          style={styles.controlButton}
          accessibilityRole="button"
          accessibilityLabel="Forward 10 seconds"
        >
          <Text style={[styles.controlIcon, { color: colors.textPrimary, fontSize: fonts.h3 }]}>
            ⏩
          </Text>
        </TouchableOpacity>
      </View>

      {/* Status */}
      <View style={styles.statusRow}>
        {playerState.currentTrack?.isOffline && (
          <View
            style={[styles.offlineBadge, { backgroundColor: colors.success + '20' }]}
            accessibilityLabel="Playing offline"
          >
            <Text style={[styles.offlineText, { color: colors.success, fontSize: fonts.caption }]}>
              Offline
            </Text>
          </View>
        )}

        {hasError && (
          <Text
            style={[styles.errorText, { color: colors.error, fontSize: fonts.caption }]}
            accessibilityRole="alert"
          >
            Playback error. Tap play to retry.
          </Text>
        )}

        {isComplete && (
          <Text style={[styles.completeText, { color: colors.success, fontSize: fonts.caption }]}>
            Narration complete
          </Text>
        )}

        {playerState.isLockScreenActive && (
          <Text style={[styles.lockScreenText, { color: colors.textMuted, fontSize: fonts.caption }]}>
            Lock-screen controls active
          </Text>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    borderWidth: 1,
    borderRadius: 16,
    padding: 16,
    marginVertical: 12,
  },
  progressContainer: { marginBottom: 8 },
  progressTrack: {
    height: 6,
    borderRadius: 3,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 3,
  },
  timeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  timeText: { fontVariant: ['tabular-nums'] },
  controls: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 24,
    marginBottom: 12,
  },
  controlButton: {
    minWidth: 44,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  controlIcon: {},
  playButton: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  playIcon: { fontSize: 24 },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    flexWrap: 'wrap',
  },
  offlineBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  offlineText: { fontWeight: '600' },
  errorText: { fontWeight: '500' },
  completeText: { fontWeight: '500' },
  lockScreenText: { fontStyle: 'italic' },
});
