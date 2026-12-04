// =============================================================================
// D14 Tour Screen — Active Tour Experience
// Audio player, exhibit info, reflection prompts, navigation
// Integrates with D1 (behavioral), D3 (personalization), D13 (narration)
// =============================================================================

import React, { useEffect, useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  SafeAreaView,
  ScrollView,
  Alert,
  Dimensions,
} from 'react-native';
import { useAccessibility } from '../hooks/useAccessibility';
import { useTour } from '../hooks/useTour';
import { useAudio } from '../hooks/useAudio';
import { AudioPlayer } from '../components/AudioPlayer';
import { ReflectionPrompt } from '../components/ReflectionPrompt';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

interface TourScreenProps {
  navigation: any;
  route: { params: { museumId: string } };
}

export function TourScreen({ navigation, route }: TourScreenProps) {
  const { colors, fonts, announce, haptic, prefs } = useAccessibility();
  const {
    tourSession,
    currentExhibit,
    progress,
    completeExhibit,
    skipExhibit,
    goToExhibit,
    endTour,
  } = useTour();
  const { playExhibit, isPlaying, isComplete: audioComplete } = useAudio();
  const [showReflection, setShowReflection] = useState(false);

  // Auto-play audio when exhibit changes
  useEffect(() => {
    if (currentExhibit) {
      announce(`Now viewing: ${currentExhibit.title} by ${currentExhibit.artist}`);
      playExhibit(currentExhibit);
      setShowReflection(false);
    }
  }, [currentExhibit?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // Show reflection prompt when audio completes
  useEffect(() => {
    if (audioComplete && currentExhibit) {
      setShowReflection(true);
      announce('Audio complete. You may reflect on this exhibit.');
    }
  }, [audioComplete]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleNext = useCallback(() => {
    if (!currentExhibit) return;
    haptic('light');
    completeExhibit(currentExhibit.id);
    setShowReflection(false);
  }, [currentExhibit, completeExhibit, haptic]);

  const handleSkip = useCallback(() => {
    if (!currentExhibit) return;
    haptic('light');
    skipExhibit(currentExhibit.id);
    setShowReflection(false);
  }, [currentExhibit, skipExhibit, haptic]);

  const handleEndTour = useCallback(() => {
    Alert.alert(
      'End Tour',
      'Are you sure you want to end your tour?',
      [
        { text: 'Continue Tour', style: 'cancel' },
        {
          text: 'End Tour',
          style: 'destructive',
          onPress: async () => {
            await endTour();
            navigation.navigate('Home');
          },
        },
      ]
    );
  }, [endTour, navigation]);

  if (!tourSession || !currentExhibit) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
        <Text
          style={[styles.emptyText, { color: colors.textSecondary, fontSize: fonts.body }]}
          accessibilityRole="text"
        >
          Tour completed! Thank you for visiting.
        </Text>
        <TouchableOpacity
          style={[styles.homeButton, { backgroundColor: colors.buttonPrimary }]}
          onPress={() => navigation.navigate('Home')}
          accessibilityRole="button"
          accessibilityLabel="Return home"
        >
          <Text style={[styles.homeButtonText, { color: colors.textInverse, fontSize: fonts.button }]}>
            Return Home
          </Text>
        </TouchableOpacity>
      </SafeAreaView>
    );
  }

  const exhibitNumber = tourSession.currentExhibitIndex + 1;
  const totalExhibits = tourSession.exhibits.length;

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
      {/* Progress Bar */}
      <View
        style={styles.progressContainer}
        accessibilityLabel={`Tour progress: ${Math.round(progress * 100)}%, exhibit ${exhibitNumber} of ${totalExhibits}`}
        accessibilityRole="progressbar"
        accessibilityValue={{
          min: 0,
          max: 100,
          now: Math.round(progress * 100),
        }}
      >
        <View style={[styles.progressTrack, { backgroundColor: colors.border }]}>
          <View
            style={[
              styles.progressFill,
              {
                backgroundColor: colors.primary,
                width: `${progress * 100}%`,
              },
            ]}
          />
        </View>
        <Text style={[styles.progressText, { color: colors.textMuted, fontSize: fonts.caption }]}>
          {exhibitNumber} / {totalExhibits}
        </Text>
      </View>

      <ScrollView
        style={styles.content}
        contentContainerStyle={styles.contentInner}
        showsVerticalScrollIndicator={false}
      >
        {/* Exhibit Header */}
        <View style={styles.exhibitHeader}>
          <Text
            style={[styles.exhibitTitle, { color: colors.textPrimary, fontSize: fonts.h2 }]}
            accessibilityRole="header"
          >
            {currentExhibit.title}
          </Text>
          <Text style={[styles.exhibitArtist, { color: colors.secondary, fontSize: fonts.body }]}>
            {currentExhibit.artist}, {currentExhibit.year}
          </Text>
          <Text style={[styles.exhibitMedium, { color: colors.textMuted, fontSize: fonts.caption }]}>
            {currentExhibit.medium} · Room {currentExhibit.room}
          </Text>
        </View>

        {/* Behavioral State Indicator */}
        <View
          style={[styles.stateChip, { backgroundColor: colors.surfaceElevated }]}
          accessibilityLabel={`Current engagement: ${tourSession.behavioralState}`}
        >
          <Text style={[styles.stateText, { color: colors.accent, fontSize: fonts.caption }]}>
            {tourSession.behavioralState}
          </Text>
        </View>

        {/* Audio Player */}
        <AudioPlayer />

        {/* Captioning */}
        {prefs.captioningEnabled && (
          <View
            style={[styles.captionBox, { backgroundColor: colors.surface, borderColor: colors.border }]}
            accessibilityRole="text"
            accessibilityLabel="Live caption of narration"
          >
            <Text style={[styles.captionText, { color: colors.textPrimary, fontSize: fonts.body }]}>
              [Live caption will appear here during narration playback]
            </Text>
          </View>
        )}

        {/* Reflection Prompt */}
        {showReflection && (
          <ReflectionPrompt
            exhibitId={currentExhibit.id}
            museumId={tourSession.museumId}
          />
        )}

        {/* Question Button */}
        <TouchableOpacity
          style={[styles.questionButton, { borderColor: colors.accent }]}
          onPress={() => {
            haptic('light');
            navigation.navigate('Question', {
              exhibitId: currentExhibit.id,
              museumId: tourSession.museumId,
            });
          }}
          accessibilityRole="button"
          accessibilityLabel="Ask a question about this exhibit"
        >
          <Text style={[styles.questionText, { color: colors.accent, fontSize: fonts.body }]}>
            Ask a Question
          </Text>
        </TouchableOpacity>
      </ScrollView>

      {/* Navigation Footer */}
      <View style={[styles.footer, { borderTopColor: colors.divider }]}>
        <TouchableOpacity
          style={[styles.footerButton, styles.skipButton]}
          onPress={handleSkip}
          accessibilityRole="button"
          accessibilityLabel="Skip this exhibit"
        >
          <Text style={[styles.skipText, { color: colors.textMuted, fontSize: fonts.button }]}>
            Skip
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.footerButton, styles.nextButton, { backgroundColor: colors.buttonPrimary }]}
          onPress={handleNext}
          accessibilityRole="button"
          accessibilityLabel={
            exhibitNumber < totalExhibits
              ? 'Continue to next exhibit'
              : 'Complete tour'
          }
        >
          <Text style={[styles.nextText, { color: colors.textInverse, fontSize: fonts.button }]}>
            {exhibitNumber < totalExhibits ? 'Next' : 'Finish'}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.footerButton, styles.endButton]}
          onPress={handleEndTour}
          accessibilityRole="button"
          accessibilityLabel="End tour early"
        >
          <Text style={[styles.endText, { color: colors.error, fontSize: fonts.caption }]}>
            End
          </Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  progressContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingVertical: 12,
  },
  progressTrack: {
    flex: 1,
    height: 4,
    borderRadius: 2,
    marginRight: 12,
    overflow: 'hidden',
  },
  progressFill: { height: '100%', borderRadius: 2 },
  progressText: { fontWeight: '600', minWidth: 44, textAlign: 'right' },
  content: { flex: 1 },
  contentInner: { paddingHorizontal: 24, paddingBottom: 24 },
  exhibitHeader: { marginBottom: 16 },
  exhibitTitle: { fontWeight: '700', marginBottom: 4 },
  exhibitArtist: { fontWeight: '500', marginBottom: 4 },
  exhibitMedium: {},
  stateChip: {
    alignSelf: 'flex-start',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    marginBottom: 20,
  },
  stateText: { fontWeight: '600', textTransform: 'uppercase', letterSpacing: 0.5 },
  captionBox: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 16,
    marginTop: 16,
    minHeight: 60,
  },
  captionText: { lineHeight: 22 },
  questionButton: {
    borderWidth: 1.5,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 20,
    minHeight: 48,
  },
  questionText: { fontWeight: '600' },
  footer: {
    flexDirection: 'row',
    borderTopWidth: 1,
    paddingHorizontal: 24,
    paddingVertical: 12,
    gap: 12,
  },
  footerButton: {
    minHeight: 48,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 12,
  },
  skipButton: { flex: 1 },
  skipText: { fontWeight: '500' },
  nextButton: { flex: 2, paddingVertical: 14 },
  nextText: { fontWeight: '700' },
  endButton: { flex: 1 },
  endText: { fontWeight: '500' },
  emptyText: { textAlign: 'center', marginTop: 100 },
  homeButton: {
    marginTop: 24,
    marginHorizontal: 48,
    paddingVertical: 16,
    borderRadius: 14,
    alignItems: 'center',
  },
  homeButtonText: { fontWeight: '600' },
});
