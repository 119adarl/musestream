/**
 * =============================================================================
 * BATTERY & DATA EFFICIENCY — Survive a 3-hour museum visit on low battery
 * =============================================================================
 *
 * Museum visitor reality:
 *   - 3+ hour museum visit, phone started at 40%
 *   - No reliable charging options
 *   - Data plan may be limited (international visitors, museum WiFi metered)
 *   - Audio streaming is the primary data consumer
 *   - GPS/location tracking drains battery fast
 *
 * Goals:
 *   - Full tour playback should consume < 5% battery per hour
 *   - A 12-stop tour should use < 25 MB data total
 *   - App should function usably at 10% battery
 *   - Respect data-saver mode and metered connections
 *
 * =============================================================================
 */

// =============================================================================
// TYPES
// =============================================================================

export type BatteryLevel = "full" | "normal" | "low" | "critical";
export type DataMode = "unlimited" | "normal" | "saver" | "offline";
export type AudioCodec = "opus" | "aac" | "mp3";

export interface AudioCompressionProfile {
  id: string;
  name: string;
  codec: AudioCodec;
  /** Bitrate in kbps */
  bitrate: number;
  /** Sample rate in Hz */
  sampleRate: number;
  /** Whether mono or stereo */
  channels: 1 | 2;
  /** Average file size per minute of audio (bytes) */
  bytesPerMinute: number;
  /** Quality rating 1-10 (subjective, for spoken word) */
  qualityRating: number;
  /** Browser support */
  browserSupport: {
    chrome: boolean;
    safari: boolean;
    firefox: boolean;
    edge: boolean;
  };
  /** When to use this profile */
  useWhen: string;
}

export interface CachePolicy {
  id: string;
  name: string;
  description: string;
  /** What type of content */
  contentType: "audio" | "image" | "api_response" | "app_shell" | "font" | "tour_data";
  /** Cache strategy */
  strategy: "cache_first" | "network_first" | "stale_while_revalidate" | "network_only" | "cache_only";
  /** Max cache age in seconds */
  maxAgeSec: number;
  /** Max cache size for this content type (bytes) */
  maxCacheBytes: number;
  /** Eviction policy */
  evictionPolicy: "lru" | "fifo" | "priority";
  /** Priority (higher = less likely to be evicted) */
  priority: number;
  /** Whether to precache on install */
  precache: boolean;
  /** Offline behavior */
  offlineFallback: string | null;
}

export interface PrefetchRule {
  id: string;
  name: string;
  description: string;
  /** What triggers prefetch */
  trigger: "tour_start" | "stop_change" | "idle" | "wifi_detected" | "manual";
  /** What to prefetch */
  contentType: "next_stop_audio" | "next_stop_data" | "all_stop_data" | "tour_images" | "entire_tour";
  /** How many items ahead to prefetch */
  lookAhead: number;
  /** Maximum bytes to prefetch per trigger */
  maxPrefetchBytes: number;
  /** Conditions that must be met */
  conditions: PrefetchCondition[];
  /** Whether to respect data-saver mode */
  respectsDataSaver: boolean;
}

export interface PrefetchCondition {
  type: "network" | "battery" | "data_mode" | "cache_space";
  operator: "gte" | "lte" | "eq" | "neq";
  value: string | number;
}

export interface BatteryPolicy {
  level: BatteryLevel;
  /** Battery percentage threshold */
  thresholdPct: number;
  /** Allowed operations at this level */
  allowed: string[];
  /** Disabled operations at this level */
  disabled: string[];
  /** User notification */
  notification: string | null;
  /** Prefetch behavior */
  prefetch: "full" | "minimal" | "none";
  /** Background sync */
  backgroundSync: boolean;
  /** Location tracking */
  locationTracking: boolean;
  /** Animation quality */
  animationLevel: "full" | "reduced" | "none";
}

export interface DataUsageEstimate {
  tourId: string;
  totalStops: number;
  /** Audio data (largest consumer) */
  audioBytes: number;
  /** Tour data (stop info, metadata) */
  tourDataBytes: number;
  /** Images */
  imageBytes: number;
  /** App shell and JS */
  appShellBytes: number;
  /** Total estimated data usage */
  totalBytes: number;
  totalMB: number;
}

// =============================================================================
// AUDIO COMPRESSION PROFILES
// =============================================================================

export const AUDIO_COMPRESSION_PROFILES: AudioCompressionProfile[] = [
  {
    id: "opus_high",
    name: "Opus High Quality",
    codec: "opus",
    bitrate: 64,
    sampleRate: 48000,
    channels: 1,
    bytesPerMinute: 480_000, // ~480KB/min
    qualityRating: 9,
    browserSupport: { chrome: true, safari: true, firefox: true, edge: true },
    useWhen: "Good network, user has not enabled data saver. Best quality/size ratio for spoken word.",
  },
  {
    id: "opus_medium",
    name: "Opus Standard",
    codec: "opus",
    bitrate: 32,
    sampleRate: 24000,
    channels: 1,
    bytesPerMinute: 240_000, // ~240KB/min
    qualityRating: 7,
    browserSupport: { chrome: true, safari: true, firefox: true, edge: true },
    useWhen: "Default for congested museum WiFi. Excellent for speech at half the size of high.",
  },
  {
    id: "opus_low",
    name: "Opus Low Bandwidth",
    codec: "opus",
    bitrate: 16,
    sampleRate: 16000,
    channels: 1,
    bytesPerMinute: 120_000, // ~120KB/min
    qualityRating: 5,
    browserSupport: { chrome: true, safari: true, firefox: true, edge: true },
    useWhen: "Very poor network, data saver mode. Acceptable for speech, noticeable compression.",
  },
  {
    id: "aac_medium",
    name: "AAC Standard (Safari fallback)",
    codec: "aac",
    bitrate: 48,
    sampleRate: 44100,
    channels: 1,
    bytesPerMinute: 360_000, // ~360KB/min
    qualityRating: 7,
    browserSupport: { chrome: true, safari: true, firefox: false, edge: true },
    useWhen: "Fallback for older Safari versions that don't support Opus well.",
  },
  {
    id: "mp3_legacy",
    name: "MP3 Legacy",
    codec: "mp3",
    bitrate: 64,
    sampleRate: 44100,
    channels: 1,
    bytesPerMinute: 480_000, // ~480KB/min
    qualityRating: 6,
    browserSupport: { chrome: true, safari: true, firefox: true, edge: true },
    useWhen: "Universal fallback. Larger than Opus at same quality but 100% browser support.",
  },
];

// =============================================================================
// CACHE POLICIES
// =============================================================================

export const CACHE_POLICIES: CachePolicy[] = [
  {
    id: "audio_cache",
    name: "Audio Files",
    description: "TTS audio is content-addressed (hash-based URLs). Once generated, audio is immutable.",
    contentType: "audio",
    strategy: "cache_first",
    maxAgeSec: 30 * 24 * 60 * 60, // 30 days
    maxCacheBytes: 200 * 1024 * 1024, // 200 MB
    evictionPolicy: "lru",
    priority: 10, // Highest — this IS the product
    precache: false,
    offlineFallback: null,
  },
  {
    id: "tour_data_cache",
    name: "Tour Data (Stops, Metadata)",
    description: "Tour content changes rarely. SWR keeps it fresh while serving fast.",
    contentType: "tour_data",
    strategy: "stale_while_revalidate",
    maxAgeSec: 7 * 24 * 60 * 60, // 7 days
    maxCacheBytes: 10 * 1024 * 1024, // 10 MB
    evictionPolicy: "lru",
    priority: 8,
    precache: false,
    offlineFallback: "cached_version",
  },
  {
    id: "app_shell_cache",
    name: "App Shell (HTML, JS, CSS)",
    description: "Precached on service worker install for instant load.",
    contentType: "app_shell",
    strategy: "cache_first",
    maxAgeSec: 7 * 24 * 60 * 60, // 7 days (versioned by SW)
    maxCacheBytes: 5 * 1024 * 1024, // 5 MB
    evictionPolicy: "fifo",
    priority: 9,
    precache: true,
    offlineFallback: "offline_page",
  },
  {
    id: "image_cache",
    name: "Artwork Images",
    description: "Artwork images are large but essential for the experience.",
    contentType: "image",
    strategy: "cache_first",
    maxAgeSec: 30 * 24 * 60 * 60, // 30 days
    maxCacheBytes: 50 * 1024 * 1024, // 50 MB
    evictionPolicy: "lru",
    priority: 6,
    precache: false,
    offlineFallback: "placeholder_image",
  },
  {
    id: "api_response_cache",
    name: "API Responses",
    description: "User-specific data (auth, subscription) must be fresh.",
    contentType: "api_response",
    strategy: "network_first",
    maxAgeSec: 60 * 5, // 5 minutes
    maxCacheBytes: 2 * 1024 * 1024, // 2 MB
    evictionPolicy: "lru",
    priority: 4,
    precache: false,
    offlineFallback: "stale_data_with_warning",
  },
  {
    id: "font_cache",
    name: "Web Fonts",
    description: "Fonts are versioned and immutable. Cache aggressively.",
    contentType: "font",
    strategy: "cache_first",
    maxAgeSec: 365 * 24 * 60 * 60, // 1 year
    maxCacheBytes: 2 * 1024 * 1024, // 2 MB
    evictionPolicy: "fifo",
    priority: 7,
    precache: true,
    offlineFallback: null,
  },
];

// =============================================================================
// PREFETCH RULES
// =============================================================================

export const PREFETCH_RULES: PrefetchRule[] = [
  {
    id: "prefetch_next_audio",
    name: "Prefetch Next Stop Audio",
    description: "Start downloading next stop's audio when current stop is halfway through",
    trigger: "stop_change",
    contentType: "next_stop_audio",
    lookAhead: 1,
    maxPrefetchBytes: 2 * 1024 * 1024, // 2 MB
    conditions: [
      { type: "network", operator: "neq", value: "offline" },
      { type: "battery", operator: "gte", value: 15 },
    ],
    respectsDataSaver: true,
  },
  {
    id: "prefetch_all_data_on_wifi",
    name: "Prefetch All Tour Data on WiFi",
    description: "When WiFi is detected, download all tour stop metadata and images",
    trigger: "wifi_detected",
    contentType: "all_stop_data",
    lookAhead: 99, // All stops
    maxPrefetchBytes: 10 * 1024 * 1024, // 10 MB
    conditions: [
      { type: "network", operator: "eq", value: "wifi" },
      { type: "battery", operator: "gte", value: 30 },
      { type: "data_mode", operator: "neq", value: "saver" },
    ],
    respectsDataSaver: true,
  },
  {
    id: "prefetch_images_lookahead",
    name: "Prefetch Next 3 Stop Images",
    description: "Pre-download artwork images for upcoming stops",
    trigger: "idle",
    contentType: "tour_images",
    lookAhead: 3,
    maxPrefetchBytes: 5 * 1024 * 1024, // 5 MB
    conditions: [
      { type: "network", operator: "neq", value: "offline" },
      { type: "battery", operator: "gte", value: 20 },
      { type: "data_mode", operator: "neq", value: "saver" },
    ],
    respectsDataSaver: true,
  },
  {
    id: "prefetch_entire_tour_manual",
    name: "Download Entire Tour (User Triggered)",
    description: "User explicitly downloads full tour for offline use",
    trigger: "manual",
    contentType: "entire_tour",
    lookAhead: 99,
    maxPrefetchBytes: 100 * 1024 * 1024, // 100 MB
    conditions: [
      { type: "cache_space", operator: "gte", value: 150 * 1024 * 1024 },
    ],
    respectsDataSaver: false, // User explicitly chose to download
  },
];

// =============================================================================
// BATTERY POLICIES
// =============================================================================

/**
 * Battery policies — thresholdPct is the UPPER BOUND of the range.
 *   critical: 0–5%
 *   low:      6–15%
 *   normal:   16–49%
 *   full:     50–100%
 */
export const BATTERY_POLICIES: BatteryPolicy[] = [
  {
    level: "critical",
    thresholdPct: 5,
    allowed: ["audio_playback", "cached_content_only"],
    disabled: ["prefetch", "background_sync", "image_preload", "animations", "network_requests", "location"],
    notification: "Critical battery. MuseStream is using cached content only. Plug in to continue your tour.",
    prefetch: "none",
    backgroundSync: false,
    locationTracking: false,
    animationLevel: "none",
  },
  {
    level: "low",
    thresholdPct: 15,
    allowed: ["audio_playback", "essential_network", "analytics_batched"],
    disabled: ["prefetch", "background_sync", "image_preload", "animations"],
    notification: "Battery low. MuseStream will reduce background activity to save power. Audio playback continues normally.",
    prefetch: "none",
    backgroundSync: false,
    locationTracking: false,
    animationLevel: "none",
  },
  {
    level: "normal",
    thresholdPct: 49,
    allowed: ["prefetch_minimal", "background_sync", "animations_reduced", "analytics"],
    disabled: ["image_preload"],
    notification: null,
    prefetch: "minimal",
    backgroundSync: true,
    locationTracking: true,
    animationLevel: "reduced",
  },
  {
    level: "full",
    thresholdPct: 100,
    allowed: ["prefetch", "background_sync", "location", "animations", "image_preload", "analytics"],
    disabled: [],
    notification: null,
    prefetch: "full",
    backgroundSync: true,
    locationTracking: true,
    animationLevel: "full",
  },
];

// =============================================================================
// FUNCTIONS
// =============================================================================

/** Select the best audio compression profile for current conditions */
export function selectAudioProfile(
  networkSpeedKbps: number,
  dataSaverEnabled: boolean,
  batteryLevel: BatteryLevel,
  supportsOpus: boolean,
): AudioCompressionProfile {
  // Critical battery or data saver → lowest quality
  if (batteryLevel === "critical" || (dataSaverEnabled && networkSpeedKbps < 1000)) {
    return supportsOpus
      ? AUDIO_COMPRESSION_PROFILES[2] // opus_low
      : AUDIO_COMPRESSION_PROFILES[4]; // mp3_legacy at low
  }

  // Slow network or data saver → medium
  if (networkSpeedKbps < 2000 || dataSaverEnabled) {
    return supportsOpus
      ? AUDIO_COMPRESSION_PROFILES[1] // opus_medium
      : AUDIO_COMPRESSION_PROFILES[3]; // aac_medium
  }

  // Good conditions → high quality
  return supportsOpus
    ? AUDIO_COMPRESSION_PROFILES[0] // opus_high
    : AUDIO_COMPRESSION_PROFILES[3]; // aac_medium
}

/** Get the battery policy for a given percentage */
export function getBatteryPolicy(batteryPct: number): BatteryPolicy {
  // Policies are sorted ascending by thresholdPct (upper bound).
  // First match where batteryPct <= thresholdPct wins.
  // e.g. battery 12%: critical(5) 12<=5? No, low(15) 12<=15? Yes → low
  const sorted = [...BATTERY_POLICIES].sort((a, b) => a.thresholdPct - b.thresholdPct);
  for (const policy of sorted) {
    if (batteryPct <= policy.thresholdPct) return policy;
  }
  return BATTERY_POLICIES[BATTERY_POLICIES.length - 1]; // full (highest)
}

/** Estimate data usage for a tour */
export function estimateDataUsage(
  totalStops: number,
  avgAudioDurationMin: number,
  audioProfile: AudioCompressionProfile,
  includeImages: boolean,
): DataUsageEstimate {
  const audioBytes = totalStops * avgAudioDurationMin * audioProfile.bytesPerMinute;
  const tourDataBytes = totalStops * 5_000; // ~5KB per stop metadata
  const imageBytes = includeImages ? totalStops * 200_000 : 0; // ~200KB per artwork image (compressed)
  const appShellBytes = 150_000; // ~150KB gzipped app shell

  const totalBytes = audioBytes + tourDataBytes + imageBytes + appShellBytes;

  return {
    tourId: "",
    totalStops,
    audioBytes,
    tourDataBytes,
    imageBytes,
    appShellBytes,
    totalBytes,
    totalMB: Math.round((totalBytes / (1024 * 1024)) * 10) / 10,
  };
}

/** Get prefetch rules that apply given current conditions */
export function getActivePrefetchRules(
  networkType: string,
  batteryPct: number,
  dataMode: DataMode,
  availableCacheBytes: number,
): PrefetchRule[] {
  return PREFETCH_RULES.filter((rule) => {
    if (rule.respectsDataSaver && dataMode === "saver") return false;
    if (dataMode === "offline") return false;

    return rule.conditions.every((cond) => {
      let actual: string | number;
      switch (cond.type) {
        case "network": actual = networkType; break;
        case "battery": actual = batteryPct; break;
        case "data_mode": actual = dataMode; break;
        case "cache_space": actual = availableCacheBytes; break;
        default: return true;
      }

      switch (cond.operator) {
        case "gte": return typeof actual === "number" && actual >= (cond.value as number);
        case "lte": return typeof actual === "number" && actual <= (cond.value as number);
        case "eq": return actual === cond.value;
        case "neq": return actual !== cond.value;
        default: return true;
      }
    });
  });
}

/** Get the cache policy for a content type */
export function getCachePolicy(contentType: CachePolicy["contentType"]): CachePolicy | undefined {
  return CACHE_POLICIES.find((p) => p.contentType === contentType);
}
