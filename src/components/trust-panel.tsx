"use client";

/**
 * =============================================================================
 * TRUST PANEL — "Why trust this narration?" visitor-facing transparency
 * =============================================================================
 *
 * PROGRESSIVE DISCLOSURE:
 *
 *   Layer 1  BADGE       Tiny inline badge next to the stop title.
 *            Tap → opens the panel.
 *            Colors: emerald (verified), blue (high), sky (standard),
 *                    amber (provisional), gray (low).
 *
 *   Layer 2  PANEL       Bottom-sheet with:
 *            - Trust level description
 *            - Confidence meter
 *            - Curator review status
 *            - Freshness indicator
 *            - Source list
 *            - "How we build these tours" explainer
 *
 *   Layer 3  CLAIM DETAIL  Tap a claim in the panel → see per-claim sources,
 *            confidence, and curator status.
 *
 * DESIGN PRINCIPLES:
 *   - Non-intrusive: casual visitors see just the badge
 *   - Informative: curious visitors get the full story
 *   - Honest: we show limitations, not just strengths
 *   - Beautiful: consistent with the app's warm, museum aesthetic
 *
 * =============================================================================
 */

import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  ShieldCheck,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Clock,
  UserCheck,
  BookOpen,
  AlertTriangle,
  X,
  Flag,
  Info,
} from "lucide-react";
import { Button } from "@/components/ui/button";

import type { StopTrustSummary, ClaimTrust, TrustLevel } from "@/lib/trust/trust-types";
import { getTrustCopy, getTrustLevelColors, getFreshnessLabel } from "@/lib/trust/trust-copy";
import type { TrustCopySet } from "@/lib/trust/trust-copy";

// =============================================================================
// TRUST BADGE (Layer 1) — Inline, non-intrusive
// =============================================================================

interface TrustBadgeProps {
  trustLevel: TrustLevel;
  trustScore: number;
  language?: string;
  onClick?: () => void;
  className?: string;
}

export function TrustBadge({
  trustLevel,
  trustScore,
  language = "en",
  onClick,
  className = "",
}: TrustBadgeProps) {
  const copy = getTrustCopy(language);
  const colors = getTrustLevelColors(trustLevel);
  const levelCopy = copy.trustLevels[trustLevel];

  return (
    <button
      onClick={onClick}
      className={`
        inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1
        text-xs font-medium transition-all
        ${colors.bg} ${colors.text} ${colors.border}
        hover:opacity-80 active:scale-95
        ${className}
      `}
      title={levelCopy.tooltip}
      aria-label={`Trust level: ${levelCopy.badge}. Tap for details.`}
    >
      <ShieldCheck className="w-3.5 h-3.5" />
      <span>{levelCopy.badge}</span>
    </button>
  );
}

// =============================================================================
// TRUST PANEL (Layer 2) — Bottom-sheet with full transparency
// =============================================================================

interface TrustPanelProps {
  stopTrust: StopTrustSummary;
  language?: string;
  isOpen: boolean;
  onClose: () => void;
  onReport?: (claimId?: string) => void;
}

export function TrustPanel({
  stopTrust,
  language = "en",
  isOpen,
  onClose,
  onReport,
}: TrustPanelProps) {
  const copy = getTrustCopy(language);
  const colors = getTrustLevelColors(stopTrust.overallTrustLevel);
  const [expandedClaimId, setExpandedClaimId] = useState<string | null>(null);
  const [showHowWeWork, setShowHowWeWork] = useState(false);

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-end sm:items-center justify-center"
          onClick={onClose}
        >
          <motion.div
            initial={{ y: "100%" }}
            animate={{ y: 0 }}
            exit={{ y: "100%" }}
            transition={{ type: "spring", damping: 28, stiffness: 300 }}
            className="bg-card rounded-t-2xl sm:rounded-2xl w-full max-w-lg max-h-[85vh] overflow-hidden shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className={`p-4 ${colors.bg} border-b ${colors.border}`}>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <ShieldCheck className={`w-5 h-5 ${colors.text}`} />
                  <h2 className={`font-semibold ${colors.text}`}>
                    {copy.panelTitle}
                  </h2>
                </div>
                <button
                  onClick={onClose}
                  className="p-1 rounded-full hover:bg-black/10 transition-colors"
                  aria-label={copy.close}
                >
                  <X className="w-5 h-5 text-muted-foreground" />
                </button>
              </div>
              <p className="text-xs text-muted-foreground mt-1">
                {copy.panelSubtitle}
              </p>
            </div>

            {/* Scrollable content */}
            <div className="overflow-y-auto max-h-[65vh] p-4 space-y-4">

              {/* Trust level summary */}
              <TrustLevelSection
                trustLevel={stopTrust.overallTrustLevel}
                trustScore={stopTrust.overallTrustScore}
                copy={copy}
              />

              {/* Confidence meter */}
              <ConfidenceMeter
                score={stopTrust.overallTrustScore}
                copy={copy}
              />

              {/* Curator review */}
              <CuratorReviewSection
                curatorReview={stopTrust.curatorReview}
                totalClaims={stopTrust.totalClaims}
                copy={copy}
              />

              {/* Freshness */}
              <FreshnessSection
                freshness={stopTrust.freshness}
                language={language}
                copy={copy}
              />

              {/* Claims detail (expandable) */}
              {stopTrust.claims.length > 0 && (
                <div>
                  <h3 className="text-sm font-medium text-foreground mb-2">
                    {copy.sections.sources} ({stopTrust.totalClaims})
                  </h3>
                  <div className="space-y-1.5">
                    {stopTrust.claims.map((ct) => (
                      <ClaimRow
                        key={ct.claim.id}
                        claimTrust={ct}
                        isExpanded={expandedClaimId === ct.claim.id}
                        onToggle={() => setExpandedClaimId(
                          expandedClaimId === ct.claim.id ? null : ct.claim.id,
                        )}
                        copy={copy}
                        language={language}
                        onReport={onReport}
                      />
                    ))}
                  </div>
                </div>
              )}

              {/* How we work (collapsible) */}
              <div>
                <button
                  onClick={() => setShowHowWeWork((prev) => !prev)}
                  className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors py-1"
                >
                  <Info className="w-3.5 h-3.5" />
                  <span>{copy.sections.howWeWork}</span>
                  {showHowWeWork
                    ? <ChevronUp className="w-3 h-3" />
                    : <ChevronDown className="w-3 h-3" />}
                </button>
                <AnimatePresence>
                  {showHowWeWork && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      className="overflow-hidden"
                    >
                      <div className="mt-2 space-y-2 p-3 rounded-xl bg-muted/40 border border-border/50">
                        {copy.howWeWork.map((step, i) => (
                          <p key={i} className="text-xs text-muted-foreground leading-relaxed">
                            {step}
                          </p>
                        ))}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>

            {/* Footer */}
            <div className="p-4 border-t border-border flex gap-2">
              {onReport && (
                <Button
                  onClick={() => onReport()}
                  variant="outline"
                  size="sm"
                  className="flex-1 gap-1.5"
                >
                  <Flag className="w-3.5 h-3.5" />
                  {copy.reportIssue}
                </Button>
              )}
              <Button
                onClick={onClose}
                variant="outline"
                size="sm"
                className="flex-1"
              >
                {copy.close}
              </Button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

// =============================================================================
// SUB-COMPONENTS
// =============================================================================

function TrustLevelSection({
  trustLevel,
  trustScore,
  copy,
}: {
  trustLevel: TrustLevel;
  trustScore: number;
  copy: TrustCopySet;
}) {
  const colors = getTrustLevelColors(trustLevel);
  const levelCopy = copy.trustLevels[trustLevel];

  return (
    <div className={`p-3 rounded-xl ${colors.bg} border ${colors.border}`}>
      <div className="flex items-center gap-2 mb-1.5">
        <ShieldCheck className={`w-4 h-4 ${colors.text}`} />
        <span className={`text-sm font-semibold ${colors.text}`}>
          {levelCopy.badge}
        </span>
        <span className={`ml-auto text-xs ${colors.text} opacity-70`}>
          {trustScore}/100
        </span>
      </div>
      <p className="text-xs text-muted-foreground leading-relaxed">
        {levelCopy.description}
      </p>
    </div>
  );
}

function ConfidenceMeter({
  score,
  copy,
}: {
  score: number;
  copy: TrustCopySet;
}) {
  const level = score >= 75 ? "high" : score >= 55 ? "medium" : "low";
  const label = copy.confidenceMeter[level];
  const meterColor =
    level === "high" ? "bg-emerald-500" :
    level === "medium" ? "bg-sky-500" : "bg-amber-500";

  return (
    <div>
      <div className="flex items-center justify-between mb-1.5">
        <span className="text-xs text-muted-foreground">{copy.confidenceMeter.label}</span>
        <span className="text-xs font-medium text-foreground">{label}</span>
      </div>
      <div className="h-2 bg-muted rounded-full overflow-hidden">
        <motion.div
          initial={{ width: 0 }}
          animate={{ width: `${score}%` }}
          transition={{ duration: 0.6, ease: "easeOut" }}
          className={`h-full rounded-full ${meterColor}`}
        />
      </div>
    </div>
  );
}

function CuratorReviewSection({
  curatorReview,
  totalClaims,
  copy,
}: {
  curatorReview: StopTrustSummary["curatorReview"];
  totalClaims: number;
  copy: TrustCopySet;
}) {
  const approvedPct = totalClaims > 0
    ? Math.round((curatorReview.approved / totalClaims) * 100)
    : 0;

  return (
    <div>
      <h3 className="text-xs text-muted-foreground mb-1.5">
        {copy.sections.curatorReview}
      </h3>
      <div className="flex items-center gap-2 text-sm">
        <UserCheck className="w-4 h-4 text-muted-foreground" />
        {curatorReview.approved > 0 ? (
          <span className="text-foreground">
            <span className="font-medium text-emerald-600 dark:text-emerald-400">
              {approvedPct}%
            </span>
            {" "}of facts curator-approved
            ({curatorReview.approved}/{totalClaims})
          </span>
        ) : curatorReview.pending > 0 ? (
          <span className="text-amber-600 dark:text-amber-400">
            {copy.curatorStatus.pending_review.tooltip}
          </span>
        ) : (
          <span className="text-muted-foreground">
            {copy.curatorStatus.unreviewed.tooltip}
          </span>
        )}
      </div>
      {curatorReview.flagged > 0 && (
        <div className="flex items-center gap-1.5 mt-1 text-xs text-amber-600 dark:text-amber-400">
          <AlertTriangle className="w-3 h-3" />
          <span>{curatorReview.flagged} fact(s) under revision</span>
        </div>
      )}
    </div>
  );
}

function FreshnessSection({
  freshness,
  language,
  copy,
}: {
  freshness: StopTrustSummary["freshness"];
  language: string;
  copy: TrustCopySet;
}) {
  const label = getFreshnessLabel(freshness.oldestVerificationDays, language);

  return (
    <div>
      <h3 className="text-xs text-muted-foreground mb-1.5">
        {copy.sections.freshness}
      </h3>
      <div className="flex items-center gap-2 text-sm">
        <Clock className="w-4 h-4 text-muted-foreground" />
        <span className={`${freshness.allFresh ? "text-foreground" : "text-amber-600 dark:text-amber-400"}`}>
          {label}
        </span>
      </div>
      {freshness.staleClaims > 0 && (
        <p className="text-xs text-amber-600 dark:text-amber-400 mt-1">
          {freshness.staleClaims} fact(s) may need refreshing
        </p>
      )}
    </div>
  );
}

function ClaimRow({
  claimTrust,
  isExpanded,
  onToggle,
  copy,
  language,
  onReport,
}: {
  claimTrust: ClaimTrust;
  isExpanded: boolean;
  onToggle: () => void;
  copy: TrustCopySet;
  language: string;
  onReport?: (claimId?: string) => void;
}) {
  const colors = getTrustLevelColors(claimTrust.trustLevel);

  return (
    <div className="rounded-lg border border-border/50 overflow-hidden">
      <button
        onClick={onToggle}
        className="w-full flex items-center gap-2 p-2.5 text-left hover:bg-muted/30 transition-colors"
      >
        <span className={`shrink-0 w-2 h-2 rounded-full ${colors.meterColor}`} />
        <span className="flex-1 text-xs text-foreground truncate">
          {claimTrust.claim.text.slice(0, 80)}
          {claimTrust.claim.text.length > 80 ? "..." : ""}
        </span>
        <span className={`shrink-0 text-[10px] px-1.5 py-0.5 rounded-full ${colors.bg} ${colors.text}`}>
          {claimTrust.badge}
        </span>
        {isExpanded
          ? <ChevronUp className="w-3 h-3 text-muted-foreground shrink-0" />
          : <ChevronDown className="w-3 h-3 text-muted-foreground shrink-0" />}
      </button>

      <AnimatePresence>
        {isExpanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden"
          >
            <div className="px-3 pb-3 space-y-2 border-t border-border/30">
              {/* Explanation */}
              <p className="text-xs text-muted-foreground leading-relaxed pt-2">
                {claimTrust.explanation}
              </p>

              {/* Sources */}
              {claimTrust.signals.provenance.sourceNames.length > 0 && (
                <div className="space-y-1">
                  {claimTrust.signals.provenance.sourceNames.map((name, i) => (
                    <div key={i} className="flex items-center gap-1.5 text-xs text-foreground/70">
                      <BookOpen className="w-3 h-3" />
                      <span>{name}</span>
                      {i === 0 && claimTrust.signals.provenance.primarySourceUrl && (
                        <a
                          href={claimTrust.signals.provenance.primarySourceUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-blue-600 dark:text-blue-400 hover:underline"
                        >
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {/* Report button */}
              {onReport && (
                <button
                  onClick={(e) => { e.stopPropagation(); onReport(claimTrust.claim.id); }}
                  className="flex items-center gap-1 text-[10px] text-muted-foreground hover:text-foreground transition-colors"
                >
                  <Flag className="w-2.5 h-2.5" />
                  <span>{copy.reportIssue}</span>
                </button>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// =============================================================================
// CONVENIENCE WRAPPER — Badge + Panel together
// =============================================================================

interface TrustTransparencyProps {
  stopTrust: StopTrustSummary;
  language?: string;
  onReport?: (claimId?: string) => void;
  className?: string;
}

export function TrustTransparency({
  stopTrust,
  language = "en",
  onReport,
  className = "",
}: TrustTransparencyProps) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <>
      <TrustBadge
        trustLevel={stopTrust.overallTrustLevel}
        trustScore={stopTrust.overallTrustScore}
        language={language}
        onClick={() => setIsOpen(true)}
        className={className}
      />
      <TrustPanel
        stopTrust={stopTrust}
        language={language}
        isOpen={isOpen}
        onClose={() => setIsOpen(false)}
        onReport={onReport}
      />
    </>
  );
}
