/**
 * =============================================================================
 * TTS PROVIDER HEALTH CHECK — Startup probing + runtime tracking
 * =============================================================================
 *
 * At app startup (or on first TTS request), probes each provider with a
 * short 5-word sample. Providers that fail the probe are skipped for
 * subsequent requests until the next health check cycle.
 *
 * Health status is stored in-memory and exposed via a status endpoint.
 */

import type { Language } from "../i18n/languages";

export type ProviderName = "elevenlabs" | "huggingface" | "edge";

export interface ProviderHealthStatus {
  provider: ProviderName;
  healthy: boolean;
  lastChecked: number;
  lastError?: string;
  latencyMs?: number;
}

const HEALTH_SAMPLE_TEXT = "Welcome to the museum tour.";
const HEALTH_CHECK_INTERVAL_MS = 5 * 60 * 1000; // Re-check every 5 minutes

const healthStore = new Map<ProviderName, ProviderHealthStatus>();

let initialCheckDone = false;
let initialCheckPromise: Promise<void> | null = null;

function markHealthy(provider: ProviderName, latencyMs: number): void {
  healthStore.set(provider, {
    provider,
    healthy: true,
    lastChecked: Date.now(),
    latencyMs,
  });
}

function markUnhealthy(provider: ProviderName, error: string): void {
  healthStore.set(provider, {
    provider,
    healthy: false,
    lastChecked: Date.now(),
    lastError: error,
  });
}

async function probeElevenLabs(): Promise<boolean> {
  try {
    const { elevenlabsProvider } = await import("./elevenlabs-provider");
    if (!elevenlabsProvider.isAvailable()) return false;
    const start = Date.now();
    const result = await elevenlabsProvider.synthesize({
      text: HEALTH_SAMPLE_TEXT,
      language: "en" as Language,
    });
    if (result.success && result.audio) {
      markHealthy("elevenlabs", Date.now() - start);
      return true;
    }
    markUnhealthy("elevenlabs", result.error || "No audio returned");
    return false;
  } catch (err) {
    markUnhealthy("elevenlabs", err instanceof Error ? err.message : String(err));
    return false;
  }
}

async function probeHuggingFace(): Promise<boolean> {
  try {
    const { huggingFaceProvider } = await import("./huggingface-provider");
    if (!huggingFaceProvider.isAvailable()) return false;
    const start = Date.now();
    const result = await huggingFaceProvider.synthesizeSSML(
      HEALTH_SAMPLE_TEXT,
      "hf_warm",
      { isSSML: false, format: "wav" },
    );
    if (result.audioBase64) {
      markHealthy("huggingface", Date.now() - start);
      return true;
    }
    markUnhealthy("huggingface", "No audio returned");
    return false;
  } catch (err) {
    markUnhealthy("huggingface", err instanceof Error ? err.message : String(err));
    return false;
  }
}

async function probeEdgeTTS(): Promise<boolean> {
  try {
    const { synthesizeWithEdge, isEdgeTTSAvailable } = await import("./edge-provider");
    if (!isEdgeTTSAvailable()) {
      markUnhealthy("edge", "Not server-side environment");
      return false;
    }
    const start = Date.now();
    const result = await synthesizeWithEdge(HEALTH_SAMPLE_TEXT, "en" as Language);
    if (result.audioBuffer && result.audioBuffer.length > 0) {
      markHealthy("edge", Date.now() - start);
      return true;
    }
    markUnhealthy("edge", "Empty audio buffer");
    return false;
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    markUnhealthy("edge", msg);
    // Edge TTS should never fail — attempt raw HTTP fallback probe
    try {
      const { synthesizeEdgeRawHTTP } = await import("./edge-raw-fallback");
      const start = Date.now();
      const rawResult = await synthesizeEdgeRawHTTP(HEALTH_SAMPLE_TEXT, "en" as Language);
      if (rawResult && rawResult.length > 0) {
        markHealthy("edge", Date.now() - start);
        console.warn("[TTS Health] Edge TTS module failed but raw HTTP fallback works");
        return true;
      }
    } catch {
      // Both failed
    }
    markUnhealthy("edge", `Module and HTTP fallback both failed: ${msg}`);
    return false;
  }
}

/**
 * Run health checks against all TTS providers.
 * Called at startup and periodically.
 */
export async function runProviderHealthChecks(): Promise<Map<ProviderName, ProviderHealthStatus>> {
  console.log("[TTS Health] Running provider health checks...");

  const checks = await Promise.allSettled([
    probeElevenLabs(),
    probeHuggingFace(),
    probeEdgeTTS(),
  ]);

  const providers: ProviderName[] = ["elevenlabs", "huggingface", "edge"];
  for (let i = 0; i < providers.length; i++) {
    const result = checks[i];
    const status = healthStore.get(providers[i]);
    const symbol = status?.healthy ? "✓" : "✗";
    const detail = status?.healthy
      ? `${status.latencyMs}ms`
      : status?.lastError || "unknown error";
    console.log(`[TTS Health]   ${symbol} ${providers[i]}: ${detail}`);
  }

  initialCheckDone = true;
  return new Map(healthStore);
}

/**
 * Ensure the initial health check has been run.
 * Safe to call multiple times — only runs once.
 */
export async function ensureHealthChecked(): Promise<void> {
  if (initialCheckDone) return;
  if (!initialCheckPromise) {
    initialCheckPromise = runProviderHealthChecks().then(() => {});
  }
  await initialCheckPromise;
}

/**
 * Check if a provider is currently healthy.
 * If the health check hasn't run yet, the provider is assumed healthy.
 */
export function isProviderHealthy(provider: ProviderName): boolean {
  const status = healthStore.get(provider);
  if (!status) return true; // Not checked yet — assume healthy
  // Re-check if stale
  if (Date.now() - status.lastChecked > HEALTH_CHECK_INTERVAL_MS) return true;
  return status.healthy;
}

/**
 * Get health status for all providers.
 */
export function getAllProviderHealth(): ProviderHealthStatus[] {
  const providers: ProviderName[] = ["elevenlabs", "huggingface", "edge"];
  return providers.map(p => healthStore.get(p) || {
    provider: p,
    healthy: true, // Unknown = assume healthy
    lastChecked: 0,
  });
}

/**
 * Whether any TTS provider is healthy.
 */
export function isAnyProviderHealthy(): boolean {
  if (!initialCheckDone) return true; // Not checked yet
  return getAllProviderHealth().some(s => s.healthy);
}

/**
 * Get a summary string for logging/API responses.
 */
export function getHealthSummary(): {
  allHealthy: boolean;
  healthyProviders: ProviderName[];
  unhealthyProviders: { provider: ProviderName; error?: string }[];
  lastChecked: number;
} {
  const all = getAllProviderHealth();
  const healthy = all.filter(s => s.healthy).map(s => s.provider);
  const unhealthy = all
    .filter(s => !s.healthy)
    .map(s => ({ provider: s.provider, error: s.lastError }));
  const lastChecked = Math.max(...all.map(s => s.lastChecked), 0);
  return {
    allHealthy: unhealthy.length === 0,
    healthyProviders: healthy,
    unhealthyProviders: unhealthy,
    lastChecked,
  };
}
