"use client";

/**
 * =============================================================================
 * CREATOR TOOLS — In-the-moment content creation for TikTok/Instagram/Reels
 * =============================================================================
 *
 * Five components:
 *   1. PHOTO GUIDE CARD     — Best angle, lighting, composition tips
 *   2. CAPTION CARD         — One-tap copy of bite-sized facts
 *   3. AUDIO CLIP CARD      — 15-second voiceover script + copy
 *   4. SOCIAL EXPORT PANEL  — Platform-specific one-tap export
 *   5. CREATOR TOOLBAR      — Unified toolbar wrapping all tools
 *
 * Design: Bold, creator-friendly. Purple/pink gradient accents on dark.
 * Big tap targets. Copy-to-clipboard everywhere. Fast, no friction.
 * =============================================================================
 */

import React, { useState, useCallback, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Camera,
  Lightbulb,
  Copy,
  Check,
  Mic,
  Share2,
  ChevronDown,
  ChevronUp,
  Sparkles,
  Eye,
  Film,
  Instagram,
  Twitter,
  Smartphone,
  PlayCircle,
} from "lucide-react";
import type { VisitPlanStop } from "@/types/tour";
import {
  generatePhotoGuidance,
  generateCaptionPack,
  generateAudioClipScript,
  generateSocialExport,
  type PhotoGuidance,
  type CaptionPack,
  type AudioClipScript,
  type SocialExportCard,
  type SocialPlatform,
} from "@/lib/creator-mode-engine";

// =============================================================================
// SHARED COPY BUTTON
// =============================================================================

function CopyButton({ text, label = "Copy" }: { text: string; label?: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback: create textarea
      const ta = document.createElement("textarea");
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  }, [text]);

  return (
    <button
      onClick={handleCopy}
      className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-all ${
        copied
          ? "bg-emerald-500/20 text-emerald-400 border border-emerald-500/30"
          : "bg-purple-500/10 text-purple-300 border border-purple-500/20 hover:bg-purple-500/20"
      }`}
    >
      {copied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
      {copied ? "Copied!" : label}
    </button>
  );
}

// =============================================================================
// 1. PHOTO GUIDE CARD
// =============================================================================

export interface PhotoGuideCardProps {
  stop: VisitPlanStop;
}

export function PhotoGuideCard({ stop }: PhotoGuideCardProps) {
  const [expanded, setExpanded] = useState(false);
  const guidance = useMemo(() => generatePhotoGuidance(stop), [stop]);

  return (
    <div className="rounded-xl bg-gradient-to-br from-purple-950/40 to-stone-900 border border-purple-900/30 overflow-hidden">
      <button
        onClick={() => setExpanded(prev => !prev)}
        className="w-full flex items-center gap-3 px-4 py-3 hover:bg-purple-900/10 transition-colors"
      >
        <Camera className="w-4 h-4 text-purple-400 flex-shrink-0" />
        <span className="text-sm font-medium text-purple-200 flex-1 text-left">Photo Guide</span>
        <span className="text-[10px] text-purple-400/60">{guidance.clockPosition}</span>
        {expanded ? <ChevronUp className="w-3 h-3 text-purple-400" /> : <ChevronDown className="w-3 h-3 text-purple-400" />}
      </button>

      <AnimatePresence>
        {expanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden"
          >
            <div className="px-4 pb-4 space-y-3">
              {/* Best angle */}
              <div className="space-y-1">
                <p className="text-[10px] text-purple-400 uppercase tracking-wider font-medium">Best angle</p>
                <p className="text-xs text-stone-200">{guidance.angleTip}</p>
              </div>

              {/* Lighting */}
              <div className="space-y-1">
                <p className="text-[10px] text-purple-400 uppercase tracking-wider font-medium">Lighting</p>
                <p className="text-xs text-stone-200">{guidance.lighting.tip}</p>
              </div>

              {/* Composition */}
              <div className="space-y-1">
                <p className="text-[10px] text-purple-400 uppercase tracking-wider font-medium">Composition</p>
                <p className="text-xs text-stone-200">{guidance.composition.tip}</p>
              </div>

              {/* Video tip */}
              <div className="flex items-start gap-2 p-2 rounded-lg bg-purple-900/20 border border-purple-800/20">
                <Film className="w-3.5 h-3.5 text-pink-400 mt-0.5 flex-shrink-0" />
                <p className="text-xs text-pink-200">{guidance.videoTip}</p>
              </div>

              {/* Selfie spot */}
              {guidance.selfieSpot && guidance.selfieTip && (
                <div className="flex items-start gap-2 p-2 rounded-lg bg-pink-900/20 border border-pink-800/20">
                  <Smartphone className="w-3.5 h-3.5 text-pink-400 mt-0.5 flex-shrink-0" />
                  <p className="text-xs text-pink-200">{guidance.selfieTip}</p>
                </div>
              )}

              {/* Detail shot */}
              {guidance.detailShot && (
                <div className="flex items-start gap-2 p-2 rounded-lg bg-indigo-900/20 border border-indigo-800/20">
                  <Eye className="w-3.5 h-3.5 text-indigo-400 mt-0.5 flex-shrink-0" />
                  <p className="text-xs text-indigo-200">{guidance.detailShot}</p>
                </div>
              )}

              {/* Crowd tip */}
              <p className="text-[10px] text-stone-500">{guidance.crowdTip}</p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// =============================================================================
// 2. CAPTION CARD — Bite-sized facts with one-tap copy
// =============================================================================

export interface CaptionCardProps {
  stop: VisitPlanStop;
  museumName: string;
}

export function CaptionCard({ stop, museumName }: CaptionCardProps) {
  const [expanded, setExpanded] = useState(false);
  const [activeAlt, setActiveAlt] = useState(0);
  const pack = useMemo(() => generateCaptionPack(stop, museumName), [stop, museumName]);

  return (
    <div className="rounded-xl bg-gradient-to-br from-pink-950/40 to-stone-900 border border-pink-900/30 overflow-hidden">
      <button
        onClick={() => setExpanded(prev => !prev)}
        className="w-full flex items-center gap-3 px-4 py-3 hover:bg-pink-900/10 transition-colors"
      >
        <Lightbulb className="w-4 h-4 text-pink-400 flex-shrink-0" />
        <span className="text-sm font-medium text-pink-200 flex-1 text-left">Caption Facts</span>
        {expanded ? <ChevronUp className="w-3 h-3 text-pink-400" /> : <ChevronDown className="w-3 h-3 text-pink-400" />}
      </button>

      <AnimatePresence>
        {expanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden"
          >
            <div className="px-4 pb-4 space-y-3">
              {/* Primary fact */}
              <div className="p-3 rounded-lg bg-stone-800/60 border border-stone-700/40">
                <p className="text-sm text-stone-100 leading-relaxed">
                  {pack.primary.emoji} {pack.primary.headline}
                </p>
                <div className="flex items-center justify-between mt-2">
                  <span className="text-[10px] text-stone-500">{pack.primary.source}</span>
                  <CopyButton text={pack.primary.headline} />
                </div>
              </div>

              {/* Alternative facts */}
              {pack.alternatives.length > 0 && (
                <div className="space-y-1.5">
                  <p className="text-[10px] text-pink-400 uppercase tracking-wider font-medium">More options</p>
                  {pack.alternatives.map((alt, idx) => (
                    <div key={idx} className="flex items-center gap-2 p-2 rounded-lg bg-stone-800/30">
                      <span className="text-xs flex-1 text-stone-300">{alt.emoji} {alt.headline}</span>
                      <CopyButton text={alt.headline} label="Copy" />
                    </div>
                  ))}
                </div>
              )}

              {/* Platform captions */}
              <div className="space-y-2">
                <p className="text-[10px] text-pink-400 uppercase tracking-wider font-medium">Ready to paste</p>
                <div className="flex gap-2">
                  <CopyButton text={pack.instagramCaption} label="Instagram" />
                  <CopyButton text={pack.tiktokCaption} label="TikTok" />
                  <CopyButton text={pack.twitterCaption} label="X/Twitter" />
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// =============================================================================
// 3. AUDIO CLIP CARD — 15-second voiceover script
// =============================================================================

export interface AudioClipCardProps {
  stop: VisitPlanStop;
  museumName: string;
}

export function AudioClipCard({ stop, museumName }: AudioClipCardProps) {
  const [expanded, setExpanded] = useState(false);
  const clip = useMemo(() => generateAudioClipScript(stop, museumName), [stop, museumName]);

  return (
    <div className="rounded-xl bg-gradient-to-br from-indigo-950/40 to-stone-900 border border-indigo-900/30 overflow-hidden">
      <button
        onClick={() => setExpanded(prev => !prev)}
        className="w-full flex items-center gap-3 px-4 py-3 hover:bg-indigo-900/10 transition-colors"
      >
        <Mic className="w-4 h-4 text-indigo-400 flex-shrink-0" />
        <span className="text-sm font-medium text-indigo-200 flex-1 text-left">Voiceover Script</span>
        <span className="text-[10px] text-indigo-400/60">~{clip.estimatedSeconds}s</span>
        {expanded ? <ChevronUp className="w-3 h-3 text-indigo-400" /> : <ChevronDown className="w-3 h-3 text-indigo-400" />}
      </button>

      <AnimatePresence>
        {expanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden"
          >
            <div className="px-4 pb-4 space-y-3">
              {/* Script */}
              <div className="p-3 rounded-lg bg-stone-800/60 border border-stone-700/40">
                <p className="text-sm text-stone-100 leading-relaxed italic">
                  &ldquo;{clip.script}&rdquo;
                </p>
                <div className="flex items-center justify-between mt-2">
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] text-stone-500">{clip.wordCount} words</span>
                    <span className="text-[10px] text-stone-500">\u00B7</span>
                    <span className="text-[10px] text-stone-500">~{clip.estimatedSeconds}s</span>
                    {clip.endsWithHook && (
                      <>
                        <span className="text-[10px] text-stone-500">\u00B7</span>
                        <span className="text-[10px] text-amber-400">Hook ending</span>
                      </>
                    )}
                  </div>
                  <CopyButton text={clip.script} />
                </div>
              </div>

              {/* Attribution */}
              <div className="flex items-center gap-2 text-[10px] text-stone-500">
                <Sparkles className="w-3 h-3" />
                <span>{clip.attribution}</span>
              </div>

              {/* Watermark */}
              <p className="text-[10px] text-indigo-400/60">
                {"\uD83D\uDD0A"} Include &ldquo;{clip.watermark}&rdquo; when using this script
              </p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// =============================================================================
// 4. SOCIAL EXPORT PANEL — Platform-specific one-tap export
// =============================================================================

export interface SocialExportPanelProps {
  stop: VisitPlanStop;
  museumId: string;
  museumName: string;
}

const PLATFORMS: Array<{ id: SocialPlatform; label: string; icon: React.ReactNode }> = [
  { id: "instagram", label: "Instagram", icon: <Instagram className="w-4 h-4" /> },
  { id: "tiktok", label: "TikTok", icon: <PlayCircle className="w-4 h-4" /> },
  { id: "twitter", label: "X/Twitter", icon: <Twitter className="w-4 h-4" /> },
  { id: "threads", label: "Threads", icon: <Share2 className="w-4 h-4" /> },
];

export function SocialExportPanel({ stop, museumId, museumName }: SocialExportPanelProps) {
  const [expanded, setExpanded] = useState(false);
  const [activePlatform, setActivePlatform] = useState<SocialPlatform>("instagram");

  const exportCard = useMemo(
    () => generateSocialExport(stop, museumId, museumName, activePlatform),
    [stop, museumId, museumName, activePlatform],
  );

  return (
    <div className="rounded-xl bg-gradient-to-br from-rose-950/40 to-stone-900 border border-rose-900/30 overflow-hidden">
      <button
        onClick={() => setExpanded(prev => !prev)}
        className="w-full flex items-center gap-3 px-4 py-3 hover:bg-rose-900/10 transition-colors"
      >
        <Share2 className="w-4 h-4 text-rose-400 flex-shrink-0" />
        <span className="text-sm font-medium text-rose-200 flex-1 text-left">Share to Social</span>
        {expanded ? <ChevronUp className="w-3 h-3 text-rose-400" /> : <ChevronDown className="w-3 h-3 text-rose-400" />}
      </button>

      <AnimatePresence>
        {expanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden"
          >
            <div className="px-4 pb-4 space-y-3">
              {/* Platform selector */}
              <div className="flex gap-1.5">
                {PLATFORMS.map((p) => (
                  <button
                    key={p.id}
                    onClick={() => setActivePlatform(p.id)}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs transition-all ${
                      activePlatform === p.id
                        ? "bg-rose-600/20 text-rose-200 border border-rose-500/30"
                        : "bg-stone-800/40 text-stone-400 border border-stone-700/20 hover:bg-stone-800/60"
                    }`}
                  >
                    {p.icon}
                    <span className="hidden sm:inline">{p.label}</span>
                  </button>
                ))}
              </div>

              {/* Caption preview */}
              <div className="p-3 rounded-lg bg-stone-800/60 border border-stone-700/40">
                <p className="text-xs text-stone-100 leading-relaxed whitespace-pre-wrap">
                  {exportCard.caption}
                </p>
                <div className="flex items-center justify-between mt-2">
                  <span className="text-[10px] text-stone-500">{activePlatform}</span>
                  <CopyButton text={exportCard.caption} label="Copy caption" />
                </div>
              </div>

              {/* Hashtags */}
              <div className="flex items-center gap-2">
                <span className="text-[10px] text-stone-500">Hashtags:</span>
                <CopyButton text={exportCard.hashtags} label="Copy tags" />
              </div>

              {/* Photography policy */}
              <div className="flex items-start gap-2 text-[10px]">
                <Camera className="w-3 h-3 text-stone-500 mt-0.5 flex-shrink-0" />
                <p className="text-stone-500">
                  {exportCard.photographyAllowed ? "\u2705" : "\u274C"} {exportCard.legalNote}
                </p>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// =============================================================================
// 5. CREATOR TOOLBAR — Unified wrapper for all creator tools
// =============================================================================

export interface CreatorToolbarProps {
  stop: VisitPlanStop;
  museumId: string;
  museumName: string;
}

export function CreatorToolbar({ stop, museumId, museumName }: CreatorToolbarProps) {
  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2 px-1">
        <Sparkles className="w-3.5 h-3.5 text-purple-400" />
        <p className="text-[11px] font-medium text-purple-300 uppercase tracking-wider">Creator Tools</p>
      </div>
      <PhotoGuideCard stop={stop} />
      <CaptionCard stop={stop} museumName={museumName} />
      <AudioClipCard stop={stop} museumName={museumName} />
      <SocialExportPanel stop={stop} museumId={museumId} museumName={museumName} />
    </div>
  );
}
