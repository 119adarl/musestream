// =============================================================================
// D14 Settings Screen — Accessibility, Identity, Cache Management
// =============================================================================

import React, { useCallback, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Switch,
  TouchableOpacity,
  SafeAreaView,
  ScrollView,
  Alert,
} from 'react-native';
import { useAccessibility } from '../hooks/useAccessibility';
import { useAppContext } from '../context/AppContext';
import { clearAllCache } from '../services/offline';
import { AccessibilityPrefs } from '../types';

interface SettingsScreenProps {
  navigation: any;
}

export function SettingsScreen({ navigation }: SettingsScreenProps) {
  const { colors, fonts, prefs, updatePrefs, toggleHighContrast, toggleCaptioning, toggleHapticFeedback, announce } = useAccessibility();
  const { state, dispatch } = useAppContext();
  const [clearing, setClearing] = useState(false);

  const fontSizes: AccessibilityPrefs['fontSize'][] = ['small', 'medium', 'large', 'xlarge'];

  const handleClearCache = useCallback(async () => {
    Alert.alert(
      'Clear Cache',
      'This will remove all offline data, including downloaded audio. Continue?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Clear',
          style: 'destructive',
          onPress: async () => {
            setClearing(true);
            await clearAllCache();
            dispatch({ type: 'SET_OFFLINE_EXHIBITS', payload: [] });
            setClearing(false);
            announce('Cache cleared');
          },
        },
      ]
    );
  }, [dispatch, announce]);

  const handleOptInIdentity = useCallback(() => {
    if (state.isIdentified) {
      Alert.alert(
        'Go Anonymous',
        'Your identity link will be removed. Your data remains anonymous.',
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Go Anonymous',
            onPress: () => dispatch({ type: 'SET_IDENTIFIED', payload: false }),
          },
        ]
      );
    } else {
      Alert.alert(
        'Opt-In Identity',
        'Link an identity to see personalized cross-visit insights. Your data is still hashed and anonymous in the community.',
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Link Identity',
            onPress: () => dispatch({ type: 'SET_IDENTIFIED', payload: true }),
          },
        ]
      );
    }
  }, [state.isIdentified, dispatch]);

  const renderToggleRow = (
    label: string,
    value: boolean,
    onToggle: () => void,
    hint?: string
  ) => (
    <View style={[styles.row, { borderBottomColor: colors.divider }]}>
      <View style={styles.rowLabel}>
        <Text style={[styles.rowText, { color: colors.textPrimary, fontSize: fonts.body }]}>
          {label}
        </Text>
        {hint && (
          <Text style={[styles.rowHint, { color: colors.textMuted, fontSize: fonts.caption }]}>
            {hint}
          </Text>
        )}
      </View>
      <Switch
        value={value}
        onValueChange={onToggle}
        trackColor={{ false: colors.buttonDisabled, true: colors.primaryLight }}
        thumbColor={value ? colors.primary : '#f4f3f4'}
        accessibilityLabel={label}
        accessibilityState={{ checked: value }}
        accessibilityRole="switch"
      />
    </View>
  );

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
      <ScrollView contentContainerStyle={styles.content}>
        {/* Accessibility Section */}
        <Text
          style={[styles.sectionTitle, { color: colors.textPrimary, fontSize: fonts.h3 }]}
          accessibilityRole="header"
        >
          Accessibility
        </Text>

        {renderToggleRow(
          'High Contrast Mode',
          prefs.highContrastEnabled,
          toggleHighContrast,
          'WCAG AAA compliant colors'
        )}

        {renderToggleRow(
          'Captioning',
          prefs.captioningEnabled,
          toggleCaptioning,
          'Show text captions during audio narration'
        )}

        {renderToggleRow(
          'Haptic Feedback',
          prefs.hapticFeedback,
          toggleHapticFeedback,
          'Vibration on interactions'
        )}

        {/* Screen Reader Status */}
        <View style={[styles.row, { borderBottomColor: colors.divider }]}>
          <View style={styles.rowLabel}>
            <Text style={[styles.rowText, { color: colors.textPrimary, fontSize: fonts.body }]}>
              Screen Reader
            </Text>
            <Text style={[styles.rowHint, { color: colors.textMuted, fontSize: fonts.caption }]}>
              Detected from system settings
            </Text>
          </View>
          <Text style={[styles.statusText, { color: prefs.screenReaderEnabled ? colors.success : colors.textMuted, fontSize: fonts.body }]}>
            {prefs.screenReaderEnabled ? 'Active' : 'Off'}
          </Text>
        </View>

        {/* Font Size */}
        <Text
          style={[styles.sectionTitle, { color: colors.textPrimary, fontSize: fonts.h3, marginTop: 32 }]}
          accessibilityRole="header"
        >
          Text Size
        </Text>
        <View style={styles.fontSizeRow}>
          {fontSizes.map((size) => (
            <TouchableOpacity
              key={size}
              style={[
                styles.fontSizeButton,
                {
                  backgroundColor:
                    prefs.fontSize === size ? colors.primary : colors.card,
                  borderColor:
                    prefs.fontSize === size ? colors.primary : colors.border,
                },
              ]}
              onPress={() => updatePrefs({ fontSize: size })}
              accessibilityRole="radio"
              accessibilityState={{ selected: prefs.fontSize === size }}
              accessibilityLabel={`${size} text size`}
            >
              <Text
                style={[
                  styles.fontSizeLabel,
                  {
                    color:
                      prefs.fontSize === size
                        ? colors.textInverse
                        : colors.textPrimary,
                    fontSize: size === 'small' ? 12 : size === 'medium' ? 14 : size === 'large' ? 16 : 18,
                  },
                ]}
              >
                {size.charAt(0).toUpperCase() + size.slice(1)}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Identity Section */}
        <Text
          style={[styles.sectionTitle, { color: colors.textPrimary, fontSize: fonts.h3, marginTop: 32 }]}
          accessibilityRole="header"
        >
          Identity
        </Text>

        <View style={[styles.identityCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Text style={[styles.identityStatus, { color: colors.textPrimary, fontSize: fonts.body }]}>
            {state.isIdentified ? 'Identified (opt-in)' : 'Anonymous'}
          </Text>
          <Text style={[styles.identityHint, { color: colors.textMuted, fontSize: fonts.caption }]}>
            {state.isIdentified
              ? 'Your visits are linked for personalized experiences.'
              : 'No personal data is collected or stored.'}
          </Text>
          <TouchableOpacity
            style={[styles.identityButton, { borderColor: colors.primary }]}
            onPress={handleOptInIdentity}
            accessibilityRole="button"
            accessibilityLabel={
              state.isIdentified
                ? 'Switch to anonymous mode'
                : 'Opt in to linked identity'
            }
          >
            <Text style={[styles.identityButtonText, { color: colors.primary, fontSize: fonts.button }]}>
              {state.isIdentified ? 'Go Anonymous' : 'Link Identity'}
            </Text>
          </TouchableOpacity>
        </View>

        {/* Data Section */}
        <Text
          style={[styles.sectionTitle, { color: colors.textPrimary, fontSize: fonts.h3, marginTop: 32 }]}
          accessibilityRole="header"
        >
          Data & Storage
        </Text>

        <View style={[styles.row, { borderBottomColor: colors.divider }]}>
          <Text style={[styles.rowText, { color: colors.textPrimary, fontSize: fonts.body }]}>
            Offline Exhibits
          </Text>
          <Text style={[styles.statusText, { color: colors.textSecondary, fontSize: fonts.body }]}>
            {state.offlineExhibitIds.length} downloaded
          </Text>
        </View>

        <TouchableOpacity
          style={[styles.dangerButton, { borderColor: colors.error }]}
          onPress={handleClearCache}
          disabled={clearing}
          accessibilityRole="button"
          accessibilityLabel="Clear all offline cache"
        >
          <Text style={[styles.dangerText, { color: colors.error, fontSize: fonts.button }]}>
            {clearing ? 'Clearing...' : 'Clear All Cache'}
          </Text>
        </TouchableOpacity>

        {/* Version */}
        <Text style={[styles.version, { color: colors.textMuted, fontSize: fonts.caption }]}>
          Museum Visitor v1.0.0 — Agent D14
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: 24, paddingBottom: 48 },
  sectionTitle: { fontWeight: '700', marginBottom: 16 },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 16,
    borderBottomWidth: 1,
    minHeight: 56,
  },
  rowLabel: { flex: 1, marginRight: 16 },
  rowText: { fontWeight: '500' },
  rowHint: { marginTop: 2 },
  statusText: { fontWeight: '600' },
  fontSizeRow: {
    flexDirection: 'row',
    gap: 8,
  },
  fontSizeButton: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    minHeight: 44,
    justifyContent: 'center',
  },
  fontSizeLabel: { fontWeight: '600' },
  identityCard: {
    borderWidth: 1,
    borderRadius: 14,
    padding: 16,
  },
  identityStatus: { fontWeight: '600', marginBottom: 4 },
  identityHint: { marginBottom: 16 },
  identityButton: {
    borderWidth: 1.5,
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: 'center',
    minHeight: 44,
    justifyContent: 'center',
  },
  identityButtonText: { fontWeight: '600' },
  dangerButton: {
    borderWidth: 1.5,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 16,
    minHeight: 48,
    justifyContent: 'center',
  },
  dangerText: { fontWeight: '600' },
  version: {
    textAlign: 'center',
    marginTop: 48,
  },
});
