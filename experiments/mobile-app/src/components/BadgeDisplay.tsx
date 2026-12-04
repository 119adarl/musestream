// =============================================================================
// D14 Badge Display Component
// Shows visitor insight badges earned via D10 collective intelligence
// =============================================================================

import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useAccessibility } from '../hooks/useAccessibility';
import { BadgeType } from '../types';

interface BadgeDisplayProps {
  type: BadgeType;
  size?: 'small' | 'medium' | 'large';
  label?: string;
}

const BADGE_CONFIG: Record<
  BadgeType,
  { icon: string; color: string; label: string; description: string }
> = {
  first_insight: {
    icon: '💡',
    color: '#FFD700',
    label: 'First Insight',
    description: 'Shared your first reflection',
  },
  deep_thinker: {
    icon: '🧠',
    color: '#9B59B6',
    label: 'Deep Thinker',
    description: 'Contributed thoughtful reflections',
  },
  connector: {
    icon: '🔗',
    color: '#3498DB',
    label: 'Connector',
    description: 'Linked ideas across exhibits',
  },
  frequent_visitor: {
    icon: '🏛️',
    color: '#2ECC71',
    label: 'Frequent Visitor',
    description: 'Completed multiple tours',
  },
  curiosity_spark: {
    icon: '✨',
    color: '#E74C3C',
    label: 'Curiosity Spark',
    description: 'Asked a question that sparked discussion',
  },
  none: {
    icon: '',
    color: '#999',
    label: '',
    description: '',
  },
};

const SIZE_MAP = {
  small: { icon: 16, container: 28, fontSize: 10 },
  medium: { icon: 24, container: 44, fontSize: 12 },
  large: { icon: 36, container: 64, fontSize: 14 },
};

export function BadgeDisplay({ type, size = 'medium', label: overrideLabel }: BadgeDisplayProps) {
  const { colors, fonts } = useAccessibility();

  if (type === 'none') return null;

  const config = BADGE_CONFIG[type];
  const dims = SIZE_MAP[size];

  return (
    <View
      style={styles.wrapper}
      accessibilityRole="image"
      accessibilityLabel={`Badge: ${config.label}. ${config.description}`}
    >
      <View
        style={[
          styles.badge,
          {
            backgroundColor: config.color + '20',
            borderColor: config.color,
            width: dims.container,
            height: dims.container,
            borderRadius: dims.container / 2,
          },
        ]}
      >
        <Text style={{ fontSize: dims.icon }}>{config.icon}</Text>
      </View>
      {(size === 'medium' || size === 'large') && (
        <Text
          style={[
            styles.label,
            { color: colors.textSecondary, fontSize: dims.fontSize },
          ]}
          numberOfLines={1}
        >
          {overrideLabel || config.label}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    alignItems: 'center',
    minWidth: 60,
  },
  badge: {
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    marginTop: 4,
    fontWeight: '500',
    textAlign: 'center',
  },
});
