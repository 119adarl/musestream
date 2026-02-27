"use client";

import { useState, useEffect } from "react";
import { Wifi, WifiOff, AlertCircle } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { checkConnectivity, getConnectivityWarning } from "@/lib/connectivity";
import { useI18n } from "@/lib/i18n/context";

/**
 * Connectivity indicator component
 * Shows connection status and warnings
 */
export function ConnectivityIndicator() {
  const { language } = useI18n();
  const [connectivity, setConnectivity] = useState(checkConnectivity());
  const [showWarning, setShowWarning] = useState(false);

  useEffect(() => {
    // Check connectivity periodically
    const interval = setInterval(() => {
      const status = checkConnectivity();
      setConnectivity(status);
      
      // Show warning if connection is poor or offline
      if (status.quality === "poor" || status.quality === "offline") {
        setShowWarning(true);
        // Auto-hide after 5 seconds
        setTimeout(() => setShowWarning(false), 5000);
      }
    }, 5000); // Check every 5 seconds

    // Listen for online/offline events
    const handleOnline = () => {
      setConnectivity(checkConnectivity());
      setShowWarning(false);
    };
    
    const handleOffline = () => {
      setConnectivity(checkConnectivity());
      setShowWarning(true);
    };

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);

    return () => {
      clearInterval(interval);
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  const warning = getConnectivityWarning(language as "en" | "es" | "he");

  return (
    <>
      {/* Connectivity icon */}
      <div className="flex items-center gap-1">
        {connectivity.quality === "offline" ? (
          <WifiOff className="w-4 h-4 text-amber-600" />
        ) : connectivity.quality === "poor" ? (
          <Wifi className="w-4 h-4 text-amber-600" />
        ) : (
          <Wifi className="w-4 h-4 text-muted-foreground opacity-50" />
        )}
      </div>

      {/* Warning message */}
      <AnimatePresence>
        {showWarning && warning && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="fixed top-20 left-1/2 -translate-x-1/2 z-50 bg-amber-500/90 text-white px-4 py-2 rounded-lg shadow-lg flex items-center gap-2 max-w-sm"
          >
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            <p className="text-sm">{warning}</p>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
