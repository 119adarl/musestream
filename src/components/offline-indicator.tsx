"use client";

/**
 * Offline Indicator Component
 * Shows when user is offline and when they come back online
 */

import { motion, AnimatePresence } from "framer-motion";
import { WifiOff, Wifi, CheckCircle2 } from "lucide-react";
import { useOffline } from "@/hooks/use-offline";

export function OfflineIndicator() {
  const { isOnline, wasOffline } = useOffline();

  return (
    <AnimatePresence>
      {!isOnline && (
        <motion.div
          initial={{ y: -100, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: -100, opacity: 0 }}
          className="fixed top-0 left-0 right-0 z-50 bg-destructive text-destructive-foreground px-6 py-3 safe-area-top"
        >
          <div className="flex items-center justify-center gap-2 text-sm font-medium">
            <WifiOff className="w-4 h-4" />
            <span>You're offline. Some features may not work.</span>
          </div>
        </motion.div>
      )}

      {isOnline && wasOffline && (
        <motion.div
          initial={{ y: -100, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: -100, opacity: 0 }}
          transition={{ delay: 0.2 }}
          className="fixed top-0 left-0 right-0 z-50 bg-[var(--sage)] text-white px-6 py-3 safe-area-top"
        >
          <div className="flex items-center justify-center gap-2 text-sm font-medium">
            <CheckCircle2 className="w-4 h-4" />
            <span>You're back online!</span>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
