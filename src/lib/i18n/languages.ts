/**
 * Supported languages
 */
export type Language = "en" | "es" | "he";

export const SUPPORTED_LANGUAGES: Language[] = ["en", "es", "he"];

export const LANGUAGE_NAMES: Record<Language, string> = {
  en: "English",
  es: "Español",
  he: "עברית",
};

export const LANGUAGE_FLAGS: Record<Language, string> = {
  en: "🇺🇸",
  es: "🇪🇸",
  he: "🇮🇱",
};

/**
 * Language codes for TTS providers (BCP 47)
 */
export const LANGUAGE_TTS_CODES: Record<Language, string> = {
  en: "en-US",
  es: "es-ES",
  he: "he-IL",
};

/**
 * RTL languages
 */
export const RTL_LANGUAGES: Language[] = ["he"];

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
    placeholder: string;
    confidence: string;
    sources: string;
    noSources: string;
    whatThisMeans: string;
    verifiedInfo: string;
    webInfo: string;
    generalInfo: string;
    placeholderInfo: string;
  };
  
  // Errors
  errors: {
    somethingWentWrong: string;
    tryAgain: string;
    failedToLoad: string;
  };
}

export const translations: Record<Language, Translations> = {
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
      subtitle: "Find a museum and we'll create a personalized audio guide",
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
      placeholder: "Placeholder",
      confidence: "Confidence",
      sources: "Sources",
      noSources: "No sources available for this content.",
      whatThisMeans: "What this means",
      verifiedInfo: "This information comes directly from official museum sources and has been verified.",
      webInfo: "This information was gathered from reputable web sources but may not be officially verified by the museum.",
      generalInfo: "This is general information based on art history knowledge. It may not reflect the museum's official interpretation.",
      placeholderInfo: "This is placeholder content. The actual information is being sourced.",
    },
    errors: {
      somethingWentWrong: "Something went wrong",
      tryAgain: "Try Again",
      failedToLoad: "Failed to load",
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
      subtitle: "Encuentra un museo y crearemos una guía de audio personalizada",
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
      placeholder: "Marcador de Posición",
      confidence: "Confianza",
      sources: "Fuentes",
      noSources: "No hay fuentes disponibles para este contenido.",
      whatThisMeans: "Qué significa esto",
      verifiedInfo: "Esta información proviene directamente de fuentes oficiales del museo y ha sido verificada.",
      webInfo: "Esta información fue recopilada de fuentes web confiables pero puede no estar oficialmente verificada por el museo.",
      generalInfo: "Esta es información general basada en conocimiento de historia del arte. Puede no reflejar la interpretación oficial del museo.",
      placeholderInfo: "Este es contenido de marcador de posición. La información real se está obteniendo.",
    },
    errors: {
      somethingWentWrong: "Algo salió mal",
      tryAgain: "Intentar de Nuevo",
      failedToLoad: "Error al cargar",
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
      subtitle: "מצא מוזיאון ונייצר לך מדריך אודיו מותאם אישית",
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
      placeholder: "מציין מקום",
      confidence: "רמת ביטחון",
      sources: "מקורות",
      noSources: "אין מקורות זמינים לתוכן זה.",
      whatThisMeans: "מה זה אומר",
      verifiedInfo: "מידע זה מגיע ישירות ממקורות רשמיים של המוזיאון ואומת.",
      webInfo: "מידע זה נאסף ממקורות אינטרנטיים אמינים אך ייתכן שלא אומת רשמית על ידי המוזיאון.",
      generalInfo: "זהו מידע כללי המבוסס על ידע בהיסטוריה של האמנות. ייתכן שאינו משקף את הפרשנות הרשמית של המוזיאון.",
      placeholderInfo: "זהו תוכן זמני. המידע האמיתי נמצא בתהליך השגה.",
    },
    errors: {
      somethingWentWrong: "משהו השתבש",
      tryAgain: "נסה שוב",
      failedToLoad: "הטעינה נכשלה",
    },
  },
};
