// =============================================================================
// D14 Device Matrix Testing Configuration
// Defines target devices, OS versions, and feature coverage
// =============================================================================

export interface DeviceConfig {
  name: string;
  platform: 'ios' | 'android';
  osVersion: string;
  screenSize: { width: number; height: number };
  density: number;
  hasNotch: boolean;
  supportsHaptics: boolean;
  category: 'phone' | 'tablet';
}

export interface TestMatrixConfig {
  devices: DeviceConfig[];
  features: FeatureTest[];
  accessibilityTests: AccessibilityTest[];
  performanceBudgets: PerformanceBudget[];
}

export interface FeatureTest {
  name: string;
  screens: string[];
  criticalPath: boolean;
  offlineRequired: boolean;
}

export interface AccessibilityTest {
  name: string;
  wcagLevel: 'A' | 'AA' | 'AAA';
  criteria: string;
}

export interface PerformanceBudget {
  metric: string;
  threshold: number;
  unit: 'ms' | 'MB' | 'fps';
}

// ─── Device Matrix ──────────────────────────────────────────────────────────

export const DEVICE_MATRIX: DeviceConfig[] = [
  // ─── iOS Phones ───────
  {
    name: 'iPhone 16 Pro',
    platform: 'ios',
    osVersion: '18.0',
    screenSize: { width: 393, height: 852 },
    density: 3,
    hasNotch: true,
    supportsHaptics: true,
    category: 'phone',
  },
  {
    name: 'iPhone 15',
    platform: 'ios',
    osVersion: '17.0',
    screenSize: { width: 390, height: 844 },
    density: 3,
    hasNotch: true,
    supportsHaptics: true,
    category: 'phone',
  },
  {
    name: 'iPhone SE (3rd gen)',
    platform: 'ios',
    osVersion: '17.0',
    screenSize: { width: 375, height: 667 },
    density: 2,
    hasNotch: false,
    supportsHaptics: true,
    category: 'phone',
  },
  {
    name: 'iPhone 13 mini',
    platform: 'ios',
    osVersion: '16.0',
    screenSize: { width: 375, height: 812 },
    density: 3,
    hasNotch: true,
    supportsHaptics: true,
    category: 'phone',
  },
  // ─── iOS Tablets ──────
  {
    name: 'iPad Pro 12.9"',
    platform: 'ios',
    osVersion: '17.0',
    screenSize: { width: 1024, height: 1366 },
    density: 2,
    hasNotch: false,
    supportsHaptics: false,
    category: 'tablet',
  },
  {
    name: 'iPad Air',
    platform: 'ios',
    osVersion: '17.0',
    screenSize: { width: 820, height: 1180 },
    density: 2,
    hasNotch: false,
    supportsHaptics: false,
    category: 'tablet',
  },
  // ─── Android Phones ───
  {
    name: 'Samsung Galaxy S24',
    platform: 'android',
    osVersion: '14',
    screenSize: { width: 360, height: 780 },
    density: 3,
    hasNotch: false,
    supportsHaptics: true,
    category: 'phone',
  },
  {
    name: 'Google Pixel 8',
    platform: 'android',
    osVersion: '14',
    screenSize: { width: 412, height: 915 },
    density: 2.625,
    hasNotch: false,
    supportsHaptics: true,
    category: 'phone',
  },
  {
    name: 'Samsung Galaxy A14',
    platform: 'android',
    osVersion: '13',
    screenSize: { width: 384, height: 854 },
    density: 2,
    hasNotch: true,
    supportsHaptics: false,
    category: 'phone',
  },
  {
    name: 'OnePlus Nord',
    platform: 'android',
    osVersion: '13',
    screenSize: { width: 412, height: 915 },
    density: 2.625,
    hasNotch: false,
    supportsHaptics: true,
    category: 'phone',
  },
  // ─── Android Tablets ──
  {
    name: 'Samsung Galaxy Tab S9',
    platform: 'android',
    osVersion: '14',
    screenSize: { width: 800, height: 1280 },
    density: 2,
    hasNotch: false,
    supportsHaptics: false,
    category: 'tablet',
  },
  {
    name: 'Google Pixel Tablet',
    platform: 'android',
    osVersion: '14',
    screenSize: { width: 800, height: 1280 },
    density: 2,
    hasNotch: false,
    supportsHaptics: true,
    category: 'tablet',
  },
];

// ─── Feature Tests ──────────────────────────────────────────────────────────

export const FEATURE_TESTS: FeatureTest[] = [
  {
    name: 'Tour Start — Museum Selection',
    screens: ['MuseumSelect'],
    criticalPath: true,
    offlineRequired: true, // cached museums
  },
  {
    name: 'Tour Start — QR Activation',
    screens: ['MuseumSelect'],
    criticalPath: true,
    offlineRequired: false,
  },
  {
    name: 'Tour Start — Anonymous Default',
    screens: ['Home', 'MuseumSelect'],
    criticalPath: true,
    offlineRequired: true,
  },
  {
    name: 'Audio — Playback Controls',
    screens: ['Tour'],
    criticalPath: true,
    offlineRequired: true,
  },
  {
    name: 'Audio — Lock Screen Support',
    screens: ['Tour'],
    criticalPath: true,
    offlineRequired: true,
  },
  {
    name: 'Audio — Offline Bundle Playback',
    screens: ['Tour'],
    criticalPath: true,
    offlineRequired: true,
  },
  {
    name: 'Audio — Reflection Prompt UI',
    screens: ['Tour'],
    criticalPath: false,
    offlineRequired: false,
  },
  {
    name: 'Questions — Anonymous Submit',
    screens: ['Question'],
    criticalPath: true,
    offlineRequired: true, // queues offline
  },
  {
    name: 'Questions — Hashed Before Send',
    screens: ['Question'],
    criticalPath: true,
    offlineRequired: true,
  },
  {
    name: 'Questions — Response Stream',
    screens: ['Question'],
    criticalPath: false,
    offlineRequired: false,
  },
  {
    name: 'Insights — Anonymous Reflections',
    screens: ['InsightStream'],
    criticalPath: false,
    offlineRequired: true,
  },
  {
    name: 'Insights — Badge Display',
    screens: ['InsightStream'],
    criticalPath: false,
    offlineRequired: true,
  },
  {
    name: 'Insights — Curiosity Clusters',
    screens: ['InsightStream'],
    criticalPath: false,
    offlineRequired: true,
  },
  {
    name: 'Settings — High Contrast Mode',
    screens: ['Settings'],
    criticalPath: false,
    offlineRequired: true,
  },
  {
    name: 'Settings — Font Size Scaling',
    screens: ['Settings'],
    criticalPath: false,
    offlineRequired: true,
  },
  {
    name: 'Settings — Captioning Toggle',
    screens: ['Settings'],
    criticalPath: false,
    offlineRequired: true,
  },
];

// ─── Accessibility Tests ────────────────────────────────────────────────────

export const ACCESSIBILITY_TESTS: AccessibilityTest[] = [
  {
    name: 'Color contrast ratio — normal text',
    wcagLevel: 'AA',
    criteria: '1.4.3: Contrast ratio >= 4.5:1 for normal text',
  },
  {
    name: 'Color contrast ratio — large text',
    wcagLevel: 'AA',
    criteria: '1.4.3: Contrast ratio >= 3:1 for large text (18pt+)',
  },
  {
    name: 'Touch target size',
    wcagLevel: 'AA',
    criteria: '2.5.5: Interactive elements >= 44x44 dp',
  },
  {
    name: 'Screen reader labels',
    wcagLevel: 'A',
    criteria: '1.1.1: All interactive elements have accessibilityLabel',
  },
  {
    name: 'Focus order',
    wcagLevel: 'A',
    criteria: '2.4.3: Focus order preserves meaning and operability',
  },
  {
    name: 'Reduced motion',
    wcagLevel: 'AAA',
    criteria: '2.3.3: Motion can be disabled via user preference',
  },
  {
    name: 'Text resizing',
    wcagLevel: 'AA',
    criteria: '1.4.4: Text can be resized up to 200% without loss',
  },
  {
    name: 'High contrast mode',
    wcagLevel: 'AAA',
    criteria: '1.4.6: Contrast ratio >= 7:1 in high-contrast mode',
  },
  {
    name: 'Captions available',
    wcagLevel: 'AA',
    criteria: '1.2.2: Captions provided for all narration audio',
  },
  {
    name: 'Live region announcements',
    wcagLevel: 'AA',
    criteria: '4.1.3: Status messages announced to assistive technology',
  },
];

// ─── Performance Budgets ────────────────────────────────────────────────────

export const PERFORMANCE_BUDGETS: PerformanceBudget[] = [
  { metric: 'App launch to interactive', threshold: 2000, unit: 'ms' },
  { metric: 'Screen transition', threshold: 300, unit: 'ms' },
  { metric: 'Audio load time (online)', threshold: 3000, unit: 'ms' },
  { metric: 'Audio load time (offline)', threshold: 500, unit: 'ms' },
  { metric: 'Question hash computation', threshold: 50, unit: 'ms' },
  { metric: 'Insight stream load', threshold: 2000, unit: 'ms' },
  { metric: 'Memory usage (steady state)', threshold: 150, unit: 'MB' },
  { metric: 'Frame rate (scrolling)', threshold: 60, unit: 'fps' },
  { metric: 'Offline cache size (max)', threshold: 500, unit: 'MB' },
];

// ─── Matrix Generator ───────────────────────────────────────────────────────

export function generateTestMatrix(): {
  totalTests: number;
  deviceCount: number;
  featureCount: number;
  accessibilityCount: number;
  criticalPaths: number;
  offlineTests: number;
} {
  const criticalPaths = FEATURE_TESTS.filter((f) => f.criticalPath).length;
  const offlineTests = FEATURE_TESTS.filter((f) => f.offlineRequired).length;

  return {
    totalTests:
      DEVICE_MATRIX.length * FEATURE_TESTS.length +
      ACCESSIBILITY_TESTS.length +
      PERFORMANCE_BUDGETS.length,
    deviceCount: DEVICE_MATRIX.length,
    featureCount: FEATURE_TESTS.length,
    accessibilityCount: ACCESSIBILITY_TESTS.length,
    criticalPaths,
    offlineTests,
  };
}

// ─── CI Test Runner Config ──────────────────────────────────────────────────

export const CI_CONFIG = {
  // Detox / Maestro test configuration
  testRunner: 'detox',
  retries: 2,
  timeout: 120_000, // 2 minutes per test
  parallelism: 4,
  artifacts: {
    screenshots: true,
    video: true,
    logs: true,
  },
  platforms: {
    ios: {
      simulator: 'iPhone 15',
      osVersion: '17.0',
    },
    android: {
      emulator: 'Pixel_8_API_34',
      osVersion: '14',
    },
  },
};
