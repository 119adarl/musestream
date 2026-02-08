"use client";

/**
 * =============================================================================
 * GLOBAL ERROR BOUNDARY (Next.js convention)
 * =============================================================================
 *
 * Catches errors in the root layout itself. Because the root layout has
 * already failed, this component must provide its own <html> and <body>.
 *
 * This is the last safety net. Keep it simple, self-contained, and calm.
 */

import { useEffect } from "react";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("[GlobalError]", error);
  }, [error]);

  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          fontFamily:
            '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
          backgroundColor: "#f7f5f2",
          color: "#2d2a27",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          minHeight: "100dvh",
          padding: "24px",
        }}
      >
        <div style={{ maxWidth: 360, textAlign: "center" }}>
          {/* Emoji */}
          <div style={{ fontSize: 48, marginBottom: 24 }}>🌿</div>

          {/* Heading */}
          <h1
            style={{
              fontSize: 24,
              fontWeight: 400,
              lineHeight: 1.3,
              margin: "0 0 12px",
            }}
          >
            We hit a bump
          </h1>

          {/* Body */}
          <p
            style={{
              fontSize: 16,
              lineHeight: 1.6,
              color: "#78716c",
              margin: "0 0 32px",
            }}
          >
            Something unexpected happened. It&rsquo;s not your fault &mdash;
            let&rsquo;s try again.
          </p>

          {/* Recovery steps */}
          <div
            style={{
              textAlign: "left",
              marginBottom: 32,
              fontSize: 14,
              color: "#78716c",
              lineHeight: 1.7,
            }}
          >
            <p style={{ margin: "0 0 8px" }}>
              <strong style={{ color: "#c0785a" }}>1.</strong> Tap
              &ldquo;Try again&rdquo; below.
            </p>
            <p style={{ margin: "0 0 8px" }}>
              <strong style={{ color: "#c0785a" }}>2.</strong> If that
              doesn&rsquo;t help, close the app and reopen it.
            </p>
            <p style={{ margin: 0 }}>
              <strong style={{ color: "#c0785a" }}>3.</strong> Check your
              internet connection.
            </p>
          </div>

          {/* Retry button */}
          <button
            onClick={reset}
            style={{
              width: "100%",
              padding: "16px",
              fontSize: 16,
              fontWeight: 600,
              backgroundColor: "#c0785a",
              color: "#fff",
              border: "none",
              borderRadius: 12,
              cursor: "pointer",
              marginBottom: 12,
            }}
          >
            Try again
          </button>

          {/* Home link */}
          <button
            onClick={() => (window.location.href = "/")}
            style={{
              width: "100%",
              padding: "16px",
              fontSize: 16,
              fontWeight: 500,
              backgroundColor: "transparent",
              color: "#78716c",
              border: "1px solid #d6d3d1",
              borderRadius: 12,
              cursor: "pointer",
            }}
          >
            Back to start
          </button>
        </div>
      </body>
    </html>
  );
}
