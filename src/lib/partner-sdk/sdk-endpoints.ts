/**
 * =============================================================================
 * SDK ENDPOINTS — REST API surface for partner integrations
 * =============================================================================
 *
 * Defines the complete API surface that partners use to:
 *   • Initialize SDK & embed tours
 *   • Create & manage visitor sessions
 *   • Query tour catalogs
 *   • Manage webhooks
 *   • Receive real-time events
 *
 * Also includes the webhook delivery system for pushing events to partners.
 *
 * =============================================================================
 */

import type {
  ApiKey,
  BrandingConfig,
  EmbedConfig,
  SDKInitResult,
  Tenant,
  TenantFeatures,
  WebhookConfig,
  WebhookDelivery,
  WebhookEventType,
} from "./sdk-types";
import {
  resolveFeatures,
  resolveBranding,
  canAccessMuseum,
  isTenantOperational,
} from "./tenant-manager";
import { hasScope, validateApiKey, type KeyValidationResult } from "./api-keys";

// =============================================================================
// API ENDPOINT DEFINITIONS
// =============================================================================

export type HttpMethod = "GET" | "POST" | "PUT" | "DELETE" | "PATCH";

/** API endpoint definition */
export interface ApiEndpoint {
  /** Route path (Express-style) */
  path: string;
  method: HttpMethod;
  /** Required scope */
  requiredScope: import("./sdk-types").ApiKeyScope;
  /** Description */
  description: string;
  /** Rate limit weight (1 = standard, 5 = expensive) */
  rateLimitWeight: number;
}

/** Complete API surface */
export const API_ENDPOINTS: ApiEndpoint[] = [
  // ─── SDK Initialization ────────────────────────────────────────
  {
    path: "/v1/sdk/init",
    method: "POST",
    requiredScope: "tours:embed",
    description: "Initialize SDK with tenant config and branding",
    rateLimitWeight: 1,
  },

  // ─── Tours ─────────────────────────────────────────────────────
  {
    path: "/v1/tours",
    method: "GET",
    requiredScope: "tours:read",
    description: "List available tours for tenant's museums",
    rateLimitWeight: 1,
  },
  {
    path: "/v1/tours/:tourId",
    method: "GET",
    requiredScope: "tours:read",
    description: "Get a specific tour with full content",
    rateLimitWeight: 2,
  },
  {
    path: "/v1/tours/:tourId/embed",
    method: "POST",
    requiredScope: "tours:embed",
    description: "Generate an embeddable tour widget",
    rateLimitWeight: 3,
  },
  {
    path: "/v1/tours/:tourId/audio/:stopIndex",
    method: "GET",
    requiredScope: "tours:read",
    description: "Stream audio for a specific tour stop",
    rateLimitWeight: 5,
  },

  // ─── Museums ───────────────────────────────────────────────────
  {
    path: "/v1/museums",
    method: "GET",
    requiredScope: "tours:read",
    description: "List museums accessible to this tenant",
    rateLimitWeight: 1,
  },
  {
    path: "/v1/museums/:museumId",
    method: "GET",
    requiredScope: "tours:read",
    description: "Get museum details with tour catalog",
    rateLimitWeight: 1,
  },

  // ─── Visitor Sessions ──────────────────────────────────────────
  {
    path: "/v1/sessions",
    method: "POST",
    requiredScope: "tours:embed",
    description: "Create a new visitor session",
    rateLimitWeight: 1,
  },
  {
    path: "/v1/sessions/:sessionId",
    method: "GET",
    requiredScope: "visitors:read",
    description: "Get visitor session details",
    rateLimitWeight: 1,
  },
  {
    path: "/v1/sessions/:sessionId/events",
    method: "POST",
    requiredScope: "tours:embed",
    description: "Record a visitor event (tour progress, rating, etc.)",
    rateLimitWeight: 1,
  },

  // ─── Analytics ─────────────────────────────────────────────────
  {
    path: "/v1/analytics/dashboard",
    method: "GET",
    requiredScope: "analytics:read",
    description: "Get partner analytics dashboard",
    rateLimitWeight: 3,
  },
  {
    path: "/v1/analytics/usage",
    method: "GET",
    requiredScope: "analytics:read",
    description: "Get current usage and quota status",
    rateLimitWeight: 1,
  },
  {
    path: "/v1/analytics/funnel",
    method: "GET",
    requiredScope: "analytics:read",
    description: "Get funnel conversion data",
    rateLimitWeight: 2,
  },

  // ─── Webhooks ──────────────────────────────────────────────────
  {
    path: "/v1/webhooks",
    method: "GET",
    requiredScope: "webhooks:manage",
    description: "List webhook subscriptions",
    rateLimitWeight: 1,
  },
  {
    path: "/v1/webhooks",
    method: "POST",
    requiredScope: "webhooks:manage",
    description: "Create a webhook subscription",
    rateLimitWeight: 1,
  },
  {
    path: "/v1/webhooks/:webhookId",
    method: "DELETE",
    requiredScope: "webhooks:manage",
    description: "Delete a webhook subscription",
    rateLimitWeight: 1,
  },
  {
    path: "/v1/webhooks/:webhookId/test",
    method: "POST",
    requiredScope: "webhooks:manage",
    description: "Send a test event to a webhook",
    rateLimitWeight: 2,
  },

  // ─── Branding ──────────────────────────────────────────────────
  {
    path: "/v1/branding",
    method: "GET",
    requiredScope: "tours:read",
    description: "Get current branding configuration",
    rateLimitWeight: 1,
  },
  {
    path: "/v1/branding",
    method: "PUT",
    requiredScope: "branding:write",
    description: "Update branding configuration",
    rateLimitWeight: 1,
  },
];

// =============================================================================
// REQUEST / RESPONSE TYPES
// =============================================================================

/** Standard API error response */
export interface ApiErrorResponse {
  error: {
    code: string;
    message: string;
    details?: Record<string, unknown>;
  };
  requestId: string;
}

/** Standard API success response */
export interface ApiSuccessResponse<T> {
  data: T;
  meta: {
    requestId: string;
    /** Rate limit info */
    rateLimit: {
      remaining: number;
      resetAt: string;
    };
  };
}

// =============================================================================
// SDK INIT HANDLER
// =============================================================================

/** Process an SDK init request */
export function handleSDKInit(
  tenant: Tenant,
  embedConfig: Partial<EmbedConfig>,
  availableMuseums: Array<{ id: string; name: string; tourCount: number }>,
): SDKInitResult {
  if (!isTenantOperational(tenant)) {
    return {
      success: false,
      tenantId: tenant.id,
      tenantName: tenant.name,
      branding: tenant.branding,
      availableMuseums: [],
      features: resolveFeatures(tenant),
      error: `Tenant is ${tenant.status}. Contact support.`,
    };
  }

  const branding = resolveBranding(tenant, embedConfig.brandingOverrides);
  const features = resolveFeatures(tenant);

  // Filter museums by tenant access
  const accessibleMuseums = availableMuseums.filter((m) =>
    canAccessMuseum(tenant, m.id),
  );

  return {
    success: true,
    tenantId: tenant.id,
    tenantName: tenant.name,
    branding,
    availableMuseums: accessibleMuseums,
    features,
  };
}

// =============================================================================
// VISITOR SESSION MANAGEMENT
// =============================================================================

export interface VisitorSession {
  sessionId: string;
  tenantId: string;
  visitorId: string;
  museumId: string;
  tourId?: string;
  startedAt: string;
  endedAt: string | null;
  events: SessionEvent[];
  metadata: Record<string, unknown>;
}

export interface SessionEvent {
  type: string;
  timestamp: string;
  data: Record<string, unknown>;
}

/** Create a new visitor session */
export function createVisitorSession(
  tenant: Tenant,
  visitorId: string,
  museumId: string,
): VisitorSession | ApiErrorResponse {
  if (!isTenantOperational(tenant)) {
    return {
      error: { code: "TENANT_INACTIVE", message: `Tenant is ${tenant.status}` },
      requestId: generateRequestId(),
    };
  }

  if (!canAccessMuseum(tenant, museumId)) {
    return {
      error: {
        code: "MUSEUM_ACCESS_DENIED",
        message: `Tenant does not have access to museum ${museumId}`,
      },
      requestId: generateRequestId(),
    };
  }

  return {
    sessionId: `sess_${generateRandomString(16)}`,
    tenantId: tenant.id,
    visitorId,
    museumId,
    startedAt: new Date().toISOString(),
    endedAt: null,
    events: [],
    metadata: {},
  };
}

/** Record an event on a session */
export function recordSessionEvent(
  session: VisitorSession,
  event: SessionEvent,
): VisitorSession {
  return {
    ...session,
    events: [...session.events, event],
  };
}

/** End a visitor session */
export function endVisitorSession(session: VisitorSession): VisitorSession {
  return {
    ...session,
    endedAt: new Date().toISOString(),
  };
}

// =============================================================================
// WEBHOOK MANAGEMENT
// =============================================================================

/** Available webhook events */
export const WEBHOOK_EVENTS: WebhookEventType[] = [
  "tour.started",
  "tour.completed",
  "tour.abandoned",
  "visitor.session_start",
  "visitor.session_end",
  "usage.quota_warning",
  "usage.quota_exceeded",
  "api_key.rotated",
  "api_key.revoked",
  "tenant.status_changed",
];

/** Create a webhook subscription */
export function createWebhookSubscription(
  tenant: Tenant,
  url: string,
  events: WebhookEventType[],
): WebhookConfig {
  // Validate events
  const invalidEvents = events.filter((e) => !WEBHOOK_EVENTS.includes(e));
  if (invalidEvents.length > 0) {
    throw new Error(`Invalid webhook events: ${invalidEvents.join(", ")}`);
  }

  const signingSecret = `whsec_${generateRandomString(32)}`;

  return {
    id: `wh_${generateRandomString(12)}`,
    url,
    events,
    signingSecret,
    active: true,
    createdAt: new Date(),
  };
}

/** Compute HMAC signature for a webhook payload */
export function computeWebhookSignature(
  payload: string,
  secret: string,
): string {
  // Simplified HMAC (in production, use crypto.createHmac)
  let hash = 0;
  const combined = `${secret}:${payload}`;
  for (let i = 0; i < combined.length; i++) {
    hash = ((hash << 5) - hash + combined.charCodeAt(i)) | 0;
  }
  return `sha256=${Math.abs(hash).toString(16).padStart(16, "0")}`;
}

/** Build a webhook delivery record */
export function buildWebhookDelivery(
  webhook: WebhookConfig,
  tenantId: string,
  event: WebhookEventType,
  payload: Record<string, unknown>,
): WebhookDelivery {
  return {
    id: `whd_${generateRandomString(16)}`,
    webhookId: webhook.id,
    tenantId,
    event,
    payload: {
      id: `evt_${generateRandomString(16)}`,
      type: event,
      tenantId,
      timestamp: new Date().toISOString(),
      data: payload,
    },
    statusCode: null,
    success: false,
    attempts: 0,
    nextRetryAt: null,
    deliveredAt: new Date(),
  };
}

/** Simulate webhook delivery (in production, this is an HTTP POST) */
export function simulateWebhookDelivery(
  delivery: WebhookDelivery,
  statusCode: number,
): WebhookDelivery {
  const success = statusCode >= 200 && statusCode < 300;
  const attempts = delivery.attempts + 1;

  return {
    ...delivery,
    statusCode,
    success,
    attempts,
    nextRetryAt:
      !success && attempts < 5
        ? new Date(Date.now() + Math.pow(2, attempts) * 60_000) // Exponential backoff
        : null,
  };
}

/** Get all webhooks for a tenant that subscribe to a specific event */
export function getWebhooksForEvent(
  webhooks: WebhookConfig[],
  event: WebhookEventType,
): WebhookConfig[] {
  return webhooks.filter((wh) => wh.active && wh.events.includes(event));
}

// =============================================================================
// MIDDLEWARE: REQUEST AUTHENTICATION
// =============================================================================

export interface AuthenticatedRequest {
  tenant: Tenant;
  apiKey: ApiKey;
  requestId: string;
}

/** Authenticate an incoming API request */
export function authenticateRequest(
  keyId: string,
  secret: string,
  apiKey: ApiKey,
  tenant: Tenant,
  options?: {
    requestOrigin?: string;
    requestIP?: string;
    requiredScopes?: import("./sdk-types").ApiKeyScope[];
  },
): AuthenticatedRequest | ApiErrorResponse {
  // Validate key
  const validation = validateApiKey(apiKey, secret, options);
  if (!validation.valid) {
    return {
      error: {
        code: validation.errorCode || "UNAUTHORIZED",
        message: validation.error || "Authentication failed",
      },
      requestId: generateRequestId(),
    };
  }

  // Validate tenant
  if (!isTenantOperational(tenant)) {
    return {
      error: {
        code: "TENANT_INACTIVE",
        message: `Tenant is ${tenant.status}. Contact support to resolve.`,
      },
      requestId: generateRequestId(),
    };
  }

  // Validate key belongs to tenant
  if (apiKey.tenantId !== tenant.id) {
    return {
      error: { code: "UNAUTHORIZED", message: "API key does not belong to this tenant" },
      requestId: generateRequestId(),
    };
  }

  return {
    tenant,
    apiKey,
    requestId: generateRequestId(),
  };
}

/** Check if authenticated request is an error */
export function isApiError(
  result: AuthenticatedRequest | ApiErrorResponse,
): result is ApiErrorResponse {
  return "error" in result;
}

// =============================================================================
// SDK EMBED SNIPPET GENERATOR
// =============================================================================

/** Generate the JavaScript embed snippet for a partner */
export function generateEmbedSnippet(
  tenantId: string,
  apiKeyId: string,
  museumId: string,
  options?: {
    containerId?: string;
    mode?: "full" | "compact" | "inline";
    language?: string;
    autoStart?: boolean;
    customDomain?: string;
  },
): string {
  const domain = options?.customDomain || "sdk.musestream.app";
  const containerId = options?.containerId || "musestream-tour";
  const mode = options?.mode || "full";
  const language = options?.language || "en";
  const autoStart = options?.autoStart ?? false;

  return `<!-- MuseStream Tour Embed -->
<div id="${containerId}"></div>
<script src="https://${domain}/v1/sdk.js"></script>
<script>
  MuseStream.init({
    tenantId: "${tenantId}",
    apiKey: "${apiKeyId}",
    museumId: "${museumId}",
    containerId: "${containerId}",
    mode: "${mode}",
    language: "${language}",
    autoStart: ${autoStart},
  });
</script>`;
}

// =============================================================================
// HELPERS
// =============================================================================

function generateRandomString(length: number): string {
  const chars = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
  let result = "";
  for (let i = 0; i < length; i++) {
    result += chars[Math.floor(Math.random() * chars.length)];
  }
  return result;
}

function generateRequestId(): string {
  return `req_${generateRandomString(20)}`;
}
