/**
 * =============================================================================
 * CONTRACT FEATURE FLAGS — Brand controls, data ownership, export rights
 * + Multi-tenant security boundaries and partner data isolation
 * =============================================================================
 *
 * Every museum contract includes specific rights and controls:
 *
 *   BRAND CONTROLS       Logo placement, color palette, co-branding rules
 *   DATA OWNERSHIP       Who owns visitor data, analytics, content
 *   EXPORT RIGHTS        What data museums can export and in what format
 *   PRIVACY CONTROLS     Data retention, deletion, anonymization rules
 *   CONTENT LICENSING    IP ownership of generated narrations
 *   SECURITY BOUNDARIES  Tenant data isolation enforcement
 *
 * Feature flags are contract-driven: toggled based on signed agreements,
 * not just tier defaults. Enterprise customers may negotiate custom terms.
 *
 * =============================================================================
 */

import type { PartnerTierId } from "../gtm/partnership-tiers";

// =============================================================================
// TYPES — FEATURE FLAGS
// =============================================================================

export type FeatureFlagCategory =
  | "brand_controls"
  | "data_ownership"
  | "export_rights"
  | "privacy"
  | "content_licensing"
  | "integrations"
  | "security";

export interface ContractFeatureFlag {
  id: string;
  name: string;
  description: string;
  category: FeatureFlagCategory;
  /** Default value per tier (true = enabled) */
  tierDefaults: Record<PartnerTierId, boolean>;
  /** Can be negotiated in contract (enterprise custom terms) */
  negotiable: boolean;
  /** Requires legal review before enabling */
  requiresLegalReview: boolean;
  /** Enforcement: hard = system-enforced, soft = advisory/policy */
  enforcement: "hard" | "soft";
}

export const CONTRACT_FEATURES: ContractFeatureFlag[] = [
  // ── Brand Controls ────────────────────────────────────────────────
  {
    id: "custom_logo",
    name: "Custom Logo Placement",
    description: "Museum logo displayed alongside MuseStream branding",
    category: "brand_controls",
    tierDefaults: { explore: false, growth: true, enterprise: true },
    negotiable: false,
    requiresLegalReview: false,
    enforcement: "hard",
  },
  {
    id: "custom_color_palette",
    name: "Custom Color Palette",
    description: "Museum brand colors applied to tour UI",
    category: "brand_controls",
    tierDefaults: { explore: false, growth: true, enterprise: true },
    negotiable: false,
    requiresLegalReview: false,
    enforcement: "hard",
  },
  {
    id: "white_label",
    name: "White Label",
    description: "Complete removal of MuseStream branding, museum-only experience",
    category: "brand_controls",
    tierDefaults: { explore: false, growth: false, enterprise: true },
    negotiable: true,
    requiresLegalReview: true,
    enforcement: "hard",
  },
  {
    id: "custom_domain",
    name: "Custom Domain",
    description: "Tours served from museum's own domain (e.g., tours.themet.org)",
    category: "brand_controls",
    tierDefaults: { explore: false, growth: false, enterprise: true },
    negotiable: true,
    requiresLegalReview: false,
    enforcement: "hard",
  },
  {
    id: "powered_by_badge",
    name: "Powered By Badge Control",
    description: "Museum controls visibility of 'Powered by MuseStream' badge",
    category: "brand_controls",
    tierDefaults: { explore: false, growth: false, enterprise: true },
    negotiable: true,
    requiresLegalReview: true,
    enforcement: "hard",
  },

  // ── Data Ownership ────────────────────────────────────────────────
  {
    id: "visitor_data_ownership",
    name: "Visitor Data Ownership",
    description: "Museum owns visitor engagement data collected during tours",
    category: "data_ownership",
    tierDefaults: { explore: false, growth: true, enterprise: true },
    negotiable: true,
    requiresLegalReview: true,
    enforcement: "soft",
  },
  {
    id: "analytics_data_ownership",
    name: "Analytics Data Ownership",
    description: "Museum owns aggregated analytics data",
    category: "data_ownership",
    tierDefaults: { explore: false, growth: true, enterprise: true },
    negotiable: false,
    requiresLegalReview: false,
    enforcement: "soft",
  },
  {
    id: "content_data_ownership",
    name: "Content Data Co-Ownership",
    description: "Museum co-owns AI-generated content (joint IP)",
    category: "data_ownership",
    tierDefaults: { explore: false, growth: false, enterprise: true },
    negotiable: true,
    requiresLegalReview: true,
    enforcement: "soft",
  },
  {
    id: "visitor_pii_access",
    name: "Visitor PII Access",
    description: "Museum has access to visitor personally identifiable information (with consent)",
    category: "data_ownership",
    tierDefaults: { explore: false, growth: false, enterprise: true },
    negotiable: true,
    requiresLegalReview: true,
    enforcement: "hard",
  },

  // ── Export Rights ──────────────────────────────────────────────────
  {
    id: "export_analytics_csv",
    name: "Export Analytics (CSV)",
    description: "Download engagement analytics as CSV files",
    category: "export_rights",
    tierDefaults: { explore: false, growth: true, enterprise: true },
    negotiable: false,
    requiresLegalReview: false,
    enforcement: "hard",
  },
  {
    id: "export_analytics_api",
    name: "Export Analytics (API)",
    description: "Programmatic access to analytics data via REST API",
    category: "export_rights",
    tierDefaults: { explore: false, growth: false, enterprise: true },
    negotiable: true,
    requiresLegalReview: false,
    enforcement: "hard",
  },
  {
    id: "export_content_bundle",
    name: "Export Content Bundle",
    description: "Export generated narration content (text + audio) for offline use",
    category: "export_rights",
    tierDefaults: { explore: false, growth: false, enterprise: true },
    negotiable: true,
    requiresLegalReview: true,
    enforcement: "hard",
  },
  {
    id: "export_visitor_data",
    name: "Export Visitor Data",
    description: "Export individual visitor engagement records (anonymized or identified)",
    category: "export_rights",
    tierDefaults: { explore: false, growth: false, enterprise: true },
    negotiable: true,
    requiresLegalReview: true,
    enforcement: "hard",
  },
  {
    id: "data_portability",
    name: "Data Portability",
    description: "Full data export in standard format on contract termination",
    category: "export_rights",
    tierDefaults: { explore: false, growth: true, enterprise: true },
    negotiable: false,
    requiresLegalReview: true,
    enforcement: "hard",
  },

  // ── Privacy ───────────────────────────────────────────────────────
  {
    id: "data_retention_custom",
    name: "Custom Data Retention",
    description: "Museum can set custom data retention periods",
    category: "privacy",
    tierDefaults: { explore: false, growth: false, enterprise: true },
    negotiable: true,
    requiresLegalReview: true,
    enforcement: "hard",
  },
  {
    id: "data_deletion_on_demand",
    name: "On-Demand Data Deletion",
    description: "Museum can request deletion of all their data at any time",
    category: "privacy",
    tierDefaults: { explore: true, growth: true, enterprise: true },
    negotiable: false,
    requiresLegalReview: false,
    enforcement: "hard",
  },
  {
    id: "data_residency",
    name: "Data Residency Control",
    description: "Museum specifies geographic region for data storage",
    category: "privacy",
    tierDefaults: { explore: false, growth: false, enterprise: true },
    negotiable: true,
    requiresLegalReview: true,
    enforcement: "hard",
  },
  {
    id: "gdpr_dpa",
    name: "GDPR DPA",
    description: "Custom Data Processing Agreement for GDPR compliance",
    category: "privacy",
    tierDefaults: { explore: false, growth: true, enterprise: true },
    negotiable: false,
    requiresLegalReview: true,
    enforcement: "soft",
  },

  // ── Content Licensing ─────────────────────────────────────────────
  {
    id: "narration_exclusive_license",
    name: "Exclusive Narration License",
    description: "Museum gets exclusive license to generated narrations for their collection",
    category: "content_licensing",
    tierDefaults: { explore: false, growth: false, enterprise: true },
    negotiable: true,
    requiresLegalReview: true,
    enforcement: "soft",
  },
  {
    id: "content_modification_rights",
    name: "Content Modification Rights",
    description: "Museum can modify AI-generated narrations before publishing",
    category: "content_licensing",
    tierDefaults: { explore: false, growth: true, enterprise: true },
    negotiable: false,
    requiresLegalReview: false,
    enforcement: "hard",
  },

  // ── Security ──────────────────────────────────────────────────────
  {
    id: "sso_integration",
    name: "SSO Integration",
    description: "Museum staff authenticate via their own SSO provider (SAML/OIDC)",
    category: "security",
    tierDefaults: { explore: false, growth: false, enterprise: true },
    negotiable: true,
    requiresLegalReview: false,
    enforcement: "hard",
  },
  {
    id: "ip_allowlist",
    name: "IP Allowlisting",
    description: "Restrict admin dashboard access to museum's IP ranges",
    category: "security",
    tierDefaults: { explore: false, growth: false, enterprise: true },
    negotiable: false,
    requiresLegalReview: false,
    enforcement: "hard",
  },
  {
    id: "audit_log_access",
    name: "Audit Log Access",
    description: "Museum can view detailed audit logs of all actions on their data",
    category: "security",
    tierDefaults: { explore: false, growth: true, enterprise: true },
    negotiable: false,
    requiresLegalReview: false,
    enforcement: "hard",
  },
  {
    id: "encryption_at_rest_custom",
    name: "Custom Encryption Keys",
    description: "Museum provides their own encryption keys (BYOK) for data at rest",
    category: "security",
    tierDefaults: { explore: false, growth: false, enterprise: true },
    negotiable: true,
    requiresLegalReview: true,
    enforcement: "hard",
  },
];

// =============================================================================
// TYPES — MULTI-TENANT SECURITY BOUNDARIES
// =============================================================================

export interface TenantSecurityPolicy {
  tenantId: string;
  tier: PartnerTierId;
  /** Isolation level */
  isolation: TenantIsolation;
  /** Data residency */
  dataResidency: DataResidencyConfig;
  /** Encryption config */
  encryption: EncryptionConfig;
  /** Access controls */
  accessControls: AccessControlConfig;
  /** Audit config */
  auditConfig: AuditConfig;
  /** Data retention */
  retentionPolicy: RetentionPolicy;
}

export interface TenantIsolation {
  /** Database isolation strategy */
  dbStrategy: "shared_schema" | "shared_db_separate_schema" | "dedicated_db";
  /** Storage isolation */
  storageStrategy: "shared_bucket_prefixed" | "dedicated_bucket";
  /** Cache isolation */
  cacheStrategy: "shared_with_prefix" | "dedicated_instance";
  /** Search isolation */
  searchStrategy: "shared_index_filtered" | "dedicated_index";
  /** Row-level security enabled */
  rowLevelSecurity: boolean;
  /** Cross-tenant data access impossible at query level */
  queryIsolation: boolean;
}

export interface DataResidencyConfig {
  /** Primary region */
  region: string;
  /** Allowed regions for replication */
  allowedRegions: string[];
  /** Data processing regions */
  processingRegions: string[];
  /** Whether cross-region transfer is allowed */
  crossRegionAllowed: boolean;
}

export interface EncryptionConfig {
  /** Encryption at rest */
  atRest: boolean;
  /** Encryption in transit */
  inTransit: boolean;
  /** Key management */
  keyManagement: "platform_managed" | "byok" | "hsm";
  /** Key rotation period (days) */
  keyRotationDays: number;
}

export interface AccessControlConfig {
  /** SSO provider */
  ssoProvider: "none" | "saml" | "oidc";
  /** MFA required */
  mfaRequired: boolean;
  /** IP allowlist (empty = any IP) */
  ipAllowlist: string[];
  /** Session timeout (minutes) */
  sessionTimeoutMin: number;
  /** Max concurrent sessions per user */
  maxConcurrentSessions: number;
}

export interface AuditConfig {
  /** Audit all data access */
  auditDataAccess: boolean;
  /** Audit admin actions */
  auditAdminActions: boolean;
  /** Audit API calls */
  auditApiCalls: boolean;
  /** Audit log retention (days) */
  retentionDays: number;
  /** Export audit logs to external SIEM */
  siemExportEnabled: boolean;
  /** SIEM webhook endpoint */
  siemEndpoint?: string;
}

export interface RetentionPolicy {
  /** Default data retention (days). -1 = indefinite */
  defaultRetentionDays: number;
  /** Visitor PII retention (days) */
  piiRetentionDays: number;
  /** Analytics retention (days) */
  analyticsRetentionDays: number;
  /** Content retention after contract end (days) */
  postContractRetentionDays: number;
  /** Auto-delete on contract end */
  autoDeleteOnChurn: boolean;
}

// =============================================================================
// DEFAULT SECURITY POLICIES PER TIER
// =============================================================================

export const TIER_SECURITY_POLICIES: Record<PartnerTierId, Omit<TenantSecurityPolicy, "tenantId">> = {
  explore: {
    tier: "explore",
    isolation: {
      dbStrategy: "shared_schema",
      storageStrategy: "shared_bucket_prefixed",
      cacheStrategy: "shared_with_prefix",
      searchStrategy: "shared_index_filtered",
      rowLevelSecurity: true,
      queryIsolation: true,
    },
    dataResidency: {
      region: "us-east-1",
      allowedRegions: ["us-east-1"],
      processingRegions: ["us-east-1"],
      crossRegionAllowed: false,
    },
    encryption: {
      atRest: true,
      inTransit: true,
      keyManagement: "platform_managed",
      keyRotationDays: 365,
    },
    accessControls: {
      ssoProvider: "none",
      mfaRequired: false,
      ipAllowlist: [],
      sessionTimeoutMin: 480,
      maxConcurrentSessions: 3,
    },
    auditConfig: {
      auditDataAccess: false,
      auditAdminActions: true,
      auditApiCalls: false,
      retentionDays: 90,
      siemExportEnabled: false,
    },
    retentionPolicy: {
      defaultRetentionDays: 365,
      piiRetentionDays: 90,
      analyticsRetentionDays: 180,
      postContractRetentionDays: 30,
      autoDeleteOnChurn: true,
    },
  },

  growth: {
    tier: "growth",
    isolation: {
      dbStrategy: "shared_db_separate_schema",
      storageStrategy: "shared_bucket_prefixed",
      cacheStrategy: "shared_with_prefix",
      searchStrategy: "shared_index_filtered",
      rowLevelSecurity: true,
      queryIsolation: true,
    },
    dataResidency: {
      region: "us-east-1",
      allowedRegions: ["us-east-1", "eu-west-1"],
      processingRegions: ["us-east-1", "eu-west-1"],
      crossRegionAllowed: false,
    },
    encryption: {
      atRest: true,
      inTransit: true,
      keyManagement: "platform_managed",
      keyRotationDays: 180,
    },
    accessControls: {
      ssoProvider: "none",
      mfaRequired: true,
      ipAllowlist: [],
      sessionTimeoutMin: 240,
      maxConcurrentSessions: 5,
    },
    auditConfig: {
      auditDataAccess: true,
      auditAdminActions: true,
      auditApiCalls: true,
      retentionDays: 365,
      siemExportEnabled: false,
    },
    retentionPolicy: {
      defaultRetentionDays: 730,
      piiRetentionDays: 365,
      analyticsRetentionDays: 730,
      postContractRetentionDays: 90,
      autoDeleteOnChurn: false,
    },
  },

  enterprise: {
    tier: "enterprise",
    isolation: {
      dbStrategy: "dedicated_db",
      storageStrategy: "dedicated_bucket",
      cacheStrategy: "dedicated_instance",
      searchStrategy: "dedicated_index",
      rowLevelSecurity: true,
      queryIsolation: true,
    },
    dataResidency: {
      region: "us-east-1",
      allowedRegions: ["us-east-1", "eu-west-1", "eu-central-1", "ap-northeast-1"],
      processingRegions: ["us-east-1", "eu-west-1", "eu-central-1"],
      crossRegionAllowed: true,
    },
    encryption: {
      atRest: true,
      inTransit: true,
      keyManagement: "byok",
      keyRotationDays: 90,
    },
    accessControls: {
      ssoProvider: "saml",
      mfaRequired: true,
      ipAllowlist: [],
      sessionTimeoutMin: 120,
      maxConcurrentSessions: 10,
    },
    auditConfig: {
      auditDataAccess: true,
      auditAdminActions: true,
      auditApiCalls: true,
      retentionDays: 2555,
      siemExportEnabled: true,
    },
    retentionPolicy: {
      defaultRetentionDays: -1,
      piiRetentionDays: 730,
      analyticsRetentionDays: -1,
      postContractRetentionDays: 365,
      autoDeleteOnChurn: false,
    },
  },
};

// =============================================================================
// FUNCTIONS
// =============================================================================

/** Check if a feature flag is enabled for a given tenant */
export function isFeatureEnabled(
  featureId: string,
  tier: PartnerTierId,
  contractOverrides?: Record<string, boolean>,
): boolean {
  const feature = CONTRACT_FEATURES.find((f) => f.id === featureId);
  if (!feature) return false;

  // Contract overrides take precedence
  if (contractOverrides && featureId in contractOverrides) {
    return contractOverrides[featureId];
  }

  return feature.tierDefaults[tier];
}

/** Get all enabled features for a tier (with optional contract overrides) */
export function getEnabledFeatures(
  tier: PartnerTierId,
  contractOverrides?: Record<string, boolean>,
): ContractFeatureFlag[] {
  return CONTRACT_FEATURES.filter((f) => isFeatureEnabled(f.id, tier, contractOverrides));
}

/** Get features requiring legal review before enabling */
export function getLegalReviewRequired(
  tier: PartnerTierId,
  requestedFeatures: string[],
): ContractFeatureFlag[] {
  return requestedFeatures
    .map((id) => CONTRACT_FEATURES.find((f) => f.id === id))
    .filter((f): f is ContractFeatureFlag => !!f && f.requiresLegalReview && !f.tierDefaults[tier]);
}

/** Create security policy for a tenant */
export function createSecurityPolicy(
  tenantId: string,
  tier: PartnerTierId,
  customOverrides?: Partial<TenantSecurityPolicy>,
): TenantSecurityPolicy {
  const defaults = TIER_SECURITY_POLICIES[tier];
  return {
    ...defaults,
    tenantId,
    ...customOverrides,
  };
}

/** Validate that a data access request respects tenant boundaries */
export function validateDataAccess(
  requestingTenantId: string,
  targetTenantId: string,
  resource: string,
): { allowed: boolean; reason: string } {
  if (requestingTenantId !== targetTenantId) {
    return {
      allowed: false,
      reason: `Cross-tenant data access denied: tenant ${requestingTenantId} cannot access data of tenant ${targetTenantId}`,
    };
  }
  return { allowed: true, reason: "Same-tenant access" };
}

/** Check data residency compliance for a processing request */
export function checkDataResidency(
  policy: TenantSecurityPolicy,
  processingRegion: string,
): { compliant: boolean; reason: string } {
  if (!policy.dataResidency.processingRegions.includes(processingRegion)) {
    return {
      compliant: false,
      reason: `Region ${processingRegion} not in allowed processing regions: ${policy.dataResidency.processingRegions.join(", ")}`,
    };
  }
  return { compliant: true, reason: "Region allowed" };
}

/** Generate a data export manifest for contract termination */
export function generateExportManifest(
  tenantId: string,
  tier: PartnerTierId,
  contractOverrides?: Record<string, boolean>,
): ExportManifest {
  const canExportContent = isFeatureEnabled("export_content_bundle", tier, contractOverrides);
  const canExportVisitors = isFeatureEnabled("export_visitor_data", tier, contractOverrides);
  const hasPortability = isFeatureEnabled("data_portability", tier, contractOverrides);

  return {
    tenantId,
    generatedAt: new Date().toISOString(),
    datasets: [
      { name: "analytics_aggregated", included: true, format: "csv", estimatedSizeMB: 50 },
      { name: "tour_content", included: canExportContent, format: "json", estimatedSizeMB: 200 },
      { name: "narration_audio", included: canExportContent, format: "mp3", estimatedSizeMB: 5000 },
      { name: "visitor_data", included: canExportVisitors, format: "csv", estimatedSizeMB: 100 },
      { name: "full_data_dump", included: hasPortability, format: "json", estimatedSizeMB: 10000 },
    ],
    retentionAfterExport: TIER_SECURITY_POLICIES[tier].retentionPolicy.postContractRetentionDays,
    autoDeleteAfterRetention: TIER_SECURITY_POLICIES[tier].retentionPolicy.autoDeleteOnChurn,
  };
}

export interface ExportManifest {
  tenantId: string;
  generatedAt: string;
  datasets: ExportDataset[];
  retentionAfterExport: number;
  autoDeleteAfterRetention: boolean;
}

export interface ExportDataset {
  name: string;
  included: boolean;
  format: string;
  estimatedSizeMB: number;
}
