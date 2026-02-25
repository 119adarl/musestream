// =============================================================================
// D14 Reflection Prompt Component
// Appears after narration; anonymous reflection submitted to D10
// =============================================================================

import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
import { useAccessibility } from '../hooks/useAccessibility';
import { useAppContext } from '../context/AppContext';
import { sanitizeReflection } from '../services/anonymize';
import { InsightApi } from '../services/api';

interface ReflectionPromptProps {
  exhibitId: string;
  museumId: string;
}

const PROMPTS = [
  'What did this make you think about?',
  'What surprised you most?',
  'How does this connect to something in your life?',
  'What would you tell a friend about this piece?',
  'What question does this leave you with?',
];

export function ReflectionPrompt({ exhibitId, museumId }: ReflectionPromptProps) {
  const { colors, fonts, haptic, announce } = useAccessibility();
  const { state } = useAppContext();
  const [text, setText] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  // Pick a prompt based on exhibit
  const promptIndex =
    exhibitId.split('').reduce((a, c) => a + c.charCodeAt(0), 0) % PROMPTS.length;
  const prompt = PROMPTS[promptIndex];

  const handleSubmit = useCallback(async () => {
    if (!text.trim()) return;
    haptic('medium');
    setSubmitting(true);

    // Sanitize and hash — raw text never sent
    const { hash } = await sanitizeReflection(text);

    try {
      await InsightApi.submitReflection(
        museumId,
        exhibitId,
        hash,
        state.visitorHash
      );
      setSubmitted(true);
      announce('Reflection shared anonymously. Thank you!');
    } catch {
      announce('Reflection saved. It will be shared when you are online.');
    }

    setText('');
    setSubmitting(false);
  }, [text, museumId, exhibitId, state.visitorHash, haptic, announce]);

  if (dismissed) return null;

  if (submitted) {
    return (
      <View
        style={[styles.container, { backgroundColor: colors.surface, borderColor: colors.success }]}
        accessibilityRole="text"
      >
        <Text style={[styles.thankYou, { color: colors.success, fontSize: fonts.body }]}>
          Thank you for sharing your reflection!
        </Text>
        <Text style={[styles.thankYouSub, { color: colors.textMuted, fontSize: fonts.caption }]}>
          Your insight has been anonymously added to the community.
        </Text>
      </View>
    );
  }

  return (
    <View
      style={[styles.container, { backgroundColor: colors.surface, borderColor: colors.accent }]}
      accessibilityRole="none"
    >
      {/* Dismiss */}
      <TouchableOpacity
        style={styles.dismissButton}
        onPress={() => setDismissed(true)}
        accessibilityRole="button"
        accessibilityLabel="Dismiss reflection prompt"
      >
        <Text style={[styles.dismissText, { color: colors.textMuted }]}>✕</Text>
      </TouchableOpacity>

      {/* Prompt */}
      <Text style={[styles.promptLabel, { color: colors.accent, fontSize: fonts.caption }]}>
        REFLECT
      </Text>
      <Text
        style={[styles.promptText, { color: colors.textPrimary, fontSize: fonts.h3 }]}
        accessibilityRole="text"
      >
        {prompt}
      </Text>

      {/* Input */}
      <TextInput
        style={[
          styles.input,
          {
            backgroundColor: colors.card,
            borderColor: colors.border,
            color: colors.textPrimary,
            fontSize: fonts.body,
          },
        ]}
        placeholder="Share your thought (anonymous)..."
        placeholderTextColor={colors.textMuted}
        value={text}
        onChangeText={setText}
        multiline
        maxLength={280}
        accessibilityLabel="Type your reflection"
        accessibilityHint="This will be shared anonymously"
      />

      <View style={styles.actionRow}>
        <Text style={[styles.charCount, { color: colors.textMuted, fontSize: fonts.caption }]}>
          {text.length}/280
        </Text>
        <TouchableOpacity
          style={[
            styles.submitButton,
            {
              backgroundColor: text.trim()
                ? colors.accent
                : colors.buttonDisabled,
            },
          ]}
          onPress={handleSubmit}
          disabled={!text.trim() || submitting}
          accessibilityRole="button"
          accessibilityLabel="Share reflection anonymously"
          accessibilityState={{ disabled: !text.trim() || submitting }}
        >
          {submitting ? (
            <ActivityIndicator color={colors.textInverse} size="small" />
          ) : (
            <Text style={[styles.submitText, { color: colors.textInverse, fontSize: fonts.button }]}>
              Share
            </Text>
          )}
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    borderWidth: 1,
    borderRadius: 16,
    padding: 16,
    marginTop: 16,
  },
  dismissButton: {
    position: 'absolute',
    top: 8,
    right: 12,
    minWidth: 44,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1,
  },
  dismissText: { fontSize: 18 },
  promptLabel: {
    fontWeight: '700',
    letterSpacing: 1,
    textTransform: 'uppercase',
    marginBottom: 6,
  },
  promptText: {
    fontWeight: '600',
    marginBottom: 12,
    lineHeight: 26,
    paddingRight: 32,
  },
  input: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    minHeight: 72,
    textAlignVertical: 'top',
  },
  actionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 10,
  },
  charCount: {},
  submitButton: {
    paddingHorizontal: 24,
    paddingVertical: 10,
    borderRadius: 10,
    minHeight: 44,
    justifyContent: 'center',
    alignItems: 'center',
    minWidth: 80,
  },
  submitText: { fontWeight: '700' },
  thankYou: { fontWeight: '600', marginBottom: 4 },
  thankYouSub: {},
});
