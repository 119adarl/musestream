"use client";

import { useState, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  ChevronRight,
  Mic,
  Camera,
  Moon,
  Pause,
  Play,
  Volume2,
} from "lucide-react";

function VisitContent() {
  const searchParams = useSearchParams();
  const museumId = searchParams.get("museum") || "unknown";

  const [isPlaying, setIsPlaying] = useState(true);
  const [pocketMode, setPocketMode] = useState(false);

  // Placeholder current stop data
  const currentStop = {
    number: 1,
    title: "Main Entrance Hall",
    description:
      "Welcome to the museum. Take a moment to look around at the grand architecture surrounding you.",
  };

  if (pocketMode) {
    return (
      <motion.main
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        className="min-h-dvh bg-black flex flex-col items-center justify-center p-8"
        onClick={() => setPocketMode(false)}
      >
        <motion.div
          animate={{ scale: [1, 1.1, 1] }}
          transition={{ duration: 2, repeat: Infinity }}
          className="text-center"
        >
          <Volume2 className="w-16 h-16 text-white/50 mx-auto mb-6" />
          <p className="text-white/70 text-lg">Tap anywhere to exit</p>
          <p className="text-white/40 text-sm mt-2">Pocket Mode Active</p>
        </motion.div>
      </motion.main>
    );
  }

  return (
    <main className="min-h-dvh bg-background flex flex-col">
      {/* Header with current stop */}
      <motion.header
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="px-6 pt-12 pb-4"
      >
        <p className="text-sm font-medium text-[var(--sage)] tracking-wide uppercase mb-1">
          Stop {currentStop.number}
        </p>
        <h1 className="font-serif text-3xl font-normal text-foreground tracking-tight">
          {currentStop.title}
        </h1>
        <p className="text-xs text-muted-foreground mt-1 capitalize">
          {museumId.replace(/-/g, " ")}
        </p>
      </motion.header>

      {/* Audio visualization / Now playing card */}
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.4, delay: 0.1 }}
        className="px-6 mb-6"
      >
        <Card className="bg-card border-border overflow-hidden">
          <CardContent className="p-6">
            <div className="flex items-start gap-4">
              {/* Audio wave visualization placeholder */}
              <div className="flex items-center gap-1 h-12">
                {[...Array(5)].map((_, i) => (
                  <motion.div
                    key={i}
                    className="w-1 bg-[var(--terracotta)] rounded-full"
                    animate={
                      isPlaying
                        ? {
                            height: [12, 28, 16, 32, 12],
                          }
                        : { height: 12 }
                    }
                    transition={{
                      duration: 1,
                      repeat: Infinity,
                      delay: i * 0.1,
                    }}
                  />
                ))}
              </div>
              <div className="flex-1">
                <p className="text-sm text-muted-foreground leading-relaxed">
                  {currentStop.description}
                </p>
              </div>
            </div>

            {/* Playback control */}
            <div className="flex items-center justify-center mt-6">
              <Button
                variant="outline"
                size="icon"
                className="w-14 h-14 rounded-full border-2 border-[var(--terracotta)]/30 hover:bg-[var(--terracotta)]/10"
                onClick={() => setIsPlaying(!isPlaying)}
              >
                <AnimatePresence mode="wait">
                  {isPlaying ? (
                    <motion.div
                      key="pause"
                      initial={{ scale: 0 }}
                      animate={{ scale: 1 }}
                      exit={{ scale: 0 }}
                    >
                      <Pause className="w-6 h-6 text-[var(--terracotta)]" />
                    </motion.div>
                  ) : (
                    <motion.div
                      key="play"
                      initial={{ scale: 0 }}
                      animate={{ scale: 1 }}
                      exit={{ scale: 0 }}
                    >
                      <Play className="w-6 h-6 text-[var(--terracotta)] ml-0.5" />
                    </motion.div>
                  )}
                </AnimatePresence>
              </Button>
            </div>
          </CardContent>
        </Card>
      </motion.div>

      {/* Spacer */}
      <div className="flex-1" />

      {/* Bottom action bar */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, delay: 0.3 }}
        className="px-6 pb-8"
      >
        {/* Secondary actions row */}
        <div className="grid grid-cols-3 gap-3 mb-4">
          {/* Ask / Mic */}
          <Button
            variant="outline"
            className="h-16 flex-col gap-1 rounded-xl border-border hover:bg-accent/50 touch-target"
          >
            <Mic className="w-6 h-6 text-[var(--sage)]" />
            <span className="text-xs font-medium">Ask</span>
          </Button>

          {/* Scan */}
          <Button
            variant="outline"
            className="h-16 flex-col gap-1 rounded-xl border-border hover:bg-accent/50 touch-target"
          >
            <Camera className="w-6 h-6 text-[var(--sage)]" />
            <span className="text-xs font-medium">Scan</span>
          </Button>

          {/* Pocket Mode */}
          <Button
            variant="outline"
            className="h-16 flex-col gap-1 rounded-xl border-border hover:bg-accent/50 touch-target"
            onClick={() => setPocketMode(true)}
          >
            <Moon className="w-6 h-6 text-[var(--sage)]" />
            <span className="text-xs font-medium">Pocket</span>
          </Button>
        </div>

        {/* Primary action - Next */}
        <Button className="w-full h-14 text-lg font-semibold rounded-xl bg-[var(--terracotta)] hover:bg-[var(--terracotta)]/90 text-white touch-target">
          Next Stop
          <ChevronRight className="w-5 h-5 ml-1" />
        </Button>
      </motion.div>
    </main>
  );
}

export default function VisitPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-dvh bg-background flex items-center justify-center">
          <div className="animate-pulse text-muted-foreground">Loading...</div>
        </div>
      }
    >
      <VisitContent />
    </Suspense>
  );
}
