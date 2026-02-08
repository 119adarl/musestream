"use client";

/**
 * =============================================================================
 * MOBILE FRAME - Dev preview wrapper for desktop browsers
 * =============================================================================
 *
 * When viewport > 500px, wraps the app in a phone-like frame so
 * developers can preview exactly how the app looks on mobile.
 *
 * In production on actual phones, this component is transparent.
 *
 * FEATURES:
 * - Phone frame with notch, home indicator
 * - Device presets: iPhone SE, iPhone 15, iPhone 15 Pro Max
 * - Show/hide chrome toggle
 * - CSS `transform` on the screen div creates a containing block,
 *   so `position: fixed` children stay inside the frame
 */

import { useState, useEffect, useCallback } from "react";

// =============================================================================
// DEVICE PRESETS
// =============================================================================

interface DevicePreset {
  name: string;
  width: number;
  height: number;
  notchWidth: number;
}

const DEVICE_PRESETS: DevicePreset[] = [
  { name: "iPhone SE",         width: 375, height: 667,  notchWidth: 0 },
  { name: "iPhone 15",         width: 393, height: 852,  notchWidth: 120 },
  { name: "iPhone 15 Pro Max", width: 430, height: 932,  notchWidth: 120 },
];

const MOBILE_BREAKPOINT = 500;

// =============================================================================
// COMPONENT
// =============================================================================

interface MobileFrameProps {
  children: React.ReactNode;
}

export function MobileFrame({ children }: MobileFrameProps) {
  const [isWideViewport, setIsWideViewport] = useState(false);
  const [showFrame, setShowFrame] = useState(true);
  const [deviceIndex, setDeviceIndex] = useState(2); // default: iPhone 15 Pro Max
  const isDev = process.env.NODE_ENV === "development";

  const device = DEVICE_PRESETS[deviceIndex];

  useEffect(() => {
    const checkViewport = () => {
      setIsWideViewport(window.innerWidth > MOBILE_BREAKPOINT);
    };

    checkViewport();
    window.addEventListener("resize", checkViewport);
    return () => window.removeEventListener("resize", checkViewport);
  }, []);

  const cycleDevice = useCallback(() => {
    setDeviceIndex((i) => (i + 1) % DEVICE_PRESETS.length);
  }, []);

  // On actual mobile devices or narrow viewports, render children directly
  if (!isWideViewport) {
    return <>{children}</>;
  }

  // On wide viewports, wrap in a mobile frame
  return (
    <div className="mobile-frame-backdrop">
      {/* Dev controls */}
      {isDev && (
        <div className="mobile-frame-controls">
          <span className="mobile-frame-label">Mobile Preview</span>
          <button
            onClick={cycleDevice}
            className="mobile-frame-toggle"
            title="Cycle through device sizes"
          >
            {device.name}
          </button>
          <span className="mobile-frame-size">
            {device.width} &times; {device.height}
          </span>
          <button
            onClick={() => setShowFrame(!showFrame)}
            className="mobile-frame-toggle"
          >
            {showFrame ? "Hide frame" : "Show frame"}
          </button>
        </div>
      )}

      {/* Phone frame */}
      <div
        className={`mobile-frame-device ${
          showFrame ? "mobile-frame-visible" : "mobile-frame-borderless"
        }`}
        style={{ width: device.width, height: device.height }}
      >
        {/* Notch (only for devices with notch) */}
        {showFrame && device.notchWidth > 0 && (
          <div
            className="mobile-frame-notch"
            style={{ width: device.notchWidth }}
          />
        )}

        {/* App content — transform creates containing block for fixed children */}
        <div className="mobile-frame-screen">{children}</div>

        {/* Home indicator */}
        {showFrame && <div className="mobile-frame-home-indicator" />}
      </div>
    </div>
  );
}
