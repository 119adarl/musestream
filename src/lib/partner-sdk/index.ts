/**
 * =============================================================================
 * PARTNER SDK — White-label API package for museums & tourism partners
 * =============================================================================
 *
 * Public API surface:
 *
 *   TYPES           All type definitions for tenant, API keys, metering, etc.
 *   TENANT          Tenant CRUD, feature resolution, branding, isolation
 *   API KEYS        Key generation, validation, rotation, scoping
 *   METERING        Usage tracking, quota enforcement, billing aggregation
 *   ANALYTICS       Partner dashboard data, time series, funnel
 *   ENDPOINTS       REST API definitions, session management, webhooks
 *
 * =============================================================================
 */

// ─── Types ───────────────────────────────────────────────────────────────────
export type {
  PartnerType,
  TenantStatus,
  Tenant,
  TenantFeatures,
  BrandingConfig,
  ApiKeyScope,
  ApiKeyStatus,
  ApiKey,
  RateLimitConfig,
  MeteredResource,
  UsageRecord,
  BillingSummary,
  AnalyticsGranularity,
  AnalyticsDataPoint,
  AnalyticsMetricType,
  PartnerDashboard,
  WebhookEventType,
  WebhookConfig,
  WebhookDelivery,
  EmbedConfig,
  SDKInitResult,
} from "./sdk-types";

// ─── Tenant Management ──────────────────────────────────────────────────────
export {
  TIER_FEATURE_DEFAULTS,
  TIER_RATE_LIMIT_DEFAULTS,
  DEFAULT_BRANDING,
  createTenant,
  generateTenantId,
  resolveFeatures,
  hasFeature,
  getLimit,
  resolveRateLimits,
  resolveBranding,
  activateTenant,
  suspendTenant,
  reactivateTenant,
  changeTier,
  canAccessMuseum,
  isTenantOperational,
  validateTenantConfig,
} from "./tenant-manager";
export type { CreateTenantInput } from "./tenant-manager";

// ─── API Keys ────────────────────────────────────────────────────────────────
export {
  generateKeyId,
  generateSecret,
  hashSecret,
  verifySecret,
  ALL_SCOPES,
  SCOPE_PRESETS,
  hasScope,
  hasAllScopes,
  createApiKey,
  validateApiKey,
  rotateApiKey,
  revokeApiKey,
  checkRateLimit,
} from "./api-keys";
export type {
  KeyEnvironment,
  CreateApiKeyInput,
  CreateApiKeyResult,
  KeyValidationResult,
  RotateKeyResult,
  RateLimitWindow,
  RateLimitResult,
} from "./api-keys";

// ─── Usage Metering ─────────────────────────────────────────────────────────
export {
  QUOTA_DEFINITIONS,
  resolveQuota,
  getCurrentPeriod,
  createUsageRecord,
  incrementUsage,
  computeBillingSummary,
  getUsagePercent,
  getUsageStatus,
  getResourceAlerts,
  estimateMonthEndUsage,
  estimateOverageCost,
} from "./usage-metering";
export type {
  EnforcementMode,
  QuotaDefinition,
  IncrementResult,
  UsageStatus,
} from "./usage-metering";

// ─── Partner Analytics ──────────────────────────────────────────────────────
export {
  buildPartnerDashboard,
  formatDashboardReport,
} from "./partner-analytics";
export type { PartnerEvent } from "./partner-analytics";

// ─── SDK Endpoints ──────────────────────────────────────────────────────────
export {
  API_ENDPOINTS,
  handleSDKInit,
  createVisitorSession,
  recordSessionEvent,
  endVisitorSession,
  WEBHOOK_EVENTS,
  createWebhookSubscription,
  computeWebhookSignature,
  buildWebhookDelivery,
  simulateWebhookDelivery,
  getWebhooksForEvent,
  authenticateRequest,
  isApiError,
  generateEmbedSnippet,
} from "./sdk-endpoints";
export type {
  HttpMethod,
  ApiEndpoint,
  ApiErrorResponse,
  ApiSuccessResponse,
  VisitorSession,
  SessionEvent,
  AuthenticatedRequest,
} from "./sdk-endpoints";
