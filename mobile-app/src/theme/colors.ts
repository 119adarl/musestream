// =============================================================================
// D14 Theme — Color Tokens
// Supports light, dark, and high-contrast modes
// =============================================================================

export interface ColorScheme {
  // Surfaces
  background: string;
  surface: string;
  surfaceElevated: string;
  card: string;
  // Text
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  textInverse: string;
  // Accents
  primary: string;
  primaryLight: string;
  primaryDark: string;
  secondary: string;
  accent: string;
  // Semantic
  success: string;
  warning: string;
  error: string;
  info: string;
  // Interactive
  buttonPrimary: string;
  buttonSecondary: string;
  buttonDisabled: string;
  // Audio player
  audioWaveform: string;
  audioProgress: string;
  audioBackground: string;
  // Borders & dividers
  border: string;
  divider: string;
  // Badge
  badgeGold: string;
  badgeSilver: string;
  badgeBronze: string;
  // Overlay
  overlay: string;
  scrim: string;
}

export const LightColors: ColorScheme = {
  background: '#FAFAFA',
  surface: '#FFFFFF',
  surfaceElevated: '#FFFFFF',
  card: '#F5F5F5',
  textPrimary: '#1A1A2E',
  textSecondary: '#4A4A6A',
  textMuted: '#9E9E9E',
  textInverse: '#FFFFFF',
  primary: '#2D3A8C',
  primaryLight: '#4A5BC7',
  primaryDark: '#1A2460',
  secondary: '#8B5E3C',
  accent: '#D4A76A',
  success: '#2E7D32',
  warning: '#F9A825',
  error: '#C62828',
  info: '#1565C0',
  buttonPrimary: '#2D3A8C',
  buttonSecondary: '#F5F5F5',
  buttonDisabled: '#E0E0E0',
  audioWaveform: '#4A5BC7',
  audioProgress: '#2D3A8C',
  audioBackground: '#F0F0F8',
  border: '#E0E0E0',
  divider: '#EEEEEE',
  badgeGold: '#FFD700',
  badgeSilver: '#C0C0C0',
  badgeBronze: '#CD7F32',
  overlay: 'rgba(0, 0, 0, 0.5)',
  scrim: 'rgba(26, 26, 46, 0.85)',
};

export const DarkColors: ColorScheme = {
  background: '#121212',
  surface: '#1E1E2E',
  surfaceElevated: '#2A2A3E',
  card: '#252540',
  textPrimary: '#EAEAEA',
  textSecondary: '#B0B0CC',
  textMuted: '#6E6E8A',
  textInverse: '#1A1A2E',
  primary: '#7B8CFF',
  primaryLight: '#A0ADFF',
  primaryDark: '#5566CC',
  secondary: '#D4A76A',
  accent: '#F0C888',
  success: '#66BB6A',
  warning: '#FFD54F',
  error: '#EF5350',
  info: '#42A5F5',
  buttonPrimary: '#7B8CFF',
  buttonSecondary: '#2A2A3E',
  buttonDisabled: '#3A3A4E',
  audioWaveform: '#7B8CFF',
  audioProgress: '#A0ADFF',
  audioBackground: '#1A1A2E',
  border: '#3A3A4E',
  divider: '#2A2A3E',
  badgeGold: '#FFD700',
  badgeSilver: '#C0C0C0',
  badgeBronze: '#CD7F32',
  overlay: 'rgba(0, 0, 0, 0.7)',
  scrim: 'rgba(0, 0, 0, 0.9)',
};

export const HighContrastColors: ColorScheme = {
  background: '#000000',
  surface: '#000000',
  surfaceElevated: '#1A1A1A',
  card: '#1A1A1A',
  textPrimary: '#FFFFFF',
  textSecondary: '#FFFF00',
  textMuted: '#CCCCCC',
  textInverse: '#000000',
  primary: '#FFFF00',
  primaryLight: '#FFFF66',
  primaryDark: '#CCCC00',
  secondary: '#00FFFF',
  accent: '#FF00FF',
  success: '#00FF00',
  warning: '#FFFF00',
  error: '#FF0000',
  info: '#00FFFF',
  buttonPrimary: '#FFFF00',
  buttonSecondary: '#333333',
  buttonDisabled: '#666666',
  audioWaveform: '#FFFF00',
  audioProgress: '#00FF00',
  audioBackground: '#1A1A1A',
  border: '#FFFFFF',
  divider: '#FFFFFF',
  badgeGold: '#FFD700',
  badgeSilver: '#FFFFFF',
  badgeBronze: '#FFA500',
  overlay: 'rgba(0, 0, 0, 0.9)',
  scrim: 'rgba(0, 0, 0, 0.95)',
};

export function getColors(
  mode: 'light' | 'dark',
  highContrast: boolean
): ColorScheme {
  if (highContrast) return HighContrastColors;
  return mode === 'dark' ? DarkColors : LightColors;
}
