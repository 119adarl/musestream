// =============================================================================
// D14 QR Scanner Component
// Camera-based QR code scanning for tour activation
// =============================================================================

import React, { useState, useCallback, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Dimensions,
} from 'react-native';
import { useAccessibility } from '../hooks/useAccessibility';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const VIEWFINDER_SIZE = SCREEN_WIDTH * 0.7;

interface QRScannerProps {
  onScan: (data: string) => void;
  onCancel: () => void;
}

export function QRScanner({ onScan, onCancel }: QRScannerProps) {
  const { colors, fonts, announce, haptic } = useAccessibility();
  const [hasPermission, setHasPermission] = useState<boolean | null>(null);
  const [scanned, setScanned] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const { Camera } = require('expo-camera');
        const { status } = await Camera.requestCameraPermissionsAsync();
        setHasPermission(status === 'granted');
        if (status !== 'granted') {
          announce('Camera permission is required to scan QR codes');
        }
      } catch {
        setHasPermission(false);
      }
    })();
  }, [announce]);

  const handleBarCodeScanned = useCallback(
    ({ data }: { type: string; data: string }) => {
      if (scanned) return;
      setScanned(true);
      haptic('success');
      announce('QR code scanned successfully');
      onScan(data);
    },
    [scanned, onScan, haptic, announce]
  );

  if (hasPermission === null) {
    return (
      <View style={[styles.container, { backgroundColor: colors.background }]}>
        <Text
          style={[styles.statusText, { color: colors.textSecondary, fontSize: fonts.body }]}
          accessibilityRole="text"
        >
          Requesting camera permission...
        </Text>
      </View>
    );
  }

  if (hasPermission === false) {
    return (
      <View style={[styles.container, { backgroundColor: colors.background }]}>
        <Text
          style={[styles.statusText, { color: colors.error, fontSize: fonts.body }]}
          accessibilityRole="alert"
        >
          Camera permission denied. Please enable it in your device settings.
        </Text>
        <TouchableOpacity
          style={[styles.cancelButton, { backgroundColor: colors.buttonPrimary }]}
          onPress={onCancel}
          accessibilityRole="button"
          accessibilityLabel="Go back"
        >
          <Text style={[styles.cancelText, { color: colors.textInverse, fontSize: fonts.button }]}>
            Go Back
          </Text>
        </TouchableOpacity>
      </View>
    );
  }

  // Note: In production, this renders expo-camera with barcode scanning.
  // Here we provide the layout structure.
  return (
    <View style={[styles.container, { backgroundColor: '#000' }]}>
      {/* Camera would render here */}
      <View style={styles.cameraPlaceholder}>
        {/* Viewfinder overlay */}
        <View style={styles.overlay}>
          <View style={[styles.viewfinder, { borderColor: colors.primary }]}>
            {/* Corner markers */}
            <View style={[styles.corner, styles.topLeft, { borderColor: colors.primary }]} />
            <View style={[styles.corner, styles.topRight, { borderColor: colors.primary }]} />
            <View style={[styles.corner, styles.bottomLeft, { borderColor: colors.primary }]} />
            <View style={[styles.corner, styles.bottomRight, { borderColor: colors.primary }]} />
          </View>
        </View>

        {/* Instructions */}
        <View style={styles.instructions}>
          <Text
            style={[styles.instructionText, { color: '#fff', fontSize: fonts.body }]}
            accessibilityRole="text"
          >
            Align the QR code within the frame
          </Text>
        </View>

        {/* Cancel */}
        <TouchableOpacity
          style={[styles.cancelOverlay, { backgroundColor: colors.error }]}
          onPress={onCancel}
          accessibilityRole="button"
          accessibilityLabel="Cancel scanning"
        >
          <Text style={[styles.cancelText, { color: '#fff', fontSize: fonts.button }]}>
            Cancel
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  statusText: {
    textAlign: 'center',
    marginBottom: 24,
    paddingHorizontal: 32,
  },
  cameraPlaceholder: {
    flex: 1,
    width: '100%',
    backgroundColor: '#111',
    justifyContent: 'center',
    alignItems: 'center',
  },
  overlay: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  viewfinder: {
    width: VIEWFINDER_SIZE,
    height: VIEWFINDER_SIZE,
    borderWidth: 2,
    borderRadius: 16,
    position: 'relative',
  },
  corner: {
    position: 'absolute',
    width: 24,
    height: 24,
    borderWidth: 3,
  },
  topLeft: {
    top: -2,
    left: -2,
    borderRightWidth: 0,
    borderBottomWidth: 0,
    borderTopLeftRadius: 12,
  },
  topRight: {
    top: -2,
    right: -2,
    borderLeftWidth: 0,
    borderBottomWidth: 0,
    borderTopRightRadius: 12,
  },
  bottomLeft: {
    bottom: -2,
    left: -2,
    borderRightWidth: 0,
    borderTopWidth: 0,
    borderBottomLeftRadius: 12,
  },
  bottomRight: {
    bottom: -2,
    right: -2,
    borderLeftWidth: 0,
    borderTopWidth: 0,
    borderBottomRightRadius: 12,
  },
  instructions: {
    marginTop: 32,
    paddingHorizontal: 32,
  },
  instructionText: {
    textAlign: 'center',
    fontWeight: '500',
  },
  cancelOverlay: {
    position: 'absolute',
    bottom: 60,
    paddingHorizontal: 32,
    paddingVertical: 14,
    borderRadius: 12,
    minHeight: 48,
    justifyContent: 'center',
  },
  cancelButton: {
    paddingHorizontal: 32,
    paddingVertical: 14,
    borderRadius: 12,
    minHeight: 48,
    justifyContent: 'center',
  },
  cancelText: {
    fontWeight: '600',
    textAlign: 'center',
  },
});
