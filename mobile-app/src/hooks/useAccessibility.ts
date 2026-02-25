// =============================================================================
// D14 useAccessibility Hook — Screen Reader, Contrast, Captioning
// Reads system preferences and merges with user overrides
// =============================================================================

import { useEffect, useCallback } from 'react';
import { AccessibilityInfo, Platform } from 'react-native';
import { useAppContext } from '../context/AppContext';
import { AccessibilityPrefs } from '../types';
import { FontSizes, getAnimationDuration } from '../theme/accessibility';
import { getColors, ColorScheme } from '../theme/colors';

export function useAccessibility() {
  const { state, dispatch } = useAppContext();
  const prefs = state.accessibility;

  // ─── Detect System Preferences ────────────────────────────────────────

  useEffect(() => {
    // Screen reader
    AccessibilityInfo.isScreenReaderEnabled().then((enabled) => {
      if (enabled !== prefs.screenReaderEnabled) {
        dispatch({
          type: 'SET_ACCESSIBILITY',
          payload: { screenReaderEnabled: enabled },
        });
      }
    });

    const screenReaderSub = AccessibilityInfo.addEventListener(
      'screenReaderChanged',
      (enabled: boolean) => {
        dispatch({
          type: 'SET_ACCESSIBILITY',
          payload: { screenReaderEnabled: enabled },
        });
      }
    );

    // Reduce motion
    AccessibilityInfo.isReduceMotionEnabled().then((enabled) => {
      if (enabled !== prefs.reducedMotion) {
        dispatch({
          type: 'SET_ACCESSIBILITY',
          payload: { reducedMotion: enabled },
        });
      }
    });

    const reduceMotionSub = AccessibilityInfo.addEventListener(
      'reduceMotionChanged',
      (enabled: boolean) => {
        dispatch({
          type: 'SET_ACCESSIBILITY',
          payload: { reducedMotion: enabled },
        });
      }
    );

    return () => {
      screenReaderSub.remove();
      reduceMotionSub.remove();
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // ─── Update Preferences ──────────────────────────────────────────────

  const updatePrefs = useCallback(
    (updates: Partial<AccessibilityPrefs>) => {
      dispatch({ type: 'SET_ACCESSIBILITY', payload: updates });
    },
    [dispatch]
  );

  const toggleHighContrast = useCallback(() => {
    updatePrefs({ highContrastEnabled: !prefs.highContrastEnabled });
  }, [prefs.highContrastEnabled, updatePrefs]);

  const toggleCaptioning = useCallback(() => {
    updatePrefs({ captioningEnabled: !prefs.captioningEnabled });
  }, [prefs.captioningEnabled, updatePrefs]);

  const toggleHapticFeedback = useCallback(() => {
    updatePrefs({ hapticFeedback: !prefs.hapticFeedback });
  }, [prefs.hapticFeedback, updatePrefs]);

  const setFontSize = useCallback(
    (size: AccessibilityPrefs['fontSize']) => {
      updatePrefs({ fontSize: size });
    },
    [updatePrefs]
  );

  // ─── Computed Values ─────────────────────────────────────────────────

  const fonts = FontSizes[prefs.fontSize];

  // Determine color mode (could integrate with system dark mode)
  const colorMode: 'light' | 'dark' = 'dark'; // default to dark for museum context
  const colors: ColorScheme = getColors(colorMode, prefs.highContrastEnabled);

  const animDuration = (baseMs: number) =>
    getAnimationDuration(baseMs, prefs.reducedMotion);

  // ─── Announcement Helper ──────────────────────────────────────────────

  const announce = useCallback((message: string) => {
    AccessibilityInfo.announceForAccessibility(message);
  }, []);

  // ─── Haptic Helper ───────────────────────────────────────────────────

  const haptic = useCallback(
    async (type: 'light' | 'medium' | 'heavy' | 'success' | 'warning' | 'error' = 'light') => {
      if (!prefs.hapticFeedback) return;
      try {
        const Haptics = require('expo-haptics');
        switch (type) {
          case 'light':
            await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            break;
          case 'medium':
            await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
            break;
          case 'heavy':
            await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
            break;
          case 'success':
            await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            break;
          case 'warning':
            await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
            break;
          case 'error':
            await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
            break;
        }
      } catch {
        // Haptics not available on this device
      }
    },
    [prefs.hapticFeedback]
  );

  return {
    // State
    prefs,
    fonts,
    colors,
    // Actions
    updatePrefs,
    toggleHighContrast,
    toggleCaptioning,
    toggleHapticFeedback,
    setFontSize,
    // Helpers
    animDuration,
    announce,
    haptic,
  };
}
