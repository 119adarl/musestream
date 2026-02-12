/**
 * =============================================================================
 * QR SCAN SCREEN — Modal camera for scanning museum QR codes
 * =============================================================================
 */

import { useRouter } from "expo-router";
import { QRScanner, type QRScanResult } from "@/src/native/qr-scanner";

export default function ScanScreen() {
  const router = useRouter();

  const handleScan = (result: QRScanResult) => {
    if (result.type === "stop" && result.museumId) {
      router.replace(`/visit/${result.museumId}?stop=${result.stopId}`);
    } else if (result.type === "museum" && result.museumId) {
      router.replace(`/visit/${result.museumId}`);
    }
  };

  return <QRScanner onScan={handleScan} onClose={() => router.back()} />;
}
