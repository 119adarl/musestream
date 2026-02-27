"use client";

/**
 * =============================================================================
 * FRIENDLY ERROR COMPONENT
 * =============================================================================
 *
 * The single source of truth for all error UI across the app.
 *
 * Rules:
 * - Friendly language only. No jargon, no codes, no stack traces.
 * - Clear recovery steps (numbered, actionable).
 * - Calm and trustworthy even when something breaks.
 * - Museum-themed warmth — terracotta, sage, serif headings.
 */

import type { Language } from "@/lib/i18n/languages";
import { motion } from "framer-motion";
import { RotateCcw, Home, WifiOff, Volume2, Clock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/lib/i18n/context";

// =============================================================================
// TYPES
// =============================================================================

export type ErrorFlavor =
  | "general"      // Default: something unexpected
  | "network"      // Offline or fetch failed
  | "tour"         // Tour generation or playback issue
  | "audio"        // TTS or microphone problem
  | "not-found"    // Page doesn't exist
  | "rate-limit";  // 429 — too many requests

interface FriendlyErrorProps {
  /** Which flavor of error to display */
  flavor?: ErrorFlavor;
  /** Override the heading */
  heading?: string;
  /** Override the body text */
  body?: string;
  /** Called when user taps "Try again" */
  onRetry?: () => void;
  /** Called when user taps "Go home" / navigates away */
  onGoHome?: () => void;
  /** Whether this is full-screen (vs. inline card) */
  fullScreen?: boolean;
}

// =============================================================================
// COPY — warm, human, zero jargon
// =============================================================================

interface FlavorCopy { emoji: string; heading: string; body: string; steps: string[]; tryAgain: string; backToStart: string }

const COPY: Record<string, Record<ErrorFlavor, FlavorCopy>> = {
  en: {
    general: {
      emoji: "🌿",
      heading: "Something went sideways",
      body: "Not sure what happened, but it\u2019s nothing you did. Let\u2019s get back on track.",
      steps: [
        "Tap \u201CTry again\u201D \u2014 it usually clears up on its own.",
        "If it keeps happening, go back to the start and reselect your museum.",
        "Last resort: close the browser tab and reopen it.",
      ],
      tryAgain: "Try again",
      backToStart: "Back to start",
    },
    network: {
      emoji: "📡",
      heading: "You\u2019re offline",
      body: "Museum walls are great for art, less so for Wi-Fi. Your tour text is still visible \u2014 we just can\u2019t load new audio until you\u2019re reconnected.",
      steps: [
        "Check your Wi-Fi or mobile data.",
        "Move toward a lobby, doorway, or window.",
        "Tap \u201CTry again\u201D once you see a signal.",
      ],
      tryAgain: "Try again",
      backToStart: "Back to start",
    },
    tour: {
      emoji: "🗺️",
      heading: "Couldn\u2019t build your tour",
      body: "We hit a snag pulling together the stops. This is usually temporary.",
      steps: [
        "Tap \u201CTry again\u201D \u2014 a second attempt often succeeds.",
        "If you picked a long tour, try a shorter one (fewer stops = simpler route).",
        "Try a different museum \u2014 some collections are still being indexed.",
        "Offline? You\u2019ll need a connection for the first load.",
      ],
      tryAgain: "Try again",
      backToStart: "Pick a different museum",
    },
    audio: {
      emoji: "🔇",
      heading: "Voice guide can\u2019t play",
      body: "The narration couldn\u2019t start, but your tour text is right here. You can read along while we sort this out.",
      steps: [
        "Check that your phone isn\u2019t on silent (the physical switch, too).",
        "Plug in headphones \u2014 some browsers need that nudge.",
        "Tap \u201CTry again\u201D to restart audio.",
      ],
      tryAgain: "Retry audio",
      backToStart: "Continue reading",
    },
    "not-found": {
      emoji: "🏛️",
      heading: "Wrong turn",
      body: "This page doesn\u2019t exist. Maybe a link changed, or you typed something by hand. Either way, easy fix.",
      steps: [
        "Head back to the start to choose a museum.",
        "If you had a tour going, it\u2019s still saved under your session.",
      ],
      tryAgain: "Try again",
      backToStart: "Back to start",
    },
    "rate-limit": {
      emoji: "⏳",
      heading: "Taking a breather",
      body: "Too many requests in a short time. Your tour is still right here \u2014 audio will resume automatically in a moment.",
      steps: [
        "Wait a few seconds \u2014 the countdown is running.",
        "You can keep reading the transcript while you wait.",
        "No need to refresh.",
      ],
      tryAgain: "Try again",
      backToStart: "Back to start",
    },
  },
  es: {
    general: {
      emoji: "🌿",
      heading: "Algo salió mal",
      body: "No estamos seguros de qué pasó, pero no fue tu culpa. Vamos a arreglarlo.",
      steps: [
        "Pulsa \u201CIntentar de nuevo\u201D \u2014 normalmente se resuelve solo.",
        "Si sigue pasando, vuelve al inicio y elige tu museo de nuevo.",
        "\u00daltimo recurso: cierra la pestaña del navegador y ábrela otra vez.",
      ],
      tryAgain: "Intentar de nuevo",
      backToStart: "Volver al inicio",
    },
    network: {
      emoji: "📡",
      heading: "Sin conexión",
      body: "Las paredes de los museos son geniales para el arte, no tanto para el Wi-Fi. El texto de tu recorrido sigue visible \u2014 solo necesitamos conexión para cargar audio nuevo.",
      steps: [
        "Revisa tu Wi-Fi o datos móviles.",
        "Acércate a un vestíbulo, puerta o ventana.",
        "Pulsa \u201CIntentar de nuevo\u201D cuando tengas señal.",
      ],
      tryAgain: "Intentar de nuevo",
      backToStart: "Volver al inicio",
    },
    tour: {
      emoji: "🗺️",
      heading: "No pudimos armar tu recorrido",
      body: "Tuvimos un problema al preparar las paradas. Suele ser temporal.",
      steps: [
        "Pulsa \u201CIntentar de nuevo\u201D \u2014 el segundo intento suele funcionar.",
        "Si elegiste un recorrido largo, prueba uno más corto.",
        "Prueba otro museo \u2014 algunas colecciones aún se están indexando.",
        "\u00bfSin conexión? Necesitas internet para la primera carga.",
      ],
      tryAgain: "Intentar de nuevo",
      backToStart: "Elegir otro museo",
    },
    audio: {
      emoji: "🔇",
      heading: "La voz no puede reproducirse",
      body: "La narración no pudo iniciarse, pero el texto de tu recorrido está aquí. Puedes leer mientras lo resolvemos.",
      steps: [
        "Verifica que tu teléfono no esté en silencio (también el interruptor físico).",
        "Conecta auriculares \u2014 algunos navegadores lo necesitan.",
        "Pulsa \u201CIntentar de nuevo\u201D para reiniciar el audio.",
      ],
      tryAgain: "Reintentar audio",
      backToStart: "Seguir leyendo",
    },
    "not-found": {
      emoji: "🏛️",
      heading: "Giro equivocado",
      body: "Esta página no existe. Tal vez cambió un enlace o escribiste algo a mano. De cualquier forma, tiene fácil solución.",
      steps: [
        "Vuelve al inicio para elegir un museo.",
        "Si tenías un recorrido activo, sigue guardado en tu sesión.",
      ],
      tryAgain: "Intentar de nuevo",
      backToStart: "Volver al inicio",
    },
    "rate-limit": {
      emoji: "⏳",
      heading: "Tomando un respiro",
      body: "Demasiadas solicitudes en poco tiempo. Tu recorrido sigue aquí \u2014 el audio se reanudará automáticamente en un momento.",
      steps: [
        "Espera unos segundos \u2014 la cuenta regresiva está corriendo.",
        "Puedes seguir leyendo la transcripción mientras esperas.",
        "No hace falta refrescar la página.",
      ],
      tryAgain: "Intentar de nuevo",
      backToStart: "Volver al inicio",
    },
  },
  he: {
    general: {
      emoji: "🌿",
      heading: "משהו השתבש",
      body: "לא בטוחים מה קרה, אבל זה לא בגללך. בוא נחזור למסלול.",
      steps: [
        "לחץ על \u201Cנסה שוב\u201D \u2014 בדרך כלל זה מסתדר מעצמו.",
        "אם זה ממשיך, חזור לדף הבית ובחר מחדש את המוזיאון.",
        "מוצא אחרון: סגור את הלשונית ופתח מחדש.",
      ],
      tryAgain: "נסה שוב",
      backToStart: "חזרה לדף הבית",
    },
    network: {
      emoji: "📡",
      heading: "אין חיבור",
      body: "קירות של מוזיאון מצוינים לאמנות, פחות ל-Wi-Fi. הטקסט של הסיור עדיין גלוי \u2014 רק צריך חיבור כדי לטעון אודיו חדש.",
      steps: [
        "בדוק Wi-Fi או נתונים סלולריים.",
        "התקרב ללובי, דלת או חלון.",
        "לחץ \u201Cנסה שוב\u201D כשיש אות.",
      ],
      tryAgain: "נסה שוב",
      backToStart: "חזרה לדף הבית",
    },
    tour: {
      emoji: "🗺️",
      heading: "לא הצלחנו לבנות את הסיור",
      body: "נתקענו בהכנת התחנות. זה בדרך כלל זמני.",
      steps: [
        "לחץ \u201Cנסה שוב\u201D \u2014 הניסיון השני בדרך כלל מצליח.",
        "בחרת סיור ארוך? נסה סיור קצר יותר.",
        "נסה מוזיאון אחר \u2014 חלק מהאוספים עדיין בתהליך אינדוקס.",
        "אין חיבור? צריך אינטרנט לטעינה הראשונה.",
      ],
      tryAgain: "נסה שוב",
      backToStart: "בחר מוזיאון אחר",
    },
    audio: {
      emoji: "🔇",
      heading: "המדריך הקולי לא מתנגן",
      body: "ההקראה לא הצליחה להתחיל, אבל הטקסט של הסיור כאן. אפשר לקרוא בינתיים.",
      steps: [
        "ודא שהטלפון לא במצב שקט (גם המתג הפיזי).",
        "חבר אוזניות \u2014 חלק מהדפדפנים צריכים את זה.",
        "לחץ \u201Cנסה שוב\u201D כדי להפעיל מחדש.",
      ],
      tryAgain: "נסה אודיו שוב",
      backToStart: "המשך לקרוא",
    },
    "not-found": {
      emoji: "🏛️",
      heading: "פנייה לא נכונה",
      body: "הדף הזה לא קיים. אולי קישור השתנה, או שהקלדת משהו ידנית. כך או כך, קל לתקן.",
      steps: [
        "חזור לדף הבית כדי לבחור מוזיאון.",
        "אם היה לך סיור פעיל, הוא עדיין שמור בסשן שלך.",
      ],
      tryAgain: "נסה שוב",
      backToStart: "חזרה לדף הבית",
    },
    "rate-limit": {
      emoji: "⏳",
      heading: "לוקחים נשימה",
      body: "יותר מדי בקשות בזמן קצר. הסיור שלך עדיין כאן \u2014 האודיו יתחדש אוטומטית בעוד רגע.",
      steps: [
        "חכה כמה שניות \u2014 הספירה לאחור רצה.",
        "אפשר להמשיך לקרוא את התמלול בינתיים.",
        "אין צורך לרענן.",
      ],
      tryAgain: "נסה שוב",
      backToStart: "חזרה לדף הבית",
    },
  },
};

// =============================================================================
// FRIENDLY ERROR ICON
// =============================================================================

function FlavorIcon({ flavor }: { flavor: ErrorFlavor }) {
  const iconClass = "w-6 h-6 text-[var(--terracotta)]";

  switch (flavor) {
    case "network":
      return <WifiOff className={iconClass} />;
    case "audio":
      return <Volume2 className={iconClass} />;
    case "rate-limit":
      return <Clock className={iconClass} />;
    default:
      return null;
  }
}

// =============================================================================
// COMPONENT
// =============================================================================

export function FriendlyError({
  flavor = "general",
  heading,
  body,
  onRetry,
  onGoHome,
  fullScreen = true,
}: FriendlyErrorProps) {
  const { language } = useI18n();
  const langCopy = COPY[language] ?? COPY.en;
  const copy = langCopy[flavor] || langCopy.general;
  const displayHeading = heading || copy.heading;
  const displayBody = body || copy.body;

  const content = (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: "easeOut" }}
      className="w-full max-w-sm mx-auto text-center"
      dir={language === "he" ? "rtl" : "ltr"}
    >
      {/* Emoji + optional icon */}
      <div className="flex items-center justify-center gap-3 mb-6">
        <span className="text-4xl" role="img" aria-hidden="true">
          {copy.emoji}
        </span>
        <FlavorIcon flavor={flavor} />
      </div>

      {/* Heading */}
      <h1 className="font-serif text-2xl text-foreground leading-tight">
        {displayHeading}
      </h1>

      {/* Body */}
      <p className="mt-3 text-base text-muted-foreground leading-relaxed">
        {displayBody}
      </p>

      {/* Recovery steps */}
      {copy.steps.length > 0 && (
        <ol className="mt-6 text-left space-y-2 text-sm text-muted-foreground">
          {copy.steps.map((step, i) => (
            <li key={i} className="flex items-start gap-3">
              <span className="shrink-0 w-6 h-6 rounded-full bg-[var(--terracotta)]/10 text-[var(--terracotta)] text-xs font-bold flex items-center justify-center mt-0.5">
                {i + 1}
              </span>
              <span className="leading-relaxed">{step}</span>
            </li>
          ))}
        </ol>
      )}

      {/* Actions */}
      <div className="mt-8 flex flex-col gap-3">
        {onRetry && (
          <Button
            onClick={onRetry}
            className="w-full h-14 text-base rounded-xl bg-[var(--terracotta)] hover:bg-[var(--terracotta)]/90 text-white"
          >
            <RotateCcw className="w-5 h-5 mr-2" />
            {copy.tryAgain}
          </Button>
        )}
        {onGoHome && (
          <Button
            variant="outline"
            onClick={onGoHome}
            className="w-full h-14 text-base rounded-xl"
          >
            <Home className="w-5 h-5 mr-2" />
            {copy.backToStart}
          </Button>
        )}
      </div>
    </motion.div>
  );

  if (fullScreen) {
    return (
      <div className="min-h-dvh bg-background flex flex-col items-center justify-center px-6 py-12 safe-area-top safe-area-bottom">
        {content}
      </div>
    );
  }

  return <div className="px-6 py-8">{content}</div>;
}

export default FriendlyError;
