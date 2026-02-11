"use client";

import { useState, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Camera, X, Loader2, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { RateLimitBanner } from "@/components/rate-limit-banner";

interface ScanMatch {
  type: "stop" | "exhibit" | "section";
  id: string;
  title: string;
  description: string;
  confidence: number;
  context?: string;
}

interface ScanResult {
  ocrText: string;
  matches: ScanMatch[];
}

interface ScanButtonProps {
  /** Museum ID for matching */
  museumId: string;
  /** Visit plan ID for matching against stops */
  visitPlanId?: string;
  /** Kids mode — playful confirmations + scan guidance */
  isKidsMode?: boolean;
  /** Callback when a match is selected to speak */
  onMatchSelect: (match: ScanMatch) => void;
  /** Whether scanning is disabled */
  disabled?: boolean;
}

/**
 * Scan button with camera capture and OCR matching
 */
export function ScanButton({
  museumId,
  visitPlanId,
  isKidsMode = false,
  onMatchSelect,
  disabled = false,
}: ScanButtonProps) {
  const [isScanning, setIsScanning] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [scanResult, setScanResult] = useState<ScanResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [rateLimitSec, setRateLimitSec] = useState(0);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleScanClick = () => {
    fileInputRef.current?.click();
  };

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setIsScanning(true);
    setIsProcessing(true);
    setError(null);
    setScanResult(null);

    try {
      const formData = new FormData();
      formData.append("image", file);

      const params = new URLSearchParams({ museumId });
      if (visitPlanId) {
        params.append("visitPlanId", visitPlanId);
      }

      const response = await fetch(`/api/scan?${params.toString()}`, {
        method: "POST",
        body: formData,
      });

      const data = await response.json();

      // Detect rate limiting (429)
      if (response.status === 429 && data.retryAfterSec) {
        setRateLimitSec(data.retryAfterSec);
        setIsProcessing(false);
        setIsScanning(false);
        return;
      }

      if (!data.success) {
        throw new Error(data.error || "Scan failed");
      }

      setScanResult({
        ocrText: data.ocrText || "",
        matches: data.matches || [],
      });

      // Auto-select if very high confidence match exists.
      // Threshold set at 0.8 to avoid overconfident auto-identification.
      // At 0.7, too many partial-overlap matches were auto-narrated incorrectly
      // (e.g., "Portrait of a Lady" matching "Portrait of a Man").
      if (data.matches && data.matches.length > 0) {
        const topMatch = data.matches[0];
        const secondMatch = data.matches[1];
        // Only auto-narrate if: (1) confidence is very high AND
        // (2) there's clear separation from the second match (no ambiguity)
        const hasAmbiguity = secondMatch && (topMatch.confidence - secondMatch.confidence) < 0.15;
        if (topMatch.confidence >= 0.8 && !hasAmbiguity) {
          // Auto-narrate high confidence match
          setTimeout(() => {
            onMatchSelect(topMatch);
            setIsScanning(false);
          }, 500);
          return;
        }
      }

      setIsProcessing(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to process scan");
      setIsProcessing(false);
      setIsScanning(false);
    }
  };

  const handleMatchSelect = (match: ScanMatch) => {
    onMatchSelect(match);
    setIsScanning(false);
    setScanResult(null);
  };

  const handleClose = () => {
    setIsScanning(false);
    setScanResult(null);
    setError(null);
    setRateLimitSec(0);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  return (
    <>
      <Button
        onClick={handleScanClick}
        disabled={disabled || isScanning}
        variant="outline"
        size="icon"
        className="w-14 h-14 rounded-full border-2 border-[var(--terracotta)]/30 hover:bg-[var(--terracotta)]/10"
      >
        {isProcessing ? (
          <Loader2 className="w-6 h-6 animate-spin text-[var(--terracotta)]" />
        ) : (
          <Camera className="w-6 h-6 text-[var(--terracotta)]" />
        )}
      </Button>

      {/* Hidden file input */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={handleFileChange}
        className="hidden"
      />

      {/* Scan results modal */}
      <AnimatePresence>
        {isScanning && scanResult && (
          <ScanResultsModal
            result={scanResult}
            onMatchSelect={handleMatchSelect}
            onClose={handleClose}
            isKidsMode={isKidsMode}
          />
        )}
      </AnimatePresence>

      {/* Rate-limit modal for scanner */}
      <AnimatePresence>
        {rateLimitSec > 0 && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4"
            onClick={handleClose}
          >
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="bg-card rounded-2xl max-w-sm w-full shadow-xl overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              <RateLimitBanner
                active={true}
                context="scan"
                retryAfterSec={rateLimitSec}
                onExpired={() => setRateLimitSec(0)}
              />
              <div className="p-4">
                <Button onClick={handleClose} variant="outline" className="w-full">
                  OK
                </Button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Error modal */}
      <AnimatePresence>
        {error && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4"
            onClick={handleClose}
          >
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="bg-card rounded-2xl p-6 max-w-sm w-full shadow-xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-semibold text-foreground">Scan Error</h3>
                <button onClick={handleClose} className="p-1 rounded-full hover:bg-muted">
                  <X className="w-5 h-5 text-muted-foreground" />
                </button>
              </div>
              <p className="text-sm text-muted-foreground">{error}</p>
              <Button onClick={handleClose} className="w-full mt-4">
                Close
              </Button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

/**
 * Modal showing scan results and match options
 */
function ScanResultsModal({
  result,
  onMatchSelect,
  onClose,
  isKidsMode = false,
}: {
  result: ScanResult;
  isKidsMode?: boolean;
  onMatchSelect: (match: ScanMatch) => void;
  onClose: () => void;
}) {
  const { ocrText, matches } = result;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-end sm:items-center justify-center p-4"
      onClick={onClose}
    >
      <motion.div
        initial={{ y: 100, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: 100, opacity: 0 }}
        transition={{ type: "spring", damping: 25, stiffness: 300 }}
        className="bg-card rounded-2xl w-full max-w-md shadow-xl overflow-hidden max-h-[80vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="p-4 border-b border-border">
          <div className="flex items-center justify-between">
            <h3 className="font-semibold text-foreground">Scan Results</h3>
            <button
              onClick={onClose}
              className="p-1 rounded-full hover:bg-muted transition-colors"
            >
              <X className="w-5 h-5 text-muted-foreground" />
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="p-4 overflow-y-auto flex-1">
          {/* OCR Text preview */}
          {ocrText && (
            <div className="mb-4 p-3 bg-muted/50 rounded-lg">
              <p className="text-xs font-medium text-muted-foreground mb-1">Detected Text</p>
              <p className="text-sm text-foreground">{ocrText.substring(0, 200)}</p>
            </div>
          )}

          {/* Matches */}
          {matches.length > 0 ? (
            <div>
              {matches[0].confidence >= 0.7 ? (
                <p className="text-sm font-medium text-foreground mb-2">
                  {isKidsMode
                    ? (matches.length === 1
                        ? "🎯 I think I found it! Is this the one?"
                        : `🔍 I found ${matches.length} things it could be. Which one do you see?`)
                    : (matches.length === 1
                        ? "I think this is it \u2014 tap to confirm."
                        : `Found ${matches.length} possible matches. Tap the right one.`)}
                </p>
              ) : (
                <div className="mb-3">
                  <p className="text-sm font-medium text-foreground mb-1">
                    {isKidsMode ? "🤔 Hmm, I\u2019m not sure. Is it one of these?" : "I\u2019m not 100% sure. Is it one of these?"}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    If none of them look right, try scanning just the title line on the label \u2014 closer and straighter helps.
                  </p>
                </div>
              )}
              <div className="space-y-2">
                {matches.map((match, i) => (
                  <motion.button
                    key={`${match.type}-${match.id}`}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: i * 0.1 }}
                    onClick={() => onMatchSelect(match)}
                    className="w-full text-left p-4 rounded-lg border border-border hover:bg-muted/50 transition-colors"
                  >
                    <div className="flex items-start justify-between mb-2">
                      <div className="flex-1">
                        <h4 className="font-medium text-foreground">{match.title}</h4>
                        {match.context && (
                          <p className="text-xs text-muted-foreground mt-0.5">{match.context}</p>
                        )}
                      </div>
                      <div className="flex items-center gap-2">
                        {match.confidence >= 0.7 ? (
                          <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                        ) : (
                          <span className="text-xs text-muted-foreground">
                            {match.confidence >= 0.5 ? "likely" : "maybe"}
                          </span>
                        )}
                      </div>
                    </div>
                    <p className="text-xs text-muted-foreground line-clamp-2">
                      {match.description}
                    </p>
                  </motion.button>
                ))}
              </div>
            </div>
          ) : (
            <div className="text-center py-8">
              <p className="text-sm font-medium text-foreground mb-2">
                {isKidsMode ? "🤷 I couldn\u2019t figure out which one this is!" : "Couldn\u2019t match this one"}
              </p>
              <p className="text-xs text-muted-foreground mb-3">
                {isKidsMode
                  ? "No worries! Try holding the camera closer to just the title on the little sign."
                  : "The label text wasn\u2019t clear enough, or this artwork isn\u2019t in our database yet."}
              </p>
              <div className="space-y-2 text-xs text-muted-foreground">
                {isKidsMode ? (
                  <>
                    <p>\u2022 Point at just the big words on the sign</p>
                    <p>\u2022 Make sure it\u2019s not too dark</p>
                    <p>\u2022 Or ask me: \u201CWhat am I looking at?\u201D</p>
                  </>
                ) : (
                  <>
                    <p>\u2022 Try getting closer to the title on the label</p>
                    <p>\u2022 Make sure the text is well-lit and in focus</p>
                    <p>\u2022 Or just ask your guide: \u201CWhat am I looking at?\u201D</p>
                  </>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-border">
          <Button onClick={onClose} variant="outline" className="w-full">
            Close
          </Button>
        </div>
      </motion.div>
    </motion.div>
  );
}
