"use client";

import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Sparkles,
  Heart,
  Info,
  ChevronDown,
  ChevronUp,
  Check,
  Hand,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import type { Language } from "@/lib/i18n/languages";
import { langRecord } from "@/lib/i18n/languages";
import {
  MUSEUM_ETIQUETTE,
  getReassuranceMessage,
  type FirstTimerConfig,
} from "@/lib/first-timer";

interface FirstTimerToggleProps {
  value: FirstTimerConfig;
  onChange: (config: FirstTimerConfig) => void;
  language: Language;
}

/**
 * First-Timer Mode Toggle with welcoming message and etiquette tips
 */
export function FirstTimerToggle({
  value,
  onChange,
  language,
}: FirstTimerToggleProps) {
  const [showEtiquette, setShowEtiquette] = useState(false);
  const [reassurance] = useState(() => getReassuranceMessage(language));
  
  const t = langRecord({
    en: {
      question: "First time at a museum?",
      yesOption: "Yes, this is new for me",
      noOption: "I've been before",
      reassurance: reassurance,
      helpMessage: "No worries! I'll keep things simple and fun.",
      etiquetteTitle: "Quick tips for a great visit",
      showTips: "Show me the basics",
      hideTips: "Got it!",
      jargonFree: "Explain art terms simply",
      extraSupport: "Extra encouragement",
    },
    es: {
      question: "¿Primera vez en un museo?",
      yesOption: "Sí, esto es nuevo para mí",
      noOption: "He estado antes",
      reassurance: reassurance,
      helpMessage: "¡No te preocupes! Mantendré las cosas simples y divertidas.",
      etiquetteTitle: "Consejos rápidos para una gran visita",
      showTips: "Muéstrame lo básico",
      hideTips: "¡Entendido!",
      jargonFree: "Explicar términos artísticos simplemente",
      extraSupport: "Más ánimos",
    },
    he: {
      question: "פעם ראשונה במוזיאון?",
      yesOption: "כן, זה חדש לי",
      noOption: "הייתי קודם",
      reassurance: reassurance,
      helpMessage: "אל דאגה! אשמור על דברים פשוטים וכיפיים.",
      etiquetteTitle: "טיפים מהירים לביקור מעולה",
      showTips: "הראה לי את הבסיס",
      hideTips: "הבנתי!",
      jargonFree: "הסבר מונחי אמנות בפשטות",
      extraSupport: "עידוד נוסף",
    },
  })[language];
  
  const etiquette = MUSEUM_ETIQUETTE[language];
  
  return (
    <div className="space-y-4">
      {/* Main Toggle Question */}
      <div className="p-4 rounded-2xl bg-gradient-to-br from-violet-50 to-pink-50 border border-violet-100">
        <div className="flex items-center gap-3 mb-4">
          <div className="p-2 rounded-full bg-violet-100">
            <Hand className="w-5 h-5 text-violet-600" />
          </div>
          <h3 className="font-medium text-violet-900">{t.question}</h3>
        </div>
        
        <div className="grid grid-cols-2 gap-3">
          {/* Yes - First time */}
          <motion.button
            whileTap={{ scale: 0.98 }}
            onClick={() => onChange({
              ...value,
              isFirstTime: true,
              showEtiquette: true,
              avoidJargon: true,
              extraReassurance: true,
            })}
            className={`
              relative p-4 rounded-xl text-left transition-all
              ${value.isFirstTime
                ? "bg-violet-500 text-white shadow-lg"
                : "bg-white text-violet-700 border border-violet-200 hover:border-violet-300"
              }
            `}
          >
            <div className="flex items-start gap-2">
              <Sparkles className={`w-5 h-5 mt-0.5 ${value.isFirstTime ? "text-violet-200" : "text-violet-400"}`} />
              <div>
                <p className="font-medium text-sm">{t.yesOption}</p>
              </div>
            </div>
            {value.isFirstTime && (
              <motion.div
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                className="absolute top-2 right-2"
              >
                <Check className="w-4 h-4" />
              </motion.div>
            )}
          </motion.button>
          
          {/* No - Experienced */}
          <motion.button
            whileTap={{ scale: 0.98 }}
            onClick={() => onChange({
              ...value,
              isFirstTime: false,
              showEtiquette: false,
              avoidJargon: false,
              extraReassurance: false,
            })}
            className={`
              relative p-4 rounded-xl text-left transition-all
              ${!value.isFirstTime
                ? "bg-violet-500 text-white shadow-lg"
                : "bg-white text-violet-700 border border-violet-200 hover:border-violet-300"
              }
            `}
          >
            <div className="flex items-start gap-2">
              <Heart className={`w-5 h-5 mt-0.5 ${!value.isFirstTime ? "text-violet-200" : "text-violet-400"}`} />
              <div>
                <p className="font-medium text-sm">{t.noOption}</p>
              </div>
            </div>
            {!value.isFirstTime && (
              <motion.div
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                className="absolute top-2 right-2"
              >
                <Check className="w-4 h-4" />
              </motion.div>
            )}
          </motion.button>
        </div>
        
        {/* Reassurance message for first-timers */}
        <AnimatePresence>
          {value.isFirstTime && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              className="mt-4"
            >
              <div className="p-4 rounded-xl bg-white/80 border border-violet-100">
                <p className="text-violet-800 text-sm leading-relaxed italic">
                  &quot;{t.reassurance}&quot;
                </p>
                <p className="text-violet-600 text-sm mt-2 font-medium">
                  {t.helpMessage}
                </p>
              </div>
              
              {/* Show etiquette button */}
              <button
                onClick={() => setShowEtiquette(!showEtiquette)}
                className="flex items-center gap-2 mt-3 text-sm text-violet-600 hover:text-violet-700 font-medium"
              >
                <Info className="w-4 h-4" />
                {showEtiquette ? t.hideTips : t.showTips}
                {showEtiquette ? (
                  <ChevronUp className="w-4 h-4" />
                ) : (
                  <ChevronDown className="w-4 h-4" />
                )}
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
      
      {/* Etiquette Tips Panel */}
      <AnimatePresence>
        {showEtiquette && value.isFirstTime && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
          >
            <Card className="border-violet-100 bg-white">
              <CardContent className="p-4">
                <h4 className="font-medium text-violet-900 mb-3 flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-violet-500" />
                  {etiquette.title}
                </h4>
                <div className="space-y-2">
                  {etiquette.tips.map((tip, idx) => (
                    <motion.div
                      key={idx}
                      initial={{ opacity: 0, x: -10 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: idx * 0.05 }}
                      className="flex items-start gap-3 p-2 rounded-lg hover:bg-violet-50"
                    >
                      <span className="text-lg">{tip.icon}</span>
                      <div>
                        <p className="text-sm font-medium text-stone-800">{tip.tip}</p>
                        {tip.reason && (
                          <p className="text-xs text-stone-500 mt-0.5">{tip.reason}</p>
                        )}
                      </div>
                    </motion.div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </motion.div>
        )}
      </AnimatePresence>
      
      {/* Additional options for first-timers */}
      <AnimatePresence>
        {value.isFirstTime && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="flex gap-3"
          >
            {/* Jargon-free toggle */}
            <button
              onClick={() => onChange({ ...value, avoidJargon: !value.avoidJargon })}
              className={`
                flex-1 flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium transition-all
                ${value.avoidJargon
                  ? "bg-violet-100 text-violet-700 border border-violet-200"
                  : "bg-stone-100 text-stone-500 border border-stone-200"
                }
              `}
            >
              <div className={`w-4 h-4 rounded flex items-center justify-center ${value.avoidJargon ? "bg-violet-500 text-white" : "bg-white border border-stone-300"}`}>
                {value.avoidJargon && <Check className="w-3 h-3" />}
              </div>
              {t.jargonFree}
            </button>
            
            {/* Extra encouragement toggle */}
            <button
              onClick={() => onChange({ ...value, extraReassurance: !value.extraReassurance })}
              className={`
                flex-1 flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium transition-all
                ${value.extraReassurance
                  ? "bg-violet-100 text-violet-700 border border-violet-200"
                  : "bg-stone-100 text-stone-500 border border-stone-200"
                }
              `}
            >
              <div className={`w-4 h-4 rounded flex items-center justify-center ${value.extraReassurance ? "bg-violet-500 text-white" : "bg-white border border-stone-300"}`}>
                {value.extraReassurance && <Check className="w-3 h-3" />}
              </div>
              {t.extraSupport}
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/**
 * Compact reassurance banner for tour
 */
export function ReassuranceBanner({
  language,
  onDismiss,
}: {
  language: Language;
  onDismiss?: () => void;
}) {
  const [message] = useState(() => getReassuranceMessage(language));
  
  return (
    <motion.div
      initial={{ opacity: 0, y: -10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
      className="mx-4 mb-4 p-3 rounded-xl bg-gradient-to-r from-violet-100 to-pink-100 border border-violet-200"
    >
      <div className="flex items-center gap-3">
        <div className="p-1.5 rounded-full bg-violet-200">
          <Heart className="w-4 h-4 text-violet-600" />
        </div>
        <p className="flex-1 text-sm text-violet-800 font-medium">
          {message}
        </p>
        {onDismiss && (
          <button
            onClick={onDismiss}
            className="text-violet-400 hover:text-violet-600 text-xs"
          >
            ✕
          </button>
        )}
      </div>
    </motion.div>
  );
}
