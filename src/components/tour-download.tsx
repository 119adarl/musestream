"use client";

/**
 * =============================================================================
 * TOUR DOWNLOAD UI — Pre-download flow with progress bar
 * =============================================================================
 *
 * Shown before starting a tour in offline mode. Displays:
 *   1. Storage estimate (50-100MB)
 *   2. Download progress bar with phase indicators
 *   3. Speed, ETA, and compression stats
 *   4. Cancel/retry controls
 *
 * Design: Calm, informative. "Preparing your tour" not "Downloading assets".
 */

import { useState, useCallback, useRef, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Download,
  CheckCircle2,
  AlertCircle,
  X,
  Headphones,
  Image,
  Map,
  FileText,
  Loader2,
  Wifi,
  WifiOff,
  HardDrive,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  getTourDownloadManager,
  type DownloadProgressInfo,
  type DownloadResult,
} from "@/lib/offline/download-manager";
import { estimateTourSize, checkStorageAvailability } from "@/lib/offline/tour-db";
import type { VisitPlan } from "@/types/tour";

// =============================================================================
// PROPS
// =============================================================================

interface TourDownloadProps {
  /** The visit plan to download */
  plan: VisitPlan;
  /** Tour ID */
  tourId: string;
  /** Called when download completes */
  onComplete: () => void;
  /** Called when user skips download (online mode) */
  onSkip?: () => void;
  /** Floor plan URLs to cache */
  floorPlanUrls?: Array<{ floor: string; url: string }>;
}

// =============================================================================
// PHASE ICONS
// =============================================================================

const PHASE_CONFIG = {
  estimating: { icon: HardDrive, label: "Checking storage" },
  metadata: { icon: FileText, label: "Tour data" },
  audio: { icon: Headphones, label: "Audio narration" },
  images: { icon: Image, label: "Artwork images" },
  floorplans: { icon: Map, label: "Floor plans" },
  complete: { icon: CheckCircle2, label: "Ready!" },
  error: { icon: AlertCircle, label: "Issue" },
} as const;

// =============================================================================
// COMPONENT
// =============================================================================

export function TourDownload({
  plan,
  tourId,
  onComplete,
  onSkip,
  floorPlanUrls = [],
}: TourDownloadProps) {
  const [state, setState] = useState<"idle" | "downloading" | "complete" | "error">("idle");
  const [progress, setProgress] = useState<DownloadProgressInfo | null>(null);
  const [result, setResult] = useState<DownloadResult | null>(null);
  const [storageOk, setStorageOk] = useState<boolean | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const stopCount = plan.stops?.length ?? 0;
  const durationMin = plan.estimatedDurationMin ?? 45;
  const estimate = estimateTourSize(stopCount, durationMin, floorPlanUrls.length > 0);

  // Check storage on mount
  useEffect(() => {
    checkStorageAvailability(estimate.totalBytes).then((s) => {
      setStorageOk(s.available);
    });
  }, [estimate.totalBytes]);

  const startDownload = useCallback(async () => {
    setState("downloading");
    abortRef.current = new AbortController();

    const manager = getTourDownloadManager();

    const downloadResult = await manager.download({
      tourId,
      plan,
      floorPlanUrls,
      onProgress: setProgress,
      signal: abortRef.current.signal,
    });

    setResult(downloadResult);
    setState(downloadResult.success ? "complete" : "error");

    if (downloadResult.success) {
      // Auto-continue after brief celebration
      setTimeout(onComplete, 1500);
    }
  }, [tourId, plan, floorPlanUrls, onComplete]);

  const cancelDownload = useCallback(() => {
    abortRef.current?.abort();
    setState("idle");
    setProgress(null);
  }, []);

  // ──────────────────────────────────────────────────────────────────────────
  // IDLE STATE — Show estimate + start button
  // ──────────────────────────────────────────────────────────────────────────
  if (state === "idle") {
    return (
      <div className="flex flex-col items-center gap-6 p-6 max-w-sm mx-auto">
        <div className="w-16 h-16 rounded-2xl bg-stone-100 dark:bg-stone-800 flex items-center justify-center">
          <Download className="w-8 h-8 text-stone-600 dark:text-stone-300" />
        </div>

        <div className="text-center">
          <h2 className="text-lg font-semibold text-stone-900 dark:text-stone-100">
            Save for offline?
          </h2>
          <p className="text-sm text-stone-500 dark:text-stone-400 mt-1">
            Download this tour so it works without WiFi
          </p>
        </div>

        {/* Storage estimate */}
        <div className="w-full bg-stone-50 dark:bg-stone-800/50 rounded-xl p-4 space-y-2">
          <div className="flex justify-between text-sm">
            <span className="text-stone-500">Estimated size</span>
            <span className="font-medium text-stone-800 dark:text-stone-200">
              {estimate.humanReadable}
            </span>
          </div>
          <div className="flex justify-between text-xs text-stone-400">
            <span>{stopCount} stops</span>
            <span>~{durationMin} min audio</span>
          </div>

          {storageOk === false && (
            <div className="flex items-center gap-2 mt-2 text-amber-600 text-xs">
              <AlertCircle className="w-3.5 h-3.5 flex-shrink-0" />
              <span>Not enough storage. Free up some space first.</span>
            </div>
          )}
        </div>

        {/* Size breakdown */}
        <div className="w-full grid grid-cols-2 gap-2 text-xs">
          <SizeItem icon={Headphones} label="Audio" size={estimate.audioBytes} />
          <SizeItem icon={Image} label="Images" size={estimate.imageBytes} />
          <SizeItem icon={FileText} label="Tour data" size={estimate.dataBytes} />
          <SizeItem icon={Map} label="Floor plans" size={estimate.floorPlanBytes} />
        </div>

        <div className="w-full flex flex-col gap-2">
          <Button
            onClick={startDownload}
            disabled={storageOk === false}
            className="w-full bg-stone-900 text-white hover:bg-stone-800 dark:bg-stone-100 dark:text-stone-900"
          >
            <Download className="w-4 h-4 mr-2" />
            Download for offline
          </Button>

          {onSkip && (
            <Button
              variant="ghost"
              onClick={onSkip}
              className="w-full text-stone-500"
            >
              <Wifi className="w-4 h-4 mr-2" />
              Skip — use WiFi instead
            </Button>
          )}
        </div>
      </div>
    );
  }

  // ──────────────────────────────────────────────────────────────────────────
  // DOWNLOADING STATE — Progress bar
  // ──────────────────────────────────────────────────────────────────────────
  if (state === "downloading" && progress) {
    const phase = PHASE_CONFIG[progress.phase] ?? PHASE_CONFIG.estimating;
    const PhaseIcon = phase.icon;
    const speedMBps = progress.speedBps / (1024 * 1024);
    const etaMin = Math.ceil(progress.etaSeconds / 60);

    return (
      <div className="flex flex-col items-center gap-5 p-6 max-w-sm mx-auto">
        <div className="w-14 h-14 rounded-2xl bg-blue-50 dark:bg-blue-950 flex items-center justify-center">
          <Loader2 className="w-7 h-7 text-blue-500 animate-spin" />
        </div>

        <div className="text-center">
          <h2 className="text-lg font-semibold text-stone-900 dark:text-stone-100">
            Preparing your tour
          </h2>
          <p className="text-sm text-stone-500 mt-1">
            {progress.currentItem}
          </p>
        </div>

        {/* Overall progress bar */}
        <div className="w-full">
          <div className="flex justify-between text-xs text-stone-400 mb-1.5">
            <span className="flex items-center gap-1.5">
              <PhaseIcon className="w-3.5 h-3.5" />
              {phase.label}
            </span>
            <span>{Math.round(progress.percent)}%</span>
          </div>
          <div className="w-full h-2.5 bg-stone-100 dark:bg-stone-800 rounded-full overflow-hidden">
            <motion.div
              className="h-full bg-blue-500 rounded-full"
              initial={{ width: 0 }}
              animate={{ width: `${progress.percent}%` }}
              transition={{ duration: 0.3 }}
            />
          </div>
        </div>

        {/* Phase progress */}
        <div className="w-full flex justify-between px-2">
          {(["metadata", "audio", "images", "floorplans"] as const).map((p) => {
            const cfg = PHASE_CONFIG[p];
            const Icon = cfg.icon;
            const isActive = progress.phase === p;
            const isDone = getPhaseOrder(progress.phase) > getPhaseOrder(p);

            return (
              <div key={p} className="flex flex-col items-center gap-1">
                <div
                  className={`w-8 h-8 rounded-full flex items-center justify-center ${
                    isDone
                      ? "bg-emerald-100 dark:bg-emerald-900/50"
                      : isActive
                        ? "bg-blue-100 dark:bg-blue-900/50"
                        : "bg-stone-100 dark:bg-stone-800"
                  }`}
                >
                  {isDone ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                  ) : (
                    <Icon className={`w-4 h-4 ${isActive ? "text-blue-500" : "text-stone-400"}`} />
                  )}
                </div>
                <span className="text-[10px] text-stone-400">{cfg.label}</span>
              </div>
            );
          })}
        </div>

        {/* Stats */}
        <div className="w-full flex justify-between text-xs text-stone-400">
          <span>
            {(progress.downloadedBytes / 1024 / 1024).toFixed(1)} MB
          </span>
          <span>
            {speedMBps > 0.01 ? `${speedMBps.toFixed(1)} MB/s` : "Calculating..."}
          </span>
          <span>
            {progress.etaSeconds > 0 ? (etaMin > 1 ? `~${etaMin} min` : "Almost done") : ""}
          </span>
        </div>

        <Button variant="ghost" onClick={cancelDownload} className="text-stone-400 text-sm">
          <X className="w-4 h-4 mr-1" />
          Cancel
        </Button>
      </div>
    );
  }

  // ──────────────────────────────────────────────────────────────────────────
  // COMPLETE STATE
  // ──────────────────────────────────────────────────────────────────────────
  if (state === "complete" && result) {
    return (
      <motion.div
        initial={{ scale: 0.95, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        className="flex flex-col items-center gap-4 p-6 max-w-sm mx-auto"
      >
        <div className="w-16 h-16 rounded-2xl bg-emerald-50 dark:bg-emerald-950 flex items-center justify-center">
          <CheckCircle2 className="w-8 h-8 text-emerald-500" />
        </div>

        <div className="text-center">
          <h2 className="text-lg font-semibold text-stone-900 dark:text-stone-100">
            Tour saved!
          </h2>
          <p className="text-sm text-stone-500 mt-1">
            Works 100% offline now — enjoy your visit
          </p>
        </div>

        <div className="text-xs text-stone-400 flex gap-3">
          <span>{result.stopsDownloaded} stops</span>
          <span>{(result.totalSizeBytes / 1024 / 1024).toFixed(1)} MB</span>
          {result.audioCompressed && (
            <span>{result.compressionRatio.toFixed(1)}x compressed</span>
          )}
        </div>

        <div className="flex items-center gap-2 text-xs text-emerald-600 dark:text-emerald-400">
          <WifiOff className="w-3.5 h-3.5" />
          <span>No WiFi needed during tour</span>
        </div>
      </motion.div>
    );
  }

  // ──────────────────────────────────────────────────────────────────────────
  // ERROR STATE
  // ──────────────────────────────────────────────────────────────────────────
  return (
    <div className="flex flex-col items-center gap-4 p-6 max-w-sm mx-auto">
      <div className="w-16 h-16 rounded-2xl bg-amber-50 dark:bg-amber-950 flex items-center justify-center">
        <AlertCircle className="w-8 h-8 text-amber-500" />
      </div>

      <div className="text-center">
        <h2 className="text-lg font-semibold text-stone-900 dark:text-stone-100">
          Download incomplete
        </h2>
        <p className="text-sm text-stone-500 mt-1">
          {result?.error || "Something went wrong — but partial content is saved"}
        </p>
      </div>

      <div className="flex gap-2">
        <Button onClick={startDownload} variant="outline">
          Try again
        </Button>
        {onSkip && (
          <Button onClick={onSkip} variant="ghost">
            Continue online
          </Button>
        )}
      </div>
    </div>
  );
}

// =============================================================================
// HELPERS
// =============================================================================

function SizeItem({
  icon: Icon,
  label,
  size,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  size: number;
}) {
  const mb = size / (1024 * 1024);
  const display = mb < 1 ? `${Math.round(mb * 1024)} KB` : `${mb.toFixed(1)} MB`;

  return (
    <div className="flex items-center gap-2 px-3 py-2 bg-stone-50 dark:bg-stone-800/50 rounded-lg">
      <Icon className="w-3.5 h-3.5 text-stone-400" />
      <span className="text-stone-500 flex-1">{label}</span>
      <span className="font-medium text-stone-700 dark:text-stone-300">{display}</span>
    </div>
  );
}

function getPhaseOrder(phase: string): number {
  const order = ["estimating", "metadata", "audio", "images", "floorplans", "complete"];
  return order.indexOf(phase);
}
