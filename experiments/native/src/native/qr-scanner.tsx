/**
 * =============================================================================
 * NATIVE QR SCANNER — Fast camera-based QR code detection
 * =============================================================================
 *
 * Uses expo-camera's native barcode scanner:
 *   - 10-100x faster than WebRTC-based scanning on web
 *   - Works offline (no network needed for decoding)
 *   - Haptic feedback on successful scan
 *   - Auto-focus and torch support
 *   - Scan overlay with viewfinder animation
 *
 * QR code format:
 *   musestream://stop/{museumId}/{stopId}
 *   musestream://museum/{museumId}
 *   https://musestream.app/visit?museum={id}&stop={id}
 */

import React, { useState, useCallback } from "react";
import { View, Text, TouchableOpacity, StyleSheet, Dimensions } from "react-native";
import { CameraView, useCameraPermissions, type BarcodeScanningResult } from "expo-camera";
import * as Haptics from "expo-haptics";
import { X, Zap, ZapOff } from "lucide-react-native";

// =============================================================================
// TYPES
// =============================================================================

export interface QRScanResult {
  type: "stop" | "museum" | "unknown";
  museumId?: string;
  stopId?: string;
  rawValue: string;
}

interface QRScannerProps {
  onScan: (result: QRScanResult) => void;
  onClose: () => void;
}

// =============================================================================
// QR DATA PARSER
// =============================================================================

function parseQRCode(data: string): QRScanResult {
  // Custom scheme: musestream://stop/{museumId}/{stopId}
  const stopMatch = data.match(/^musestream:\/\/stop\/([^/]+)\/([^/]+)$/);
  if (stopMatch) {
    return { type: "stop", museumId: stopMatch[1], stopId: stopMatch[2], rawValue: data };
  }

  // Custom scheme: musestream://museum/{museumId}
  const museumMatch = data.match(/^musestream:\/\/museum\/([^/]+)$/);
  if (museumMatch) {
    return { type: "museum", museumId: museumMatch[1], rawValue: data };
  }

  // Web URL: https://musestream.app/visit?museum=X&stop=Y
  try {
    const url = new URL(data);
    if (url.hostname === "musestream.app") {
      const museumId = url.searchParams.get("museum");
      const stopId = url.searchParams.get("stop");
      if (museumId && stopId) {
        return { type: "stop", museumId, stopId, rawValue: data };
      }
      if (museumId) {
        return { type: "museum", museumId, rawValue: data };
      }
    }
  } catch {
    // Not a URL
  }

  return { type: "unknown", rawValue: data };
}

// =============================================================================
// COMPONENT
// =============================================================================

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get("window");
const VIEWFINDER_SIZE = SCREEN_WIDTH * 0.7;

export function QRScanner({ onScan, onClose }: QRScannerProps) {
  const [permission, requestPermission] = useCameraPermissions();
  const [torch, setTorch] = useState(false);
  const [scanned, setScanned] = useState(false);

  const handleBarCodeScanned = useCallback(
    (result: BarcodeScanningResult) => {
      if (scanned) return;

      const parsed = parseQRCode(result.data);
      if (parsed.type === "unknown") return; // Ignore non-MuseStream QR codes

      setScanned(true);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      onScan(parsed);

      // Allow re-scanning after 2 seconds
      setTimeout(() => setScanned(false), 2000);
    },
    [scanned, onScan]
  );

  // Permission not yet requested
  if (!permission) {
    return (
      <View style={styles.container}>
        <Text style={styles.permissionText}>Requesting camera access...</Text>
      </View>
    );
  }

  // Permission denied
  if (!permission.granted) {
    return (
      <View style={styles.container}>
        <Text style={styles.permissionText}>
          Camera access is needed to scan QR codes at museum exhibits.
        </Text>
        <TouchableOpacity onPress={requestPermission} style={styles.permissionButton}>
          <Text style={styles.permissionButtonText}>Grant Access</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={onClose} style={styles.closeButton}>
          <X color="#FFFFFF" size={28} />
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <CameraView
        style={StyleSheet.absoluteFillObject}
        facing="back"
        enableTorch={torch}
        barcodeScannerSettings={{
          barcodeTypes: ["qr"],
        }}
        onBarcodeScanned={handleBarCodeScanned}
      />

      {/* Dark overlay with transparent viewfinder cutout */}
      <View style={styles.overlay}>
        <View style={styles.overlayTop} />
        <View style={styles.overlayMiddle}>
          <View style={styles.overlaySide} />
          <View style={styles.viewfinder}>
            {/* Corner markers */}
            <View style={[styles.corner, styles.cornerTL]} />
            <View style={[styles.corner, styles.cornerTR]} />
            <View style={[styles.corner, styles.cornerBL]} />
            <View style={[styles.corner, styles.cornerBR]} />
          </View>
          <View style={styles.overlaySide} />
        </View>
        <View style={styles.overlayBottom}>
          <Text style={styles.hintText}>
            {scanned ? "QR code detected!" : "Point at a MuseStream QR code"}
          </Text>
        </View>
      </View>

      {/* Controls */}
      <View style={styles.controls}>
        <TouchableOpacity onPress={onClose} style={styles.controlButton}>
          <X color="#FFFFFF" size={24} />
        </TouchableOpacity>
        <TouchableOpacity
          onPress={() => setTorch((t) => !t)}
          style={styles.controlButton}
        >
          {torch ? (
            <Zap color="#FFD700" size={24} />
          ) : (
            <ZapOff color="#FFFFFF" size={24} />
          )}
        </TouchableOpacity>
      </View>
    </View>
  );
}

// =============================================================================
// STYLES
// =============================================================================

const SIDE_SIZE = (SCREEN_WIDTH - VIEWFINDER_SIZE) / 2;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#000",
    justifyContent: "center",
    alignItems: "center",
  },
  overlay: {
    ...StyleSheet.absoluteFillObject,
  },
  overlayTop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.6)",
  },
  overlayMiddle: {
    flexDirection: "row",
    height: VIEWFINDER_SIZE,
  },
  overlaySide: {
    width: SIDE_SIZE,
    backgroundColor: "rgba(0,0,0,0.6)",
  },
  viewfinder: {
    width: VIEWFINDER_SIZE,
    height: VIEWFINDER_SIZE,
  },
  overlayBottom: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.6)",
    alignItems: "center",
    paddingTop: 24,
  },
  corner: {
    position: "absolute",
    width: 24,
    height: 24,
    borderColor: "#D4A574",
    borderWidth: 3,
  },
  cornerTL: { top: 0, left: 0, borderRightWidth: 0, borderBottomWidth: 0 },
  cornerTR: { top: 0, right: 0, borderLeftWidth: 0, borderBottomWidth: 0 },
  cornerBL: { bottom: 0, left: 0, borderRightWidth: 0, borderTopWidth: 0 },
  cornerBR: { bottom: 0, right: 0, borderLeftWidth: 0, borderTopWidth: 0 },
  hintText: {
    color: "#FFFFFF",
    fontFamily: "DMSans-Medium",
    fontSize: 16,
  },
  controls: {
    position: "absolute",
    top: 60,
    left: 0,
    right: 0,
    flexDirection: "row",
    justifyContent: "space-between",
    paddingHorizontal: 20,
  },
  controlButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "rgba(0,0,0,0.5)",
    alignItems: "center",
    justifyContent: "center",
  },
  permissionText: {
    color: "#FFFFFF",
    fontFamily: "DMSans",
    fontSize: 16,
    textAlign: "center",
    paddingHorizontal: 40,
  },
  permissionButton: {
    marginTop: 20,
    paddingHorizontal: 24,
    paddingVertical: 12,
    backgroundColor: "#8B4513",
    borderRadius: 12,
  },
  permissionButtonText: {
    color: "#FFFFFF",
    fontFamily: "DMSans-Bold",
    fontSize: 16,
  },
  closeButton: {
    position: "absolute",
    top: 60,
    left: 20,
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "rgba(0,0,0,0.5)",
    alignItems: "center",
    justifyContent: "center",
  },
});
