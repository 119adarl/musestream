"use client";

import React from "react";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";
import type { ChoiceMoment, ChoiceOption } from "@/lib/choice-moments";

interface ChoiceMomentCardProps {
  choice: ChoiceMoment;
  onSelect: (option: ChoiceOption) => void;
  isVisible: boolean;
}

/**
 * Beautiful choice moment card
 * Presents a simple binary choice without overwhelming
 */
export function ChoiceMomentCard({
  choice,
  onSelect,
  isVisible,
}: ChoiceMomentCardProps) {
  const [optionA, optionB] = choice.options;
  
  return (
    <AnimatePresence>
      {isVisible && (
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: -20 }}
          transition={{ duration: 0.4, ease: "easeOut" }}
          className="fixed inset-0 z-50 flex items-center justify-center p-6 bg-black/40 backdrop-blur-sm"
        >
          <motion.div
            initial={{ y: 30 }}
            animate={{ y: 0 }}
            transition={{ delay: 0.1, duration: 0.4 }}
            className="w-full max-w-sm bg-gradient-to-br from-stone-50 to-amber-50 rounded-3xl shadow-2xl overflow-hidden"
          >
            {/* Header */}
            <div className="p-6 pb-4 text-center">
              <motion.div
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                transition={{ delay: 0.2, type: "spring" }}
                className="w-12 h-12 mx-auto mb-4 rounded-full bg-[var(--terracotta)]/10 flex items-center justify-center"
              >
                <span className="text-2xl">🎯</span>
              </motion.div>
              <h2 className="font-serif text-xl font-medium text-stone-800 mb-2">
                {choice.prompt}
              </h2>
              <p className="text-sm text-stone-500">
                Your choice shapes our journey
              </p>
            </div>
            
            {/* Options */}
            <div className="px-6 pb-6 space-y-3">
              <ChoiceButton
                option={optionA}
                onClick={() => onSelect(optionA)}
                delay={0.3}
                variant="primary"
              />
              
              <div className="flex items-center gap-3">
                <div className="flex-1 h-px bg-stone-200" />
                <span className="text-xs text-stone-400 uppercase tracking-wide">or</span>
                <div className="flex-1 h-px bg-stone-200" />
              </div>
              
              <ChoiceButton
                option={optionB}
                onClick={() => onSelect(optionB)}
                delay={0.4}
                variant="secondary"
              />
            </div>
            
            {/* Reassurance */}
            <div className="px-6 pb-6">
              <p className="text-xs text-center text-stone-400 italic">
                There&apos;s no wrong answer — just what feels right
              </p>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

interface ChoiceButtonProps {
  option: ChoiceOption;
  onClick: () => void;
  delay: number;
  variant: "primary" | "secondary";
}

function ChoiceButton({ option, onClick, delay, variant }: ChoiceButtonProps) {
  return (
    <motion.button
      initial={{ opacity: 0, x: variant === "primary" ? -20 : 20 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ delay }}
      whileHover={{ scale: 1.02 }}
      whileTap={{ scale: 0.98 }}
      onClick={onClick}
      className={cn(
        "w-full p-4 rounded-2xl text-left transition-all duration-200",
        "border-2 hover:shadow-lg",
        variant === "primary"
          ? "border-[var(--terracotta)] bg-white hover:bg-[var(--terracotta)]/5"
          : "border-[var(--sage)] bg-white hover:bg-[var(--sage)]/5"
      )}
    >
      <div className="flex items-center gap-4">
        <span className="text-3xl">{option.icon}</span>
        <div className="flex-1">
          <h3 className={cn(
            "font-semibold text-base",
            variant === "primary" ? "text-[var(--terracotta)]" : "text-[var(--sage)]"
          )}>
            {option.label}
          </h3>
          <p className="text-sm text-stone-500 mt-0.5">
            {option.description}
          </p>
        </div>
        <motion.div
          className={cn(
            "w-8 h-8 rounded-full flex items-center justify-center",
            variant === "primary" ? "bg-[var(--terracotta)]/10" : "bg-[var(--sage)]/10"
          )}
          whileHover={{ scale: 1.1 }}
        >
          <span className={cn(
            "text-lg",
            variant === "primary" ? "text-[var(--terracotta)]" : "text-[var(--sage)]"
          )}>
            →
          </span>
        </motion.div>
      </div>
    </motion.button>
  );
}

/**
 * Compact choice indicator for tour progress
 */
export function ChoiceIndicator({
  choicesMade,
  maxChoices,
}: {
  choicesMade: number;
  maxChoices: number;
}) {
  if (choicesMade === 0) return null;
  
  return (
    <div className="flex items-center gap-1">
      {[...Array(maxChoices)].map((_, i) => (
        <div
          key={i}
          className={cn(
            "w-2 h-2 rounded-full transition-colors",
            i < choicesMade ? "bg-[var(--terracotta)]" : "bg-stone-200"
          )}
        />
      ))}
    </div>
  );
}
