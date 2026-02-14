"use client";

/**
 * =============================================================================
 * OFFLINE BANNER - Calm, clear communication about connectivity
 * =============================================================================
 * 
 * Design principles:
 * - Never alarming
 * - Clear about what works
 * - Encouraging, not apologetic
 */

import { useOffline } from "@/hooks/use-offline";
import { motion, AnimatePresence } from "framer-motion";
import type { SupportedLanguage } from "@/lib/narration/types";

interface OfflineBannerProps {
  language?: SupportedLanguage;
  tourId?: string;
  currentStopIndex?: number;
  /** Minimal mode - just show icon, expand on tap */
  minimal?: boolean;
  /** When set to "cached", show the subtle "using cached data" banner instead of error */
  mode?: "auto" | "cached" | "no-cache";
  /** Number of pending queued questions */
  pendingQuestions?: number;
}

// ── Localized "using cached data" messages ──────────────────────────────────
const CACHED_MESSAGES: Record<string, { banner: string; pending: (n: number) => string }> = {
  en: {
    banner: "Offline \u2014 using cached data",
    pending: (n) => `${n} question${n === 1 ? "" : "s"} queued`,
  },
  es: {
    banner: "Sin conexi\u00f3n \u2014 usando datos guardados",
    pending: (n) => `${n} pregunta${n === 1 ? "" : "s"} en cola`,
  },
  he: {
    banner: "\u05dc\u05d0 \u05de\u05d7\u05d5\u05d1\u05e8 \u2014 \u05e9\u05d9\u05de\u05d5\u05e9 \u05d1\u05e0\u05ea\u05d5\u05e0\u05d9\u05dd \u05e9\u05de\u05d5\u05e8\u05d9\u05dd",
    pending: (n) => `${n} \u05e9\u05d0\u05dc\u05d5\u05ea \u05d1\u05ea\u05d5\u05e8`,
  },
  fr: {
    banner: "Hors ligne \u2014 donn\u00e9es en cache",
    pending: (n) => `${n} question${n === 1 ? "" : "s"} en file`,
  },
  de: {
    banner: "Offline \u2014 zwischengespeicherte Daten",
    pending: (n) => `${n} Frage${n === 1 ? "" : "n"} in Warteschlange`,
  },
};

export function OfflineBanner({
  language = "en",
  tourId,
  currentStopIndex,
  minimal = false,
  mode = "auto",
  pendingQuestions = 0,
}: OfflineBannerProps) {
  const {
    isOffline,
    isDegraded,
    statusMessage,
    encouragement,
    stillWorks,
    capabilities,
    cachedStopsAhead,
  } = useOffline({ language, tourId, currentStopIndex });
  
  // Don't show if everything is fine
  if (!isOffline && !isDegraded) return null;

  // ── Subtle "cached" mode banner ──────────────────────────────────────
  if (mode === "cached" || (mode === "auto" && isOffline && capabilities.canContinueTour)) {
    const msgs = CACHED_MESSAGES[language] || CACHED_MESSAGES.en;
    return (
      <AnimatePresence>
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -10 }}
          className="flex items-center gap-2 px-4 py-2 bg-stone-100 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-lg"
        >
          <svg
            className="w-4 h-4 text-stone-500 dark:text-stone-400 flex-shrink-0"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={2}
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M20 13V6a2 2 0 00-2-2H6a2 2 0 00-2 2v7m16 0v5a2 2 0 01-2 2H6a2 2 0 01-2-2v-5m16 0h-2.586a1 1 0 00-.707.293l-2.414 2.414a1 1 0 01-.707.293h-2.172a1 1 0 01-.707-.293l-2.414-2.414A1 1 0 006.586 13H4"
            />
          </svg>
          <span className="text-sm text-stone-600 dark:text-stone-300">
            {msgs.banner}
          </span>
          {pendingQuestions > 0 && (
            <span className="text-xs text-stone-400 dark:text-stone-500 ml-auto">
              {msgs.pending(pendingQuestions)}
            </span>
          )}
        </motion.div>
      </AnimatePresence>
    );
  }
  
  if (minimal) {
    return (
      <MinimalBanner 
        isOffline={isOffline} 
        isDegraded={isDegraded} 
        cachedStopsAhead={cachedStopsAhead}
      />
    );
  }
  
  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -20 }}
        className={`
          rounded-xl p-4 shadow-lg
          ${isOffline 
            ? "bg-amber-50 border border-amber-200" 
            : "bg-blue-50 border border-blue-200"
          }
        `}
      >
        {/* Status */}
        <div className="flex items-start gap-3">
          <StatusIcon isOffline={isOffline} />
          
          <div className="flex-1 min-w-0">
            <p className={`font-medium ${isOffline ? "text-amber-900" : "text-blue-900"}`}>
              {statusMessage}
            </p>
            
            {/* Encouragement (offline only) */}
            {isOffline && encouragement && (
              <p className="text-amber-700 text-sm mt-1 italic">
                {encouragement}
              </p>
            )}
            
            {/* What still works */}
            {isOffline && stillWorks.length > 0 && (
              <div className="mt-3">
                <div className="flex flex-wrap gap-2">
                  {capabilities.canContinueTour && (
                    <CapabilityPill icon="🎧" label="Tour" />
                  )}
                  {capabilities.canPlayCurrentStop && (
                    <CapabilityPill icon="🔊" label="Audio" />
                  )}
                  {capabilities.canNavigate && (
                    <CapabilityPill icon="🧭" label="Directions" />
                  )}
                  {cachedStopsAhead > 0 && (
                    <CapabilityPill 
                      icon="📦" 
                      label={`${cachedStopsAhead} stops cached`} 
                    />
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </motion.div>
    </AnimatePresence>
  );
}

// =============================================================================
// MINIMAL BANNER
// =============================================================================

function MinimalBanner({ 
  isOffline, 
  isDegraded,
  cachedStopsAhead,
}: { 
  isOffline: boolean; 
  isDegraded: boolean;
  cachedStopsAhead: number;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.9 }}
      animate={{ opacity: 1, scale: 1 }}
      className={`
        inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-sm
        ${isOffline 
          ? "bg-amber-100 text-amber-800" 
          : "bg-blue-100 text-blue-800"
        }
      `}
    >
      <StatusIcon isOffline={isOffline} size="sm" />
      <span>
        {isOffline ? "Offline" : "Slow"}
        {cachedStopsAhead > 0 && ` • ${cachedStopsAhead} ready`}
      </span>
    </motion.div>
  );
}

// =============================================================================
// STATUS ICON
// =============================================================================

function StatusIcon({ 
  isOffline, 
  size = "md" 
}: { 
  isOffline: boolean; 
  size?: "sm" | "md";
}) {
  const sizeClass = size === "sm" ? "w-4 h-4" : "w-5 h-5";
  
  if (isOffline) {
    return (
      <svg 
        className={`${sizeClass} text-amber-600 flex-shrink-0`} 
        fill="none" 
        viewBox="0 0 24 24" 
        stroke="currentColor"
      >
        <path 
          strokeLinecap="round" 
          strokeLinejoin="round" 
          strokeWidth={2} 
          d="M18.364 5.636a9 9 0 010 12.728m-3.536-3.536a4 4 0 010-5.656m-4.95 9.192a9 9 0 01-4.243-15.021m9.193 4.95a4 4 0 00-5.657 0m-6.364 9.192L3 21l2.828-2.828"
        />
      </svg>
    );
  }
  
  return (
    <svg 
      className={`${sizeClass} text-blue-600 flex-shrink-0`} 
      fill="none" 
      viewBox="0 0 24 24" 
      stroke="currentColor"
    >
      <path 
        strokeLinecap="round" 
        strokeLinejoin="round" 
        strokeWidth={2} 
        d="M8.111 16.404a5.5 5.5 0 017.778 0M12 20h.01m-7.08-7.071c3.904-3.905 10.236-3.905 14.141 0M1.394 9.393c5.857-5.857 15.355-5.857 21.213 0"
      />
    </svg>
  );
}

// =============================================================================
// CAPABILITY PILL
// =============================================================================

function CapabilityPill({ icon, label }: { icon: string; label: string }) {
  return (
    <span className="inline-flex items-center gap-1 px-2 py-1 bg-white/80 rounded-full text-xs text-amber-800 border border-amber-200">
      <span>{icon}</span>
      <span>{label}</span>
    </span>
  );
}

// =============================================================================
// OFFLINE FALLBACK SCREEN
// =============================================================================

interface OfflineFallbackProps {
  language?: SupportedLanguage;
  onRetry?: () => void;
}

export function OfflineFallback({ language = "en", onRetry }: OfflineFallbackProps) {
  const MESSAGES = {
    en: {
      title: "You're offline",
      body: "That's okay. The art is still here, and so are you.",
      cached: "Your current tour is saved and ready to continue.",
      retry: "Try again",
    },
    es: {
      title: "Estás sin conexión",
      body: "Está bien. El arte sigue aquí, y tú también.",
      cached: "Tu tour actual está guardado y listo para continuar.",
      retry: "Intentar de nuevo",
    },
    he: {
      title: "אתה לא מחובר",
      body: "זה בסדר. האמנות עדיין כאן, וגם אתה.",
      cached: "הסיור הנוכחי שלך שמור ומוכן להמשך.",
      retry: "נסה שוב",
    },
    fr: {
      title: "Vous êtes hors ligne",
      body: "Ce n'est pas grave. L'art est toujours là, et vous aussi.",
      cached: "Votre visite actuelle est enregistrée et prête à continuer.",
      retry: "Réessayer",
    },
    de: {
      title: "Sie sind offline",
      body: "Das ist in Ordnung. Die Kunst ist noch da, und Sie auch.",
      cached: "Ihre aktuelle Tour ist gespeichert und bereit zum Fortsetzen.",
      retry: "Erneut versuchen",
    },
    zh: {
      title: "您处于离线状态",
      body: "没关系。艺术还在这里，您也在。",
      cached: "您当前的游览已保存，可以继续。",
      retry: "重试",
    },
    ja: {
      title: "オフラインです",
      body: "大丈夫です。アートはまだここにあり、あなたもいます。",
      cached: "現在のツアーは保存されており、続行できます。",
      retry: "再試行",
    },
    ar: {
      title: "أنت غير متصل",
      body: "لا بأس. الفن لا يزال هنا، وأنت أيضًا.",
      cached: "جولتك الحالية محفوظة وجاهزة للاستمرار.",
      retry: "حاول مرة أخرى",
    },
  };
  
  const text = MESSAGES[language] || MESSAGES.en;
  
  return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] p-8 text-center">
      {/* Calm icon */}
      <div className="w-20 h-20 rounded-full bg-amber-100 flex items-center justify-center mb-6">
        <svg 
          className="w-10 h-10 text-amber-600" 
          fill="none" 
          viewBox="0 0 24 24" 
          stroke="currentColor"
        >
          <path 
            strokeLinecap="round" 
            strokeLinejoin="round" 
            strokeWidth={1.5} 
            d="M3.055 11H5a2 2 0 012 2v1a2 2 0 002 2 2 2 0 012 2v2.945M8 3.935V5.5A2.5 2.5 0 0010.5 8h.5a2 2 0 012 2 2 2 0 104 0 2 2 0 012-2h1.064M15 20.488V18a2 2 0 012-2h3.064M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
          />
        </svg>
      </div>
      
      <h2 className="text-2xl font-semibold text-gray-900 mb-2">
        {text.title}
      </h2>
      
      <p className="text-gray-600 max-w-sm mb-4">
        {text.body}
      </p>
      
      <p className="text-sm text-amber-700 bg-amber-50 px-4 py-2 rounded-lg mb-6">
        {text.cached}
      </p>
      
      {onRetry && (
        <button
          onClick={onRetry}
          className="px-6 py-2 bg-amber-600 text-white rounded-full hover:bg-amber-700 transition-colors"
        >
          {text.retry}
        </button>
      )}
    </div>
  );
}
