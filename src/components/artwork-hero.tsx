"use client";

import { useState, useCallback, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import Image from "next/image";

// =============================================================================
// TYPES
// =============================================================================

interface ArtworkHeroProps {
  imageUrl?: string | null;
  imageUrlSmall?: string | null;
  blurHash?: string | null;
  title: string;
  artist?: string;
  factConfidence?: number;
  sourceUrl?: string;
  isPublicDomain?: boolean;
  provenance?: string;
  className?: string;
  compact?: boolean;
  /** When true, hides the image entirely (pocket/audio-only mode) */
  pocketMode?: boolean;
  /** Crossfade key — change this to trigger crossfade animation between stops */
  transitionKey?: string;
}

// =============================================================================
// GRADIENTS (seeded by title for consistent fallbacks)
// =============================================================================

const ABSTRACT_GRADIENTS = [
  "from-amber-100 via-stone-200 to-orange-100 dark:from-amber-950/60 dark:via-stone-900/60 dark:to-orange-950/60",
  "from-slate-200 via-stone-100 to-amber-50 dark:from-slate-900/60 dark:via-stone-900/60 dark:to-amber-950/60",
  "from-rose-50 via-amber-50 to-stone-200 dark:from-rose-950/60 dark:via-amber-950/60 dark:to-stone-900/60",
  "from-teal-50 via-stone-100 to-amber-100 dark:from-teal-950/60 dark:via-stone-900/60 dark:to-amber-950/60",
  "from-indigo-50 via-stone-100 to-rose-50 dark:from-indigo-950/60 dark:via-stone-900/60 dark:to-rose-950/60",
];

function seededGradient(title: string): string {
  let hash = 0;
  for (let i = 0; i < title.length; i++) {
    hash = ((hash << 5) - hash + title.charCodeAt(i)) | 0;
  }
  return ABSTRACT_GRADIENTS[Math.abs(hash) % ABSTRACT_GRADIENTS.length];
}

// Seeded pseudo-random for Ken Burns direction
function seededRandom(title: string): number {
  let h = 0;
  for (let i = 0; i < title.length; i++) {
    h = ((h << 5) - h + title.charCodeAt(i)) | 0;
  }
  return (Math.abs(h) % 1000) / 1000;
}

// =============================================================================
// SUB-COMPONENTS
// =============================================================================

function TrustBadge({ confidence }: { confidence: number }) {
  const level = confidence >= 0.8 ? "green" : confidence >= 0.5 ? "yellow" : "red";
  const colors = {
    green: "bg-emerald-500/90 text-white",
    yellow: "bg-amber-500/90 text-white",
    red: "bg-red-500/90 text-white",
  };
  const labels = { green: "Verified", yellow: "Partial", red: "Unverified" };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.4, delay: 0.6 }}
      className={`absolute top-4 right-4 px-2.5 py-1 rounded-full text-[10px] font-semibold tracking-wide uppercase ${colors[level]} backdrop-blur-sm z-10`}
    >
      {labels[level]}
    </motion.div>
  );
}

function ProvenanceBadge({ provenance }: { provenance: string }) {
  const label =
    provenance === "museum-verified" ? "Museum Verified"
    : provenance === "web-sourced" ? "Web Sourced"
    : provenance === "general-context" ? "General Context"
    : provenance;

  return (
    <div className="absolute top-4 left-4 px-2 py-0.5 rounded-full text-[9px] font-medium tracking-wide uppercase bg-black/40 text-white/80 backdrop-blur-sm z-10">
      {label}
    </div>
  );
}

function PublicDomainBadge() {
  return (
    <div className="absolute bottom-14 right-4 px-2 py-0.5 rounded-full text-[9px] font-medium tracking-wide uppercase bg-black/30 text-white/70 backdrop-blur-sm z-10 flex items-center gap-1">
      <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <circle cx="12" cy="12" r="10" />
        <path d="M15 9.354a4 4 0 1 0 0 5.292" />
      </svg>
      Public Domain
    </div>
  );
}

/**
 * Fallback pattern when no image URL is available.
 * Shows gradient + artwork title/artist + museum link.
 */
function FallbackPattern({
  title,
  artist,
  sourceUrl,
  compact,
}: {
  title: string;
  artist?: string;
  sourceUrl?: string;
  compact?: boolean;
}) {
  const gradient = seededGradient(title);
  const height = compact ? "h-32" : "h-[40vh] min-h-[240px] max-h-[380px]";

  return (
    <div className={`relative w-full ${height} bg-gradient-to-br ${gradient} overflow-hidden`}>
      <div
        className="absolute inset-0 opacity-[0.04]"
        style={{
          backgroundImage: `radial-gradient(circle at 25% 25%, currentColor 1px, transparent 1px),
                            radial-gradient(circle at 75% 75%, currentColor 1px, transparent 1px)`,
          backgroundSize: "32px 32px",
        }}
      />
      <div className="absolute inset-0 flex items-center justify-center">
        <div className="text-center px-8 max-w-sm">
          <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-white/30 dark:bg-white/10 backdrop-blur-sm flex items-center justify-center">
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="text-foreground/40">
              <rect x="3" y="3" width="18" height="18" rx="2" />
              <circle cx="9" cy="9" r="2" />
              <path d="M21 15l-5-5L5 21" />
            </svg>
          </div>
          {!compact && (
            <>
              <h3 className="font-serif text-lg text-foreground/70 leading-tight mb-1">
                {title}
              </h3>
              {artist && (
                <p className="text-sm text-foreground/50 italic">{artist}</p>
              )}
              <p className="text-xs text-foreground/30 mt-3">Image not available</p>
              {sourceUrl && (
                <a
                  href={sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-block mt-2 text-xs text-[var(--sage)] underline underline-offset-2 hover:text-[var(--sage)]/80 transition-colors"
                >
                  View on museum website &rarr;
                </a>
              )}
            </>
          )}
        </div>
      </div>
      <div className="absolute bottom-0 left-0 right-0 h-24 bg-gradient-to-t from-background to-transparent" />
    </div>
  );
}

// =============================================================================
// KEN BURNS ANIMATION PRESETS
// =============================================================================

function getKenBurnsStyle(title: string): {
  initial: Record<string, number>;
  animate: Record<string, number>;
} {
  const r = seededRandom(title);
  const direction = Math.floor(r * 4);
  const scale = 1.08;

  switch (direction) {
    case 0: return { initial: { scale: 1, x: 0, y: 0 }, animate: { scale, x: -10, y: -5 } };
    case 1: return { initial: { scale, x: 10, y: 5 }, animate: { scale: 1, x: 0, y: 0 } };
    case 2: return { initial: { scale: 1, x: 0, y: 0 }, animate: { scale, x: 5, y: -8 } };
    default: return { initial: { scale, x: -8, y: 5 }, animate: { scale: 1, x: 0, y: 0 } };
  }
}

// =============================================================================
// DETAIL MODE OVERLAY
// =============================================================================

function DetailOverlay({
  imageUrl,
  title,
  artist,
  blurHash,
  onClose,
}: {
  imageUrl: string;
  title: string;
  artist?: string;
  blurHash?: string | null;
  onClose: () => void;
}) {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.3 }}
      className="fixed inset-0 z-50 bg-black/95 flex items-center justify-center"
      onClick={onClose}
    >
      <motion.div
        initial={{ scale: 0.9, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.9, opacity: 0 }}
        transition={{ duration: 0.3 }}
        className="relative w-full h-full max-w-4xl max-h-[90vh] m-4"
        onClick={(e) => e.stopPropagation()}
      >
        <Image
          src={imageUrl}
          alt={`${title}${artist ? ` by ${artist}` : ""}`}
          fill
          className="object-contain"
          sizes="100vw"
          quality={95}
          placeholder={blurHash ? "blur" : undefined}
          blurDataURL={blurHash || undefined}
        />
        <button
          onClick={onClose}
          className="absolute top-4 right-4 w-10 h-10 rounded-full bg-white/10 backdrop-blur-sm flex items-center justify-center text-white/80 hover:bg-white/20 transition-colors z-10"
          aria-label="Close detail view"
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M18 6L6 18M6 6l12 12" />
          </svg>
        </button>
        <div className="absolute bottom-0 left-0 right-0 p-6 bg-gradient-to-t from-black/80 to-transparent">
          <h3 className="font-serif text-xl text-white">{title}</h3>
          {artist && <p className="text-sm text-white/70 italic mt-1">{artist}</p>}
        </div>
      </motion.div>
    </motion.div>
  );
}

// =============================================================================
// MAIN COMPONENT
// =============================================================================

export function ArtworkHero({
  imageUrl,
  imageUrlSmall,
  blurHash,
  title,
  artist,
  factConfidence,
  sourceUrl,
  isPublicDomain: isPublicDomainProp,
  provenance,
  className = "",
  compact = false,
  pocketMode = false,
  transitionKey,
}: ArtworkHeroProps) {
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState(false);
  const [showDetail, setShowDetail] = useState(false);
  const lastTapRef = useRef<number>(0);
  const containerRef = useRef<HTMLDivElement>(null);

  const handleLoad = useCallback(() => setLoaded(true), []);
  const handleError = useCallback(() => setError(true), []);

  // Reset loaded state when the image changes (adjusted during render so the
  // stale "loaded" frame is never painted).
  const imageKey = `${imageUrl ?? ""}|${transitionKey ?? ""}`;
  const [prevImageKey, setPrevImageKey] = useState(imageKey);
  if (prevImageKey !== imageKey) {
    setPrevImageKey(imageKey);
    setLoaded(false);
    setError(false);
  }

  // Double-tap to enter detail mode
  const handleTap = useCallback(() => {
    const now = Date.now();
    if (now - lastTapRef.current < 300) {
      setShowDetail(true);
    }
    lastTapRef.current = now;
  }, []);

  if (pocketMode) return null;

  const height = compact ? "h-32" : "h-[40vh] min-h-[240px] max-h-[380px]";
  const hasImage = imageUrl && !error;
  const kenBurns = getKenBurnsStyle(title);
  const effectiveKey = transitionKey || imageUrl || title;

  return (
    <>
      <div
        ref={containerRef}
        className={`relative w-full overflow-hidden ${className}`}
        role="img"
        aria-label={`Artwork: ${title}${artist ? ` by ${artist}` : ""}`}
      >
        <AnimatePresence mode="wait">
          <motion.div
            key={effectiveKey}
            initial={{ opacity: 0, scale: 0.97 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.97 }}
            transition={{ duration: 0.3 }}
          >
            {hasImage ? (
              <div
                className={`relative w-full ${height} dark:brightness-[0.92] dark:contrast-[0.97]`}
                onClick={handleTap}
              >
                {/* Blur placeholder layer */}
                <AnimatePresence>
                  {!loaded && (
                    <motion.div
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.4 }}
                      className="absolute inset-0 z-[1]"
                    >
                      {blurHash ? (
                        <div
                          className="absolute inset-0 bg-cover bg-center"
                          style={{ backgroundImage: `url(${blurHash})` }}
                        />
                      ) : (
                        <div
                          className="absolute inset-0 bg-gradient-to-r from-stone-200 via-stone-100 to-stone-200 dark:from-stone-800 dark:via-stone-700 dark:to-stone-800"
                          style={{
                            backgroundSize: "200% 100%",
                            animation: "shimmer 1.5s ease-in-out infinite",
                          }}
                        />
                      )}
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* Ken Burns animated image */}
                <motion.div
                  className="absolute inset-0"
                  initial={kenBurns.initial}
                  animate={loaded ? kenBurns.animate : kenBurns.initial}
                  transition={{ duration: 20, ease: "linear", repeat: Infinity, repeatType: "reverse" }}
                >
                  <Image
                    src={imageUrl}
                    alt={`${title}${artist ? ` by ${artist}` : ""}`}
                    fill
                    className={`object-cover transition-opacity duration-500 ${loaded ? "opacity-100" : "opacity-0"}`}
                    sizes="(max-width: 768px) 100vw, 50vw"
                    priority={!compact}
                    quality={85}
                    placeholder={blurHash ? "blur" : undefined}
                    blurDataURL={blurHash || undefined}
                    onLoad={handleLoad}
                    onError={handleError}
                  />
                </motion.div>

                {/* Gradient fade for text readability */}
                <div className="absolute bottom-0 left-0 right-0 h-32 bg-gradient-to-t from-background via-background/60 to-transparent z-[2]" />

                {/* Double-tap hint (visible briefly on first stop) */}
                {loaded && !compact && (
                  <motion.div
                    initial={{ opacity: 0.7 }}
                    animate={{ opacity: 0 }}
                    transition={{ duration: 2, delay: 3 }}
                    className="absolute bottom-16 right-4 px-2 py-1 rounded-lg bg-black/30 text-[10px] text-white/60 backdrop-blur-sm z-10 pointer-events-none"
                  >
                    Double-tap to zoom
                  </motion.div>
                )}
              </div>
            ) : (
              <FallbackPattern title={title} artist={artist} sourceUrl={sourceUrl} compact={compact} />
            )}
          </motion.div>
        </AnimatePresence>

        {/* Trust badge */}
        {factConfidence !== undefined && <TrustBadge confidence={factConfidence} />}

        {/* Provenance badge */}
        {provenance && <ProvenanceBadge provenance={provenance} />}

        {/* Public domain badge */}
        {isPublicDomainProp && hasImage && <PublicDomainBadge />}

        {/* Title overlay at bottom of image */}
        {!compact && (
          <div className="absolute bottom-0 left-0 right-0 px-6 pb-4 z-[3]">
            <motion.h2
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, delay: 0.2 }}
              className="font-serif text-2xl leading-tight text-foreground"
            >
              {title}
            </motion.h2>
            {artist && (
              <motion.p
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4, delay: 0.35 }}
                className="text-sm text-muted-foreground italic mt-1"
              >
                {artist}
              </motion.p>
            )}
          </div>
        )}
      </div>

      {/* Detail mode overlay */}
      <AnimatePresence>
        {showDetail && hasImage && (
          <DetailOverlay
            imageUrl={imageUrl}
            title={title}
            artist={artist}
            blurHash={blurHash}
            onClose={() => setShowDetail(false)}
          />
        )}
      </AnimatePresence>
    </>
  );
}
