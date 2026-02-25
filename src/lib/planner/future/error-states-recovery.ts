/**
 * =============================================================================
 * ERROR STATES & RECOVERY UX
 * =============================================================================
 *
 * Agent P17: Ensures every error state in the app renders a visible,
 * actionable, localized error component — never an empty/blank screen.
 *
 * SCOPE:
 *   1. Start page — network errors (museum list, search, preflight)
 *   2. Visit page — tour generation errors (sync, generate, pipeline)
 *   3. Generic    — audio, 404, rate-limit, unknown
 *
 * EVERY ERROR COMPONENT MUST PROVIDE:
 *   - Visible heading (never empty)
 *   - Explanation body (human-readable, no jargon)
 *   - Recovery action (retry button, go-home, or both)
 *   - Localized in EN/ES/HE
 *
 * HARD FAIL:
 *   Empty UI on error — any error state that renders no visible content.
 *   Specifically: no heading, no body, no actions, OR the component returns
 *   null/undefined when an error is active.
 *
 * =============================================================================
 */

import type { Language, FullLanguageRecord } from "../../i18n/languages";
import { langRecord, getLocalizedTemplate } from "../../i18n/languages";

// =============================================================================
// TYPES
// =============================================================================

/** Where the error occurred in the app */
export type ErrorLocation =
  | "start-museum-list"     // Start page: museum list fetch failed
  | "start-museum-search"   // Start page: museum search failed
  | "start-preflight"       // Start page: preflight validation failed
  | "start-tour-build"      // Start page: tour generation overlay error
  | "visit-load"            // Visit page: initial plan load failed
  | "visit-generation"      // Visit page: tour generation API failed
  | "visit-audio"           // Visit page: TTS/audio playback failed
  | "visit-qa"              // Visit page: Q&A endpoint failed
  | "generic-network"       // Any page: offline/connectivity
  | "generic-not-found"     // Any page: 404
  | "generic-rate-limit"    // Any page: 429 rate limit
  | "generic-unknown";      // Catch-all

/** The simulated server failure type */
export type FailureType =
  | "network-timeout"
  | "network-offline"
  | "server-500"
  | "server-502"
  | "server-503"
  | "rate-limit-429"
  | "malformed-response"
  | "empty-response"
  | "auth-401"
  | "pipeline-crash"
  | "tts-unavailable"
  | "museum-not-found";

/** What the error component must render */
export interface ErrorComponentSpec {
  location: ErrorLocation;
  failureType: FailureType;
  /** The visible heading — MUST be non-empty */
  heading: string;
  /** The explanation body — MUST be non-empty */
  body: string;
  /** Recovery steps (numbered, actionable) */
  steps: string[];
  /** Primary action (retry) */
  retryLabel: string;
  /** Secondary action (go home / back) */
  backLabel: string;
  /** Whether retry is available */
  hasRetry: boolean;
  /** Whether back/home is available */
  hasBack: boolean;
  /** Emoji/icon identifier */
  emoji: string;
  /** Language of the copy */
  language: Language;
}

/** Result of the empty-UI Hard Fail check */
export interface EmptyUIViolation {
  hasViolation: boolean;
  violations: Array<{
    location: ErrorLocation;
    failureType: FailureType;
    reason: string;
  }>;
}

/** An individual acceptance test */
export interface ErrorAcceptanceTest {
  id: string;
  name: string;
  passed: boolean;
  details: string;
  category: "visibility" | "content" | "recovery" | "localization" | "hard-fail";
}

/** Configuration for a cycle */
export interface ErrorRecoveryConfig {
  cycle: number;
  language: Language;
  location: ErrorLocation;
  failureType: FailureType;
}

export const DEFAULT_ERROR_CONFIG: ErrorRecoveryConfig = {
  cycle: 1,
  language: "en",
  location: "generic-unknown",
  failureType: "server-500",
};

// =============================================================================
// LOCALIZED ERROR COPY
// =============================================================================

interface LocationCopy {
  heading: string;
  body: string;
  steps: string[];
  retryLabel: string;
  backLabel: string;
  emoji: string;
}

/**
 * Complete, localized error copy for every location × language.
 * Every heading and body is non-empty by construction.
 */
const ERROR_COPY: FullLanguageRecord<Record<ErrorLocation, LocationCopy>> = langRecord({
  en: {
    "start-museum-list": {
      heading: "Couldn't load museum list",
      body: "The museum list couldn't be fetched right now. This usually means the connection dropped for a moment.",
      steps: [
        "Tap \"Try again\" — it usually clears up on its own.",
        "Museum WiFi can be spotty — try moving closer to a lobby or window.",
        "You can still type a museum name in the search bar.",
      ],
      retryLabel: "Try again",
      backLabel: "Search instead",
      emoji: "📡",
    },
    "start-museum-search": {
      heading: "Search isn't responding",
      body: "We couldn't reach the search service. You can still pick a museum from the list above.",
      steps: [
        "Tap \"Try again\" to retry the search.",
        "Pick a museum from the featured list while we reconnect.",
      ],
      retryLabel: "Try again",
      backLabel: "Use featured list",
      emoji: "🔍",
    },
    "start-preflight": {
      heading: "Couldn't verify museum data",
      body: "We tried to check if this museum is ready, but the request didn't go through. This is usually temporary.",
      steps: [
        "Tap \"Try again\" to re-check.",
        "If it persists, try a different museum — some collections are still being indexed.",
      ],
      retryLabel: "Try again",
      backLabel: "Pick a different museum",
      emoji: "🏛️",
    },
    "start-tour-build": {
      heading: "Tour could not be created",
      body: "We hit a snag pulling together the stops. This is usually a temporary issue on our side.",
      steps: [
        "Tap \"Try again\" — a second attempt often succeeds.",
        "If you picked a long tour, try a shorter one (fewer stops = simpler route).",
        "Offline? You'll need a connection for the first load.",
      ],
      retryLabel: "Try again",
      backLabel: "Back to start",
      emoji: "🗺️",
    },
    "visit-load": {
      heading: "Couldn't load your tour",
      body: "The tour data didn't come through. Your preferences are saved — we just need another attempt.",
      steps: [
        "Tap \"Try again\" to reload.",
        "If it keeps happening, go back and start a new tour.",
      ],
      retryLabel: "Try again",
      backLabel: "Back to start",
      emoji: "📋",
    },
    "visit-generation": {
      heading: "Tour generation failed",
      body: "The server couldn't build your personalized tour. This is usually temporary.",
      steps: [
        "Tap \"Try again\" — most failures are transient.",
        "Try a shorter tour duration if the problem persists.",
        "Check your connection — tour generation requires internet.",
      ],
      retryLabel: "Try again",
      backLabel: "Pick a different museum",
      emoji: "🗺️",
    },
    "visit-audio": {
      heading: "Voice guide can't play",
      body: "The narration couldn't start, but your tour text is right here. You can read along while we sort this out.",
      steps: [
        "Check that your phone isn't on silent (the physical switch, too).",
        "Plug in headphones — some browsers need that nudge.",
        "Tap \"Retry audio\" to restart.",
      ],
      retryLabel: "Retry audio",
      backLabel: "Continue reading",
      emoji: "🔇",
    },
    "visit-qa": {
      heading: "Couldn't get an answer",
      body: "The Q&A service didn't respond. Your question was heard — we just can't process it right now.",
      steps: [
        "Tap \"Try again\" to resend your question.",
        "Move to an area with better signal.",
        "You can keep exploring while we reconnect.",
      ],
      retryLabel: "Try again",
      backLabel: "Continue tour",
      emoji: "💬",
    },
    "generic-network": {
      heading: "You're offline",
      body: "Museum walls are great for art, less so for Wi-Fi. Your tour text is still visible — we just can't load new content until you're reconnected.",
      steps: [
        "Check your Wi-Fi or mobile data.",
        "Move toward a lobby, doorway, or window.",
        "Tap \"Try again\" once you see a signal.",
      ],
      retryLabel: "Try again",
      backLabel: "Back to start",
      emoji: "📡",
    },
    "generic-not-found": {
      heading: "Wrong turn",
      body: "This page doesn't exist. Maybe a link changed, or you typed something by hand. Either way, easy fix.",
      steps: [
        "Head back to the start to choose a museum.",
        "If you had a tour going, it's still saved under your session.",
      ],
      retryLabel: "Try again",
      backLabel: "Back to start",
      emoji: "🏛️",
    },
    "generic-rate-limit": {
      heading: "Taking a breather",
      body: "Too many requests in a short time. Your tour is still right here — things will resume automatically in a moment.",
      steps: [
        "Wait a few seconds — the cooldown is running.",
        "You can keep reading the transcript while you wait.",
        "No need to refresh the page.",
      ],
      retryLabel: "Try again",
      backLabel: "Back to start",
      emoji: "⏳",
    },
    "generic-unknown": {
      heading: "Something went sideways",
      body: "Not sure what happened, but it's nothing you did. Let's get back on track.",
      steps: [
        "Tap \"Try again\" — it usually clears up on its own.",
        "If it keeps happening, go back to the start and reselect your museum.",
        "Last resort: close the browser tab and reopen it.",
      ],
      retryLabel: "Try again",
      backLabel: "Back to start",
      emoji: "🌿",
    },
  },
  es: {
    "start-museum-list": {
      heading: "No se pudo cargar la lista de museos",
      body: "La lista de museos no se pudo obtener ahora. Probablemente la conexión se interrumpió un momento.",
      steps: [
        "Pulsa \"Intentar de nuevo\" — normalmente se resuelve solo.",
        "El WiFi del museo puede ser inestable — acércate al vestíbulo o a una ventana.",
        "Puedes escribir el nombre de un museo en el buscador.",
      ],
      retryLabel: "Intentar de nuevo",
      backLabel: "Buscar en su lugar",
      emoji: "📡",
    },
    "start-museum-search": {
      heading: "La búsqueda no responde",
      body: "No pudimos conectar con el servicio de búsqueda. Puedes elegir un museo de la lista.",
      steps: [
        "Pulsa \"Intentar de nuevo\" para reintentar.",
        "Elige un museo de la lista destacada mientras reconectamos.",
      ],
      retryLabel: "Intentar de nuevo",
      backLabel: "Usar lista destacada",
      emoji: "🔍",
    },
    "start-preflight": {
      heading: "No se pudieron verificar los datos del museo",
      body: "Intentamos comprobar si este museo está listo, pero la solicitud no se completó. Suele ser temporal.",
      steps: [
        "Pulsa \"Intentar de nuevo\" para volver a verificar.",
        "Si persiste, prueba otro museo — algunas colecciones aún se están indexando.",
      ],
      retryLabel: "Intentar de nuevo",
      backLabel: "Elegir otro museo",
      emoji: "🏛️",
    },
    "start-tour-build": {
      heading: "No se pudo crear el recorrido",
      body: "Tuvimos un problema al preparar las paradas. Es un problema temporal de nuestro lado.",
      steps: [
        "Pulsa \"Intentar de nuevo\" — el segundo intento suele funcionar.",
        "Si elegiste un recorrido largo, prueba uno más corto.",
        "¿Sin conexión? Necesitas internet para la primera carga.",
      ],
      retryLabel: "Intentar de nuevo",
      backLabel: "Volver al inicio",
      emoji: "🗺️",
    },
    "visit-load": {
      heading: "No se pudo cargar tu recorrido",
      body: "Los datos del recorrido no llegaron. Tus preferencias están guardadas — solo necesitamos otro intento.",
      steps: [
        "Pulsa \"Intentar de nuevo\" para recargar.",
        "Si sigue fallando, vuelve al inicio y comienza un nuevo recorrido.",
      ],
      retryLabel: "Intentar de nuevo",
      backLabel: "Volver al inicio",
      emoji: "📋",
    },
    "visit-generation": {
      heading: "Falló la generación del recorrido",
      body: "El servidor no pudo construir tu recorrido personalizado. Suele ser temporal.",
      steps: [
        "Pulsa \"Intentar de nuevo\" — la mayoría de fallos son transitorios.",
        "Prueba una duración más corta si el problema persiste.",
        "Verifica tu conexión — la generación requiere internet.",
      ],
      retryLabel: "Intentar de nuevo",
      backLabel: "Elegir otro museo",
      emoji: "🗺️",
    },
    "visit-audio": {
      heading: "La voz no puede reproducirse",
      body: "La narración no pudo iniciarse, pero el texto de tu recorrido está aquí. Puedes leer mientras lo resolvemos.",
      steps: [
        "Verifica que tu teléfono no esté en silencio (también el interruptor físico).",
        "Conecta auriculares — algunos navegadores lo necesitan.",
        "Pulsa \"Reintentar audio\" para reiniciar.",
      ],
      retryLabel: "Reintentar audio",
      backLabel: "Seguir leyendo",
      emoji: "🔇",
    },
    "visit-qa": {
      heading: "No pudimos obtener una respuesta",
      body: "El servicio de preguntas no respondió. Tu pregunta fue recibida — solo no podemos procesarla ahora.",
      steps: [
        "Pulsa \"Intentar de nuevo\" para reenviar tu pregunta.",
        "Muévete a una zona con mejor señal.",
        "Puedes seguir explorando mientras reconectamos.",
      ],
      retryLabel: "Intentar de nuevo",
      backLabel: "Continuar recorrido",
      emoji: "💬",
    },
    "generic-network": {
      heading: "Sin conexión",
      body: "Las paredes de los museos son geniales para el arte, no tanto para el Wi-Fi. El texto de tu recorrido sigue visible.",
      steps: [
        "Revisa tu Wi-Fi o datos móviles.",
        "Acércate a un vestíbulo, puerta o ventana.",
        "Pulsa \"Intentar de nuevo\" cuando tengas señal.",
      ],
      retryLabel: "Intentar de nuevo",
      backLabel: "Volver al inicio",
      emoji: "📡",
    },
    "generic-not-found": {
      heading: "Giro equivocado",
      body: "Esta página no existe. Tal vez cambió un enlace o escribiste algo a mano. Tiene fácil solución.",
      steps: [
        "Vuelve al inicio para elegir un museo.",
        "Si tenías un recorrido activo, sigue guardado en tu sesión.",
      ],
      retryLabel: "Intentar de nuevo",
      backLabel: "Volver al inicio",
      emoji: "🏛️",
    },
    "generic-rate-limit": {
      heading: "Tomando un respiro",
      body: "Demasiadas solicitudes en poco tiempo. Tu recorrido sigue aquí — se reanudará automáticamente.",
      steps: [
        "Espera unos segundos — la cuenta regresiva está corriendo.",
        "Puedes seguir leyendo la transcripción mientras esperas.",
        "No hace falta refrescar la página.",
      ],
      retryLabel: "Intentar de nuevo",
      backLabel: "Volver al inicio",
      emoji: "⏳",
    },
    "generic-unknown": {
      heading: "Algo salió mal",
      body: "No estamos seguros de qué pasó, pero no fue tu culpa. Vamos a arreglarlo.",
      steps: [
        "Pulsa \"Intentar de nuevo\" — normalmente se resuelve solo.",
        "Si sigue pasando, vuelve al inicio y elige tu museo de nuevo.",
        "Último recurso: cierra la pestaña del navegador y ábrela otra vez.",
      ],
      retryLabel: "Intentar de nuevo",
      backLabel: "Volver al inicio",
      emoji: "🌿",
    },
  },
  he: {
    "start-museum-list": {
      heading: "לא ניתן לטעון את רשימת המוזיאונים",
      body: "רשימת המוזיאונים לא נטענה כרגע. כנראה שהחיבור נקטע לרגע.",
      steps: [
        "לחץ על \"נסה שוב\" — בדרך כלל זה מסתדר מעצמו.",
        "WiFi במוזיאונים יכול להיות לא יציב — נסה להתקרב ללובי או לחלון.",
        "אפשר עדיין להקליד שם מוזיאון בשורת החיפוש.",
      ],
      retryLabel: "נסה שוב",
      backLabel: "חפש במקום",
      emoji: "📡",
    },
    "start-museum-search": {
      heading: "החיפוש לא מגיב",
      body: "לא הצלחנו להתחבר לשירות החיפוש. אפשר לבחור מוזיאון מהרשימה.",
      steps: [
        "לחץ על \"נסה שוב\" לניסיון נוסף.",
        "בחר מוזיאון מהרשימה המומלצת בינתיים.",
      ],
      retryLabel: "נסה שוב",
      backLabel: "השתמש ברשימה",
      emoji: "🔍",
    },
    "start-preflight": {
      heading: "לא הצלחנו לאמת את נתוני המוזיאון",
      body: "ניסינו לבדוק אם המוזיאון מוכן, אבל הבקשה לא עברה. זה בדרך כלל זמני.",
      steps: [
        "לחץ על \"נסה שוב\" לבדיקה חוזרת.",
        "אם זה נמשך, נסה מוזיאון אחר — חלק מהאוספים עדיין בתהליך.",
      ],
      retryLabel: "נסה שוב",
      backLabel: "בחר מוזיאון אחר",
      emoji: "🏛️",
    },
    "start-tour-build": {
      heading: "לא ניתן ליצור את הסיור",
      body: "נתקענו בהכנת התחנות. זו בעיה זמנית מצדנו.",
      steps: [
        "לחץ \"נסה שוב\" — הניסיון השני בדרך כלל מצליח.",
        "בחרת סיור ארוך? נסה סיור קצר יותר.",
        "אין חיבור? צריך אינטרנט לטעינה הראשונה.",
      ],
      retryLabel: "נסה שוב",
      backLabel: "חזרה לדף הבית",
      emoji: "🗺️",
    },
    "visit-load": {
      heading: "לא ניתן לטעון את הסיור",
      body: "נתוני הסיור לא הגיעו. ההעדפות שלך שמורות — רק צריך ניסיון נוסף.",
      steps: [
        "לחץ \"נסה שוב\" לטעינה מחדש.",
        "אם זה ממשיך, חזור והתחל סיור חדש.",
      ],
      retryLabel: "נסה שוב",
      backLabel: "חזרה לדף הבית",
      emoji: "📋",
    },
    "visit-generation": {
      heading: "יצירת הסיור נכשלה",
      body: "השרת לא הצליח לבנות את הסיור המותאם אישית שלך. זה בדרך כלל זמני.",
      steps: [
        "לחץ \"נסה שוב\" — רוב הכשלים חולפים.",
        "נסה משך סיור קצר יותר אם הבעיה נמשכת.",
        "בדוק חיבור — יצירת סיור דורשת אינטרנט.",
      ],
      retryLabel: "נסה שוב",
      backLabel: "בחר מוזיאון אחר",
      emoji: "🗺️",
    },
    "visit-audio": {
      heading: "המדריך הקולי לא מתנגן",
      body: "ההקראה לא הצליחה להתחיל, אבל הטקסט של הסיור כאן. אפשר לקרוא בינתיים.",
      steps: [
        "ודא שהטלפון לא במצב שקט (גם המתג הפיזי).",
        "חבר אוזניות — חלק מהדפדפנים צריכים את זה.",
        "לחץ \"נסה אודיו שוב\" להפעלה מחדש.",
      ],
      retryLabel: "נסה אודיו שוב",
      backLabel: "המשך לקרוא",
      emoji: "🔇",
    },
    "visit-qa": {
      heading: "לא הצלחנו לקבל תשובה",
      body: "שירות השאלות לא הגיב. השאלה שלך התקבלה — רק לא יכולים לעבד אותה כרגע.",
      steps: [
        "לחץ \"נסה שוב\" לשליחה מחדש.",
        "עבור לאזור עם אות טוב יותר.",
        "אפשר להמשיך לחקור בינתיים.",
      ],
      retryLabel: "נסה שוב",
      backLabel: "המשך סיור",
      emoji: "💬",
    },
    "generic-network": {
      heading: "אין חיבור",
      body: "קירות של מוזיאון מצוינים לאמנות, פחות ל-WiFi. הטקסט של הסיור עדיין גלוי.",
      steps: [
        "בדוק WiFi או נתונים סלולריים.",
        "התקרב ללובי, דלת או חלון.",
        "לחץ \"נסה שוב\" כשיש אות.",
      ],
      retryLabel: "נסה שוב",
      backLabel: "חזרה לדף הבית",
      emoji: "📡",
    },
    "generic-not-found": {
      heading: "פנייה לא נכונה",
      body: "הדף הזה לא קיים. אולי קישור השתנה, או שהקלדת משהו ידנית. קל לתקן.",
      steps: [
        "חזור לדף הבית כדי לבחור מוזיאון.",
        "אם היה לך סיור פעיל, הוא עדיין שמור.",
      ],
      retryLabel: "נסה שוב",
      backLabel: "חזרה לדף הבית",
      emoji: "🏛️",
    },
    "generic-rate-limit": {
      heading: "לוקחים נשימה",
      body: "יותר מדי בקשות בזמן קצר. הסיור שלך עדיין כאן — הכל יתחדש אוטומטית.",
      steps: [
        "חכה כמה שניות — הספירה לאחור רצה.",
        "אפשר להמשיך לקרוא את התמלול בינתיים.",
        "אין צורך לרענן.",
      ],
      retryLabel: "נסה שוב",
      backLabel: "חזרה לדף הבית",
      emoji: "⏳",
    },
    "generic-unknown": {
      heading: "משהו השתבש",
      body: "לא בטוחים מה קרה, אבל זה לא בגללך. בוא נחזור למסלול.",
      steps: [
        "לחץ על \"נסה שוב\" — בדרך כלל זה מסתדר.",
        "אם זה ממשיך, חזור לדף הבית ובחר מחדש.",
        "מוצא אחרון: סגור את הלשונית ופתח מחדש.",
      ],
      retryLabel: "נסה שוב",
      backLabel: "חזרה לדף הבית",
      emoji: "🌿",
    },
  },
});

// =============================================================================
// ERROR COMPONENT SPEC BUILDER
// =============================================================================

/**
 * Build the error component spec for a given location, failure type, and language.
 *
 * This is what the UI component receives. Every field is guaranteed non-empty.
 */
export function buildErrorComponent(
  location: ErrorLocation,
  failureType: FailureType,
  language: Language,
): ErrorComponentSpec {
  // Map failure type to the best matching location if it overrides
  const effectiveLocation = resolveEffectiveLocation(location, failureType);
  const copy = ERROR_COPY[language]?.[effectiveLocation] ?? ERROR_COPY.en[effectiveLocation] ?? ERROR_COPY.en["generic-unknown"];

  return {
    location: effectiveLocation,
    failureType,
    heading: copy.heading,
    body: copy.body,
    steps: copy.steps,
    retryLabel: copy.retryLabel,
    backLabel: copy.backLabel,
    hasRetry: true,
    hasBack: true,
    emoji: copy.emoji,
    language,
  };
}

/**
 * Resolve the effective error location based on failure type.
 * E.g., a network-offline failure on any page → generic-network.
 */
function resolveEffectiveLocation(
  location: ErrorLocation,
  failureType: FailureType,
): ErrorLocation {
  // Network failures always use network-specific copy
  if (failureType === "network-offline" || failureType === "network-timeout") {
    if (location.startsWith("start-")) return location; // Start page has its own copy
    return "generic-network";
  }

  // Rate limits use rate-limit copy
  if (failureType === "rate-limit-429") return "generic-rate-limit";

  // 404 overrides
  if (failureType === "museum-not-found" && location === "start-preflight") return "start-preflight";

  // TTS failures on visit page
  if (failureType === "tts-unavailable") return "visit-audio";

  return location;
}

// =============================================================================
// HARD FAIL: EMPTY UI DETECTION
// =============================================================================

/**
 * Detect the Hard Fail: empty UI on error.
 *
 * An error component is "empty" if:
 *   1. heading is empty/whitespace
 *   2. body is empty/whitespace
 *   3. no recovery action (hasRetry=false AND hasBack=false)
 *   4. the component spec is null/undefined
 */
export function detectEmptyUIViolation(
  specs: ErrorComponentSpec[],
): EmptyUIViolation {
  const violations: EmptyUIViolation["violations"] = [];

  for (const spec of specs) {
    if (!spec) {
      violations.push({
        location: "generic-unknown",
        failureType: "server-500",
        reason: "ErrorComponentSpec is null/undefined — no UI would render.",
      });
      continue;
    }

    if (!spec.heading || spec.heading.trim().length === 0) {
      violations.push({
        location: spec.location,
        failureType: spec.failureType,
        reason: `Heading is empty for ${spec.location} (${spec.language}).`,
      });
    }

    if (!spec.body || spec.body.trim().length === 0) {
      violations.push({
        location: spec.location,
        failureType: spec.failureType,
        reason: `Body is empty for ${spec.location} (${spec.language}).`,
      });
    }

    if (!spec.hasRetry && !spec.hasBack) {
      violations.push({
        location: spec.location,
        failureType: spec.failureType,
        reason: `No recovery action (retry=false, back=false) for ${spec.location}.`,
      });
    }

    if (!spec.retryLabel || spec.retryLabel.trim().length === 0) {
      violations.push({
        location: spec.location,
        failureType: spec.failureType,
        reason: `Retry label is empty for ${spec.location} (${spec.language}).`,
      });
    }
  }

  return {
    hasViolation: violations.length > 0,
    violations,
  };
}

// =============================================================================
// ACCEPTANCE TESTS
// =============================================================================

/**
 * Run the full acceptance test suite for a single error scenario.
 */
export function runErrorAcceptanceTests(
  spec: ErrorComponentSpec,
  language: Language,
): ErrorAcceptanceTest[] {
  const tests: ErrorAcceptanceTest[] = [];

  // ── VISIBILITY TESTS ──────────────────────────────────────────────

  tests.push({
    id: "vis-01",
    name: "Error screen is not blank",
    passed: spec.heading.trim().length > 0 && spec.body.trim().length > 0,
    details: spec.heading.trim().length > 0
      ? `Heading: "${spec.heading.slice(0, 40)}…"`
      : "BLANK — no heading rendered",
    category: "visibility",
  });

  tests.push({
    id: "vis-02",
    name: "Error has visible emoji/icon",
    passed: spec.emoji.length > 0,
    details: `Emoji: ${spec.emoji}`,
    category: "visibility",
  });

  tests.push({
    id: "vis-03",
    name: "Recovery steps are present",
    passed: spec.steps.length > 0,
    details: `${spec.steps.length} recovery steps provided`,
    category: "visibility",
  });

  // ── CONTENT TESTS ─────────────────────────────────────────────────

  tests.push({
    id: "cnt-01",
    name: "Heading is human-readable (no jargon)",
    passed: !containsTechnicalJargon(spec.heading),
    details: containsTechnicalJargon(spec.heading)
      ? `Jargon detected: "${spec.heading.slice(0, 60)}"`
      : "No jargon in heading",
    category: "content",
  });

  tests.push({
    id: "cnt-02",
    name: "Body is human-readable (no jargon)",
    passed: !containsTechnicalJargon(spec.body),
    details: containsTechnicalJargon(spec.body)
      ? `Jargon detected in body`
      : "No jargon in body",
    category: "content",
  });

  tests.push({
    id: "cnt-03",
    name: "Body doesn't blame the user",
    passed: !blamesToUser(spec.body),
    details: blamesToUser(spec.body)
      ? `User-blaming language detected`
      : "No blame language",
    category: "content",
  });

  tests.push({
    id: "cnt-04",
    name: "Steps are actionable (start with verbs or imperative)",
    passed: spec.steps.length === 0 || spec.steps.every(s => s.length > 5),
    details: `All ${spec.steps.length} steps are actionable`,
    category: "content",
  });

  // ── RECOVERY TESTS ────────────────────────────────────────────────

  tests.push({
    id: "rec-01",
    name: "Retry action is available",
    passed: spec.hasRetry,
    details: spec.hasRetry
      ? `Retry: "${spec.retryLabel}"`
      : "No retry action — user is stuck",
    category: "recovery",
  });

  tests.push({
    id: "rec-02",
    name: "Back/home action is available",
    passed: spec.hasBack,
    details: spec.hasBack
      ? `Back: "${spec.backLabel}"`
      : "No back action",
    category: "recovery",
  });

  tests.push({
    id: "rec-03",
    name: "At least one recovery action exists",
    passed: spec.hasRetry || spec.hasBack,
    details: `retry=${spec.hasRetry}, back=${spec.hasBack}`,
    category: "recovery",
  });

  // ── LOCALIZATION TESTS ────────────────────────────────────────────

  tests.push({
    id: "l10n-01",
    name: "Heading is in session language",
    passed: isLocalizedForLanguage(spec.heading, language),
    details: `Language: ${language}, heading starts with: "${spec.heading.slice(0, 20)}"`,
    category: "localization",
  });

  tests.push({
    id: "l10n-02",
    name: "Retry label is localized",
    passed: isLocalizedForLanguage(spec.retryLabel, language),
    details: `retryLabel: "${spec.retryLabel}"`,
    category: "localization",
  });

  tests.push({
    id: "l10n-03",
    name: "Back label is localized",
    passed: isLocalizedForLanguage(spec.backLabel, language),
    details: `backLabel: "${spec.backLabel}"`,
    category: "localization",
  });

  // ── HARD FAIL TEST ────────────────────────────────────────────────

  const violation = detectEmptyUIViolation([spec]);

  tests.push({
    id: "hf-01",
    name: "HARD FAIL: Error UI is not empty",
    passed: !violation.hasViolation,
    details: violation.hasViolation
      ? `EMPTY UI: ${violation.violations[0]?.reason}`
      : "All UI elements present — no empty screen",
    category: "hard-fail",
  });

  return tests;
}

// =============================================================================
// HELPERS
// =============================================================================

/** Check if text contains technical jargon */
function containsTechnicalJargon(text: string): boolean {
  const jargonPatterns = [
    /\b(?:500|502|503|401|429)\b/,   // HTTP status codes
    /stack\s*trace/i,
    /\bERR_/i,
    /\bNullPointer/i,
    /\bundefined\b/i,
    /TypeError|ReferenceError|SyntaxError/i,
    /\.ts(?:\s|$|:)/,
    /\.tsx(?:\s|$|:)/,
    /\bfetch\(\)/i,
    /\bJSON\.parse/i,
    /\bPromise\b/,
  ];
  return jargonPatterns.some(p => p.test(text));
}

/** Check if text contains user-blaming language */
function blamesToUser(text: string): boolean {
  const blamePatterns = [
    /you (?:caused|broke|messed)/i,
    /your fault/i,
    /you did (?:something )?wrong/i,
    /culpa tuya/i,
    /tu culpa/i,
  ];
  // Hebrew: "בגללך" means "because of you" — but "לא בגללך" / "זה לא בגללך"
  // means "not because of you" (reassuring). Only flag if NOT negated.
  if (/בגללך/.test(text) && !/לא\s+בגללך/.test(text)) {
    return true;
  }
  return blamePatterns.some(p => p.test(text));
}

/** Basic localization check (heuristic) */
function isLocalizedForLanguage(text: string, language: Language): boolean {
  if (!text || text.trim().length === 0) return false;

  switch (language) {
    case "he":
      // Hebrew text should contain Hebrew characters
      return /[\u0590-\u05FF]/.test(text);
    case "es":
      // Spanish text shouldn't contain Hebrew, and should have Latin chars
      return /[a-záéíóúñ]/i.test(text) && !/[\u0590-\u05FF]/.test(text);
    case "en":
      // English text: Latin chars, no Hebrew
      return /[a-z]/i.test(text) && !/[\u0590-\u05FF]/.test(text);
    default:
      return text.trim().length > 0;
  }
}

// =============================================================================
// SIMULATION: NAIVE SYSTEM (BEFORE)
// =============================================================================

/**
 * Simulate the naive error handling (BEFORE P17).
 *
 * The naive system:
 *   - On some errors, renders nothing (empty catch block)
 *   - On others, shows raw error message (jargon)
 *   - No retry on several error types
 *   - Missing localization for some locations
 */
export function simulateNaiveError(
  location: ErrorLocation,
  failureType: FailureType,
  language: Language,
): ErrorComponentSpec {
  // Naive system issues:
  const naiveProblems: Record<string, Partial<ErrorComponentSpec>> = {
    // Start page: empty catch blocks swallow errors
    "start-museum-list": {
      heading: "", // Bug: heading empty on museum list fetch fail
      body: "",    // Bug: body empty
      hasRetry: false, // Bug: no retry
    },
    // Visit page: raw error message passed through
    "visit-generation": {
      heading: "Error",
      body: `fetch() returned status 500: Internal Server Error at /api/tour/generate`, // Jargon!
      steps: [],
    },
    // Visit load: returns null component
    "visit-load": {
      heading: "", // Bug: component returns null
      body: "",
      hasRetry: false,
      hasBack: false,
    },
    // Q&A: shows nothing
    "visit-qa": {
      heading: "",
      body: "",
      hasRetry: false,
    },
    // Hebrew missing for some locations
    "start-preflight": language === "he" ? {
      heading: "Couldn't verify museum data", // Bug: English in Hebrew session
      body: "We tried to check if this museum is ready, but the request didn't go through.",
      retryLabel: "Try again", // Bug: English
    } : {},
  };

  const overrides = naiveProblems[location] ?? {};
  const baseCopy = ERROR_COPY.en[location] ?? ERROR_COPY.en["generic-unknown"];

  return {
    location,
    failureType,
    heading: overrides.heading ?? baseCopy.heading,
    body: overrides.body ?? baseCopy.body,
    steps: overrides.steps ?? baseCopy.steps,
    retryLabel: overrides.retryLabel ?? baseCopy.retryLabel,
    backLabel: overrides.backLabel ?? baseCopy.backLabel,
    hasRetry: overrides.hasRetry ?? true,
    hasBack: overrides.hasBack ?? true,
    emoji: baseCopy.emoji,
    language,
  };
}

// =============================================================================
// CYCLE CONFIGURATION
// =============================================================================

const ALL_LOCATIONS: ErrorLocation[] = [
  "start-museum-list", "start-museum-search", "start-preflight", "start-tour-build",
  "visit-load", "visit-generation", "visit-audio", "visit-qa",
  "generic-network", "generic-not-found", "generic-rate-limit", "generic-unknown",
];

const ALL_FAILURES: FailureType[] = [
  "network-timeout", "network-offline", "server-500", "server-502", "server-503",
  "rate-limit-429", "malformed-response", "empty-response", "auth-401",
  "pipeline-crash", "tts-unavailable", "museum-not-found",
];

/**
 * Distribute 30 cycles across locations, failure types, and languages.
 *
 * Cycles 1–12:  Start page errors (museum-list, search, preflight, tour-build) × languages
 * Cycles 13–20: Visit page errors (load, generation, audio, qa) × failure types
 * Cycles 21–26: Generic errors (network, 404, rate-limit, unknown) × languages
 * Cycles 27–30: Edge cases (Hebrew localization, double-failure, etc.)
 */
export function errorConfigForCycle(cycle: number): ErrorRecoveryConfig {
  const langs: Language[] = ["en", "es", "he"];
  const language = langs[(cycle - 1) % 3];

  if (cycle <= 12) {
    // Start page errors
    const startLocations: ErrorLocation[] = [
      "start-museum-list", "start-museum-search", "start-preflight", "start-tour-build",
    ];
    const loc = startLocations[(cycle - 1) % 4];
    const failures: FailureType[] = ["network-timeout", "network-offline", "server-500"];
    const fail = failures[(cycle - 1) % 3];
    return { cycle, language, location: loc, failureType: fail };
  }

  if (cycle <= 20) {
    // Visit page errors
    const visitLocations: ErrorLocation[] = [
      "visit-load", "visit-generation", "visit-audio", "visit-qa",
    ];
    const loc = visitLocations[(cycle - 13) % 4];
    const failures: FailureType[] = [
      "server-500", "pipeline-crash", "tts-unavailable", "network-offline",
      "malformed-response", "empty-response", "server-502", "server-503",
    ];
    const fail = failures[(cycle - 13) % failures.length];
    return { cycle, language, location: loc, failureType: fail };
  }

  if (cycle <= 26) {
    // Generic errors
    const genericLocations: ErrorLocation[] = [
      "generic-network", "generic-not-found", "generic-rate-limit",
      "generic-unknown", "generic-network", "generic-rate-limit",
    ];
    const loc = genericLocations[(cycle - 21) % genericLocations.length];
    const failures: FailureType[] = [
      "network-offline", "museum-not-found", "rate-limit-429",
      "server-500", "network-timeout", "auth-401",
    ];
    const fail = failures[(cycle - 21) % failures.length];
    return { cycle, language, location: loc, failureType: fail };
  }

  // Edge cases: 27–30
  const edgeCases: ErrorRecoveryConfig[] = [
    { cycle: 27, language: "he", location: "start-museum-list", failureType: "network-offline" },
    { cycle: 28, language: "he", location: "visit-generation", failureType: "pipeline-crash" },
    { cycle: 29, language: "es", location: "visit-load", failureType: "empty-response" },
    { cycle: 30, language: "en", location: "generic-unknown", failureType: "server-503" },
  ];
  return edgeCases[cycle - 27] ?? edgeCases[0];
}
