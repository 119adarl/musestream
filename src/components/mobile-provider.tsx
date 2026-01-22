"use client";

import { useEffect } from "react";
import {
  isIOS,
  isAndroid,
  preventIOSBounce,
  fixIOSViewportHeight,
  preventDoubleTapZoom,
  setupAndroidOptimizations,
} from "@/app/mobile-optimizations";

/**
 * Mobile Provider Component
 * Applies mobile-specific optimizations on mount
 */
export function MobileProvider({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    // Apply iOS-specific fixes
    if (isIOS()) {
      preventIOSBounce();
      fixIOSViewportHeight();
      preventDoubleTapZoom();
    }

    // Apply Android-specific fixes
    if (isAndroid()) {
      setupAndroidOptimizations();
    }
  }, []);

  return <>{children}</>;
}
