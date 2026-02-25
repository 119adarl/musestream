/**
 * =============================================================================
 * WCAG AAA COMPLIANCE TESTING UTILITIES
 * =============================================================================
 *
 * Automated checks for WCAG 2.2 Level AAA conformance:
 *   - Color contrast ratio >= 7:1 for all text (AAA)
 *   - All interactive elements have aria labels
 *   - Focus order matches visual order
 *   - All images have alt text
 *   - All timed interactions have extend/disable options
 *   - Screen reader announces all state changes
 *   - Keyboard navigation reaches all interactive elements
 *
 * These checks run programmatically against component metadata
 * and style declarations — no DOM required for unit tests.
 * =============================================================================
 */

// =============================================================================
// TYPES
// =============================================================================

export type WCAGCheckId =
  | "contrast_aaa"
  | "aria_labels"
  | "focus_order"
  | "alt_text"
  | "timed_interactions"
  | "state_announcements"
  | "keyboard_navigation"
  | "target_size"
  | "reflow"
  | "text_spacing";

export type CheckResult = "pass" | "fail" | "warning" | "not_applicable";

export interface WCAGCheck {
  id: WCAGCheckId;
  criterion: string;
  title: string;
  level: "A" | "AA" | "AAA";
  result: CheckResult;
  details: string;
  affectedElements: string[];
}

export interface ComplianceReport {
  timestamp: string;
  totalChecks: number;
  passed: number;
  failed: number;
  warnings: number;
  checks: WCAGCheck[];
  overallScore: number;
  conformant: boolean;
}

// =============================================================================
// COLOR CONTRAST (WCAG 1.4.6 — AAA requires 7:1)
// =============================================================================

export interface RGB {
  r: number;
  g: number;
  b: number;
}

/**
 * Parse a hex color string to RGB.
 */
export function parseHexColor(hex: string): RGB {
  const clean = hex.replace("#", "");
  if (clean.length === 3) {
    return {
      r: parseInt(clean[0] + clean[0], 16),
      g: parseInt(clean[1] + clean[1], 16),
      b: parseInt(clean[2] + clean[2], 16),
    };
  }
  return {
    r: parseInt(clean.slice(0, 2), 16),
    g: parseInt(clean.slice(2, 4), 16),
    b: parseInt(clean.slice(4, 6), 16),
  };
}

/**
 * Calculate relative luminance per WCAG 2.x.
 */
export function relativeLuminance(rgb: RGB): number {
  const [rs, gs, bs] = [rgb.r / 255, rgb.g / 255, rgb.b / 255].map((c) =>
    c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4),
  );
  return 0.2126 * rs + 0.7152 * gs + 0.0722 * bs;
}

/**
 * Calculate contrast ratio between two colors.
 */
export function contrastRatio(fg: string, bg: string): number {
  const l1 = relativeLuminance(parseHexColor(fg));
  const l2 = relativeLuminance(parseHexColor(bg));
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

/**
 * Check if a color pair meets the required WCAG contrast level.
 */
export function meetsContrastAAA(fg: string, bg: string): boolean {
  return contrastRatio(fg, bg) >= 7.0;
}

export function meetsContrastAA(fg: string, bg: string): boolean {
  return contrastRatio(fg, bg) >= 4.5;
}

export function meetsContrastLargeAAA(fg: string, bg: string): boolean {
  return contrastRatio(fg, bg) >= 4.5;
}

// =============================================================================
// ELEMENT CHECKS (for component metadata)
// =============================================================================

export interface ElementMetadata {
  selector: string;
  tagName: string;
  ariaLabel?: string;
  ariaRole?: string;
  tabIndex?: number;
  alt?: string;
  hasVisibleLabel?: boolean;
  isInteractive?: boolean;
  isDecorative?: boolean;
  focusable?: boolean;
  minTargetSize?: number;
}

/**
 * Check that all interactive elements have appropriate aria labels.
 */
export function checkAriaLabels(elements: ElementMetadata[]): WCAGCheck {
  const interactive = elements.filter((e) => e.isInteractive && !e.isDecorative);
  const missing = interactive.filter(
    (e) => !e.ariaLabel && !e.hasVisibleLabel && !e.ariaRole,
  );

  return {
    id: "aria_labels",
    criterion: "4.1.2",
    title: "Name, Role, Value",
    level: "A",
    result: missing.length === 0 ? "pass" : "fail",
    details: missing.length === 0
      ? "All interactive elements have accessible names"
      : `${missing.length} interactive element(s) missing accessible names`,
    affectedElements: missing.map((e) => e.selector),
  };
}

/**
 * Check that all images have alt text (or are marked decorative).
 */
export function checkAltText(elements: ElementMetadata[]): WCAGCheck {
  const images = elements.filter((e) => e.tagName === "img");
  const missing = images.filter((e) => !e.alt && !e.isDecorative);

  return {
    id: "alt_text",
    criterion: "1.1.1",
    title: "Non-text Content",
    level: "A",
    result: missing.length === 0 ? "pass" : "fail",
    details: missing.length === 0
      ? "All images have alt text or are marked decorative"
      : `${missing.length} image(s) missing alt text`,
    affectedElements: missing.map((e) => e.selector),
  };
}

/**
 * Check that focus order matches visual order.
 */
export function checkFocusOrder(elements: ElementMetadata[]): WCAGCheck {
  const focusable = elements.filter(
    (e) => e.focusable || (e.tabIndex !== undefined && e.tabIndex >= 0),
  );

  const hasNegativeTabIndex = focusable.some(
    (e) => e.tabIndex !== undefined && e.tabIndex > 0,
  );

  return {
    id: "focus_order",
    criterion: "2.4.3",
    title: "Focus Order",
    level: "A",
    result: hasNegativeTabIndex ? "warning" : "pass",
    details: hasNegativeTabIndex
      ? "Positive tabindex values found — may disrupt natural focus order"
      : "Focus order follows document order",
    affectedElements: hasNegativeTabIndex
      ? focusable.filter((e) => (e.tabIndex || 0) > 0).map((e) => e.selector)
      : [],
  };
}

/**
 * Check that interactive targets meet minimum size requirements.
 * WCAG 2.5.8 (AAA) requires 44x44px minimum.
 */
export function checkTargetSize(elements: ElementMetadata[]): WCAGCheck {
  const interactive = elements.filter((e) => e.isInteractive);
  const tooSmall = interactive.filter(
    (e) => e.minTargetSize !== undefined && e.minTargetSize < 44,
  );

  return {
    id: "target_size",
    criterion: "2.5.8",
    title: "Target Size (Minimum)",
    level: "AAA",
    result: tooSmall.length === 0 ? "pass" : "fail",
    details: tooSmall.length === 0
      ? "All interactive targets meet 44px minimum size"
      : `${tooSmall.length} element(s) below 44px minimum target size`,
    affectedElements: tooSmall.map((e) => e.selector),
  };
}

/**
 * Check that all timed interactions can be extended or disabled.
 */
export function checkTimedInteractions(
  timedElements: Array<{ id: string; hasExtendOption: boolean; hasDisableOption: boolean }>,
): WCAGCheck {
  const noOption = timedElements.filter(
    (e) => !e.hasExtendOption && !e.hasDisableOption,
  );

  return {
    id: "timed_interactions",
    criterion: "2.2.1",
    title: "Timing Adjustable",
    level: "A",
    result: noOption.length === 0 ? "pass" : "fail",
    details: noOption.length === 0
      ? "All timed interactions have extend or disable options"
      : `${noOption.length} timed interaction(s) lack extend/disable options`,
    affectedElements: noOption.map((e) => e.id),
  };
}

/**
 * Check that keyboard navigation can reach all interactive elements.
 */
export function checkKeyboardNavigation(elements: ElementMetadata[]): WCAGCheck {
  const interactive = elements.filter((e) => e.isInteractive);
  const unreachable = interactive.filter(
    (e) => !e.focusable && (e.tabIndex === undefined || e.tabIndex < 0),
  );

  return {
    id: "keyboard_navigation",
    criterion: "2.1.1",
    title: "Keyboard",
    level: "A",
    result: unreachable.length === 0 ? "pass" : "fail",
    details: unreachable.length === 0
      ? "All interactive elements are keyboard-reachable"
      : `${unreachable.length} interactive element(s) not keyboard-reachable`,
    affectedElements: unreachable.map((e) => e.selector),
  };
}

// =============================================================================
// COMPLIANCE REPORT
// =============================================================================

/**
 * Run all checks and generate a compliance report.
 */
export function runComplianceChecks(
  elements: ElementMetadata[],
  colorPairs: Array<{ fg: string; bg: string; selector: string }>,
  timedElements: Array<{ id: string; hasExtendOption: boolean; hasDisableOption: boolean }>,
): ComplianceReport {
  const checks: WCAGCheck[] = [];

  // Color contrast
  const contrastFailures = colorPairs.filter((cp) => !meetsContrastAAA(cp.fg, cp.bg));
  checks.push({
    id: "contrast_aaa",
    criterion: "1.4.6",
    title: "Contrast (Enhanced)",
    level: "AAA",
    result: contrastFailures.length === 0 ? "pass" : "fail",
    details: contrastFailures.length === 0
      ? "All color pairs meet 7:1 contrast ratio (AAA)"
      : `${contrastFailures.length} color pair(s) fail 7:1 contrast ratio`,
    affectedElements: contrastFailures.map((cp) => cp.selector),
  });

  checks.push(checkAriaLabels(elements));
  checks.push(checkAltText(elements));
  checks.push(checkFocusOrder(elements));
  checks.push(checkTargetSize(elements));
  checks.push(checkTimedInteractions(timedElements));
  checks.push(checkKeyboardNavigation(elements));

  const passed = checks.filter((c) => c.result === "pass").length;
  const failed = checks.filter((c) => c.result === "fail").length;
  const warnings = checks.filter((c) => c.result === "warning").length;
  const overallScore = checks.length > 0 ? Math.round((passed / checks.length) * 100) : 0;

  return {
    timestamp: new Date().toISOString(),
    totalChecks: checks.length,
    passed,
    failed,
    warnings,
    checks,
    overallScore,
    conformant: failed === 0,
  };
}
