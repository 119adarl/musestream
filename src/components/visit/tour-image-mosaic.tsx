"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import Image from "next/image";

// =============================================================================
// TYPES
// =============================================================================

export interface MosaicStop {
  id: string;
  title: string;
  artist?: string;
  imageUrl?: string;
  imageUrlSmall?: string;
  blurHash?: string;
  isFavorite?: boolean;
  order: number;
}

interface TourImageMosaicProps {
  stops: MosaicStop[];
  className?: string;
  /** Render mode: "grid" (post-tour summary) or "strip" (horizontal scroll) */
  mode?: "grid" | "strip";
  onStopClick?: (stop: MosaicStop) => void;
}

// =============================================================================
// MOSAIC TILE
// =============================================================================

function MosaicTile({
  stop,
  index,
  onClick,
}: {
  stop: MosaicStop;
  index: number;
  onClick?: () => void;
}) {
  const [loaded, setLoaded] = useState(false);
  const hasImage = !!stop.imageUrl;

  return (
    <motion.button
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, delay: index * 0.06 }}
      onClick={onClick}
      className={`relative overflow-hidden rounded-xl group ${
        stop.isFavorite
          ? "ring-2 ring-amber-400/80 ring-offset-2 ring-offset-background"
          : ""
      }`}
      style={{ aspectRatio: "4/5" }}
      aria-label={`${stop.title}${stop.isFavorite ? " (favorite)" : ""}`}
    >
      {hasImage ? (
        <>
          {!loaded && (
            <div className="absolute inset-0 bg-stone-200 dark:bg-stone-800" />
          )}
          <Image
            src={stop.imageUrlSmall || stop.imageUrl!}
            alt={stop.title}
            fill
            className={`object-cover transition-all duration-500 dark:brightness-[0.92] group-hover:scale-105 ${
              loaded ? "opacity-100" : "opacity-0"
            }`}
            sizes="(max-width: 768px) 33vw, 25vw"
            placeholder={stop.blurHash ? "blur" : undefined}
            blurDataURL={stop.blurHash || undefined}
            onLoad={() => setLoaded(true)}
          />
        </>
      ) : (
        <div className="absolute inset-0 bg-gradient-to-br from-stone-200 to-stone-300 dark:from-stone-800 dark:to-stone-700 flex items-center justify-center">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="text-foreground/20">
            <rect x="3" y="3" width="18" height="18" rx="2" />
            <circle cx="9" cy="9" r="2" />
            <path d="M21 15l-5-5L5 21" />
          </svg>
        </div>
      )}

      {/* Bottom overlay with title */}
      <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/70 via-black/30 to-transparent p-2 pt-8">
        <p className="text-[11px] text-white font-medium leading-tight line-clamp-2">
          {stop.title}
        </p>
        {stop.artist && (
          <p className="text-[9px] text-white/60 mt-0.5 line-clamp-1">{stop.artist}</p>
        )}
      </div>

      {/* Favorite star */}
      {stop.isFavorite && (
        <div className="absolute top-2 right-2">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="#fbbf24" stroke="#fbbf24" strokeWidth="1">
            <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
          </svg>
        </div>
      )}

      {/* Stop order badge */}
      <div className="absolute top-2 left-2 w-5 h-5 rounded-full bg-black/40 backdrop-blur-sm flex items-center justify-center text-[9px] text-white font-bold">
        {stop.order}
      </div>
    </motion.button>
  );
}

// =============================================================================
// MAIN COMPONENT
// =============================================================================

export function TourImageMosaic({
  stops,
  className = "",
  mode = "grid",
  onStopClick,
}: TourImageMosaicProps) {
  if (stops.length === 0) return null;

  if (mode === "strip") {
    return (
      <div className={`w-full ${className}`}>
        <div
          className="flex gap-3 overflow-x-auto px-4 py-3"
          style={{ scrollbarWidth: "none", msOverflowStyle: "none" }}
        >
          {stops.map((stop, i) => (
            <div key={stop.id} className="flex-shrink-0 w-28">
              <MosaicTile
                stop={stop}
                index={i}
                onClick={() => onStopClick?.(stop)}
              />
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className={`w-full max-w-md mx-auto ${className}`}>
      <div className="grid grid-cols-3 gap-2 px-4">
        {stops.map((stop, i) => (
          <MosaicTile
            key={stop.id}
            stop={stop}
            index={i}
            onClick={() => onStopClick?.(stop)}
          />
        ))}
      </div>
    </div>
  );
}
