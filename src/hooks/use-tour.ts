"use client";

import { readStringField } from "./stop-fields";
import { useState, useCallback, useRef, useEffect } from "react";
import type { VisitPlan, VisitPlanStop, GenerateTourResponse, TTSResponse, TTSChunk } from "@/types/tour";
import { PACING_RATES, CHUNKING_CONFIG, type VoicePacing, type VoiceStyle } from "@/lib/voice-config";
import { getVisitorId } from "@/lib/visitor";
import { useI18n } from "@/lib/i18n/context";
import { extractPipelineFailure, formatPipelineError } from "@/lib/tour-pipeline";
import { pickPresenceIntro } from "@/lib/spoken-script";
import type { Language } from "@/lib/i18n/languages";
import { LANGUAGE_TTS_CODES } from "@/lib/i18n/languages";
import { 
  getEmotionalAdjustments, 
  generateEmotionalPrompt, 
  shouldOfferEmotionalPrompt, 
  type EmotionalState 
} from "@/lib/emotional-awareness";
import type { GuideCharacterType } from "@/lib/tts/types";
import type { TextOnlyReason } from "@/components/visit/text-only-status-banner";
import { cacheVisitPlan } from "@/lib/offline/tour-cache-manager";

// =============================================================================
// RESILIENT FETCH — production-grade with retry, circuit breaker, dedup
// =============================================================================
import { safeFetchJSON, type SafeFetchError } from "@/lib/client-fetch";
import { resilientFetchJSON } from "@/lib/network/resilient-fetch";

/**
 * =============================================================================
 * TTS PROVIDER POLICY
 * =============================================================================
 * 
 * APPROVED PROVIDERS: ElevenLabs, Google Cloud, Azure Neural, OpenAI
 * FORBIDDEN: Browser speechSynthesis, OS default voices
 * 
 * If no neural TTS available:
 *   - Show clear error in dev mode
 *   - Offer text-only mode
 *   - NEVER silently use browser TTS
 *
 * =============================================================================
 * FREE-ACCESS GUARANTEE
 * =============================================================================
 *
 * The tour MUST start and remain navigable regardless of:
 *   - Premium TTS availability (ElevenLabs key missing → text-only mode)
 *   - High-res image CDN status (fallback to low-res or no image)
 *   - Network quality (offline cache provides core content)
 *
 * Core content that is ALWAYS free:
 *   - Guide narration (plain text + SSML)
 *   - Navigation instructions
 *   - Engagement prompts and related stories
 *   - Story hooks and deeper layers
 *
 * Premium enhancements (gracefully hidden when unavailable):
 *   - Neural TTS voices (ElevenLabs)
 *   - High-res zoomable images
 *   - Audio downloads
 *   - Offline bundles
 *   - AR overlays
 *
 * Rule: NEVER block tour start, stop navigation, or hide narrative content
 * because a premium feature is unavailable.
 */

// Browser TTS is unconditionally forbidden in ALL environments.
// BLOCK_BROWSER_TTS / WARN_BROWSER_TTS constants removed — no longer needed.

/**
 * TTS Provider Information (for dev banner)
 */
export interface TTSProviderInfo {
  /**
   * Known provider ids, plus whatever id the TTS API reports
   * (e.g. "edge-neural"); `string & {}` keeps the literals for completion.
   */
  provider: "elevenlabs" | "google" | "azure" | "openai" | "browser" | "none" | (string & {});
  providerName: string;
  voiceId?: string;
  voiceName?: string;
  sampleRate?: number;
  /** Human-readable reason voice quality is degraded (null = optimal) */
  ttsDegradedReason?: string | null;
  format?: string;
  isNeural: boolean;
  isForbidden: boolean;
  isPremium: boolean;
  lastUsed?: Date;
}

/**
 * Extended TTS Response with audio support
 */
interface ExtendedTTSResponse extends TTSResponse {
  audio?: string;
  audioFormat?: "mp3" | "wav" | "ogg" | "pcm";
  isAudioUrl?: boolean;
  isPremiumVoice?: boolean;
  ttsProvider?: string;
}

export type TourState = "idle" | "generating" | "ready" | "speaking" | "paused" | "error";

interface UseTourOptions {
  /** Pre-loaded visit plan (from session storage) */
  initialPlan?: VisitPlan | null;
  /** Initial stop index (from session) */
  initialStopIndex?: number;
  /** Auto-start speaking on load */
  autoStart?: boolean;
  /** Session ID for updates */
  sessionId?: string | null;
  /** Callback when stop index changes (for session updates) */
  onStopIndexChange?: (index: number) => void;
  /** Current emotional state for adaptive behavior */
  emotionalState?: EmotionalState | null;
  /**
   * Live depth hint from the heartbeat/feedback system.
   * - "surface": visitor is rushing/skipping — trim narration
   * - "normal": standard narration
   * - "deep": visitor is lingering/asking questions — append deeper layer
   * This makes us adaptive in a way audio guides cannot be.
   */
  getDepthHint?: () => "surface" | "normal" | "deep";
}

interface ConversationMessage {
  role: "user" | "assistant";
  content: string;
  timestamp: string;
}

interface UseTourReturn {
  state: TourState;
  visitPlan: VisitPlan | null;
  currentStopIndex: number;
  currentStop: VisitPlanStop | null;
  error: string | null;
  pacing: VoicePacing;
  voiceStyle: VoiceStyle;
  currentChunkIndex: number;
  totalChunks: number;
  sessionId: string | null;
  /** Conversation history for Q&A context */
  conversationHistory: ConversationMessage[];
  /** Whether tour is currently interrupted by Q&A */
  isInterrupted: boolean;
  /** TTS provider info for dev mode banner */
  ttsProviderInfo: TTSProviderInfo | null;
  /** Rate limit info for UI display */
  rateLimitInfo: { isRateLimited: boolean; retryAfterSec: number; message: string; context: string };
  /** Structured reason why the tour is in text-only mode (null = audio working) */
  textOnlyReason: TextOnlyReason | null;
  /** Detail string from the TTS pipeline (e.g. ttsDegradedReason) */
  textOnlyDetail: string | null;
  /** True when the browser blocked audio autoplay (user gesture required) */
  autoplayBlocked: boolean;
  /** Retry audio playback after a user gesture unlocks the audio context */
  retryAutoplay: () => void;
  generateTour: (museumId: string, preferences?: { duration?: number; vibe?: string }) => Promise<string | null>;
  loadPlan: (plan: VisitPlan, stopIndex?: number) => void;
  nextStop: () => void;
  previousStop: () => void;
  togglePlayPause: () => void;
  speakCurrentStop: () => Promise<void>;
  speakText: (text: string) => Promise<void>;
  /** Interrupt current narration to answer a question */
  interruptForQuestion: (question: string) => Promise<void>;
  /** Resume tour after Q&A */
  resumeAfterQuestion: () => Promise<void>;
  setPacing: (pacing: VoicePacing) => void;
  setVoiceStyle: (style: VoiceStyle) => void;
  stopSpeaking: () => void;
  setStopIndex: (index: number) => void;
  /** Jump to a specific stop with auto-speak (used by location-aware progression) */
  jumpToStop: (index: number) => void;
}

export function useTour(options: UseTourOptions = {}): UseTourReturn {
  const { initialPlan, initialStopIndex = 0, autoStart = true, sessionId: initialSessionId, onStopIndexChange, emotionalState, getDepthHint } = options;
  const { language } = useI18n();

  const [state, setState] = useState<TourState>(initialPlan ? "ready" : "idle");
  const [visitPlan, setVisitPlan] = useState<VisitPlan | null>(initialPlan || null);
  const [currentStopIndex, setCurrentStopIndex] = useState(initialStopIndex);
  const [sessionId, setSessionId] = useState<string | null>(initialSessionId || null);
  const [error, setError] = useState<string | null>(null);
  const [pacing, setPacingState] = useState<VoicePacing>("normal");
  const [voiceStyle, setVoiceStyleState] = useState<VoiceStyle>("normal");
  const [currentChunkIndex, setCurrentChunkIndex] = useState(0);
  const [totalChunks, setTotalChunks] = useState(0);
  const [conversationHistory, setConversationHistory] = useState<ConversationMessage[]>([]);
  const [isInterrupted, setIsInterrupted] = useState(false);
  
  // Guide character for TTS voice selection (loaded from session storage)
  const [guideCharacter, setGuideCharacter] = useState<GuideCharacterType | null>(null);
  
  // TTS provider info for dev banner
  const [ttsProviderInfo, setTtsProviderInfo] = useState<TTSProviderInfo | null>(null);
  
  // Rate limit info — exposed to UI for warm messages + countdown
  const [rateLimitInfo, setRateLimitInfo] = useState<{ isRateLimited: boolean; retryAfterSec: number; message: string; context: string }>({
    isRateLimited: false, retryAfterSec: 0, message: "", context: "general",
  });

  // Autoplay recovery state — browsers block play() without user gesture
  const [autoplayBlocked, setAutoplayBlocked] = useState(false);
  const pendingAutoplayResolveRef = useRef<(() => void) | null>(null);
  const autoplayBlockedAtRef = useRef<number | null>(null);

  // Text-only reason tracking — explains WHY audio is absent
  const [textOnlyReason, setTextOnlyReason] = useState<TextOnlyReason | null>(null);
  const [textOnlyDetail, setTextOnlyDetail] = useState<string | null>(null);

  // Track replays per stop — a replay signals confusion. A human guide
  // would rephrase; an audio guide replays the same track.
  const replayCountRef = useRef<Record<number, number>>({});

  // Browser speechSynthesis ref removed — FORBIDDEN.  All audio goes through
  // the neural TTS pipeline and plays via the audioPlayerRef <audio> element.
  const audioPlayerRef = useRef<HTMLAudioElement | null>(null);
  const autoStartTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  /** Tracks pending navigation timeouts so they can be cancelled on rapid taps */
  const navigationTimeoutsRef = useRef<NodeJS.Timeout[]>([]);
  const chunkQueueRef = useRef<TTSChunk[]>([]);
  const isPlayingRef = useRef(false);
  const shouldContinueRef = useRef(true);
  const hasAutoStartedRef = useRef(false);
  // Store interrupted state for resuming
  const interruptedChunkIndexRef = useRef(0);
  const interruptedQueueRef = useRef<TTSChunk[]>([]);
  /** The stop index at the time of interruption — used to detect stale resume */
  const interruptedStopIndexRef = useRef(0);
  /** Stable ref to the real speakCurrentStop implementation — updated after useCallback defines it */
  const speakCurrentStopRef = useRef<() => Promise<void>>(async () => {});
  /**
   * Stable public entry point for narrating the current stop. Delegates to the
   * latest implementation through the ref, so callbacks that depend on it do
   * not need to be re-created every time the implementation changes.
   */
  const speakCurrentStop = useCallback(
    (): Promise<void> => speakCurrentStopRef.current(),
    [],
  );
  const lastEmotionalPromptTimeRef = useRef(0);
  // Premium TTS audio cache
  const premiumAudioRef = useRef<string | null>(null);
  const lastRequestIdRef = useRef<string | null>(null);

  const currentStop = visitPlan?.stops[currentStopIndex] ?? null;

  // Clean up on unmount — stop neural audio, clear timers
  useEffect(() => {
    return () => {
      if (autoStartTimeoutRef.current) {
        clearTimeout(autoStartTimeoutRef.current);
      }
      // Cancel any pending navigation timeouts
      for (const t of navigationTimeoutsRef.current) {
        clearTimeout(t);
      }
      navigationTimeoutsRef.current = [];
      shouldContinueRef.current = false;
      // Stop neural audio on unmount (e.g. visitor navigates away mid-narration)
      if (audioPlayerRef.current) {
        audioPlayerRef.current.pause();
        audioPlayerRef.current.currentTime = 0;
        audioPlayerRef.current.src = "";
      }
    };
  }, []);

  // Sync initialPlan into state when it arrives after first render
  // (e.g. loaded from sessionStorage/session in an async useEffect)
  useEffect(() => {
    if (initialPlan && !visitPlan) {
      console.log("[Tour] Late-arriving initialPlan detected, loading plan");
      setVisitPlan(initialPlan);
      setCurrentStopIndex(initialStopIndex);
      setState("ready");
      hasAutoStartedRef.current = false;
    }
  }, [initialPlan, initialStopIndex, visitPlan]);

  // ── PHONE LOCK / TAB SWITCH RECOVERY ───────────────────────────────────
  // When the phone locks or the browser tab becomes hidden, iOS and some
  // Android browsers pause the <audio> element. When the user returns,
  // the audio stays paused but the UI still shows "speaking." This effect
  // detects the mismatch and either resumes playback or updates the state.
  useEffect(() => {
    if (typeof document === "undefined") return;

    const handleVisibility = () => {
      if (document.visibilityState === "visible") {
        const audio = audioPlayerRef.current;
        if (audio && state === "speaking" && audio.paused && audio.src) {
          // Audio was paused by the OS — resume playback
          console.log("[Tour] Visibility restored — resuming paused audio");
          audio.play().catch((err) => {
            console.warn("[Tour] Failed to resume audio after visibility change:", err);
            // If resume fails (e.g. autoplay policy), update state to paused
            setState("paused");
          });
        }
      }
    };

    document.addEventListener("visibilitychange", handleVisibility);
    return () => document.removeEventListener("visibilitychange", handleVisibility);
  }, [state]);

  // Load guide character from session storage
  useEffect(() => {
    if (typeof window !== "undefined") {
      const storedCharacter = sessionStorage.getItem("guideCharacter");
      if (storedCharacter) {
        setGuideCharacter(storedCharacter as GuideCharacterType);
        console.log("[Tour] Loaded guide character:", storedCharacter);
      }
    }
  }, []);

  // =========================================================================
  // BROWSER VOICE SELECTION — FORBIDDEN
  // =========================================================================
  // getBestVoice / getBestBrowserVoice removed.  All voice output MUST go
  // through the neural TTS pipeline (ElevenLabs / approved provider).
  // If neural audio is unavailable, the tour falls back to text-only mode.
  // =========================================================================

  /**
   * Play audio from base64 data (for ElevenLabs/premium TTS)
   */
  const playAudioFromBase64 = useCallback((audioBase64: string, format: string = "mp3"): Promise<void> => {
    return new Promise((resolve, reject) => {
      try {
        // Create audio element if not exists
        if (!audioPlayerRef.current) {
          audioPlayerRef.current = new Audio();
        }

        const audio = audioPlayerRef.current;
        
        // Decode base64 → Uint8Array → Blob
        const byteCharacters = atob(audioBase64);
        const byteNumbers = new Uint8Array(byteCharacters.length);
        for (let i = 0; i < byteCharacters.length; i++) {
          byteNumbers[i] = byteCharacters.charCodeAt(i);
        }

        // Map format names to correct MIME types.
        // "mp3" → "audio/mpeg" (the IANA-registered type).
        // "audio/mp3" is non-standard and some browsers (Safari) reject it.
        const mimeMap: Record<string, string> = {
          mp3: "audio/mpeg",
          wav: "audio/wav",
          ogg: "audio/ogg",
          pcm: "audio/wav",
        };
        const mimeType = mimeMap[format] || `audio/${format}`;
        const blob = new Blob([byteNumbers], { type: mimeType });
        const audioUrl = URL.createObjectURL(blob);

        // Clean up previous URL
        if (audio.src && audio.src.startsWith("blob:")) {
          URL.revokeObjectURL(audio.src);
        }

        // Wire up event handlers BEFORE setting src to avoid race conditions
        audio.onended = () => {
          URL.revokeObjectURL(audioUrl);
          resolve();
        };

        audio.onerror = () => {
          URL.revokeObjectURL(audioUrl);
          // Decode/load errors are non-fatal — the tour continues in text-only
          // mode. This can happen with malformed MP3 data or unsupported codecs.
          console.warn(`[Audio] Decode failed (format: ${format}, mime: ${mimeType}) — continuing in text-only mode`);
          resolve();
        };

        audio.src = audioUrl;
        audio.load(); // Explicitly start loading the new source

        // Wait for enough data before playing
        const attemptPlay = () => {
          audio.play().catch((playErr) => {
            if (playErr.name === "NotAllowedError") {
              console.warn("[Audio] Autoplay blocked — showing recovery CTA");
              autoplayBlockedAtRef.current = Date.now();
              setAutoplayBlocked(true);
              pendingAutoplayResolveRef.current = resolve;
              return;
            }
            console.warn("[Audio] play() failed:", playErr.message, "— continuing in text-only mode");
            resolve();
          });
        };

        // If already ready, play immediately; otherwise wait
        if (audio.readyState >= 2) {
          attemptPlay();
        } else {
          audio.oncanplay = () => {
            audio.oncanplay = null;
            attemptPlay();
          };
          // Safety timeout: if canplay never fires within 10s, resolve anyway
          // to prevent the tour from hanging on a broken audio element
          setTimeout(() => {
            if (audio.readyState < 2) {
              console.warn("[Audio] canplay timeout (10s) — continuing in text-only mode");
              audio.oncanplay = null;
              URL.revokeObjectURL(audioUrl);
              resolve();
            }
          }, 10_000);
        }
      } catch (error) {
        reject(error);
      }
    });
  }, []);

  /**
   * Retry audio playback after autoplay was blocked.
   * Called explicitly by the recovery CTA or implicitly by the interaction listener.
   */
  const retryAutoplay = useCallback(() => {
    if (!autoplayBlocked) return;
    const audio = audioPlayerRef.current;
    if (!audio || !audio.src) {
      setAutoplayBlocked(false);
      pendingAutoplayResolveRef.current?.();
      pendingAutoplayResolveRef.current = null;
      return;
    }
    audio.play().then(() => {
      const blockedAt = autoplayBlockedAtRef.current;
      const recoveryMs = blockedAt ? Date.now() - blockedAt : 0;
      console.log(`[Audio] Autoplay recovered after ${recoveryMs}ms`);
      setAutoplayBlocked(false);
      autoplayBlockedAtRef.current = null;
      pendingAutoplayResolveRef.current = null;
    }).catch(() => {
      // Still blocked — user gesture might not have been sufficient
      console.warn("[Audio] Autoplay retry failed — CTA remains visible");
    });
  }, [autoplayBlocked]);

  // Auto-retry on first user interaction (click, touch, keydown)
  useEffect(() => {
    if (!autoplayBlocked) return;
    const handler = () => {
      retryAutoplay();
    };
    const opts = { once: true, passive: true } as const;
    window.addEventListener("click", handler, opts);
    window.addEventListener("touchstart", handler, opts);
    window.addEventListener("keydown", handler, opts);
    return () => {
      window.removeEventListener("click", handler);
      window.removeEventListener("touchstart", handler);
      window.removeEventListener("keydown", handler);
    };
  }, [autoplayBlocked, retryAutoplay]);

  /**
   * Stop audio playback
   */
  const stopAudioPlayback = useCallback(() => {
    if (audioPlayerRef.current) {
      audioPlayerRef.current.pause();
      audioPlayerRef.current.currentTime = 0;
      if (audioPlayerRef.current.src && audioPlayerRef.current.src.startsWith("blob:")) {
        URL.revokeObjectURL(audioPlayerRef.current.src);
      }
    }
  }, []);

  /**
   * Handle a contemplative pause (intentional silence)
   */
  const handleContemplativePause = useCallback((durationMs: number): Promise<void> => {
    return new Promise((resolve) => {
      // Show a visual indicator that this is intentional
      console.log(`[Contemplative Pause] ${durationMs}ms of intentional silence`);
      setTimeout(resolve, durationMs);
    });
  }, []);

  /**
   * Speak a single chunk of text
   * Handles [PAUSE:X] markers for contemplative pauses
   */
  const speakChunk = useCallback(async (text: string): Promise<void> => {
    // Check for pause markers and split accordingly
    const pausePattern = /\[PAUSE:(\d+)\]/g;
    let lastIndex = 0;
    let match;
    const segments: Array<{ type: "speech" | "pause"; content: string; durationMs?: number }> = [];
    
    while ((match = pausePattern.exec(text)) !== null) {
      // Add speech segment before pause
      if (match.index > lastIndex) {
        const speech = text.slice(lastIndex, match.index).trim();
        if (speech) {
          segments.push({ type: "speech", content: speech });
        }
      }
      
      // Add pause segment
      const seconds = parseInt(match[1], 10);
      segments.push({ type: "pause", content: "", durationMs: seconds * 1000 });
      
      lastIndex = match.index + match[0].length;
    }
    
    // Add remaining speech
    if (lastIndex < text.length) {
      const speech = text.slice(lastIndex).trim();
      if (speech) {
        segments.push({ type: "speech", content: speech });
      }
    }
    
    // If no segments (simple text), just speak it
    if (segments.length === 0) {
      segments.push({ type: "speech", content: text });
    }
    
    // Process each segment
    for (const segment of segments) {
      if (!shouldContinueRef.current) break;
      
      if (segment.type === "pause" && segment.durationMs) {
        await handleContemplativePause(segment.durationMs);
      } else if (segment.type === "speech" && segment.content) {
        await speakSingleUtterance(segment.content);
      }
    }
  }, [handleContemplativePause]);
  
  /**
   * Speak a single utterance — BROWSER TTS FORBIDDEN
   *
   * This function previously used window.speechSynthesis.  That is now
   * prohibited.  In the dev-only fallback path that calls this, we log a
   * warning and resolve immediately so the tour stays interactive in
   * text-only mode rather than silently using a robotic system voice.
   */
  const speakSingleUtterance = useCallback((_text: string): Promise<void> => {
    if (process.env.NODE_ENV === "development") {
      console.warn(
        "[TTS] Browser speechSynthesis is FORBIDDEN. " +
        "Chunk-based playback requires the neural TTS pipeline. " +
        "Resolving silently — tour continues in text-only mode.",
      );
    }
    return Promise.resolve();
  }, []);

  /**
   * Process the chunk queue sequentially with pauses
   * Handles ellipses as natural breathing pauses
   * @param startIndex - Index to start from (for resuming after interruption)
   */
  const processChunkQueue = useCallback(async (startIndex: number = 0) => {
    if (isPlayingRef.current && startIndex === 0) return;
    isPlayingRef.current = true;
    shouldContinueRef.current = true;

    const queue = chunkQueueRef.current;
    
    for (let i = startIndex; i < queue.length; i++) {
      if (!shouldContinueRef.current) break;

      setCurrentChunkIndex(i);
      
      try {
        const chunkText = queue[i].text;
        
        // Check if chunk ends with ellipses (natural pause)
        const hasEllipsisPause = chunkText.trim().endsWith("...");
        
        await speakChunk(chunkText);
        
        // Add pause: longer if ellipsis, standard inter-chunk pause otherwise
        // Adjust pause based on emotional state
        if (i < queue.length - 1 && shouldContinueRef.current) {
          let pauseMs = hasEllipsisPause 
            ? CHUNKING_CONFIG.interChunkPauseMs * 1.5 // Longer pause for ellipses
            : CHUNKING_CONFIG.interChunkPauseMs;
          
          // Apply emotional adjustment to pause duration
          if (emotionalState) {
            const adjustments = getEmotionalAdjustments(emotionalState);
            pauseMs = Math.floor(pauseMs * adjustments.pauseMultiplier);
          }
          
          await new Promise((resolve) => 
            setTimeout(resolve, pauseMs)
          );
        }
      } catch (err) {
        console.error("Chunk playback error:", err);
      }
    }

    isPlayingRef.current = false;
    
    if (shouldContinueRef.current) {
      setCurrentChunkIndex(0);
      setState("ready");
    }
  }, [speakChunk]);

  /**
   * Stop all speech and clear the queue
   */
  const stopSpeaking = useCallback(() => {
    shouldContinueRef.current = false;
    isPlayingRef.current = false;
    chunkQueueRef.current = [];
    setCurrentChunkIndex(0);
    setTotalChunks(0);
    setIsInterrupted(false);

    // Stop neural audio playback (browser TTS is forbidden and never started)
    stopAudioPlayback();

    setState("ready");
  }, [stopAudioPlayback]);

  /**
   * Speak text directly (for Q&A and auto-start)
   * Uses ElevenLabs for high-quality speech when available
   */
  const speakText = useCallback(async (text: string, customPacing?: string) => {
    // Stop any currently playing audio before starting new speech
    stopAudioPlayback();
    setState("speaking");

    try {
      const { data } = await resilientFetchJSON<ExtendedTTSResponse>("/api/voice/tts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text,
          language,
          voiceStyle,
          pacing: customPacing || pacing,
          usePremium: true,
          previousRequestId: lastRequestIdRef.current,
          // Include guide character for natural voice selection
          guideCharacter: guideCharacter || undefined,
        }),
        circuitKey: "musestream:tts",
      });

      if (!data.success) {
        throw new Error(data.error || "TTS failed");
      }

      // If we got premium audio (ElevenLabs), play it directly
      if (data.audio && data.audioFormat) {
        console.log("[Tour] ✓ Playing premium TTS audio (neural)");
        premiumAudioRef.current = data.audio;
        setTextOnlyReason(null);
        setTextOnlyDetail(null);
        
        // Update TTS provider info (for dev banner)
        setTtsProviderInfo({
          provider: "elevenlabs",
          providerName: "ElevenLabs Neural TTS",
          format: data.audioFormat,
          sampleRate: data.audioFormat === "mp3" ? 44100 : 22050,
          isNeural: true,
          isForbidden: false,
          isPremium: true,
          lastUsed: new Date(),
          ttsDegradedReason: data.ttsDegradedReason || null,
        });
        
        // Still set chunks for progress tracking
        chunkQueueRef.current = data.chunks;
        setTotalChunks(data.chunks.length);
        setCurrentChunkIndex(0);

        await playAudioFromBase64(data.audio, data.audioFormat);
        setState("ready");
        return;
      }

      // =========================================================================
      // BROWSER TTS IS UNCONDITIONALLY FORBIDDEN — ALL ENVIRONMENTS
      // =========================================================================
      // If neural audio was not returned, fall back to text-only mode.
      // Never fall back to browser speechSynthesis.

      const outageDetail = data.ttsDegradedReason || "All voice providers exhausted — text-only mode active";
      setTextOnlyReason("provider_outage");
      setTextOnlyDetail(outageDetail);

      setTtsProviderInfo({
        provider: "browser",
        providerName: "NONE — Text-only mode",
        isNeural: false,
        isForbidden: true,
        isPremium: false,
        lastUsed: new Date(),
        ttsDegradedReason: outageDetail,
      });

      console.warn(
        "[Tour] No neural TTS audio available — running in text-only mode. " +
        "To enable voice: add ELEVENLABS_API_KEY to your .env file.",
      );
      setState("ready");
    } catch (err) {
      const sfErr = err as SafeFetchError;
      if (sfErr.status === 429 && sfErr.retryAfterSec) {
        setRateLimitInfo({ isRateLimited: true, retryAfterSec: sfErr.retryAfterSec, message: sfErr.message, context: "tts" });
        setTimeout(() => setRateLimitInfo({ isRateLimited: false, retryAfterSec: 0, message: "", context: "general" }), sfErr.retryAfterSec * 1000);
        setTextOnlyReason("rate_limit");
        setTextOnlyDetail(sfErr.message);
      } else {
        setTextOnlyReason("network_error");
        setTextOnlyDetail(err instanceof Error ? err.message : "Unknown error");
      }
      console.warn("[Tour] TTS request failed — text-only mode:", err instanceof Error ? err.message : err);
      setState("ready");
    }
  }, [language, voiceStyle, pacing, guideCharacter, processChunkQueue, playAudioFromBase64, stopAudioPlayback]);

  /**
   * Interrupt current narration to answer a question
   */
  const interruptForQuestion = useCallback(async (question: string) => {
    // Stop neural audio (browser TTS is forbidden and never started)
    stopAudioPlayback();

    // Save current state for resuming — including stop index to detect stale resume
    interruptedChunkIndexRef.current = currentChunkIndex;
    interruptedQueueRef.current = [...chunkQueueRef.current];
    interruptedStopIndexRef.current = currentStopIndex;

    setIsInterrupted(true);
    setState("paused");
    shouldContinueRef.current = false;
    isPlayingRef.current = false;

    // Add user question to conversation history
    const userMessage: ConversationMessage = {
      role: "user",
      content: question,
      timestamp: new Date().toISOString(),
    };
    setConversationHistory((prev) => [...prev, userMessage]);

    try {
      // Build rich context about the current stop so the Q&A AI can
      // answer by building on what was just narrated (like a real guide).
      const currentNarration = currentStop?.narrative?.spokenNarration
        || currentStop?.shortSpokenText
        || [currentStop?.arrivalSpoken, currentStop?.lookAtSpoken, currentStop?.contextSpoken].filter(Boolean).join(" ")
        || "";

      // Get answer from Q&A API
      const { data } = await resilientFetchJSON<{ success: boolean; answer?: string; error?: string }>("/api/qa", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question,
          museumId: visitPlan?.museumId || "",
          visitPlanId: visitPlan?.id,
          currentStopId: currentStop?.id,
          currentStopTitle: currentStop?.title,
          currentNarration: currentNarration.substring(0, 2000), // Truncate for token efficiency
          conversationHistory: conversationHistory.map((m) => ({
            role: m.role,
            content: m.content,
          })),
          language,
        }),
        circuitKey: "musestream:qa",
      });

      if (!data.success || !data.answer) {
        throw new Error(data.error || "Failed to get answer");
      }

      // Add assistant answer to conversation history
      const assistantMessage: ConversationMessage = {
        role: "assistant",
        content: data.answer,
        timestamp: new Date().toISOString(),
      };
      setConversationHistory((prev) => [...prev, assistantMessage]);

      // Speak the answer
      await speakText(data.answer);
    } catch (err) {
      const sfErr = err as SafeFetchError;
      if (sfErr.status === 429 && sfErr.retryAfterSec) {
        setRateLimitInfo({ isRateLimited: true, retryAfterSec: sfErr.retryAfterSec, message: sfErr.message, context: "qa" });
        setTimeout(() => setRateLimitInfo({ isRateLimited: false, retryAfterSec: 0, message: "", context: "general" }), sfErr.retryAfterSec * 1000);
        // Show rate limit message as spoken feedback
        await speakText(sfErr.message);
      } else {
        console.error("Q&A error:", err);
        const errorMsg = language === "es"
          ? "Lo siento, no pude procesar tu pregunta. ¿Puedes repetirla?"
          : "Sorry, I couldn't process your question. Can you repeat it?";
        await speakText(errorMsg);
      }
    }
  }, [visitPlan, currentStop, conversationHistory, language, currentChunkIndex, speakText]);

  /**
   * Speak the current stop's text with chunking (embodied, spatial guide)
   * Plays: arrival -> lookAt -> context -> (transition on next)
   */
  const speakCurrentStopImpl = useCallback(async () => {
    if (!currentStop) return;

    // Stop any currently playing audio before starting new narration
    stopAudioPlayback();
    setState("speaking");

    // Track replay count for this stop
    const prevCount = replayCountRef.current[currentStopIndex] || 0;
    replayCountRef.current[currentStopIndex] = prevCount + 1;
    const isReplay = prevCount > 0;

    try {
      // Build the full embodied script sequence
      const segments: string[] = [];

      // ── Replay prefix — a human guide rephrases; an audio guide replays ──
      if (isReplay) {
        const replayIntros: Record<string, string[]> = {
          en: ["Let me put it another way.", "Here's the short version.", "Simply put —"],
          es: ["Déjame decirlo de otra forma.", "La versión corta.", "En pocas palabras —"],
          he: ["בוא ננסה מזווית אחרת.", "הגרסה הקצרה.", "בקיצור —"],
        };
        const pool = replayIntros[language as string] || replayIntros.en;
        segments.push(pool[prevCount % pool.length]);
      }

      // ── Choose the richest narration source ──
      // Priority: 
      //   1. narrative.spokenNarration (full composed script from scriptwriter)
      //   2. shortSpokenText (fallback, same content for two-stage tours)
      //   3. Individual fields (arrival + lookAt + context) as last resort
      //   4. Generated fallback
      const fullNarration = currentStop.narrative?.spokenNarration
        || currentStop.shortSpokenText
        || "";

      // ── Orientation text (first stop, first visit only) ──
      // The scriptwriter's full narration for stop 1 already includes
      // the orientation/opening content. Only prepend the separate
      // orientationText when there is NO full narration (individual
      // fields fallback), to avoid saying the introduction twice.
      //
      // CRITICAL: If this is a REPLAY (visitor navigated back to stop 1),
      // skip the orientation/welcome entirely. A human guide wouldn't
      // re-welcome someone who's been touring for 20 minutes.
      const hasFullNarration = fullNarration.trim().length > 0;
      if (currentStopIndex === 0 && visitPlan?.orientationText && !hasFullNarration && !isReplay) {
        segments.push(visitPlan.orientationText);
        segments.push("...");
      }
      const individualFields = [
        currentStop.arrivalSpoken,
        currentStop.lookAtSpoken,
        currentStop.contextSpoken,
      ].filter(Boolean).join(" ");

      // Prefer the full narration when it's substantially richer (2x+ words)
      // The scriptwriter's composed narration includes hook, arc, conflict,
      // vivid detail, reflection — far richer than individual fields.
      const fullWords = fullNarration.split(/\s+/).length;
      const individualWords = individualFields.split(/\s+/).length;

      if (fullNarration.trim() && fullWords > individualWords * 1.5) {
        // Full composed narration already has its own hook — no presence intro needed
        segments.push(fullNarration);

        // ── Adaptive depth: audio guides play one fixed track; we adapt ──
        const depthHint = getDepthHint?.() ?? "normal";
        const deeperLayer = readStringField(currentStop.narrative, "deeperLayerPlainText")
          || readStringField(currentStop, "deeperLayerPlainText");
        if (depthHint === "deep" && deeperLayer) {
          // Visitor is lingering / asking questions → give them more
          segments.push(deeperLayer);
        }
        // "surface" depth: the full narration already plays; trimming would
        // require re-generating. Instead, surface-mode visitors benefit from
        // faster pacing (handled by heartbeat → TTS rate) rather than
        // content removal.
      } else if (currentStop.contextSpoken) {
        // Individual fields need a warm-up presence intro
        const totalStops = visitPlan?.stops.length ?? 1;
        const presenceIntro = pickPresenceIntro(
          currentStopIndex,
          totalStops,
          language as Language,
        );
        segments.push(presenceIntro);
        if (currentStop.arrivalSpoken) segments.push(currentStop.arrivalSpoken);
        if (currentStop.lookAtSpoken) segments.push(currentStop.lookAtSpoken);
        segments.push(currentStop.contextSpoken);
      } else if (fullNarration.trim()) {
        segments.push(fullNarration);
      } else {
        // Fallback: a warm, observational invite — not a generic label.
        // A real guide without notes would still invite you to look.
        const fallbacks: Record<string, string[]> = {
          en: [
            `This is ${currentStop.title}. Let it sit with you for a moment before I say anything.`,
            `Here — ${currentStop.title}. Just look for a bit. See what catches your eye first.`,
            `${currentStop.title}. Take a breath and really look. What do you notice?`,
          ],
          es: [
            `Esto es ${currentStop.title}. Déjalo reposar un momento antes de que diga nada.`,
            `Aquí — ${currentStop.title}. Solo mira un momento. ¿Qué te llama la atención?`,
            `${currentStop.title}. Respira y observa. ¿Qué notas primero?`,
          ],
          he: [
            `זה ${currentStop.title}. תן לזה לשקוע רגע לפני שאני אומר משהו.`,
            `הנה — ${currentStop.title}. פשוט תסתכל. מה תופס את העין שלך?`,
            `${currentStop.title}. קח נשימה ותסתכל באמת. מה אתה שם לב אליו?`,
          ],
        };
        const pool = fallbacks[language as string] || fallbacks.en;
        segments.push(pool[currentStopIndex % pool.length]);
      }

      // Join segments with natural pauses.
      // A short ellipsis + period creates a ~0.7s breath pause in neural TTS,
      // which is the natural rhythm of a human guide arriving at a new piece.
      const fullText = segments.join("  ...  ");

      // NOTE: Emotional prompts are disabled until real behavioral signals
      // are wired in. The hardcoded defaults produced false prompts that
      // interrupted the scriptwriter's carefully composed narration flow.
      // TODO: Re-enable when useHeartbeat provides actual EmotionalSignals.

      // Derive narrative phase from stop position for expressive voice modulation.
      // This matches getPhaseVoiceModulation: orientation → rising → climax → reflection
      const totalStops = visitPlan?.stops.length ?? 1;
      const progress = currentStopIndex / Math.max(1, totalStops - 1);
      const narrativePhase: "orientation" | "rising" | "climax" | "reflection" =
        currentStopIndex === 0 ? "orientation"
        : progress < 0.4 ? "rising"
        : progress < 0.75 ? "climax"
        : "reflection";

      // Call TTS API — request premium neural audio (ElevenLabs)
      const { data } = await resilientFetchJSON<ExtendedTTSResponse>("/api/voice/tts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: fullText,
          language,
          voiceStyle,
          pacing,
          stopId: currentStop.id,
          usePremium: true,
          previousRequestId: lastRequestIdRef.current,
          guideCharacter: guideCharacter || undefined,
          narrativePhase,
        }),
        circuitKey: "musestream:tts",
      });

      if (!data.success) {
        throw new Error(data.error || "TTS failed");
      }

      // Set up chunk queue (for progress tracking even with premium audio)
      chunkQueueRef.current = data.chunks;
      setTotalChunks(data.chunks.length);
      setCurrentChunkIndex(0);

      // If we got neural audio (ElevenLabs or Edge TTS), play it directly
      if (data.audio && data.audioFormat) {
        const providerName = data.ttsProvider === "edge-neural"
          ? "Edge Neural TTS"
          : "ElevenLabs Neural TTS";
        console.log(`[Tour] ✓ Playing ${providerName} audio for stop narration`);
        premiumAudioRef.current = data.audio;
        setTextOnlyReason(null);
        setTextOnlyDetail(null);

        setTtsProviderInfo({
          provider: data.ttsProvider || "elevenlabs",
          providerName,
          format: data.audioFormat,
          sampleRate: data.audioFormat === "mp3" ? 44100 : 22050,
          isNeural: true,
          isForbidden: false,
          isPremium: true,
          lastUsed: new Date(),
          ttsDegradedReason: data.ttsDegradedReason || null,
        });

        await playAudioFromBase64(data.audio, data.audioFormat);
        setState("ready");

        // ── Prefetch next stop's TTS (fire-and-forget) ──────────────
        // Warm the TTS cache while the visitor is still at this stop.
        // This eliminates the 3-5s delay when advancing on slow WiFi.
        const nextIdx = currentStopIndex + 1;
        const nextStopForPrefetch = visitPlan?.stops[nextIdx];
        if (nextStopForPrefetch) {
          const nextText =
            nextStopForPrefetch.narrative?.spokenNarration
            || nextStopForPrefetch.shortSpokenText
            || "";
          if (nextText.trim()) {
            fetch("/api/voice/tts", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                text: nextText.substring(0, 3000),
                language,
                voiceStyle,
                pacing,
                stopId: nextStopForPrefetch.id,
                usePremium: true,
                guideCharacter: guideCharacter || undefined,
              }),
            }).catch(() => { /* prefetch failure is fine */ });
          }
        }

        return;
      }

      // No premium audio returned — text-only mode
      const stopOutageDetail = data.ttsDegradedReason || "All voice providers exhausted — text-only mode active";
      setTextOnlyReason("provider_outage");
      setTextOnlyDetail(stopOutageDetail);

      console.warn(
        "[Tour] No neural TTS audio for stop narration — text-only mode. " +
        "To enable voice: add ELEVENLABS_API_KEY to your .env file.",
      );
      setTtsProviderInfo({
        provider: "browser",
        providerName: "NONE — Text-only mode",
        isNeural: false,
        isForbidden: true,
        isPremium: false,
        lastUsed: new Date(),
        ttsDegradedReason: stopOutageDetail,
      });
      setState("ready");
    } catch (err) {
      // FREE-ACCESS GUARANTEE: TTS failure never blocks the tour.
      // The visitor still has full access to text transcripts, navigation,
      // and all interactive prompts. Audio is an enhancement, not a gate.
      const sfErr = err as SafeFetchError;
      if (sfErr.status === 429 && sfErr.retryAfterSec) {
        setRateLimitInfo({ isRateLimited: true, retryAfterSec: sfErr.retryAfterSec, message: sfErr.message, context: "tts" });
        setTimeout(() => setRateLimitInfo({ isRateLimited: false, retryAfterSec: 0, message: "", context: "general" }), sfErr.retryAfterSec * 1000);
        setTextOnlyReason("rate_limit");
        setTextOnlyDetail(sfErr.message);
      } else {
        setTextOnlyReason("network_error");
        setTextOnlyDetail(err instanceof Error ? err.message : "Unknown error");
      }
      console.error("[Tour] TTS error (tour remains accessible via text):", err);
      setState("ready");
    }
  }, [currentStop, visitPlan, currentStopIndex, language, voiceStyle, pacing, guideCharacter, speakText, playAudioFromBase64, stopAudioPlayback]);

  // Keep the stable ref in sync so all callers get the latest implementation
  speakCurrentStopRef.current = speakCurrentStopImpl;

  /**
   * Resume tour after Q&A with smooth transition.
   *
   * SAFETY: If the visitor navigated to a different stop during the Q&A
   * (via nextStop, previousStop, or jumpToStop), the interrupted chunk
   * queue is STALE and must be discarded. In that case we restart the
   * current stop from the beginning instead of playing the wrong audio.
   */
  const resumeAfterQuestion = useCallback(async () => {
    setIsInterrupted(false);

    const stopTitle = currentStop?.title || "";
    const stopChanged = interruptedStopIndexRef.current !== currentStopIndex;

    if (stopChanged) {
      // The visitor moved to a different stop during Q&A.
      // Discard stale queue and restart the CURRENT stop.
      console.log(`[Tour] Resume: stop changed (was ${interruptedStopIndexRef.current}, now ${currentStopIndex}) — restarting current stop`);
      interruptedQueueRef.current = [];
      interruptedChunkIndexRef.current = 0;

      const MOVED_PHRASES: Record<string, string[]> = {
        en: [
          `Good question. We've moved on — let me catch you up on ${stopTitle}.`,
          `Right. We're at ${stopTitle} now. Let me start here.`,
        ],
        es: [
          `Buena pregunta. Hemos avanzado — déjame ponerte al día con ${stopTitle}.`,
          `Bien. Estamos en ${stopTitle} ahora. Empecemos aquí.`,
        ],
        he: [
          `שאלה טובה. התקדמנו — בוא אעדכן אותך על ${stopTitle}.`,
          `בסדר. אנחנו ב${stopTitle} עכשיו. נתחיל מכאן.`,
        ],
      };
      const phrases = MOVED_PHRASES[language as string] || MOVED_PHRASES.en;
      const movedPhrase = phrases[Math.floor(Math.random() * phrases.length)];

      try {
        await speakText(movedPhrase);
        await new Promise((resolve) => setTimeout(resolve, 500));
      } catch (err) {
        console.warn("Moved phrase TTS failed:", err);
      }

      // Restart the current stop from scratch
      speakCurrentStopRef.current();
      return;
    }

    // Same stop — resume from where we left off
    const RETURN_PHRASES: Record<string, string[]> = {
      en: [
        `Good question. Now, back to ${stopTitle}…`,
        `Right. So, about ${stopTitle}…`,
        `Glad you asked. Anyway — ${stopTitle}…`,
        `Now, where were we with ${stopTitle}…`,
      ],
      es: [
        `Buena pregunta. Volvamos a ${stopTitle}…`,
        `Me alegra que preguntes. Bien, sobre ${stopTitle}…`,
        `Bien. Volvamos a ${stopTitle}…`,
      ],
      he: [
        `שאלה טובה. חזרה ל${stopTitle}…`,
        `שמח ששאלת. אז, לגבי ${stopTitle}…`,
        `בסדר. בוא נחזור ל${stopTitle}…`,
      ],
    };
    const phrases = RETURN_PHRASES[language as string] || RETURN_PHRASES.en;
    const returnPhrase = phrases[Math.floor(Math.random() * phrases.length)];

    try {
      await speakText(returnPhrase);
      await new Promise((resolve) => setTimeout(resolve, 500));
    } catch (err) {
      console.warn("Return phrase TTS failed:", err);
    }

    // Resume from where we left off
    if (interruptedQueueRef.current.length > 0 && interruptedChunkIndexRef.current < interruptedQueueRef.current.length) {
      chunkQueueRef.current = interruptedQueueRef.current;
      setTotalChunks(interruptedQueueRef.current.length);
      setState("speaking");
      
      // Resume from the interrupted chunk
      await processChunkQueue(interruptedChunkIndexRef.current);
    } else {
      // If we can't resume, just set state to ready (user can manually restart)
      setState("ready");
    }
  }, [language, speakText, processChunkQueue, currentStop, currentStopIndex]);

  /**
   * Auto-start speaking when plan is loaded (embodied arrival)
   * Uses the neural TTS pipeline (via speakCurrentStop → /api/voice/tts).
   * Browser speechSynthesis gesture check removed — neural audio plays via
   * <audio> element which has the same autoplay restrictions but does not
   * rely on the forbidden Web Speech API.
   */
  useEffect(() => {
    if (visitPlan && autoStart && !hasAutoStartedRef.current && state === "ready") {
      hasAutoStartedRef.current = true;

      try {
        // Auto-start voice within 500 ms (requirement from AGENTS.md)
        autoStartTimeoutRef.current = setTimeout(() => {
          if (visitPlan.stops.length > 0) {
            speakCurrentStop().catch((err) => {
              console.log("[Tour] Auto-start blocked, waiting for user gesture:", err.message);
              setState("ready");
              hasAutoStartedRef.current = false;
            });
          }
        }, 500);
      } catch (err) {
        console.log("[Tour] Auto-start not available, waiting for user gesture");
        hasAutoStartedRef.current = false;
      }
    }
  }, [visitPlan, autoStart, state, speakCurrentStop]);

  /**
   * Load a pre-generated visit plan
   */
  const loadPlan = useCallback((plan: VisitPlan, stopIndex = 0) => {
    setVisitPlan(plan);
    setCurrentStopIndex(stopIndex);
    setState("ready");
    hasAutoStartedRef.current = false; // Reset for new plan
  }, []);

  /**
   * Generate a tour for a museum
   */
  const generateTour = useCallback(async (
    museumId: string, 
    preferences?: { duration?: number; vibe?: string }
  ): Promise<string | null> => {
    setState("generating");
    setError(null);

    try {
      const visitorId = getVisitorId();
      
      const { data } = await resilientFetchJSON<GenerateTourResponse>("/api/tour/generate", {
        method: "POST",
        headers: { 
          "Content-Type": "application/json",
          "x-visitor-id": visitorId,
        },
        body: JSON.stringify({ museumId, preferences }),
        circuitKey: "musestream:generate",
        maxRetries: 2, // generate is expensive — fewer retries
      });

      if (!data.success || !data.visitPlan) {
        // Extract structured pipeline failure if the server returned one
        const pf = extractPipelineFailure(data as unknown as Record<string, unknown>);
        if (pf) {
          throw new Error(formatPipelineError(pf));
        }
        throw new Error(
          (data as { error?: string }).error ||
          "Tour generation did not produce a valid plan.",
        );
      }

      // FREE-ACCESS GUARANTEE: Log access policy. The tour starts
      // regardless of premium availability — premium features are
      // enhancements that are gracefully hidden when unavailable.
      const policy = data.visitPlan.accessPolicy;
      if (policy) {
        console.log(`[Tour] Access policy: ${policy.accessSummary}`);
        console.log(`[Tour]   Free features: ${policy.freeFeatures.join(", ")}`);
        console.log(`[Tour]   Premium available: ${policy.premiumAvailable}`);
      }

      loadPlan(data.visitPlan);

      // ── Cache tour for offline use (runs in background) ──────────────
      // The tour starts playing immediately; caching happens in parallel.
      cacheVisitPlan(data.visitPlan).catch((err) =>
        console.warn("[Tour] Background cache failed:", err)
      );

      // Also push the VisitPlan JSON into the Service Worker's cache
      // so /api/tour/{id} resolves from SW cache when offline.
      if (navigator.serviceWorker?.controller) {
        navigator.serviceWorker.controller.postMessage({
          type: "CACHE_VISIT_PLAN",
          tourId: data.visitPlan.id,
          visitPlanJson: JSON.stringify({
            success: true,
            visitPlan: data.visitPlan,
          }),
        });
      }
      
      if (data.sessionId) {
        setSessionId(data.sessionId);
      }
      
      return data.sessionId || null;
    } catch (err) {
      const sfErr = err as SafeFetchError;
      if (sfErr.status === 429 && sfErr.retryAfterSec) {
        setRateLimitInfo({ isRateLimited: true, retryAfterSec: sfErr.retryAfterSec, message: sfErr.message, context: "tour-gen" });
        setTimeout(() => setRateLimitInfo({ isRateLimited: false, retryAfterSec: 0, message: "", context: "general" }), sfErr.retryAfterSec * 1000);
      }
      const message = err instanceof Error
        ? err.message
        : "An unexpected error occurred during tour generation.";
      setError(message);
      setState("error");
      return null;
    }
  }, [loadPlan]);

  /**
   * Set stop index directly (no auto-speak)
   */
  const setStopIndex = useCallback((index: number) => {
    if (!visitPlan) return;
    if (index < 0 || index >= visitPlan.stops.length) return;
    
    setCurrentStopIndex(index);
    onStopIndexChange?.(index);
  }, [visitPlan, onStopIndexChange]);

  /**
   * Cancel all pending navigation timeouts. Must be called before starting
   * any new navigation to prevent orphaned callbacks from rapid taps.
   */
  const cancelPendingNavigation = useCallback(() => {
    for (const t of navigationTimeoutsRef.current) {
      clearTimeout(t);
    }
    navigationTimeoutsRef.current = [];
  }, []);

  /**
   * Track a navigation timeout so it can be cancelled.
   */
  const trackTimeout = useCallback((cb: () => void, ms: number): NodeJS.Timeout => {
    const t = setTimeout(() => {
      // Remove from tracking after it fires
      navigationTimeoutsRef.current = navigationTimeoutsRef.current.filter(x => x !== t);
      cb();
    }, ms);
    navigationTimeoutsRef.current.push(t);
    return t;
  }, []);

  /**
   * Jump to a specific stop with auto-speak.
   *
   * Used by location-aware progression when the visitor physically moves
   * to a different stop. Stops current narration, advances, and begins
   * the new stop's narration after a brief pause.
   *
   * RULE: Never interrupts mid-sentence — the caller (useLocationAwareTour)
   * is responsible for scheduling the jump when the tour is in a safe state.
   */
  const jumpToStop = useCallback((index: number) => {
    if (!visitPlan) return;
    if (index < 0 || index >= visitPlan.stops.length) return;
    if (index === currentStopIndex) return;

    const stopsSkipped = Math.abs(index - currentStopIndex);
    const isBackward = index < currentStopIndex;
    const targetTitle = visitPlan.stops[index]?.title || "";
    const targetSection = visitPlan.stops[index]?.sectionHint || "";
    const currentSection = visitPlan.stops[currentStopIndex]?.sectionHint || "";

    console.log(`[Tour] Location-aware jump → stop ${index + 1} (skipped ${stopsSkipped}, ${isBackward ? "backward" : "forward"})`);

    cancelPendingNavigation();
    stopSpeaking();

    // Build a spatial reorientation phrase that acknowledges the jump
    let jumpPhrase = "";
    if (stopsSkipped > 1) {
      // Significant jump — acknowledge it
      const JUMP_PHRASES: Record<string, { back: string[]; forward: string[] }> = {
        en: {
          back: [
            `We're heading back to ${targetTitle}. A few stops back.`,
            `Let's jump back to ${targetTitle}. I'll catch you up.`,
          ],
          forward: [
            `We're skipping ahead to ${targetTitle}. Walk with me.`,
            `Let's jump forward to ${targetTitle}. I'll fill you in.`,
          ],
        },
        es: {
          back: [
            `Volvemos a ${targetTitle}. Unas paradas atrás.`,
            `Saltemos de vuelta a ${targetTitle}. Te pongo al día.`,
          ],
          forward: [
            `Avanzamos a ${targetTitle}. Camina conmigo.`,
            `Saltemos adelante a ${targetTitle}. Te cuento por el camino.`,
          ],
        },
        he: {
          back: [
            `אנחנו חוזרים ל${targetTitle}. כמה תחנות אחורה.`,
            `בואו נקפוץ חזרה ל${targetTitle}. אני אעדכן אותך.`,
          ],
          forward: [
            `אנחנו מדלגים קדימה ל${targetTitle}. לך איתי.`,
            `בואו נקפוץ קדימה ל${targetTitle}. אני אספר לך בדרך.`,
          ],
        },
      };
      const pool = JUMP_PHRASES[language as string] || JUMP_PHRASES.en;
      const phrases = isBackward ? pool.back : pool.forward;
      jumpPhrase = phrases[Math.floor(Math.random() * phrases.length)];

      // Detect floor change from section hints (e.g. "Egyptian Art • 1st Floor" → "Modern • 2nd Floor")
      const floorPattern = /(\d+)(?:st|nd|rd|th)?\s*(?:floor|level|piso|קומה)/i;
      const fromFloorMatch = currentSection.match(floorPattern);
      const toFloorMatch = targetSection.match(floorPattern);
      if (fromFloorMatch && toFloorMatch && fromFloorMatch[1] !== toFloorMatch[1]) {
        const floorDir = parseInt(toFloorMatch[1]) > parseInt(fromFloorMatch[1]) ? "up" : "down";
        const FLOOR_PHRASES: Record<string, Record<string, string>> = {
          en: { up: "We're heading upstairs.", down: "We're going down a level." },
          es: { up: "Subimos de piso.", down: "Bajamos un piso." },
          he: { up: "אנחנו עולים קומה.", down: "אנחנו יורדים קומה." },
        };
        const fp = FLOOR_PHRASES[language as string] || FLOOR_PHRASES.en;
        jumpPhrase += ` ${fp[floorDir]}`;
      }
    }

    if (jumpPhrase) {
      speakText(jumpPhrase).then(() => {
        setTimeout(() => {
          setCurrentStopIndex(index);
          onStopIndexChange?.(index);
          setTimeout(() => {
            speakCurrentStop();
          }, 500);
        }, 600);
      }).catch(() => {
        // TTS failed — still navigate in text-only mode
        setCurrentStopIndex(index);
        onStopIndexChange?.(index);
        setTimeout(() => {
          speakCurrentStop();
        }, 500);
      });
    } else {
      // Adjacent jump (1 stop) — just navigate
      setCurrentStopIndex(index);
      onStopIndexChange?.(index);
      setTimeout(() => {
        speakCurrentStop();
      }, 600);
    }
  }, [visitPlan, currentStopIndex, cancelPendingNavigation, stopSpeaking, speakText, speakCurrentStop, onStopIndexChange, language]);

  /**
   * Go to next stop (with embodied transition).
   *
   * RACE-SAFE: Cancels any pending navigation timeouts from previous calls
   * before starting the transition. This prevents rapid next/next/next taps
   * from stacking orphaned setTimeout callbacks.
   */
  const nextStop = useCallback(() => {
    if (!visitPlan) return;

    cancelPendingNavigation();
    stopSpeaking();

    const nextIndex = currentStopIndex + 1;
    if (nextIndex < visitPlan.stops.length) {
      const currentStop = visitPlan.stops[currentStopIndex];
      
      // Play transition from current stop if available
      if (currentStop?.transitionSpoken) {
        speakText(currentStop.transitionSpoken).then(() => {
          // Brief pause before arrival at next stop
          trackTimeout(() => {
            setCurrentStopIndex(nextIndex);
            onStopIndexChange?.(nextIndex);
            // Auto-speak the next stop
            trackTimeout(() => {
              speakCurrentStop();
            }, 500);
          }, 800);
        }).catch(() => {
          // Transition TTS failed — still navigate
          setCurrentStopIndex(nextIndex);
          onStopIndexChange?.(nextIndex);
          trackTimeout(() => {
            speakCurrentStop();
          }, 500);
        });
      } else {
        setCurrentStopIndex(nextIndex);
        onStopIndexChange?.(nextIndex);
        // Auto-speak the next stop after a brief delay
        trackTimeout(() => {
          speakCurrentStop();
        }, 500);
      }
    }
  }, [visitPlan, currentStopIndex, cancelPendingNavigation, stopSpeaking, speakText, speakCurrentStop, onStopIndexChange, trackTimeout]);

  /**
   * Go to previous stop — with backward transition so the guide acknowledges
   * the direction change. A human guide would say "Let's go back" before
   * retracing steps; the audio guide must do the same.
   */
  const previousStop = useCallback(() => {
    if (!visitPlan) return;

    cancelPendingNavigation();
    stopSpeaking();

    const prevIndex = currentStopIndex - 1;
    if (prevIndex >= 0) {
      const prevStopTitle = visitPlan.stops[prevIndex]?.title || "";
      // Speak a backward transition phrase before playing the previous stop
      const BACKTRACK_PHRASES: Record<string, string[]> = {
        en: [
          `Let's go back to ${prevStopTitle}. I want you to see it again.`,
          `Actually, let's retrace our steps to ${prevStopTitle}.`,
          `Back this way — ${prevStopTitle} deserves another look.`,
        ],
        es: [
          `Volvamos a ${prevStopTitle}. Quiero que lo veas de nuevo.`,
          `En realidad, volvamos sobre nuestros pasos a ${prevStopTitle}.`,
          `Por aquí — ${prevStopTitle} merece otra mirada.`,
        ],
        he: [
          `בואו נחזור ל${prevStopTitle}. אני רוצה שתראה את זה שוב.`,
          `בעצם, בואו נחזור על העקבות שלנו ל${prevStopTitle}.`,
          `חזרה לכאן — ${prevStopTitle} שווה מבט נוסף.`,
        ],
      };
      const phrases = BACKTRACK_PHRASES[language as string] || BACKTRACK_PHRASES.en;
      const backtrackPhrase = phrases[Math.floor(Math.random() * phrases.length)];

      speakText(backtrackPhrase).then(() => {
        setTimeout(() => {
          setCurrentStopIndex(prevIndex);
          onStopIndexChange?.(prevIndex);
          setTimeout(() => {
            speakCurrentStop();
          }, 500);
        }, 600);
      }).catch(() => {
        // If transition TTS fails, still navigate — text-only mode
        setCurrentStopIndex(prevIndex);
        onStopIndexChange?.(prevIndex);
        setTimeout(() => {
          speakCurrentStop();
        }, 500);
      });
    }
  }, [visitPlan, currentStopIndex, cancelPendingNavigation, stopSpeaking, speakText, speakCurrentStop, onStopIndexChange, language]);

  /**
   * Toggle play/pause — neural audio only (browser TTS forbidden)
   */
  const togglePlayPause = useCallback(() => {
    if (typeof window === "undefined") return;

    if (state === "speaking") {
      // Pause neural audio element
      if (audioPlayerRef.current) {
        audioPlayerRef.current.pause();
      }
      setState("paused");
    } else if (state === "paused") {
      // Resume neural audio element
      if (audioPlayerRef.current) {
        audioPlayerRef.current.play().catch(() => {
          // If resume fails, stay paused
        });
      }
      setState("speaking");
    } else if (state === "ready" && currentStop) {
      speakCurrentStop();
    }
  }, [state, currentStop, speakCurrentStop]);

  /**
   * Set pacing (will apply to next speech)
   */
  const setPacing = useCallback((newPacing: VoicePacing) => {
    setPacingState(newPacing);
  }, []);

  /**
   * Set voice style (will apply to next speech)
   */
  const setVoiceStyle = useCallback((newStyle: VoiceStyle) => {
    setVoiceStyleState(newStyle);
  }, []);

  return {
    state,
    visitPlan,
    currentStopIndex,
    currentStop,
    error,
    pacing,
    voiceStyle,
    currentChunkIndex,
    totalChunks,
    sessionId,
    conversationHistory,
    isInterrupted,
    /** TTS provider info for dev banner */
    ttsProviderInfo,
    /** Rate limit info for UI */
    rateLimitInfo,
    /** Structured reason why tour is in text-only mode (null = audio working) */
    textOnlyReason,
    /** Detail string from TTS pipeline */
    textOnlyDetail,
    /** True when browser blocked audio.play() — show recovery CTA */
    autoplayBlocked,
    /** Retry audio playback after user gesture */
    retryAutoplay,
    generateTour,
    loadPlan,
    nextStop,
    previousStop,
    togglePlayPause,
    speakCurrentStop,
    speakText,
    interruptForQuestion,
    resumeAfterQuestion,
    setPacing,
    setVoiceStyle,
    stopSpeaking,
    setStopIndex,
    jumpToStop,
  };
}
