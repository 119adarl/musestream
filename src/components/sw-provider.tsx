"use client";

/**
 * Service Worker lifecycle provider.
 * Registers SW on mount, handles update prompts.
 */

import { useEffect, useState } from "react";
import { registerServiceWorker, applyServiceWorkerUpdate } from "@/lib/offline/sw-registration";
import { motion, AnimatePresence } from "framer-motion";

export function ServiceWorkerProvider({ children }: { children: React.ReactNode }) {
  const [updateAvailable, setUpdateAvailable] = useState(false);

  useEffect(() => {
    registerServiceWorker();

    const handler = () => setUpdateAvailable(true);
    window.addEventListener("sw-update-available", handler);
    return () => window.removeEventListener("sw-update-available", handler);
  }, []);

  return (
    <>
      {children}

      {/* Update prompt */}
      <AnimatePresence>
        {updateAvailable && (
          <motion.div
            initial={{ y: 100, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 100, opacity: 0 }}
            className="fixed bottom-4 left-4 right-4 z-50 max-w-sm mx-auto"
          >
            <div className="bg-stone-900 text-white rounded-xl p-4 shadow-xl flex items-center gap-3">
              <div className="flex-1">
                <p className="text-sm font-medium">Update available</p>
                <p className="text-xs text-stone-400 mt-0.5">
                  Refresh to get the latest version
                </p>
              </div>
              <button
                onClick={applyServiceWorkerUpdate}
                className="px-3 py-1.5 bg-white text-stone-900 rounded-lg text-sm font-medium hover:bg-stone-100 transition-colors"
              >
                Update
              </button>
              <button
                onClick={() => setUpdateAvailable(false)}
                className="text-stone-400 hover:text-white text-xs"
              >
                Later
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
