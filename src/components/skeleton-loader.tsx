/**
 * Skeleton Loader Components
 * Provides smooth loading states for better perceived performance
 */

import { motion } from "framer-motion";

interface SkeletonProps {
  className?: string;
  width?: string;
  height?: string;
  rounded?: "none" | "sm" | "md" | "lg" | "full";
}

/**
 * Base skeleton component with shimmer animation
 */
export function Skeleton({ 
  className = "", 
  width = "100%", 
  height = "1rem",
  rounded = "md"
}: SkeletonProps) {
  const roundedClasses = {
    none: "rounded-none",
    sm: "rounded-sm",
    md: "rounded-md",
    lg: "rounded-lg",
    full: "rounded-full",
  };

  return (
    <div
      className={`bg-muted animate-pulse ${roundedClasses[rounded]} ${className}`}
      style={{ width, height }}
      aria-label="Loading..."
      role="status"
    >
      <motion.div
        className="h-full bg-gradient-to-r from-transparent via-muted-foreground/10 to-transparent"
        animate={{
          x: ["-100%", "100%"],
        }}
        transition={{
          duration: 1.5,
          repeat: Infinity,
          ease: "easeInOut",
        }}
        style={{ width: "100%", height: "100%" }}
      />
    </div>
  );
}

/**
 * Skeleton for museum card/list items
 */
export function MuseumCardSkeleton() {
  return (
    <div className="p-4 border border-border rounded-xl space-y-3">
      <Skeleton height="1.5rem" width="60%" />
      <Skeleton height="1rem" width="40%" />
      <Skeleton height="0.75rem" width="80%" />
    </div>
  );
}

/**
 * Skeleton for tour stop card
 */
export function StopCardSkeleton() {
  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <Skeleton height="2rem" width="70%" />
        <Skeleton height="1rem" width="50%" />
      </div>
      <div className="space-y-2">
        <Skeleton height="1rem" />
        <Skeleton height="1rem" width="90%" />
        <Skeleton height="1rem" width="75%" />
      </div>
      <div className="flex gap-2">
        <Skeleton height="2.5rem" width="6rem" rounded="lg" />
        <Skeleton height="2.5rem" width="6rem" rounded="lg" />
      </div>
    </div>
  );
}

/**
 * Skeleton for audio player
 */
export function AudioPlayerSkeleton() {
  return (
    <div className="p-6 border border-border rounded-xl space-y-4">
      <div className="flex items-center gap-4">
        <Skeleton height="3rem" width="3rem" rounded="full" />
        <div className="flex-1 space-y-2">
          <Skeleton height="1rem" width="60%" />
          <Skeleton height="0.75rem" width="40%" />
        </div>
      </div>
      <Skeleton height="0.5rem" rounded="full" />
      <div className="flex justify-center gap-4">
        <Skeleton height="2.5rem" width="2.5rem" rounded="full" />
        <Skeleton height="2.5rem" width="2.5rem" rounded="full" />
        <Skeleton height="2.5rem" width="2.5rem" rounded="full" />
      </div>
    </div>
  );
}
