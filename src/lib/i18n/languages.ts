/**
 * Supported languages
 */
export type Language = "en" | "es";

export const SUPPORTED_LANGUAGES: Language[] = ["en", "es"];

export const LANGUAGE_NAMES: Record<Language, string> = {
  en: "English",
  es: "Español",
};

export const LANGUAGE_FLAGS: Record<Language, string> = {
  en: "🇺🇸",
  es: "🇪🇸",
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
    },
    tour: {
      generating: "Generating tour...",
      failed: "Failed to generate tour",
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
};
