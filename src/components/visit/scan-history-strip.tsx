"use client";

/**
 * =============================================================================
 * SCAN HISTORY STRIP — "Things you scanned today"
 * =============================================================================
 *
 * A horizontally scrollable strip showing items the visitor scanned during
 * the current visit. Persisted in sessionStorage for the visit duration.
 */

import React, { useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Camera, ExternalLink, Sparkles } from "lucide-react";

// =============================================================================
// TYPES
// =============================================================================

export interface ScanHistoryItem {
  id: string;
  title: string;
  /** Where the match came from */
  source: "tour" | "museum" | "database" | "wikipedia" | "vision" | "unknown";
  /** Confidence of the match */
  confidence: number;
  /** When the scan happened */
  scannedAt: string;
  /** External URL (Wikipedia, etc.) */
  sourceUrl?: string;
  /** Brief description */
  description?: string;
}

// =============================================================================
// STORAGE HELPERS
// =============================================================================

const STORAGE_KEY = "musestream-scan-history";

export function getScanHistory(): ScanHistoryItem[] {
  if (typeof window === "undefined") return [];
  try {
    const stored = sessionStorage.getItem(STORAGE_KEY);
    return stored ? JSON.parse(stored) : [];
  } catch {
    return [];
  }
}

export function addToScanHistory(item: ScanHistoryItem): void {
  if (typeof window === "undefined") return;
  try {
    const history = getScanHistory();
    if (history.some((h) => h.title.toLowerCase() === item.title.toLowerCase())) return;
    history.unshift(item);
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(history.slice(0, 50)));
  } catch {
    // storage full or unavailable
  }
}

export function clearScanHistory(): void {
  if (typeof window === "undefined") return;
  try {
    sessionStorage.removeItem(STORAGE_KEY);
  } catch { /* ignore */ }
}

// =============================================================================
// COMPONENT
// =============================================================================

interface ScanHistoryStripProps {
  items: ScanHistoryItem[];
  onItemTap?: (item: ScanHistoryItem) => void;
  onSpeak?: (text: string) => void;
}

export function ScanHistoryStrip({ items, onItemTap, onSpeak }: ScanHistoryStripProps) {
  const handleTap = useCallback(
    (item: ScanHistoryItem) => {
      if (onItemTap) {
        onItemTap(item);
      } else if (item.description && onSpeak) {
        onSpeak(item.description);
      }
    },
    [onItemTap, onSpeak],
  );

  if (items.length === 0) return null;

  return (
    <div className="w-full" role="region" aria-label="Scan history">
      <div className="flex items-center gap-2 px-6 mb-2">
        <Camera className="w-3.5 h-3.5 text-muted-foreground" />
        <span className="text-xs font-medium text-muted-foreground">
          Things you scanned today
        </span>
        <span className="text-[10px] text-muted-foreground/60 ml-auto">
          {items.length} item{items.length !== 1 ? "s" : ""}
        </span>
      </div>

      <div
        className="flex gap-2.5 overflow-x-auto px-6 pb-2 scrollbar-hide snap-x snap-mandatory"
        style={{ WebkitOverflowScrolling: "touch" }}
      >
        <AnimatePresence mode="popLayout">
          {items.map((item, idx) => (
            <motion.button
              key={item.id}
              initial={{ opacity: 0, scale: 0.8, x: -20 }}
              animate={{ opacity: 1, scale: 1, x: 0 }}
              exit={{ opacity: 0, scale: 0.8 }}
              transition={{ delay: idx * 0.05 }}
              onClick={() => handleTap(item)}
              className="flex-shrink-0 snap-start rounded-xl bg-card border border-border/50 px-3.5 py-2.5 text-left hover:border-[var(--sage)]/50 hover:bg-card/80 transition-all min-w-[160px] max-w-[200px]"
              aria-label={`Scanned: ${item.title}`}
            >
              <div className="flex items-start gap-2">
                <SourceBadge source={item.source} />
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-medium text-foreground truncate leading-tight">
                    {item.title}
                  </p>
                  {item.description && (
                    <p className="text-[10px] text-muted-foreground mt-0.5 line-clamp-2 leading-tight">
                      {item.description.slice(0, 80)}
                    </p>
                  )}
                  <div className="flex items-center gap-1 mt-1">
                    <span className="text-[9px] text-muted-foreground/60">
                      {formatTime(item.scannedAt)}
                    </span>
                    {item.sourceUrl && (
                      <ExternalLink className="w-2.5 h-2.5 text-muted-foreground/40" />
                    )}
                  </div>
                </div>
              </div>
            </motion.button>
          ))}
        </AnimatePresence>
      </div>
    </div>
  );
}

// =============================================================================
// HELPERS
// =============================================================================

function SourceBadge({ source }: { source: ScanHistoryItem["source"] }) {
  const config: Record<string, { color: string; label: string }> = {
    tour: { color: "bg-[var(--sage)]/20 text-[var(--sage)]", label: "Tour" },
    museum: { color: "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400", label: "Museum" },
    database: { color: "bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400", label: "DB" },
    wikipedia: { color: "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400", label: "Wiki" },
    vision: { color: "bg-pink-100 text-pink-700 dark:bg-pink-900/30 dark:text-pink-400", label: "AI" },
    unknown: { color: "bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-400", label: "?" },
  };

  const c = config[source] || config.unknown;

  return (
    <span className={`inline-flex items-center justify-center text-[8px] font-bold uppercase rounded px-1 py-0.5 ${c.color}`}>
      {source === "wikipedia" && <Sparkles className="w-2 h-2 mr-0.5" />}
      {c.label}
    </span>
  );
}

function formatTime(isoString: string): string {
  try {
    const date = new Date(isoString);
    return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  } catch {
    return "";
  }
}
