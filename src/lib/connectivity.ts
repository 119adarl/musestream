/**
 * Connectivity and Caching System
 * Handles low connectivity gracefully with caching and offline support
 */

import type { VisitPlan, VisitPlanStop } from "@/types/tour";
import type { Language } from "./i18n/languages";

const CACHE_PREFIX = "museum_guide_cache_";
const CACHE_VERSION = "1.0";

export interface ConnectivityStatus {
  isOnline: boolean;
  quality: "excellent" | "good" | "poor" | "offline";
  message?: string;
}

/** Network Information API (not in the TS DOM lib; vendor-prefixed in places). */
interface NetworkInformationLike {
  effectiveType?: string;
  downlink?: number;
}

interface NavigatorWithConnection extends Navigator {
  connection?: NetworkInformationLike;
  mozConnection?: NetworkInformationLike;
  webkitConnection?: NetworkInformationLike;
}

/**
 * Check connectivity status
 */
export function checkConnectivity(): ConnectivityStatus {
  if (typeof window === "undefined" || !navigator.onLine) {
    return {
      isOnline: false,
      quality: "offline",
      message: "You're currently offline. Using cached content.",
    };
  }

  // Check connection quality if available
  const nav: NavigatorWithConnection = navigator;
  const connection = nav.connection || nav.mozConnection || nav.webkitConnection;
  
  if (connection) {
    const effectiveType = connection.effectiveType;
    const downlink = connection.downlink ?? 0;
    
    if (effectiveType === "4g" && downlink > 2) {
      return { isOnline: true, quality: "excellent" };
    } else if (effectiveType === "4g" || (effectiveType === "3g" && downlink > 1)) {
      return { isOnline: true, quality: "good" };
    } else {
      return {
        isOnline: true,
        quality: "poor",
        message: "Connection is slow. Some features may be limited.",
      };
    }
  }

  // Default to good if we can't detect
  return { isOnline: true, quality: "good" };
}

/**
 * Cache visit plan and stops
 */
export function cacheVisitPlan(visitPlan: VisitPlan): void {
  if (typeof window === "undefined") return;
  
  try {
    const cacheKey = `${CACHE_PREFIX}plan_${visitPlan.id}`;
    const cacheData = {
      version: CACHE_VERSION,
      timestamp: Date.now(),
      plan: visitPlan,
    };
    localStorage.setItem(cacheKey, JSON.stringify(cacheData));
    
    // Cache individual stops
    visitPlan.stops.forEach((stop) => {
      const stopKey = `${CACHE_PREFIX}stop_${stop.id}`;
      localStorage.setItem(stopKey, JSON.stringify({
        version: CACHE_VERSION,
        timestamp: Date.now(),
        stop,
      }));
    });
  } catch (err) {
    console.warn("Failed to cache visit plan:", err);
  }
}

/**
 * Get cached visit plan
 */
export function getCachedVisitPlan(planId: string): VisitPlan | null {
  if (typeof window === "undefined") return null;
  
  try {
    const cacheKey = `${CACHE_PREFIX}plan_${planId}`;
    const cached = localStorage.getItem(cacheKey);
    
    if (!cached) return null;
    
    const cacheData = JSON.parse(cached);
    
    // Check if cache is still valid (24 hours)
    const age = Date.now() - cacheData.timestamp;
    if (age > 24 * 60 * 60 * 1000) {
      return null; // Cache expired
    }
    
    return cacheData.plan as VisitPlan;
  } catch (err) {
    console.warn("Failed to get cached visit plan:", err);
    return null;
  }
}

/**
 * Get cached stop
 */
export function getCachedStop(stopId: string): VisitPlanStop | null {
  if (typeof window === "undefined") return null;
  
  try {
    const stopKey = `${CACHE_PREFIX}stop_${stopId}`;
    const cached = localStorage.getItem(stopKey);
    
    if (!cached) return null;
    
    const cacheData = JSON.parse(cached);
    return cacheData.stop as VisitPlanStop;
  } catch (err) {
    console.warn("Failed to get cached stop:", err);
    return null;
  }
}

/**
 * Pre-cache upcoming stops
 */
export function precacheUpcomingStops(
  visitPlan: VisitPlan,
  currentStopIndex: number,
  lookAhead: number = 3
): void {
  if (typeof window === "undefined") return;
  
  const connectivity = checkConnectivity();
  if (connectivity.quality === "offline") return; // Don't try to pre-cache if offline
  
  const upcomingStops = visitPlan.stops.slice(
    currentStopIndex + 1,
    currentStopIndex + 1 + lookAhead
  );
  
  upcomingStops.forEach((stop) => {
    const stopKey = `${CACHE_PREFIX}stop_${stop.id}`;
    if (!localStorage.getItem(stopKey)) {
      // Stop not cached, cache it
      localStorage.setItem(stopKey, JSON.stringify({
        version: CACHE_VERSION,
        timestamp: Date.now(),
        stop,
      }));
    }
  });
}

/**
 * Cache audio URL (for TTS)
 */
export function cacheAudioUrl(stopId: string, audioUrl: string, text: string): void {
  if (typeof window === "undefined") return;
  
  try {
    const audioKey = `${CACHE_PREFIX}audio_${stopId}`;
    const audioData = {
      version: CACHE_VERSION,
      timestamp: Date.now(),
      url: audioUrl,
      text,
    };
    localStorage.setItem(audioKey, JSON.stringify(audioData));
  } catch (err) {
    console.warn("Failed to cache audio:", err);
  }
}

/**
 * Get cached audio URL
 */
export function getCachedAudioUrl(stopId: string, text: string): string | null {
  if (typeof window === "undefined") return null;
  
  try {
    const audioKey = `${CACHE_PREFIX}audio_${stopId}`;
    const cached = localStorage.getItem(audioKey);
    
    if (!cached) return null;
    
    const audioData = JSON.parse(cached);
    
    // Check if text matches (audio might be outdated)
    if (audioData.text !== text) {
      return null; // Text changed, need new audio
    }
    
    // Check if cache is still valid (7 days for audio)
    const age = Date.now() - audioData.timestamp;
    if (age > 7 * 24 * 60 * 60 * 1000) {
      return null; // Cache expired
    }
    
    return audioData.url;
  } catch (err) {
    console.warn("Failed to get cached audio:", err);
    return null;
  }
}

/**
 * Get connectivity warning message
 */
export function getConnectivityWarning(language: Language = "en"): string | null {
  const connectivity = checkConnectivity();
  
  if (connectivity.quality === "offline") {
    if (language === "he") {
      return "אתה במצב לא מקוון. משתמשים בתוכן שמור. חלק מהתכונות לא יהיו זמינות.";
    }
    return language === "es"
      ? "Estás sin conexión. Usando contenido en caché. Algunas funciones pueden no estar disponibles."
      : "You're offline. Using cached content. Some features may not be available.";
  }
  
  if (connectivity.quality === "poor") {
    if (language === "he") {
      return "החיבור שלך איטי. חלק מהתכונות עלולות להיטען לאט יותר.";
    }
    return language === "es"
      ? "Tu conexión es lenta. Algunas funciones pueden tardar más en cargar."
      : "Your connection is slow. Some features may take longer to load.";
  }
  
  return null;
}

/**
 * Check if live features are available
 */
export function areLiveFeaturesAvailable(): boolean {
  const connectivity = checkConnectivity();
  return connectivity.isOnline && connectivity.quality !== "poor";
}
