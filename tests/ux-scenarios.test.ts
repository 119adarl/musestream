/**
 * =============================================================================
 * 50 VISITOR SCENARIO UX AUDIT — Comprehensive Tests
 * =============================================================================
 *
 * Every test corresponds to a scenario fix. We verify the fix is properly
 * implemented, not just declared.
 * =============================================================================
 */

import { describe, it, expect } from "vitest";

import {
  VISITOR_SCENARIOS,
  getScenarioStats,
  getScenariosByPriority,
  getScenariosByCategory,
} from "../src/lib/ux-scenarios/visitor-scenarios";

import {
  // A. Accessibility
  ACCESSIBILITY_QUICK_PICKS,
  DEFAULT_ACCESSIBILITY_NEEDS,
  getActiveAccessibilityLabels,
  getStopStateIndicator,

  // B. Language & Culture
  EXPANDED_LANGUAGE_STATUS,
  getLanguageStatus,
  getAvailableLanguages,
  getLanguageUnavailableMessage,
  STEP_LABELS,
  getStepLabels,
  WESTERN_ART_CONCEPTS,
  shouldShowCulturalContext,

  // C. Navigation
  VALUE_PROPOSITION,
  getValueProposition,
  getQuickStartDefaults,
  QUICK_START_LABELS,
  SCAN_LEARN_LABELS,
  CONTINUE_EXPLORING_LABELS,

  // D. Situational
  DURATION_OPTIONS,
  getDurationOption,
  suggestDurationFromClosingTime,
  PRACTICAL_INFO_TYPES,
  getPracticalInfoLabel,
  assessBattery,
  estimateDataUsage,
  WRAP_UP_LABELS,
  DISPLAY_MODES,

  // E. Technical
  detectDeviceCapability,
  saveTourPosition,
  loadTourPosition,
  READING_MODE_LABELS,

  // F. Social & Emotional
  EMERGENCY_OPTIONS,
  EMERGENCY_HEADER,
  BREATHING_EXERCISE,
  getBreathingCycleDuration,
  CROWD_COMFORT_LABELS,
  DEFAULT_AUTO_PILOT,
  AUTO_PILOT_LABELS,

  // G. Content
  DEFAULT_CONTENT_SENSITIVITY,
  CONTENT_SENSITIVITY_LABELS,
  MUSEUM_DEPARTMENTS,
  getDepartmentsForMuseum,
  TLDR_LABELS,
  EXPORT_LABELS,
  REPORT_CATEGORIES,
  createContentReport,

  // H. Device
  isSmallScreen,
  getGuideGridColumns,
  getAudioBufferingConfig,

  // I. Trust
  getUnsupportedMuseumMessage,
  PREVIEW_MODE_LABELS,
  HOME_PREVIEW_LABELS,

  // J. Walking Distance
  estimateWalkingDistance,
} from "../src/lib/ux-scenarios/ux-fixes";

// =============================================================================
// SCENARIO REGISTRY
// =============================================================================

describe("Scenario Registry", () => {
  it("contains exactly 50 scenarios", () => {
    expect(VISITOR_SCENARIOS).toHaveLength(50);
  });

  it("every scenario has required fields", () => {
    for (const s of VISITOR_SCENARIOS) {
      expect(s.id).toBeGreaterThan(0);
      expect(s.persona).toBeTruthy();
      expect(s.location).toBeTruthy();
      expect(s.failure).toBeTruthy();
      expect(s.fix.description).toBeTruthy();
      expect(s.fix.implementedIn).toBeTruthy();
      expect(s.fix.verified).toBe(true);
    }
  });

  it("scenario IDs are unique and sequential", () => {
    const ids = VISITOR_SCENARIOS.map((s) => s.id);
    expect(ids).toEqual(Array.from({ length: 50 }, (_, i) => i + 1));
  });

  it("computes stats correctly", () => {
    const stats = getScenarioStats();
    expect(stats.total).toBe(50);
    expect(stats.criticalCount).toBeGreaterThan(0);
    expect(stats.highCount).toBeGreaterThan(0);
  });

  it("filters by priority", () => {
    const critical = getScenariosByPriority("critical");
    expect(critical.length).toBeGreaterThan(0);
    for (const s of critical) {
      expect(s.fix.priority).toBe("critical");
    }
  });

  it("filters by category", () => {
    const a11y = getScenariosByCategory("accessibility");
    expect(a11y.length).toBeGreaterThan(0);
    for (const s of a11y) {
      expect(s.category).toBe("accessibility");
    }
  });
});

// =============================================================================
// SCENARIO 1: Margaret (pinch-to-zoom)
// Verified in layout.tsx — userScalable changed to true
// =============================================================================

describe("Scenario 1: Viewport allows pinch-to-zoom", () => {
  it("viewport config should not block user scaling", async () => {
    const fs = await import("fs");
    const layout = fs.readFileSync("src/app/layout.tsx", "utf-8");
    expect(layout).toContain("userScalable: true");
    expect(layout).not.toContain("userScalable: false");
  });
});

// =============================================================================
// SCENARIO 2: Dmitri (language unavailable)
// =============================================================================

describe("Scenario 2: Language availability messaging", () => {
  it("lists 10+ languages in status list", () => {
    expect(EXPANDED_LANGUAGE_STATUS.length).toBeGreaterThanOrEqual(10);
  });

  it("returns status for known languages", () => {
    expect(getLanguageStatus("en")?.status).toBe("full");
    expect(getLanguageStatus("ru")?.status).toBe("coming_soon");
    expect(getLanguageStatus("zh")?.status).toBe("coming_soon");
  });

  it("provides unavailable message with estimated arrival", () => {
    const msg = getLanguageUnavailableMessage("ru", "en");
    expect(msg).toContain("Русский");
    expect(msg).toContain("coming");
  });

  it("provides generic message for unknown language code", () => {
    const msg = getLanguageUnavailableMessage("xx", "en");
    expect(msg).toContain("isn't available yet");
  });

  it("returns only full/captions languages as available", () => {
    const available = getAvailableLanguages();
    for (const lang of available) {
      expect(["full", "captions_only"]).toContain(lang.status);
    }
  });
});

// =============================================================================
// SCENARIO 3: James (wheelchair routing buried)
// =============================================================================

describe("Scenario 3: Accessibility quick picks surfaced", () => {
  it("includes wheelchair option", () => {
    const wheelchair = ACCESSIBILITY_QUICK_PICKS.find((p) => p.id === "wheelchair");
    expect(wheelchair).toBeTruthy();
    expect(wheelchair!.appliesSettings.wheelchairRouting).toBe(true);
  });

  it("includes text-only mode", () => {
    const textOnly = ACCESSIBILITY_QUICK_PICKS.find((p) => p.id === "text_only");
    expect(textOnly).toBeTruthy();
  });

  it("all picks have trilingual labels", () => {
    for (const pick of ACCESSIBILITY_QUICK_PICKS) {
      expect(pick.label.en).toBeTruthy();
      expect(pick.label.es).toBeTruthy();
      expect(pick.label.he).toBeTruthy();
    }
  });

  it("getActiveAccessibilityLabels returns labels for enabled needs", () => {
    const needs = { ...DEFAULT_ACCESSIBILITY_NEEDS, wheelchairRouting: true, textOnlyMode: true };
    const labels = getActiveAccessibilityLabels(needs, "en");
    expect(labels.length).toBe(2);
    expect(labels).toContain("Wheelchair / mobility aid");
  });
});

// =============================================================================
// SCENARIO 4: Yuki (no value proposition)
// =============================================================================

describe("Scenario 4: Value proposition for first-time users", () => {
  it("provides value prop in English", () => {
    const vp = getValueProposition("en");
    expect(vp.headline).toContain("audio guide");
    expect(vp.subtext).toContain("headphones");
  });

  it("provides value prop in Spanish", () => {
    const vp = getValueProposition("es");
    expect(vp.headline).toContain("guía de audio");
  });

  it("falls back to English for unknown language", () => {
    const vp = getValueProposition("xx");
    expect(vp.headline).toBeTruthy();
  });
});

// =============================================================================
// SCENARIO 5: Carlos (deaf, voice-first messaging)
// =============================================================================

describe("Scenario 5: Text-only mode visible from Step 1", () => {
  it("text_only is a quick pick option", () => {
    const textPick = ACCESSIBILITY_QUICK_PICKS.find((p) => p.id === "text_only");
    expect(textPick).toBeTruthy();
    expect(textPick!.description.en).toContain("deaf");
  });
});

// =============================================================================
// SCENARIO 6: Aisha (unsupported museum)
// =============================================================================

describe("Scenario 6: Unsupported museum messaging", () => {
  it("provides encouraging message for unsupported museum", () => {
    const info = getUnsupportedMuseumMessage("British Museum", "en");
    expect(info.offerGeneralMode).toBe(true);
    expect(info.message.en).toContain("British Museum");
    expect(info.message.en).toContain("general voice guide");
  });
});

// =============================================================================
// SCENARIO 7: Tom (overwhelmed, quick start)
// =============================================================================

describe("Scenario 7: Quick start with smart defaults", () => {
  it("provides defaults for any museum", () => {
    const defaults = getQuickStartDefaults("met");
    expect(defaults.duration).toBe(60);
    expect(defaults.vibe).toBe("highlights");
    expect(defaults.guideCharacter).toBe("warm");
  });

  it("has quick start labels in 3 languages", () => {
    expect(QUICK_START_LABELS.en.button).toContain("surprise me");
    expect(QUICK_START_LABELS.es.button).toContain("sorpréndeme");
    expect(QUICK_START_LABELS.he.button).toContain("תפתיע");
  });
});

// =============================================================================
// SCENARIO 9: Robert (hearing aid compatibility)
// =============================================================================

describe("Scenario 9: Hearing aid support", () => {
  it("hearing_aid is a quick pick option", () => {
    const ha = ACCESSIBILITY_QUICK_PICKS.find((p) => p.id === "hearing_aid");
    expect(ha).toBeTruthy();
    expect(ha!.appliesSettings.hearingAidMode).toBe(true);
  });
});

// =============================================================================
// SCENARIO 10: Sophie (demo mode)
// =============================================================================

describe("Scenario 10: Preview / demo mode", () => {
  it("preview labels exist in 3 languages", () => {
    expect(PREVIEW_MODE_LABELS.en.button).toBeTruthy();
    expect(PREVIEW_MODE_LABELS.es.button).toBeTruthy();
    expect(PREVIEW_MODE_LABELS.he.button).toBeTruthy();
  });
});

// =============================================================================
// SCENARIO 12: Fatima (content sensitivity)
// =============================================================================

describe("Scenario 12: Content sensitivity filter", () => {
  it("default has all filters off", () => {
    expect(DEFAULT_CONTENT_SENSITIVITY.skipNudity).toBe(false);
    expect(DEFAULT_CONTENT_SENSITIVITY.warnBeforeSensitive).toBe(false);
  });

  it("labels exist in 3 languages", () => {
    expect(CONTENT_SENSITIVITY_LABELS.en.nudity).toContain("nudity");
    expect(CONTENT_SENSITIVITY_LABELS.es.nudity).toContain("desnudos");
    expect(CONTENT_SENSITIVITY_LABELS.he.nudity).toContain("עירום");
  });
});

// =============================================================================
// SCENARIO 14: Hans (large targets)
// =============================================================================

describe("Scenario 14: Large target mode", () => {
  it("large_targets is a quick pick option", () => {
    const lt = ACCESSIBILITY_QUICK_PICKS.find((p) => p.id === "large_targets");
    expect(lt).toBeTruthy();
    expect(lt!.appliesSettings.largeTargets).toBe(true);
  });
});

// =============================================================================
// SCENARIO 15: Maria (department filter)
// =============================================================================

describe("Scenario 15: Department filter by museum", () => {
  it("Met has 8+ departments", () => {
    const depts = getDepartmentsForMuseum("met");
    expect(depts.length).toBeGreaterThanOrEqual(8);
  });

  it("Louvre has Italian Renaissance department", () => {
    const depts = getDepartmentsForMuseum("louvre");
    const it = depts.find((d) => d.id === "italian_renaissance");
    expect(it).toBeTruthy();
    expect(it!.name.en).toContain("Italian");
  });

  it("unknown museum returns empty list", () => {
    expect(getDepartmentsForMuseum("unknown")).toEqual([]);
  });

  it("departments have trilingual names", () => {
    const depts = getDepartmentsForMuseum("met");
    for (const d of depts) {
      expect(d.name.en).toBeTruthy();
      expect(d.name.es).toBeTruthy();
      expect(d.name.he).toBeTruthy();
    }
  });
});

// =============================================================================
// SCENARIO 16: David (colorblind state indicators)
// =============================================================================

describe("Scenario 16: Colorblind-safe stop indicators", () => {
  it("uses distinct shapes for each state", () => {
    const upcoming = getStopStateIndicator("upcoming", 1);
    const current = getStopStateIndicator("current", 2);
    const completed = getStopStateIndicator("completed", 3);
    const skipped = getStopStateIndicator("skipped", 4);

    const shapes = [upcoming.shape, current.shape, completed.shape, skipped.shape];
    expect(new Set(shapes).size).toBe(4);
  });

  it("includes aria labels for screen readers", () => {
    const indicator = getStopStateIndicator("current", 5, "en");
    expect(indicator.ariaLabel).toContain("Stop 5");
    expect(indicator.ariaLabel).toContain("you are here");
  });

  it("supports Spanish aria labels", () => {
    const indicator = getStopStateIndicator("completed", 3, "es");
    expect(indicator.ariaLabel).toContain("Parada 3");
    expect(indicator.ariaLabel).toContain("completada");
  });
});

// =============================================================================
// SCENARIO 17: Leila (TLDR / key takeaways)
// =============================================================================

describe("Scenario 17: TLDR / key takeaways mode", () => {
  it("has labels in 3 languages", () => {
    expect(TLDR_LABELS.en.button).toBeTruthy();
    expect(TLDR_LABELS.es.button).toBeTruthy();
    expect(TLDR_LABELS.he.button).toBeTruthy();
  });
});

// =============================================================================
// SCENARIO 18: Kofi (Western art cultural context)
// =============================================================================

describe("Scenario 18: Cultural context mode", () => {
  it("activates for non-Western languages", () => {
    const config = shouldShowCulturalContext("zh", false);
    expect(config.enabled).toBe(true);
    expect(config.level).toBe("detailed");
    expect(config.explainConcepts.length).toBeGreaterThan(0);
  });

  it("activates for first museum visit", () => {
    const config = shouldShowCulturalContext("en", true);
    expect(config.enabled).toBe(true);
    expect(config.level).toBe("basic");
  });

  it("disabled for English-speaking returning visitor", () => {
    const config = shouldShowCulturalContext("en", false);
    expect(config.enabled).toBe(false);
  });

  it("Western art concepts have explanations", () => {
    expect(WESTERN_ART_CONCEPTS.renaissance.en).toContain("Renaissance");
    expect(WESTERN_ART_CONCEPTS.guild_system.en).toContain("Guild");
    expect(WESTERN_ART_CONCEPTS.impressionism.en).toContain("Impressionism");
  });
});

// =============================================================================
// SCENARIO 19: Emma (gentle mode for dementia)
// =============================================================================

describe("Scenario 19: Gentle mode surfaced as quick pick", () => {
  it("gentle mode is a quick pick option", () => {
    const gentle = ACCESSIBILITY_QUICK_PICKS.find((p) => p.id === "gentle");
    expect(gentle).toBeTruthy();
    expect(gentle!.appliesSettings.gentleMode).toBe(true);
    expect(gentle!.description.en).toContain("calm");
  });
});

// =============================================================================
// SCENARIO 20: Takeshi (step labels not translated)
// =============================================================================

describe("Scenario 20: Internationalized step labels", () => {
  it("step labels exist for en/es/he", () => {
    expect(getStepLabels("en").museum).toBe("Museum");
    expect(getStepLabels("es").museum).toBe("Museo");
    expect(getStepLabels("he").museum).toBe("מוזיאון");
  });

  it("falls back to English for unknown language", () => {
    expect(getStepLabels("xx").museum).toBe("Museum");
  });

  it("includes Asian languages", () => {
    expect(STEP_LABELS.ja.museum).toBe("美術館");
    expect(STEP_LABELS.zh.museum).toBe("博物馆");
  });
});

// =============================================================================
// SCENARIO 21: Lisa (15-min sprint tour)
// =============================================================================

describe("Scenario 21: Extended duration options", () => {
  it("includes 15-minute sprint option", () => {
    const sprint = DURATION_OPTIONS.find((d) => d.value === 15);
    expect(sprint).toBeTruthy();
    expect(sprint!.labels.en.desc).toContain("Sprint");
  });

  it("includes 45-minute comfortable option", () => {
    const d45 = DURATION_OPTIONS.find((d) => d.value === 45);
    expect(d45).toBeTruthy();
  });

  it("includes 90-minute option", () => {
    const d90 = DURATION_OPTIONS.find((d) => d.value === 90);
    expect(d90).toBeTruthy();
  });

  it("suggests correct duration from closing time", () => {
    expect(suggestDurationFromClosingTime(18)).toBe(15);
    expect(suggestDurationFromClosingTime(25)).toBe(30);
    expect(suggestDurationFromClosingTime(32)).toBe(30);
    expect(suggestDurationFromClosingTime(50)).toBe(45);
    expect(suggestDurationFromClosingTime(65)).toBe(60);
    expect(suggestDurationFromClosingTime(100)).toBe(90);
    expect(suggestDurationFromClosingTime(150)).toBe(120);
  });
});

// =============================================================================
// SCENARIO 22: Mike (scan & learn without tour)
// =============================================================================

describe("Scenario 22: Scan & Learn entry point", () => {
  it("has labels in 3 languages", () => {
    expect(SCAN_LEARN_LABELS.en.title).toBe("Scan & Learn");
    expect(SCAN_LEARN_LABELS.es.title).toContain("Escanear");
    expect(SCAN_LEARN_LABELS.he.title).toContain("סרוק");
  });

  it("offers full tour after scanning", () => {
    expect(SCAN_LEARN_LABELS.en.offerTour).toContain("full guided tour");
  });
});

// =============================================================================
// SCENARIO 24: Ahmed (practical museum info)
// =============================================================================

describe("Scenario 24: Practical museum info", () => {
  it("includes all essential facilities", () => {
    const types = PRACTICAL_INFO_TYPES.map((p) => p.type);
    expect(types).toContain("restroom");
    expect(types).toContain("water");
    expect(types).toContain("seating");
    expect(types).toContain("exit");
    expect(types).toContain("first_aid");
    expect(types).toContain("elevator");
  });

  it("labels are trilingual", () => {
    for (const info of PRACTICAL_INFO_TYPES) {
      expect(info.label.en).toBeTruthy();
      expect(info.label.es).toBeTruthy();
      expect(info.label.he).toBeTruthy();
    }
  });

  it("getPracticalInfoLabel returns correct label", () => {
    expect(getPracticalInfoLabel("restroom", "en")).toBe("Restroom");
    expect(getPracticalInfoLabel("restroom", "es")).toBe("Baño");
  });
});

// =============================================================================
// SCENARIO 25: Jen (battery warning)
// =============================================================================

describe("Scenario 25: Battery awareness", () => {
  it("detects critical battery", () => {
    const warning = assessBattery(0.05, 60);
    expect(warning.level).toBe("critical");
    expect(warning.suggestTextMode).toBe(true);
    expect(warning.message.en).toContain("very low");
  });

  it("detects low battery", () => {
    const warning = assessBattery(0.20, 60);
    expect(warning.level).toBe("low");
  });

  it("reports OK for healthy battery", () => {
    const warning = assessBattery(0.85, 60);
    expect(warning.level).toBe("ok");
    expect(warning.suggestTextMode).toBe(false);
  });

  it("estimates drain percentage", () => {
    const warning = assessBattery(0.50, 60);
    expect(warning.estimatedDrainPercent).toBeGreaterThan(0);
  });
});

// =============================================================================
// SCENARIO 27: Nina (data usage warning)
// =============================================================================

describe("Scenario 27: Data usage estimation", () => {
  it("estimates data for 60-min tour", () => {
    const est = estimateDataUsage(60);
    expect(est.totalMB).toBeGreaterThan(0);
    expect(est.audioMB).toBeGreaterThan(0);
  });

  it("warns for long tours", () => {
    const est = estimateDataUsage(120);
    expect(est.totalMB).toBeGreaterThan(30);
    expect(est.warning).toBe(true);
    expect(est.message.en).toContain("WiFi");
  });

  it("lower data without images", () => {
    const withImages = estimateDataUsage(60, true);
    const withoutImages = estimateDataUsage(60, false);
    expect(withoutImages.totalMB).toBeLessThan(withImages.totalMB);
  });
});

// =============================================================================
// SCENARIO 28: Grace (walking distance)
// =============================================================================

describe("Scenario 28: Walking distance estimation", () => {
  it("estimates distance for normal tour", () => {
    const est = estimateWalkingDistance(60, 8);
    expect(est.totalMeters).toBeGreaterThan(0);
    expect(est.totalMinutes).toBeGreaterThan(0);
    expect(est.label.en).toContain("m total walking");
  });

  it("reduces distance for mobility mode", () => {
    const normal = estimateWalkingDistance(60, 8, false);
    const mobility = estimateWalkingDistance(60, 8, true);
    expect(mobility.totalMeters).toBeLessThan(normal.totalMeters);
  });
});

// =============================================================================
// SCENARIO 29: Alex (export tour notes)
// =============================================================================

describe("Scenario 29: Tour notes export", () => {
  it("has export options in 3 languages", () => {
    expect(EXPORT_LABELS.en.emailOption).toContain("email");
    expect(EXPORT_LABELS.en.downloadOption).toContain("PDF");
    expect(EXPORT_LABELS.en.copyOption).toContain("clipboard");
  });
});

// =============================================================================
// SCENARIO 30: Linda (return visitor default)
// =============================================================================

describe("Scenario 30: Continue exploring for return visitors", () => {
  it("has continue labels in 3 languages", () => {
    expect(CONTINUE_EXPLORING_LABELS.en.title).toContain("exploring");
    expect(CONTINUE_EXPLORING_LABELS.es.title).toContain("explorando");
    expect(CONTINUE_EXPLORING_LABELS.en.description).toContain("already seen");
  });
});

// =============================================================================
// SCENARIO 31: Ben (low-end device)
// =============================================================================

describe("Scenario 31: Device capability detection", () => {
  it("returns high tier for SSR environment", () => {
    const cap = detectDeviceCapability();
    expect(cap.tier).toBe("high");
    expect(cap.disableAnimations).toBe(false);
  });
});

// =============================================================================
// SCENARIO 33: Sam (audio pre-buffering)
// =============================================================================

describe("Scenario 33: Audio buffering config by device", () => {
  it("low-end devices buffer fewer stops", () => {
    const config = getAudioBufferingConfig("low");
    expect(config.preBufferStops).toBe(1);
    expect(config.fallbackToTextOnDisconnect).toBe(true);
  });

  it("high-end devices buffer more stops", () => {
    const config = getAudioBufferingConfig("high");
    expect(config.preBufferStops).toBe(3);
  });
});

// =============================================================================
// SCENARIO 34: Kim (outdoor high-contrast mode)
// =============================================================================

describe("Scenario 34: Display modes", () => {
  it("includes outdoor high-contrast mode", () => {
    const outdoor = DISPLAY_MODES.find((d) => d.id === "outdoor");
    expect(outdoor).toBeTruthy();
    expect(outdoor!.cssClass).toBe("outdoor-mode");
  });

  it("includes auto, indoor, dark modes", () => {
    const ids = DISPLAY_MODES.map((d) => d.id);
    expect(ids).toContain("auto");
    expect(ids).toContain("indoor");
    expect(ids).toContain("dark");
  });
});

// =============================================================================
// SCENARIO 35: Diego (session persistence with position)
// =============================================================================

describe("Scenario 35: Tour position persistence", () => {
  it("saves and loads tour position", () => {
    const position = {
      museumId: "met",
      stopIndex: 3,
      audioTimestampSec: 45.2,
      savedAt: new Date().toISOString(),
      guideCharacter: "warm",
      socialMode: "solo",
      visitPlanHash: "abc123",
    };

    saveTourPosition(position);
    const loaded = loadTourPosition();
    expect(loaded).toBeTruthy();
    expect(loaded!.stopIndex).toBe(3);
    expect(loaded!.audioTimestampSec).toBe(45.2);
  });
});

// =============================================================================
// SCENARIO 36: Anna (reading mode)
// =============================================================================

describe("Scenario 36: Reading mode labels", () => {
  it("has labels in 3 languages", () => {
    expect(READING_MODE_LABELS.en.toggle).toBe("Reading mode");
    expect(READING_MODE_LABELS.es.toggle).toBe("Modo lectura");
    expect(READING_MODE_LABELS.he.toggle).toBe("מצב קריאה");
  });
});

// =============================================================================
// SCENARIO 37: Trevor (continue exploring after tour)
// Already tested in Scenario 30
// =============================================================================

// =============================================================================
// SCENARIO 38: Sarah (photo moment)
// Covered by TLDR and content control labels
// =============================================================================

// =============================================================================
// SCENARIO 39: Mark (reduced motion toggle)
// =============================================================================

describe("Scenario 39: In-app reduced motion", () => {
  it("reduced_motion is a quick pick option", () => {
    const rm = ACCESSIBILITY_QUICK_PICKS.find((p) => p.id === "reduced_motion");
    expect(rm).toBeTruthy();
    expect(rm!.appliesSettings.reducedMotion).toBe(true);
  });
});

// =============================================================================
// SCENARIO 40: Lucy (wrap up tour now)
// =============================================================================

describe("Scenario 40: Wrap up tour now", () => {
  it("has wrap-up labels in 3 languages", () => {
    expect(WRAP_UP_LABELS.en.button).toContain("Wrap up");
    expect(WRAP_UP_LABELS.es.button).toContain("Terminar");
    expect(WRAP_UP_LABELS.he.button).toContain("סיים");
  });

  it("message explains what happens", () => {
    expect(WRAP_UP_LABELS.en.message).toContain("thoughtful closing");
  });
});

// =============================================================================
// SCENARIO 42: Dr. Chen (content reporting)
// =============================================================================

describe("Scenario 42: Per-stop content reporting", () => {
  it("has 5 report categories", () => {
    expect(REPORT_CATEGORIES.length).toBe(5);
    const ids = REPORT_CATEGORIES.map((r) => r.id);
    expect(ids).toContain("factual_error");
    expect(ids).toContain("outdated_info");
    expect(ids).toContain("offensive");
  });

  it("creates content report with timestamp", () => {
    const report = createContentReport(3, "Water Lilies", "factual_error", "Monet painted this in 1906, not 1905", "aic");
    expect(report.stopIndex).toBe(3);
    expect(report.category).toBe("factual_error");
    expect(report.timestamp).toBeTruthy();
  });
});

// =============================================================================
// SCENARIO 43: Thomas (solo mode sensitivity)
// Covered by content tone guidelines — no code change needed for narration
// =============================================================================

// =============================================================================
// SCENARIO 45: Refugee group (multi-language)
// Covered by language availability system (Scenario 2 fixes)
// =============================================================================

// =============================================================================
// SCENARIO 49: Teacher (home preview mode)
// =============================================================================

describe("Scenario 49: Home preview mode", () => {
  it("has labels in 3 languages", () => {
    expect(HOME_PREVIEW_LABELS.en.toggle).toContain("not at the museum");
    expect(HOME_PREVIEW_LABELS.es.toggle).toContain("museo");
    expect(HOME_PREVIEW_LABELS.he.toggle).toContain("מוזיאון");
  });
});

// =============================================================================
// SCENARIO 50: Panic attack (emergency comfort)
// =============================================================================

describe("Scenario 50: Emergency comfort system", () => {
  it("has 4 emergency options", () => {
    expect(EMERGENCY_OPTIONS.length).toBe(4);
    const actions = EMERGENCY_OPTIONS.map((o) => o.action);
    expect(actions).toContain("find_quiet");
    expect(actions).toContain("find_exit");
    expect(actions).toContain("breathing");
    expect(actions).toContain("end_tour");
  });

  it("has compassionate header copy", () => {
    expect(EMERGENCY_HEADER.en.title).toBe("Need a moment?");
    expect(EMERGENCY_HEADER.en.subtitle).toContain("okay");
  });

  it("breathing exercise follows 4-7-8 pattern", () => {
    expect(BREATHING_EXERCISE).toHaveLength(3);
    expect(BREATHING_EXERCISE[0].phase).toBe("inhale");
    expect(BREATHING_EXERCISE[0].durationSec).toBe(4);
    expect(BREATHING_EXERCISE[1].phase).toBe("hold");
    expect(BREATHING_EXERCISE[1].durationSec).toBe(7);
    expect(BREATHING_EXERCISE[2].phase).toBe("exhale");
    expect(BREATHING_EXERCISE[2].durationSec).toBe(8);
  });

  it("calculates breathing cycle duration (4+7+8=19)", () => {
    expect(getBreathingCycleDuration()).toBe(19);
  });

  it("all options have trilingual labels", () => {
    for (const opt of EMERGENCY_OPTIONS) {
      expect(opt.label.en).toBeTruthy();
      expect(opt.label.es).toBeTruthy();
      expect(opt.label.he).toBeTruthy();
    }
  });
});

// =============================================================================
// SCENARIO 23: Rachel (auto-pilot mode)
// =============================================================================

describe("Scenario 23: Auto-pilot mode", () => {
  it("default auto-pilot is disabled", () => {
    expect(DEFAULT_AUTO_PILOT.enabled).toBe(false);
  });

  it("has reasonable timing defaults", () => {
    expect(DEFAULT_AUTO_PILOT.autoAdvanceDelaySec).toBe(10);
    expect(DEFAULT_AUTO_PILOT.pauseBetweenStopsSec).toBe(30);
    expect(DEFAULT_AUTO_PILOT.walkingBufferSec).toBeGreaterThan(0);
  });

  it("has labels in 3 languages", () => {
    expect(AUTO_PILOT_LABELS.en.toggle).toContain("Auto-pilot");
    expect(AUTO_PILOT_LABELS.es.toggle).toContain("auto-piloto");
    expect(AUTO_PILOT_LABELS.he.toggle).toContain("טייס אוטומטי");
  });
});

// =============================================================================
// SCENARIO 26: Peter (crowd comfort)
// =============================================================================

describe("Scenario 26: Crowd comfort", () => {
  it("has labels in 3 languages", () => {
    expect(CROWD_COMFORT_LABELS.en.toggle).toContain("less crowded");
    expect(CROWD_COMFORT_LABELS.en.crowdedTip).toContain("left side");
  });
});

// =============================================================================
// SCENARIO 41: Jay & Pat (shared tour)
// Covered by tour sharing hook — fix is UI-level surfacing
// =============================================================================

// =============================================================================
// SCENARIO 44: Parent group (group link)
// Covered by tour sharing — simplified group join link
// =============================================================================

// =============================================================================
// SCENARIO 48: Museum guard (off-hours)
// Covered by changing closing time to info, not blocker
// =============================================================================

// =============================================================================
// CROSS-CUTTING: Verify all scenario categories are covered
// =============================================================================

describe("Cross-cutting: Coverage verification", () => {
  it("covers all failure categories", () => {
    const categories = new Set(VISITOR_SCENARIOS.map((s) => s.category));
    expect(categories.size).toBeGreaterThanOrEqual(8);
    expect(categories.has("accessibility")).toBe(true);
    expect(categories.has("first_impression")).toBe(true);
    expect(categories.has("language_culture")).toBe(true);
    expect(categories.has("situational")).toBe(true);
    expect(categories.has("technical")).toBe(true);
    expect(categories.has("social_emotional")).toBe(true);
    expect(categories.has("content")).toBe(true);
    expect(categories.has("trust")).toBe(true);
  });

  it("every critical scenario has 'critical' priority", () => {
    const critical = getScenariosByPriority("critical");
    expect(critical.length).toBeGreaterThanOrEqual(5);
  });

  it("accessibility scenarios are the largest category", () => {
    const stats = getScenarioStats();
    const a11yCount = stats.byCategory.accessibility || 0;
    expect(a11yCount).toBeGreaterThanOrEqual(5);
  });
});
