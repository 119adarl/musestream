"use client";

import { motion } from "framer-motion";

interface SpeakingAvatarProps {
  /** Whether the avatar is currently speaking */
  isSpeaking: boolean;
  /** Size of the avatar */
  size?: "sm" | "md" | "lg";
  /** Progress through current chunk (0-1) */
  progress?: number;
  /** Optional custom class name */
  className?: string;
}

const SIZES = {
  sm: { container: "w-12 h-12", icon: "w-6 h-6", bars: "h-3" },
  md: { container: "w-16 h-16", icon: "w-8 h-8", bars: "h-4" },
  lg: { container: "w-20 h-20", icon: "w-10 h-10", bars: "h-5" },
};

/**
 * Animated avatar that shows speaking state
 * Displays subtle wave animation when speaking
 */
export function SpeakingAvatar({
  isSpeaking,
  size = "md",
  progress = 0,
  className = "",
}: SpeakingAvatarProps) {
  const sizeConfig = SIZES[size];

  return (
    <div className={`relative ${className}`}>
      {/* Outer glow when speaking */}
      <motion.div
        className={`absolute inset-0 rounded-full bg-[var(--terracotta)]/20 blur-md ${sizeConfig.container}`}
        animate={{
          scale: isSpeaking ? [1, 1.2, 1] : 1,
          opacity: isSpeaking ? [0.3, 0.5, 0.3] : 0,
        }}
        transition={{
          duration: 2,
          repeat: Infinity,
          ease: "easeInOut",
        }}
      />

      {/* Main avatar circle */}
      <motion.div
        className={`relative ${sizeConfig.container} rounded-full bg-gradient-to-br from-[var(--terracotta)] to-[var(--terracotta)]/80 flex items-center justify-center shadow-lg`}
        animate={{
          scale: isSpeaking ? [1, 1.02, 1] : 1,
        }}
        transition={{
          duration: 0.8,
          repeat: isSpeaking ? Infinity : 0,
          ease: "easeInOut",
        }}
      >
        {/* Sound wave bars when speaking */}
        {isSpeaking ? (
          <div className="flex items-end gap-0.5">
            {[0, 1, 2, 3, 4].map((i) => (
              <motion.div
                key={i}
                className={`w-1 bg-white rounded-full ${sizeConfig.bars}`}
                animate={{
                  scaleY: [0.3, 1, 0.5, 0.8, 0.3],
                }}
                transition={{
                  duration: 0.8,
                  repeat: Infinity,
                  delay: i * 0.1,
                  ease: "easeInOut",
                }}
                style={{ originY: 1 }}
              />
            ))}
          </div>
        ) : (
          /* Microphone/guide icon when idle */
          <svg
            className={`${sizeConfig.icon} text-white`}
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={1.5}
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M12 18.75a6 6 0 006-6v-1.5m-6 7.5a6 6 0 01-6-6v-1.5m6 7.5v3.75m-3.75 0h7.5M12 15.75a3 3 0 01-3-3V4.5a3 3 0 116 0v8.25a3 3 0 01-3 3z"
            />
          </svg>
        )}
      </motion.div>

      {/* Progress ring */}
      {isSpeaking && progress > 0 && (
        <svg
          className={`absolute inset-0 ${sizeConfig.container} -rotate-90`}
          viewBox="0 0 100 100"
        >
          <circle
            cx="50"
            cy="50"
            r="46"
            fill="none"
            stroke="currentColor"
            strokeWidth="4"
            className="text-white/20"
          />
          <motion.circle
            cx="50"
            cy="50"
            r="46"
            fill="none"
            stroke="currentColor"
            strokeWidth="4"
            className="text-white"
            strokeLinecap="round"
            initial={{ pathLength: 0 }}
            animate={{ pathLength: progress }}
            transition={{ duration: 0.1 }}
            style={{
              strokeDasharray: "289",
              strokeDashoffset: `${289 * (1 - progress)}`,
            }}
          />
        </svg>
      )}
    </div>
  );
}

/**
 * Compact speaking indicator for inline use
 */
export function SpeakingIndicator({
  isSpeaking,
  className = "",
}: {
  isSpeaking: boolean;
  className?: string;
}) {
  return (
    <div className={`flex items-center gap-1 ${className}`}>
      {[0, 1, 2].map((i) => (
        <motion.div
          key={i}
          className="w-1 bg-[var(--terracotta)] rounded-full"
          animate={{
            height: isSpeaking ? [8, 16, 12, 20, 8] : 8,
          }}
          transition={{
            duration: 0.6,
            repeat: isSpeaking ? Infinity : 0,
            delay: i * 0.1,
            ease: "easeInOut",
          }}
        />
      ))}
    </div>
  );
}
