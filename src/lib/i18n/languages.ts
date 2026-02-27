/**
 * Core content language — used by all tour content generation, narratives,
 * templates, and spoken scripts. These languages have FULL content templates.
 */
export type Language = "en" | "es" | "he";

/**
 * UI language — all languages available in the interface.
 * Languages beyond the static four use dynamic translation (DeepL / LibreTranslate).
 */
export type UILanguage =
  | Language | "fr"
  | "de" | "it" | "ja" | "zh" | "ko"
  | "ar" | "hi" | "ru" | "pt" | "nl" | "tr"
  | "th" | "pl" | "id" | "vi" | "sv" | "el";

/**
 * Languages with hand-crafted, static UI translations.
 */
export const STATIC_LANGUAGES: UILanguage[] = ["en", "es", "fr", "he"];

/**
 * All languages the UI supports (static + dynamically translated).
 */
export const SUPPORTED_LANGUAGES: UILanguage[] = [
  "en", "es", "fr", "he",
  "de", "it", "ja", "zh", "ko",
  "ar", "hi", "ru", "pt", "nl", "tr",
  "th", "pl", "id", "vi", "sv", "el",
];

/**
 * Languages with full narration content (templates, spoken scripts, etc.).
 */
export const CONTENT_LANGUAGES: Language[] = ["en", "es", "he"];

/**
 * Convert a UILanguage to a content Language.
 * Languages without full content templates fall back to English.
 */
export function toContentLanguage(lang: UILanguage): Language {
  if (lang === "es" || lang === "he") return lang;
  return "en";
}

export const LANGUAGE_NAMES: Record<UILanguage, string> = {
  en: "English",
  es: "Español",
  fr: "Français",
  he: "עברית",
  de: "Deutsch",
  it: "Italiano",
  ja: "日本語",
  zh: "中文",
  ko: "한국어",
  ar: "العربية",
  hi: "हिन्दी",
  ru: "Русский",
  pt: "Português",
  nl: "Nederlands",
  tr: "Türkçe",
  th: "ภาษาไทย",
  pl: "Polski",
  id: "Bahasa Indonesia",
  vi: "Tiếng Việt",
  sv: "Svenska",
  el: "Ελληνικά",
};

export const LANGUAGE_FLAGS: Record<UILanguage, string> = {
  en: "🇺🇸",
  es: "🇪🇸",
  fr: "🇫🇷",
  he: "🇮🇱",
  de: "🇩🇪",
  it: "🇮🇹",
  ja: "🇯🇵",
  zh: "🇨🇳",
  ko: "🇰🇷",
  ar: "🇸🇦",
  hi: "🇮🇳",
  ru: "🇷🇺",
  pt: "🇧🇷",
  nl: "🇳🇱",
  tr: "🇹🇷",
  th: "🇹🇭",
  pl: "🇵🇱",
  id: "🇮🇩",
  vi: "🇻🇳",
  sv: "🇸🇪",
  el: "🇬🇷",
};

/**
 * Language codes for TTS providers (BCP 47)
 */
export const LANGUAGE_TTS_CODES: Record<UILanguage, string> = {
  en: "en-US",
  es: "es-ES",
  fr: "fr-FR",
  he: "he-IL",
  de: "de-DE",
  it: "it-IT",
  ja: "ja-JP",
  zh: "zh-CN",
  ko: "ko-KR",
  ar: "ar-SA",
  hi: "hi-IN",
  ru: "ru-RU",
  pt: "pt-BR",
  nl: "nl-NL",
  tr: "tr-TR",
  th: "th-TH",
  pl: "pl-PL",
  id: "id-ID",
  vi: "vi-VN",
  sv: "sv-SE",
  el: "el-GR",
};

/**
 * RTL languages
 */
export const RTL_LANGUAGES: UILanguage[] = ["he", "ar"];

/**
 * Create a language record from an object keyed by Language.
 * This is a typed identity helper so callers can write
 *   langRecord({ en: "Hello", es: "Hola", he: "שלום" })
 * and get back Record<string, T> for indexing by any language string.
 */
export function langRecord<T>(rec: Record<Language, T>): Record<string, T> {
  return rec as Record<string, T>;
}

/**
 * Get the localized value from a language-keyed record, falling back to English.
 * Handles both Language and UILanguage keys safely.
 */
export function getLocalizedTemplate<T>(
  templates: Record<string, T> | Record<Language, T>,
  lang: Language | UILanguage | string,
): T {
  const rec = templates as Record<string, T>;
  return rec[lang] ?? rec.en;
}

/**
 * DeepL language codes differ from BCP 47 in some cases.
 */
export const DEEPL_LANGUAGE_CODES: Record<UILanguage, string> = {
  en: "EN",
  es: "ES",
  fr: "FR",
  he: "EN", // DeepL doesn't support Hebrew — falls back to static
  de: "DE",
  it: "IT",
  ja: "JA",
  zh: "ZH",
  ko: "KO",
  ar: "AR",
  hi: "HI",
  ru: "RU",
  pt: "PT-BR",
  nl: "NL",
  tr: "TR",
  th: "EN", // DeepL doesn't support Thai — use Google/Libre fallback
  pl: "PL",
  id: "ID",
  vi: "EN", // DeepL doesn't support Vietnamese — use fallback
  sv: "SV",
  el: "EL",
};

/**
 * Translation keys and their values for each language
 */
export interface Translations {
  // Common
  common: {
    loading: string;
    error: string;
    retry: string;
    close: string;
    back: string;
    next: string;
    previous: string;
    cancel: string;
    confirm: string;
    save: string;
    done: string;
  };
  
  // Start page
  start: {
    title: string;
    subtitle: string;
    betaBadge: string;
    aiPowered: string;
    availableMuseums: string;
    moreMuseumsSoon: string;
    orSearchBelow: string;
    nearMe: string;
    searchPlaceholder: string;
    durationLabel: string;
    vibeLabel: string;
    startTour: string;
    resumeTour: string;
    buildingTour: string;
    resolvingMuseum: string;
    syncingData: string;
    generatingTour: string;
    tourReady: string;
    quickVisit: string;
    standardTour: string;
    deepDive: string;
    mustSee: string;
    inDepth: string;
    relaxed: string;
    selectLanguage: string;
  };
  
  // Visit page
  visit: {
    stop: string;
    of: string;
    walkingDirection: string;
    replay: string;
    scan: string;
    scanResults: string;
    detectedText: string;
    foundMatches: string;
    noMatches: string;
    scanError: string;
    exit: string;
    minutes: string;
    settings: string;
    switchLanguage: string;
    language: string;
    playTour: string;
    pauseTour: string;
  };
  
  // Voice settings
  voice: {
    selectVoice: string;
    voiceStyle: string;
    calm: string;
    warm: string;
    narrator: string;
    professional: string;
    energetic: string;
    male: string;
    female: string;
    neutral: string;
    pacing: string;
    slow: string;
    normal: string;
    fast: string;
    premiumVoice: string;
    browserVoice: string;
  };
  
  // Tour generation
  tour: {
    generating: string;
    failed: string;
    preparing: string;
  };
  
  // Session
  session: {
    loading: string;
    restoring: string;
  };
  
  // Provenance
  provenance: {
    museumVerified: string;
    webSourced: string;
    generalContext: string;
    confidence: string;
    sources: string;
    noSources: string;
    whatThisMeans: string;
    verifiedInfo: string;
    webInfo: string;
    generalInfo: string;
  };
  
  // Errors
  errors: {
    somethingWentWrong: string;
    tryAgain: string;
    failedToLoad: string;
  };
  
  // Accessibility
  accessibility: {
    settings: string;
    captions: string;
    captionsOn: string;
    captionsOff: string;
    transcript: string;
    downloadTranscript: string;
    audioDescription: string;
    audioDescriptionOn: string;
    audioDescriptionOff: string;
    switchLanguageMidTour: string;
    languageChanged: string;
    fontSize: string;
    highContrast: string;
    simplifiedLanguage: string;
    screenReader: string;
  };
}

/**
 * Static translations — hand-crafted for en/es/fr/he.
 * Other languages are translated dynamically via the translation API.
 */
export type StaticLanguage = "en" | "es" | "fr" | "he";

export const translations: Record<StaticLanguage, Translations> = {
  en: {
    common: {
      loading: "Loading...",
      error: "Error",
      retry: "Retry",
      close: "Close",
      back: "Back",
      next: "Next",
      previous: "Previous",
      cancel: "Cancel",
      confirm: "Confirm",
      save: "Save",
      done: "Done",
    },
    start: {
      title: "Start Your Tour",
      subtitle: "AI-powered audio tours for museum visitors",
      betaBadge: "Beta",
      aiPowered: "AI-Powered",
      availableMuseums: "Available museums",
      moreMuseumsSoon: "More museums coming soon",
      orSearchBelow: "Or search for a museum",
      nearMe: "Use my location",
      searchPlaceholder: "Search museums...",
      durationLabel: "Duration",
      vibeLabel: "Tour Style",
      startTour: "Start Tour",
      resumeTour: "Resume Tour",
      buildingTour: "Building your tour...",
      resolvingMuseum: "Finding museum...",
      syncingData: "Loading exhibits...",
      generatingTour: "Creating your tour...",
      tourReady: "Tour ready!",
      quickVisit: "Quick visit",
      standardTour: "Standard tour",
      deepDive: "Deep dive",
      mustSee: "Must-see masterpieces",
      inDepth: "In-depth stories",
      relaxed: "Relaxed exploration",
      selectLanguage: "Language",
    },
    visit: {
      stop: "Stop",
      of: "of",
      walkingDirection: "Walking Direction",
      replay: "Replay",
      scan: "Scan",
      scanResults: "Scan Results",
      detectedText: "Detected Text",
      foundMatches: "Found {count} match{plural}",
      noMatches: "No matches found. Try scanning a clearer image or a different exhibit label.",
      scanError: "Scan Error",
      exit: "Exit",
      minutes: "min",
      settings: "Settings",
      switchLanguage: "Switch Language",
      language: "Language",
      playTour: "Play tour",
      pauseTour: "Pause tour",
    },
    voice: {
      selectVoice: "Select Voice",
      voiceStyle: "Voice Style",
      calm: "Calm",
      warm: "Warm",
      narrator: "Storyteller",
      professional: "Professional",
      energetic: "Energetic",
      male: "Male",
      female: "Female",
      neutral: "Neutral",
      pacing: "Pacing",
      slow: "Slow",
      normal: "Normal",
      fast: "Fast",
      premiumVoice: "Premium Voice",
      browserVoice: "Browser Voice",
    },
    tour: {
      generating: "Generating tour...",
      failed: "Tour could not be created",
      preparing: "Preparing your tour...",
    },
    session: {
      loading: "Loading Your Session",
      restoring: "Restoring your progress...",
    },
    provenance: {
      museumVerified: "Museum Verified",
      webSourced: "Web Sourced",
      generalContext: "General Context",
      confidence: "Confidence",
      sources: "Sources",
      noSources: "No sources available for this content.",
      whatThisMeans: "What this means",
      verifiedInfo: "This information comes directly from official museum sources and has been verified.",
      webInfo: "This information was gathered from reputable web sources but may not be officially verified by the museum.",
      generalInfo: "This is general information based on art history knowledge. It may not reflect the museum's official interpretation.",
    },
    errors: {
      somethingWentWrong: "Something went wrong",
      tryAgain: "Try Again",
      failedToLoad: "Failed to load",
    },
    accessibility: {
      settings: "Accessibility Settings",
      captions: "Captions",
      captionsOn: "Captions enabled",
      captionsOff: "Captions disabled",
      transcript: "Full Transcript",
      downloadTranscript: "Download Transcript",
      audioDescription: "Audio Descriptions",
      audioDescriptionOn: "Audio descriptions enabled — you will hear detailed descriptions of artworks",
      audioDescriptionOff: "Audio descriptions disabled",
      switchLanguageMidTour: "Switch language",
      languageChanged: "Language changed to {language}. New narration will use the selected language.",
      fontSize: "Font Size",
      highContrast: "High Contrast",
      simplifiedLanguage: "Simplified Language",
      screenReader: "Screen Reader Optimized",
    },
  },
  es: {
    common: {
      loading: "Cargando...",
      error: "Error",
      retry: "Reintentar",
      close: "Cerrar",
      back: "Atrás",
      next: "Siguiente",
      previous: "Anterior",
      cancel: "Cancelar",
      confirm: "Confirmar",
      save: "Guardar",
      done: "Hecho",
    },
    start: {
      title: "Inicia Tu Recorrido",
      subtitle: "Recorridos de audio con IA para visitantes de museos",
      betaBadge: "Beta",
      aiPowered: "Con IA",
      availableMuseums: "Museos disponibles",
      moreMuseumsSoon: "Más museos próximamente",
      orSearchBelow: "O busca un museo",
      nearMe: "Usar mi ubicación",
      searchPlaceholder: "Buscar museos...",
      durationLabel: "Duración",
      vibeLabel: "Estilo de Recorrido",
      startTour: "Iniciar Recorrido",
      resumeTour: "Reanudar Recorrido",
      buildingTour: "Creando tu recorrido...",
      resolvingMuseum: "Buscando museo...",
      syncingData: "Cargando exposiciones...",
      generatingTour: "Creando tu recorrido...",
      tourReady: "¡Recorrido listo!",
      quickVisit: "Visita rápida",
      standardTour: "Recorrido estándar",
      deepDive: "Inmersión profunda",
      mustSee: "Obras maestras imprescindibles",
      inDepth: "Historias detalladas",
      relaxed: "Exploración relajada",
      selectLanguage: "Idioma",
    },
    visit: {
      stop: "Parada",
      of: "de",
      walkingDirection: "Dirección",
      replay: "Repetir",
      scan: "Escanear",
      scanResults: "Resultados del Escaneo",
      detectedText: "Texto Detectado",
      foundMatches: "Se encontraron {count} coincidencia{plural}",
      noMatches: "No se encontraron coincidencias. Intenta escanear una imagen más clara o una etiqueta diferente.",
      scanError: "Error de Escaneo",
      exit: "Salir",
      minutes: "min",
      settings: "Configuración",
      switchLanguage: "Cambiar Idioma",
      language: "Idioma",
      playTour: "Reproducir recorrido",
      pauseTour: "Pausar recorrido",
    },
    voice: {
      selectVoice: "Seleccionar Voz",
      voiceStyle: "Estilo de Voz",
      calm: "Tranquilo",
      warm: "Cálido",
      narrator: "Narrador",
      professional: "Profesional",
      energetic: "Enérgico",
      male: "Masculino",
      female: "Femenino",
      neutral: "Neutral",
      pacing: "Ritmo",
      slow: "Lento",
      normal: "Normal",
      fast: "Rápido",
      premiumVoice: "Voz Premium",
      browserVoice: "Voz del Navegador",
    },
    tour: {
      generating: "Generando recorrido...",
      failed: "Error al generar el recorrido",
      preparing: "Preparando tu recorrido...",
    },
    session: {
      loading: "Cargando Tu Sesión",
      restoring: "Restaurando tu progreso...",
    },
    provenance: {
      museumVerified: "Verificado por el Museo",
      webSourced: "Fuente Web",
      generalContext: "Contexto General",
      confidence: "Confianza",
      sources: "Fuentes",
      noSources: "No hay fuentes disponibles para este contenido.",
      whatThisMeans: "Qué significa esto",
      verifiedInfo: "Esta información proviene directamente de fuentes oficiales del museo y ha sido verificada.",
      webInfo: "Esta información fue recopilada de fuentes web confiables pero puede no estar oficialmente verificada por el museo.",
      generalInfo: "Esta es información general basada en conocimiento de historia del arte. Puede no reflejar la interpretación oficial del museo.",
    },
    errors: {
      somethingWentWrong: "Algo salió mal",
      tryAgain: "Intentar de Nuevo",
      failedToLoad: "Error al cargar",
    },
    accessibility: {
      settings: "Configuración de accesibilidad",
      captions: "Subtítulos",
      captionsOn: "Subtítulos activados",
      captionsOff: "Subtítulos desactivados",
      transcript: "Transcripción completa",
      downloadTranscript: "Descargar transcripción",
      audioDescription: "Audiodescripciones",
      audioDescriptionOn: "Audiodescripciones activadas — escucharás descripciones detalladas de las obras",
      audioDescriptionOff: "Audiodescripciones desactivadas",
      switchLanguageMidTour: "Cambiar idioma",
      languageChanged: "Idioma cambiado a {language}. La nueva narración usará el idioma seleccionado.",
      fontSize: "Tamaño de fuente",
      highContrast: "Alto contraste",
      simplifiedLanguage: "Lenguaje simplificado",
      screenReader: "Optimizado para lector de pantalla",
    },
  },
  he: {
    common: {
      loading: "טוען...",
      error: "שגיאה",
      retry: "נסה שוב",
      close: "סגור",
      back: "חזרה",
      next: "הבא",
      previous: "הקודם",
      cancel: "בטל",
      confirm: "אשר",
      save: "שמור",
      done: "סיום",
    },
    start: {
      title: "התחל את הסיור שלך",
      subtitle: "סיורי אודיו מונעים בינה מלאכותית למבקרי מוזיאונים",
      betaBadge: "בטא",
      aiPowered: "מונע ב-AI",
      availableMuseums: "מוזיאונים זמינים",
      moreMuseumsSoon: "עוד מוזיאונים בקרוב",
      orSearchBelow: "או חפש מוזיאון",
      nearMe: "השתמש במיקום שלי",
      searchPlaceholder: "חפש מוזיאונים...",
      durationLabel: "משך",
      vibeLabel: "סגנון הסיור",
      startTour: "התחל סיור",
      resumeTour: "המשך סיור",
      buildingTour: "בונה את הסיור שלך...",
      resolvingMuseum: "מחפש מוזיאון...",
      syncingData: "טוען תערוכות...",
      generatingTour: "יוצר את הסיור שלך...",
      tourReady: "הסיור מוכן!",
      quickVisit: "ביקור קצר",
      standardTour: "סיור רגיל",
      deepDive: "סיור מעמיק",
      mustSee: "יצירות מופת חובה",
      inDepth: "סיפורים מעמיקים",
      relaxed: "חקירה רגועה",
      selectLanguage: "שפה",
    },
    visit: {
      stop: "תחנה",
      of: "מתוך",
      walkingDirection: "הוראות הליכה",
      replay: "נגן שוב",
      scan: "סרוק",
      scanResults: "תוצאות סריקה",
      detectedText: "טקסט שזוהה",
      foundMatches: "נמצאו {count} התאמות",
      noMatches: "לא נמצאו התאמות. נסה לסרוק תמונה ברורה יותר או תווית אחרת.",
      scanError: "שגיאת סריקה",
      exit: "יציאה",
      minutes: "דקות",
      settings: "הגדרות",
      switchLanguage: "החלף שפה",
      language: "שפה",
      playTour: "נגן סיור",
      pauseTour: "השהה סיור",
    },
    voice: {
      selectVoice: "בחר קול",
      voiceStyle: "סגנון קול",
      calm: "רגוע",
      warm: "חם",
      narrator: "מספר סיפורים",
      professional: "מקצועי",
      energetic: "אנרגטי",
      male: "גברי",
      female: "נשי",
      neutral: "ניטרלי",
      pacing: "קצב",
      slow: "איטי",
      normal: "רגיל",
      fast: "מהיר",
      premiumVoice: "קול פרימיום",
      browserVoice: "קול דפדפן",
    },
    tour: {
      generating: "מייצר סיור...",
      failed: "יצירת הסיור נכשלה",
      preparing: "מכין את הסיור שלך...",
    },
    session: {
      loading: "טוען את ההפעלה שלך",
      restoring: "משחזר את ההתקדמות שלך...",
    },
    provenance: {
      museumVerified: "מאומת על ידי המוזיאון",
      webSourced: "מקור אינטרנטי",
      generalContext: "הקשר כללי",
      confidence: "רמת ביטחון",
      sources: "מקורות",
      noSources: "אין מקורות זמינים לתוכן זה.",
      whatThisMeans: "מה זה אומר",
      verifiedInfo: "מידע זה מגיע ישירות ממקורות רשמיים של המוזיאון ואומת.",
      webInfo: "מידע זה נאסף ממקורות אינטרנטיים אמינים אך ייתכן שלא אומת רשמית על ידי המוזיאון.",
      generalInfo: "זהו מידע כללי המבוסס על ידע בהיסטוריה של האמנות. ייתכן שאינו משקף את הפרשנות הרשמית של המוזיאון.",
    },
    errors: {
      somethingWentWrong: "משהו השתבש",
      tryAgain: "נסה שוב",
      failedToLoad: "הטעינה נכשלה",
    },
    accessibility: {
      settings: "הגדרות נגישות",
      captions: "כתוביות",
      captionsOn: "כתוביות מופעלות",
      captionsOff: "כתוביות כבויות",
      transcript: "תמליל מלא",
      downloadTranscript: "הורד תמליל",
      audioDescription: "תיאורי אודיו",
      audioDescriptionOn: "תיאורי אודיו מופעלים — תשמע תיאורים מפורטים של יצירות אמנות",
      audioDescriptionOff: "תיאורי אודיו כבויים",
      switchLanguageMidTour: "החלף שפה",
      languageChanged: "השפה שונתה ל{language}. הקריינות החדשה תשתמש בשפה שנבחרה.",
      fontSize: "גודל גופן",
      highContrast: "ניגודיות גבוהה",
      simplifiedLanguage: "שפה פשוטה",
      screenReader: "מותאם לקורא מסך",
    },
  },
  fr: {
    common: {
      loading: "Chargement...",
      error: "Erreur",
      retry: "Réessayer",
      close: "Fermer",
      back: "Retour",
      next: "Suivant",
      previous: "Précédent",
      cancel: "Annuler",
      confirm: "Confirmer",
      save: "Enregistrer",
      done: "Terminé",
    },
    start: {
      title: "Commencez Votre Visite",
      subtitle: "Audioguides alimentés par l'IA pour les visiteurs de musées",
      betaBadge: "Bêta",
      aiPowered: "Propulsé par l'IA",
      availableMuseums: "Musées disponibles",
      moreMuseumsSoon: "Plus de musées bientôt",
      orSearchBelow: "Ou recherchez un musée",
      nearMe: "Utiliser ma position",
      searchPlaceholder: "Rechercher des musées...",
      durationLabel: "Durée",
      vibeLabel: "Style de Visite",
      startTour: "Commencer la Visite",
      resumeTour: "Reprendre la Visite",
      buildingTour: "Création de votre visite...",
      resolvingMuseum: "Recherche du musée...",
      syncingData: "Chargement des expositions...",
      generatingTour: "Création de votre visite...",
      tourReady: "Visite prête !",
      quickVisit: "Visite rapide",
      standardTour: "Visite standard",
      deepDive: "Visite approfondie",
      mustSee: "Chefs-d'œuvre incontournables",
      inDepth: "Histoires détaillées",
      relaxed: "Exploration détendue",
      selectLanguage: "Langue",
    },
    visit: {
      stop: "Étape",
      of: "sur",
      walkingDirection: "Direction",
      replay: "Rejouer",
      scan: "Scanner",
      scanResults: "Résultats du Scan",
      detectedText: "Texte Détecté",
      foundMatches: "{count} correspondance{plural} trouvée{plural}",
      noMatches: "Aucune correspondance trouvée. Essayez de scanner une image plus nette ou une autre étiquette.",
      scanError: "Erreur de Scan",
      exit: "Quitter",
      minutes: "min",
      settings: "Paramètres",
      switchLanguage: "Changer de Langue",
      language: "Langue",
      playTour: "Lancer la visite",
      pauseTour: "Mettre en pause",
    },
    voice: {
      selectVoice: "Choisir la Voix",
      voiceStyle: "Style de Voix",
      calm: "Calme",
      warm: "Chaleureuse",
      narrator: "Conteur",
      professional: "Professionnelle",
      energetic: "Énergique",
      male: "Masculine",
      female: "Féminine",
      neutral: "Neutre",
      pacing: "Rythme",
      slow: "Lent",
      normal: "Normal",
      fast: "Rapide",
      premiumVoice: "Voix Premium",
      browserVoice: "Voix du Navigateur",
    },
    tour: {
      generating: "Génération de la visite...",
      failed: "La visite n'a pas pu être créée",
      preparing: "Préparation de votre visite...",
    },
    session: {
      loading: "Chargement de Votre Session",
      restoring: "Restauration de votre progression...",
    },
    provenance: {
      museumVerified: "Vérifié par le Musée",
      webSourced: "Source Web",
      generalContext: "Contexte Général",
      confidence: "Confiance",
      sources: "Sources",
      noSources: "Aucune source disponible pour ce contenu.",
      whatThisMeans: "Ce que cela signifie",
      verifiedInfo: "Cette information provient directement de sources officielles du musée et a été vérifiée.",
      webInfo: "Cette information a été recueillie à partir de sources web fiables mais n'a peut-être pas été vérifiée officiellement par le musée.",
      generalInfo: "Il s'agit d'informations générales basées sur des connaissances en histoire de l'art. Elles peuvent ne pas refléter l'interprétation officielle du musée.",
    },
    errors: {
      somethingWentWrong: "Quelque chose s'est mal passé",
      tryAgain: "Réessayer",
      failedToLoad: "Échec du chargement",
    },
    accessibility: {
      settings: "Paramètres d'accessibilité",
      captions: "Sous-titres",
      captionsOn: "Sous-titres activés",
      captionsOff: "Sous-titres désactivés",
      transcript: "Transcription complète",
      downloadTranscript: "Télécharger la transcription",
      audioDescription: "Audiodescriptions",
      audioDescriptionOn: "Audiodescriptions activées — vous entendrez des descriptions détaillées des œuvres",
      audioDescriptionOff: "Audiodescriptions désactivées",
      switchLanguageMidTour: "Changer de langue",
      languageChanged: "Langue changée en {language}. La nouvelle narration utilisera la langue sélectionnée.",
      fontSize: "Taille de police",
      highContrast: "Contraste élevé",
      simplifiedLanguage: "Langage simplifié",
      screenReader: "Optimisé pour lecteur d'écran",
    },
  },
};
