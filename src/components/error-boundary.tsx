"use client";

/**
 * =============================================================================
 * ERROR BOUNDARY
 * =============================================================================
 *
 * React class component that catches rendering errors in its subtree.
 * Delegates to <FriendlyError> for the actual UI.
 *
 * NOTE: The fallback is a separate function component so it can safely
 * use hooks (useRouter). Class components cannot use hooks directly.
 */

import React, { Component, ErrorInfo, ReactNode } from "react";
import { FriendlyError } from "@/components/friendly-error";
import type { ErrorFlavor } from "@/components/friendly-error";

// =============================================================================
// ERROR BOUNDARY (class component — required by React)
// =============================================================================

interface Props {
  children: ReactNode;
  fallback?: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    // Log for developers — never surface to users
    console.error("[ErrorBoundary]", error, info.componentStack);
  }

  handleReset = () => {
    this.setState({ hasError: false, error: null });
  };

  render() {
    if (this.state.hasError) {
      if (this.props.fallback) {
        return this.props.fallback;
      }
      return (
        <ErrorFallbackUI
          error={this.state.error}
          onReset={this.handleReset}
        />
      );
    }
    return this.props.children;
  }
}

// =============================================================================
// FALLBACK UI (function component — can use hooks)
// =============================================================================

function detectFlavor(error: Error | null): ErrorFlavor {
  const msg = (error?.message || "").toLowerCase();
  if (msg.includes("fetch") || msg.includes("network") || msg.includes("offline")) {
    return "network";
  }
  if (msg.includes("tour") || msg.includes("generate")) {
    return "tour";
  }
  if (msg.includes("audio") || msg.includes("tts") || msg.includes("speech")) {
    return "audio";
  }
  return "general";
}

function ErrorFallbackUI({
  error,
  onReset,
}: {
  error: Error | null;
  onReset: () => void;
}) {
  const handleGoHome = () => {
    // Use window.location instead of useRouter to guarantee a full
    // page reload — the router state may be corrupted after an error.
    window.location.href = "/";
  };

  return (
    <FriendlyError
      flavor={detectFlavor(error)}
      onRetry={onReset}
      onGoHome={handleGoHome}
    />
  );
}
