"use client";

/**
 * =============================================================================
 * DEVELOPER MODE OVERLAY
 * =============================================================================
 * 
 * Non-user-facing debug panel for development.
 * 
 * Shows:
 * - Current stop ID
 * - Tour quality score
 * - TTS provider + voice
 * - Data freshness
 * 
 * Toggle: Ctrl+Shift+D (or triple-tap on mobile)
 */

import { useState, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";

// =============================================================================
// TYPES
// =============================================================================

export interface DevOverlayData {
  // Stop info
  currentStopId: string | null;
  currentStopTitle: string | null;
  stopIndex: number;
  totalStops: number;
  
  // Tour quality
  tourQualityScore: number;
  qualityBreakdown: {
    scriptWordCount: number;
    visualDescriptionLength: number;
    hasHumanPhrasing: boolean;
    storyFirstCompliant: boolean;
    hasGuideIntuition: boolean;
  };
  
  // TTS
  ttsProvider: string;
  ttsVoiceId: string;
  ttsVoiceName: string;
  ttsSampleRate: number;
  ttsSSMLEnabled: boolean;
  
  // Data freshness
  dataFreshness: {
    museumLastSynced: Date | null;
    objectsLastSynced: Date | null;
    staleObjectsCount: number;
    totalObjectsCount: number;
  };
  
  // Performance
  performance: {
    audioLatencyMs: number;
    lastApiCallMs: number;
    cacheHitRate: number;
  };
  
  // Provenance
  provenance: {
    currentStopConfidence: number;
    currentStopSource: string;
  };
  
  // User profile
  userProfile: {
    learningEnabled: boolean;
    topInterests: string[];
    depthLevel: string;
  };
}

// =============================================================================
// CONTEXT
// =============================================================================

interface DevContextValue {
  isEnabled: boolean;
  isVisible: boolean;
  data: DevOverlayData;
  updateData: (partial: Partial<DevOverlayData>) => void;
  toggle: () => void;
}

const defaultData: DevOverlayData = {
  currentStopId: null,
  currentStopTitle: null,
  stopIndex: 0,
  totalStops: 0,
  tourQualityScore: 0,
  qualityBreakdown: {
    scriptWordCount: 0,
    visualDescriptionLength: 0,
    hasHumanPhrasing: false,
    storyFirstCompliant: false,
    hasGuideIntuition: false,
  },
  ttsProvider: "unknown",
  ttsVoiceId: "unknown",
  ttsVoiceName: "Unknown",
  ttsSampleRate: 0,
  ttsSSMLEnabled: false,
  dataFreshness: {
    museumLastSynced: null,
    objectsLastSynced: null,
    staleObjectsCount: 0,
    totalObjectsCount: 0,
  },
  performance: {
    audioLatencyMs: 0,
    lastApiCallMs: 0,
    cacheHitRate: 0,
  },
  provenance: {
    currentStopConfidence: 0,
    currentStopSource: "unknown",
  },
  userProfile: {
    learningEnabled: false,
    topInterests: [],
    depthLevel: "moderate",
  },
};

// =============================================================================
// DEV OVERLAY COMPONENT
// =============================================================================

interface DevOverlayProps {
  data?: Partial<DevOverlayData>;
}

export function DevOverlay({ data: initialData }: DevOverlayProps) {
  const [isVisible, setIsVisible] = useState(false);
  const [isMinimized, setIsMinimized] = useState(false);
  const [data, setData] = useState<DevOverlayData>({ ...defaultData, ...initialData });
  const [tapCount, setTapCount] = useState(0);
  const [lastTapTime, setLastTapTime] = useState(0);
  
  // Only show in development
  const isDev = process.env.NODE_ENV === "development";
  
  // Keyboard shortcut: Ctrl+Shift+D
  useEffect(() => {
    if (!isDev) return;
    
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey && e.shiftKey && e.key === "D") {
        e.preventDefault();
        setIsVisible(v => !v);
      }
    };
    
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isDev]);
  
  // Triple-tap for mobile
  const handleTap = useCallback(() => {
    const now = Date.now();
    const nextCount = now - lastTapTime < 500 ? tapCount + 1 : 1;
    setLastTapTime(now);
    if (nextCount >= 3) {
      // Third tap inside the window toggles the overlay
      setIsVisible(v => !v);
      setTapCount(0);
    } else {
      setTapCount(nextCount);
    }
  }, [lastTapTime, tapCount]);
  
  // Update data externally (merged during render when the prop changes)
  const [prevInitialData, setPrevInitialData] = useState(initialData);
  if (prevInitialData !== initialData) {
    setPrevInitialData(initialData);
    if (initialData) {
      setData(d => ({ ...d, ...initialData }));
    }
  }
  
  if (!isDev) return null;
  
  return (
    <>
      {/* Hidden tap target for mobile */}
      <div 
        className="fixed top-0 right-0 w-16 h-16 z-[9998]"
        onClick={handleTap}
      />
      
      <AnimatePresence>
        {isVisible && (
          <motion.div
            initial={{ opacity: 0, x: 300 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 300 }}
            className={`
              fixed right-2 top-2 z-[9999]
              bg-gray-900/95 text-white rounded-lg shadow-2xl
              font-mono text-xs backdrop-blur-sm
              ${isMinimized ? "w-auto" : "w-80"}
            `}
          >
            {/* Header */}
            <div className="flex items-center justify-between px-3 py-2 border-b border-gray-700">
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 bg-green-500 rounded-full animate-pulse" />
                <span className="font-bold text-green-400">DEV MODE</span>
              </div>
              <div className="flex gap-1">
                <button 
                  onClick={() => setIsMinimized(m => !m)}
                  className="px-2 py-0.5 hover:bg-gray-700 rounded"
                >
                  {isMinimized ? "▼" : "▲"}
                </button>
                <button 
                  onClick={() => setIsVisible(false)}
                  className="px-2 py-0.5 hover:bg-gray-700 rounded"
                >
                  ✕
                </button>
              </div>
            </div>
            
            {!isMinimized && (
              <div className="p-3 space-y-3 max-h-[80vh] overflow-y-auto">
                {/* Stop Info */}
                <Section title="STOP">
                  <Row label="ID" value={data.currentStopId || "—"} mono />
                  <Row label="Title" value={data.currentStopTitle || "—"} />
                  <Row label="Progress" value={`${data.stopIndex + 1} / ${data.totalStops}`} />
                </Section>
                
                {/* Tour Quality */}
                <Section title="TOUR QUALITY">
                  <Row 
                    label="Score" 
                    value={`${data.tourQualityScore}/100`}
                    color={getScoreColor(data.tourQualityScore)}
                  />
                  <Row 
                    label="Script words" 
                    value={data.qualityBreakdown.scriptWordCount.toString()}
                    color={data.qualityBreakdown.scriptWordCount >= 140 ? "green" : "red"}
                  />
                  <Row 
                    label="Visual desc" 
                    value={`${data.qualityBreakdown.visualDescriptionLength} chars`}
                    color={data.qualityBreakdown.visualDescriptionLength >= 200 ? "green" : "red"}
                  />
                  <Row 
                    label="Human phrasing" 
                    value={data.qualityBreakdown.hasHumanPhrasing ? "✓" : "✗"}
                    color={data.qualityBreakdown.hasHumanPhrasing ? "green" : "red"}
                  />
                  <Row 
                    label="Story-first" 
                    value={data.qualityBreakdown.storyFirstCompliant ? "✓" : "✗"}
                    color={data.qualityBreakdown.storyFirstCompliant ? "green" : "red"}
                  />
                  <Row 
                    label="Guide intuition" 
                    value={data.qualityBreakdown.hasGuideIntuition ? "✓" : "✗"}
                    color={data.qualityBreakdown.hasGuideIntuition ? "green" : "yellow"}
                  />
                </Section>
                
                {/* TTS */}
                <Section title="TTS">
                  <Row 
                    label="Provider" 
                    value={data.ttsProvider}
                    color={data.ttsProvider === "elevenlabs" ? "green" : data.ttsProvider === "browser" ? "red" : "yellow"}
                  />
                  <Row label="Voice ID" value={data.ttsVoiceId} mono />
                  <Row label="Voice Name" value={data.ttsVoiceName} />
                  <Row label="Sample Rate" value={`${data.ttsSampleRate} Hz`} />
                  <Row 
                    label="SSML" 
                    value={data.ttsSSMLEnabled ? "✓" : "✗"}
                    color={data.ttsSSMLEnabled ? "green" : "red"}
                  />
                </Section>
                
                {/* Data Freshness */}
                <Section title="DATA FRESHNESS">
                  <Row 
                    label="Museum synced" 
                    value={formatDate(data.dataFreshness.museumLastSynced)}
                    color={getFreshnessColor(data.dataFreshness.museumLastSynced)}
                  />
                  <Row 
                    label="Objects synced" 
                    value={formatDate(data.dataFreshness.objectsLastSynced)}
                    color={getFreshnessColor(data.dataFreshness.objectsLastSynced)}
                  />
                  <Row 
                    label="Stale objects" 
                    value={`${data.dataFreshness.staleObjectsCount} / ${data.dataFreshness.totalObjectsCount}`}
                    color={data.dataFreshness.staleObjectsCount > 10 ? "red" : "green"}
                  />
                </Section>
                
                {/* Provenance */}
                <Section title="PROVENANCE">
                  <Row 
                    label="Confidence" 
                    value={`${data.provenance.currentStopConfidence}%`}
                    color={getScoreColor(data.provenance.currentStopConfidence)}
                  />
                  <Row label="Source" value={data.provenance.currentStopSource} />
                </Section>
                
                {/* Performance */}
                <Section title="PERFORMANCE">
                  <Row 
                    label="Audio latency" 
                    value={`${data.performance.audioLatencyMs}ms`}
                    color={data.performance.audioLatencyMs < 500 ? "green" : "red"}
                  />
                  <Row 
                    label="Last API call" 
                    value={`${data.performance.lastApiCallMs}ms`}
                    color={data.performance.lastApiCallMs < 1000 ? "green" : "yellow"}
                  />
                  <Row 
                    label="Cache hit rate" 
                    value={`${Math.round(data.performance.cacheHitRate * 100)}%`}
                    color={data.performance.cacheHitRate > 0.7 ? "green" : "yellow"}
                  />
                </Section>
                
                {/* User Profile */}
                <Section title="USER PROFILE">
                  <Row 
                    label="Learning" 
                    value={data.userProfile.learningEnabled ? "ON" : "OFF"}
                    color={data.userProfile.learningEnabled ? "green" : "gray"}
                  />
                  <Row label="Depth" value={data.userProfile.depthLevel} />
                  <Row 
                    label="Interests" 
                    value={data.userProfile.topInterests.slice(0, 3).join(", ") || "—"} 
                  />
                </Section>
                
                {/* Shortcut hint */}
                <div className="text-gray-500 text-center pt-2 border-t border-gray-700">
                  Ctrl+Shift+D to toggle
                </div>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

// =============================================================================
// SUB-COMPONENTS
// =============================================================================

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <div className="text-gray-500 text-[10px] font-bold mb-1">{title}</div>
      <div className="space-y-0.5">{children}</div>
    </div>
  );
}

function Row({ 
  label, 
  value, 
  color = "white",
  mono = false,
}: { 
  label: string; 
  value: string; 
  color?: "green" | "yellow" | "red" | "white" | "gray";
  mono?: boolean;
}) {
  const colorClasses = {
    green: "text-green-400",
    yellow: "text-yellow-400",
    red: "text-red-400",
    white: "text-white",
    gray: "text-gray-400",
  };
  
  return (
    <div className="flex justify-between">
      <span className="text-gray-400">{label}</span>
      <span className={`${colorClasses[color]} ${mono ? "font-mono" : ""} truncate max-w-[60%] text-right`}>
        {value}
      </span>
    </div>
  );
}

// =============================================================================
// HELPERS
// =============================================================================

function getScoreColor(score: number): "green" | "yellow" | "red" {
  if (score >= 80) return "green";
  if (score >= 50) return "yellow";
  return "red";
}

function getFreshnessColor(date: Date | null): "green" | "yellow" | "red" {
  if (!date) return "red";
  
  const daysSince = Math.floor((Date.now() - date.getTime()) / (1000 * 60 * 60 * 24));
  
  if (daysSince < 7) return "green";
  if (daysSince < 30) return "yellow";
  return "red";
}

function formatDate(date: Date | null): string {
  if (!date) return "Never";
  
  const daysSince = Math.floor((Date.now() - date.getTime()) / (1000 * 60 * 60 * 24));
  
  if (daysSince === 0) return "Today";
  if (daysSince === 1) return "Yesterday";
  if (daysSince < 7) return `${daysSince}d ago`;
  if (daysSince < 30) return `${Math.floor(daysSince / 7)}w ago`;
  return `${Math.floor(daysSince / 30)}mo ago`;
}

// =============================================================================
// HOOK FOR UPDATING DATA
// =============================================================================

export function useDevOverlay() {
  const [data, setData] = useState<DevOverlayData>(defaultData);
  
  const updateData = useCallback((partial: Partial<DevOverlayData>) => {
    setData(d => ({ ...d, ...partial }));
  }, []);
  
  const updateStopInfo = useCallback((
    stopId: string | null,
    stopTitle: string | null,
    stopIndex: number,
    totalStops: number
  ) => {
    setData(d => ({
      ...d,
      currentStopId: stopId,
      currentStopTitle: stopTitle,
      stopIndex,
      totalStops,
    }));
  }, []);
  
  const updateTTS = useCallback((
    provider: string,
    voiceId: string,
    voiceName: string,
    sampleRate: number,
    ssmlEnabled: boolean
  ) => {
    setData(d => ({
      ...d,
      ttsProvider: provider,
      ttsVoiceId: voiceId,
      ttsVoiceName: voiceName,
      ttsSampleRate: sampleRate,
      ttsSSMLEnabled: ssmlEnabled,
    }));
  }, []);
  
  const updateQuality = useCallback((
    score: number,
    breakdown: DevOverlayData["qualityBreakdown"]
  ) => {
    setData(d => ({
      ...d,
      tourQualityScore: score,
      qualityBreakdown: breakdown,
    }));
  }, []);
  
  const updateFreshness = useCallback((
    freshness: DevOverlayData["dataFreshness"]
  ) => {
    setData(d => ({
      ...d,
      dataFreshness: freshness,
    }));
  }, []);
  
  const updatePerformance = useCallback((
    performance: Partial<DevOverlayData["performance"]>
  ) => {
    setData(d => ({
      ...d,
      performance: { ...d.performance, ...performance },
    }));
  }, []);
  
  const updateProvenance = useCallback((
    confidence: number,
    source: string
  ) => {
    setData(d => ({
      ...d,
      provenance: {
        currentStopConfidence: confidence,
        currentStopSource: source,
      },
    }));
  }, []);
  
  const updateUserProfile = useCallback((
    profile: Partial<DevOverlayData["userProfile"]>
  ) => {
    setData(d => ({
      ...d,
      userProfile: { ...d.userProfile, ...profile },
    }));
  }, []);
  
  return {
    data,
    updateData,
    updateStopInfo,
    updateTTS,
    updateQuality,
    updateFreshness,
    updatePerformance,
    updateProvenance,
    updateUserProfile,
  };
}
