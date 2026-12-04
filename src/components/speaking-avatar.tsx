"use client";

/**
 * =============================================================================
 * SPEAKING AVATAR - A Present, Intelligent Guide
 * =============================================================================
 * 
 * Design principles:
 * - Subtle breathing/idle motion (always alive)
 * - Clear speaking/listening/thinking states
 * - Visual evolution as tour progresses
 * - Calm and intelligent, not cartoon-like
 * 
 * States:
 * - idle: Subtle breathing, waiting
 * - speaking: Gentle pulse with voice visualization
 * - listening: Focused, receptive
 * - thinking: Brief processing state
 */

import { motion, AnimatePresence } from "framer-motion";
import { useMemo, useState } from "react";

// =============================================================================
// TYPES
// =============================================================================

export type AvatarState = "idle" | "speaking" | "listening" | "thinking";

export interface SpeakingAvatarProps {
  /** Whether the avatar is currently speaking */
  isSpeaking: boolean;
  /** Whether listening for user input */
  isListening?: boolean;
  /** Whether processing/thinking */
  isThinking?: boolean;
  /** Size of the avatar */
  size?: "sm" | "md" | "lg" | "xl";
  /** Progress through current narration (0-1) */
  progress?: number;
  /** Tour progress (0-1) - affects visual warmth */
  tourProgress?: number;
  /** Optional custom class name */
  className?: string;
}

// =============================================================================
// SIZE CONFIGURATIONS
// =============================================================================

const SIZES = {
  sm: { 
    container: 48,
    innerRing: 40,
    core: 32,
    glowSpread: 8,
  },
  md: { 
    container: 64,
    innerRing: 54,
    core: 44,
    glowSpread: 12,
  },
  lg: { 
    container: 80,
    innerRing: 68,
    core: 56,
    glowSpread: 16,
  },
  xl: {
    container: 160,
    innerRing: 136,
    core: 112,
    glowSpread: 24,
  },
};

// =============================================================================
// MAIN COMPONENT
// =============================================================================

export function SpeakingAvatar({
  isSpeaking,
  isListening = false,
  isThinking = false,
  size = "md",
  progress = 0,
  tourProgress = 0,
  className = "",
}: SpeakingAvatarProps) {
  const config = SIZES[size];
  
  // Derive state
  const state: AvatarState = useMemo(() => {
    if (isThinking) return "thinking";
    if (isListening) return "listening";
    if (isSpeaking) return "speaking";
    return "idle";
  }, [isSpeaking, isListening, isThinking]);
  
  // Color warmth increases as tour progresses (guide becomes more familiar)
  const warmth = useMemo(() => {
    const base = { h: 14, s: 70, l: 55 }; // Terracotta-ish
    // Slightly warmer (more orange) as tour progresses
    return {
      h: base.h + tourProgress * 8,
      s: base.s + tourProgress * 5,
      l: base.l,
    };
  }, [tourProgress]);
  
  const primaryColor = `hsl(${warmth.h}, ${warmth.s}%, ${warmth.l}%)`;
  const glowColor = `hsla(${warmth.h}, ${warmth.s}%, ${warmth.l}%, 0.3)`;

  return (
    <div 
      className={`relative ${className}`}
      style={{ width: config.container, height: config.container }}
    >
      {/* Outer breathing glow - always present, subtle */}
      <motion.div
        className="absolute inset-0 rounded-full"
        style={{ 
          background: `radial-gradient(circle, ${glowColor} 0%, transparent 70%)`,
        }}
        animate={{
          scale: state === "speaking" ? [1, 1.15, 1] : [1, 1.05, 1],
          opacity: state === "speaking" ? [0.4, 0.7, 0.4] : [0.2, 0.35, 0.2],
        }}
        transition={{
          duration: state === "speaking" ? 1.5 : 4,
          repeat: Infinity,
          ease: "easeInOut",
        }}
      />

      {/* Outer ring - progress indicator */}
      <svg
        className="absolute inset-0"
        style={{ width: config.container, height: config.container }}
        viewBox="0 0 100 100"
      >
        {/* Background ring */}
        <circle
          cx="50"
          cy="50"
          r="46"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          className="text-muted/20"
        />
        {/* Progress ring */}
        <motion.circle
          cx="50"
          cy="50"
          r="46"
          fill="none"
          stroke={primaryColor}
          strokeWidth="2.5"
          strokeLinecap="round"
          style={{
            transformOrigin: "center",
            transform: "rotate(-90deg)",
          }}
          initial={{ pathLength: 0 }}
          animate={{ pathLength: progress }}
          transition={{ duration: 0.3, ease: "easeOut" }}
        />
      </svg>

      {/* Inner ring - state indicator */}
      <motion.div
        className="absolute rounded-full"
        style={{
          width: config.innerRing,
          height: config.innerRing,
          left: (config.container - config.innerRing) / 2,
          top: (config.container - config.innerRing) / 2,
          border: `1.5px solid ${primaryColor}`,
          opacity: 0.4,
        }}
        animate={{
          scale: state === "listening" ? [1, 1.08, 1] : 1,
          opacity: state === "listening" ? [0.4, 0.7, 0.4] : 0.3,
        }}
        transition={{
          duration: 1.2,
          repeat: state === "listening" ? Infinity : 0,
          ease: "easeInOut",
        }}
      />

      {/* Core circle - main presence */}
      <motion.div
        className="absolute rounded-full shadow-lg"
        style={{
          width: config.core,
          height: config.core,
          left: (config.container - config.core) / 2,
          top: (config.container - config.core) / 2,
          background: `linear-gradient(135deg, ${primaryColor} 0%, hsl(${warmth.h - 5}, ${warmth.s}%, ${warmth.l - 10}%) 100%)`,
        }}
        animate={{
          // Subtle breathing when idle, more pronounced when speaking
          scale: state === "idle" 
            ? [1, 1.02, 1] 
            : state === "speaking" 
            ? [1, 1.04, 1] 
            : 1,
        }}
        transition={{
          duration: state === "speaking" ? 0.8 : 3.5,
          repeat: Infinity,
          ease: "easeInOut",
        }}
      >
        {/* State visualization inside core */}
        <AnimatePresence mode="wait">
          {state === "speaking" && (
            <motion.div
              key="speaking"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 flex items-center justify-center"
            >
              <VoiceVisualization size={size} />
            </motion.div>
          )}
          
          {state === "listening" && (
            <motion.div
              key="listening"
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.8 }}
              className="absolute inset-0 flex items-center justify-center"
            >
              <ListeningIndicator size={size} />
            </motion.div>
          )}
          
          {state === "thinking" && (
            <motion.div
              key="thinking"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 flex items-center justify-center"
            >
              <ThinkingIndicator size={size} />
            </motion.div>
          )}
          
          {state === "idle" && (
            <motion.div
              key="idle"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 flex items-center justify-center"
            >
              <IdlePresence size={size} tourProgress={tourProgress} />
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </div>
  );
}

// =============================================================================
// VOICE VISUALIZATION - Speaking state
// =============================================================================

function VoiceVisualization({ size }: { size: "sm" | "md" | "lg" | "xl" }) {
  const barCount = size === "sm" ? 3 : size === "md" ? 4 : size === "lg" ? 5 : 7;
  const barWidth = size === "sm" ? 2 : size === "xl" ? 3.5 : 2.5;
  const maxHeight = size === "sm" ? 12 : size === "md" ? 16 : size === "lg" ? 20 : 32;
  // Per-bar jitter, rolled once per mount (not on every render) so the bars
  // keep a steady rhythm while the avatar re-renders.
  const [jitter] = useState(() =>
    Array.from({ length: 7 }, () => ({
      peakA: Math.random(),
      peakB: Math.random(),
      duration: Math.random(),
    })),
  );
  
  return (
    <div className="flex items-center justify-center gap-[3px]">
      {Array.from({ length: barCount }).map((_, i) => (
        <motion.div
          key={i}
          className="rounded-full bg-white/90"
          style={{ width: barWidth }}
          animate={{
            height: [
              maxHeight * 0.3,
              maxHeight * (0.5 + jitter[i].peakA * 0.5),
              maxHeight * 0.4,
              maxHeight * (0.6 + jitter[i].peakB * 0.4),
              maxHeight * 0.3,
            ],
          }}
          transition={{
            duration: 0.6 + jitter[i].duration * 0.3,
            repeat: Infinity,
            delay: i * 0.08,
            ease: "easeInOut",
          }}
        />
      ))}
    </div>
  );
}

// =============================================================================
// LISTENING INDICATOR - Receptive state
// =============================================================================

function ListeningIndicator({ size }: { size: "sm" | "md" | "lg" | "xl" }) {
  const ringSize = size === "sm" ? 16 : size === "md" ? 22 : size === "lg" ? 28 : 40;
  
  return (
    <div className="relative" style={{ width: ringSize, height: ringSize }}>
      {/* Pulsing rings */}
      {[0, 1].map((i) => (
        <motion.div
          key={i}
          className="absolute inset-0 rounded-full border border-white/60"
          animate={{
            scale: [1, 1.5, 1],
            opacity: [0.6, 0, 0.6],
          }}
          transition={{
            duration: 1.5,
            repeat: Infinity,
            delay: i * 0.5,
            ease: "easeOut",
          }}
        />
      ))}
      {/* Center dot */}
      <div 
        className="absolute rounded-full bg-white/90"
        style={{
          width: ringSize * 0.3,
          height: ringSize * 0.3,
          left: "50%",
          top: "50%",
          transform: "translate(-50%, -50%)",
        }}
      />
    </div>
  );
}

// =============================================================================
// THINKING INDICATOR - Processing state
// =============================================================================

function ThinkingIndicator({ size }: { size: "sm" | "md" | "lg" | "xl" }) {
  const dotSize = size === "sm" ? 4 : size === "md" ? 5 : size === "lg" ? 6 : 8;
  
  return (
    <div className="flex items-center justify-center gap-1">
      {[0, 1, 2].map((i) => (
        <motion.div
          key={i}
          className="rounded-full bg-white/80"
          style={{ width: dotSize, height: dotSize }}
          animate={{
            opacity: [0.3, 1, 0.3],
            y: [0, -3, 0],
          }}
          transition={{
            duration: 0.8,
            repeat: Infinity,
            delay: i * 0.15,
            ease: "easeInOut",
          }}
        />
      ))}
    </div>
  );
}

// =============================================================================
// IDLE PRESENCE - Subtle life when waiting
// =============================================================================

function IdlePresence({ 
  size, 
  tourProgress 
}: { 
  size: "sm" | "md" | "lg" | "xl";
  tourProgress: number;
}) {
  const coreSize = size === "sm" ? 14 : size === "md" ? 18 : size === "lg" ? 22 : 32;
  
  // As tour progresses, the idle state shows more "presence"
  // Early: simple dot
  // Middle: gentle pulse
  // Late: warm glow (guide feels more familiar)
  
  return (
    <div className="relative" style={{ width: coreSize, height: coreSize }}>
      {/* Subtle breathing glow (more visible as tour progresses) */}
      <motion.div
        className="absolute inset-0 rounded-full bg-white/30"
        animate={{
          scale: [1, 1.3, 1],
          opacity: [0.1 + tourProgress * 0.2, 0.3 + tourProgress * 0.2, 0.1 + tourProgress * 0.2],
        }}
        transition={{
          duration: 3,
          repeat: Infinity,
          ease: "easeInOut",
        }}
      />
      
      {/* Core presence - subtle abstract form */}
      <motion.div
        className="absolute rounded-full bg-white/80"
        style={{
          width: coreSize * 0.6,
          height: coreSize * 0.6,
          left: "50%",
          top: "50%",
        }}
        animate={{
          x: "-50%",
          y: "-50%",
          scale: [1, 1.1, 1],
        }}
        transition={{
          duration: 4,
          repeat: Infinity,
          ease: "easeInOut",
        }}
      />
    </div>
  );
}

// =============================================================================
// COMPACT SPEAKING INDICATOR (for inline use)
// =============================================================================

export function SpeakingIndicator({
  isSpeaking,
  className = "",
}: {
  isSpeaking: boolean;
  className?: string;
}) {
  return (
    <div className={`flex items-center gap-[2px] ${className}`}>
      {[0, 1, 2].map((i) => (
        <motion.div
          key={i}
          className="w-1 bg-[var(--terracotta)] rounded-full"
          animate={{
            height: isSpeaking ? [6, 14, 10, 16, 6] : 6,
            opacity: isSpeaking ? 1 : 0.5,
          }}
          transition={{
            duration: 0.7,
            repeat: isSpeaking ? Infinity : 0,
            delay: i * 0.12,
            ease: "easeInOut",
          }}
        />
      ))}
    </div>
  );
}

// =============================================================================
// MINI AVATAR (for headers, compact spaces)
// =============================================================================

export function MiniAvatar({
  state = "idle",
  className = "",
}: {
  state?: AvatarState;
  className?: string;
}) {
  const color = "var(--terracotta)";
  
  return (
    <motion.div
      className={`w-8 h-8 rounded-full flex items-center justify-center ${className}`}
      style={{ 
        background: `linear-gradient(135deg, ${color} 0%, hsl(14, 70%, 45%) 100%)`,
      }}
      animate={{
        scale: state === "speaking" ? [1, 1.05, 1] : [1, 1.02, 1],
      }}
      transition={{
        duration: state === "speaking" ? 0.8 : 3,
        repeat: Infinity,
        ease: "easeInOut",
      }}
    >
      {state === "speaking" && (
        <div className="flex items-center gap-[2px]">
          {[0, 1, 2].map((i) => (
            <motion.div
              key={i}
              className="w-[2px] bg-white/90 rounded-full"
              animate={{
                height: [4, 8, 5, 9, 4],
              }}
              transition={{
                duration: 0.6,
                repeat: Infinity,
                delay: i * 0.1,
                ease: "easeInOut",
              }}
            />
          ))}
        </div>
      )}
      {state === "idle" && (
        <motion.div
          className="w-2 h-2 rounded-full bg-white/70"
          animate={{
            scale: [1, 1.2, 1],
            opacity: [0.7, 0.9, 0.7],
          }}
          transition={{
            duration: 3,
            repeat: Infinity,
            ease: "easeInOut",
          }}
        />
      )}
    </motion.div>
  );
}
