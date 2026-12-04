"use client";

/**
 * =============================================================================
 * QR ANCHOR SCANNER
 * =============================================================================
 * 
 * Scan QR codes placed at museum junctions to update visitor location.
 * 
 * FEATURES:
 * - Camera-based QR scanning
 * - Resolves QR code to anchor location
 * - Updates "You are near ____" display
 * - Shows directions to next stop
 * - Works offline with cached anchors
 */

import type { Language } from "@/lib/i18n/languages";
import { getLocalizedTemplate } from "@/lib/i18n/languages";
import React, { useState, useRef, useCallback, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  QrCode,
  Camera,
  X,
  MapPin,
  Navigation,
  Check,
  AlertCircle,
  Loader2,
  Volume2,
  ArrowRight,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";

// =============================================================================
// TYPES
// =============================================================================

export interface AnchorLocation {
  id: string;
  code: string;
  floor: string;
  locationName: string;
  locationHint?: string;
  pinX?: number;
  pinY?: number;
  nearbyGalleries?: string[];
}

export interface DirectionToStop {
  stopId: string;
  stopTitle: string;
  sectionHint: string;
  direction: string;
  estimatedMinutes: number;
}

export interface QrAnchorScannerProps {
  /** Museum ID for resolving QR codes */
  museumId: string;
  /** Current visit plan ID (for calculating directions) */
  visitPlanId?: string;
  /** Current stop index */
  currentStopIndex?: number;
  /** Callback when location is updated */
  onLocationUpdate: (anchor: AnchorLocation, directions: DirectionToStop[]) => void;
  /** Callback to speak directions */
  onSpeakDirections?: (text: string) => void;
  /** Callback to close scanner */
  onClose: () => void;
  /** Language */
  language?: Language;
}

// =============================================================================
// UI TEXT
// =============================================================================

const UI_TEXT = {
  en: {
    scanQr: "Scan QR Code",
    scanInstructions: "Point your camera at a museum QR code",
    scanning: "Scanning...",
    locationUpdated: "Location Updated",
    youAreNear: "You are near",
    floor: "Floor",
    nextDirection: "Next direction",
    speakDirections: "Hear directions",
    gotIt: "Got it",
    notRecognized: "QR code not recognized",
    tryAgain: "Try scanning another code",
    cameraError: "Camera access denied",
    enableCamera: "Please enable camera access to scan QR codes",
    close: "Close",
  },
  es: {
    scanQr: "Escanear Código QR",
    scanInstructions: "Apunta tu cámara al código QR del museo",
    scanning: "Escaneando...",
    locationUpdated: "Ubicación Actualizada",
    youAreNear: "Estás cerca de",
    floor: "Piso",
    nextDirection: "Siguiente dirección",
    speakDirections: "Escuchar direcciones",
    gotIt: "Entendido",
    notRecognized: "Código QR no reconocido",
    tryAgain: "Intenta escanear otro código",
    cameraError: "Acceso a cámara denegado",
    enableCamera: "Por favor habilita el acceso a la cámara",
    close: "Cerrar",
  },
  he: {
    scanQr: "סרוק קוד QR",
    scanInstructions: "כוון את המצלמה לקוד QR של המוזיאון",
    scanning: "סורק...",
    locationUpdated: "המיקום עודכן",
    youAreNear: "אתה ליד",
    floor: "קומה",
    nextDirection: "הכיוון הבא",
    speakDirections: "שמע הוראות",
    gotIt: "הבנתי",
    notRecognized: "קוד QR לא מזוהה",
    tryAgain: "נסה לסרוק קוד אחר",
    cameraError: "גישה למצלמה נדחתה",
    enableCamera: "אנא אפשר גישה למצלמה",
    close: "סגור",
  },
};

// =============================================================================
// SCANNER STATES
// =============================================================================

type ScannerState = 
  | "idle"
  | "scanning"
  | "processing"
  | "success"
  | "error"
  | "camera-error";

// =============================================================================
// MAIN COMPONENT
// =============================================================================

export function QrAnchorScanner({
  museumId,
  visitPlanId,
  currentStopIndex,
  onLocationUpdate,
  onSpeakDirections,
  onClose,
  language = "en",
}: QrAnchorScannerProps) {
  const text = getLocalizedTemplate(UI_TEXT, language);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const scanIntervalRef = useRef<NodeJS.Timeout | null>(null);
  
  // Scanning starts on mount, so that is the initial state.
  const [state, setState] = useState<ScannerState>("scanning");
  const [errorMessage, setErrorMessage] = useState<string>("");
  const [scannedAnchor, setScannedAnchor] = useState<AnchorLocation | null>(null);
  const [directions, setDirections] = useState<DirectionToStop[]>([]);
  
  // Stop camera and scanning
  const stopScanning = useCallback(() => {
    if (scanIntervalRef.current) {
      clearInterval(scanIntervalRef.current);
      scanIntervalRef.current = null;
    }
    
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
  }, []);
  
  // Handle detected QR code
  const handleQrCodeDetected = useCallback(async (code: string) => {
    if (state !== "scanning") return;
    
    setState("processing");
    stopScanning();
    
    try {
      // Resolve QR code via API
      const params = new URLSearchParams({
        code,
        ...(visitPlanId && { visitPlanId }),
      });
      
      const response = await fetch(`/api/museum/qr-anchor?${params}`);
      const data = await response.json();
      
      if (data.success && data.anchor) {
        const anchor: AnchorLocation = {
          id: data.anchor.id,
          code: data.anchor.code,
          floor: data.anchor.floor,
          locationName: data.anchor.locationName,
          locationHint: data.anchor.locationHint,
          pinX: data.anchor.pinX,
          pinY: data.anchor.pinY,
          nearbyGalleries: data.anchor.nearbyGalleries,
        };
        
        setScannedAnchor(anchor);
        setDirections(data.directionsToStops || []);
        setState("success");
        
        // Notify parent
        onLocationUpdate(anchor, data.directionsToStops || []);
        
      } else {
        setState("error");
        setErrorMessage(text.notRecognized);
      }
      
    } catch (error) {
      console.error("[QR Scanner] API error:", error);
      setState("error");
      setErrorMessage(text.notRecognized);
    }
  }, [state, visitPlanId, text.notRecognized, stopScanning, onLocationUpdate]);
  
  // Scan a single frame for QR codes
  const scanFrame = useCallback(async () => {
    if (!videoRef.current || !canvasRef.current) return;
    if (state !== "scanning") return;
    
    const video = videoRef.current;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    
    if (!ctx || video.readyState !== video.HAVE_ENOUGH_DATA) return;
    
    // Draw video frame to canvas
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    ctx.drawImage(video, 0, 0);
    
    // Get image data for QR detection
    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    
    // Use BarcodeDetector API if available (modern browsers)
    if ("BarcodeDetector" in window) {
      try {
        // @ts-expect-error BarcodeDetector is not in TypeScript's lib yet
        const detector = new window.BarcodeDetector({ formats: ["qr_code"] });
        const barcodes = await detector.detect(imageData);
        
        if (barcodes.length > 0) {
          const code = barcodes[0].rawValue;
          if (code) {
            await handleQrCodeDetected(code);
          }
        }
      } catch {
        // BarcodeDetector failed, continue scanning
      }
    } else {
      // Fallback: For browsers without BarcodeDetector
      // In production, we'd use a library like jsQR
      // For now, check if there's a mock QR code in the URL or use manual input
      console.log("[QR Scanner] BarcodeDetector not available");
    }
  }, [state, handleQrCodeDetected]);

  // The scan interval outlives individual renders, so it calls the latest
  // scanFrame through a ref (kept current after every commit).
  const scanFrameRef = useRef(scanFrame);
  useEffect(() => {
    scanFrameRef.current = scanFrame;
  });

  
  // Start camera and scanning. Resolves to false if the camera could not be
  // opened; callers decide how to surface that.
  const startScanning = useCallback(async (): Promise<boolean> => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: "environment", // Prefer back camera
          width: { ideal: 640 },
          height: { ideal: 480 },
        },
      });
      
      streamRef.current = stream;
      
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      
      // Start scanning interval
      scanIntervalRef.current = setInterval(() => {
        void scanFrameRef.current();
      }, 200); // Scan every 200ms
      return true;
    } catch (error) {
      console.error("[QR Scanner] Camera error:", error);
      return false;
    }
  }, []);

  const showCameraError = useCallback(() => {
    setState("camera-error");
    setErrorMessage(text.cameraError);
  }, [text.cameraError]);
  
  // Manual code entry state (production-grade fallback)
  const [showManualEntry, setShowManualEntry] = useState(false);
  const [manualCode, setManualCode] = useState("");
  const manualInputRef = useRef<HTMLInputElement>(null);

  // Handle manual code input (fallback when camera/BarcodeDetector fails)
  const handleManualInput = useCallback(async () => {
    if (showManualEntry && manualCode.trim()) {
      await handleQrCodeDetected(manualCode.trim());
      setManualCode("");
      setShowManualEntry(false);
    } else {
      setShowManualEntry(true);
      // Focus after animation frame
      requestAnimationFrame(() => manualInputRef.current?.focus());
    }
  }, [handleQrCodeDetected, showManualEntry, manualCode]);
  
  // Speak the next direction
  const speakNextDirection = useCallback(() => {
    if (!scannedAnchor || !onSpeakDirections) return;
    
    // Find direction to next stop
    const nextDirection = directions.find((d, index) => {
      if (currentStopIndex === undefined) return index === 0;
      return index >= currentStopIndex;
    });
    
    if (nextDirection) {
      const spokenText = `You are near ${scannedAnchor.locationName}. ${nextDirection.direction}. Look for ${nextDirection.sectionHint}.`;
      onSpeakDirections(spokenText);
    } else {
      const spokenText = `You are near ${scannedAnchor.locationName}.`;
      onSpeakDirections(spokenText);
    }
  }, [scannedAnchor, directions, currentStopIndex, onSpeakDirections]);
  
  // Start scanning on mount
  useEffect(() => {
    let cancelled = false;
    startScanning().then((ok) => {
      if (!ok && !cancelled) showCameraError();
    });
    return () => {
      cancelled = true;
      stopScanning();
    };
  }, [startScanning, stopScanning, showCameraError]);
  
  // Get the next direction based on current stop
  const nextDirection = directions.find((d, index) => {
    if (currentStopIndex === undefined) return index === 0;
    return index >= currentStopIndex;
  });
  
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 bg-background flex flex-col"
    >
      {/* Header */}
      <div className="flex items-center justify-between p-4 border-b">
        <h2 className="font-serif text-xl text-foreground">
          {text.scanQr}
        </h2>
        <Button variant="ghost" size="icon" onClick={onClose}>
          <X className="w-5 h-5" />
        </Button>
      </div>
      
      {/* Main content */}
      <div className="flex-1 relative overflow-hidden">
        <AnimatePresence mode="wait">
          {/* Scanning state */}
          {(state === "idle" || state === "scanning") && (
            <motion.div
              key="scanning"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 flex flex-col"
            >
              {/* Camera view */}
              <div className="flex-1 relative bg-black">
                <video
                  ref={videoRef}
                  className="w-full h-full object-cover"
                  playsInline
                  muted
                />
                <canvas ref={canvasRef} className="hidden" />
                
                {/* Scanning overlay */}
                <div className="absolute inset-0 flex items-center justify-center">
                  <div className="relative">
                    {/* Scanning frame */}
                    <div className="w-64 h-64 border-2 border-white/50 rounded-lg relative">
                      {/* Corner accents */}
                      <div className="absolute top-0 left-0 w-8 h-8 border-t-4 border-l-4 border-[var(--terracotta)] rounded-tl-lg" />
                      <div className="absolute top-0 right-0 w-8 h-8 border-t-4 border-r-4 border-[var(--terracotta)] rounded-tr-lg" />
                      <div className="absolute bottom-0 left-0 w-8 h-8 border-b-4 border-l-4 border-[var(--terracotta)] rounded-bl-lg" />
                      <div className="absolute bottom-0 right-0 w-8 h-8 border-b-4 border-r-4 border-[var(--terracotta)] rounded-br-lg" />
                      
                      {/* Scanning line animation */}
                      <motion.div
                        animate={{ y: [0, 240, 0] }}
                        transition={{ duration: 2, repeat: Infinity, ease: "linear" }}
                        className="absolute left-2 right-2 h-0.5 bg-[var(--terracotta)]/70"
                      />
                    </div>
                  </div>
                </div>
              </div>
              
              {/* Instructions */}
              <div className="p-6 bg-background text-center space-y-3">
                <p className="text-muted-foreground">
                  {text.scanInstructions}
                </p>
                
                {/* Manual code entry — toggleable */}
                {showManualEntry ? (
                  <div className="flex gap-2">
                    <input
                      ref={manualInputRef}
                      type="text"
                      value={manualCode}
                      onChange={(e) => setManualCode(e.target.value)}
                      onKeyDown={(e) => { if (e.key === "Enter") handleManualInput(); }}
                      placeholder="e.g. QR-001"
                      className="flex-1 px-3 py-2 rounded-lg border border-border bg-background text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-[var(--terracotta)]/40"
                    />
                    <Button
                      onClick={handleManualInput}
                      disabled={!manualCode.trim()}
                      className="text-sm"
                    >
                      Go
                    </Button>
                  </div>
                ) : (
                  <Button
                    variant="outline"
                    onClick={handleManualInput}
                    className="text-sm"
                  >
                    <QrCode className="w-4 h-4 mr-2" />
                    Type the code instead
                  </Button>
                )}
                <p className="text-xs text-muted-foreground/50">
                  Look for a small code printed on or near the QR sticker.
                </p>
              </div>
            </motion.div>
          )}
          
          {/* Processing state */}
          {state === "processing" && (
            <motion.div
              key="processing"
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 flex items-center justify-center bg-background"
            >
              <div className="text-center">
                <Loader2 className="w-12 h-12 text-[var(--terracotta)] animate-spin mx-auto mb-4" />
                <p className="text-muted-foreground">{text.scanning}</p>
              </div>
            </motion.div>
          )}
          
          {/* Success state */}
          {state === "success" && scannedAnchor && (
            <motion.div
              key="success"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 flex flex-col bg-background p-6"
            >
              {/* Success header */}
              <div className="flex items-center gap-3 mb-6">
                <div className="w-12 h-12 rounded-full bg-green-100 dark:bg-green-900/30 flex items-center justify-center">
                  <Check className="w-6 h-6 text-green-600 dark:text-green-400" />
                </div>
                <div>
                  <h3 className="font-medium text-foreground">{text.locationUpdated}</h3>
                  <p className="text-sm text-muted-foreground">{text.floor} {scannedAnchor.floor}</p>
                </div>
              </div>
              
              {/* Location card */}
              <Card className="mb-6">
                <CardContent className="p-4">
                  <div className="flex items-start gap-3">
                    <MapPin className="w-5 h-5 text-[var(--terracotta)] shrink-0 mt-0.5" />
                    <div>
                      <p className="text-sm text-muted-foreground">{text.youAreNear}</p>
                      <p className="text-lg font-medium text-foreground">{scannedAnchor.locationName}</p>
                      {scannedAnchor.locationHint && (
                        <p className="text-sm text-muted-foreground mt-1">{scannedAnchor.locationHint}</p>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
              
              {/* Next direction */}
              {nextDirection && (
                <Card className="mb-6 border-[var(--sage)]">
                  <CardContent className="p-4">
                    <div className="flex items-start gap-3">
                      <Navigation className="w-5 h-5 text-[var(--sage)] shrink-0 mt-0.5" />
                      <div className="flex-1">
                        <p className="text-sm text-muted-foreground mb-1">{text.nextDirection}</p>
                        <p className="text-foreground">{nextDirection.direction}</p>
                        <div className="flex items-center gap-2 mt-2">
                          <ArrowRight className="w-4 h-4 text-muted-foreground" />
                          <span className="text-sm font-medium text-foreground">{nextDirection.stopTitle}</span>
                          <span className="text-xs text-muted-foreground">~{nextDirection.estimatedMinutes} min</span>
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              )}
              
              {/* Actions */}
              <div className="mt-auto space-y-3">
                {onSpeakDirections && (
                  <Button
                    onClick={speakNextDirection}
                    className="w-full h-12 bg-[var(--terracotta)] hover:bg-[var(--terracotta)]/90"
                  >
                    <Volume2 className="w-5 h-5 mr-2" />
                    {text.speakDirections}
                  </Button>
                )}
                <Button
                  variant="outline"
                  onClick={onClose}
                  className="w-full h-12"
                >
                  {text.gotIt}
                </Button>
              </div>
            </motion.div>
          )}
          
          {/* Error state */}
          {state === "error" && (
            <motion.div
              key="error"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 flex flex-col items-center justify-center bg-background p-6"
            >
              <div className="w-16 h-16 rounded-full bg-red-100 dark:bg-red-900/30 flex items-center justify-center mb-4">
                <AlertCircle className="w-8 h-8 text-red-600 dark:text-red-400" />
              </div>
              <h3 className="text-lg font-medium text-foreground mb-2">{errorMessage}</h3>
              <p className="text-sm text-muted-foreground text-center mb-6">{text.tryAgain}</p>
              <div className="flex gap-3">
                <Button variant="outline" onClick={onClose}>
                  {text.close}
                </Button>
                <Button
                  onClick={() => {
                    setState("scanning");
                    startScanning().then((ok) => {
                      if (!ok) showCameraError();
                    });
                  }}
                >
                  <Camera className="w-4 h-4 mr-2" />
                  {text.scanQr}
                </Button>
              </div>
            </motion.div>
          )}
          
          {/* Camera error state */}
          {state === "camera-error" && (
            <motion.div
              key="camera-error"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 flex flex-col items-center justify-center bg-background p-6"
            >
              <div className="w-16 h-16 rounded-full bg-amber-100 dark:bg-amber-900/30 flex items-center justify-center mb-4">
                <Camera className="w-8 h-8 text-amber-600 dark:text-amber-400" />
              </div>
              <h3 className="text-lg font-medium text-foreground mb-2">{text.cameraError}</h3>
              <p className="text-sm text-muted-foreground text-center mb-6">{text.enableCamera}</p>
              <div className="flex gap-3">
                <Button variant="outline" onClick={onClose}>
                  {text.close}
                </Button>
                <Button onClick={handleManualInput}>
                  <QrCode className="w-4 h-4 mr-2" />
                  Enter code
                </Button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </motion.div>
  );
}

// =============================================================================
// LOCATION INDICATOR (compact display after scanning)
// =============================================================================

export interface LocationIndicatorProps {
  anchor: AnchorLocation;
  nextDirection?: DirectionToStop;
  onRescan?: () => void;
  onSpeakDirections?: () => void;
  language?: Language;
}

export function LocationIndicator({
  anchor,
  nextDirection,
  onRescan,
  onSpeakDirections,
  language = "en",
}: LocationIndicatorProps) {
  const text = getLocalizedTemplate(UI_TEXT, language);
  
  return (
    <Card className="bg-[var(--terracotta)]/5 border-[var(--terracotta)]/20">
      <CardContent className="p-3">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <MapPin className="w-4 h-4 text-[var(--terracotta)] shrink-0" />
            <div className="min-w-0">
              <p className="text-xs text-muted-foreground">{text.youAreNear}</p>
              <p className="text-sm font-medium text-foreground truncate">
                {anchor.locationName}
              </p>
            </div>
          </div>
          
          <div className="flex items-center gap-1 shrink-0">
            {onSpeakDirections && (
              <Button variant="ghost" size="sm" onClick={onSpeakDirections} className="h-8 w-8 p-0">
                <Volume2 className="w-4 h-4" />
              </Button>
            )}
            {onRescan && (
              <Button variant="ghost" size="sm" onClick={onRescan} className="h-8 w-8 p-0">
                <QrCode className="w-4 h-4" />
              </Button>
            )}
          </div>
        </div>
        
        {nextDirection && (
          <div className="mt-2 pt-2 border-t border-border">
            <p className="text-xs text-muted-foreground flex items-center gap-1">
              <ArrowRight className="w-3 h-3" />
              {nextDirection.direction}
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export default QrAnchorScanner;
