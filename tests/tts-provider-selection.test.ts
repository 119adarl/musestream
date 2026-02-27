/**
 * =============================================================================
 * TTS PROVIDER SELECTION — Verifies the neural-only provider chain
 * =============================================================================
 *
 * Ensures:
 *   1. browser-provider.ts is deleted (cannot be imported)
 *   2. With no API keys, Edge TTS is selected (not browser, not error)
 *   3. The tier router never includes "browser" in any provider chain
 *   4. TTSProviderType does not include "browser"
 *   5. The TTS service health check reports Edge as available
 *   6. Priority chain is ElevenLabs > HuggingFace > Edge
 *
 * Run:
 *   npm test -- tests/tts-provider-selection.test.ts
 */

import { describe, it, expect, vi, beforeEach } from "vitest";

// ─── Tier Router (pure logic, no external deps) ─────────────────────────────

import {
  getRoutingDecision,
  getTierCostProfile,
} from "../src/lib/tts/tier-router";

// ─── Types ───────────────────────────────────────────────────────────────────

import {
  APPROVED_TTS_PROVIDERS,
  FORBIDDEN_TTS_PROVIDERS,
  isApprovedTTSProvider,
  isForbiddenTTSProvider,
} from "../src/lib/tts/types";

import type { TTSProviderType } from "../src/lib/tts/types";

// =============================================================================
// 1. browser-provider.ts must not exist
// =============================================================================

describe("Browser TTS provider deletion", () => {
  it("browser-provider.ts cannot be imported", async () => {
    await expect(async () => {
      await import("../src/lib/tts/browser-provider");
    }).rejects.toThrow();
  });

  it("index.ts does not export browserProvider", async () => {
    const ttsModule = await import("../src/lib/tts/index");
    expect("browserProvider" in ttsModule).toBe(false);
    expect("getBestBrowserVoice" in ttsModule).toBe(false);
  });
});

// =============================================================================
// 2. TTSProviderType no longer includes "browser"
// =============================================================================

describe("TTSProviderType excludes browser", () => {
  it("APPROVED_TTS_PROVIDERS does not include 'browser'", () => {
    expect(APPROVED_TTS_PROVIDERS).not.toContain("browser");
  });

  it("APPROVED_TTS_PROVIDERS includes 'edge'", () => {
    expect(APPROVED_TTS_PROVIDERS).toContain("edge");
  });

  it("APPROVED_TTS_PROVIDERS includes all three neural providers", () => {
    expect(APPROVED_TTS_PROVIDERS).toContain("elevenlabs");
    expect(APPROVED_TTS_PROVIDERS).toContain("huggingface");
    expect(APPROVED_TTS_PROVIDERS).toContain("edge");
  });

  it("'browser' is in FORBIDDEN_TTS_PROVIDERS", () => {
    expect(FORBIDDEN_TTS_PROVIDERS).toContain("browser");
  });

  it("isForbiddenTTSProvider('browser') returns true", () => {
    expect(isForbiddenTTSProvider("browser")).toBe(true);
  });

  it("isApprovedTTSProvider('edge') returns true", () => {
    expect(isApprovedTTSProvider("edge" as TTSProviderType)).toBe(true);
  });
});

// =============================================================================
// 3. Tier router never includes "browser" in any chain
// =============================================================================

describe("Tier router provider chains", () => {
  const tiers = ["premium", "standard", "free", "pre-generated"] as const;

  for (const tier of tiers) {
    it(`${tier} tier does not include 'browser'`, () => {
      const decision = getRoutingDecision(tier);
      expect(decision.providerChain).not.toContain("browser");
    });
  }

  it("premium tier starts with elevenlabs", () => {
    const decision = getRoutingDecision("premium");
    expect(decision.providerChain[0]).toBe("elevenlabs");
  });

  it("premium tier chain is ElevenLabs > HuggingFace > Edge > text-only", () => {
    const decision = getRoutingDecision("premium");
    expect(decision.providerChain).toEqual([
      "elevenlabs",
      "huggingface",
      "edge",
      "text-only",
    ]);
  });

  it("standard tier chain is HuggingFace > Edge > text-only", () => {
    const decision = getRoutingDecision("standard");
    expect(decision.providerChain).toEqual([
      "huggingface",
      "edge",
      "text-only",
    ]);
  });

  it("free tier chain is Edge > text-only", () => {
    const decision = getRoutingDecision("free");
    expect(decision.providerChain).toEqual(["edge", "text-only"]);
  });

  it("every chain ends with text-only", () => {
    for (const tier of tiers) {
      const decision = getRoutingDecision(tier);
      const chain = decision.providerChain;
      expect(chain[chain.length - 1]).toBe("text-only");
    }
  });
});

// =============================================================================
// 4. Cost profile does not reference browser
// =============================================================================

describe("Cost profile", () => {
  it("no tier references browser in its provider chain", () => {
    const profile = getTierCostProfile();
    for (const [_tier, info] of Object.entries(profile)) {
      for (const provider of info.providerChain) {
        expect(provider.toLowerCase()).not.toContain("browser");
      }
    }
  });
});

// =============================================================================
// 5. TTS service selects Edge when no API keys are set
// =============================================================================

describe("TTS service with no API keys", () => {
  // Mock the providers so they report unavailable (simulating no API keys)
  beforeEach(() => {
    vi.resetModules();
  });

  it("selects Edge TTS when ElevenLabs and HuggingFace are unavailable", async () => {
    // Mock ElevenLabs and HuggingFace as unavailable
    vi.doMock("../src/lib/tts/elevenlabs-provider", () => ({
      elevenlabsProvider: {
        id: "elevenlabs",
        name: "ElevenLabs",
        isAvailable: () => false,
        getVoices: () => [],
        getAllVoices: () => [],
        getDefaultVoice: () => null,
        synthesize: async () => ({ success: false, provider: "elevenlabs" }),
      },
    }));

    vi.doMock("../src/lib/tts/huggingface-provider", () => ({
      huggingFaceProvider: {
        isAvailable: () => false,
        providerId: "huggingface",
        providerName: "HuggingFace",
        supportsSSML: false,
        defaultSampleRate: 22050,
        supportedFormats: ["wav"],
        listVoices: async () => [],
        synthesizeSSML: async () => ({ format: "wav", sampleRate: 22050, durationSec: 0, voiceId: "", cached: false }),
        getProviderInfo: () => ({ providerId: "huggingface", providerName: "HuggingFace", supportsSSML: false, sampleRate: 22050, isAvailable: false }),
      },
    }));

    // Import fresh TTSService (will pick up the mocks)
    const { ttsService } = await import("../src/lib/tts/tts-service");

    // Edge TTS should be available (we're in Node.js, not browser)
    expect(ttsService.isEdgeAvailable()).toBe(true);

    // Neural TTS should still be available (Edge counts)
    expect(ttsService.isNeuralTTSAvailable()).toBe(true);

    // Selected provider should be Edge (not browser, not error)
    expect(ttsService.getSelectedProvider()).toBe("Edge");
  });

  it("does not select browser as provider under any circumstances", async () => {
    vi.doMock("../src/lib/tts/elevenlabs-provider", () => ({
      elevenlabsProvider: {
        id: "elevenlabs",
        name: "ElevenLabs",
        isAvailable: () => false,
        getVoices: () => [],
        getAllVoices: () => [],
        getDefaultVoice: () => null,
        synthesize: async () => ({ success: false, provider: "elevenlabs" }),
      },
    }));

    vi.doMock("../src/lib/tts/huggingface-provider", () => ({
      huggingFaceProvider: {
        isAvailable: () => false,
        providerId: "huggingface",
        providerName: "HuggingFace",
        supportsSSML: false,
        defaultSampleRate: 22050,
        supportedFormats: ["wav"],
        listVoices: async () => [],
        synthesizeSSML: async () => ({ format: "wav", sampleRate: 22050, durationSec: 0, voiceId: "", cached: false }),
        getProviderInfo: () => ({ providerId: "huggingface", providerName: "HuggingFace", supportsSSML: false, sampleRate: 22050, isAvailable: false }),
      },
    }));

    const { ttsService } = await import("../src/lib/tts/tts-service");

    // Must never be "browser"
    expect(ttsService.getSelectedProvider()).not.toBe("browser");
    expect(ttsService.getSelectedProvider()).not.toBe("Browser");
  });
});
