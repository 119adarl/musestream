/**
 * Visit page localised UI strings
 *
 * Microcopy style rules:
 *   - "I'm there" → "I've arrived" (clearer first-time affordance)
 *   - "Next Stop" → "Move on" (implies walking; shorter)
 *   - "I'm lost" → "Where am I?" (less alarming, question = softer)
 *   - Avoid slang that doesn't translate ("awesome", "cool")
 */

export const VL: Record<string, {
  loading: string; imThere: string; pause: string; resume: string;
  nextStop: string; reading: string; finishTour: string;
  stLoading: string; stWalking: string; stListening: string;
  stSpeaking: string; stPaused: string; stRead: string;
  stReady: string; stComplete: string;
  hideTranscript: string; showTranscript: string; guideNarration: string;
  imLost: string; restoring: string; preparing: string; repeatThat: string; pocketMode: string; exitPocket: string;
  saveMoment: string; momentSaved: string; speakerMode: string; headphonesMode: string;
  speakerWarning: string; shortenTour: string; deepenTour: string; joinTour: string;
  tellMeMore: string; kidQuestion: string; snackBreak: string; wereTired: string;
  nearbyRestrooms: string; nearbyCafe: string; resumeTour: string;
  parentLock: string; unlockHint: string;
  insideVoices: string; dontTouch: string; stayClose: string;
  exportSession: string; viewSources: string; reportIssue: string;
  scan: string;
}> = {
  en: {
    loading: "Loading\u2026", imThere: "I\u2019ve arrived", pause: "Pause",
    resume: "Resume", nextStop: "Move on", reading: "Reading\u2026",
    finishTour: "Finish Tour", stLoading: "Loading", stWalking: "Walking",
    stListening: "Listening", stSpeaking: "Speaking", stPaused: "Paused",
    stRead: "Read", stReady: "Ready", stComplete: "Complete",
    hideTranscript: "Hide transcript", showTranscript: "Show transcript",
    guideNarration: "Guide narration", imLost: "Where am I?",
    restoring: "Restoring your tour\u2026", preparing: "Preparing your tour\u2026",
    repeatThat: "Repeat that",
    pocketMode: "Pocket mode", exitPocket: "Tap to exit",
    saveMoment: "Save this moment", momentSaved: "Saved",
    speakerMode: "Speaker", headphonesMode: "Headphones",
    speakerWarning: "Keep the volume low \u2014 others are enjoying the gallery too.",
    shortenTour: "Shorten tour", deepenTour: "Go deeper",
    joinTour: "Join my tour",
    tellMeMore: "Tell me more!", kidQuestion: "Question for the family",
    snackBreak: "Snack break", wereTired: "We\u2019re tired",
    nearbyRestrooms: "Restrooms nearby", nearbyCafe: "Caf\u00e9 / snacks nearby",
    resumeTour: "Ready to continue",
    parentLock: "Parent lock", unlockHint: "Hold 2 seconds to unlock",
    insideVoices: "Remember \u2014 inside voices in the gallery!",
    dontTouch: "Look with your eyes, not your hands!",
    stayClose: "Stay close to each other \u2014 the museum is big!",
    exportSession: "Export session", viewSources: "Sources", reportIssue: "Report issue",
    scan: "Scan",
  },
  es: {
    loading: "Cargando\u2026", imThere: "Ya estoy aqu\u00ed", pause: "Pausa",
    resume: "Continuar", nextStop: "Siguiente parada", reading: "Leyendo\u2026",
    finishTour: "Terminar recorrido", stLoading: "Cargando",
    stWalking: "Caminando", stListening: "Escuchando", stSpeaking: "Hablando",
    stPaused: "En pausa", stRead: "Leer", stReady: "Listo",
    stComplete: "Completo", hideTranscript: "Ocultar texto",
    showTranscript: "Ver texto", guideNarration: "Narraci\u00f3n del gu\u00eda",
    imLost: "\u00bfD\u00f3nde estoy?",
    restoring: "Restaurando tu recorrido\u2026",
    preparing: "Preparando tu recorrido\u2026",
    repeatThat: "Repetir",
    pocketMode: "Modo bolsillo", exitPocket: "Toca para salir",
    saveMoment: "Guardar momento", momentSaved: "Guardado",
    speakerMode: "Altavoz", headphonesMode: "Auriculares",
    speakerWarning: "Baja el volumen \u2014 otros visitantes tambi\u00e9n disfrutan la sala.",
    shortenTour: "Acortar tour", deepenTour: "M\u00e1s profundidad",
    joinTour: "Unirse a mi tour",
    tellMeMore: "\u00a1Cu\u00e9ntame m\u00e1s!", kidQuestion: "Pregunta para la familia",
    snackBreak: "Hora de snack", wereTired: "Estamos cansados",
    nearbyRestrooms: "Ba\u00f1os cerca", nearbyCafe: "Caf\u00e9 / snacks cerca",
    resumeTour: "Listos para seguir",
    parentLock: "Bloqueo parental", unlockHint: "Mantener 2 segundos para desbloquear",
    insideVoices: "\u00a1Recuerden \u2014 voz baja en la galer\u00eda!",
    dontTouch: "\u00a1Miramos con los ojos, no con las manos!",
    stayClose: "\u00a1Qu\u00e9dense juntos \u2014 el museo es grande!",
    exportSession: "Exportar sesi\u00f3n", viewSources: "Fuentes", reportIssue: "Reportar problema",
    scan: "Escanear",
  },
  he: {
    loading: "\u2026\u05d8\u05d5\u05e2\u05df", imThere: "\u05d4\u05d2\u05e2\u05ea\u05d9", pause: "\u05d4\u05e9\u05d4\u05d4",
    resume: "\u05d4\u05de\u05e9\u05da", nextStop: "\u05ea\u05d7\u05e0\u05d4 \u05d4\u05d1\u05d0\u05d4", reading: "\u2026\u05e7\u05d5\u05e8\u05d0",
    finishTour: "\u05e1\u05d9\u05d5\u05dd \u05d4\u05e1\u05d9\u05d5\u05e8", stLoading: "\u05d8\u05d5\u05e2\u05df",
    stWalking: "\u05d1\u05d3\u05e8\u05da", stListening: "\u05de\u05e7\u05e9\u05d9\u05d1",
    stSpeaking: "\u05de\u05d3\u05d1\u05e8", stPaused: "\u05de\u05d5\u05e9\u05d4\u05d4",
    stRead: "\u05e7\u05e8\u05d0", stReady: "\u05de\u05d5\u05db\u05df", stComplete: "\u05d4\u05d5\u05e9\u05dc\u05dd",
    hideTranscript: "\u05d4\u05e1\u05ea\u05e8 \u05ea\u05de\u05dc\u05d9\u05dc",
    showTranscript: "\u05d4\u05e6\u05d2 \u05ea\u05de\u05dc\u05d9\u05dc",
    guideNarration: "\u05d4\u05e7\u05e8\u05d0\u05ea \u05d4\u05de\u05d3\u05e8\u05d9\u05da",
    imLost: "\u05d0\u05d9\u05e4\u05d4 \u05d0\u05e0\u05d9?",
    restoring: "...\u05de\u05e9\u05d7\u05d6\u05e8 \u05d0\u05ea \u05d4\u05e1\u05d9\u05d5\u05e8 \u05e9\u05dc\u05da",
    preparing: "...\u05de\u05db\u05d9\u05df \u05d0\u05ea \u05d4\u05e1\u05d9\u05d5\u05e8 \u05e9\u05dc\u05da",
    repeatThat: "\u05ea\u05d2\u05d9\u05d3 \u05e9\u05d5\u05d1",
    pocketMode: "\u05de\u05e6\u05d1 \u05db\u05d9\u05e1", exitPocket: "\u05dc\u05d7\u05e5 \u05dc\u05d9\u05e6\u05d9\u05d0\u05d4",
    saveMoment: "\u05e9\u05de\u05d5\u05e8 \u05e8\u05d2\u05e2", momentSaved: "\u05e0\u05e9\u05de\u05e8",
    speakerMode: "\u05e8\u05de\u05e7\u05d5\u05dc", headphonesMode: "\u05d0\u05d5\u05d6\u05e0\u05d9\u05d5\u05ea",
    speakerWarning: "\u05d4\u05e0\u05de\u05d9\u05db\u05d5 \u05d0\u05ea \u05d4\u05e9\u05de\u05e2 \u2014 \u05d9\u05e9 \u05de\u05d1\u05e7\u05e8\u05d9\u05dd \u05e0\u05d5\u05e1\u05e4\u05d9\u05dd \u05d1\u05d2\u05dc\u05e8\u05d9\u05d4.",
    shortenTour: "\u05e7\u05e6\u05e8 \u05d0\u05ea \u05d4\u05e1\u05d9\u05d5\u05e8", deepenTour: "\u05d9\u05d5\u05ea\u05e8 \u05dc\u05e2\u05d5\u05de\u05e7",
    joinTour: "\u05d4\u05e6\u05d8\u05e8\u05e4 \u05dc\u05e1\u05d9\u05d5\u05e8 \u05e9\u05dc\u05d9",
    tellMeMore: "\u05e1\u05e4\u05e8\u05d5 \u05dc\u05d9 \u05e2\u05d5\u05d3!", kidQuestion: "\u05e9\u05d0\u05dc\u05d4 \u05dc\u05de\u05e9\u05e4\u05d7\u05d4",
    snackBreak: "\u05d4\u05e4\u05e1\u05e7\u05d4 \u05dc\u05d7\u05d8\u05d9\u05e3", wereTired: "\u05e2\u05d9\u05d9\u05e4\u05e0\u05d5",
    nearbyRestrooms: "\u05e9\u05d9\u05e8\u05d5\u05ea\u05d9\u05dd \u05d1\u05e7\u05e8\u05d1\u05ea", nearbyCafe: "\u05e7\u05e4\u05d4 / \u05d7\u05d8\u05d9\u05e4\u05d9\u05dd \u05d1\u05e7\u05e8\u05d1\u05ea",
    resumeTour: "\u05de\u05d5\u05db\u05e0\u05d9\u05dd \u05dc\u05d4\u05de\u05e9\u05d9\u05da",
    parentLock: "\u05e0\u05e2\u05d9\u05dc\u05ea \u05d4\u05d5\u05e8\u05d9\u05dd", unlockHint: "\u05d4\u05d7\u05d6\u05e7 2 \u05e9\u05e0\u05d9\u05d5\u05ea \u05dc\u05e4\u05ea\u05d9\u05d7\u05d4",
    insideVoices: "\u05d6\u05db\u05e8\u05d5 \u2014 \u05d1\u05e7\u05d5\u05dc \u05e9\u05e7\u05d8 \u05d1\u05d2\u05dc\u05e8\u05d9\u05d4!",
    dontTouch: "\u05de\u05e1\u05ea\u05db\u05dc\u05d9\u05dd \u05e8\u05e7 \u05d1\u05e2\u05d9\u05e0\u05d9\u05d9\u05dd!",
    stayClose: "\u05d4\u05d9\u05e9\u05d0\u05e8\u05d5 \u05e7\u05e8\u05d5\u05d1 \u2014 \u05d4\u05de\u05d5\u05d6\u05d9\u05d0\u05d5\u05df \u05d2\u05d3\u05d5\u05dc!",
    exportSession: "\u05d9\u05d9\u05e6\u05d5\u05d0 \u05e1\u05e9\u05df", viewSources: "\u05de\u05e7\u05d5\u05e8\u05d5\u05ea", reportIssue: "\u05d3\u05d5\u05d5\u05d7 \u05e2\u05dc \u05d1\u05e2\u05d9\u05d4",
    scan: "\u05e1\u05e8\u05d9\u05e7\u05d4",
  },
};
