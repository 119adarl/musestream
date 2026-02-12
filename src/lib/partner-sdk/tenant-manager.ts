/**
 * =============================================================================
 * TENANT MANAGER — Tenant CRUD, isolation, branding & feature gates
 * =============================================================================
 *
 * Every partner gets a fully isolated tenant with:
 *   • Scoped data (only their museums, their visitors, their analytics)
 *   • Branding config (colors, logos, fonts, copy, custom domain)
 *   • Feature gates (tier-based defaults with per-tenant overrides)
 *   • Rate limit config (tier-based defaults with per-tenant overrides)
 *
 * =============================================================================
 */

import type {
  Tenant,
  TenantStatus,
  TenantFeatures,
  BrandingConfig,
  RateLimitConfig,
  PartnerType,
} from "./sdk-types";
import type { PartnerTierId } from "../gtm/partnership-tiers";

// =============================================================================
// DEFAULT FEATURE GATES PER TIER
// =============================================================================

export const TIER_FEATURE_DEFAULTS: Record<PartnerTierId, TenantFeatures> = {
  explore: {
    embedTours: true,
    restApi: false,
    analytics: false,
    customBranding: false,
    whiteLabel: false,
    webhooks: false,
    offlineBundles: false,
    premiumVoices: false,
    groupTours: false,
    maxApiKeys: 1,
    maxTours: 3,
    maxMonthlyApiCalls: 1_000,
    maxMonthlyVisitors: 500,
  },
  growth: {
    embedTours: true,
    restApi: true,
    analytics: true,
    customBranding: true,
    whiteLabel: false,
    webhooks: true,
    offlineBundles: true,
    premiumVoices: true,
    groupTours: true,
    maxApiKeys: 5,
    maxTours: 25,
    maxMonthlyApiCalls: 50_000,
    maxMonthlyVisitors: 10_000,
  },
  enterprise: {
    embedTours: true,
    restApi: true,
    analytics: true,
    customBranding: true,
    whiteLabel: true,
    webhooks: true,
    offlineBundles: true,
    premiumVoices: true,
    groupTours: true,
    maxApiKeys: 25,
    maxTours: -1, // Unlimited
    maxMonthlyApiCalls: -1,
    maxMonthlyVisitors: -1,
  },
};

// =============================================================================
// DEFAULT RATE LIMITS PER TIER
// =============================================================================

export const TIER_RATE_LIMIT_DEFAULTS: Record<PartnerTierId, RateLimitConfig> = {
  explore: {
    requestsPerSecond: 2,
    requestsPerMinute: 30,
    requestsPerHour: 500,
    requestsPerDay: 1_000,
  },
  growth: {
    requestsPerSecond: 10,
    requestsPerMinute: 200,
    requestsPerHour: 5_000,
    requestsPerDay: 50_000,
  },
  enterprise: {
    requestsPerSecond: 50,
    requestsPerMinute: 1_000,
    requestsPerHour: 30_000,
    requestsPerDay: 500_000,
  },
};

// =============================================================================
// DEFAULT BRANDING
// =============================================================================

export const DEFAULT_BRANDING: BrandingConfig = {
  primaryColor: "#2563EB",
  secondaryColor: "#1E40AF",
  accentColor: "#F59E0B",
  backgroundColor: "#FFFFFF",
  textColor: "#1F2937",
  fontFamily: "'Inter', system-ui, sans-serif",
  displayName: "MuseStream",
  poweredByText: "Powered by MuseStream",
};

// =============================================================================
// TENANT FACTORY
// =============================================================================

export interface CreateTenantInput {
  name: string;
  type: PartnerType;
  tier: PartnerTierId;
  contact: { email: string; name: string; company: string };
  allowedMuseumIds?: string[];
  branding?: Partial<BrandingConfig>;
  featureOverrides?: Partial<TenantFeatures>;
  rateLimitOverrides?: Partial<RateLimitConfig>;
  metadata?: Record<string, string>;
}

/** Generate a unique tenant ID from the company name */
export function generateTenantId(companyName: string): string {
  const slug = companyName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_|_$/g, "")
    .slice(0, 32);
  const suffix = Math.random().toString(36).slice(2, 8);
  return `tn_${slug}_${suffix}`;
}

/** Create a new tenant with tier-appropriate defaults */
export function createTenant(input: CreateTenantInput): Tenant {
  const id = generateTenantId(input.contact.company);
  const tierDefaults = TIER_FEATURE_DEFAULTS[input.tier];
  const isWhiteLabel = tierDefaults.whiteLabel || input.featureOverrides?.whiteLabel;

  const branding: BrandingConfig = {
    ...DEFAULT_BRANDING,
    displayName: input.name,
    poweredByText: isWhiteLabel ? null : "Powered by MuseStream",
    ...(input.branding || {}),
  };

  return {
    id,
    name: input.name,
    type: input.type,
    tier: input.tier,
    status: "pending",
    branding,
    allowedMuseumIds: input.allowedMuseumIds || [],
    featureOverrides: input.featureOverrides || {},
    rateLimitOverrides: input.rateLimitOverrides,
    webhooks: [],
    contact: input.contact,
    createdAt: new Date(),
    lastActiveAt: null,
    metadata: input.metadata || {},
  };
}

// =============================================================================
// FEATURE RESOLUTION
// =============================================================================

/** Resolve effective features for a tenant (tier defaults + overrides) */
export function resolveFeatures(tenant: Tenant): TenantFeatures {
  const tierDefaults = TIER_FEATURE_DEFAULTS[tenant.tier];
  return {
    ...tierDefaults,
    ...removeUndefined(tenant.featureOverrides),
  };
}

/** Check if a specific feature is enabled for a tenant */
export function hasFeature(
  tenant: Tenant,
  feature: keyof TenantFeatures,
): boolean {
  const features = resolveFeatures(tenant);
  const value = features[feature];
  if (typeof value === "boolean") return value;
  if (typeof value === "number") return value !== 0;
  return false;
}

/** Get numeric limit for a tenant (returns -1 for unlimited) */
export function getLimit(
  tenant: Tenant,
  limit: "maxApiKeys" | "maxTours" | "maxMonthlyApiCalls" | "maxMonthlyVisitors",
): number {
  const features = resolveFeatures(tenant);
  return features[limit];
}

// =============================================================================
// RATE LIMIT RESOLUTION
// =============================================================================

/** Resolve effective rate limits for a tenant */
export function resolveRateLimits(tenant: Tenant): RateLimitConfig {
  const tierDefaults = TIER_RATE_LIMIT_DEFAULTS[tenant.tier];
  return {
    ...tierDefaults,
    ...(tenant.rateLimitOverrides ? removeUndefined(tenant.rateLimitOverrides) : {}),
  };
}

// =============================================================================
// BRANDING RESOLUTION
// =============================================================================

/** Resolve effective branding (tenant config with embed overrides) */
export function resolveBranding(
  tenant: Tenant,
  overrides?: Partial<BrandingConfig>,
): BrandingConfig {
  return {
    ...tenant.branding,
    ...(overrides ? removeUndefined(overrides) : {}),
  };
}

// =============================================================================
// TENANT STATUS MANAGEMENT
// =============================================================================

/** Activate a pending tenant */
export function activateTenant(tenant: Tenant): Tenant {
  if (tenant.status !== "pending") {
    throw new Error(`Cannot activate tenant in '${tenant.status}' status`);
  }
  return { ...tenant, status: "active" as TenantStatus, lastActiveAt: new Date() };
}

/** Suspend a tenant */
export function suspendTenant(
  tenant: Tenant,
  reason: string,
): Tenant {
  if (tenant.status !== "active") {
    throw new Error(`Cannot suspend tenant in '${tenant.status}' status`);
  }
  return {
    ...tenant,
    status: "suspended" as TenantStatus,
    metadata: { ...tenant.metadata, suspendReason: reason },
  };
}

/** Re-activate a suspended tenant */
export function reactivateTenant(tenant: Tenant): Tenant {
  if (tenant.status !== "suspended") {
    throw new Error(`Cannot reactivate tenant in '${tenant.status}' status`);
  }
  return {
    ...tenant,
    status: "active" as TenantStatus,
    lastActiveAt: new Date(),
    metadata: { ...tenant.metadata, suspendReason: "" },
  };
}

/** Upgrade or downgrade a tenant's tier */
export function changeTier(tenant: Tenant, newTier: PartnerTierId): Tenant {
  const isWhiteLabel =
    TIER_FEATURE_DEFAULTS[newTier].whiteLabel ||
    tenant.featureOverrides.whiteLabel;

  return {
    ...tenant,
    tier: newTier,
    branding: {
      ...tenant.branding,
      poweredByText: isWhiteLabel ? null : "Powered by MuseStream",
    },
  };
}

// =============================================================================
// TENANT ISOLATION VALIDATION
// =============================================================================

/** Validate a tenant can access a specific museum */
export function canAccessMuseum(tenant: Tenant, museumId: string): boolean {
  // Empty allowedMuseumIds = no restriction (enterprise feature)
  if (tenant.allowedMuseumIds.length === 0) return true;
  return tenant.allowedMuseumIds.includes(museumId);
}

/** Validate a tenant is operational (not suspended/churned) */
export function isTenantOperational(tenant: Tenant): boolean {
  return tenant.status === "active";
}

/** Get all validation errors for a tenant config */
export function validateTenantConfig(tenant: Tenant): string[] {
  const errors: string[] = [];

  if (!tenant.id || !tenant.id.startsWith("tn_")) {
    errors.push("Tenant ID must start with 'tn_'");
  }
  if (!tenant.name || tenant.name.trim().length === 0) {
    errors.push("Tenant name is required");
  }
  if (!tenant.contact.email || !tenant.contact.email.includes("@")) {
    errors.push("Valid contact email is required");
  }
  if (!tenant.branding.primaryColor.match(/^#[0-9A-Fa-f]{6}$/)) {
    errors.push("Primary color must be a valid hex color");
  }

  const features = resolveFeatures(tenant);
  if (features.whiteLabel && tenant.tier !== "enterprise") {
    if (!tenant.featureOverrides.whiteLabel) {
      errors.push("White-label requires Enterprise tier or explicit override");
    }
  }

  return errors;
}

// =============================================================================
// HELPERS
// =============================================================================

/** Remove undefined keys from an object (so spread doesn't override with undefined) */
function removeUndefined<T extends Record<string, unknown>>(obj: Partial<T>): Partial<T> {
  const result: Partial<T> = {};
  for (const key of Object.keys(obj) as Array<keyof T>) {
    if (obj[key] !== undefined) {
      (result as Record<string, unknown>)[key as string] = obj[key];
    }
  }
  return result;
}
