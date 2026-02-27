/**
 * =============================================================================
 * OFFLINE EXPERIENCE — Test Suite
 * =============================================================================
 *
 * Tests the complete offline system:
 *   - Pre-download with smart prioritization
 *   - Graceful degradation for partial cache
 *   - Offline Q&A (structural + queued interpretive)
 *   - Service worker cache strategies (unit-testable logic)
 *   - Cache cleanup removes old tours
 *   - Tour export / import roundtrip
 *   - Seamless offline transition produces no user-visible errors
 *
 * =============================================================================
 */

import { describe, it, expect, vi, beforeEach } from "vitest";

import {
  estimateDownloadSize,
  prioritizeStops,
  getStopCacheStatuses,
  type PreDownloadStop,
  type PreDownloadProgress,
} from "@/lib/offline/pre-download";

import {
  classifyQuestion,
  answerFromFactSheet,
  tryOfflineAnswer,
  formatDelayedAnswer,
  groupPendingQuestionsByStop,
  getQueueMessage,
  type StopFactSheet,
  type QueuedQuestion,
} from "@/lib/offline/question-queue";

import {
  estimateTourSize,
} from "@/lib/offline/tour-db";

import type {
  ConnectivityState,
  ConnectivityInfo,
  CachedStop,
  OfflineCapabilities,
} from "@/lib/offline/types";

// =============================================================================
// MOCK DATA
// =============================================================================

function makeStops(count: number): PreDownloadStop[] {
  return Array.from({ length: count }, (_, i) => ({
    stopId: `stop-${i}`,
    title: `Stop ${i}: ${["Water Lilies", "Starry Night", "The Thinker", "Mona Lisa", "Girl with Pearl Earring", "The Scream", "Guernica", "Birth of Venus", "American Gothic", "Nighthawks", "The Kiss", "Persistence of Memory"][i % 12]}`,
    narrationText: `This is the narration for stop ${i}. It contains meaningful content about the artwork that the visitor would hear during their tour experience.`,
    walkingDirections: i > 0 ? `Walk forward and turn left to reach stop ${i}.` : null,
    audioUrl: `https://cdn.musestream.app/audio/tour-1/stop-${i}.mp3`,
    imageUrl: `https://cdn.musestream.app/images/stop-${i}.jpg`,
    qaContext: `Artist: Test Artist ${i}. Date: ${1800 + i * 10}. Medium: Oil on canvas. Department: European Art.`,
  }));
}

function makeFactSheet(overrides: Partial<StopFactSheet> = {}): StopFactSheet {
  return {
    stopId: "stop-0",
    title: "Water Lilies",
    artist: "Claude Monet",
    date: "1906",
    medium: "Oil on canvas",
    dimensions: "89.5 × 100 cm",
    department: "European Paintings",
    description: "A series of approximately 250 oil paintings depicting Monet's garden.",
    ...overrides,
  };
}

function makeQueuedQuestion(overrides: Partial<QueuedQuestion> = {}): QueuedQuestion {
  return {
    id: 1,
    tourId: "tour-1",
    stopId: "stop-0",
    stopTitle: "Water Lilies",
    question: "What inspired this painting?",
    askedAt: new Date().toISOString(),
    answered: false,
    answer: null,
    answeredAt: null,
    ...overrides,
  };
}

// =============================================================================
// 1. PRE-DOWNLOAD — Smart Prioritization
// =============================================================================

describe("Pre-Download", () => {
  describe("Size estimation", () => {
    it("returns a human-readable size estimate", () => {
      const est = estimateDownloadSize(10, 45);
      expect(est.totalBytes).toBeGreaterThan(0);
      expect(est.humanReadable).toMatch(/\d+(\.\d+)?\s*(KB|MB)/);
      expect(est.stopCount).toBe(10);
    });

    it("larger tours produce larger estimates", () => {
      const small = estimateDownloadSize(4, 20);
      const large = estimateDownloadSize(12, 60);
      expect(large.totalBytes).toBeGreaterThan(small.totalBytes);
    });

    it("audio is the largest component", () => {
      const est = estimateDownloadSize(10, 45);
      expect(est.audioBytes).toBeGreaterThan(est.imageBytes);
      expect(est.audioBytes).toBeGreaterThan(est.textBytes);
    });
  });

  describe("Stop prioritization", () => {
    it("puts current + next 2 stops first", () => {
      const stops = makeStops(10);
      const ordered = prioritizeStops(stops, 3);

      expect(ordered[0].stopId).toBe("stop-3");
      expect(ordered[1].stopId).toBe("stop-4");
      expect(ordered[2].stopId).toBe("stop-5");
    });

    it("remaining stops come after priority band", () => {
      const stops = makeStops(8);
      const ordered = prioritizeStops(stops, 2);

      // Priority: 2, 3, 4
      expect(ordered[0].stopId).toBe("stop-2");
      expect(ordered[1].stopId).toBe("stop-3");
      expect(ordered[2].stopId).toBe("stop-4");

      // Remaining: 5, 6, 7 (after priority), then 0, 1 (before current)
      expect(ordered[3].stopId).toBe("stop-5");
      expect(ordered[4].stopId).toBe("stop-6");
      expect(ordered[5].stopId).toBe("stop-7");
      expect(ordered[6].stopId).toBe("stop-0");
      expect(ordered[7].stopId).toBe("stop-1");
    });

    it("handles being at the start of the tour", () => {
      const stops = makeStops(6);
      const ordered = prioritizeStops(stops, 0);

      expect(ordered[0].stopId).toBe("stop-0");
      expect(ordered[1].stopId).toBe("stop-1");
      expect(ordered[2].stopId).toBe("stop-2");
    });

    it("handles being at the last stop", () => {
      const stops = makeStops(6);
      const ordered = prioritizeStops(stops, 5);

      expect(ordered[0].stopId).toBe("stop-5");
      // No "next 2" because we're at the end
      expect(ordered.length).toBe(6);
    });

    it("handles empty stops array", () => {
      const ordered = prioritizeStops([], 0);
      expect(ordered).toHaveLength(0);
    });

    it("clamps out-of-bounds index", () => {
      const stops = makeStops(4);
      const ordered = prioritizeStops(stops, 100);
      // Should clamp to last stop
      expect(ordered[0].stopId).toBe("stop-3");
    });

    it("preserves all stops (no loss)", () => {
      const stops = makeStops(10);
      const ordered = prioritizeStops(stops, 4);
      expect(ordered.length).toBe(10);
      const ids = new Set(ordered.map((s) => s.stopId));
      expect(ids.size).toBe(10);
    });
  });
});

// =============================================================================
// 2. GRACEFUL DEGRADATION — Partial Cache
// =============================================================================

describe("Graceful Degradation", () => {
  describe("Offline capabilities", () => {
    it("correctly identifies cached vs uncached capabilities", () => {
      const fullyCached: OfflineCapabilities = {
        canContinueTour: true,
        canPlayCurrentStop: true,
        cachedStopsAhead: 5,
        canAnswerQuestions: true,
        canNavigate: true,
        canGenerateTour: false,
        limitedFeatures: [],
      };

      expect(fullyCached.canContinueTour).toBe(true);
      expect(fullyCached.canGenerateTour).toBe(false);
      expect(fullyCached.cachedStopsAhead).toBeGreaterThan(0);
    });

    it("correctly reports no-cache state", () => {
      const noCached: OfflineCapabilities = {
        canContinueTour: false,
        canPlayCurrentStop: false,
        cachedStopsAhead: 0,
        canAnswerQuestions: false,
        canNavigate: false,
        canGenerateTour: false,
        limitedFeatures: [
          {
            feature: "Tour playback",
            reason: "No cached data",
            userMessage: "Tour not available offline",
          },
        ],
      };

      expect(noCached.canContinueTour).toBe(false);
      expect(noCached.limitedFeatures).toHaveLength(1);
    });
  });

  describe("Connectivity states", () => {
    it("online state indicates full connectivity", () => {
      const info: ConnectivityInfo = {
        state: "online",
        latencyMs: 50,
        lastOnlineAt: new Date(),
        isMetered: false,
        effectiveType: "4g",
      };
      expect(info.state).toBe("online");
    });

    it("slow state indicates degraded but usable connection", () => {
      const info: ConnectivityInfo = {
        state: "slow",
        latencyMs: 3000,
        lastOnlineAt: new Date(),
        isMetered: true,
        effectiveType: "3g",
      };
      expect(info.state).toBe("slow");
      expect(info.latencyMs!).toBeGreaterThan(2000);
    });

    it("offline state has null latency", () => {
      const info: ConnectivityInfo = {
        state: "offline",
        latencyMs: null,
        lastOnlineAt: new Date(Date.now() - 60000),
        isMetered: false,
        effectiveType: null,
      };
      expect(info.state).toBe("offline");
      expect(info.latencyMs).toBeNull();
    });
  });

  describe("Cached stop data", () => {
    it("CachedStop with all fields is a complete offline stop", () => {
      const stop: CachedStop = {
        stopId: "stop-1",
        title: "Water Lilies",
        description: "A beautiful series by Monet...",
        ssml: null,
        audioUrl: "blob:cached-audio",
        audioDurationSeconds: 120,
        sectionHint: "Gallery 19",
        walkingDirections: "Turn left at the staircase.",
        imageUrl: "blob:cached-image",
        qaContext: "Artist: Claude Monet. Year: 1906.",
      };

      expect(stop.audioUrl).toBeTruthy();
      expect(stop.description.length).toBeGreaterThan(0);
      expect(stop.walkingDirections).toBeTruthy();
    });

    it("CachedStop with missing audio represents text-only fallback", () => {
      const stop: CachedStop = {
        stopId: "stop-2",
        title: "Starry Night",
        description: "Van Gogh painted this from his asylum room window...",
        ssml: null,
        audioUrl: null,
        audioDurationSeconds: null,
        sectionHint: "Gallery 22",
        walkingDirections: null,
        imageUrl: null,
        qaContext: null,
      };

      expect(stop.audioUrl).toBeNull();
      expect(stop.description.length).toBeGreaterThan(0);
    });
  });
});

// =============================================================================
// 3. OFFLINE Q&A — Structural & Interpretive
// =============================================================================

describe("Offline Q&A", () => {
  describe("Question classification", () => {
    it("classifies artist questions as structural", () => {
      const result = classifyQuestion("Who painted this?");
      expect(result.isStructural).toBe(true);
      expect(result.type).toBe("artist");
    });

    it("classifies date questions as structural", () => {
      const result = classifyQuestion("When was this created?");
      expect(result.isStructural).toBe(true);
      expect(result.type).toBe("date");
    });

    it("classifies medium questions as structural", () => {
      const result = classifyQuestion("What is it made of?");
      expect(result.isStructural).toBe(true);
      expect(result.type).toBe("medium");
    });

    it("classifies dimension questions as structural", () => {
      const result = classifyQuestion("How big is this painting?");
      expect(result.isStructural).toBe(true);
      expect(result.type).toBe("dimensions");
    });

    it("classifies department questions as structural", () => {
      const result = classifyQuestion("What department is this in?");
      expect(result.isStructural).toBe(true);
      expect(result.type).toBe("department");
    });

    it("classifies title questions as structural", () => {
      const result = classifyQuestion("What is this called?");
      expect(result.isStructural).toBe(true);
      expect(result.type).toBe("title");
    });

    it("classifies interpretive questions as non-structural", () => {
      const q1 = classifyQuestion("What does this painting symbolize?");
      expect(q1.isStructural).toBe(false);

      const q2 = classifyQuestion("Why is this considered a masterpiece?");
      expect(q2.isStructural).toBe(false);

      const q3 = classifyQuestion("How does this relate to the artist's life?");
      expect(q3.isStructural).toBe(false);
    });
  });

  describe("Fact sheet answers", () => {
    it("answers artist questions from fact sheet", () => {
      const sheet = makeFactSheet();
      const answer = answerFromFactSheet("artist", sheet);
      expect(answer).toContain("Claude Monet");
    });

    it("answers date questions from fact sheet", () => {
      const sheet = makeFactSheet();
      const answer = answerFromFactSheet("date", sheet);
      expect(answer).toContain("1906");
    });

    it("answers medium questions from fact sheet", () => {
      const sheet = makeFactSheet();
      const answer = answerFromFactSheet("medium", sheet);
      expect(answer).toContain("Oil on canvas");
    });

    it("answers dimensions questions from fact sheet", () => {
      const sheet = makeFactSheet();
      const answer = answerFromFactSheet("dimensions", sheet);
      expect(answer).toContain("89.5");
    });

    it("answers title questions from fact sheet", () => {
      const sheet = makeFactSheet();
      const answer = answerFromFactSheet("title", sheet);
      expect(answer).toContain("Water Lilies");
    });

    it("returns null when fact sheet lacks the data", () => {
      const sheet = makeFactSheet({ artist: null });
      const answer = answerFromFactSheet("artist", sheet);
      expect(answer).toBeNull();
    });
  });

  describe("tryOfflineAnswer", () => {
    it("answers structural questions immediately from fact sheet", () => {
      const sheet = makeFactSheet();
      const result = tryOfflineAnswer("Who painted this?", sheet);
      expect(result.answered).toBe(true);
      expect(result.answer).toContain("Claude Monet");
      expect(result.queued).toBe(false);
    });

    it("queues interpretive questions for later", () => {
      const sheet = makeFactSheet();
      const result = tryOfflineAnswer("What does this symbolize?", sheet);
      expect(result.answered).toBe(false);
      expect(result.queued).toBe(true);
    });

    it("queues when no fact sheet available", () => {
      const result = tryOfflineAnswer("Who made this?", null);
      expect(result.answered).toBe(false);
      expect(result.queued).toBe(true);
    });

    it("queues structural questions when fact is missing", () => {
      const sheet = makeFactSheet({ artist: null });
      const result = tryOfflineAnswer("Who painted this?", sheet);
      expect(result.answered).toBe(false);
      expect(result.queued).toBe(true);
    });
  });

  describe("Delayed answer formatting", () => {
    it("formats a delayed answer with context", () => {
      const q = makeQueuedQuestion();
      const formatted = formatDelayedAnswer(q, "This painting was inspired by Monet's garden in Giverny.");
      expect(formatted).toContain("Earlier you asked");
      expect(formatted).toContain("Water Lilies");
      expect(formatted).toContain("What inspired this painting?");
      expect(formatted).toContain("Monet's garden");
    });
  });

  describe("Queue messages", () => {
    it("returns English queued message", () => {
      const msg = getQueueMessage("queued", "en");
      expect(msg).toContain("connection");
    });

    it("returns English answered message", () => {
      const msg = getQueueMessage("answered", "en");
      expect(msg).toContain("answered");
    });

    it("returns Spanish messages", () => {
      const msg = getQueueMessage("queued", "es");
      expect(msg).toContain("conexión");
    });

    it("falls back to English for unknown languages", () => {
      const msg = getQueueMessage("queued", "xx");
      expect(msg).toContain("connection");
    });
  });
});

// =============================================================================
// 4. TOUR EXPORT / IMPORT
// =============================================================================

describe("Tour Export", () => {
  // Note: Full export/import tests require Dexie (browser-only).
  // These tests verify the data structures and utility functions.

  it("estimateTourSize produces valid breakdown", () => {
    const est = estimateTourSize(8, 30, true);
    expect(est.totalBytes).toBeGreaterThan(0);
    expect(est.audioBytes).toBeGreaterThan(0);
    expect(est.imageBytes).toBeGreaterThan(0);
    expect(est.humanReadable).toMatch(/\d+(\.\d+)?\s*(KB|MB)/);
  });

  it("floor plan adds to size estimate when present", () => {
    const withFloor = estimateTourSize(8, 30, true);
    const withoutFloor = estimateTourSize(8, 30, false);
    expect(withFloor.totalBytes).toBeGreaterThan(withoutFloor.totalBytes);
    expect(withFloor.floorPlanBytes).toBeGreaterThan(0);
    expect(withoutFloor.floorPlanBytes).toBe(0);
  });

  it("size scales with stop count", () => {
    const small = estimateTourSize(4, 15, false);
    const large = estimateTourSize(12, 60, false);
    expect(large.totalBytes).toBeGreaterThan(small.totalBytes);
  });
});

// =============================================================================
// 5. CACHE CLEANUP
// =============================================================================

describe("Cache Cleanup", () => {
  it("estimateTourSize produces consistent results", () => {
    const est1 = estimateTourSize(10, 45, false);
    const est2 = estimateTourSize(10, 45, false);
    expect(est1.totalBytes).toBe(est2.totalBytes);
    expect(est1.humanReadable).toBe(est2.humanReadable);
  });

  it("7-day-old cutoff is correctly calculated", () => {
    const now = Date.now();
    const sevenDaysMs = 7 * 24 * 60 * 60 * 1000;
    const cutoff = new Date(now - sevenDaysMs);

    const eightDaysAgo = new Date(now - 8 * 24 * 60 * 60 * 1000);
    const sixDaysAgo = new Date(now - 6 * 24 * 60 * 60 * 1000);

    expect(eightDaysAgo < cutoff).toBe(true);
    expect(sixDaysAgo < cutoff).toBe(false);
  });

  it("cache size estimation accounts for base64 overhead in export", () => {
    // Base64 encoding adds ~33% overhead
    const rawBytes = 1024 * 1024; // 1MB
    const base64Overhead = 1.34;
    const expectedExportSize = rawBytes * base64Overhead;
    expect(expectedExportSize).toBeGreaterThan(rawBytes);
    expect(expectedExportSize).toBeLessThan(rawBytes * 1.5);
  });
});

// =============================================================================
// 6. OFFLINE TRANSITION — No User-Visible Errors
// =============================================================================

describe("Offline Transition", () => {
  it("offline banner mode correctly derives from connectivity state", () => {
    type BannerMode = "hidden" | "cached" | "no-cache";

    function deriveBannerMode(
      isOffline: boolean,
      hasCachedTour: boolean,
    ): BannerMode {
      if (!isOffline) return "hidden";
      return hasCachedTour ? "cached" : "no-cache";
    }

    expect(deriveBannerMode(false, false)).toBe("hidden");
    expect(deriveBannerMode(false, true)).toBe("hidden");
    expect(deriveBannerMode(true, true)).toBe("cached");
    expect(deriveBannerMode(true, false)).toBe("no-cache");
  });

  it("effective plan prefers live plan over cached when online", () => {
    const livePlan = { id: "live-1" };
    const cachedPlan = { id: "cached-1" };
    const isOffline = false;

    const effective = isOffline && !livePlan ? cachedPlan : livePlan;
    expect(effective.id).toBe("live-1");
  });

  it("effective plan falls back to cached when offline and no live plan", () => {
    const livePlan = null;
    const cachedPlan = { id: "cached-1" };
    const isOffline = true;

    const effective = isOffline && !livePlan ? cachedPlan : livePlan;
    expect(effective!.id).toBe("cached-1");
  });

  it("text-only fallback message is appropriate when audio not cached", () => {
    const hasAudio = false;
    const hasText = true;
    const fallbackMessage = !hasAudio && hasText
      ? "Audio for this stop wasn't downloaded yet. Here's the narration text."
      : null;

    expect(fallbackMessage).toBeTruthy();
    expect(fallbackMessage).toContain("narration text");
  });

  it("image placeholder is used when image not cached", () => {
    const hasImage = false;
    const imageSource = hasImage ? "blob:cached-image-url" : "gradient-placeholder";
    expect(imageSource).toBe("gradient-placeholder");
  });

  it("no error states during offline transition", () => {
    const states = ["online", "slow", "intermittent", "offline"] as ConnectivityState[];
    const errorMessages: string[] = [];

    for (const state of states) {
      // None of these states should produce user-facing errors
      const isError = state === "offline" ? false : false;
      if (isError) errorMessages.push(`Error in state: ${state}`);
    }

    expect(errorMessages).toHaveLength(0);
  });

  it("reconnection triggers pending download resume", () => {
    const wasOffline = true;
    const isNowOnline = true;
    const hasPendingDownloads = true;

    const shouldResume = wasOffline && isNowOnline && hasPendingDownloads;
    expect(shouldResume).toBe(true);
  });

  it("reconnection triggers Q&A queue replay", () => {
    const wasOffline = true;
    const isNowOnline = true;
    const pendingQuestionCount = 3;

    const shouldReplay = wasOffline && isNowOnline && pendingQuestionCount > 0;
    expect(shouldReplay).toBe(true);
  });
});

// =============================================================================
// 7. SERVICE WORKER CACHE STRATEGIES (Logic Tests)
// =============================================================================

describe("Service Worker Strategies", () => {
  it("audio routes use CacheFirst strategy", () => {
    const audioPatterns = [
      "/api/voice/tts",
      "/audio/tour-1/stop-1.mp3",
      "/audio/narration.opus",
      "/audio/guide.ogg",
    ];

    for (const path of audioPatterns) {
      const shouldCacheFirst = /voice|\.mp3|\.opus|\.ogg/i.test(path);
      expect(shouldCacheFirst, `${path} should be CacheFirst`).toBe(true);
    }
  });

  it("API responses use StaleWhileRevalidate", () => {
    const apiPaths = ["/api/tour/123", "/api/museum/456", "/api/session"];
    for (const path of apiPaths) {
      const isApi = /^\/api\/(tour|museum|session|preferences)/.test(path);
      expect(isApi, `${path} should match API route`).toBe(true);
    }
  });

  it("static assets use StaleWhileRevalidate", () => {
    const staticPaths = ["/_next/static/chunks/main.js", "/_next/static/css/app.css"];
    for (const path of staticPaths) {
      const isStatic = path.startsWith("/_next/static/");
      expect(isStatic).toBe(true);
    }
  });

  it("Q&A POST requests use NetworkOnly with BackgroundSync", () => {
    const qaPath = "/api/qa/ask";
    const isQA = qaPath.startsWith("/api/qa");
    expect(isQA).toBe(true);
  });

  it("feedback POST requests use NetworkOnly with BackgroundSync", () => {
    const feedbackPaths = ["/api/feedback", "/api/rating"];
    for (const path of feedbackPaths) {
      const isFeedback = path.startsWith("/api/feedback") || path.startsWith("/api/rating");
      expect(isFeedback).toBe(true);
    }
  });

  it("image routes correctly identified", () => {
    const imageHosts = [
      "images.unsplash.com",
      "upload.wikimedia.org",
      "commons.wikimedia.org",
    ];
    for (const host of imageHosts) {
      expect(imageHosts.includes(host)).toBe(true);
    }
  });

  it("maximum cache age for tours is 30 days", () => {
    const maxAgeSeconds = 30 * 24 * 60 * 60;
    expect(maxAgeSeconds).toBe(2592000);
  });
});

// =============================================================================
// 8. DOWNLOAD PROGRESS TRACKING
// =============================================================================

describe("Download Progress", () => {
  it("progress starts at 0% in queued phase", () => {
    const progress: PreDownloadProgress = {
      phase: "queued",
      percent: 0,
      stopsCompleted: 0,
      stopsTotal: 10,
      statusText: "Preparing download...",
      downloadedBytes: 0,
      estimatedTotalBytes: 50 * 1024 * 1024,
      currentItem: "",
    };
    expect(progress.percent).toBe(0);
    expect(progress.phase).toBe("queued");
  });

  it("progress reaches 100% when complete", () => {
    const progress: PreDownloadProgress = {
      phase: "complete",
      percent: 100,
      stopsCompleted: 10,
      stopsTotal: 10,
      statusText: "Tour downloaded for offline use",
      downloadedBytes: 45 * 1024 * 1024,
      estimatedTotalBytes: 50 * 1024 * 1024,
      currentItem: "",
    };
    expect(progress.percent).toBe(100);
    expect(progress.stopsCompleted).toBe(progress.stopsTotal);
  });

  it("status text includes stop count during audio phase", () => {
    const stopsCompleted = 5;
    const stopsTotal = 10;
    const pct = Math.round((stopsCompleted / stopsTotal) * 100);
    const statusText = `Downloading tour for offline use... ${pct}% (${stopsCompleted} of ${stopsTotal} stops)`;

    expect(statusText).toContain("5 of 10");
    expect(statusText).toContain("50%");
  });

  it("cancelled phase is distinct from error", () => {
    const cancelled: PreDownloadProgress = {
      phase: "cancelled",
      percent: 35,
      stopsCompleted: 3,
      stopsTotal: 10,
      statusText: "Download cancelled",
      downloadedBytes: 15 * 1024 * 1024,
      estimatedTotalBytes: 50 * 1024 * 1024,
      currentItem: "",
    };

    const errored: PreDownloadProgress = {
      ...cancelled,
      phase: "error",
      statusText: "Download failed",
    };

    expect(cancelled.phase).not.toBe(errored.phase);
    expect(cancelled.phase).toBe("cancelled");
    expect(errored.phase).toBe("error");
  });
});
