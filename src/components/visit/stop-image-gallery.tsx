"use client";

import { useState, useRef, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import Image from "next/image";

// =============================================================================
// TYPES
// =============================================================================

export interface GalleryItem {
  id: string;
  title: string;
  artist?: string;
  imageUrl: string;
  imageUrlSmall?: string;
  /** "Also mentioned" items referenced in narration comparisons/influences */
  isMention?: boolean;
}

interface StopImageGalleryProps {
  items: GalleryItem[];
  /** Currently selected item (shown in hero) */
  activeId?: string;
  onSelect: (item: GalleryItem) => void;
  className?: string;
}

// =============================================================================
// GALLERY THUMBNAIL
// =============================================================================

function Thumbnail({
  item,
  isActive,
  onSelect,
}: {
  item: GalleryItem;
  isActive: boolean;
  onSelect: () => void;
}) {
  const [loaded, setLoaded] = useState(false);
  const [showTooltip, setShowTooltip] = useState(false);
  const tooltipTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const handlePressStart = useCallback(() => {
    tooltipTimer.current = setTimeout(() => setShowTooltip(true), 400);
  }, []);

  const handlePressEnd = useCallback(() => {
    clearTimeout(tooltipTimer.current);
    setShowTooltip(false);
  }, []);

  return (
    <motion.button
      layout
      initial={{ opacity: 0, scale: 0.9 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.2 }}
      className={`relative flex-shrink-0 rounded-xl overflow-hidden transition-all duration-200 ${
        isActive
          ? "ring-2 ring-[var(--sage)] ring-offset-2 ring-offset-background w-20 h-20"
          : "w-16 h-16 opacity-80 hover:opacity-100"
      } ${item.isMention ? "border border-dashed border-muted-foreground/30" : ""}`}
      onClick={onSelect}
      onPointerDown={handlePressStart}
      onPointerUp={handlePressEnd}
      onPointerLeave={handlePressEnd}
      aria-label={`View ${item.title}${item.artist ? ` by ${item.artist}` : ""}`}
      aria-pressed={isActive}
    >
      <div className="absolute inset-0 bg-stone-200 dark:bg-stone-800">
        {!loaded && (
          <div
            className="absolute inset-0"
            style={{
              backgroundSize: "200% 100%",
              animation: "shimmer 1.5s ease-in-out infinite",
            }}
          />
        )}
      </div>
      <Image
        src={item.imageUrlSmall || item.imageUrl}
        alt={item.title}
        fill
        className={`object-cover transition-opacity duration-300 dark:brightness-[0.92] ${loaded ? "opacity-100" : "opacity-0"}`}
        sizes="80px"
        onLoad={() => setLoaded(true)}
        onError={() => setLoaded(true)}
      />

      {/* "Also mentioned" indicator */}
      {item.isMention && (
        <div className="absolute bottom-0 left-0 right-0 bg-black/50 text-[8px] text-white/80 text-center py-0.5 font-medium">
          Mentioned
        </div>
      )}

      {/* Tooltip on long-press */}
      <AnimatePresence>
        {showTooltip && (
          <motion.div
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 4 }}
            className="absolute -top-10 left-1/2 -translate-x-1/2 whitespace-nowrap px-2 py-1 rounded-lg bg-foreground text-background text-[10px] font-medium shadow-lg z-20 pointer-events-none"
          >
            {item.title}
            {item.artist && (
              <span className="text-background/60"> — {item.artist}</span>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </motion.button>
  );
}

// =============================================================================
// MAIN COMPONENT
// =============================================================================

export function StopImageGallery({
  items,
  activeId,
  onSelect,
  className = "",
}: StopImageGalleryProps) {
  const scrollRef = useRef<HTMLDivElement>(null);

  if (items.length <= 1) return null;

  const mainItems = items.filter((i) => !i.isMention);
  const mentionItems = items.filter((i) => i.isMention);

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, delay: 0.2 }}
      className={`w-full ${className}`}
    >
      <div
        ref={scrollRef}
        className="flex gap-2 overflow-x-auto px-4 py-3 scrollbar-hide"
        style={{ scrollbarWidth: "none", msOverflowStyle: "none" }}
      >
        {/* Main gallery items */}
        {mainItems.map((item) => (
          <Thumbnail
            key={item.id}
            item={item}
            isActive={item.id === activeId}
            onSelect={() => onSelect(item)}
          />
        ))}

        {/* Separator + "Also mentioned" items */}
        {mentionItems.length > 0 && mainItems.length > 0 && (
          <div className="flex-shrink-0 w-px bg-muted-foreground/20 mx-1 self-stretch" />
        )}
        {mentionItems.map((item) => (
          <Thumbnail
            key={item.id}
            item={item}
            isActive={item.id === activeId}
            onSelect={() => onSelect(item)}
          />
        ))}
      </div>

      {/* Section label for mentions */}
      {mentionItems.length > 0 && (
        <div className="px-4 pb-1">
          <span className="text-[10px] text-muted-foreground/60 uppercase tracking-wider font-medium">
            Also mentioned
          </span>
        </div>
      )}
    </motion.div>
  );
}
