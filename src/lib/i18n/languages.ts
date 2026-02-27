/**
 * All supported content languages — used by tour content generation,
 * narratives, templates, spoken scripts, and UI.
 */
export type Language = "en" | "es" | "he" | "fr" | "de" | "zh" | "ja" | "ar";

/**
 * UI language — same as Language (all languages have full support).
 */
export type UILanguage = Language;

/**
 * Compile-time guarantee that a record covers every Language.
 * Use this instead of raw Record<Language, T> for all template dictionaries.
 */
export type FullLanguageRecord<T> = Record<Language, T>;

/**
 * All languages ordered for iteration.
 */
export const ALL_LANGUAGES: Language[] = ["en", "es", "he", "fr", "de", "zh", "ja", "ar"];

/**
 * All languages the UI supports.
 */
export const SUPPORTED_LANGUAGES: Language[] = ALL_LANGUAGES;

/**
 * Languages with full narration content (templates, spoken scripts, etc.).
 */
export const CONTENT_LANGUAGES: Language[] = ALL_LANGUAGES;

/**
 * Convert any Language to a content Language.
 * With all 8 languages supported, this is now the identity function.
 */
export function toContentLanguage(lang: Language): Language {
  return lang;
}

/**
 * Safely look up a value from a language-keyed record with English fallback.
 * Handles cases where a record might have been cast from a partial object.
 */
export function getLocalizedTemplate<T>(
  templates: Record<string, T>,
  language: string,
): T {
  return templates[language] ?? templates.en;
}

/**
 * Build a FullLanguageRecord from a partial set of entries.
 * Missing languages automatically inherit the English value.
 */
export function langRecord<T>(
  entries: { en: T } & Partial<Record<Language, T>>,
): FullLanguageRecord<T> {
  return {
    en: entries.en,
    es: entries.es ?? entries.en,
    he: entries.he ?? entries.en,
    fr: entries.fr ?? entries.en,
    de: entries.de ?? entries.en,
    zh: entries.zh ?? entries.en,
    ja: entries.ja ?? entries.en,
    ar: entries.ar ?? entries.en,
  };
}

/**
 * Build a map of FullLanguageRecords from a keyed object.
 * Each value must have at least an `en` entry; missing languages inherit English.
 */
export function langRecordMap<K extends string, T>(
  entries: Record<K, { en: T } & Partial<Record<Language, T>>>,
): Record<K, FullLanguageRecord<T>> {
  const result = {} as Record<K, FullLanguageRecord<T>>;
  for (const key of Object.keys(entries) as K[]) {
    result[key] = langRecord(entries[key]);
  }
  return result;
}

export const LANGUAGE_NAMES: FullLanguageRecord<string> = {
  en: "English",
  es: "Español",
  fr: "Français",
  he: "עברית",
  de: "Deutsch",
  zh: "中文",
  ja: "日本語",
  ar: "العربية",
};

export const LANGUAGE_FLAGS: FullLanguageRecord<string> = {
  en: "🇺🇸",
  es: "🇪🇸",
  fr: "🇫🇷",
  he: "🇮🇱",
  de: "🇩🇪",
  zh: "🇨🇳",
  ja: "🇯🇵",
  ar: "🇸🇦",
};

/**
 * Language codes for TTS providers (BCP 47)
 */
export const LANGUAGE_TTS_CODES: FullLanguageRecord<string> = {
  en: "en-US",
  es: "es-ES",
  fr: "fr-FR",
  he: "he-IL",
  de: "de-DE",
  zh: "zh-CN",
  ja: "ja-JP",
  ar: "ar-SA",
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
 * Full language record type helper — maps all UILanguages to a type,
 * but values may be partial (falls back via getLocalizedTemplate).
 */
export type FullLanguageRecord<T> = Record<string, T>;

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

export const translations: FullLanguageRecord<Translations> = {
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
  de: {
    common: {
      loading: "Laden...",
      error: "Fehler",
      retry: "Erneut versuchen",
      close: "Schließen",
      back: "Zurück",
      next: "Weiter",
      previous: "Zurück",
      cancel: "Abbrechen",
      confirm: "Bestätigen",
      save: "Speichern",
      done: "Fertig",
    },
    start: {
      title: "Starten Sie Ihre Tour",
      subtitle: "KI-gestützte Audioführungen für Museumsbesucher",
      betaBadge: "Beta",
      aiPowered: "KI-gestützt",
      availableMuseums: "Verfügbare Museen",
      moreMuseumsSoon: "Weitere Museen folgen",
      orSearchBelow: "Oder suchen Sie ein Museum",
      nearMe: "Meinen Standort verwenden",
      searchPlaceholder: "Museen suchen...",
      durationLabel: "Dauer",
      vibeLabel: "Tourstil",
      startTour: "Tour starten",
      resumeTour: "Tour fortsetzen",
      buildingTour: "Ihre Tour wird erstellt...",
      resolvingMuseum: "Museum wird gesucht...",
      syncingData: "Ausstellungen werden geladen...",
      generatingTour: "Ihre Tour wird erstellt...",
      tourReady: "Tour bereit!",
      quickVisit: "Kurzbesuch",
      standardTour: "Standardtour",
      deepDive: "Vertiefung",
      mustSee: "Meisterwerke",
      inDepth: "Ausführliche Geschichten",
      relaxed: "Entspannte Erkundung",
      selectLanguage: "Sprache",
    },
    visit: {
      stop: "Stopp",
      of: "von",
      walkingDirection: "Wegbeschreibung",
      replay: "Wiederholen",
      scan: "Scannen",
      scanResults: "Scan-Ergebnisse",
      detectedText: "Erkannter Text",
      foundMatches: "{count} Treffer gefunden",
      noMatches: "Keine Treffer gefunden. Versuchen Sie ein klareres Bild oder ein anderes Etikett.",
      scanError: "Scan-Fehler",
      exit: "Beenden",
      minutes: "Min",
      settings: "Einstellungen",
      switchLanguage: "Sprache wechseln",
      language: "Sprache",
      playTour: "Tour abspielen",
      pauseTour: "Tour pausieren",
    },
    voice: {
      selectVoice: "Stimme wählen",
      voiceStyle: "Stimmstil",
      calm: "Ruhig",
      warm: "Warm",
      narrator: "Erzähler",
      professional: "Professionell",
      energetic: "Energisch",
      male: "Männlich",
      female: "Weiblich",
      neutral: "Neutral",
      pacing: "Tempo",
      slow: "Langsam",
      normal: "Normal",
      fast: "Schnell",
      premiumVoice: "Premium-Stimme",
      browserVoice: "Browser-Stimme",
    },
    tour: {
      generating: "Tour wird generiert...",
      failed: "Tour konnte nicht erstellt werden",
      preparing: "Ihre Tour wird vorbereitet...",
    },
    session: {
      loading: "Sitzung wird geladen",
      restoring: "Fortschritt wird wiederhergestellt...",
    },
    provenance: {
      museumVerified: "Vom Museum verifiziert",
      webSourced: "Webquelle",
      generalContext: "Allgemeiner Kontext",
      confidence: "Zuverlässigkeit",
      sources: "Quellen",
      noSources: "Keine Quellen für diesen Inhalt verfügbar.",
      whatThisMeans: "Was das bedeutet",
      verifiedInfo: "Diese Information stammt direkt aus offiziellen Museumsquellen und wurde verifiziert.",
      webInfo: "Diese Information wurde aus seriösen Webquellen zusammengetragen, ist aber möglicherweise nicht offiziell vom Museum verifiziert.",
      generalInfo: "Dies sind allgemeine Informationen aus der Kunstgeschichte. Sie spiegeln möglicherweise nicht die offizielle Interpretation des Museums wider.",
    },
    errors: {
      somethingWentWrong: "Etwas ist schiefgelaufen",
      tryAgain: "Erneut versuchen",
      failedToLoad: "Laden fehlgeschlagen",
    },
    accessibility: {
      settings: "Barrierefreiheit",
      captions: "Untertitel",
      captionsOn: "Untertitel aktiviert",
      captionsOff: "Untertitel deaktiviert",
      transcript: "Vollständiges Transkript",
      downloadTranscript: "Transkript herunterladen",
      audioDescription: "Audiobeschreibungen",
      audioDescriptionOn: "Audiobeschreibungen aktiviert — Sie hören detaillierte Beschreibungen der Kunstwerke",
      audioDescriptionOff: "Audiobeschreibungen deaktiviert",
      switchLanguageMidTour: "Sprache wechseln",
      languageChanged: "Sprache geändert zu {language}. Die neue Erzählung verwendet die gewählte Sprache.",
      fontSize: "Schriftgröße",
      highContrast: "Hoher Kontrast",
      simplifiedLanguage: "Vereinfachte Sprache",
      screenReader: "Für Screenreader optimiert",
    },
  },
  zh: {
    common: {
      loading: "加载中...",
      error: "错误",
      retry: "重试",
      close: "关闭",
      back: "返回",
      next: "下一个",
      previous: "上一个",
      cancel: "取消",
      confirm: "确认",
      save: "保存",
      done: "完成",
    },
    start: {
      title: "开始您的导览",
      subtitle: "为博物馆访客提供的AI语音导览",
      betaBadge: "测试版",
      aiPowered: "AI驱动",
      availableMuseums: "可用博物馆",
      moreMuseumsSoon: "更多博物馆即将推出",
      orSearchBelow: "或搜索博物馆",
      nearMe: "使用我的位置",
      searchPlaceholder: "搜索博物馆...",
      durationLabel: "时长",
      vibeLabel: "导览风格",
      startTour: "开始导览",
      resumeTour: "继续导览",
      buildingTour: "正在创建您的导览...",
      resolvingMuseum: "正在查找博物馆...",
      syncingData: "正在加载展品...",
      generatingTour: "正在生成您的导览...",
      tourReady: "导览已就绪！",
      quickVisit: "快速参观",
      standardTour: "标准导览",
      deepDive: "深度探索",
      mustSee: "必看杰作",
      inDepth: "深度故事",
      relaxed: "轻松探索",
      selectLanguage: "语言",
    },
    visit: {
      stop: "站点",
      of: "/",
      walkingDirection: "步行方向",
      replay: "重播",
      scan: "扫描",
      scanResults: "扫描结果",
      detectedText: "识别文字",
      foundMatches: "找到 {count} 个匹配",
      noMatches: "未找到匹配。请尝试扫描更清晰的图片或其他展品标签。",
      scanError: "扫描错误",
      exit: "退出",
      minutes: "分钟",
      settings: "设置",
      switchLanguage: "切换语言",
      language: "语言",
      playTour: "播放导览",
      pauseTour: "暂停导览",
    },
    voice: {
      selectVoice: "选择语音",
      voiceStyle: "语音风格",
      calm: "平静",
      warm: "温暖",
      narrator: "讲述者",
      professional: "专业",
      energetic: "活力",
      male: "男声",
      female: "女声",
      neutral: "中性",
      pacing: "语速",
      slow: "慢速",
      normal: "正常",
      fast: "快速",
      premiumVoice: "高级语音",
      browserVoice: "浏览器语音",
    },
    tour: {
      generating: "正在生成导览...",
      failed: "导览创建失败",
      preparing: "正在准备您的导览...",
    },
    session: {
      loading: "正在加载会话",
      restoring: "正在恢复进度...",
    },
    provenance: {
      museumVerified: "博物馆已验证",
      webSourced: "网络来源",
      generalContext: "一般背景",
      confidence: "可信度",
      sources: "来源",
      noSources: "此内容没有可用来源。",
      whatThisMeans: "这意味着什么",
      verifiedInfo: "此信息直接来自博物馆官方来源并已经过验证。",
      webInfo: "此信息来自可靠的网络来源，但可能未经博物馆官方验证。",
      generalInfo: "这是基于艺术史知识的一般信息，可能不代表博物馆的官方解读。",
    },
    errors: {
      somethingWentWrong: "出了点问题",
      tryAgain: "重试",
      failedToLoad: "加载失败",
    },
    accessibility: {
      settings: "无障碍设置",
      captions: "字幕",
      captionsOn: "字幕已开启",
      captionsOff: "字幕已关闭",
      transcript: "完整文字记录",
      downloadTranscript: "下载文字记录",
      audioDescription: "音频描述",
      audioDescriptionOn: "音频描述已启用——您将听到艺术作品的详细描述",
      audioDescriptionOff: "音频描述已关闭",
      switchLanguageMidTour: "切换语言",
      languageChanged: "语言已切换为{language}。新的解说将使用所选语言。",
      fontSize: "字体大小",
      highContrast: "高对比度",
      simplifiedLanguage: "简化语言",
      screenReader: "屏幕阅读器优化",
    },
  },
  ja: {
    common: {
      loading: "読み込み中...",
      error: "エラー",
      retry: "再試行",
      close: "閉じる",
      back: "戻る",
      next: "次へ",
      previous: "前へ",
      cancel: "キャンセル",
      confirm: "確認",
      save: "保存",
      done: "完了",
    },
    start: {
      title: "ツアーを始めましょう",
      subtitle: "美術館来館者のためのAI音声ガイド",
      betaBadge: "ベータ版",
      aiPowered: "AI搭載",
      availableMuseums: "対応美術館",
      moreMuseumsSoon: "さらに多くの美術館が近日対応予定",
      orSearchBelow: "または美術館を検索",
      nearMe: "現在地を使用",
      searchPlaceholder: "美術館を検索...",
      durationLabel: "所要時間",
      vibeLabel: "ツアースタイル",
      startTour: "ツアー開始",
      resumeTour: "ツアー再開",
      buildingTour: "ツアーを作成中...",
      resolvingMuseum: "美術館を検索中...",
      syncingData: "展示を読み込み中...",
      generatingTour: "ツアーを生成中...",
      tourReady: "ツアー準備完了！",
      quickVisit: "クイック見学",
      standardTour: "スタンダードツアー",
      deepDive: "じっくり鑑賞",
      mustSee: "必見の名作",
      inDepth: "詳しい解説",
      relaxed: "のんびり散策",
      selectLanguage: "言語",
    },
    visit: {
      stop: "ストップ",
      of: "/",
      walkingDirection: "移動案内",
      replay: "リプレイ",
      scan: "スキャン",
      scanResults: "スキャン結果",
      detectedText: "検出テキスト",
      foundMatches: "{count}件のマッチが見つかりました",
      noMatches: "一致するものが見つかりませんでした。より鮮明な画像や別のラベルをスキャンしてください。",
      scanError: "スキャンエラー",
      exit: "終了",
      minutes: "分",
      settings: "設定",
      switchLanguage: "言語を変更",
      language: "言語",
      playTour: "ツアー再生",
      pauseTour: "ツアー一時停止",
    },
    voice: {
      selectVoice: "音声を選択",
      voiceStyle: "音声スタイル",
      calm: "穏やか",
      warm: "温かい",
      narrator: "ナレーター",
      professional: "プロフェッショナル",
      energetic: "活発",
      male: "男性",
      female: "女性",
      neutral: "中性",
      pacing: "テンポ",
      slow: "ゆっくり",
      normal: "普通",
      fast: "速い",
      premiumVoice: "プレミアム音声",
      browserVoice: "ブラウザ音声",
    },
    tour: {
      generating: "ツアーを生成中...",
      failed: "ツアーを作成できませんでした",
      preparing: "ツアーを準備中...",
    },
    session: {
      loading: "セッションを読み込み中",
      restoring: "進捗を復元中...",
    },
    provenance: {
      museumVerified: "美術館認証済み",
      webSourced: "ウェブソース",
      generalContext: "一般的な情報",
      confidence: "信頼度",
      sources: "情報源",
      noSources: "このコンテンツの情報源はありません。",
      whatThisMeans: "これが意味すること",
      verifiedInfo: "この情報は美術館の公式情報源から直接取得され、検証されています。",
      webInfo: "この情報は信頼できるウェブソースから収集されましたが、美術館による公式な検証がされていない可能性があります。",
      generalInfo: "これは美術史の知識に基づく一般的な情報です。美術館の公式な解釈を反映していない場合があります。",
    },
    errors: {
      somethingWentWrong: "問題が発生しました",
      tryAgain: "再試行",
      failedToLoad: "読み込みに失敗しました",
    },
    accessibility: {
      settings: "アクセシビリティ設定",
      captions: "字幕",
      captionsOn: "字幕オン",
      captionsOff: "字幕オフ",
      transcript: "完全なトランスクリプト",
      downloadTranscript: "トランスクリプトをダウンロード",
      audioDescription: "音声ガイド",
      audioDescriptionOn: "音声ガイドが有効です — 作品の詳細な説明が聞けます",
      audioDescriptionOff: "音声ガイドが無効です",
      switchLanguageMidTour: "言語を切り替える",
      languageChanged: "言語が{language}に変更されました。新しいナレーションは選択された言語を使用します。",
      fontSize: "文字サイズ",
      highContrast: "ハイコントラスト",
      simplifiedLanguage: "簡易言語",
      screenReader: "スクリーンリーダー最適化",
    },
  },
  ar: {
    common: {
      loading: "جارٍ التحميل...",
      error: "خطأ",
      retry: "إعادة المحاولة",
      close: "إغلاق",
      back: "رجوع",
      next: "التالي",
      previous: "السابق",
      cancel: "إلغاء",
      confirm: "تأكيد",
      save: "حفظ",
      done: "تم",
    },
    start: {
      title: "ابدأ جولتك",
      subtitle: "جولات صوتية بالذكاء الاصطناعي لزوار المتاحف",
      betaBadge: "تجريبي",
      aiPowered: "مدعوم بالذكاء الاصطناعي",
      availableMuseums: "المتاحف المتاحة",
      moreMuseumsSoon: "المزيد من المتاحف قريباً",
      orSearchBelow: "أو ابحث عن متحف",
      nearMe: "استخدم موقعي",
      searchPlaceholder: "البحث عن المتاحف...",
      durationLabel: "المدة",
      vibeLabel: "نمط الجولة",
      startTour: "بدء الجولة",
      resumeTour: "استئناف الجولة",
      buildingTour: "جارٍ إنشاء جولتك...",
      resolvingMuseum: "جارٍ البحث عن المتحف...",
      syncingData: "جارٍ تحميل المعروضات...",
      generatingTour: "جارٍ إنشاء جولتك...",
      tourReady: "الجولة جاهزة!",
      quickVisit: "زيارة سريعة",
      standardTour: "جولة عادية",
      deepDive: "استكشاف معمّق",
      mustSee: "روائع لا تُفوَّت",
      inDepth: "قصص مفصّلة",
      relaxed: "استكشاف هادئ",
      selectLanguage: "اللغة",
    },
    visit: {
      stop: "محطة",
      of: "من",
      walkingDirection: "اتجاه المشي",
      replay: "إعادة",
      scan: "مسح",
      scanResults: "نتائج المسح",
      detectedText: "النص المكتشف",
      foundMatches: "تم العثور على {count} نتيجة",
      noMatches: "لم يتم العثور على نتائج. حاول مسح صورة أوضح أو ملصق آخر.",
      scanError: "خطأ في المسح",
      exit: "خروج",
      minutes: "دقيقة",
      settings: "الإعدادات",
      switchLanguage: "تغيير اللغة",
      language: "اللغة",
      playTour: "تشغيل الجولة",
      pauseTour: "إيقاف الجولة مؤقتاً",
    },
    voice: {
      selectVoice: "اختر الصوت",
      voiceStyle: "نمط الصوت",
      calm: "هادئ",
      warm: "دافئ",
      narrator: "راوي",
      professional: "احترافي",
      energetic: "حيوي",
      male: "ذكر",
      female: "أنثى",
      neutral: "محايد",
      pacing: "السرعة",
      slow: "بطيء",
      normal: "عادي",
      fast: "سريع",
      premiumVoice: "صوت مميز",
      browserVoice: "صوت المتصفح",
    },
    tour: {
      generating: "جارٍ إنشاء الجولة...",
      failed: "تعذّر إنشاء الجولة",
      preparing: "جارٍ تحضير جولتك...",
    },
    session: {
      loading: "جارٍ تحميل الجلسة",
      restoring: "جارٍ استعادة تقدمك...",
    },
    provenance: {
      museumVerified: "تم التحقق من المتحف",
      webSourced: "مصدر إنترنت",
      generalContext: "سياق عام",
      confidence: "الموثوقية",
      sources: "المصادر",
      noSources: "لا توجد مصادر متاحة لهذا المحتوى.",
      whatThisMeans: "ماذا يعني هذا",
      verifiedInfo: "هذه المعلومات مصدرها مباشرة من سجلات المتحف الرسمية وتم التحقق منها.",
      webInfo: "تم جمع هذه المعلومات من مصادر إنترنت موثوقة ولكن قد لا تكون معتمدة رسمياً من المتحف.",
      generalInfo: "هذه معلومات عامة مبنية على المعرفة بتاريخ الفن. قد لا تعكس التفسير الرسمي للمتحف.",
    },
    errors: {
      somethingWentWrong: "حدث خطأ ما",
      tryAgain: "إعادة المحاولة",
      failedToLoad: "فشل التحميل",
    },
    accessibility: {
      settings: "إعدادات إمكانية الوصول",
      captions: "الترجمات",
      captionsOn: "الترجمات مفعّلة",
      captionsOff: "الترجمات معطّلة",
      transcript: "النص الكامل",
      downloadTranscript: "تحميل النص",
      audioDescription: "الأوصاف الصوتية",
      audioDescriptionOn: "الأوصاف الصوتية مفعّلة — ستسمع أوصافاً مفصّلة للأعمال الفنية",
      audioDescriptionOff: "الأوصاف الصوتية معطّلة",
      switchLanguageMidTour: "تغيير اللغة",
      languageChanged: "تم تغيير اللغة إلى {language}. سيستخدم السرد الجديد اللغة المختارة.",
      fontSize: "حجم الخط",
      highContrast: "تباين عالي",
      simplifiedLanguage: "لغة مبسّطة",
      screenReader: "محسّن لقارئ الشاشة",
    },
  },
};
