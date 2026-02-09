"use client";

/**
 * =============================================================================
 * DEVELOPER VOICE TESTING PAGE
 * =============================================================================
 *
 * Preview and compare TTS voices side by side.
 *
 * Features:
 * - Test all guide personalities (Professional, Storyteller, Warm, Energetic)
 * - Compare two voices simultaneously
 * - Test with custom text or museum narration samples
 * - View HF model quality metrics
 * - Toggle between ElevenLabs and Hugging Face providers
 *
 * Access: /dev/voice-test (development only)
 * =============================================================================
 */

import { useState, useRef, useCallback } from "react";

// =============================================================================
// TYPES
// =============================================================================

interface VoiceTestResult {
  personality: string;
  provider: string;
  audioUrl: string | null;
  durationSec: number;
  loading: boolean;
  error: string | null;
}

type GuidePersonality = "professional" | "storyteller" | "warm" | "enthusiastic";

// =============================================================================
// SAMPLE TEXTS
// =============================================================================

const SAMPLE_TEXTS: Record<string, { label: string; text: string }> = {
  welcome: {
    label: "Museum Welcome",
    text: "Welcome to the museum. I'll be your guide today, and I'm excited to share these wonderful artworks with you. We'll explore stories of power, beauty, and the human spirit.",
  },
  narration: {
    label: "Art Narration",
    text: "Look at this painting... Take a moment. Notice how the light falls across her face. The artist spent three years on this single work. Not because it was difficult to paint, but because he kept changing his mind about what her expression should convey.",
  },
  transition: {
    label: "Tour Transition",
    text: "We could turn left here toward the impressionists, but I think you'll get more from going right. There's a small room most people walk past — it has three paintings that will completely change how you see everything else today.",
  },
  closing: {
    label: "Tour Closing",
    text: "Think about where we started. We were standing at the entrance, not sure what to expect. And now, here at the end, you can see the whole arc. These works survived centuries. The hands that made them are gone, but something remains. Thank you for walking with me today.",
  },
  masterpiece: {
    label: "Masterpiece Approach",
    text: "... Take a breath. You're standing in front of the most reproduced image in human history. But no reproduction captures this — the sfumato, the way the colors bleed into each other like smoke. Five hundred years, and we still can't agree on what she's thinking. That's not a flaw — that's the whole point.",
  },
};

const PERSONALITIES: { id: GuidePersonality; label: string; emoji: string; description: string }[] = [
  { id: "professional", label: "Professional Docent", emoji: "🎓", description: "Calm, authoritative, educational" },
  { id: "storyteller", label: "Storyteller", emoji: "📖", description: "Expressive, dramatic, vivid" },
  { id: "warm", label: "Warm Companion", emoji: "🤗", description: "Friendly, conversational, intimate" },
  { id: "enthusiastic", label: "Energetic Guide", emoji: "⚡", description: "Upbeat, engaging, enthusiastic" },
];

// =============================================================================
// COMPONENT
// =============================================================================

export default function VoiceTestPage() {
  const [selectedText, setSelectedText] = useState("narration");
  const [customText, setCustomText] = useState("");
  const [preferHF, setPreferHF] = useState(false);
  const [results, setResults] = useState<Record<string, VoiceTestResult>>({});
  const [compareA, setCompareA] = useState<GuidePersonality>("warm");
  const [compareB, setCompareB] = useState<GuidePersonality>("storyteller");
  const [metrics, setMetrics] = useState<Record<string, unknown> | null>(null);
  const audioRefs = useRef<Record<string, HTMLAudioElement | null>>({});

  const textToUse = customText.trim() || SAMPLE_TEXTS[selectedText]?.text || "";

  // ── Synthesize a voice ──
  const synthesize = useCallback(async (personality: GuidePersonality) => {
    const key = `${personality}_${preferHF ? "hf" : "el"}`;
    setResults(prev => ({
      ...prev,
      [key]: { personality, provider: preferHF ? "huggingface" : "elevenlabs", audioUrl: null, durationSec: 0, loading: true, error: null },
    }));

    try {
      const response = await fetch("/api/voice/tts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: textToUse,
          language: "en",
          guideCharacter: personality,
          preferHuggingFace: preferHF,
          usePremium: true,
          useLongform: true,
          pacing: "normal",
        }),
      });

      const data = await response.json();

      if (data.success && data.audio) {
        // Convert base64 to audio URL
        const format = data.audioFormat || "wav";
        const mimeType = format === "mp3" ? "audio/mpeg" : format === "ogg" ? "audio/ogg" : "audio/wav";
        const audioBlob = new Blob(
          [Uint8Array.from(atob(data.audio), c => c.charCodeAt(0))],
          { type: mimeType }
        );
        const audioUrl = URL.createObjectURL(audioBlob);

        setResults(prev => ({
          ...prev,
          [key]: {
            personality,
            provider: data.ttsProvider || (preferHF ? "huggingface" : "elevenlabs"),
            audioUrl,
            durationSec: data.totalDurationSec || 0,
            loading: false,
            error: null,
          },
        }));
      } else {
        setResults(prev => ({
          ...prev,
          [key]: { personality, provider: preferHF ? "huggingface" : "elevenlabs", audioUrl: null, durationSec: 0, loading: false, error: data.error || "Synthesis failed" },
        }));
      }
    } catch (err) {
      setResults(prev => ({
        ...prev,
        [key]: { personality, provider: preferHF ? "huggingface" : "elevenlabs", audioUrl: null, durationSec: 0, loading: false, error: err instanceof Error ? err.message : "Network error" },
      }));
    }
  }, [textToUse, preferHF]);

  // ── Fetch quality metrics ──
  const fetchMetrics = useCallback(async () => {
    try {
      const response = await fetch("/api/voice/tts?language=en");
      const data = await response.json();
      setMetrics(data.qualityMetrics || {});
    } catch {
      setMetrics({ error: "Failed to fetch metrics" });
    }
  }, []);

  // ── Play audio ──
  const playAudio = useCallback((key: string) => {
    const result = results[key];
    if (!result?.audioUrl) return;

    // Stop all other audio
    Object.values(audioRefs.current).forEach(audio => {
      if (audio) {
        audio.pause();
        audio.currentTime = 0;
      }
    });

    if (!audioRefs.current[key]) {
      audioRefs.current[key] = new Audio(result.audioUrl);
    }
    audioRefs.current[key]!.play();
  }, [results]);

  const stopAll = useCallback(() => {
    Object.values(audioRefs.current).forEach(audio => {
      if (audio) {
        audio.pause();
        audio.currentTime = 0;
      }
    });
  }, []);

  const getKey = (p: GuidePersonality) => `${p}_${preferHF ? "hf" : "el"}`;

  return (
    <div className="min-h-screen bg-gray-950 text-gray-100 p-6">
      <div className="max-w-4xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-2xl font-bold text-white mb-2">Voice Testing Lab</h1>
          <p className="text-gray-400">Preview and compare TTS voices. Development use only.</p>
        </div>

        {/* Provider Toggle */}
        <div className="flex items-center gap-4 mb-6 p-4 bg-gray-900 rounded-lg">
          <span className="text-sm font-medium text-gray-300">Provider:</span>
          <button
            onClick={() => setPreferHF(false)}
            className={`px-4 py-2 rounded-md text-sm font-medium transition-colors ${
              !preferHF ? "bg-blue-600 text-white" : "bg-gray-800 text-gray-400 hover:bg-gray-700"
            }`}
          >
            ElevenLabs
          </button>
          <button
            onClick={() => setPreferHF(true)}
            className={`px-4 py-2 rounded-md text-sm font-medium transition-colors ${
              preferHF ? "bg-purple-600 text-white" : "bg-gray-800 text-gray-400 hover:bg-gray-700"
            }`}
          >
            Hugging Face (Open Source)
          </button>
          <button
            onClick={fetchMetrics}
            className="ml-auto px-3 py-2 rounded-md text-xs bg-gray-800 text-gray-400 hover:bg-gray-700"
          >
            View Metrics
          </button>
        </div>

        {/* Sample Text Selection */}
        <div className="mb-6">
          <label className="block text-sm font-medium text-gray-300 mb-2">Sample Text</label>
          <div className="flex flex-wrap gap-2 mb-3">
            {Object.entries(SAMPLE_TEXTS).map(([key, { label }]) => (
              <button
                key={key}
                onClick={() => { setSelectedText(key); setCustomText(""); }}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
                  selectedText === key && !customText
                    ? "bg-blue-600 text-white"
                    : "bg-gray-800 text-gray-400 hover:bg-gray-700"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          <textarea
            value={customText || SAMPLE_TEXTS[selectedText]?.text || ""}
            onChange={e => setCustomText(e.target.value)}
            rows={4}
            className="w-full p-3 bg-gray-900 border border-gray-700 rounded-lg text-sm text-gray-200 resize-none focus:border-blue-500 focus:outline-none"
            placeholder="Type custom text or select a sample above..."
          />
        </div>

        {/* Voice Personality Grid */}
        <div className="mb-8">
          <h2 className="text-lg font-semibold text-white mb-4">Test All Voices</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {PERSONALITIES.map(({ id, label, emoji, description }) => {
              const key = getKey(id);
              const result = results[key];
              return (
                <div key={id} className="p-4 bg-gray-900 rounded-lg border border-gray-800">
                  <div className="flex items-center justify-between mb-2">
                    <div>
                      <span className="text-lg mr-2">{emoji}</span>
                      <span className="font-medium text-white">{label}</span>
                    </div>
                    <div className="flex gap-2">
                      <button
                        onClick={() => synthesize(id)}
                        disabled={result?.loading}
                        className="px-3 py-1.5 bg-blue-600 text-white text-xs rounded-md hover:bg-blue-500 disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        {result?.loading ? "Generating..." : "Generate"}
                      </button>
                      {result?.audioUrl && (
                        <button
                          onClick={() => playAudio(key)}
                          className="px-3 py-1.5 bg-green-600 text-white text-xs rounded-md hover:bg-green-500"
                        >
                          Play
                        </button>
                      )}
                    </div>
                  </div>
                  <p className="text-xs text-gray-500 mb-2">{description}</p>
                  {result?.error && (
                    <p className="text-xs text-red-400 mt-1">{result.error}</p>
                  )}
                  {result?.audioUrl && (
                    <div className="mt-2 flex items-center gap-2">
                      <span className="text-xs text-green-400">Ready</span>
                      <span className="text-xs text-gray-500">{result.durationSec.toFixed(1)}s</span>
                      <span className="text-xs text-gray-600">via {result.provider}</span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Side-by-Side Comparison */}
        <div className="mb-8">
          <h2 className="text-lg font-semibold text-white mb-4">Compare Two Voices</h2>
          <div className="grid grid-cols-2 gap-4 mb-4">
            <div>
              <label className="block text-xs font-medium text-gray-400 mb-1">Voice A</label>
              <select
                value={compareA}
                onChange={e => setCompareA(e.target.value as GuidePersonality)}
                className="w-full p-2 bg-gray-900 border border-gray-700 rounded-md text-sm text-gray-200"
              >
                {PERSONALITIES.map(p => (
                  <option key={p.id} value={p.id}>{p.emoji} {p.label}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-400 mb-1">Voice B</label>
              <select
                value={compareB}
                onChange={e => setCompareB(e.target.value as GuidePersonality)}
                className="w-full p-2 bg-gray-900 border border-gray-700 rounded-md text-sm text-gray-200"
              >
                {PERSONALITIES.map(p => (
                  <option key={p.id} value={p.id}>{p.emoji} {p.label}</option>
                ))}
              </select>
            </div>
          </div>
          <div className="flex gap-4">
            <button
              onClick={async () => {
                await Promise.all([synthesize(compareA), synthesize(compareB)]);
              }}
              className="px-4 py-2 bg-purple-600 text-white text-sm rounded-md hover:bg-purple-500"
            >
              Generate Both
            </button>
            <button
              onClick={() => playAudio(getKey(compareA))}
              disabled={!results[getKey(compareA)]?.audioUrl}
              className="px-4 py-2 bg-blue-600 text-white text-sm rounded-md hover:bg-blue-500 disabled:opacity-50"
            >
              Play A
            </button>
            <button
              onClick={() => playAudio(getKey(compareB))}
              disabled={!results[getKey(compareB)]?.audioUrl}
              className="px-4 py-2 bg-green-600 text-white text-sm rounded-md hover:bg-green-500 disabled:opacity-50"
            >
              Play B
            </button>
            <button
              onClick={stopAll}
              className="px-4 py-2 bg-red-600 text-white text-sm rounded-md hover:bg-red-500"
            >
              Stop All
            </button>
          </div>
        </div>

        {/* Quality Metrics */}
        {metrics && (
          <div className="mb-8">
            <h2 className="text-lg font-semibold text-white mb-4">Hugging Face Quality Metrics</h2>
            <div className="bg-gray-900 rounded-lg p-4 overflow-x-auto">
              <pre className="text-xs text-gray-300 whitespace-pre-wrap">
                {JSON.stringify(metrics, null, 2)}
              </pre>
            </div>
          </div>
        )}

        {/* Footer */}
        <div className="text-center text-xs text-gray-600 mt-12">
          Voice Testing Lab — Development Only — Not for production use
        </div>
      </div>
    </div>
  );
}
