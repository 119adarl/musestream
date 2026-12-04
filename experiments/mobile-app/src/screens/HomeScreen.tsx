// =============================================================================
// D14 Home Screen — Entry Point
// Tour resume, museum selection, QR activation
// =============================================================================

import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  StatusBar,
  SafeAreaView,
  Image,
  ActivityIndicator,
} from 'react-native';
import { useAccessibility } from '../hooks/useAccessibility';
import { useTour } from '../hooks/useTour';

interface HomeScreenProps {
  navigation: any;
}

export function HomeScreen({ navigation }: HomeScreenProps) {
  const { colors, fonts, announce, haptic } = useAccessibility();
  const { tourSession, resumeTour, loadMuseums } = useTour();
  const [isResuming, setIsResuming] = useState(true);

  useEffect(() => {
    (async () => {
      const resumed = await resumeTour();
      if (resumed) {
        announce('Resuming your tour');
        navigation.navigate('Tour', {
          museumId: tourSession?.museumId || '',
        });
      }
      setIsResuming(false);
    })();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    loadMuseums();
  }, [loadMuseums]);

  if (isResuming) {
    return (
      <SafeAreaView
        style={[styles.container, { backgroundColor: colors.background }]}
      >
        <ActivityIndicator
          size="large"
          color={colors.primary}
          accessibilityLabel="Loading your experience"
        />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView
      style={[styles.container, { backgroundColor: colors.background }]}
    >
      <StatusBar barStyle="light-content" />

      {/* Hero */}
      <View style={styles.hero}>
        <Text
          style={[styles.title, { color: colors.textPrimary, fontSize: fonts.h1 }]}
          accessibilityRole="header"
        >
          Museum Visitor
        </Text>
        <Text
          style={[
            styles.subtitle,
            { color: colors.textSecondary, fontSize: fonts.body },
          ]}
        >
          AI-powered cultural experiences
        </Text>
      </View>

      {/* Actions */}
      <View style={styles.actions}>
        <TouchableOpacity
          style={[styles.primaryButton, { backgroundColor: colors.buttonPrimary }]}
          onPress={() => {
            haptic('medium');
            navigation.navigate('MuseumSelect');
          }}
          accessibilityRole="button"
          accessibilityLabel="Select a museum to start your tour"
          accessibilityHint="Opens museum selection screen"
        >
          <Text
            style={[
              styles.buttonText,
              { color: colors.textInverse, fontSize: fonts.button },
            ]}
          >
            Start a Tour
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[
            styles.secondaryButton,
            { backgroundColor: colors.buttonSecondary, borderColor: colors.border },
          ]}
          onPress={() => {
            haptic('light');
            navigation.navigate('MuseumSelect');
            // QR mode is triggered inside MuseumSelect
          }}
          accessibilityRole="button"
          accessibilityLabel="Scan QR code to start tour"
          accessibilityHint="Opens camera to scan a museum QR code"
        >
          <Text
            style={[
              styles.buttonText,
              { color: colors.textPrimary, fontSize: fonts.button },
            ]}
          >
            Scan QR Code
          </Text>
        </TouchableOpacity>

        {/* Insight Stream */}
        <TouchableOpacity
          style={[styles.linkButton]}
          onPress={() => {
            haptic('light');
            navigation.navigate('InsightStream', { museumId: '' });
          }}
          accessibilityRole="button"
          accessibilityLabel="View community insights and reflections"
        >
          <Text
            style={[
              styles.linkText,
              { color: colors.primary, fontSize: fonts.body },
            ]}
          >
            Community Insights
          </Text>
        </TouchableOpacity>
      </View>

      {/* Footer */}
      <View style={styles.footer}>
        <TouchableOpacity
          onPress={() => navigation.navigate('Settings')}
          accessibilityRole="button"
          accessibilityLabel="Open settings"
          style={styles.settingsButton}
        >
          <Text style={[styles.settingsText, { color: colors.textMuted, fontSize: fonts.caption }]}>
            Settings & Accessibility
          </Text>
        </TouchableOpacity>
        <Text
          style={[styles.anonNotice, { color: colors.textMuted, fontSize: fonts.caption }]}
          accessibilityLabel="You are anonymous by default. No personal data is collected."
        >
          Anonymous by default. Your data stays yours.
        </Text>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'space-between',
    paddingHorizontal: 24,
  },
  hero: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  title: {
    fontWeight: '700',
    letterSpacing: 1,
    marginBottom: 8,
  },
  subtitle: {
    fontWeight: '400',
    opacity: 0.8,
  },
  actions: {
    flex: 1,
    justifyContent: 'center',
    gap: 16,
  },
  primaryButton: {
    paddingVertical: 18,
    borderRadius: 14,
    alignItems: 'center',
    minHeight: 56,
  },
  secondaryButton: {
    paddingVertical: 18,
    borderRadius: 14,
    borderWidth: 1.5,
    alignItems: 'center',
    minHeight: 56,
  },
  buttonText: {
    fontWeight: '600',
  },
  linkButton: {
    alignItems: 'center',
    paddingVertical: 12,
    minHeight: 44,
    justifyContent: 'center',
  },
  linkText: {
    fontWeight: '500',
  },
  footer: {
    paddingBottom: 24,
    alignItems: 'center',
    gap: 8,
  },
  settingsButton: {
    minHeight: 44,
    justifyContent: 'center',
  },
  settingsText: {
    fontWeight: '500',
  },
  anonNotice: {
    textAlign: 'center',
  },
});
