/**
 * =============================================================================
 * UX FIXES — Implementations for all 50 visitor scenario failures
 * =============================================================================
 *
 * Each section references the scenario ID that drove the fix.
 * Fixes are grouped by area:
 *   A. Accessibility surfacing
 *   B. Language & culture
 *   C. Navigation & quick-entry
 *   D. Situational awareness
 *   E. Technical resilience
 *   F. Social & emotional safety
 *   G. Content control
 *   H. Device adaptation
 * =============================================================================
 */

import type { Language } from "../i18n/languages";

// =============================================================================
// A. ACCESSIBILITY SURFACING (Scenarios 3, 5, 7, 9, 14, 16, 19, 28, 39, 46)
// =============================================================================

/** Scenario 3: Wheelchair routing must be visible from Step 1, not buried */
export interface AccessibilityQuickPick {
  id: string;
  label: Record<string, string>;
  description: Record<string, string>;
  icon: string;
  appliesSettings: Partial<AccessibilityNeeds>;
}

export interface AccessibilityNeeds {
  wheelchairRouting: boolean;
  textOnlyMode: boolean;
  largeTargets: boolean;
  reducedMotion: boolean;
  gentleMode: boolean;
  hearingAidMode: boolean;
  colorblindSafe: boolean;
  screenReaderOptimized: boolean;
}

export const DEFAULT_ACCESSIBILITY_NEEDS: AccessibilityNeeds = {
  wheelchairRouting: false,
  textOnlyMode: false,
  largeTargets: false,
  reducedMotion: false,
  gentleMode: false,
  hearingAidMode: false,
  colorblindSafe: false,
  screenReaderOptimized: false,
};

export const ACCESSIBILITY_QUICK_PICKS: AccessibilityQuickPick[] = [
  {
    id: "wheelchair",
    label: { en: "Wheelchair / mobility aid", es: "Silla de ruedas / ayuda de movilidad", he: "כיסא גלגלים / עזר ניידות" },
    description: { en: "Elevator routes, no stairs, rest stops included", es: "Rutas con ascensor, sin escaleras, paradas de descanso", he: "מסלולי מעלית, ללא מדרגות, כולל תחנות מנוחה" },
    icon: "♿",
    appliesSettings: { wheelchairRouting: true },
  },
  {
    id: "text_only",
    label: { en: "Text mode (no audio needed)", es: "Modo texto (sin audio)", he: "מצב טקסט (ללא שמע)" },
    description: { en: "Full narration as readable text, perfect for deaf/HoH visitors", es: "Narración completa como texto legible", he: "הקראה מלאה כטקסט קריא" },
    icon: "📖",
    appliesSettings: { textOnlyMode: true },
  },
  {
    id: "gentle",
    label: { en: "Gentle mode", es: "Modo suave", he: "מצב עדין" },
    description: { en: "Simple language, calm pace, fewer stops, extra breaks", es: "Lenguaje simple, ritmo tranquilo, menos paradas", he: "שפה פשוטה, קצב רגוע, פחות תחנות" },
    icon: "🌿",
    appliesSettings: { gentleMode: true },
  },
  {
    id: "large_targets",
    label: { en: "Large buttons & text", es: "Botones y texto grandes", he: "כפתורים וטקסט גדולים" },
    description: { en: "Bigger tap targets, larger fonts, more spacing", es: "Objetivos de toque más grandes, fuentes más grandes", he: "משטחי לחיצה גדולים, גופנים גדולים" },
    icon: "🔍",
    appliesSettings: { largeTargets: true },
  },
  {
    id: "hearing_aid",
    label: { en: "Hearing aids / assistive listening", es: "Audífonos / escucha asistida", he: "מכשירי שמיעה / האזנה מסייעת" },
    description: { en: "Audio output guidance, hearing loop info", es: "Guía de salida de audio, info de bucle auditivo", he: "הנחיות פלט שמע, מידע על לולאת שמיעה" },
    icon: "🦻",
    appliesSettings: { hearingAidMode: true },
  },
  {
    id: "reduced_motion",
    label: { en: "No animations / reduced motion", es: "Sin animaciones / movimiento reducido", he: "ללא אנימציות / תנועה מופחתת" },
    description: { en: "Stops all animations, flashes, and transitions", es: "Detiene todas las animaciones y transiciones", he: "עוצר את כל האנימציות והמעברים" },
    icon: "⏸️",
    appliesSettings: { reducedMotion: true },
  },
];

export function getActiveAccessibilityLabels(
  needs: AccessibilityNeeds,
  lang: string = "en",
): string[] {
  const labels: string[] = [];
  for (const pick of ACCESSIBILITY_QUICK_PICKS) {
    const key = Object.keys(pick.appliesSettings)[0] as keyof AccessibilityNeeds;
    if (needs[key]) {
      labels.push(pick.label[lang] || pick.label.en);
    }
  }
  return labels;
}

// Scenario 16: Colorblind-safe state indicators
export interface StopStateIndicator {
  state: "upcoming" | "current" | "completed" | "skipped";
  shape: "empty_circle" | "filled_circle" | "checkmark" | "dash";
  ariaLabel: string;
  patternFill?: string;
}

export function getStopStateIndicator(
  state: StopStateIndicator["state"],
  stopNumber: number,
  lang: string = "en",
): StopStateIndicator {
  const labels: Record<string, Record<StopStateIndicator["state"], string>> = {
    en: { upcoming: `Stop ${stopNumber} — upcoming`, current: `Stop ${stopNumber} — you are here`, completed: `Stop ${stopNumber} — completed`, skipped: `Stop ${stopNumber} — skipped` },
    es: { upcoming: `Parada ${stopNumber} — próxima`, current: `Parada ${stopNumber} — estás aquí`, completed: `Parada ${stopNumber} — completada`, skipped: `Parada ${stopNumber} — omitida` },
    he: { upcoming: `תחנה ${stopNumber} — בהמשך`, current: `תחנה ${stopNumber} — אתה כאן`, completed: `תחנה ${stopNumber} — הושלמה`, skipped: `תחנה ${stopNumber} — דולגה` },
  };
  const l = labels[lang] || labels.en;

  const shapes: Record<StopStateIndicator["state"], StopStateIndicator["shape"]> = {
    upcoming: "empty_circle",
    current: "filled_circle",
    completed: "checkmark",
    skipped: "dash",
  };

  return { state, shape: shapes[state], ariaLabel: l[state] };
}

// =============================================================================
// B. LANGUAGE & CULTURE (Scenarios 2, 11, 18, 20, 45)
// =============================================================================

/** Scenario 2: Clear messaging when language isn't available */
export interface LanguageAvailability {
  code: string;
  name: string;
  nativeName: string;
  status: "full" | "captions_only" | "coming_soon" | "unavailable";
  estimatedArrival?: string;
}

export const EXPANDED_LANGUAGE_STATUS: LanguageAvailability[] = [
  { code: "en", name: "English", nativeName: "English", status: "full" },
  { code: "es", name: "Spanish", nativeName: "Español", status: "full" },
  { code: "he", name: "Hebrew", nativeName: "עברית", status: "full" },
  { code: "fr", name: "French", nativeName: "Français", status: "captions_only", estimatedArrival: "Q2 2026" },
  { code: "de", name: "German", nativeName: "Deutsch", status: "coming_soon", estimatedArrival: "Q3 2026" },
  { code: "it", name: "Italian", nativeName: "Italiano", status: "coming_soon", estimatedArrival: "Q3 2026" },
  { code: "pt", name: "Portuguese", nativeName: "Português", status: "coming_soon", estimatedArrival: "Q3 2026" },
  { code: "zh", name: "Chinese", nativeName: "中文", status: "coming_soon", estimatedArrival: "Q3 2026" },
  { code: "ja", name: "Japanese", nativeName: "日本語", status: "coming_soon", estimatedArrival: "Q3 2026" },
  { code: "ko", name: "Korean", nativeName: "한국어", status: "coming_soon", estimatedArrival: "Q4 2026" },
  { code: "ar", name: "Arabic", nativeName: "العربية", status: "coming_soon", estimatedArrival: "Q4 2026" },
  { code: "ru", name: "Russian", nativeName: "Русский", status: "coming_soon", estimatedArrival: "Q4 2026" },
  { code: "nl", name: "Dutch", nativeName: "Nederlands", status: "coming_soon", estimatedArrival: "Q3 2026" },
];

export function getLanguageStatus(code: string): LanguageAvailability | undefined {
  return EXPANDED_LANGUAGE_STATUS.find((l) => l.code === code);
}

export function getAvailableLanguages(): LanguageAvailability[] {
  return EXPANDED_LANGUAGE_STATUS.filter((l) => l.status === "full" || l.status === "captions_only");
}

export function getLanguageUnavailableMessage(code: string, lang: string = "en"): string {
  const info = getLanguageStatus(code);
  if (!info) {
    const msgs: Record<string, string> = {
      en: "This language isn't available yet. We're adding new languages regularly — check back soon.",
      es: "Este idioma aún no está disponible. Añadimos nuevos idiomas regularmente.",
      he: "שפה זו עדיין לא זמינה. אנו מוסיפים שפות חדשות באופן קבוע.",
    };
    return msgs[lang] || msgs.en;
  }
  if (info.status === "coming_soon" && info.estimatedArrival) {
    const msgs: Record<string, string> = {
      en: `${info.nativeName} is coming ${info.estimatedArrival}. For now, you can use English with real-time translated captions.`,
      es: `${info.nativeName} llegará en ${info.estimatedArrival}. Por ahora, puedes usar inglés con subtítulos traducidos en tiempo real.`,
      he: `${info.nativeName} מגיעה ב-${info.estimatedArrival}. בינתיים, אפשר להשתמש באנגלית עם כתוביות מתורגמות.`,
    };
    return msgs[lang] || msgs.en;
  }
  return "";
}

/** Scenario 20: Internationalized step labels */
export const STEP_LABELS: Record<string, { museum: string; style: string; go: string }> = {
  en: { museum: "Museum", style: "Style", go: "Go" },
  es: { museum: "Museo", style: "Estilo", go: "Ir" },
  he: { museum: "מוזיאון", style: "סגנון", go: "צא" },
  fr: { museum: "Musée", style: "Style", go: "Allons" },
  de: { museum: "Museum", style: "Stil", go: "Los" },
  it: { museum: "Museo", style: "Stile", go: "Via" },
  ja: { museum: "美術館", style: "スタイル", go: "開始" },
  zh: { museum: "博物馆", style: "风格", go: "出发" },
};

export function getStepLabels(lang: string) {
  return STEP_LABELS[lang] || STEP_LABELS.en;
}

/** Scenario 18: Cultural context mode for first-time Western art visitors */
export interface CulturalContextConfig {
  enabled: boolean;
  level: "none" | "basic" | "detailed";
  explainConcepts: string[];
}

export const WESTERN_ART_CONCEPTS: Record<string, Record<string, string>> = {
  renaissance: {
    en: "The Renaissance (1400s-1600s) was a period when European artists rediscovered ancient Greek and Roman ideas about beauty and realism.",
    es: "El Renacimiento (1400-1600) fue un período en que los artistas europeos redescubrieron ideas griegas y romanas sobre la belleza.",
  },
  reformation: {
    en: "The Reformation was a religious movement that split Christianity in Europe, profoundly affecting what art was created and for whom.",
    es: "La Reforma fue un movimiento religioso que dividió el cristianismo en Europa, afectando profundamente el arte.",
  },
  guild_system: {
    en: "Guilds were like professional unions for artists — you had to train for years as an apprentice before you could sell your own work.",
    es: "Los gremios eran como sindicatos profesionales para artistas — debías entrenar años como aprendiz.",
  },
  patron: {
    en: "A patron was a wealthy person or institution that paid an artist to create work — most great art was commissioned, not created freely.",
    es: "Un mecenas era una persona adinerada que pagaba a un artista — la mayoría del gran arte fue encargado, no creado libremente.",
  },
  impressionism: {
    en: "Impressionism (1860s-1880s) was a radical movement where artists painted quick, outdoor scenes with visible brushstrokes — revolutionary at the time.",
    es: "El Impresionismo (1860-1880) fue un movimiento radical donde los artistas pintaban escenas rápidas al aire libre.",
  },
};

export function shouldShowCulturalContext(
  userLanguage: string,
  isFirstMuseumVisit: boolean,
): CulturalContextConfig {
  const nonWesternLanguages = ["zh", "ja", "ko", "ar", "hi", "th", "vi", "sw"];
  const isNonWestern = nonWesternLanguages.includes(userLanguage);

  if (isNonWestern || isFirstMuseumVisit) {
    return {
      enabled: true,
      level: isNonWestern ? "detailed" : "basic",
      explainConcepts: Object.keys(WESTERN_ART_CONCEPTS),
    };
  }

  return { enabled: false, level: "none", explainConcepts: [] };
}

// =============================================================================
// C. NAVIGATION & QUICK ENTRY (Scenarios 4, 7, 22, 37)
// =============================================================================

/** Scenario 4: Value proposition for first-time users */
export const VALUE_PROPOSITION: Record<string, {
  headline: string;
  subtext: string;
  cta: string;
}> = {
  en: {
    headline: "Your personal audio guide",
    subtext: "Pick a museum, put on headphones, and we'll walk you through it. Free.",
    cta: "Choose a museum to start",
  },
  es: {
    headline: "Tu guía de audio personal",
    subtext: "Elige un museo, ponte los audífonos, y te guiamos. Gratis.",
    cta: "Elige un museo para empezar",
  },
  he: {
    headline: "המדריך האישי שלך",
    subtext: "בחר מוזיאון, שים אוזניות, ואנחנו נלווה אותך. חינם.",
    cta: "בחר מוזיאון כדי להתחיל",
  },
  fr: {
    headline: "Votre guide audio personnel",
    subtext: "Choisissez un musée, mettez vos écouteurs, et on vous guide. Gratuit.",
    cta: "Choisissez un musée",
  },
};

export function getValueProposition(lang: string) {
  return VALUE_PROPOSITION[lang] || VALUE_PROPOSITION.en;
}

/** Scenario 7: Quick start — skip all preferences, use smart defaults */
export interface QuickStartDefaults {
  duration: number;
  vibe: string;
  focus: string;
  guideCharacter: string;
  socialMode: string;
}

export function getQuickStartDefaults(museumId: string): QuickStartDefaults {
  return {
    duration: 60,
    vibe: "highlights",
    focus: "none",
    guideCharacter: "warm",
    socialMode: "solo",
  };
}

export const QUICK_START_LABELS: Record<string, {
  button: string;
  description: string;
}> = {
  en: { button: "Just start — surprise me", description: "60-min highlights tour, warm guide voice" },
  es: { button: "Solo empezar — sorpréndeme", description: "Tour de 60 min, voz de guía cálida" },
  he: { button: "פשוט להתחיל — תפתיע אותי", description: "סיור של 60 דקות, קול מדריך חם" },
};

/** Scenario 22: Single-artwork scan & learn (no full tour needed) */
export interface ScanAndLearnConfig {
  enabled: boolean;
  maxDescriptionSeconds: number;
  showSources: boolean;
  offerFullTour: boolean;
}

export const SCAN_LEARN_LABELS: Record<string, {
  title: string;
  description: string;
  button: string;
  scanPrompt: string;
  offerTour: string;
}> = {
  en: {
    title: "Scan & Learn",
    description: "Point your camera at any artwork to learn about it instantly. No tour needed.",
    button: "Scan an artwork",
    scanPrompt: "Point your camera at an artwork, label, or plaque",
    offerTour: "Want a full guided tour? We can build one starting from this piece.",
  },
  es: {
    title: "Escanear y aprender",
    description: "Apunta tu cámara a cualquier obra de arte para aprender sobre ella. Sin tour.",
    button: "Escanear una obra",
    scanPrompt: "Apunta tu cámara a una obra, etiqueta o placa",
    offerTour: "¿Quieres un tour guiado completo? Podemos crear uno desde esta pieza.",
  },
  he: {
    title: "סרוק ולמד",
    description: "כוון את המצלמה לכל יצירת אמנות כדי ללמוד עליה מיד. ללא סיור.",
    button: "סרוק יצירת אמנות",
    scanPrompt: "כוון את המצלמה ליצירה, תווית או שלט",
    offerTour: "רוצה סיור מודרך מלא? נוכל לבנות אחד שמתחיל מהיצירה הזו.",
  },
};

/** Scenario 37: Post-tour continue exploring */
export const CONTINUE_EXPLORING_LABELS: Record<string, {
  title: string;
  description: string;
  button: string;
  newAreaButton: string;
}> = {
  en: {
    title: "Keep exploring?",
    description: "We can build another tour avoiding everything you've already seen.",
    button: "Continue from here",
    newAreaButton: "Show me a different part of the museum",
  },
  es: {
    title: "¿Seguir explorando?",
    description: "Podemos crear otro tour evitando lo que ya viste.",
    button: "Continuar desde aquí",
    newAreaButton: "Muéstrame otra parte del museo",
  },
  he: {
    title: "להמשיך לחקור?",
    description: "נוכל לבנות סיור נוסף שמדלג על מה שכבר ראית.",
    button: "המשך מכאן",
    newAreaButton: "הראה לי חלק אחר של המוזיאון",
  },
};

// =============================================================================
// D. SITUATIONAL AWARENESS (Scenarios 8, 21, 24, 25, 26, 27, 34, 40, 48)
// =============================================================================

/** Scenario 21: Sprint tour / custom duration */
export type ExtendedDuration = 15 | 30 | 45 | 60 | 90 | 120;

export const DURATION_OPTIONS: {
  value: ExtendedDuration;
  labels: Record<string, { label: string; desc: string }>;
}[] = [
  {
    value: 15,
    labels: {
      en: { label: "15 min", desc: "Sprint — 3-4 stops" },
      es: { label: "15 min", desc: "Sprint — 3-4 paradas" },
      he: { label: "15 דק׳", desc: "ספרינט — 3-4 תחנות" },
    },
  },
  {
    value: 30,
    labels: {
      en: { label: "30 min", desc: "Quick highlights" },
      es: { label: "30 min", desc: "Visita rápida" },
      he: { label: "30 דק׳", desc: "ביקור מהיר" },
    },
  },
  {
    value: 45,
    labels: {
      en: { label: "45 min", desc: "Comfortable visit" },
      es: { label: "45 min", desc: "Visita cómoda" },
      he: { label: "45 דק׳", desc: "ביקור נוח" },
    },
  },
  {
    value: 60,
    labels: {
      en: { label: "1 hour", desc: "Standard tour" },
      es: { label: "1 hora", desc: "Tour estándar" },
      he: { label: "שעה", desc: "סיור סטנדרטי" },
    },
  },
  {
    value: 90,
    labels: {
      en: { label: "1.5 hours", desc: "Thorough visit" },
      es: { label: "1.5 horas", desc: "Visita completa" },
      he: { label: "שעה וחצי", desc: "ביקור מקיף" },
    },
  },
  {
    value: 120,
    labels: {
      en: { label: "2 hours", desc: "Deep dive" },
      es: { label: "2 horas", desc: "En profundidad" },
      he: { label: "שעתיים", desc: "צלילה עמוקה" },
    },
  },
];

export function getDurationOption(value: ExtendedDuration, lang: string = "en") {
  const option = DURATION_OPTIONS.find((d) => d.value === value);
  if (!option) return { label: `${value} min`, desc: "" };
  return option.labels[lang] || option.labels.en;
}

export function suggestDurationFromClosingTime(minutesUntilClose: number): ExtendedDuration {
  if (minutesUntilClose <= 20) return 15;
  if (minutesUntilClose <= 35) return 30;
  if (minutesUntilClose <= 50) return 45;
  if (minutesUntilClose <= 75) return 60;
  if (minutesUntilClose <= 105) return 90;
  return 120;
}

/** Scenario 24: Practical museum info */
export interface PracticalInfo {
  type: "restroom" | "water" | "seating" | "exit" | "gift_shop" | "cafe" | "elevator" | "first_aid";
  label: Record<string, string>;
  icon: string;
}

export const PRACTICAL_INFO_TYPES: PracticalInfo[] = [
  { type: "restroom", label: { en: "Restroom", es: "Baño", he: "שירותים" }, icon: "🚻" },
  { type: "water", label: { en: "Water fountain", es: "Fuente de agua", he: "מזרקת מים" }, icon: "🚰" },
  { type: "seating", label: { en: "Seating area", es: "Área de descanso", he: "אזור ישיבה" }, icon: "💺" },
  { type: "exit", label: { en: "Nearest exit", es: "Salida más cercana", he: "יציאה קרובה" }, icon: "🚪" },
  { type: "gift_shop", label: { en: "Gift shop", es: "Tienda", he: "חנות מזכרות" }, icon: "🛍️" },
  { type: "cafe", label: { en: "Café / dining", es: "Cafetería", he: "בית קפה" }, icon: "☕" },
  { type: "elevator", label: { en: "Elevator", es: "Ascensor", he: "מעלית" }, icon: "🛗" },
  { type: "first_aid", label: { en: "First aid", es: "Primeros auxilios", he: "עזרה ראשונה" }, icon: "🏥" },
];

export function getPracticalInfoLabel(type: PracticalInfo["type"], lang: string = "en"): string {
  const info = PRACTICAL_INFO_TYPES.find((p) => p.type === type);
  if (!info) return type;
  return info.label[lang] || info.label.en;
}

/** Scenario 25: Battery awareness */
export interface BatteryWarning {
  level: "ok" | "low" | "critical";
  message: Record<string, string>;
  suggestTextMode: boolean;
  estimatedDrainPercent: number;
}

export function assessBattery(
  batteryLevel: number,
  tourDurationMin: number,
): BatteryWarning {
  const drainPerMinute = 0.5;
  const estimatedDrain = Math.round(tourDurationMin * drainPerMinute);
  const remaining = batteryLevel * 100;

  if (remaining < 10) {
    return {
      level: "critical",
      message: {
        en: `Battery very low (${Math.round(remaining)}%). We recommend text-only mode to save power.`,
        es: `Batería muy baja (${Math.round(remaining)}%). Recomendamos modo texto para ahorrar energía.`,
        he: `סוללה נמוכה מאוד (${Math.round(remaining)}%). מומלץ מצב טקסט לחיסכון בסוללה.`,
      },
      suggestTextMode: true,
      estimatedDrainPercent: estimatedDrain,
    };
  }

  if (remaining < 25 || remaining - estimatedDrain < 5) {
    return {
      level: "low",
      message: {
        en: `Battery at ${Math.round(remaining)}%. This tour may use ~${estimatedDrain}% battery. Consider a shorter tour or text mode.`,
        es: `Batería al ${Math.round(remaining)}%. Este tour puede usar ~${estimatedDrain}% de batería.`,
        he: `סוללה ב-${Math.round(remaining)}%. הסיור עשוי להשתמש ב-~${estimatedDrain}% סוללה.`,
      },
      suggestTextMode: remaining - estimatedDrain < 10,
      estimatedDrainPercent: estimatedDrain,
    };
  }

  return {
    level: "ok",
    message: { en: "", es: "", he: "" },
    suggestTextMode: false,
    estimatedDrainPercent: estimatedDrain,
  };
}

/** Scenario 27: Data usage estimation */
export interface DataUsageEstimate {
  audioMB: number;
  imageMB: number;
  totalMB: number;
  warning: boolean;
  message: Record<string, string>;
}

export function estimateDataUsage(
  tourDurationMin: number,
  includeImages: boolean = true,
): DataUsageEstimate {
  const audioMBPerMin = 0.75;
  const imageMBPerStop = 0.3;
  const stopsEstimate = Math.ceil(tourDurationMin / 8);

  const audioMB = Math.round(tourDurationMin * audioMBPerMin * 10) / 10;
  const imageMB = includeImages ? Math.round(stopsEstimate * imageMBPerStop * 10) / 10 : 0;
  const totalMB = Math.round((audioMB + imageMB) * 10) / 10;

  const warning = totalMB > 30;

  return {
    audioMB,
    imageMB,
    totalMB,
    warning,
    message: {
      en: warning
        ? `This tour will use approximately ${totalMB}MB of data. Connect to WiFi if possible.`
        : `Estimated data usage: ~${totalMB}MB`,
      es: warning
        ? `Este tour usará aproximadamente ${totalMB}MB de datos. Conéctate a WiFi si es posible.`
        : `Uso de datos estimado: ~${totalMB}MB`,
      he: warning
        ? `הסיור ישתמש בכ-${totalMB}MB נתונים. התחבר ל-WiFi אם אפשר.`
        : `שימוש נתונים משוער: ~${totalMB}MB`,
    },
  };
}

/** Scenario 40: Wrap up tour now */
export const WRAP_UP_LABELS: Record<string, {
  button: string;
  confirm: string;
  cancel: string;
  message: string;
}> = {
  en: {
    button: "Wrap up tour",
    confirm: "End with a closing reflection",
    cancel: "Keep going",
    message: "We'll skip the remaining stops and give you a thoughtful closing based on what you've seen so far.",
  },
  es: {
    button: "Terminar tour",
    confirm: "Terminar con una reflexión de cierre",
    cancel: "Seguir",
    message: "Saltaremos las paradas restantes y te daremos un cierre reflexivo basado en lo que has visto.",
  },
  he: {
    button: "סיים סיור",
    confirm: "סיים עם סיכום מסע",
    cancel: "המשך",
    message: "נדלג על התחנות הנותרות ונעניק לך סיום מרגש בהתבסס על מה שראית.",
  },
};

/** Scenario 34: Outdoor/high-contrast mode */
export interface DisplayMode {
  id: string;
  label: Record<string, string>;
  cssClass: string;
}

export const DISPLAY_MODES: DisplayMode[] = [
  { id: "auto", label: { en: "Auto", es: "Auto", he: "אוטומטי" }, cssClass: "" },
  { id: "indoor", label: { en: "Indoor", es: "Interior", he: "פנים" }, cssClass: "indoor-mode" },
  { id: "outdoor", label: { en: "Outdoor (high contrast)", es: "Exterior (alto contraste)", he: "חוצות (ניגודיות גבוהה)" }, cssClass: "outdoor-mode" },
  { id: "dark", label: { en: "Dark", es: "Oscuro", he: "כהה" }, cssClass: "dark" },
];

// =============================================================================
// E. TECHNICAL RESILIENCE (Scenarios 31, 33, 35, 36)
// =============================================================================

/** Scenario 31: Low-end device detection */
export interface DeviceCapability {
  tier: "high" | "medium" | "low";
  disableAnimations: boolean;
  reducedImageQuality: boolean;
  deferNonCriticalImports: boolean;
  maxConcurrentAudioBuffers: number;
}

export function detectDeviceCapability(): DeviceCapability {
  if (typeof navigator === "undefined") {
    return { tier: "high", disableAnimations: false, reducedImageQuality: false, deferNonCriticalImports: false, maxConcurrentAudioBuffers: 3 };
  }

  const cores = navigator.hardwareConcurrency || 8;
  const memory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory || 8;

  if (cores <= 2 || memory <= 2) {
    return { tier: "low", disableAnimations: true, reducedImageQuality: true, deferNonCriticalImports: true, maxConcurrentAudioBuffers: 1 };
  }
  if (cores <= 4 || memory <= 4) {
    return { tier: "medium", disableAnimations: false, reducedImageQuality: false, deferNonCriticalImports: true, maxConcurrentAudioBuffers: 2 };
  }

  return { tier: "high", disableAnimations: false, reducedImageQuality: false, deferNonCriticalImports: false, maxConcurrentAudioBuffers: 3 };
}

/** Scenario 35: Session persistence with exact position */
export interface PersistedTourPosition {
  museumId: string;
  stopIndex: number;
  audioTimestampSec: number;
  savedAt: string;
  guideCharacter: string;
  socialMode: string;
  visitPlanHash: string;
}

export function saveTourPosition(position: PersistedTourPosition): void {
  if (typeof sessionStorage !== "undefined") {
    sessionStorage.setItem("tour_position", JSON.stringify(position));
  }
}

export function loadTourPosition(): PersistedTourPosition | null {
  if (typeof sessionStorage === "undefined") return null;
  try {
    const stored = sessionStorage.getItem("tour_position");
    return stored ? JSON.parse(stored) : null;
  } catch {
    return null;
  }
}

/** Scenario 36: Reading mode */
export const READING_MODE_LABELS: Record<string, {
  toggle: string;
  description: string;
  audioOff: string;
}> = {
  en: {
    toggle: "Reading mode",
    description: "Full narration as readable text. No audio needed.",
    audioOff: "Audio is off — reading mode active",
  },
  es: {
    toggle: "Modo lectura",
    description: "Narración completa como texto legible. Sin audio.",
    audioOff: "Audio desactivado — modo lectura activo",
  },
  he: {
    toggle: "מצב קריאה",
    description: "הקראה מלאה כטקסט קריא. ללא שמע.",
    audioOff: "שמע כבוי — מצב קריאה פעיל",
  },
};

// =============================================================================
// F. SOCIAL & EMOTIONAL SAFETY (Scenarios 23, 26, 41, 43, 44, 50)
// =============================================================================

/** Scenario 50: Emergency comfort — always accessible */
export interface EmergencyOption {
  id: string;
  label: Record<string, string>;
  icon: string;
  action: "find_quiet" | "find_exit" | "breathing" | "end_tour" | "call_security";
}

export const EMERGENCY_OPTIONS: EmergencyOption[] = [
  {
    id: "quiet_space",
    label: { en: "Find a quiet space", es: "Encontrar un lugar tranquilo", he: "מצא מקום שקט" },
    icon: "🤫",
    action: "find_quiet",
  },
  {
    id: "nearest_exit",
    label: { en: "Nearest exit", es: "Salida más cercana", he: "יציאה קרובה" },
    icon: "🚪",
    action: "find_exit",
  },
  {
    id: "breathe",
    label: { en: "Breathing exercise", es: "Ejercicio de respiración", he: "תרגיל נשימה" },
    icon: "🫁",
    action: "breathing",
  },
  {
    id: "end_now",
    label: { en: "End tour now", es: "Terminar tour ahora", he: "סיים סיור עכשיו" },
    icon: "⏹️",
    action: "end_tour",
  },
];

export const EMERGENCY_HEADER: Record<string, {
  title: string;
  subtitle: string;
}> = {
  en: {
    title: "Need a moment?",
    subtitle: "It's okay. Take your time.",
  },
  es: {
    title: "¿Necesitas un momento?",
    subtitle: "Está bien. Tómate tu tiempo.",
  },
  he: {
    title: "צריך רגע?",
    subtitle: "זה בסדר. קח את הזמן.",
  },
};

/** Simple breathing exercise (4-7-8 pattern) */
export interface BreathingStep {
  phase: "inhale" | "hold" | "exhale";
  durationSec: number;
  label: Record<string, string>;
}

export const BREATHING_EXERCISE: BreathingStep[] = [
  { phase: "inhale", durationSec: 4, label: { en: "Breathe in…", es: "Inhala…", he: "שאף…" } },
  { phase: "hold", durationSec: 7, label: { en: "Hold…", es: "Mantén…", he: "החזק…" } },
  { phase: "exhale", durationSec: 8, label: { en: "Breathe out…", es: "Exhala…", he: "נשוף…" } },
];

export function getBreathingCycleDuration(): number {
  return BREATHING_EXERCISE.reduce((sum, step) => sum + step.durationSec, 0);
}

/** Scenario 26: Crowd comfort mode */
export interface CrowdComfortConfig {
  enabled: boolean;
  preferLessCrowded: boolean;
  alternativeViewingPositions: boolean;
  quietGalleryBias: boolean;
}

export const CROWD_COMFORT_LABELS: Record<string, {
  toggle: string;
  description: string;
  crowdedTip: string;
}> = {
  en: {
    toggle: "I prefer less crowded stops",
    description: "We'll prioritize quieter galleries and suggest alternative viewing spots when it's busy.",
    crowdedTip: "If this spot is crowded, try viewing from the left side — you'll have the same angle with more space.",
  },
  es: {
    toggle: "Prefiero paradas menos concurridas",
    description: "Priorizaremos galerías más tranquilas y sugeriremos posiciones alternativas.",
    crowdedTip: "Si este lugar está lleno, intenta ver desde el lado izquierdo — tendrás el mismo ángulo con más espacio.",
  },
  he: {
    toggle: "אני מעדיף תחנות פחות צפופות",
    description: "נעדיף גלריות שקטות ונציע מיקומי צפייה חלופיים.",
    crowdedTip: "אם המקום צפוף, נסה לצפות מצד שמאל — אותה זווית עם יותר מרחב.",
  },
};

/** Scenario 23: Auto-pilot mode (hands-free, auto-advance) */
export interface AutoPilotConfig {
  enabled: boolean;
  autoAdvanceDelaySec: number;
  pauseBetweenStopsSec: number;
  walkingBufferSec: number;
}

export const DEFAULT_AUTO_PILOT: AutoPilotConfig = {
  enabled: false,
  autoAdvanceDelaySec: 10,
  pauseBetweenStopsSec: 30,
  walkingBufferSec: 120,
};

export const AUTO_PILOT_LABELS: Record<string, {
  toggle: string;
  description: string;
  active: string;
}> = {
  en: {
    toggle: "Auto-pilot mode",
    description: "Tour advances automatically. Put your phone away and just walk.",
    active: "Auto-pilot is on — tour advances automatically",
  },
  es: {
    toggle: "Modo auto-piloto",
    description: "El tour avanza automáticamente. Guarda tu teléfono y camina.",
    active: "Auto-piloto activado — el tour avanza solo",
  },
  he: {
    toggle: "מצב טייס אוטומטי",
    description: "הסיור מתקדם אוטומטית. שים את הטלפון בכיס ופשוט לך.",
    active: "טייס אוטומטי פועל — הסיור מתקדם אוטומטית",
  },
};

// =============================================================================
// G. CONTENT CONTROL (Scenarios 12, 15, 17, 29, 30, 38, 42)
// =============================================================================

/** Scenario 12: Content sensitivity filter for ALL modes */
export interface ContentSensitivityFilter {
  skipNudity: boolean;
  skipViolence: boolean;
  warnBeforeSensitive: boolean;
  skipReligiouslySensitive: boolean;
}

export const DEFAULT_CONTENT_SENSITIVITY: ContentSensitivityFilter = {
  skipNudity: false,
  skipViolence: false,
  warnBeforeSensitive: false,
  skipReligiouslySensitive: false,
};

export const CONTENT_SENSITIVITY_LABELS: Record<string, {
  heading: string;
  nudity: string;
  violence: string;
  warn: string;
  religious: string;
}> = {
  en: {
    heading: "Content preferences",
    nudity: "Skip artworks with nudity",
    violence: "Skip graphic violence",
    warn: "Warn me before sensitive content",
    religious: "Skip religiously sensitive content",
  },
  es: {
    heading: "Preferencias de contenido",
    nudity: "Omitir obras con desnudos",
    violence: "Omitir violencia gráfica",
    warn: "Avisarme antes de contenido sensible",
    religious: "Omitir contenido religiosamente sensible",
  },
  he: {
    heading: "העדפות תוכן",
    nudity: "דלג על יצירות עם עירום",
    violence: "דלג על אלימות גרפית",
    warn: "הזהר אותי לפני תוכן רגיש",
    religious: "דלג על תוכן רגיש דתית",
  },
};

/** Scenario 15: Gallery/department filter */
export interface DepartmentFilter {
  museumId: string;
  departments: DepartmentOption[];
}

export interface DepartmentOption {
  id: string;
  name: Record<string, string>;
  selected: boolean;
}

export const MUSEUM_DEPARTMENTS: Record<string, DepartmentOption[]> = {
  met: [
    { id: "european_paintings", name: { en: "European Paintings", es: "Pinturas Europeas", he: "ציורים אירופיים" }, selected: false },
    { id: "american_art", name: { en: "American Art", es: "Arte Americano", he: "אמנות אמריקאית" }, selected: false },
    { id: "egyptian", name: { en: "Egyptian Art", es: "Arte Egipcio", he: "אמנות מצרית" }, selected: false },
    { id: "asian", name: { en: "Asian Art", es: "Arte Asiático", he: "אמנות אסיאתית" }, selected: false },
    { id: "modern", name: { en: "Modern & Contemporary", es: "Moderno y Contemporáneo", he: "מודרני ועכשווי" }, selected: false },
    { id: "greek_roman", name: { en: "Greek & Roman Art", es: "Arte Griego y Romano", he: "אמנות יוונית ורומית" }, selected: false },
    { id: "medieval", name: { en: "Medieval Art", es: "Arte Medieval", he: "אמנות מימי הביניים" }, selected: false },
    { id: "arms_armor", name: { en: "Arms & Armor", es: "Armas y Armaduras", he: "נשק ושריון" }, selected: false },
  ],
  aic: [
    { id: "impressionism", name: { en: "Impressionism", es: "Impresionismo", he: "אימפרסיוניזם" }, selected: false },
    { id: "american", name: { en: "American Art", es: "Arte Americano", he: "אמנות אמריקאית" }, selected: false },
    { id: "contemporary", name: { en: "Contemporary", es: "Contemporáneo", he: "עכשווי" }, selected: false },
    { id: "photography", name: { en: "Photography", es: "Fotografía", he: "צילום" }, selected: false },
    { id: "architecture", name: { en: "Architecture & Design", es: "Arquitectura y Diseño", he: "אדריכלות ועיצוב" }, selected: false },
  ],
  louvre: [
    { id: "italian_renaissance", name: { en: "Italian Renaissance", es: "Renacimiento Italiano", he: "רנסנס איטלקי" }, selected: false },
    { id: "french_painting", name: { en: "French Painting", es: "Pintura Francesa", he: "ציור צרפתי" }, selected: false },
    { id: "egyptian_antiquities", name: { en: "Egyptian Antiquities", es: "Antigüedades Egipcias", he: "עתיקות מצריות" }, selected: false },
    { id: "greek_sculptures", name: { en: "Greek Sculptures", es: "Esculturas Griegas", he: "פסלים יווניים" }, selected: false },
    { id: "decorative_arts", name: { en: "Decorative Arts", es: "Artes Decorativas", he: "אמנות דקורטיבית" }, selected: false },
  ],
  rijksmuseum: [
    { id: "dutch_golden_age", name: { en: "Dutch Golden Age", es: "Edad de Oro Holandesa", he: "תור הזהב ההולנדי" }, selected: false },
    { id: "rembrandt", name: { en: "Rembrandt", es: "Rembrandt", he: "רמברנדט" }, selected: false },
    { id: "vermeer", name: { en: "Vermeer", es: "Vermeer", he: "ורמיר" }, selected: false },
    { id: "asiatic_art", name: { en: "Asiatic Art", es: "Arte Asiático", he: "אמנות אסיאתית" }, selected: false },
    { id: "dutch_history", name: { en: "Dutch History", es: "Historia Holandesa", he: "היסטוריה הולנדית" }, selected: false },
  ],
  smithsonian: [
    { id: "american_experience", name: { en: "American Experience", es: "Experiencia Americana", he: "החוויה האמריקאית" }, selected: false },
    { id: "folk_art", name: { en: "Folk Art", es: "Arte Popular", he: "אמנות עממית" }, selected: false },
    { id: "contemporary_art", name: { en: "Contemporary Art", es: "Arte Contemporáneo", he: "אמנות עכשווית" }, selected: false },
    { id: "craft", name: { en: "Craft & Decorative Arts", es: "Artesanía y Artes Decorativas", he: "מלאכת יד ואמנות דקורטיבית" }, selected: false },
  ],
};

export function getDepartmentsForMuseum(museumId: string): DepartmentOption[] {
  return MUSEUM_DEPARTMENTS[museumId] || [];
}

/** Scenario 17: Key takeaways / TLDR mode */
export const TLDR_LABELS: Record<string, {
  button: string;
  heading: string;
  description: string;
}> = {
  en: {
    button: "Key takeaway",
    heading: "In a nutshell",
    description: "The 15-second version of what makes this special",
  },
  es: {
    button: "Punto clave",
    heading: "En resumen",
    description: "La versión de 15 segundos de lo que hace esto especial",
  },
  he: {
    button: "נקודה מרכזית",
    heading: "בקצרה",
    description: "גרסת 15 השניות של מה שעושה את זה מיוחד",
  },
};

/** Scenario 29: Export tour notes */
export const EXPORT_LABELS: Record<string, {
  button: string;
  emailOption: string;
  downloadOption: string;
  copyOption: string;
  success: string;
}> = {
  en: {
    button: "Save tour notes",
    emailOption: "Send to email",
    downloadOption: "Download as PDF",
    copyOption: "Copy to clipboard",
    success: "Tour notes saved!",
  },
  es: {
    button: "Guardar notas del tour",
    emailOption: "Enviar por correo",
    downloadOption: "Descargar como PDF",
    copyOption: "Copiar al portapapeles",
    success: "¡Notas del tour guardadas!",
  },
  he: {
    button: "שמור הערות סיור",
    emailOption: "שלח לאימייל",
    downloadOption: "הורד כ-PDF",
    copyOption: "העתק ללוח",
    success: "הערות הסיור נשמרו!",
  },
};

/** Scenario 42: Per-stop content reporting */
export type ReportCategory = "factual_error" | "outdated_info" | "missing_context" | "offensive" | "other";

export interface ContentReport {
  stopIndex: number;
  stopTitle: string;
  category: ReportCategory;
  details: string;
  museumId: string;
  timestamp: string;
}

export const REPORT_CATEGORIES: { id: ReportCategory; label: Record<string, string> }[] = [
  { id: "factual_error", label: { en: "Factual error", es: "Error factual", he: "טעות עובדתית" } },
  { id: "outdated_info", label: { en: "Outdated information", es: "Información desactualizada", he: "מידע מיושן" } },
  { id: "missing_context", label: { en: "Missing important context", es: "Falta contexto importante", he: "חסר הקשר חשוב" } },
  { id: "offensive", label: { en: "Offensive content", es: "Contenido ofensivo", he: "תוכן פוגעני" } },
  { id: "other", label: { en: "Other issue", es: "Otro problema", he: "בעיה אחרת" } },
];

export function createContentReport(
  stopIndex: number,
  stopTitle: string,
  category: ReportCategory,
  details: string,
  museumId: string,
): ContentReport {
  return {
    stopIndex,
    stopTitle,
    category,
    details,
    museumId,
    timestamp: new Date().toISOString(),
  };
}

// =============================================================================
// H. DEVICE ADAPTATION (Scenarios 32, 33)
// =============================================================================

/** Scenario 32: Small screen detection */
export function isSmallScreen(): boolean {
  if (typeof window === "undefined") return false;
  return window.innerWidth < 375;
}

export function getGuideGridColumns(): number {
  return isSmallScreen() ? 1 : 2;
}

/** Scenario 33: Audio pre-buffering config */
export interface AudioBufferingConfig {
  preBufferStops: number;
  showBufferIndicator: boolean;
  fallbackToTextOnDisconnect: boolean;
  reconnectAttempts: number;
}

export function getAudioBufferingConfig(deviceTier: "high" | "medium" | "low"): AudioBufferingConfig {
  switch (deviceTier) {
    case "low":
      return { preBufferStops: 1, showBufferIndicator: true, fallbackToTextOnDisconnect: true, reconnectAttempts: 2 };
    case "medium":
      return { preBufferStops: 2, showBufferIndicator: true, fallbackToTextOnDisconnect: true, reconnectAttempts: 3 };
    case "high":
      return { preBufferStops: 3, showBufferIndicator: false, fallbackToTextOnDisconnect: true, reconnectAttempts: 5 };
  }
}

// =============================================================================
// I. TRUST & PREVIEW (Scenarios 6, 10, 47, 48, 49)
// =============================================================================

/** Scenario 6: Unsupported museum — give hope */
export interface UnsupportedMuseumInfo {
  requestCount: number;
  estimatedAddDate: string | null;
  offerGeneralMode: boolean;
  message: Record<string, string>;
}

export function getUnsupportedMuseumMessage(museumName: string, lang: string = "en"): UnsupportedMuseumInfo {
  const msgs: Record<string, string> = {
    en: `${museumName} isn't in our system yet, but we're growing fast. We can still give you a general voice guide using public information about this museum's collection.`,
    es: `${museumName} aún no está en nuestro sistema, pero crecemos rápido. Podemos darte una guía de voz general usando información pública de la colección.`,
    he: `${museumName} עדיין לא במערכת שלנו, אבל אנחנו גדלים מהר. נוכל לתת לך מדריך קולי כללי בעזרת מידע ציבורי על האוסף.`,
  };

  return {
    requestCount: 0,
    estimatedAddDate: null,
    offerGeneralMode: true,
    message: { en: msgs.en, es: msgs.es, he: msgs.he },
  };
}

/** Scenario 10: Preview / demo mode */
export const PREVIEW_MODE_LABELS: Record<string, {
  button: string;
  description: string;
  disclaimer: string;
}> = {
  en: {
    button: "Preview a sample",
    description: "Hear a 30-second narration sample before starting your tour",
    disclaimer: "This is a preview — start a full tour for the complete experience",
  },
  es: {
    button: "Vista previa",
    description: "Escucha una muestra de 30 segundos antes de empezar",
    disclaimer: "Esto es una vista previa — inicia un tour completo para la experiencia completa",
  },
  he: {
    button: "תצוגה מקדימה",
    description: "שמע דוגמת הקראה של 30 שניות לפני שמתחילים",
    disclaimer: "זו תצוגה מקדימה — התחל סיור מלא לחוויה המלאה",
  },
};

/** Scenario 49: Preview from home mode */
export const HOME_PREVIEW_LABELS: Record<string, {
  toggle: string;
  description: string;
  badge: string;
}> = {
  en: {
    toggle: "I'm not at the museum yet",
    description: "Preview tour content as a reading document with images. Walking directions will be added when you arrive.",
    badge: "Preview mode — visit the museum to start the full experience",
  },
  es: {
    toggle: "Aún no estoy en el museo",
    description: "Vista previa del contenido como documento de lectura con imágenes.",
    badge: "Modo vista previa — visita el museo para la experiencia completa",
  },
  he: {
    toggle: "אני עדיין לא במוזיאון",
    description: "תצוגה מקדימה של תוכן הסיור כמסמך קריאה עם תמונות.",
    badge: "מצב תצוגה מקדימה — בקר במוזיאון לחוויה המלאה",
  },
};

// =============================================================================
// J. WALKING DISTANCE (Scenario 28)
// =============================================================================

export interface WalkingDistanceEstimate {
  totalMeters: number;
  totalMinutes: number;
  perStopAvgMeters: number;
  label: Record<string, string>;
}

export function estimateWalkingDistance(
  tourDurationMin: number,
  stopCount: number,
  mobilityMode: boolean = false,
): WalkingDistanceEstimate {
  const avgMetersPerStop = mobilityMode ? 50 : 100;
  const walkingSpeedMPerMin = mobilityMode ? 30 : 60;

  const totalMeters = stopCount * avgMetersPerStop;
  const totalMinutes = Math.round(totalMeters / walkingSpeedMPerMin);

  return {
    totalMeters,
    totalMinutes,
    perStopAvgMeters: avgMetersPerStop,
    label: {
      en: `~${totalMeters}m total walking (${totalMinutes} min)`,
      es: `~${totalMeters}m de caminata total (${totalMinutes} min)`,
      he: `~${totalMeters}מ׳ הליכה סה״כ (${totalMinutes} דק׳)`,
    },
  };
}

// =============================================================================
// BARREL EXPORT
// =============================================================================

export {
  VISITOR_SCENARIOS,
  getScenarioStats,
  getScenariosByPriority,
  getScenariosByCategory,
} from "./visitor-scenarios";
