// =============================================================================
// D14 Accessible Text Component
// Auto-scales, supports screen reader, respects accessibility preferences
// =============================================================================

import React from 'react';
import {
  Text,
  TextProps,
  StyleSheet,
  TextStyle,
} from 'react-native';
import { useAccessibility } from '../hooks/useAccessibility';

interface AccessibleTextProps extends TextProps {
  variant?: 'h1' | 'h2' | 'h3' | 'body' | 'caption' | 'button' | 'label';
  color?: string;
  weight?: TextStyle['fontWeight'];
  align?: TextStyle['textAlign'];
  children: React.ReactNode;
}

export function AccessibleText({
  variant = 'body',
  color,
  weight,
  align,
  style,
  children,
  ...props
}: AccessibleTextProps) {
  const { colors, fonts } = useAccessibility();

  const fontSize = fonts[variant];
  const defaultColor =
    variant === 'caption' || variant === 'label'
      ? colors.textSecondary
      : colors.textPrimary;

  const defaultWeight: TextStyle['fontWeight'] =
    variant === 'h1'
      ? '700'
      : variant === 'h2'
      ? '700'
      : variant === 'h3'
      ? '600'
      : variant === 'button'
      ? '600'
      : variant === 'label'
      ? '500'
      : '400';

  const lineHeight =
    variant === 'h1'
      ? fontSize * 1.2
      : variant === 'h2'
      ? fontSize * 1.25
      : variant === 'h3'
      ? fontSize * 1.3
      : fontSize * 1.5;

  const headerRole =
    variant === 'h1' || variant === 'h2' || variant === 'h3'
      ? 'header'
      : undefined;

  return (
    <Text
      style={[
        {
          fontSize,
          color: color || defaultColor,
          fontWeight: weight || defaultWeight,
          lineHeight,
          textAlign: align,
        },
        style,
      ]}
      accessibilityRole={headerRole as any}
      maxFontSizeMultiplier={2.0} // Cap at 2x for layout stability
      minimumFontScale={0.8}
      allowFontScaling={true}
      {...props}
    >
      {children}
    </Text>
  );
}

// ─── Convenience Exports ────────────────────────────────────────────────────

export function H1(props: Omit<AccessibleTextProps, 'variant'>) {
  return <AccessibleText variant="h1" {...props} />;
}

export function H2(props: Omit<AccessibleTextProps, 'variant'>) {
  return <AccessibleText variant="h2" {...props} />;
}

export function H3(props: Omit<AccessibleTextProps, 'variant'>) {
  return <AccessibleText variant="h3" {...props} />;
}

export function Body(props: Omit<AccessibleTextProps, 'variant'>) {
  return <AccessibleText variant="body" {...props} />;
}

export function Caption(props: Omit<AccessibleTextProps, 'variant'>) {
  return <AccessibleText variant="caption" {...props} />;
}

export function Label(props: Omit<AccessibleTextProps, 'variant'>) {
  return <AccessibleText variant="label" {...props} />;
}
