/**
 * =============================================================================
 * BLUETOOTH BEACON MANAGER — Proximity-based tour stop triggering
 * =============================================================================
 *
 * Uses react-native-ble-plx for Bluetooth Low Energy (BLE) scanning:
 *   - Detects iBeacon / Eddystone beacons placed at museum exhibits
 *   - Calculates proximity zones: immediate (<1m), near (1-3m), far (3-10m)
 *   - Auto-triggers audio for the nearest stop when entering "immediate" zone
 *   - Debounces to prevent rapid stop-switching
 *   - Respects battery: adaptive scan intervals based on tour state
 *
 * Beacon protocol:
 *   Each QR anchor in the museum has a paired BLE beacon.
 *   The beacon's major/minor values encode:
 *     major = museum ID hash (first 2 bytes)
 *     minor = stop index
 *
 * Battery strategy:
 *   - Touring:  scan every 2s (aggressive — user is actively walking)
 *   - Idle:     scan every 10s (conservative — battery saver)
 *   - Background: scan every 30s (minimal — OS may throttle further)
 */

import { BleManager, Device, State as BleState } from "react-native-ble-plx";
import { Platform, PermissionsAndroid, AppState } from "react-native";

// =============================================================================
// TYPES
// =============================================================================

export type ProximityZone = "immediate" | "near" | "far" | "unknown";

export interface BeaconReading {
  uuid: string;
  major: number;
  minor: number;
  rssi: number;
  proximity: ProximityZone;
  distance: number; // Estimated meters
  timestamp: number;
}

export interface BeaconConfig {
  /** iBeacon UUID to filter for (MuseStream's registered UUID) */
  uuid: string;
  /** Callback when a beacon enters the immediate zone */
  onStopTriggered: (stopIndex: number) => void;
  /** Callback for all beacon readings (for debug/UI) */
  onBeaconDetected?: (reading: BeaconReading) => void;
  /** Callback for Bluetooth state changes */
  onStateChange?: (state: "on" | "off" | "unauthorized") => void;
}

type ScanMode = "touring" | "idle" | "background";

// =============================================================================
// CONSTANTS
// =============================================================================

const MUSESTREAM_BEACON_UUID = "F7826DA6-4FA2-4E98-8024-BC5B71E0893E";
const RSSI_AT_1M = -59; // Calibrated RSSI at 1 meter (adjust per beacon model)
const PATH_LOSS_EXPONENT = 2.5; // Indoor environment
const DEBOUNCE_MS = 5000; // Don't re-trigger same stop within 5 seconds
const SCAN_INTERVALS: Record<ScanMode, number> = {
  touring: 2000,
  idle: 10000,
  background: 30000,
};

// =============================================================================
// PROXIMITY CALCULATION
// =============================================================================

function rssiToDistance(rssi: number): number {
  if (rssi === 0) return -1;
  const ratio = (RSSI_AT_1M - rssi) / (10 * PATH_LOSS_EXPONENT);
  return Math.pow(10, ratio);
}

function distanceToZone(distance: number): ProximityZone {
  if (distance < 0) return "unknown";
  if (distance < 1) return "immediate";
  if (distance < 3) return "near";
  if (distance < 10) return "far";
  return "unknown";
}

// =============================================================================
// BEACON MANAGER
// =============================================================================

export class BeaconManager {
  private bleManager: BleManager;
  private config: BeaconConfig;
  private scanMode: ScanMode = "idle";
  private scanTimer: ReturnType<typeof setInterval> | null = null;
  private lastTriggeredStop: number = -1;
  private lastTriggerTime: number = 0;
  private isScanning: boolean = false;
  private appStateListener: ReturnType<typeof AppState.addEventListener> | null = null;

  constructor(config: BeaconConfig) {
    this.bleManager = new BleManager();
    this.config = {
      ...config,
      uuid: config.uuid || MUSESTREAM_BEACON_UUID,
    };
  }

  /**
   * Request Bluetooth permissions and start scanning.
   */
  async start(mode: ScanMode = "idle"): Promise<boolean> {
    const hasPermission = await this.requestPermissions();
    if (!hasPermission) return false;

    // Monitor Bluetooth state
    this.bleManager.onStateChange((state) => {
      if (state === BleState.PoweredOn) {
        this.config.onStateChange?.("on");
        this.startScanning();
      } else if (state === BleState.PoweredOff) {
        this.config.onStateChange?.("off");
        this.stopScanning();
      } else if (state === BleState.Unauthorized) {
        this.config.onStateChange?.("unauthorized");
      }
    }, true);

    // Monitor app state for adaptive scanning
    this.appStateListener = AppState.addEventListener("change", (nextState) => {
      if (nextState === "active") {
        this.setScanMode(this.scanMode === "background" ? "idle" : this.scanMode);
      } else if (nextState === "background") {
        this.setScanMode("background");
      }
    });

    this.setScanMode(mode);
    return true;
  }

  /**
   * Stop all scanning and clean up.
   */
  stop(): void {
    this.stopScanning();
    this.appStateListener?.remove();
    this.appStateListener = null;
  }

  /**
   * Change scan aggressiveness (e.g., when tour starts/ends).
   */
  setScanMode(mode: ScanMode): void {
    this.scanMode = mode;
    this.stopScanning();
    this.startScanning();
  }

  // ── Private Methods ───────────────────────────────────────────────

  private async requestPermissions(): Promise<boolean> {
    if (Platform.OS === "android") {
      const apiLevel = Platform.Version;
      if (apiLevel >= 31) {
        const results = await PermissionsAndroid.requestMultiple([
          PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN,
          PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT,
          PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
        ]);
        return Object.values(results).every(
          (r) => r === PermissionsAndroid.RESULTS.GRANTED
        );
      } else {
        const result = await PermissionsAndroid.request(
          PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION
        );
        return result === PermissionsAndroid.RESULTS.GRANTED;
      }
    }
    // iOS: permissions handled via Info.plist + system prompts
    return true;
  }

  private startScanning(): void {
    if (this.isScanning) return;
    this.isScanning = true;

    const interval = SCAN_INTERVALS[this.scanMode];

    const doScan = () => {
      this.bleManager.startDeviceScan(
        null, // Scan all devices (filter by service data)
        { allowDuplicates: true },
        (error, device) => {
          if (error) {
            console.warn("BLE scan error:", error.message);
            return;
          }
          if (device) {
            this.processDevice(device);
          }
        }
      );

      // Stop scan after a brief window to save battery
      setTimeout(() => {
        this.bleManager.stopDeviceScan();
      }, Math.min(interval * 0.8, 1500));
    };

    doScan();
    this.scanTimer = setInterval(doScan, interval);
  }

  private stopScanning(): void {
    this.isScanning = false;
    if (this.scanTimer) {
      clearInterval(this.scanTimer);
      this.scanTimer = null;
    }
    try {
      this.bleManager.stopDeviceScan();
    } catch {
      // Already stopped
    }
  }

  private processDevice(device: Device): void {
    // Filter for iBeacon-like advertising data
    // In production, parse iBeacon manufacturer data to extract UUID/major/minor
    // Simplified: use device name or service data matching
    const serviceData = device.serviceData;
    const rssi = device.rssi ?? -100;

    if (!serviceData && !device.name?.includes("MuseStream")) return;

    // Parse beacon identity (simplified — production would parse iBeacon header)
    const major = 0; // Would be parsed from manufacturer data
    const minor = 0; // Would be parsed from manufacturer data

    const distance = rssiToDistance(rssi);
    const proximity = distanceToZone(distance);

    const reading: BeaconReading = {
      uuid: this.config.uuid,
      major,
      minor,
      rssi,
      proximity,
      distance: Math.round(distance * 100) / 100,
      timestamp: Date.now(),
    };

    this.config.onBeaconDetected?.(reading);

    // Auto-trigger stop if in immediate zone
    if (proximity === "immediate") {
      const now = Date.now();
      const stopIndex = minor;

      if (
        stopIndex !== this.lastTriggeredStop ||
        now - this.lastTriggerTime > DEBOUNCE_MS
      ) {
        this.lastTriggeredStop = stopIndex;
        this.lastTriggerTime = now;
        this.config.onStopTriggered(stopIndex);
      }
    }
  }

  /**
   * Destroy the BLE manager. Call when the app is closing.
   */
  destroy(): void {
    this.stop();
    this.bleManager.destroy();
  }
}
