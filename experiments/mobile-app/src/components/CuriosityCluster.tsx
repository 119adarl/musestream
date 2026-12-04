// =============================================================================
// D14 Curiosity Cluster Component
// Displays D10 curiosity clusters with trend and top questions
// =============================================================================

import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { useAccessibility } from '../hooks/useAccessibility';
import { CuriosityCluster as CuriosityClusterType } from '../types';

interface CuriosityClusterProps {
  cluster: CuriosityClusterType;
}

const TREND_ICONS = {
  rising: '📈',
  stable: '➡️',
  declining: '📉',
};

export function CuriosityCluster({ cluster }: CuriosityClusterProps) {
  const { colors, fonts, haptic } = useAccessibility();
  const [expanded, setExpanded] = useState(false);

  return (
    <TouchableOpacity
      style={[styles.container, { backgroundColor: colors.card, borderColor: colors.border }]}
      onPress={() => {
        haptic('light');
        setExpanded(!expanded);
      }}
      accessibilityRole="button"
      accessibilityLabel={`Curiosity cluster: ${cluster.theme}. ${cluster.questionCount} questions. Trend: ${cluster.trendDirection}`}
      accessibilityHint={expanded ? 'Tap to collapse' : 'Tap to see top questions'}
      accessibilityState={{ expanded }}
    >
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <Text style={[styles.theme, { color: colors.textPrimary, fontSize: fonts.h3 }]}>
            {cluster.theme}
          </Text>
          <Text style={[styles.meta, { color: colors.textMuted, fontSize: fonts.caption }]}>
            {cluster.questionCount} questions {TREND_ICONS[cluster.trendDirection]}
          </Text>
        </View>
        <View
          style={[
            styles.trendBadge,
            {
              backgroundColor:
                cluster.trendDirection === 'rising'
                  ? colors.success + '20'
                  : cluster.trendDirection === 'declining'
                  ? colors.error + '20'
                  : colors.info + '20',
            },
          ]}
        >
          <Text
            style={[
              styles.trendText,
              {
                color:
                  cluster.trendDirection === 'rising'
                    ? colors.success
                    : cluster.trendDirection === 'declining'
                    ? colors.error
                    : colors.info,
                fontSize: fonts.caption,
              },
            ]}
          >
            {cluster.trendDirection}
          </Text>
        </View>
      </View>

      {/* Expanded: Top Questions */}
      {expanded && cluster.topQuestions.length > 0 && (
        <View style={[styles.questionsSection, { borderTopColor: colors.divider }]}>
          <Text style={[styles.questionsLabel, { color: colors.textSecondary, fontSize: fonts.caption }]}>
            Top Questions
          </Text>
          {cluster.topQuestions.map((q, i) => (
            <View
              key={i}
              style={[styles.questionRow, { borderBottomColor: colors.divider }]}
              accessibilityRole="text"
            >
              <Text style={[styles.questionNumber, { color: colors.accent, fontSize: fonts.caption }]}>
                {i + 1}.
              </Text>
              <Text style={[styles.questionText, { color: colors.textPrimary, fontSize: fonts.body }]}>
                {q}
              </Text>
            </View>
          ))}
        </View>
      )}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: {
    borderWidth: 1,
    borderRadius: 14,
    padding: 16,
    marginBottom: 12,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  headerLeft: { flex: 1 },
  theme: { fontWeight: '600', marginBottom: 4 },
  meta: {},
  trendBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  trendText: {
    fontWeight: '600',
    textTransform: 'capitalize',
  },
  questionsSection: {
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
  },
  questionsLabel: {
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 8,
  },
  questionRow: {
    flexDirection: 'row',
    paddingVertical: 8,
    borderBottomWidth: 0.5,
    minHeight: 36,
    alignItems: 'flex-start',
  },
  questionNumber: { fontWeight: '700', width: 24 },
  questionText: { flex: 1, lineHeight: 20 },
});
