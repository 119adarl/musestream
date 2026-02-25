/**
 * Multi-Language TTS Voice Selection Tests
 *
 * Validates that every supported language has a valid voice configured
 * across all TTS providers, and that the humanity check works for
 * non-English languages.
 */

import { describe, it, expect } from "vitest";
import type { Language } from "@/lib/i18n/languages";
import { ALL_LANGUAGES, LANGUAGE_NAMES } from "@/lib/i18n/languages";
import {
  getVoiceForLanguage,
  getElevenLabsModelForLanguage,
  validateAllLanguageVoices,
  getLocaleForLanguage,
  ELEVENLABS_LANGUAGE_CONFIG,
  EDGE_LANGUAGE_CONFIG,
} from "@/lib/tts/voice-mapping";
import { DEFAULT_VOICE_PREFERENCES } from "@/lib/tts/types";
import { getPreviewTextForCharacter } from "@/lib/tts/guide-characters";
import { performHumanityCheck, getMarkersForLanguage } from "@/lib/tts/humanity-check";

const SUPPORTED: Language[] = ALL_LANGUAGES as Language[];

// =============================================================================
// VOICE SELECTION — every language returns a valid voice
// =============================================================================

describe("Multi-language voice selection", () => {
  it("validates all language voices pass (no missing)", () => {
    const result = validateAllLanguageVoices();
    expect(result.valid).toBe(true);
    expect(result.missing).toHaveLength(0);
  });

  describe.each(SUPPORTED)("Language: %s", (lang) => {
    it("has a valid ElevenLabs voice", () => {
      const config = ELEVENLABS_LANGUAGE_CONFIG[lang];
      expect(config).toBeDefined();
      expect(config.defaultVoice.voiceId).toBeTruthy();
      expect(config.defaultVoice.provider).toBe("elevenlabs");
    });

    it("has a valid Edge TTS voice", () => {
      const config = EDGE_LANGUAGE_CONFIG[lang];
      expect(config).toBeDefined();
      expect(config.defaultVoice.voiceId).toBeTruthy();
      expect(config.defaultVoice.provider).toBe("edge");
    });

    it("getVoiceForLanguage returns a voice for ElevenLabs", () => {
      const voice = getVoiceForLanguage(lang, "elevenlabs");
      expect(voice.voiceId).toBeTruthy();
      expect(voice.voiceName).toBeTruthy();
      expect(voice.locale).toMatch(/^[a-z]{2}/);
    });

    it("getVoiceForLanguage returns a voice for Edge", () => {
      const voice = getVoiceForLanguage(lang, "edge");
      expect(voice.voiceId).toBeTruthy();
      expect(voice.voiceName).toBeTruthy();
    });

    it("has a valid locale", () => {
      const locale = getLocaleForLanguage(lang);
      expect(locale).toBeTruthy();
      expect(locale).toContain("-");
    });

    it("has default voice preferences", () => {
      const prefs = DEFAULT_VOICE_PREFERENCES[lang];
      expect(prefs).toBeDefined();
      expect(prefs.personality).toBeTruthy();
      expect(prefs.gender).toBeTruthy();
    });
  });
});

// =============================================================================
// ELEVENLABS MODEL SELECTION
// =============================================================================

describe("ElevenLabs model selection", () => {
  it("uses turbo for English", () => {
    expect(getElevenLabsModelForLanguage("en")).toBe("eleven_turbo_v2_5");
  });

  it.each(["es", "he", "fr", "de", "zh", "ja", "ar"] as Language[])(
    "uses multilingual_v2 for %s",
    (lang) => {
      expect(getElevenLabsModelForLanguage(lang)).toBe("eleven_multilingual_v2");
    },
  );
});

// =============================================================================
// EDGE TTS VOICE IDS — specific voices per prompt requirements
// =============================================================================

describe("Edge TTS required voice IDs", () => {
  it("fr → fr-FR-DeniseNeural", () => {
    expect(EDGE_LANGUAGE_CONFIG.fr.defaultVoice.voiceId).toBe("fr-FR-DeniseNeural");
  });

  it("de → de-DE-KatjaNeural", () => {
    expect(EDGE_LANGUAGE_CONFIG.de.defaultVoice.voiceId).toBe("de-DE-KatjaNeural");
  });

  it("zh → zh-CN-XiaoxiaoNeural", () => {
    expect(EDGE_LANGUAGE_CONFIG.zh.defaultVoice.voiceId).toBe("zh-CN-XiaoxiaoNeural");
  });

  it("ja → ja-JP-NanamiNeural", () => {
    expect(EDGE_LANGUAGE_CONFIG.ja.defaultVoice.voiceId).toBe("ja-JP-NanamiNeural");
  });

  it("ar → ar-SA-ZariyahNeural", () => {
    expect(EDGE_LANGUAGE_CONFIG.ar.defaultVoice.voiceId).toBe("ar-SA-ZariyahNeural");
  });
});

// =============================================================================
// PREVIEW TEXT — every language has preview text for every character
// =============================================================================

describe("Preview text per language", () => {
  const characters = ["warm", "professional", "storyteller", "enthusiastic"] as const;

  for (const lang of SUPPORTED) {
    for (const char of characters) {
      it(`${char}/${lang} has non-empty preview text`, () => {
        const text = getPreviewTextForCharacter(char, lang);
        expect(text).toBeTruthy();
        expect(text.length).toBeGreaterThan(20);
      });
    }
  }
});

// =============================================================================
// HUMANITY CHECK — language-specific natural markers
// =============================================================================

describe("Humanity check for non-English languages", () => {
  it.each(["fr", "de", "es", "he", "zh", "ja", "ar"] as Language[])(
    "has language-specific markers for %s",
    (lang) => {
      const markers = getMarkersForLanguage(lang);
      expect(markers.conversational.length).toBeGreaterThan(0);
      expect(markers.emotional.length).toBeGreaterThan(0);
      expect(markers.uncertainty.length).toBeGreaterThan(0);
      expect(markers.directAddress.length).toBeGreaterThan(0);
      expect(markers.rhetorical.length).toBeGreaterThan(0);
    },
  );

  it("English falls back to default NATURAL_MARKERS", () => {
    const markers = getMarkersForLanguage("en");
    expect(markers.conversational).toContain("you know");
  });

  it("French text passes humanity check with French markers", () => {
    const frenchText =
      "Regardez cette composition magnifique. Peut-être que l'artiste voulait exprimer " +
      "quelque chose de profond. Voyez comment la lumière joue sur la surface ? " +
      "C'est fascinant... vraiment émouvant. Venez, approchons-nous.";
    const result = performHumanityCheck(frenchText, { language: "fr" });
    expect(result.checks.naturalMarkers.score).toBeGreaterThan(0);
  });

  it("Japanese text passes humanity check with Japanese markers", () => {
    const japaneseText =
      "ご覧ください、この素晴らしい作品を。実は、この画家はとても興味深い人物でした。" +
      "おそらく、この色使いには深い意味があるのでしょう。皆さん、想像してみてください。" +
      "美しいですね... 本当に印象的です。";
    const result = performHumanityCheck(japaneseText, { language: "ja" });
    expect(result.checks.naturalMarkers.score).toBeGreaterThan(0);
  });

  it("Arabic text passes humanity check with Arabic markers", () => {
    const arabicText =
      "انظروا إلى هذا العمل الرائع. في الواقع، ربما أراد الفنان التعبير عن شيء عميق. " +
      "لاحظوا كيف يلعب الضوء على السطح. إنه مذهل... حقاً مؤثر. تعالوا نقترب أكثر.";
    const result = performHumanityCheck(arabicText, { language: "ar" });
    expect(result.checks.naturalMarkers.score).toBeGreaterThan(0);
  });

  it("Chinese text passes humanity check with Chinese markers", () => {
    const chineseText =
      "你看这幅画的构图。其实，这位艺术家可能想表达一些深刻的东西。" +
      "注意看光线如何在表面上跳动。这真是美丽... 难以置信。来看，我们靠近一点。";
    const result = performHumanityCheck(chineseText, { language: "zh" });
    expect(result.checks.naturalMarkers.score).toBeGreaterThan(0);
  });
});

// =============================================================================
// GENDER SELECTION
// =============================================================================

describe("Voice gender selection", () => {
  it("returns female voice by default", () => {
    const voice = getVoiceForLanguage("fr", "edge");
    expect(voice.gender).toBe("female");
  });

  it("returns male voice when requested", () => {
    const voice = getVoiceForLanguage("fr", "edge", "male");
    expect(voice.gender).toBe("male");
  });

  it("falls back to default when requested gender not available", () => {
    const voice = getVoiceForLanguage("en", "edge", "neutral");
    expect(voice).toBeDefined();
    expect(voice.voiceId).toBeTruthy();
  });
});
