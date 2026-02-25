"use client";

/**
 * =============================================================================
 * RECONNECTING INDICATOR
 * =============================================================================
 *
 * A subtle animated banner that appears when the resilient fetch layer is
 * retrying a request. Replaces hard error messages with a reassuring
 * "Reconnecting..." animation.
 *
 * Shows:
 *   - "Reconnecting..." with animated dots on retry 1
 *   - "Still trying... (attempt 2/3)" on retry 2+
 *   - Fades out automatically when the request succeeds
 *
 * =============================================================================
 */

import type { Language } from "@/lib/i18n/languages";
import React from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Wifi, WifiOff, Loader2 } from "lucide-react";

// =============================================================================
// LOCALIZED COPY
// =============================================================================

const T = {
  en: {
    reconnecting: "Reconnecting",
    stillTrying: "Still trying",
    attempt: "attempt",
    of: "of",
    circuitOpen: "Service temporarily unavailable. Will retry shortly.",
  },
  es: {
    reconnecting: "Reconectando",
    stillTrying: "Seguimos intentando",
    attempt: "intento",
    of: "de",
    circuitOpen: "Servicio temporalmente no disponible. Reintentaremos en breve.",
  },
  he: {
    reconnecting: "מתחבר מחדש",
    stillTrying: "עדיין מנסה",
    attempt: "ניסיון",
    of: "מתוך",
    circuitOpen: "השירות לא זמין זמנית. ננסה שוב בקרוב.",
  },
} as const;

type Lang = keyof typeof T;

// =============================================================================
// PROPS
// =============================================================================

export interface ReconnectingIndicatorProps {
  /** Whether the indicator is visible */
  isVisible: boolean;
  /** Current retry attempt (1-indexed) */
  attempt?: number;
  /** Maximum retries */
  maxRetries?: number;
  /** Whether the circuit breaker is open */
  circuitOpen?: boolean;
  /** Language */
  language?: string;
  /** Position: inline (within content) or fixed (bottom of screen) */
  position?: "inline" | "fixed";
}

// =============================================================================
// COMPONENT
// =============================================================================

export function ReconnectingIndicator({
  isVisible,
  attempt = 1,
  maxRetries = 3,
  circuitOpen = false,
  language = "en",
  position = "inline",
}: ReconnectingIndicatorProps) {
  const t = T[(language in T ? language : "en") as Lang];
  const isRTL = language === "he";

  const message = circuitOpen
    ? t.circuitOpen
    : attempt <= 1
      ? `${t.reconnecting}...`
      : `${t.stillTrying}... (${t.attempt} ${attempt} ${t.of} ${maxRetries})`;

  const positionClasses = position === "fixed"
    ? "fixed bottom-4 left-1/2 -translate-x-1/2 z-50"
    : "w-full";

  return (
    <AnimatePresence>
      {isVisible && (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -4 }}
          transition={{ duration: 0.3 }}
          className={positionClasses}
          dir={isRTL ? "rtl" : "ltr"}
        >
          <div
            className={`
              flex items-center justify-center gap-2 px-4 py-2.5
              rounded-xl border
              ${circuitOpen
                ? "bg-amber-50 border-amber-200 dark:bg-amber-900/20 dark:border-amber-800"
                : "bg-blue-50 border-blue-200 dark:bg-blue-900/20 dark:border-blue-800"
              }
              ${position === "fixed" ? "shadow-lg" : ""}
            `}
          >
            {/* Icon */}
            {circuitOpen ? (
              <WifiOff className="w-4 h-4 text-amber-500 dark:text-amber-400 shrink-0" />
            ) : (
              <motion.div
                animate={{ rotate: 360 }}
                transition={{ duration: 1.5, repeat: Infinity, ease: "linear" }}
              >
                <Loader2 className="w-4 h-4 text-blue-500 dark:text-blue-400 shrink-0" />
              </motion.div>
            )}

            {/* Message */}
            <span
              className={`text-xs font-medium ${
                circuitOpen
                  ? "text-amber-700 dark:text-amber-300"
                  : "text-blue-700 dark:text-blue-300"
              }`}
            >
              {message}
            </span>

            {/* Animated dots (only when reconnecting, not circuit open) */}
            {!circuitOpen && (
              <span className="flex gap-0.5">
                {[0, 1, 2].map((i) => (
                  <motion.span
                    key={i}
                    className="w-1 h-1 rounded-full bg-blue-400 dark:bg-blue-500"
                    animate={{ opacity: [0.3, 1, 0.3] }}
                    transition={{
                      duration: 1.2,
                      repeat: Infinity,
                      delay: i * 0.3,
                    }}
                  />
                ))}
              </span>
            )}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
