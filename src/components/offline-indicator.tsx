"use client";

/**
 * Offline Indicator Component
 * Shows when user is offline and when they come back online
 */

import { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { WifiOff, CheckCircle2 } from "lucide-react";
import { useOffline } from "@/hooks/use-offline";

export function OfflineIndicator() {
  const { isOffline } = useOffline();
  const [wasOffline, setWasOffline] = useState(false);
  const [showReconnected, setShowReconnected] = useState(false);
  const prevOfflineRef = useRef(isOffline);

  useEffect(() => {
    // Track transition from offline → online
    if (prevOfflineRef.current && !isOffline) {
      setShowReconnected(true);
      const timer = setTimeout(() => setShowReconnected(false), 3000);
      return () => clearTimeout(timer);
    }
    if (isOffline) {
      setWasOffline(true);
    }
    prevOfflineRef.current = isOffline;
  }, [isOffline]);

  return (
    <AnimatePresence>
      {isOffline && (
        <motion.div
          key="offline"
          initial={{ y: -100, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: -100, opacity: 0 }}
          className="fixed top-0 left-0 right-0 z-50 bg-amber-600 text-white px-6 py-3 safe-area-top"
        >
          <div className="flex items-center justify-center gap-2 text-sm font-medium">
            <WifiOff className="w-4 h-4" />
            <span>You&apos;re offline. Some features may be limited.</span>
          </div>
        </motion.div>
      )}

      {showReconnected && !isOffline && (
        <motion.div
          key="reconnected"
          initial={{ y: -100, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: -100, opacity: 0 }}
          transition={{ delay: 0.2 }}
          className="fixed top-0 left-0 right-0 z-50 bg-emerald-600 text-white px-6 py-3 safe-area-top"
        >
          <div className="flex items-center justify-center gap-2 text-sm font-medium">
            <CheckCircle2 className="w-4 h-4" />
            <span>Back online.</span>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
