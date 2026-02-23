"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, ExternalLink, Shield, Globe, BookOpen, AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { ProvenanceInfo, DataProvenance } from "@/types/tour";
import {
  PROVENANCE_LABELS,
  PROVENANCE_COLORS,
  LOW_CONFIDENCE_THRESHOLD,
} from "@/lib/provenance";

interface ProvenanceBadgeProps {
  provenanceInfo: ProvenanceInfo;
  /** Size of the badge */
  size?: "sm" | "md";
  /** Whether to show the confidence indicator */
  showConfidence?: boolean;
  /** Custom class name */
  className?: string;
  /** Data staleness — shows a yellow warning badge when "stale" */
  staleness?: "fresh" | "aging" | "stale";
}

const PROVENANCE_ICONS: Record<DataProvenance, typeof Shield> = {
  "museum-verified": Shield,
  "curated-verified": Shield,
  "web-sourced": Globe,
  "general-context": BookOpen,
};

/**
 * Badge showing data provenance with tap-to-view sources
 */
export function ProvenanceBadge({
  provenanceInfo,
  size = "sm",
  showConfidence = false,
  className = "",
  staleness,
}: ProvenanceBadgeProps) {
  const [isOpen, setIsOpen] = useState(false);
  
  const { provenance, confidence, sources, note } = provenanceInfo;
  const colors = PROVENANCE_COLORS[provenance];
  const Icon = PROVENANCE_ICONS[provenance];
  const label = PROVENANCE_LABELS[provenance];
  const isLowConfidence = confidence < LOW_CONFIDENCE_THRESHOLD;
  const isStaleData = staleness === "stale";
  
  const sizeClasses = {
    sm: "text-xs px-2 py-0.5 gap-1",
    md: "text-sm px-3 py-1 gap-1.5",
  };

  return (
    <>
      <div className="inline-flex items-center gap-1">
        <button
          onClick={() => setIsOpen(true)}
          className={`
            inline-flex items-center rounded-full border transition-colors
            ${colors.bg} ${colors.text} ${colors.border}
            ${sizeClasses[size]}
            hover:opacity-80 active:scale-95
            ${className}
          `}
        >
          <Icon className={size === "sm" ? "w-3 h-3" : "w-4 h-4"} />
          <span className="font-medium">{label}</span>
          {showConfidence && (
            <span className={`opacity-70 ${isLowConfidence ? "text-amber-600" : ""}`}>
              {Math.round(confidence * 100)}%
            </span>
          )}
        </button>
        {isStaleData && (
          <span
            className="inline-flex items-center gap-0.5 rounded-full bg-yellow-100 dark:bg-yellow-900/20 border border-yellow-300 dark:border-yellow-700 text-yellow-700 dark:text-yellow-400 px-1.5 py-0.5 text-[10px] font-medium"
            title="Data is more than 7 days old and may be outdated"
          >
            <AlertTriangle className="w-2.5 h-2.5" />
            Stale
          </span>
        )}
      </div>

      {/* Sources Modal */}
      <AnimatePresence>
        {isOpen && (
          <ProvenanceModal
            provenanceInfo={provenanceInfo}
            onClose={() => setIsOpen(false)}
          />
        )}
      </AnimatePresence>
    </>
  );
}

/**
 * Modal showing full provenance details and sources
 */
function ProvenanceModal({
  provenanceInfo,
  onClose,
}: {
  provenanceInfo: ProvenanceInfo;
  onClose: () => void;
}) {
  const { provenance, confidence, sources, note } = provenanceInfo;
  const colors = PROVENANCE_COLORS[provenance];
  const Icon = PROVENANCE_ICONS[provenance];
  const label = PROVENANCE_LABELS[provenance];
  const isLowConfidence = confidence < LOW_CONFIDENCE_THRESHOLD;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-end sm:items-center justify-center p-4"
      onClick={onClose}
    >
      <motion.div
        initial={{ y: 100, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: 100, opacity: 0 }}
        transition={{ type: "spring", damping: 25, stiffness: 300 }}
        className="bg-card rounded-2xl w-full max-w-md shadow-xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className={`p-4 ${colors.bg} border-b ${colors.border}`}>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Icon className={`w-5 h-5 ${colors.text}`} />
              <h3 className={`font-semibold ${colors.text}`}>{label}</h3>
            </div>
            <button
              onClick={onClose}
              className="p-1 rounded-full hover:bg-black/10 transition-colors"
            >
              <X className="w-5 h-5 text-muted-foreground" />
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="p-4 space-y-4">
          {/* Confidence meter */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm text-muted-foreground">Confidence</span>
              <span className={`text-sm font-medium ${isLowConfidence ? "text-amber-600" : "text-foreground"}`}>
                {Math.round(confidence * 100)}%
              </span>
            </div>
            <div className="h-2 bg-muted rounded-full overflow-hidden">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${confidence * 100}%` }}
                transition={{ duration: 0.5, ease: "easeOut" }}
                className={`h-full rounded-full ${
                  confidence >= 0.8 ? "bg-emerald-500" :
                  confidence >= 0.6 ? "bg-blue-500" :
                  confidence >= 0.4 ? "bg-amber-500" :
                  "bg-gray-400"
                }`}
              />
            </div>
            {isLowConfidence && (
              <p className="text-xs text-amber-600 mt-1">
                ⚠️ This information has lower confidence and may need verification.
              </p>
            )}
          </div>

          {/* Note if present */}
          {note && (
            <div className="bg-muted/50 rounded-lg p-3">
              <p className="text-sm text-muted-foreground">{note}</p>
            </div>
          )}

          {/* Sources */}
          <div>
            <h4 className="text-sm font-medium text-foreground mb-2">Sources</h4>
            {sources.length > 0 ? (
              <ul className="space-y-2">
                {sources.map((source, i) => (
                  <li key={i}>
                    <a
                      href={source.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-2 p-2 rounded-lg bg-muted/50 hover:bg-muted transition-colors group"
                    >
                      <ExternalLink className="w-4 h-4 text-muted-foreground group-hover:text-foreground" />
                      <span className="text-sm text-foreground flex-1 truncate">
                        {source.title || new URL(source.url).hostname}
                      </span>
                    </a>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground italic">
                No external sources available for this content.
              </p>
            )}
          </div>

          {/* What this means */}
          <div className="bg-muted/30 rounded-lg p-3 border border-border">
            <h4 className="text-xs font-medium text-muted-foreground mb-1">What this means</h4>
            <p className="text-xs text-muted-foreground">
              {provenance === "museum-verified" && 
                "This information comes directly from official museum sources and has been verified."}
              {provenance === "web-sourced" && 
                "This information was gathered from reputable web sources but may not be officially verified by the museum."}
              {provenance === "general-context" && 
                "This is general information based on art history knowledge. It may not reflect the museum's official interpretation."}
            </p>
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-border">
          <Button onClick={onClose} variant="outline" className="w-full">
            Close
          </Button>
        </div>
      </motion.div>
    </motion.div>
  );
}

/**
 * Compact inline provenance indicator
 */
export function ProvenanceIndicator({
  provenance,
  confidence,
  className = "",
  staleness,
}: {
  provenance: DataProvenance;
  confidence: number;
  className?: string;
  staleness?: "fresh" | "aging" | "stale";
}) {
  const colors = PROVENANCE_COLORS[provenance];
  const Icon = PROVENANCE_ICONS[provenance];
  const isLowConfidence = confidence < LOW_CONFIDENCE_THRESHOLD;

  return (
    <span
      className={`inline-flex items-center gap-1 ${colors.text} ${className}`}
      title={`${PROVENANCE_LABELS[provenance]} (${Math.round(confidence * 100)}% confidence)${staleness === "stale" ? " — data may be outdated" : ""}`}
    >
      <Icon className="w-3 h-3" />
      {isLowConfidence && <span className="text-amber-500">⚠</span>}
      {staleness === "stale" && (
        <AlertTriangle className="w-3 h-3 text-yellow-500" />
      )}
    </span>
  );
}
