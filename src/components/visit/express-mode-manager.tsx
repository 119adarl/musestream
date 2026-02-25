"use client";

/**
 * Express Mode Manager
 * Handles time-limited tour UI: closing banner, express offer, overlay, and shortlist.
 */

import type { Language } from "@/lib/i18n/languages";
import React from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Zap } from "lucide-react";
import {
  ClosingBanner,
  ExpressOffer,
  ExpressModeOverlay,
  ExpressShortlist,
} from "@/components/express-mode";
import type {
  ClosingTimeInfo,
  ExpressModeSession,
} from "@/lib/express-mode-engine";

export interface ExpressModeManagerProps {
  /** Whether the user has started the tour */
  hasUserStarted: boolean;
  /** Current language */
  language: Language;

  /** Closing time info (null if not checked yet) */
  closingInfo: ClosingTimeInfo | null;

  /** Whether express mode is active */
  isExpressMode: boolean;

  /** Express session (null until created) */
  expressSession: ExpressModeSession | null;

  /** Show the "museum is closing" offer? */
  showExpressOffer: boolean;

  /** Show the express overlay? */
  showExpressOverlay: boolean;

  /** Current express stop index */
  expressStopIndex: number;

  /** Callbacks */
  onActivateExpress: () => void;
  onDismissOffer: () => void;
  onStartExpressTour: () => void;
  onDismissOverlay: () => void;
  onSelectExpressStop: (idx: number) => void;
}

export function ExpressModeManager({
  hasUserStarted,
  language,
  closingInfo,
  isExpressMode,
  expressSession,
  showExpressOffer,
  showExpressOverlay,
  expressStopIndex,
  onActivateExpress,
  onDismissOffer,
  onStartExpressTour,
  onDismissOverlay,
  onSelectExpressStop,
}: ExpressModeManagerProps) {
  return (
    <>
      {/* ── Museum closing banner (express mode trigger) ── */}
      {closingInfo && hasUserStarted && !isExpressMode && (
        <ClosingBanner
          closingInfo={closingInfo}
          onActivateExpress={onActivateExpress}
          language={language}
        />
      )}

      {/* ── Express mode offer overlay ── */}
      <AnimatePresence>
        {showExpressOffer && !isExpressMode && (
          <motion.div
            key="express-offer"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[55] bg-black/30 flex items-center justify-center px-4"
          >
            <ExpressOffer
              minutesLeft={closingInfo?.minutesUntilClose ?? 20}
              onAccept={onActivateExpress}
              onDismiss={onDismissOffer}
              language={language}
            />
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── Express mode session overlay ── */}
      <AnimatePresence>
        {showExpressOverlay && expressSession && (
          <ExpressModeOverlay
            session={expressSession}
            onStart={onStartExpressTour}
            onDismiss={onDismissOverlay}
            language={language}
          />
        )}
      </AnimatePresence>

      {/* ── Express mode active shortlist (replaces normal stop view) ── */}
      {isExpressMode && expressSession && hasUserStarted && (
        <div className="px-4 py-3 bg-orange-50/50 dark:bg-orange-950/10 border-b border-orange-100 dark:border-orange-900">
          <div className="flex items-center gap-2 mb-2">
            <Zap className="w-4 h-4 text-orange-500" />
            <span className="text-xs font-semibold text-orange-600">
              {language === "es"
                ? "Modo Express"
                : language === "he"
                  ? "מצב מהיר"
                  : "Express Mode"}
            </span>
            <span className="text-xs text-orange-400 ml-auto">
              {expressStopIndex + 1}/{expressSession.shortlist.length}
            </span>
          </div>
          <ExpressShortlist
            session={expressSession}
            currentStopIndex={expressStopIndex}
            onStartStop={onSelectExpressStop}
            language={language}
          />
        </div>
      )}
    </>
  );
}
