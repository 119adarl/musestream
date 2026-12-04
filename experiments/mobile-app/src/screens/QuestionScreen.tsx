// =============================================================================
// D14 Question Screen — Anonymous Q&A
// Hashed before send, response streamed back
// Integrates with D4 (Question Intelligence) via D12 API
// =============================================================================

import React, { useState, useCallback, useRef, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  SafeAreaView,
  ScrollView,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { useAccessibility } from '../hooks/useAccessibility';
import { useAppContext } from '../context/AppContext';
import { sanitizeAndHashQuestion } from '../services/anonymize';
import { QuestionApi } from '../services/api';
import { QuestionQueue } from '../services/offline';
import { QuestionSubmission, QuestionResponse } from '../types';

interface QuestionScreenProps {
  navigation: any;
  route: { params: { exhibitId: string; museumId: string } };
}

export function QuestionScreen({ navigation, route }: QuestionScreenProps) {
  const { exhibitId, museumId } = route.params;
  const { colors, fonts, announce, haptic, prefs } = useAccessibility();
  const { state, dispatch } = useAppContext();

  const [questionText, setQuestionText] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [piiWarning, setPiiWarning] = useState(false);
  const [response, setResponse] = useState<QuestionResponse | null>(null);
  const [topQuestions, setTopQuestions] = useState<string[]>([]);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Load top questions for this exhibit
  useEffect(() => {
    (async () => {
      try {
        const result = await QuestionApi.getTopQuestions(exhibitId);
        if (result.success) {
          setTopQuestions(result.data);
        }
      } catch {
        // Offline — skip
      }
    })();
    return () => {
      if (pollRef.current) clearInterval(pollRef.current);
    };
  }, [exhibitId]);

  const handleSubmit = useCallback(async () => {
    if (!questionText.trim()) return;

    haptic('medium');
    setIsSubmitting(true);
    setPiiWarning(false);

    // Step 1: Sanitize and hash — raw text NEVER leaves the device
    const { hash, piiDetected } = await sanitizeAndHashQuestion(questionText);

    if (piiDetected) {
      setPiiWarning(true);
      announce(
        'Personal information detected and automatically removed for your privacy.'
      );
    }

    // Step 2: Build submission (hash only)
    const submission: QuestionSubmission = {
      questionHash: hash,
      exhibitId,
      museumId,
      sessionId: state.tourSession?.sessionId || 'anonymous',
      timestamp: Date.now(),
    };

    // Step 3: Submit
    try {
      if (state.isOnline) {
        const result = await QuestionApi.submit(submission);
        if (result.success) {
          dispatch({ type: 'ADD_PENDING_QUESTION', payload: submission });
          announce('Question submitted anonymously. Waiting for response.');

          // Step 4: Poll for response
          pollForResponse(hash);
        }
      } else {
        // Queue for later
        await QuestionQueue.enqueue({
          questionHash: hash,
          exhibitId,
          museumId,
          sessionId: state.tourSession?.sessionId || 'anonymous',
          timestamp: Date.now(),
        });
        announce('Question saved. It will be submitted when you are back online.');
      }
    } catch {
      // Queue offline
      await QuestionQueue.enqueue({
        questionHash: hash,
        exhibitId,
        museumId,
        sessionId: state.tourSession?.sessionId || 'anonymous',
        timestamp: Date.now(),
      });
    }

    setQuestionText('');
    setIsSubmitting(false);
  }, [
    questionText,
    exhibitId,
    museumId,
    state.tourSession,
    state.isOnline,
    dispatch,
    haptic,
    announce,
  ]);

  const pollForResponse = useCallback(
    (hash: string) => {
      let attempts = 0;
      const maxAttempts = 30;

      pollRef.current = setInterval(async () => {
        attempts++;
        if (attempts > maxAttempts) {
          if (pollRef.current) clearInterval(pollRef.current);
          return;
        }

        try {
          const result = await QuestionApi.getResponse(hash);
          if (result.success && result.data.streamComplete) {
            setResponse(result.data);
            dispatch({
              type: 'SET_QUESTION_RESPONSE',
              payload: { hash, response: result.data },
            });
            dispatch({ type: 'REMOVE_PENDING_QUESTION', payload: hash });
            announce('Response received');
            if (pollRef.current) clearInterval(pollRef.current);
          }
        } catch {
          // Retry on next interval
        }
      }, 2000);
    },
    [dispatch, announce]
  );

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView contentContainerStyle={styles.content}>
          {/* Header */}
          <Text
            style={[styles.title, { color: colors.textPrimary, fontSize: fonts.h2 }]}
            accessibilityRole="header"
          >
            Ask a Question
          </Text>
          <Text style={[styles.subtitle, { color: colors.textSecondary, fontSize: fonts.body }]}>
            Your question is anonymized before sending. We never store the original text.
          </Text>

          {/* PII Warning */}
          {piiWarning && (
            <View
              style={[styles.warningBox, { backgroundColor: colors.warning + '20', borderColor: colors.warning }]}
              accessibilityRole="alert"
            >
              <Text style={[styles.warningText, { color: colors.warning, fontSize: fonts.caption }]}>
                Personal information was detected and automatically removed before sending.
              </Text>
            </View>
          )}

          {/* Input */}
          <TextInput
            style={[
              styles.input,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
                color: colors.textPrimary,
                fontSize: fonts.body,
              },
            ]}
            placeholder="What would you like to know about this exhibit?"
            placeholderTextColor={colors.textMuted}
            value={questionText}
            onChangeText={setQuestionText}
            multiline
            maxLength={500}
            textAlignVertical="top"
            accessibilityLabel="Type your question here"
            accessibilityHint="Your question will be anonymized before sending"
          />

          <Text style={[styles.charCount, { color: colors.textMuted, fontSize: fonts.caption }]}>
            {questionText.length}/500
          </Text>

          {/* Submit */}
          <TouchableOpacity
            style={[
              styles.submitButton,
              {
                backgroundColor: questionText.trim()
                  ? colors.buttonPrimary
                  : colors.buttonDisabled,
              },
            ]}
            onPress={handleSubmit}
            disabled={!questionText.trim() || isSubmitting}
            accessibilityRole="button"
            accessibilityLabel="Submit question anonymously"
            accessibilityState={{ disabled: !questionText.trim() || isSubmitting }}
          >
            {isSubmitting ? (
              <ActivityIndicator color={colors.textInverse} />
            ) : (
              <Text
                style={[styles.submitText, { color: colors.textInverse, fontSize: fonts.button }]}
              >
                Submit Anonymously
              </Text>
            )}
          </TouchableOpacity>

          {/* Response */}
          {response && (
            <View
              style={[styles.responseBox, { backgroundColor: colors.surface, borderColor: colors.primary }]}
              accessibilityRole="text"
              accessibilityLabel={`Answer: ${response.answer}`}
            >
              <Text style={[styles.responseLabel, { color: colors.primary, fontSize: fonts.caption }]}>
                Response
              </Text>
              <Text style={[styles.responseText, { color: colors.textPrimary, fontSize: fonts.body }]}>
                {response.answer}
              </Text>
              {response.sources.length > 0 && (
                <Text style={[styles.sourcesText, { color: colors.textMuted, fontSize: fonts.caption }]}>
                  Sources: {response.sources.join(', ')}
                </Text>
              )}
            </View>
          )}

          {/* Top Questions */}
          {topQuestions.length > 0 && (
            <View style={styles.topSection}>
              <Text
                style={[styles.topTitle, { color: colors.textPrimary, fontSize: fonts.h3 }]}
                accessibilityRole="header"
              >
                Popular Questions
              </Text>
              {topQuestions.map((q, i) => (
                <View
                  key={i}
                  style={[styles.topQuestion, { backgroundColor: colors.card, borderColor: colors.border }]}
                  accessibilityRole="text"
                >
                  <Text style={[styles.topQuestionText, { color: colors.textSecondary, fontSize: fonts.body }]}>
                    {q}
                  </Text>
                </View>
              ))}
            </View>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  flex: { flex: 1 },
  content: { padding: 24 },
  title: { fontWeight: '700', marginBottom: 8 },
  subtitle: { marginBottom: 20, lineHeight: 22 },
  warningBox: {
    borderWidth: 1,
    borderRadius: 10,
    padding: 12,
    marginBottom: 16,
  },
  warningText: { fontWeight: '500' },
  input: {
    borderWidth: 1,
    borderRadius: 14,
    padding: 16,
    minHeight: 120,
    maxHeight: 200,
  },
  charCount: { textAlign: 'right', marginTop: 4, marginBottom: 16 },
  submitButton: {
    paddingVertical: 16,
    borderRadius: 14,
    alignItems: 'center',
    minHeight: 52,
  },
  submitText: { fontWeight: '700' },
  responseBox: {
    borderWidth: 1,
    borderRadius: 14,
    padding: 16,
    marginTop: 24,
  },
  responseLabel: { fontWeight: '700', marginBottom: 8, textTransform: 'uppercase', letterSpacing: 0.5 },
  responseText: { lineHeight: 22, marginBottom: 8 },
  sourcesText: { fontStyle: 'italic' },
  topSection: { marginTop: 32 },
  topTitle: { fontWeight: '600', marginBottom: 12 },
  topQuestion: {
    borderWidth: 1,
    borderRadius: 10,
    padding: 12,
    marginBottom: 8,
    minHeight: 44,
    justifyContent: 'center',
  },
  topQuestionText: { lineHeight: 20 },
});
