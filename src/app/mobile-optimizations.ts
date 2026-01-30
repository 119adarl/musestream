/**
 * Mobile Platform Optimizations
 * iOS and Android specific configurations and utilities
 */

/**
 * Detect if running on iOS
 */
export function isIOS(): boolean {
  if (typeof window === "undefined") return false;
  return /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
}

/**
 * Detect if running on Android
 */
export function isAndroid(): boolean {
  if (typeof window === "undefined") return false;
  return /Android/.test(navigator.userAgent);
}

/**
 * Detect if running on mobile device
 */
export function isMobile(): boolean {
  if (typeof window === "undefined") return false;
  return isIOS() || isAndroid() || /Mobile|Android|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
}

/**
 * Get safe area insets for iOS (notch, home indicator)
 */
export function getSafeAreaInsets(): {
  top: number;
  bottom: number;
  left: number;
  right: number;
} {
  if (typeof window === "undefined" || !isIOS()) {
    return { top: 0, bottom: 0, left: 0, right: 0 };
  }

  const style = getComputedStyle(document.documentElement);
  return {
    top: parseInt(style.getPropertyValue("--safe-area-inset-top") || "0", 10),
    bottom: parseInt(style.getPropertyValue("--safe-area-inset-bottom") || "0", 10),
    left: parseInt(style.getPropertyValue("--safe-area-inset-left") || "0", 10),
    right: parseInt(style.getPropertyValue("--safe-area-inset-right") || "0", 10),
  };
}

/**
 * Prevent iOS bounce scrolling
 */
export function preventIOSBounce(): void {
  if (typeof window === "undefined" || !isIOS()) return;

  document.body.style.overscrollBehavior = "none";
  (document.body.style as unknown as Record<string, string>).webkitOverflowScrolling = "touch";
}

/**
 * Fix iOS viewport height issue (address bar)
 */
export function fixIOSViewportHeight(): void {
  if (typeof window === "undefined" || !isIOS()) return;

  const setViewportHeight = () => {
    const vh = window.innerHeight * 0.01;
    document.documentElement.style.setProperty("--vh", `${vh}px`);
  };

  setViewportHeight();
  window.addEventListener("resize", setViewportHeight);
  window.addEventListener("orientationchange", setViewportHeight);
}

// Helper to set vendor-specific CSS properties
function setVendorStyle(element: HTMLElement, property: string, value: string): void {
  (element.style as unknown as Record<string, string>)[property] = value;
}

/**
 * Disable text selection on mobile (for better touch UX)
 */
export function disableTextSelection(): void {
  if (typeof window === "undefined" || !isMobile()) return;

  document.body.style.userSelect = "none";
  setVendorStyle(document.body, "webkitUserSelect", "none");
  setVendorStyle(document.body, "webkitTouchCallout", "none");
}

/**
 * Enable text selection on mobile (for specific elements)
 */
export function enableTextSelection(element: HTMLElement): void {
  if (typeof window === "undefined" || !isMobile()) return;

  element.style.userSelect = "text";
  setVendorStyle(element, "webkitUserSelect", "text");
  setVendorStyle(element, "webkitTouchCallout", "default");
}

/**
 * Prevent zoom on double tap (iOS)
 */
export function preventDoubleTapZoom(): void {
  if (typeof window === "undefined" || !isIOS()) return;

  let lastTouchEnd = 0;
  document.addEventListener("touchend", (event) => {
    const now = Date.now();
    if (now - lastTouchEnd <= 300) {
      event.preventDefault();
    }
    lastTouchEnd = now;
  }, false);
}

/**
 * Get device pixel ratio for high-DPI displays
 */
export function getDevicePixelRatio(): number {
  if (typeof window === "undefined") return 1;
  return window.devicePixelRatio || 1;
}

/**
 * Check if device supports haptic feedback
 */
export function supportsHaptics(): boolean {
  if (typeof window === "undefined") return false;
  return "vibrate" in navigator || "HapticFeedback" in navigator;
}

/**
 * Trigger haptic feedback (if supported)
 */
export function triggerHapticFeedback(pattern: number | number[] = 10): void {
  if (typeof window === "undefined" || !supportsHaptics()) return;

  if ("vibrate" in navigator) {
    navigator.vibrate(pattern);
  }
}

/**
 * Setup Android-specific optimizations
 */
export function setupAndroidOptimizations(): void {
  if (typeof window === "undefined" || !isAndroid()) return;

  // Improve touch responsiveness on Android
  setVendorStyle(document.body, "webkitTapHighlightColor", "transparent");
  setVendorStyle(document.body, "tapHighlightColor", "transparent");

  // Better scrolling on Android
  setVendorStyle(document.body, "webkitOverflowScrolling", "touch");

  // Fix viewport height for Android Chrome address bar
  const setViewportHeight = () => {
    const vh = window.innerHeight * 0.01;
    document.documentElement.style.setProperty("--vh", `${vh}px`);
  };

  setViewportHeight();
  window.addEventListener("resize", setViewportHeight);
  window.addEventListener("orientationchange", setViewportHeight);
}
