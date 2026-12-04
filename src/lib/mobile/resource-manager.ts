/**
 * =============================================================================
 * RESOURCE MANAGER — Battery & Data Consciousness
 * =============================================================================
 *
 * Monitors device resources and adapts the experience:
 *
 *   BATTERY:
 *     100-20%  — full experience
 *     20-10%   — power-saving: reduce image quality, disable animations
 *     <10%     — ultra-saver: text-only mode, no image loading
 *
 *   CONNECTIVITY:
 *     Good (4G/WiFi)      — full experience, preload 3 stops ahead
 *     Medium (3G/slow)    — preload 1 stop, medium images
 *     Poor (2G/spotty)    — no preloading, text-only captions
 *     Offline             — cached tour only
 *
 *   DATA USAGE:
 *     Estimate data usage before tour starts.
 *     Option to pre-download over WiFi.
 *
 * All APIs degrade gracefully — if Battery/Network APIs aren't available,
 * the manager assumes full resources.
 * =============================================================================
 */

// =============================================================================
// TYPES
// =============================================================================

export type BatteryTier = "full" | "saving" | "ultra_saver";

export type ConnectionQuality = "good" | "medium" | "poor" | "offline";

export interface BatteryState {
  /** 0-1 battery level */
  level: number;
  /** Whether the device is charging */
  charging: boolean;
  /** Current tier based on level */
  tier: BatteryTier;
  /** Whether Battery API is supported */
  supported: boolean;
}

export interface ConnectionState {
  quality: ConnectionQuality;
  /** Effective connection type from NetworkInformation API */
  effectiveType: string | null;
  /** Whether the device reports online status */
  online: boolean;
  /** Estimated downlink speed in Mbps */
  downlinkMbps: number | null;
  /** Whether NetworkInformation API is supported */
  supported: boolean;
}

export interface ResourceAdaptations {
  /** Image quality: "high" | "medium" | "low" | "none" */
  imageQuality: "high" | "medium" | "low" | "none";
  /** Number of stops to preload ahead */
  preloadStops: number;
  /** Whether animations are enabled */
  animationsEnabled: boolean;
  /** Whether to use text-only mode */
  textOnlyMode: boolean;
  /** Whether to show a battery warning */
  showBatteryWarning: boolean;
  /** Warning message (if any) */
  warningMessage: string | null;
}

export interface DataEstimate {
  /** Per-stop estimate in MB */
  perStopMB: number;
  /** Total tour estimate in MB */
  totalMB: number;
  /** Human-readable message */
  message: string;
  /** Whether pre-download is recommended */
  suggestPreDownload: boolean;
}

// =============================================================================
// BATTERY
// =============================================================================

export function classifyBatteryTier(level: number, charging: boolean): BatteryTier {
  if (charging) return "full";
  if (level > 0.2) return "full";
  if (level > 0.1) return "saving";
  return "ultra_saver";
}

export function createDefaultBatteryState(): BatteryState {
  return {
    level: 1,
    charging: false,
    tier: "full",
    supported: false,
  };
}

export function isBatteryAPISupported(): boolean {
  return typeof navigator !== "undefined" && "getBattery" in navigator;
}

export async function readBatteryState(): Promise<BatteryState> {
  if (!isBatteryAPISupported()) return createDefaultBatteryState();

  try {
    // @ts-expect-error — getBattery is not in all TS lib defs
    const battery = await navigator.getBattery();
    const level = battery.level;
    const charging = battery.charging;
    return {
      level,
      charging,
      tier: classifyBatteryTier(level, charging),
      supported: true,
    };
  } catch {
    return createDefaultBatteryState();
  }
}

export interface BatteryHandler {
  start: () => Promise<void>;
  stop: () => void;
}

/** The slice of the Battery Status API used here (not in the TS DOM lib). */
interface BatteryManagerLike {
  readonly level: number;
  readonly charging: boolean;
  addEventListener(type: "levelchange" | "chargingchange", listener: () => void): void;
  removeEventListener(type: "levelchange" | "chargingchange", listener: () => void): void;
}

/** The slice of the Network Information API used here (not in the TS DOM lib). */
interface NetworkInformationLike {
  readonly effectiveType?: string | null;
  readonly downlink?: number | null;
  addEventListener(type: "change", listener: () => void): void;
  removeEventListener(type: "change", listener: () => void): void;
}

function getNetworkInformation(): NetworkInformationLike | null {
  if (typeof navigator === "undefined") return null;
  const nav: Navigator & { connection?: NetworkInformationLike } = navigator;
  return nav.connection ?? null;
}

export function createBatteryHandler(
  onChange: (state: BatteryState) => void,
): BatteryHandler {
  let battery: BatteryManagerLike | null = null;
  const handler = () => {
    if (!battery) return;
    const level = battery.level;
    const charging = battery.charging;
    onChange({
      level,
      charging,
      tier: classifyBatteryTier(level, charging),
      supported: true,
    });
  };

  return {
    start: async () => {
      if (!isBatteryAPISupported()) return;
      try {
        // @ts-expect-error — getBattery is not in all TS lib defs
        const manager: BatteryManagerLike = await navigator.getBattery();
        battery = manager;
        manager.addEventListener("levelchange", handler);
        manager.addEventListener("chargingchange", handler);
        handler();
      } catch {
        /* ignore */
      }
    },
    stop: () => {
      if (battery) {
        battery.removeEventListener("levelchange", handler);
        battery.removeEventListener("chargingchange", handler);
        battery = null;
      }
    },
  };
}

// =============================================================================
// CONNECTIVITY
// =============================================================================

export function classifyConnection(
  effectiveType: string | null,
  online: boolean,
  downlink: number | null,
): ConnectionQuality {
  if (!online) return "offline";
  if (!effectiveType) return online ? "good" : "offline";

  switch (effectiveType) {
    case "4g":
      return "good";
    case "3g":
      return downlink && downlink >= 1.5 ? "medium" : "poor";
    case "2g":
    case "slow-2g":
      return "poor";
    default:
      return downlink && downlink >= 5 ? "good" : "medium";
  }
}

export function createDefaultConnectionState(): ConnectionState {
  return {
    quality: "good",
    effectiveType: null,
    online: true,
    downlinkMbps: null,
    supported: false,
  };
}

export function readConnectionState(): ConnectionState {
  if (typeof navigator === "undefined") return createDefaultConnectionState();

  const online = navigator.onLine !== false;
  const conn = getNetworkInformation();
  if (!conn) {
    return {
      quality: online ? "good" : "offline",
      effectiveType: null,
      online,
      downlinkMbps: null,
      supported: false,
    };
  }

  const effectiveType = conn.effectiveType ?? null;
  const downlink = conn.downlink ?? null;

  return {
    quality: classifyConnection(effectiveType, online, downlink),
    effectiveType,
    online,
    downlinkMbps: downlink,
    supported: true,
  };
}

export interface ConnectionHandler {
  attach: () => void;
  detach: () => void;
}

export function createConnectionHandler(
  onChange: (state: ConnectionState) => void,
): ConnectionHandler {
  const handler = () => onChange(readConnectionState());
  const conn = getNetworkInformation();

  return {
    attach: () => {
      if (typeof window !== "undefined") {
        window.addEventListener("online", handler);
        window.addEventListener("offline", handler);
      }
      if (conn) {
        conn.addEventListener("change", handler);
      }
      handler();
    },
    detach: () => {
      if (typeof window !== "undefined") {
        window.removeEventListener("online", handler);
        window.removeEventListener("offline", handler);
      }
      if (conn) {
        conn.removeEventListener("change", handler);
      }
    },
  };
}

// =============================================================================
// RESOURCE ADAPTATIONS
// =============================================================================

export function computeResourceAdaptations(
  battery: BatteryState,
  connection: ConnectionState,
): ResourceAdaptations {
  const batteryWarning = !battery.charging && battery.level <= 0.2;
  const ultraSaver = battery.tier === "ultra_saver";

  if (connection.quality === "offline") {
    return {
      imageQuality: "none",
      preloadStops: 0,
      animationsEnabled: false,
      textOnlyMode: true,
      showBatteryWarning: batteryWarning,
      warningMessage: "You're offline. Using cached tour data.",
    };
  }

  if (ultraSaver) {
    return {
      imageQuality: "none",
      preloadStops: 0,
      animationsEnabled: false,
      textOnlyMode: true,
      showBatteryWarning: true,
      warningMessage:
        "Your battery is getting low. Switching to power-saving mode — you'll still hear everything.",
    };
  }

  if (battery.tier === "saving") {
    return {
      imageQuality: connection.quality === "good" ? "medium" : "low",
      preloadStops: 1,
      animationsEnabled: false,
      textOnlyMode: false,
      showBatteryWarning: true,
      warningMessage:
        "Battery below 20%. Reducing image quality to save power.",
    };
  }

  switch (connection.quality) {
    case "good":
      return {
        imageQuality: "high",
        preloadStops: 3,
        animationsEnabled: true,
        textOnlyMode: false,
        showBatteryWarning: false,
        warningMessage: null,
      };
    case "medium":
      return {
        imageQuality: "medium",
        preloadStops: 1,
        animationsEnabled: true,
        textOnlyMode: false,
        showBatteryWarning: false,
        warningMessage: null,
      };
    case "poor":
      return {
        imageQuality: "low",
        preloadStops: 0,
        animationsEnabled: false,
        textOnlyMode: false,
        showBatteryWarning: false,
        warningMessage: "Slow connection. Reducing data usage.",
      };
    default:
      return {
        imageQuality: "high",
        preloadStops: 3,
        animationsEnabled: true,
        textOnlyMode: false,
        showBatteryWarning: false,
        warningMessage: null,
      };
  }
}

// =============================================================================
// DATA USAGE ESTIMATION
// =============================================================================

const AUDIO_MB_PER_STOP = 2.5;
const IMAGE_HIGH_MB = 1.5;
const IMAGE_MEDIUM_MB = 0.5;
const IMAGE_LOW_MB = 0.15;
const METADATA_MB = 0.1;

export function estimateDataUsage(
  stopCount: number,
  imageQuality: ResourceAdaptations["imageQuality"],
): DataEstimate {
  const imageMB =
    imageQuality === "high"
      ? IMAGE_HIGH_MB
      : imageQuality === "medium"
      ? IMAGE_MEDIUM_MB
      : imageQuality === "low"
      ? IMAGE_LOW_MB
      : 0;

  const perStopMB = AUDIO_MB_PER_STOP + imageMB + METADATA_MB;
  const totalMB = Math.round(perStopMB * stopCount);

  const isWifi = readConnectionState().effectiveType === "wifi" || readConnectionState().quality === "good";

  return {
    perStopMB: Math.round(perStopMB * 10) / 10,
    totalMB,
    message: `This tour will use approximately ${totalMB} MB of data.`,
    suggestPreDownload: totalMB > 30 && !isWifi,
  };
}

// =============================================================================
// COMBINED RESOURCE MONITOR
// =============================================================================

export interface ResourceMonitor {
  /** Get current adaptations */
  getAdaptations: () => ResourceAdaptations;
  /** Get battery state */
  getBattery: () => BatteryState;
  /** Get connection state */
  getConnection: () => ConnectionState;
  /** Start monitoring */
  start: () => Promise<void>;
  /** Stop monitoring */
  stop: () => void;
}

export function createResourceMonitor(
  onChange: (adaptations: ResourceAdaptations) => void,
): ResourceMonitor {
  let currentBattery = createDefaultBatteryState();
  let currentConnection = createDefaultConnectionState();

  const batteryHandler = createBatteryHandler((state) => {
    currentBattery = state;
    onChange(computeResourceAdaptations(currentBattery, currentConnection));
  });

  const connectionHandler = createConnectionHandler((state) => {
    currentConnection = state;
    onChange(computeResourceAdaptations(currentBattery, currentConnection));
  });

  return {
    getAdaptations: () => computeResourceAdaptations(currentBattery, currentConnection),
    getBattery: () => ({ ...currentBattery }),
    getConnection: () => ({ ...currentConnection }),
    start: async () => {
      await batteryHandler.start();
      connectionHandler.attach();
    },
    stop: () => {
      batteryHandler.stop();
      connectionHandler.detach();
    },
  };
}
