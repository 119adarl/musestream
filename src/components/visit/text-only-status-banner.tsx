"use client";

/**
 * =============================================================================
 * TEXT-ONLY STATUS BANNER
 * =============================================================================
 *
 * Shown whenever the tour is running in text-only mode.  Unlike the old
 * generic "Reading guide active" badge, this banner ALWAYS explains WHY
 * audio is absent and offers a one-click retry when applicable.
 *
 * Reasons:
 *   - provider_outage: All TTS providers failed / circuit-breaker open
 *   - rate_limit:      Too many TTS requests (handled separately by RateLimitBanner)
 *   - budget_cap:      Daily character budget exhausted
 *   - autoplay_block:  Browser blocked audio.play() (handled by AutoplayRecoveryCTA)
 *   - no_api_key:      No TTS API key configured (dev/staging)
 *   - network_error:   Fetch to /api/voice/tts failed
 *   - user_choice:     Visitor enabled reading-guide mode (intentional)
 *   - decode_error:    Audio data couldn't be decoded/played
 *
 * The rate_limit and autoplay_block reasons are excluded here because they
 * have their own dedicated banners with richer UX (countdown, tap-to-resume).
 */

import type { Language } from "@/lib/i18n/languages";
import { motion, AnimatePresence } from "framer-motion";
import { BookOpen, WifiOff, ServerCrash, KeyRound, RefreshCw, Volume2, AlertCircle } from "lucide-react";

export type TextOnlyReason =
  | "provider_outage"
  | "rate_limit"
  | "budget_cap"
  | "autoplay_block"
  | "no_api_key"
  | "network_error"
  | "user_choice"
  | "decode_error";

export interface TextOnlyStatusBannerProps {
  visible: boolean;
  reason: TextOnlyReason;
  detail?: string | null;
  language: string;
  onRetry?: (() => void) | null;
}

interface ReasonCopy {
  icon: typeof BookOpen;
  title: string;
  explanation: string;
  retryLabel?: string;
}

const COPY: Record<string, Record<TextOnlyReason, ReasonCopy>> = {
  en: {
    provider_outage: {
      icon: ServerCrash,
      title: "Voice temporarily unavailable",
      explanation: "Our voice providers are experiencing issues. Your tour continues with on-screen narration.",
      retryLabel: "Retry audio",
    },
    rate_limit: {
      icon: Volume2,
      title: "Audio is taking a short break",
      explanation: "Too many audio requests. Your narration is on screen.",
    },
    budget_cap: {
      icon: AlertCircle,
      title: "Daily audio limit reached",
      explanation: "You\u2019ve listened to a lot today \u2014 wonderful! Narration text continues on screen.",
      retryLabel: "Try again",
    },
    autoplay_block: {
      icon: Volume2,
      title: "Tap to enable audio",
      explanation: "Your browser paused audio.",
    },
    no_api_key: {
      icon: KeyRound,
      title: "Voice not configured",
      explanation: "No TTS API key is set up. Tour continues with on-screen text.",
    },
    network_error: {
      icon: WifiOff,
      title: "Connection issue",
      explanation: "Couldn\u2019t reach the audio service. Your narration is on screen.",
      retryLabel: "Retry audio",
    },
    user_choice: {
      icon: BookOpen,
      title: "Reading guide active",
      explanation: "You chose text mode. Tap below to switch back to audio.",
      retryLabel: "Switch to audio",
    },
    decode_error: {
      icon: AlertCircle,
      title: "Audio playback issue",
      explanation: "The audio data couldn\u2019t be played. Narration text is on screen.",
      retryLabel: "Retry audio",
    },
  },
  es: {
    provider_outage: {
      icon: ServerCrash,
      title: "Voz temporalmente no disponible",
      explanation: "Nuestros proveedores de voz tienen problemas. El recorrido contin\u00faa con texto en pantalla.",
      retryLabel: "Reintentar audio",
    },
    rate_limit: {
      icon: Volume2,
      title: "El audio toma un descanso",
      explanation: "Demasiadas solicitudes de audio. La narraci\u00f3n est\u00e1 en pantalla.",
    },
    budget_cap: {
      icon: AlertCircle,
      title: "L\u00edmite diario de audio alcanzado",
      explanation: "Has escuchado mucho hoy \u2014 genial. El texto de narraci\u00f3n sigue en pantalla.",
      retryLabel: "Intentar de nuevo",
    },
    autoplay_block: {
      icon: Volume2,
      title: "Toca para activar audio",
      explanation: "Tu navegador paus\u00f3 el audio.",
    },
    no_api_key: {
      icon: KeyRound,
      title: "Voz no configurada",
      explanation: "No se ha configurado una clave de TTS. El recorrido contin\u00faa con texto.",
    },
    network_error: {
      icon: WifiOff,
      title: "Problema de conexi\u00f3n",
      explanation: "No se pudo contactar el servicio de audio. La narraci\u00f3n est\u00e1 en pantalla.",
      retryLabel: "Reintentar audio",
    },
    user_choice: {
      icon: BookOpen,
      title: "Gu\u00eda de lectura activa",
      explanation: "Elegiste el modo texto. Toca abajo para cambiar a audio.",
      retryLabel: "Cambiar a audio",
    },
    decode_error: {
      icon: AlertCircle,
      title: "Problema de reproducci\u00f3n",
      explanation: "No se pudo reproducir el audio. El texto de narraci\u00f3n est\u00e1 en pantalla.",
      retryLabel: "Reintentar audio",
    },
  },
  he: {
    provider_outage: {
      icon: ServerCrash,
      title: "\u05d4\u05e7\u05d5\u05dc \u05d6\u05de\u05e0\u05d9\u05ea \u05dc\u05d0 \u05d6\u05de\u05d9\u05df",
      explanation: "\u05e1\u05e4\u05e7\u05d9 \u05d4\u05e7\u05d5\u05dc \u05e9\u05dc\u05e0\u05d5 \u05d7\u05d5\u05d5\u05d9\u05dd \u05ea\u05e7\u05dc\u05d4. \u05d4\u05e1\u05d9\u05d5\u05e8 \u05de\u05de\u05e9\u05d9\u05da \u05e2\u05dd \u05d8\u05e7\u05e1\u05d8 \u05e2\u05dc \u05d4\u05de\u05e1\u05da.",
      retryLabel: "\u05e0\u05e1\u05d4 \u05e9\u05d5\u05d1",
    },
    rate_limit: {
      icon: Volume2,
      title: "\u05d4\u05e9\u05de\u05e2 \u05dc\u05d5\u05e7\u05d7 \u05d4\u05e4\u05e1\u05e7\u05d4",
      explanation: "\u05d9\u05d5\u05ea\u05e8 \u05de\u05d3\u05d9 \u05d1\u05e7\u05e9\u05d5\u05ea \u05e9\u05de\u05e2. \u05d4\u05d4\u05e7\u05e8\u05d0\u05d4 \u05e2\u05dc \u05d4\u05de\u05e1\u05da.",
    },
    budget_cap: {
      icon: AlertCircle,
      title: "\u05de\u05db\u05e1\u05ea \u05d4\u05e9\u05de\u05e2 \u05d4\u05d9\u05d5\u05de\u05d9\u05ea \u05d4\u05d2\u05d9\u05e2\u05d4 \u05dc\u05e7\u05e6\u05d4",
      explanation: "\u05d4\u05e7\u05e9\u05d1\u05ea \u05d4\u05e8\u05d1\u05d4 \u05d4\u05d9\u05d5\u05dd. \u05d8\u05e7\u05e1\u05d8 \u05d4\u05d4\u05e7\u05e8\u05d0\u05d4 \u05de\u05de\u05e9\u05d9\u05da \u05e2\u05dc \u05d4\u05de\u05e1\u05da.",
      retryLabel: "\u05e0\u05e1\u05d4 \u05e9\u05d5\u05d1",
    },
    autoplay_block: {
      icon: Volume2,
      title: "\u05dc\u05d7\u05e5 \u05dc\u05d4\u05e4\u05e2\u05dc\u05ea \u05e9\u05de\u05e2",
      explanation: "\u05d4\u05d3\u05e4\u05d3\u05e4\u05df \u05d4\u05e9\u05d4\u05d4 \u05d0\u05ea \u05d4\u05e9\u05de\u05e2.",
    },
    no_api_key: {
      icon: KeyRound,
      title: "\u05e7\u05d5\u05dc \u05dc\u05d0 \u05de\u05d5\u05d2\u05d3\u05e8",
      explanation: "\u05dc\u05d0 \u05d4\u05d5\u05d2\u05d3\u05e8 \u05de\u05e4\u05ea\u05d7 TTS. \u05d4\u05e1\u05d9\u05d5\u05e8 \u05de\u05de\u05e9\u05d9\u05da \u05e2\u05dd \u05d8\u05e7\u05e1\u05d8.",
    },
    network_error: {
      icon: WifiOff,
      title: "\u05d1\u05e2\u05d9\u05d9\u05ea \u05d7\u05d9\u05d1\u05d5\u05e8",
      explanation: "\u05dc\u05d0 \u05e0\u05d9\u05ea\u05df \u05dc\u05d4\u05d2\u05d9\u05e2 \u05dc\u05e9\u05d9\u05e8\u05d5\u05ea \u05d4\u05e9\u05de\u05e2. \u05d4\u05d4\u05e7\u05e8\u05d0\u05d4 \u05e2\u05dc \u05d4\u05de\u05e1\u05da.",
      retryLabel: "\u05e0\u05e1\u05d4 \u05e9\u05d5\u05d1",
    },
    user_choice: {
      icon: BookOpen,
      title: "\u05de\u05e6\u05d1 \u05e7\u05e8\u05d9\u05d0\u05d4 \u05e4\u05e2\u05d9\u05dc",
      explanation: "\u05d1\u05d7\u05e8\u05ea \u05de\u05e6\u05d1 \u05d8\u05e7\u05e1\u05d8. \u05dc\u05d7\u05e5 \u05dc\u05de\u05d8\u05d4 \u05dc\u05d7\u05d6\u05d5\u05e8 \u05dc\u05e9\u05de\u05e2.",
      retryLabel: "\u05e2\u05d1\u05d5\u05e8 \u05dc\u05e9\u05de\u05e2",
    },
    decode_error: {
      icon: AlertCircle,
      title: "\u05d1\u05e2\u05d9\u05d9\u05ea \u05d4\u05e9\u05de\u05e2\u05d4",
      explanation: "\u05dc\u05d0 \u05e0\u05d9\u05ea\u05df \u05dc\u05d4\u05e9\u05de\u05d9\u05e2 \u05d0\u05ea \u05d4\u05e9\u05de\u05e2. \u05d8\u05e7\u05e1\u05d8 \u05d4\u05d4\u05e7\u05e8\u05d0\u05d4 \u05e2\u05dc \u05d4\u05de\u05e1\u05da.",
      retryLabel: "\u05e0\u05e1\u05d4 \u05e9\u05d5\u05d1",
    },
  },
};

export function TextOnlyStatusBanner({
  visible,
  reason,
  detail,
  language,
  onRetry,
}: TextOnlyStatusBannerProps) {
  const lang = language in COPY ? language : "en";
  const copy = COPY[lang][reason] ?? COPY.en[reason] ?? COPY.en.provider_outage;
  const Icon = copy.icon;
  const canRetry = !!onRetry && !!copy.retryLabel;

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          key="text-only-status"
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: "auto" }}
          exit={{ opacity: 0, height: 0 }}
          transition={{ duration: 0.25 }}
          role="status"
          aria-live="polite"
          className="w-full border-b bg-amber-50 dark:bg-amber-950/30 border-amber-200/50 dark:border-amber-800/30"
          dir={language === "he" ? "rtl" : "ltr"}
        >
          <div className="px-4 py-3 max-w-lg mx-auto space-y-1.5">
            <div className="flex items-center justify-center gap-1.5">
              <Icon className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
              <p className="text-xs font-semibold text-amber-800 dark:text-amber-300">
                {copy.title}
              </p>
            </div>

            <p className="text-[11px] text-amber-700/80 dark:text-amber-400/70 text-center leading-relaxed">
              {copy.explanation}
            </p>

            {detail && (
              <p className="text-[10px] text-amber-700/50 dark:text-amber-400/40 text-center leading-tight truncate">
                {detail}
              </p>
            )}

            {canRetry && (
              <div className="flex justify-center pt-0.5">
                <button
                  type="button"
                  onClick={onRetry}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-semibold bg-amber-600 hover:bg-amber-700 text-white transition-colors active:scale-95"
                  aria-label={copy.retryLabel}
                >
                  <RefreshCw className="w-3 h-3" />
                  {copy.retryLabel}
                </button>
              </div>
            )}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
