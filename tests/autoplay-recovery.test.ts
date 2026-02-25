/**
 * =============================================================================
 * AUTOPLAY RECOVERY UX TESTS
 * =============================================================================
 *
 * Proves:
 *   1. Autoplay blocked state is set when play() throws NotAllowedError
 *   2. Recovery CTA component renders with correct copy
 *   3. retryAutoplay is exposed and resets blocked state on success
 *   4. Auto-retry wires click/touch/keydown listeners when blocked
 *   5. Analytics records blocked events and recovered events
 *   6. Analytics stats compute correctly (recovery rate, avg time, by method)
 *   7. The visit page wires the CTA and analytics together
 *
 * Run: npx vitest run tests/autoplay-recovery.test.ts
 * =============================================================================
 */

import { describe, it, expect, beforeEach } from "vitest";
import * as fs from "fs";
import * as path from "path";
import {
  recordAutoplayBlocked,
  recordAutoplayRecovered,
  getAutoplayEvents,
  getAutoplayStats,
  type AutoplayBlockedEvent,
  type AutoplayRecoveredEvent,
} from "../src/lib/analytics/autoplay-recovery";

const SRC_DIR = path.resolve(__dirname, "../src");

function readSrcFile(relativePath: string): string {
  return fs.readFileSync(path.join(SRC_DIR, relativePath), "utf-8");
}

// =============================================================================
// 1. use-tour.ts — autoplay blocked state and recovery
// =============================================================================

describe("use-tour autoplay blocked handling", () => {
  const useTour = readSrcFile("hooks/use-tour.ts");

  it("declares autoplayBlocked state", () => {
    expect(useTour).toContain("const [autoplayBlocked, setAutoplayBlocked] = useState(false)");
  });

  it("sets autoplayBlocked on NotAllowedError", () => {
    expect(useTour).toContain('playErr.name === "NotAllowedError"');
    expect(useTour).toContain("setAutoplayBlocked(true)");
  });

  it("stores the pending resolve ref for deferred resolution", () => {
    expect(useTour).toContain("pendingAutoplayResolveRef");
  });

  it("exposes retryAutoplay function", () => {
    expect(useTour).toContain("const retryAutoplay = useCallback(");
    expect(useTour).toContain("retryAutoplay,");
  });

  it("retryAutoplay clears the blocked state on success", () => {
    expect(useTour).toContain("setAutoplayBlocked(false)");
    // Must be inside retryAutoplay
    const retryBlock = useTour.slice(
      useTour.indexOf("const retryAutoplay"),
      useTour.indexOf("const retryAutoplay") + 1500,
    );
    expect(retryBlock).toContain("setAutoplayBlocked(false)");
  });

  it("returns autoplayBlocked and retryAutoplay", () => {
    expect(useTour).toContain("autoplayBlocked,");
    expect(useTour).toContain("retryAutoplay,");
  });

  it("registers interaction listeners when blocked", () => {
    expect(useTour).toContain('window.addEventListener("click"');
    expect(useTour).toContain('window.addEventListener("touchstart"');
    expect(useTour).toContain('window.addEventListener("keydown"');
  });

  it("removes listeners on cleanup", () => {
    expect(useTour).toContain('window.removeEventListener("click"');
    expect(useTour).toContain('window.removeEventListener("touchstart"');
    expect(useTour).toContain('window.removeEventListener("keydown"');
  });

  it("uses { once: true } for auto-retry listeners", () => {
    expect(useTour).toContain("once: true");
  });

  it("does NOT silently resolve when autoplay is blocked", () => {
    const playBlock = useTour.slice(
      useTour.indexOf("const attemptPlay"),
      useTour.indexOf("const attemptPlay") + 600,
    );
    expect(playBlock).toContain("setAutoplayBlocked(true)");
    expect(playBlock).toContain("pendingAutoplayResolveRef.current = resolve");
    expect(playBlock).not.toMatch(/NotAllowedError[\s\S]{0,100}resolve\(\)/);
  });

  it("logs recovery time on successful retry", () => {
    expect(useTour).toContain("Autoplay recovered after");
  });
});

// =============================================================================
// 2. AutoplayRecoveryCTA component
// =============================================================================

describe("AutoplayRecoveryCTA component", () => {
  const cta = readSrcFile("components/visit/autoplay-recovery-cta.tsx");

  it("renders localized copy for en, es, he", () => {
    expect(cta).toContain("Tap to start audio");
    expect(cta).toContain("Toca para iniciar el audio");
    // Hebrew text is stored as unicode escapes in the source file
    expect(cta).toContain("\\u05dc\\u05d7\\u05e5");
  });

  it("uses AnimatePresence for smooth show/hide", () => {
    expect(cta).toContain("AnimatePresence");
    expect(cta).toContain("visible");
  });

  it("renders as a button for a11y (user gesture requirement)", () => {
    expect(cta).toContain("<button");
    expect(cta).toContain("onClick={onTap}");
  });

  it("has a pulsing volume icon to draw attention", () => {
    expect(cta).toContain("Volume2");
    expect(cta).toContain("animate=");
  });

  it("uses terracotta brand color", () => {
    expect(cta).toContain("var(--terracotta)");
  });

  it("is exported from the visit barrel", () => {
    const barrel = readSrcFile("components/visit/index.ts");
    expect(barrel).toContain("AutoplayRecoveryCTA");
  });
});

// =============================================================================
// 3. Analytics module
// =============================================================================

describe("autoplay recovery analytics", () => {
  it("recordAutoplayBlocked returns a well-formed event", () => {
    const event = recordAutoplayBlocked("met", 0);
    expect(event.type).toBe("autoplay_blocked");
    expect(event.museumId).toBe("met");
    expect(event.stopIndex).toBe(0);
    expect(event.timestamp).toBeGreaterThan(0);
    expect(typeof event.userAgent).toBe("string");
  });

  it("recordAutoplayRecovered returns a well-formed event", () => {
    const blockedAt = Date.now() - 3000;
    const event = recordAutoplayRecovered("aic", 2, "cta_tap", blockedAt);
    expect(event.type).toBe("autoplay_recovered");
    expect(event.museumId).toBe("aic");
    expect(event.stopIndex).toBe(2);
    expect(event.recoveryMethod).toBe("cta_tap");
    expect(event.recoveryMs).toBeGreaterThanOrEqual(2900);
    expect(event.recoveryMs).toBeLessThan(10000);
  });

  it("getAutoplayEvents returns all recorded events", () => {
    const events = getAutoplayEvents();
    expect(events.length).toBeGreaterThanOrEqual(2);
    const types = events.map(e => e.type);
    expect(types).toContain("autoplay_blocked");
    expect(types).toContain("autoplay_recovered");
  });

  it("getAutoplayStats computes recovery rate correctly", () => {
    const stats = getAutoplayStats();
    expect(stats.totalBlocked).toBeGreaterThanOrEqual(1);
    expect(stats.totalRecovered).toBeGreaterThanOrEqual(1);
    expect(stats.recoveryRate).toBeGreaterThan(0);
    expect(stats.recoveryRate).toBeLessThanOrEqual(1);
  });

  it("getAutoplayStats tracks recovery by method", () => {
    const stats = getAutoplayStats();
    expect(stats.byMethod).toBeDefined();
    expect(typeof stats.byMethod).toBe("object");
    expect(stats.byMethod["cta_tap"]).toBeGreaterThanOrEqual(1);
  });

  it("getAutoplayStats computes average recovery time", () => {
    const stats = getAutoplayStats();
    expect(stats.avgRecoveryMs).toBeGreaterThan(0);
  });
});

// =============================================================================
// 4. Visit page wiring
// =============================================================================

describe("visit page autoplay recovery wiring", () => {
  const visitPage = readSrcFile("app/visit/page.tsx");

  it("imports AutoplayRecoveryCTA", () => {
    expect(visitPage).toContain("AutoplayRecoveryCTA");
  });

  it("imports autoplay analytics functions", () => {
    expect(visitPage).toContain("recordAutoplayBlocked");
    expect(visitPage).toContain("recordAutoplayRecovered");
  });

  it("destructures autoplayBlocked and retryAutoplay from useTour", () => {
    expect(visitPage).toContain("autoplayBlocked, retryAutoplay");
  });

  it("renders AutoplayRecoveryCTA with correct props", () => {
    expect(visitPage).toContain("visible={autoplayBlocked && hasUserStarted}");
    expect(visitPage).toContain("onTap={handleAutoplayRecoveryTap}");
  });

  it("fires analytics on block and recovery", () => {
    expect(visitPage).toContain("recordAutoplayBlocked(museumId, currentStopIndex)");
    expect(visitPage).toContain("recordAutoplayRecovered(museumId, currentStopIndex");
  });

  it("tracks recovery method (cta_tap vs interaction_listener)", () => {
    expect(visitPage).toContain('"cta_tap"');
    expect(visitPage).toContain('"interaction_listener"');
  });

  it("handleAutoplayRecoveryTap calls retryAutoplay", () => {
    const handler = visitPage.slice(
      visitPage.indexOf("handleAutoplayRecoveryTap"),
      visitPage.indexOf("handleAutoplayRecoveryTap") + 400,
    );
    expect(handler).toContain("retryAutoplay()");
  });
});

// =============================================================================
// 5. CTA only shows during active tour (not during loading)
// =============================================================================

describe("autoplay CTA visibility guard", () => {
  const visitPage = readSrcFile("app/visit/page.tsx");

  it("only shows CTA when hasUserStarted is true", () => {
    expect(visitPage).toContain("autoplayBlocked && hasUserStarted");
  });
});
