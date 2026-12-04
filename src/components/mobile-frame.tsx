"use client";

/**
 * =============================================================================
 * MOBILE FRAME — Guaranteed dev-only phone preview
 * =============================================================================
 *
 * Provides a reliable "Preview as Phone" mode that does NOT depend on
 * browser dev-tools, viewport width heuristics, or anything external.
 *
 * HOW IT WORKS
 * ─────────────
 * 1. In development, a persistent toggle ("Preview as Phone") is rendered.
 *    - When ON:  children are rendered inside a phone-shaped frame.
 *    - When OFF: children render normally (full-width).
 * 2. On wide viewports (>500 px) the toggle defaults to ON automatically
 *    so the dev always sees the phone frame without clicking anything.
 * 3. State is persisted in localStorage so a page reload keeps the mode.
 * 4. An error boundary wraps children inside the frame. If anything throws,
 *    a visible error card is shown — the app NEVER fails silently.
 * 5. In production the component is fully transparent (renders children only).
 *
 * DEVICE PRESETS
 * ─────────────
 * iPhone SE  (375 × 667)  — smallest supported viewport
 * iPhone 15  (393 × 852)  — middle ground
 * iPhone 15 Pro Max (430 × 932) — largest supported viewport
 */

import React, { useState, useEffect, useMemo, useCallback, Component } from "react";
import { useHydrated } from "@/hooks/use-hydrated";

// =============================================================================
// CONSTANTS
// =============================================================================

const STORAGE_KEY = "musestream-mobile-preview";
const MOBILE_BREAKPOINT = 500;

interface DevicePreset {
  name: string;
  width: number;
  height: number;
  hasNotch: boolean;
}

const DEVICES: DevicePreset[] = [
  { name: "iPhone SE", width: 375, height: 667, hasNotch: false },
  { name: "iPhone 15", width: 393, height: 852, hasNotch: true },
  { name: "iPhone 15 Pro Max", width: 430, height: 932, hasNotch: true },
];

// =============================================================================
// PERSISTED STATE HELPERS
// =============================================================================

interface PersistedState {
  enabled: boolean;
  deviceIndex: number;
  showChrome: boolean;
}

const DEFAULT_STATE: PersistedState = {
  enabled: false, // will be overridden to true on wide viewports
  deviceIndex: 2, // iPhone 15 Pro Max
  showChrome: true,
};

function loadState(): PersistedState {
  if (typeof window === "undefined") return DEFAULT_STATE;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_STATE;
    const parsed = JSON.parse(raw);
    // Validate shape — never trust localStorage blindly
    if (
      typeof parsed === "object" &&
      parsed !== null &&
      typeof parsed.enabled === "boolean" &&
      typeof parsed.deviceIndex === "number" &&
      parsed.deviceIndex >= 0 &&
      parsed.deviceIndex < DEVICES.length &&
      typeof parsed.showChrome === "boolean"
    ) {
      return parsed as PersistedState;
    }
  } catch {
    // Corrupted — ignore silently, return defaults
  }
  return DEFAULT_STATE;
}

function saveState(state: PersistedState): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Storage full or blocked — non-critical, ignore
  }
}

// =============================================================================
// ERROR BOUNDARY (class component — React requirement)
// =============================================================================

interface FrameErrorBoundaryProps {
  children: React.ReactNode;
  onError: (error: Error, info: string) => void;
}

interface FrameErrorBoundaryState {
  error: Error | null;
  componentStack: string;
}

class FrameErrorBoundary extends Component<
  FrameErrorBoundaryProps,
  FrameErrorBoundaryState
> {
  constructor(props: FrameErrorBoundaryProps) {
    super(props);
    this.state = { error: null, componentStack: "" };
  }

  static getDerivedStateFromError(error: Error): Partial<FrameErrorBoundaryState> {
    return { error };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    const stack = info.componentStack ?? "";
    this.setState({ componentStack: stack });
    this.props.onError(error, stack);
  }

  reset = () => {
    this.setState({ error: null, componentStack: "" });
  };

  render() {
    if (this.state.error) {
      return (
        <FrameErrorCard
          error={this.state.error}
          componentStack={this.state.componentStack}
          onRetry={this.reset}
        />
      );
    }
    return this.props.children;
  }
}

// =============================================================================
// ERROR CARD — shown inside the phone frame when children crash
// =============================================================================

function FrameErrorCard({
  error,
  componentStack,
  onRetry,
}: {
  error: Error;
  componentStack: string;
  onRetry: () => void;
}) {
  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        height: "100%",
        padding: 24,
        fontFamily: "system-ui, sans-serif",
        background: "#fff8f6",
        color: "#3a2520",
      }}
    >
      <div
        style={{
          width: 56,
          height: 56,
          borderRadius: 16,
          background: "#fde8e4",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          fontSize: 28,
          marginBottom: 16,
        }}
      >
        ⚠
      </div>
      <h2
        style={{
          fontSize: 18,
          fontWeight: 700,
          margin: "0 0 8px",
          textAlign: "center",
        }}
      >
        Mobile preview failed
      </h2>
      <p
        style={{
          fontSize: 14,
          color: "#7a5a50",
          textAlign: "center",
          margin: "0 0 16px",
          lineHeight: 1.5,
        }}
      >
        {error.message || "An unknown error occurred while rendering the app inside the phone frame."}
      </p>
      {componentStack && (
        <pre
          style={{
            fontSize: 11,
            fontFamily: "monospace",
            background: "#f5ebe8",
            borderRadius: 8,
            padding: 12,
            width: "100%",
            maxHeight: 120,
            overflow: "auto",
            marginBottom: 16,
            whiteSpace: "pre-wrap",
            wordBreak: "break-word",
            color: "#8b5e50",
          }}
        >
          {componentStack.slice(0, 600)}
        </pre>
      )}
      <button
        onClick={onRetry}
        style={{
          padding: "10px 28px",
          borderRadius: 10,
          border: "none",
          background: "#c06040",
          color: "#fff",
          fontWeight: 600,
          fontSize: 14,
          cursor: "pointer",
        }}
      >
        Retry
      </button>
    </div>
  );
}

// =============================================================================
// MAIN COMPONENT
// =============================================================================

interface MobileFrameProps {
  children: React.ReactNode;
}

export function MobileFrame({ children }: MobileFrameProps) {
  const isDev = process.env.NODE_ENV === "development";

  // ---------- state ----------
  const hydrated = useHydrated();
  // Saved preferences are read once, on the first client render after
  // hydration. If localStorage explicitly says enabled, use that; otherwise
  // default to ON for wide viewports.
  const initial = useMemo<PersistedState>(() => {
    if (!hydrated) return DEFAULT_STATE;
    const saved = loadState();
    const isWide = window.innerWidth > MOBILE_BREAKPOINT;
    return { ...saved, enabled: saved.enabled || isWide };
  }, [hydrated]);
  // null = not changed by the user in this session → fall back to `initial`.
  const [previewOverride, setPreviewOverride] = useState<boolean | null>(null);
  const [deviceOverride, setDeviceOverride] = useState<number | null>(null);
  const [chromeOverride, setChromeOverride] = useState<boolean | null>(null);
  const previewEnabled = previewOverride ?? initial.enabled;
  const deviceIndex = deviceOverride ?? initial.deviceIndex;
  const showChrome = chromeOverride ?? initial.showChrome;
  const [renderError, setRenderError] = useState<{ error: Error; stack: string } | null>(null);

  // ---------- persist changes ----------
  useEffect(() => {
    if (!hydrated) return;
    saveState({ enabled: previewEnabled, deviceIndex, showChrome });
  }, [hydrated, previewEnabled, deviceIndex, showChrome]);

  // ---------- handlers ----------
  const togglePreview = useCallback(() => {
    setPreviewOverride(!previewEnabled);
    setRenderError(null); // clear any stale error on toggle
  }, [previewEnabled]);

  const cycleDevice = useCallback(() => {
    setDeviceOverride((deviceIndex + 1) % DEVICES.length);
  }, [deviceIndex]);

  const toggleChrome = useCallback(() => {
    setChromeOverride(!showChrome);
  }, [showChrome]);

  const handleChildError = useCallback((error: Error, stack: string) => {
    setRenderError({ error, stack });
    // Log explicitly — "never fail silently"
    console.error(
      "[MobileFrame] Preview render error:\n",
      error,
      "\nComponent stack:",
      stack,
    );
  }, []);

  // ---------- production: transparent pass-through ----------
  if (!isDev) {
    return <>{children}</>;
  }

  // ---------- SSR / pre-hydration: render children raw, no frame ----------
  if (!hydrated) {
    return <>{children}</>;
  }

  const device = DEVICES[deviceIndex];

  // ---------- preview OFF: render normally + floating toggle ----------
  if (!previewEnabled) {
    return (
      <>
        {children}
        <PreviewToggleButton enabled={false} onClick={togglePreview} />
      </>
    );
  }

  // ---------- preview ON: phone frame ----------
  return (
    <div className="mobile-frame-backdrop">
      {/* ── Toolbar ── */}
      <div className="mobile-frame-controls">
        <span className="mobile-frame-label">Preview as Phone</span>

        <button
          onClick={cycleDevice}
          className="mobile-frame-toggle"
          title="Cycle device"
        >
          {device.name}
        </button>

        <span className="mobile-frame-size">
          {device.width}&times;{device.height}
        </span>

        <button onClick={toggleChrome} className="mobile-frame-toggle">
          {showChrome ? "Hide frame" : "Show frame"}
        </button>

        <button
          onClick={togglePreview}
          className="mobile-frame-toggle"
          style={{ color: "#f87171" }}
        >
          Exit preview
        </button>
      </div>

      {/* ── Render error banner (above the frame) ── */}
      {renderError && (
        <div
          style={{
            marginBottom: 12,
            padding: "8px 16px",
            background: "#7f1d1d",
            color: "#fecaca",
            borderRadius: 8,
            fontSize: 13,
            fontFamily: "system-ui, sans-serif",
            maxWidth: device.width,
            textAlign: "center",
          }}
        >
          Render error: {renderError.error.message.slice(0, 120)}
        </div>
      )}

      {/* ── Device frame ── */}
      <div
        className={`mobile-frame-device ${
          showChrome ? "mobile-frame-visible" : "mobile-frame-borderless"
        }`}
        style={{ width: device.width, height: device.height }}
      >
        {showChrome && device.hasNotch && <div className="mobile-frame-notch" />}

        <div className="mobile-frame-screen">
          <div className="mobile-frame-scroll">
            <FrameErrorBoundary onError={handleChildError}>
              {children}
            </FrameErrorBoundary>
          </div>
        </div>

        {showChrome && <div className="mobile-frame-home-indicator" />}
      </div>
    </div>
  );
}

// =============================================================================
// FLOATING TOGGLE — visible when preview is OFF
// =============================================================================

function PreviewToggleButton({
  enabled,
  onClick,
}: {
  enabled: boolean;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      aria-label={enabled ? "Exit mobile preview" : "Preview as Phone"}
      title={enabled ? "Exit mobile preview" : "Preview as Phone"}
      style={{
        position: "fixed",
        bottom: 16,
        right: 16,
        zIndex: 99999,
        display: "flex",
        alignItems: "center",
        gap: 8,
        padding: "8px 16px",
        borderRadius: 10,
        border: "1px solid rgba(255,255,255,0.15)",
        background: "#1a1a2e",
        color: "#e0e0e0",
        fontSize: 13,
        fontWeight: 600,
        fontFamily: "system-ui, sans-serif",
        cursor: "pointer",
        boxShadow: "0 4px 24px rgba(0,0,0,0.4)",
        transition: "transform 0.15s, box-shadow 0.15s",
      }}
      onMouseEnter={(e) => {
        e.currentTarget.style.transform = "translateY(-2px)";
        e.currentTarget.style.boxShadow = "0 6px 28px rgba(0,0,0,0.5)";
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.transform = "translateY(0)";
        e.currentTarget.style.boxShadow = "0 4px 24px rgba(0,0,0,0.4)";
      }}
    >
      {/* Phone icon (inline SVG — no dependency) */}
      <svg
        width="16"
        height="16"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <rect x="5" y="2" width="14" height="20" rx="2" ry="2" />
        <line x1="12" y1="18" x2="12.01" y2="18" />
      </svg>
      Preview as Phone
    </button>
  );
}
