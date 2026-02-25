import { describe, it, expect } from "vitest";
import * as fs from "fs";
import * as path from "path";

const SRC_DIR = path.resolve(__dirname, "../src");

function readSrcFile(relativePath: string): string {
  return fs.readFileSync(path.join(SRC_DIR, relativePath), "utf-8");
}

// =============================================================================
// 1. TextOnlyStatusBanner component
// =============================================================================

describe("TextOnlyStatusBanner component", () => {
  const banner = readSrcFile("components/visit/text-only-status-banner.tsx");

  it("exports TextOnlyReason type with all required reasons", () => {
    const reasons = [
      "provider_outage",
      "rate_limit",
      "budget_cap",
      "autoplay_block",
      "no_api_key",
      "network_error",
      "user_choice",
      "decode_error",
    ];
    for (const r of reasons) {
      expect(banner).toContain(`"${r}"`);
    }
  });

  it("has localized copy for en, es, he", () => {
    expect(banner).toContain("en:");
    expect(banner).toContain("es:");
    expect(banner).toContain("he:");
  });

  it("renders a retry button when retryLabel is present", () => {
    expect(banner).toContain("onRetry");
    expect(banner).toContain("retryLabel");
    expect(banner).toContain("RefreshCw");
  });

  it("provides a retryLabel for provider_outage, network_error, decode_error, budget_cap, user_choice", () => {
    const retryReasons = ["provider_outage", "network_error", "decode_error", "budget_cap", "user_choice"];
    const codeStart = banner.indexOf("const COPY");
    const codeSection = banner.substring(codeStart);
    for (const r of retryReasons) {
      const idx = codeSection.indexOf(`${r}:`);
      expect(idx).toBeGreaterThan(-1);
      const block = codeSection.substring(idx, idx + 400);
      expect(block).toContain("retryLabel:");
    }
  });

  it("rate_limit and autoplay_block do NOT have retryLabel (handled by dedicated banners)", () => {
    const findBlock = (reason: string) => {
      const startMarker = `${reason}:`;
      const firstIdx = banner.indexOf(startMarker, banner.indexOf("en:"));
      if (firstIdx === -1) return "";
      const nextReason = banner.indexOf("},\n", firstIdx);
      return banner.substring(firstIdx, nextReason === -1 ? firstIdx + 300 : nextReason);
    };
    const rateLimitBlock = findBlock("rate_limit");
    const autoplayBlock = findBlock("autoplay_block");
    expect(rateLimitBlock).not.toContain("retryLabel:");
    expect(autoplayBlock).not.toContain("retryLabel:");
  });

  it("shows a detail line when detail prop is provided", () => {
    expect(banner).toContain("{detail &&");
  });

  it("uses AnimatePresence for enter/exit animation", () => {
    expect(banner).toContain("AnimatePresence");
  });

  it("has ARIA role=status and aria-live=polite", () => {
    expect(banner).toContain('role="status"');
    expect(banner).toContain('aria-live="polite"');
  });

  it("supports RTL for Hebrew", () => {
    expect(banner).toContain('"rtl"');
  });
});

// =============================================================================
// 2. Barrel exports
// =============================================================================

describe("visit barrel exports TextOnlyStatusBanner", () => {
  const barrel = readSrcFile("components/visit/index.ts");

  it("exports TextOnlyStatusBanner", () => {
    expect(barrel).toContain("TextOnlyStatusBanner");
  });

  it("exports TextOnlyReason type", () => {
    expect(barrel).toContain("TextOnlyReason");
  });
});

// =============================================================================
// 3. use-tour hook — textOnlyReason wiring
// =============================================================================

describe("use-tour hook — textOnlyReason state", () => {
  const hook = readSrcFile("hooks/use-tour.ts");

  it("imports TextOnlyReason type", () => {
    expect(hook).toContain('import type { TextOnlyReason }');
  });

  it("declares textOnlyReason and textOnlyDetail state", () => {
    expect(hook).toContain("useState<TextOnlyReason | null>(null)");
    expect(hook).toContain("textOnlyDetail");
  });

  it("includes textOnlyReason in UseTourReturn interface", () => {
    expect(hook).toContain("textOnlyReason: TextOnlyReason | null");
    expect(hook).toContain("textOnlyDetail: string | null");
  });

  it("returns textOnlyReason from the hook", () => {
    expect(hook).toContain("textOnlyReason,");
    expect(hook).toContain("textOnlyDetail,");
  });

  it("sets provider_outage when no audio returned", () => {
    const matches = hook.match(/setTextOnlyReason\("provider_outage"\)/g) || [];
    expect(matches.length).toBeGreaterThanOrEqual(2);
  });

  it("sets rate_limit on 429 errors", () => {
    const matches = hook.match(/setTextOnlyReason\("rate_limit"\)/g) || [];
    expect(matches.length).toBeGreaterThanOrEqual(2);
  });

  it("sets network_error on non-429 catch blocks", () => {
    const matches = hook.match(/setTextOnlyReason\("network_error"\)/g) || [];
    expect(matches.length).toBeGreaterThanOrEqual(2);
  });

  it("clears textOnlyReason when audio succeeds", () => {
    const clears = hook.match(/setTextOnlyReason\(null\)/g) || [];
    expect(clears.length).toBeGreaterThanOrEqual(2);
  });
});

// =============================================================================
// 4. Visit page — integration
// =============================================================================

describe("visit page — TextOnlyStatusBanner integration", () => {
  const page = readSrcFile("app/visit/page.tsx");

  it("imports TextOnlyStatusBanner", () => {
    expect(page).toContain("TextOnlyStatusBanner");
  });

  it("imports TextOnlyReason type", () => {
    expect(page).toContain("type TextOnlyReason");
  });

  it("destructures textOnlyReason from useTour", () => {
    expect(page).toContain("textOnlyReason");
  });

  it("computes effectiveTextOnlyReason with priority logic", () => {
    expect(page).toContain("effectiveTextOnlyReason");
    expect(page).toContain("user_choice");
    expect(page).toContain("autoplay_block");
    expect(page).toContain("budget_cap");
  });

  it("renders TextOnlyStatusBanner with visible, reason, detail, language, onRetry", () => {
    expect(page).toContain("<TextOnlyStatusBanner");
    expect(page).toContain("visible={");
    expect(page).toContain("reason={");
    expect(page).toContain("detail={");
    expect(page).toContain("onRetry={");
  });

  it("excludes rate_limit and autoplay_block from TextOnlyStatusBanner visibility", () => {
    const bannerLine = page.substring(page.indexOf("<TextOnlyStatusBanner"), page.indexOf("<TextOnlyStatusBanner") + 500);
    expect(bannerLine).toContain('"rate_limit"');
    expect(bannerLine).toContain('"autoplay_block"');
  });

  it("retry calls speakCurrentStop for non-user_choice reasons", () => {
    expect(page).toContain("speakCurrentStop()");
  });

  it("old generic 'Reading guide active' sage banner is removed", () => {
    expect(page).not.toContain('Reading guide active</p></div></motion.div>');
  });

  it("old voice-degraded amber fixed banner is removed", () => {
    expect(page).not.toContain("Voice-degraded banner");
  });
});

// =============================================================================
// 5. Every text-only code path sets a reason
// =============================================================================

describe("no silent text-only state — every path sets a reason", () => {
  const hook = readSrcFile("hooks/use-tour.ts");

  it("speakText success path clears reason", () => {
    const successIdx = hook.indexOf("Playing premium TTS audio (neural)");
    expect(successIdx).toBeGreaterThan(-1);
    const nearby = hook.substring(successIdx, successIdx + 300);
    expect(nearby).toContain("setTextOnlyReason(null)");
  });

  it("speakText no-audio path sets provider_outage", () => {
    const noAudioIdx = hook.indexOf("No neural TTS audio available");
    expect(noAudioIdx).toBeGreaterThan(-1);
    const nearby = hook.substring(Math.max(0, noAudioIdx - 400), noAudioIdx);
    expect(nearby).toContain('setTextOnlyReason("provider_outage")');
  });

  it("speakText rate-limit catch sets rate_limit", () => {
    const catchIdx = hook.indexOf("TTS request failed");
    expect(catchIdx).toBeGreaterThan(-1);
    const nearby = hook.substring(Math.max(0, catchIdx - 500), catchIdx);
    expect(nearby).toContain('setTextOnlyReason("rate_limit")');
  });

  it("speakCurrentStop success path clears reason", () => {
    const successIdx = hook.indexOf("Playing ${providerName} audio for stop narration");
    expect(successIdx).toBeGreaterThan(-1);
    const nearby = hook.substring(successIdx, successIdx + 300);
    expect(nearby).toContain("setTextOnlyReason(null)");
  });

  it("speakCurrentStop no-audio path sets provider_outage", () => {
    const noAudioIdx = hook.indexOf("No neural TTS audio for stop narration");
    expect(noAudioIdx).toBeGreaterThan(-1);
    const nearby = hook.substring(Math.max(0, noAudioIdx - 500), noAudioIdx);
    expect(nearby).toContain('setTextOnlyReason("provider_outage")');
  });

  it("speakCurrentStop catch sets rate_limit or network_error", () => {
    const catchIdx = hook.indexOf("TTS error (tour remains accessible via text)");
    expect(catchIdx).toBeGreaterThan(-1);
    const nearby = hook.substring(Math.max(0, catchIdx - 500), catchIdx);
    expect(nearby).toContain('setTextOnlyReason("rate_limit")');
    expect(nearby).toContain('setTextOnlyReason("network_error")');
  });
});

// =============================================================================
// 6. Reason icons are distinct per category
// =============================================================================

describe("TextOnlyStatusBanner — distinct icons per reason", () => {
  const banner = readSrcFile("components/visit/text-only-status-banner.tsx");
  const codeStart = banner.indexOf("const COPY");
  const codeSection = banner.substring(codeStart);

  it("provider_outage uses ServerCrash icon", () => {
    expect(banner).toContain("ServerCrash");
    const idx = codeSection.indexOf("provider_outage:");
    const block = codeSection.substring(idx, idx + 200);
    expect(block).toContain("ServerCrash");
  });

  it("network_error uses WifiOff icon", () => {
    expect(banner).toContain("WifiOff");
    const idx = codeSection.indexOf("network_error:");
    const block = codeSection.substring(idx, idx + 200);
    expect(block).toContain("WifiOff");
  });

  it("no_api_key uses KeyRound icon", () => {
    expect(banner).toContain("KeyRound");
    const idx = codeSection.indexOf("no_api_key:");
    const block = codeSection.substring(idx, idx + 200);
    expect(block).toContain("KeyRound");
  });

  it("user_choice uses BookOpen icon", () => {
    expect(banner).toContain("BookOpen");
    const idx = codeSection.indexOf("user_choice:");
    const block = codeSection.substring(idx, idx + 200);
    expect(block).toContain("BookOpen");
  });
});
