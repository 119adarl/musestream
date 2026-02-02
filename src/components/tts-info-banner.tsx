"use client";

/**
 * =============================================================================
 * TTS INFO BANNER
 * =============================================================================
 * 
 * Dev mode banner showing current TTS provider information.
 * Helps identify if app is using neural TTS or forbidden browser voices.
 * 
 * SHOWS:
 * - Provider name (ElevenLabs, Google, Azure, FORBIDDEN: Browser)
 * - Voice ID
 * - Sample rate / quality info
 * - Warning if using browser TTS
 */

import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Volume2, AlertTriangle, CheckCircle2, X, Info } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

// =============================================================================
// TYPES
// =============================================================================

export interface TTSProviderInfo {
  provider: "elevenlabs" | "google" | "azure" | "openai" | "browser" | "none";
  providerName: string;
  voiceId?: string;
  voiceName?: string;
  sampleRate?: number;
  format?: string;
  isNeural: boolean;
  isForbidden: boolean;
  isPremium: boolean;
  lastUsed?: Date;
}

interface TTSInfoBannerProps {
  /** Current TTS provider info */
  info: TTSProviderInfo | null;
  /** Whether to show the banner */
  show?: boolean;
  /** Position */
  position?: "top" | "bottom";
  /** Callback to dismiss */
  onDismiss?: () => void;
}

// =============================================================================
// PROVIDER DISPLAY CONFIG
// =============================================================================

const PROVIDER_CONFIG: Record<string, {
  label: string;
  color: string;
  bgColor: string;
  icon: "check" | "warning" | "info";
}> = {
  elevenlabs: {
    label: "ElevenLabs Neural",
    color: "text-green-700 dark:text-green-400",
    bgColor: "bg-green-50 dark:bg-green-950/30 border-green-200 dark:border-green-900",
    icon: "check",
  },
  google: {
    label: "Google Cloud TTS",
    color: "text-blue-700 dark:text-blue-400",
    bgColor: "bg-blue-50 dark:bg-blue-950/30 border-blue-200 dark:border-blue-900",
    icon: "check",
  },
  azure: {
    label: "Azure Neural",
    color: "text-purple-700 dark:text-purple-400",
    bgColor: "bg-purple-50 dark:bg-purple-950/30 border-purple-200 dark:border-purple-900",
    icon: "check",
  },
  openai: {
    label: "OpenAI TTS",
    color: "text-emerald-700 dark:text-emerald-400",
    bgColor: "bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-900",
    icon: "check",
  },
  browser: {
    label: "⚠️ BROWSER TTS (FORBIDDEN)",
    color: "text-red-700 dark:text-red-400",
    bgColor: "bg-red-50 dark:bg-red-950/30 border-red-200 dark:border-red-900",
    icon: "warning",
  },
  none: {
    label: "No TTS Available",
    color: "text-amber-700 dark:text-amber-400",
    bgColor: "bg-amber-50 dark:bg-amber-950/30 border-amber-200 dark:border-amber-900",
    icon: "info",
  },
};

// =============================================================================
// MAIN COMPONENT
// =============================================================================

export function TTSInfoBanner({
  info,
  show = true,
  position = "bottom",
  onDismiss,
}: TTSInfoBannerProps) {
  const [isVisible, setIsVisible] = useState(show);
  
  // Only show in development
  const isDev = process.env.NODE_ENV === "development";
  
  useEffect(() => {
    setIsVisible(show);
  }, [show]);
  
  if (!isDev || !isVisible || !info) {
    return null;
  }
  
  const config = PROVIDER_CONFIG[info.provider] || PROVIDER_CONFIG.none;
  
  const handleDismiss = () => {
    setIsVisible(false);
    onDismiss?.();
  };
  
  const Icon = config.icon === "check" ? CheckCircle2 : 
               config.icon === "warning" ? AlertTriangle : Info;
  
  return (
    <AnimatePresence>
      {isVisible && (
        <motion.div
          initial={{ opacity: 0, y: position === "top" ? -20 : 20 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: position === "top" ? -20 : 20 }}
          className={cn(
            "fixed left-4 right-4 z-[100] mx-auto max-w-lg",
            position === "top" ? "top-4" : "bottom-20"
          )}
        >
          <div className={cn(
            "rounded-lg border p-3 shadow-lg",
            config.bgColor
          )}>
            <div className="flex items-start gap-3">
              {/* Icon */}
              <div className={cn(
                "shrink-0 mt-0.5",
                config.color
              )}>
                <Icon className="w-5 h-5" />
              </div>
              
              {/* Content */}
              <div className="flex-1 min-w-0">
                {/* Header */}
                <div className="flex items-center gap-2 mb-1">
                  <Volume2 className="w-4 h-4 text-muted-foreground" />
                  <span className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                    TTS Provider (Dev)
                  </span>
                </div>
                
                {/* Provider name */}
                <p className={cn("font-semibold text-sm", config.color)}>
                  {config.label}
                </p>
                
                {/* Details */}
                <div className="mt-1 text-xs text-muted-foreground space-y-0.5">
                  {info.voiceId && (
                    <p>
                      <span className="font-medium">Voice:</span> {info.voiceName || info.voiceId}
                    </p>
                  )}
                  {info.sampleRate && (
                    <p>
                      <span className="font-medium">Sample Rate:</span> {info.sampleRate} Hz
                    </p>
                  )}
                  {info.format && (
                    <p>
                      <span className="font-medium">Format:</span> {info.format.toUpperCase()}
                    </p>
                  )}
                  <p>
                    <span className="font-medium">Neural:</span> {info.isNeural ? "✓ Yes" : "✗ No"}
                  </p>
                </div>
                
                {/* Warning for forbidden providers */}
                {info.isForbidden && (
                  <div className="mt-2 p-2 rounded bg-red-100 dark:bg-red-900/50 text-red-800 dark:text-red-200 text-xs">
                    <strong>⚠️ VIOLATION:</strong> Browser TTS is forbidden in production.
                    Set <code className="bg-red-200 dark:bg-red-800 px-1 rounded">ELEVENLABS_API_KEY</code> env var.
                  </div>
                )}
              </div>
              
              {/* Dismiss button */}
              <Button
                variant="ghost"
                size="icon"
                className="shrink-0 h-6 w-6"
                onClick={handleDismiss}
              >
                <X className="w-4 h-4" />
              </Button>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

// =============================================================================
// HOOK FOR TRACKING TTS PROVIDER
// =============================================================================

export function useTTSProviderInfo(): {
  info: TTSProviderInfo | null;
  updateFromResponse: (response: {
    isPremiumVoice?: boolean;
    audio?: string;
    audioFormat?: string;
    voiceId?: string;
  }) => void;
  setForbiddenBrowserTTS: () => void;
  setNoTTSAvailable: () => void;
} {
  const [info, setInfo] = useState<TTSProviderInfo | null>(null);
  
  const updateFromResponse = (response: {
    isPremiumVoice?: boolean;
    audio?: string;
    audioFormat?: string;
    voiceId?: string;
  }) => {
    if (response.isPremiumVoice && response.audio) {
      // Premium neural TTS
      setInfo({
        provider: "elevenlabs",
        providerName: "ElevenLabs",
        voiceId: response.voiceId,
        format: response.audioFormat,
        sampleRate: response.audioFormat === "mp3" ? 44100 : 22050,
        isNeural: true,
        isForbidden: false,
        isPremium: true,
        lastUsed: new Date(),
      });
    } else if (!response.audio) {
      // Fallback to browser TTS (chunks only)
      setInfo({
        provider: "browser",
        providerName: "Browser Web Speech API",
        isNeural: false,
        isForbidden: true,
        isPremium: false,
        lastUsed: new Date(),
      });
    }
  };
  
  const setForbiddenBrowserTTS = () => {
    setInfo({
      provider: "browser",
      providerName: "Browser Web Speech API",
      isNeural: false,
      isForbidden: true,
      isPremium: false,
      lastUsed: new Date(),
    });
  };
  
  const setNoTTSAvailable = () => {
    setInfo({
      provider: "none",
      providerName: "None",
      isNeural: false,
      isForbidden: false,
      isPremium: false,
      lastUsed: new Date(),
    });
  };
  
  return {
    info,
    updateFromResponse,
    setForbiddenBrowserTTS,
    setNoTTSAvailable,
  };
}

// =============================================================================
// COMPACT INDICATOR (for header)
// =============================================================================

export function TTSIndicator({ info }: { info: TTSProviderInfo | null }) {
  const isDev = process.env.NODE_ENV === "development";
  
  if (!isDev || !info) {
    return null;
  }
  
  const config = PROVIDER_CONFIG[info.provider] || PROVIDER_CONFIG.none;
  
  return (
    <div className={cn(
      "inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-medium",
      info.isForbidden 
        ? "bg-red-100 text-red-700 dark:bg-red-900/50 dark:text-red-300"
        : "bg-green-100 text-green-700 dark:bg-green-900/50 dark:text-green-300"
    )}>
      <Volume2 className="w-3 h-3" />
      <span>{info.provider === "browser" ? "⚠️ Browser" : info.provider}</span>
    </div>
  );
}

export default TTSInfoBanner;
