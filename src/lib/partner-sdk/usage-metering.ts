/**
 * =============================================================================
 * USAGE METERING — Track, enforce, and bill partner API usage
 * =============================================================================
 *
 * Tracks 6 metered resources per tenant per billing period:
 *   • API calls
 *   • Tour serves (embed/load events)
 *   • Visitor sessions
 *   • TTS minutes
 *   • Storage (offline bundles)
 *   • Webhook deliveries
 *
 * Quota enforcement:
 *   - Hard limits block requests when quota exceeded
 *   - Soft limits allow overage with per-unit charges
 *   - Warning threshold at 80% triggers webhook notification
 *
 * =============================================================================
 */

import type {
  MeteredResource,
  UsageRecord,
  BillingSummary,
  Tenant,
  TenantFeatures,
} from "./sdk-types";
import { resolveFeatures } from "./tenant-manager";

// =============================================================================
// QUOTA DEFINITIONS
// =============================================================================

/** Enforcement mode for a resource */
export type EnforcementMode = "hard" | "soft" | "unlimited";

/** Quota definition for a resource */
export interface QuotaDefinition {
  resource: MeteredResource;
  /** Enforcement mode */
  enforcement: EnforcementMode;
  /** Overage cost per unit in cents (only for soft enforcement) */
  overageUnitCostCents: number;
  /** Warning threshold (0-1, e.g. 0.8 = 80%) */
  warningThreshold: number;
}

/** Quota config per resource */
export const QUOTA_DEFINITIONS: Record<MeteredResource, QuotaDefinition> = {
  api_calls: {
    resource: "api_calls",
    enforcement: "soft",
    overageUnitCostCents: 0.1, // $0.001/call overage
    warningThreshold: 0.8,
  },
  tour_serves: {
    resource: "tour_serves",
    enforcement: "soft",
    overageUnitCostCents: 5, // $0.05/tour
    warningThreshold: 0.8,
  },
  visitor_sessions: {
    resource: "visitor_sessions",
    enforcement: "soft",
    overageUnitCostCents: 2, // $0.02/session
    warningThreshold: 0.8,
  },
  tts_minutes: {
    resource: "tts_minutes",
    enforcement: "soft",
    overageUnitCostCents: 10, // $0.10/minute
    warningThreshold: 0.8,
  },
  storage_mb: {
    resource: "storage_mb",
    enforcement: "hard",
    overageUnitCostCents: 0,
    warningThreshold: 0.9,
  },
  webhook_deliveries: {
    resource: "webhook_deliveries",
    enforcement: "unlimited",
    overageUnitCostCents: 0,
    warningThreshold: 1.0, // never warn
  },
};

// =============================================================================
// QUOTA RESOLUTION
// =============================================================================

/** Resource-to-feature mapping for quota resolution */
const RESOURCE_QUOTA_MAP: Record<MeteredResource, keyof TenantFeatures | null> = {
  api_calls: "maxMonthlyApiCalls",
  tour_serves: "maxTours",
  visitor_sessions: "maxMonthlyVisitors",
  tts_minutes: null,      // derived from tier (minutes per tour * tours)
  storage_mb: null,        // fixed per tier
  webhook_deliveries: null, // unlimited
};

/** Fixed quotas not derived from features */
const FIXED_QUOTAS: Record<string, Record<MeteredResource, number>> = {
  explore: { api_calls: 1_000, tour_serves: 3, visitor_sessions: 500, tts_minutes: 30, storage_mb: 100, webhook_deliveries: -1 },
  growth: { api_calls: 50_000, tour_serves: 25, visitor_sessions: 10_000, tts_minutes: 500, storage_mb: 5_000, webhook_deliveries: -1 },
  enterprise: { api_calls: -1, tour_serves: -1, visitor_sessions: -1, tts_minutes: -1, storage_mb: 50_000, webhook_deliveries: -1 },
};

/** Resolve the quota for a specific resource for a tenant */
export function resolveQuota(tenant: Tenant, resource: MeteredResource): number {
  // Check feature-level overrides first
  const featureKey = RESOURCE_QUOTA_MAP[resource];
  if (featureKey) {
    const features = resolveFeatures(tenant);
    const featureValue = features[featureKey];
    if (typeof featureValue === "number") return featureValue;
  }

  // Fall back to fixed tier quotas
  const tierQuotas = FIXED_QUOTAS[tenant.tier];
  return tierQuotas?.[resource] ?? 0;
}

// =============================================================================
// USAGE TRACKING
// =============================================================================

/** Get the current billing period (ISO month string) */
export function getCurrentPeriod(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

/** Create a fresh usage record for a resource */
export function createUsageRecord(
  tenant: Tenant,
  resource: MeteredResource,
  period?: string,
): UsageRecord {
  const quota = resolveQuota(tenant, resource);
  const def = QUOTA_DEFINITIONS[resource];

  return {
    tenantId: tenant.id,
    resource,
    period: period || getCurrentPeriod(),
    count: 0,
    quota: quota === -1 ? Infinity : quota,
    overage: 0,
    overageUnitCostCents: def.overageUnitCostCents,
    updatedAt: new Date(),
  };
}

/** Increment usage and check quota */
export interface IncrementResult {
  record: UsageRecord;
  /** Whether the increment was allowed */
  allowed: boolean;
  /** Whether the warning threshold was crossed */
  warningTriggered: boolean;
  /** Whether the quota was exceeded */
  quotaExceeded: boolean;
  /** Block reason (null if allowed) */
  blockReason: string | null;
}

/** Increment usage for a resource */
export function incrementUsage(
  record: UsageRecord,
  amount: number = 1,
): IncrementResult {
  const def = QUOTA_DEFINITIONS[record.resource];
  const isUnlimited = record.quota === Infinity || def.enforcement === "unlimited";

  // Check if increment would exceed hard limit
  if (def.enforcement === "hard" && !isUnlimited) {
    if (record.count + amount > record.quota) {
      return {
        record,
        allowed: false,
        warningTriggered: false,
        quotaExceeded: true,
        blockReason: `${record.resource} quota exceeded (${record.count}/${record.quota})`,
      };
    }
  }

  // Apply increment
  const newCount = record.count + amount;
  const overage = isUnlimited ? 0 : Math.max(0, newCount - record.quota);

  const updatedRecord: UsageRecord = {
    ...record,
    count: newCount,
    overage,
    updatedAt: new Date(),
  };

  // Check warning threshold
  const usageRatio = isUnlimited ? 0 : newCount / record.quota;
  const warningTriggered = !isUnlimited && usageRatio >= def.warningThreshold && (record.count / record.quota) < def.warningThreshold;
  const quotaExceeded = !isUnlimited && newCount > record.quota;

  return {
    record: updatedRecord,
    allowed: true,
    warningTriggered,
    quotaExceeded,
    blockReason: null,
  };
}

// =============================================================================
// BILLING AGGREGATION
// =============================================================================

/** Compute billing summary for a tenant's usage records */
export function computeBillingSummary(
  tenantId: string,
  period: string,
  records: UsageRecord[],
  platformFeeCents: number,
  revenueShareCents: number,
): BillingSummary {
  const periodRecords = records.filter(
    (r) => r.tenantId === tenantId && r.period === period,
  );

  const overageChargesCents = periodRecords.reduce((sum, r) => {
    return sum + r.overage * r.overageUnitCostCents;
  }, 0);

  return {
    tenantId,
    period,
    platformFeeCents,
    overageChargesCents: Math.round(overageChargesCents),
    revenueShareCents,
    netAmountCents: platformFeeCents + Math.round(overageChargesCents) - revenueShareCents,
    resourceBreakdown: periodRecords,
  };
}

// =============================================================================
// USAGE ANALYTICS HELPERS
// =============================================================================

/** Get usage percentage for a resource */
export function getUsagePercent(record: UsageRecord): number {
  if (record.quota === Infinity) return 0;
  if (record.quota === 0) return record.count > 0 ? 100 : 0;
  return Math.round((record.count / record.quota) * 100);
}

/** Get human-readable usage status */
export type UsageStatus = "ok" | "warning" | "exceeded" | "blocked";

export function getUsageStatus(record: UsageRecord): UsageStatus {
  const def = QUOTA_DEFINITIONS[record.resource];
  if (def.enforcement === "unlimited" || record.quota === Infinity) return "ok";

  const ratio = record.count / record.quota;
  if (ratio > 1 && def.enforcement === "hard") return "blocked";
  if (ratio > 1) return "exceeded";
  if (ratio >= def.warningThreshold) return "warning";
  return "ok";
}

/** Get all resources at or above warning threshold */
export function getResourceAlerts(records: UsageRecord[]): Array<{
  resource: MeteredResource;
  status: UsageStatus;
  usagePercent: number;
  count: number;
  quota: number;
}> {
  return records
    .filter((r) => {
      const status = getUsageStatus(r);
      return status !== "ok";
    })
    .map((r) => ({
      resource: r.resource,
      status: getUsageStatus(r),
      usagePercent: getUsagePercent(r),
      count: r.count,
      quota: r.quota === Infinity ? -1 : r.quota,
    }));
}

/** Estimate end-of-month usage based on current trajectory */
export function estimateMonthEndUsage(
  record: UsageRecord,
  currentDayOfMonth: number,
  daysInMonth: number,
): number {
  if (currentDayOfMonth === 0) return 0;
  const dailyRate = record.count / currentDayOfMonth;
  return Math.round(dailyRate * daysInMonth);
}

/** Estimate overage cost for end-of-month */
export function estimateOverageCost(
  record: UsageRecord,
  currentDayOfMonth: number,
  daysInMonth: number,
): number {
  if (record.quota === Infinity) return 0;
  const projected = estimateMonthEndUsage(record, currentDayOfMonth, daysInMonth);
  const projectedOverage = Math.max(0, projected - record.quota);
  return Math.round(projectedOverage * record.overageUnitCostCents);
}
