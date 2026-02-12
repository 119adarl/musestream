/**
 * =============================================================================
 * PARTNER SDK TYPES — White-label API & SDK for museums & tourism partners
 * =============================================================================
 *
 * Enables partners (museums, hotels, city passes, travel apps) to embed
 * MuseStream tours in their own products.
 *
 *   TENANTS          Isolated partner environments with branding & config
 *   API KEYS         Scoped, rotatable, rate-limited access credentials
 *   BRANDING         Colors, logos, fonts, copy — fully white-labelable
 *   METERING         Track API calls, tours served, visitors, storage
 *   RATE LIMITS      Per-key, per-tenant, burst + sustained limits
 *   ANALYTICS        Partner dashboard: engagement, revenue, funnel
 *   WEBHOOKS         Event delivery to partner systems
 *
 * =============================================================================
 */

import type { PartnerTierId } from "../gtm/partnership-tiers";

// =============================================================================
// TENANT
// =============================================================================

/** Partner type classification */
export type PartnerType =
  | "museum"           // Museum or gallery
  | "hotel"            // Hotel/resort concierge
  | "city_pass"        // City tourism pass provider
  | "travel_app"       // OTA or travel guide app
  | "tourism_board"    // DMO / tourism authority
  | "education"        // School / university
  | "custom";          // Custom integration

/** Tenant status */
export type TenantStatus =
  | "pending"          // Application received, not yet approved
  | "active"           // Fully operational
  | "suspended"        // Temporarily disabled (billing, policy)
  | "churned";         // Contract ended

/** A partner tenant with full isolation */
export interface Tenant {
  /** Unique tenant ID (e.g., "tn_met_museum") */
  id: string;
  /** Human-readable display name */
  name: string;
  /** Partner type */
  type: PartnerType;
  /** Partnership tier */
  tier: PartnerTierId;
  /** Current status */
  status: TenantStatus;
  /** Branding configuration */
  branding: BrandingConfig;
  /** Which museums this tenant has access to (empty = all) */
  allowedMuseumIds: string[];
  /** Feature gate overrides (beyond tier defaults) */
  featureOverrides: Partial<TenantFeatures>;
  /** Rate limit overrides */
  rateLimitOverrides?: Partial<RateLimitConfig>;
  /** Webhook configuration */
  webhooks: WebhookConfig[];
  /** Contact information */
  contact: {
    email: string;
    name: string;
    company: string;
  };
  /** When tenant was created */
  createdAt: Date;
  /** When tenant was last active */
  lastActiveAt: Date | null;
  /** Custom metadata */
  metadata: Record<string, string>;
}

/** Tenant feature gates */
export interface TenantFeatures {
  /** Can embed tours via iframe/widget */
  embedTours: boolean;
  /** Can use REST API */
  restApi: boolean;
  /** Can access visitor analytics */
  analytics: boolean;
  /** Can customize branding */
  customBranding: boolean;
  /** Can create white-label experience (no MuseStream branding) */
  whiteLabel: boolean;
  /** Can receive webhooks */
  webhooks: boolean;
  /** Can download offline tour bundles */
  offlineBundles: boolean;
  /** Can access TTS premium voices */
  premiumVoices: boolean;
  /** Can create group/guided tours */
  groupTours: boolean;
  /** Max API keys allowed */
  maxApiKeys: number;
  /** Max tours accessible */
  maxTours: number;
  /** Max monthly API calls */
  maxMonthlyApiCalls: number;
  /** Max monthly visitor sessions */
  maxMonthlyVisitors: number;
}

// =============================================================================
// BRANDING
// =============================================================================

/** Full branding configuration for white-label */
export interface BrandingConfig {
  /** Partner logo URL */
  logoUrl?: string;
  /** Partner logo (dark mode variant) */
  logoDarkUrl?: string;
  /** Favicon URL */
  faviconUrl?: string;
  /** Primary brand color (hex) */
  primaryColor: string;
  /** Secondary brand color */
  secondaryColor: string;
  /** Accent color */
  accentColor: string;
  /** Background color */
  backgroundColor: string;
  /** Text color */
  textColor: string;
  /** Font family */
  fontFamily: string;
  /** Display name (shown in UI) */
  displayName: string;
  /** Powered-by line (null = hidden for white-label) */
  poweredByText: string | null;
  /** Custom CSS override (advanced) */
  customCss?: string;
  /** Custom domain (e.g., "tours.metmuseum.org") */
  customDomain?: string;
  /** Welcome message for tour start */
  welcomeMessage?: string;
  /** Footer text */
  footerText?: string;
}

// =============================================================================
// API KEYS
// =============================================================================

/** API key scope */
export type ApiKeyScope =
  | "tours:read"         // Read tour data
  | "tours:embed"        // Embed tours in partner app
  | "visitors:read"      // Read visitor session data
  | "analytics:read"     // Read analytics data
  | "webhooks:manage"    // Manage webhook subscriptions
  | "branding:write"     // Update branding config
  | "admin:full";        // Full access (danger zone)

/** API key status */
export type ApiKeyStatus = "active" | "rotated" | "revoked" | "expired";

/** A partner API key */
export interface ApiKey {
  /** Key ID (public, used in headers: "msk_live_xxxx") */
  keyId: string;
  /** Hashed secret (never stored in plaintext after creation) */
  hashedSecret: string;
  /** Tenant this key belongs to */
  tenantId: string;
  /** Human label */
  label: string;
  /** Scopes granted */
  scopes: ApiKeyScope[];
  /** Status */
  status: ApiKeyStatus;
  /** Rate limit config for this key */
  rateLimit: RateLimitConfig;
  /** Allowed origin domains (CORS) */
  allowedOrigins: string[];
  /** Allowed IP ranges (CIDR notation) */
  allowedIPs: string[];
  /** Expires at (null = no expiry) */
  expiresAt: Date | null;
  /** Created at */
  createdAt: Date;
  /** Last used */
  lastUsedAt: Date | null;
  /** Rotated from (previous key ID, for rotation tracking) */
  rotatedFrom: string | null;
}

/** Rate limit configuration */
export interface RateLimitConfig {
  /** Requests per second (burst) */
  requestsPerSecond: number;
  /** Requests per minute (sustained) */
  requestsPerMinute: number;
  /** Requests per hour */
  requestsPerHour: number;
  /** Requests per day */
  requestsPerDay: number;
}

// =============================================================================
// USAGE METERING
// =============================================================================

/** Metered resource types */
export type MeteredResource =
  | "api_calls"          // Total API requests
  | "tour_serves"        // Tour embed/load events
  | "visitor_sessions"   // Unique visitor sessions
  | "tts_minutes"        // TTS audio minutes generated
  | "storage_mb"         // Offline bundle storage
  | "webhook_deliveries"; // Webhook events sent

/** Usage record for a single resource */
export interface UsageRecord {
  tenantId: string;
  resource: MeteredResource;
  /** Billing period (ISO month: "2026-02") */
  period: string;
  /** Current count */
  count: number;
  /** Included in plan (quota) */
  quota: number;
  /** Overage count (count - quota, min 0) */
  overage: number;
  /** Overage cost per unit (cents) */
  overageUnitCostCents: number;
  /** Last updated */
  updatedAt: Date;
}

/** Aggregated billing summary for a period */
export interface BillingSummary {
  tenantId: string;
  period: string;
  /** Platform fee (from tier) */
  platformFeeCents: number;
  /** Total overage charges */
  overageChargesCents: number;
  /** Revenue share earned */
  revenueShareCents: number;
  /** Net amount due (platform fee + overage - revenue share) */
  netAmountCents: number;
  /** Breakdown by resource */
  resourceBreakdown: UsageRecord[];
}

// =============================================================================
// ANALYTICS
// =============================================================================

/** Time granularity for analytics */
export type AnalyticsGranularity = "hour" | "day" | "week" | "month";

/** A single analytics data point */
export interface AnalyticsDataPoint {
  timestamp: string;
  value: number;
}

/** Analytics metric types */
export type AnalyticsMetricType =
  | "tours_served"
  | "unique_visitors"
  | "tour_completions"
  | "avg_engagement_score"
  | "avg_tour_duration_sec"
  | "api_calls"
  | "error_rate"
  | "visitor_satisfaction"  // NPS or rating
  | "revenue_cents";

/** Partner analytics dashboard data */
export interface PartnerDashboard {
  tenantId: string;
  period: { start: string; end: string };
  granularity: AnalyticsGranularity;
  /** Summary KPIs */
  kpis: {
    totalTours: number;
    uniqueVisitors: number;
    completionRate: number;
    avgEngagement: number;
    avgDurationSec: number;
    totalApiCalls: number;
    errorRate: number;
    npsScore: number | null;
    revenueCents: number;
  };
  /** Time series data */
  timeSeries: Record<AnalyticsMetricType, AnalyticsDataPoint[]>;
  /** Top museums by tours served */
  topMuseums: Array<{ museumId: string; museumName: string; tourCount: number }>;
  /** Top tours by completions */
  topTours: Array<{ tourId: string; tourName: string; completions: number; avgRating: number }>;
  /** Funnel conversion rates */
  funnel: {
    embedLoaded: number;
    tourStarted: number;
    firstStopReached: number;
    tourCompleted: number;
    conversionRate: number;
  };
}

// =============================================================================
// WEBHOOKS
// =============================================================================

/** Webhook event types partners can subscribe to */
export type WebhookEventType =
  | "tour.started"
  | "tour.completed"
  | "tour.abandoned"
  | "visitor.session_start"
  | "visitor.session_end"
  | "usage.quota_warning"    // 80% quota reached
  | "usage.quota_exceeded"
  | "api_key.rotated"
  | "api_key.revoked"
  | "tenant.status_changed";

/** Webhook endpoint configuration */
export interface WebhookConfig {
  /** Webhook ID */
  id: string;
  /** Destination URL */
  url: string;
  /** Events subscribed to */
  events: WebhookEventType[];
  /** Signing secret for HMAC verification */
  signingSecret: string;
  /** Active? */
  active: boolean;
  /** Created at */
  createdAt: Date;
}

/** A webhook delivery attempt */
export interface WebhookDelivery {
  id: string;
  webhookId: string;
  tenantId: string;
  event: WebhookEventType;
  payload: Record<string, unknown>;
  /** HTTP status code of delivery attempt */
  statusCode: number | null;
  /** Whether delivery succeeded */
  success: boolean;
  /** Number of retry attempts */
  attempts: number;
  /** Next retry time (null if no more retries) */
  nextRetryAt: Date | null;
  deliveredAt: Date;
}

// =============================================================================
// SDK EMBED
// =============================================================================

/** Configuration for the embeddable SDK widget */
export interface EmbedConfig {
  /** Tenant ID */
  tenantId: string;
  /** API key ID */
  apiKeyId: string;
  /** Museum ID to show tours for */
  museumId: string;
  /** Container element selector */
  containerId: string;
  /** Tour display mode */
  mode: "full" | "compact" | "inline";
  /** Language */
  language: string;
  /** Auto-start tour on load */
  autoStart: boolean;
  /** Custom branding overrides (applied on top of tenant branding) */
  brandingOverrides?: Partial<BrandingConfig>;
  /** Callback URLs */
  callbacks?: {
    onTourStart?: string;
    onTourComplete?: string;
    onError?: string;
  };
}

/** SDK initialization result */
export interface SDKInitResult {
  success: boolean;
  tenantId: string;
  tenantName: string;
  branding: BrandingConfig;
  availableMuseums: Array<{ id: string; name: string; tourCount: number }>;
  features: TenantFeatures;
  error?: string;
}
