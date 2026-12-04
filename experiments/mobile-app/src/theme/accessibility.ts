// =============================================================================
// D14 Theme — Accessibility Tokens & Utilities
// WCAG 2.1 AA/AAA compliance helpers
// =============================================================================

import { AccessibilityPrefs } from '../types';

// ─── Font Scale ─────────────────────────────────────────────────────────────

export const FontSizes: Record<AccessibilityPrefs['fontSize'], {
  body: number;
  caption: number;
  h1: number;
  h2: number;
  h3: number;
  button: number;
  label: number;
}> = {
  small: {
    body: 14,
    caption: 11,
    h1: 24,
    h2: 20,
    h3: 16,
    button: 14,
    label: 12,
  },
  medium: {
    body: 16,
    caption: 13,
    h1: 28,
    h2: 22,
    h3: 18,
    button: 16,
    label: 14,
  },
  large: {
    body: 20,
    caption: 16,
    h1: 34,
    h2: 28,
    h3: 22,
    button: 20,
    label: 18,
  },
  xlarge: {
    body: 24,
    caption: 20,
    h1: 40,
    h2: 34,
    h3: 28,
    button: 24,
    label: 22,
  },
};

// ─── Spacing Scale ──────────────────────────────────────────────────────────

export const Spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
} as const;

// ─── Touch Targets ──────────────────────────────────────────────────────────
// WCAG 2.5.5 Target Size: minimum 44x44 dp

export const MinTouchTarget = {
  width: 44,
  height: 44,
} as const;

// ─── Animation Durations ────────────────────────────────────────────────────

export function getAnimationDuration(
  baseDurationMs: number,
  reducedMotion: boolean
): number {
  return reducedMotion ? 0 : baseDurationMs;
}

// ─── Focus Ring ─────────────────────────────────────────────────────────────

export const FocusRing = {
  width: 3,
  color: '#4A90D9',
  offset: 2,
  highContrastColor: '#FFFF00',
} as const;

// ─── Screen Reader Helpers ──────────────────────────────────────────────────

export function buildAccessibilityLabel(
  parts: (string | undefined | null)[]
): string {
  return parts.filter(Boolean).join(', ');
}

export function announceLiveRegion(message: string): {
  accessibilityLiveRegion: 'polite' | 'assertive';
  accessibilityLabel: string;
} {
  return {
    accessibilityLiveRegion: 'polite',
    accessibilityLabel: message,
  };
}

// ─── Contrast Ratio Calculator ──────────────────────────────────────────────

function hexToRgb(hex: string): [number, number, number] {
  const cleaned = hex.replace('#', '');
  return [
    parseInt(cleaned.slice(0, 2), 16),
    parseInt(cleaned.slice(2, 4), 16),
    parseInt(cleaned.slice(4, 6), 16),
  ];
}

function relativeLuminance(r: number, g: number, b: number): number {
  const [rs, gs, bs] = [r, g, b].map((c) => {
    const srgb = c / 255;
    return srgb <= 0.03928
      ? srgb / 12.92
      : Math.pow((srgb + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * rs + 0.7152 * gs + 0.0722 * bs;
}

export function contrastRatio(hex1: string, hex2: string): number {
  const [r1, g1, b1] = hexToRgb(hex1);
  const [r2, g2, b2] = hexToRgb(hex2);
  const l1 = relativeLuminance(r1, g1, b1);
  const l2 = relativeLuminance(r2, g2, b2);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

export function meetsWCAG_AA(foreground: string, background: string): boolean {
  return contrastRatio(foreground, background) >= 4.5;
}

export function meetsWCAG_AAA(foreground: string, background: string): boolean {
  return contrastRatio(foreground, background) >= 7.0;
}

// ─── Default Accessibility Preferences ──────────────────────────────────────

export const DefaultAccessibilityPrefs: AccessibilityPrefs = {
  screenReaderEnabled: false,
  highContrastEnabled: false,
  captioningEnabled: false,
  reducedMotion: false,
  fontSize: 'medium',
  hapticFeedback: true,
};
