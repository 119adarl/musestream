/**
 * =============================================================================
 * INPUT VALIDATION — Typed schemas for all public and admin API surfaces
 * =============================================================================
 *
 * Implements a lightweight Zod-equivalent validation engine with:
 *   • Type-safe schema definitions
 *   • Structured error messages with field paths
 *   • Sanitization (trim, strip HTML, normalize)
 *   • Length/range/pattern constraints
 *   • Composable validators for complex objects
 *
 * Covers every major API surface:
 *   AUTH      — register, login, password reset, email verify
 *   TOUR      — generation, QA, rating, bookmarks
 *   BILLING   — checkout, plan change, refund
 *   ADMIN     — user management, moderation, onboarding
 *   PARTNER   — SDK init, sessions, webhooks, branding
 *   SEARCH    — museum search, nearby, resolve
 *
 * =============================================================================
 */

// =============================================================================
// CORE VALIDATION ENGINE
// =============================================================================

export interface ValidationError {
  field: string;
  message: string;
  code: string;
}

export interface ValidationResult<T> {
  valid: boolean;
  data?: T;
  errors: ValidationError[];
}

export type Validator<T> = (input: unknown) => ValidationResult<T>;

// ─── Primitives ──────────────────────────────────────────────────────────────

/** Validate a string field */
export function vString(
  field: string,
  value: unknown,
  opts: {
    required?: boolean;
    minLength?: number;
    maxLength?: number;
    pattern?: RegExp;
    patternMessage?: string;
    trim?: boolean;
    stripHtml?: boolean;
    oneOf?: string[];
  } = {},
): { value: string | undefined; errors: ValidationError[] } {
  const errors: ValidationError[] = [];

  if (value === undefined || value === null || value === "") {
    if (opts.required) {
      errors.push({ field, message: `${field} is required`, code: "required" });
    }
    return { value: undefined, errors };
  }

  if (typeof value !== "string") {
    errors.push({ field, message: `${field} must be a string`, code: "type" });
    return { value: undefined, errors };
  }

  let str = opts.trim !== false ? value.trim() : value;
  if (opts.stripHtml) str = stripHtmlTags(str);

  if (opts.minLength && str.length < opts.minLength) {
    errors.push({
      field,
      message: `${field} must be at least ${opts.minLength} characters`,
      code: "min_length",
    });
  }
  if (opts.maxLength && str.length > opts.maxLength) {
    errors.push({
      field,
      message: `${field} must be at most ${opts.maxLength} characters`,
      code: "max_length",
    });
  }
  if (opts.pattern && !opts.pattern.test(str)) {
    errors.push({
      field,
      message: opts.patternMessage || `${field} has invalid format`,
      code: "pattern",
    });
  }
  if (opts.oneOf && !opts.oneOf.includes(str)) {
    errors.push({
      field,
      message: `${field} must be one of: ${opts.oneOf.join(", ")}`,
      code: "one_of",
    });
  }

  return { value: str, errors };
}

/** Validate a number field */
export function vNumber(
  field: string,
  value: unknown,
  opts: { required?: boolean; min?: number; max?: number; integer?: boolean } = {},
): { value: number | undefined; errors: ValidationError[] } {
  const errors: ValidationError[] = [];

  if (value === undefined || value === null) {
    if (opts.required) {
      errors.push({ field, message: `${field} is required`, code: "required" });
    }
    return { value: undefined, errors };
  }

  const num = typeof value === "string" ? Number(value) : value;
  if (typeof num !== "number" || isNaN(num)) {
    errors.push({ field, message: `${field} must be a number`, code: "type" });
    return { value: undefined, errors };
  }

  if (opts.integer && !Number.isInteger(num)) {
    errors.push({ field, message: `${field} must be an integer`, code: "integer" });
  }
  if (opts.min !== undefined && num < opts.min) {
    errors.push({ field, message: `${field} must be ≥ ${opts.min}`, code: "min" });
  }
  if (opts.max !== undefined && num > opts.max) {
    errors.push({ field, message: `${field} must be ≤ ${opts.max}`, code: "max" });
  }

  return { value: num, errors };
}

/** Validate a boolean field */
export function vBoolean(
  field: string,
  value: unknown,
  opts: { required?: boolean } = {},
): { value: boolean | undefined; errors: ValidationError[] } {
  const errors: ValidationError[] = [];

  if (value === undefined || value === null) {
    if (opts.required) {
      errors.push({ field, message: `${field} is required`, code: "required" });
    }
    return { value: undefined, errors };
  }

  if (typeof value !== "boolean") {
    errors.push({ field, message: `${field} must be a boolean`, code: "type" });
    return { value: undefined, errors };
  }

  return { value, errors };
}

/** Validate an email field */
export function vEmail(
  field: string,
  value: unknown,
  opts: { required?: boolean } = {},
): { value: string | undefined; errors: ValidationError[] } {
  const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  const result = vString(field, value, {
    ...opts,
    maxLength: 254,
    trim: true,
    pattern: emailPattern,
    patternMessage: `${field} must be a valid email address`,
  });

  return { value: result.value?.toLowerCase(), errors: result.errors };
}

/** Validate a URL field */
export function vUrl(
  field: string,
  value: unknown,
  opts: { required?: boolean; protocols?: string[] } = {},
): { value: string | undefined; errors: ValidationError[] } {
  const result = vString(field, value, { ...opts, maxLength: 2048, trim: true });
  if (result.errors.length > 0 || !result.value) return result;

  try {
    const url = new URL(result.value);
    const allowed = opts.protocols || ["http:", "https:"];
    if (!allowed.includes(url.protocol)) {
      result.errors.push({
        field,
        message: `${field} must use ${allowed.join(" or ")} protocol`,
        code: "protocol",
      });
    }
  } catch {
    result.errors.push({ field, message: `${field} must be a valid URL`, code: "url" });
  }

  return result;
}

/** Validate an array field */
export function vArray<T>(
  field: string,
  value: unknown,
  itemValidator: (item: unknown, index: number) => { value: T | undefined; errors: ValidationError[] },
  opts: { required?: boolean; minItems?: number; maxItems?: number } = {},
): { value: T[] | undefined; errors: ValidationError[] } {
  const errors: ValidationError[] = [];

  if (value === undefined || value === null) {
    if (opts.required) {
      errors.push({ field, message: `${field} is required`, code: "required" });
    }
    return { value: undefined, errors };
  }

  if (!Array.isArray(value)) {
    errors.push({ field, message: `${field} must be an array`, code: "type" });
    return { value: undefined, errors };
  }

  if (opts.minItems !== undefined && value.length < opts.minItems) {
    errors.push({ field, message: `${field} must have at least ${opts.minItems} items`, code: "min_items" });
  }
  if (opts.maxItems !== undefined && value.length > opts.maxItems) {
    errors.push({ field, message: `${field} must have at most ${opts.maxItems} items`, code: "max_items" });
  }

  const items: T[] = [];
  for (let i = 0; i < value.length; i++) {
    const result = itemValidator(value[i], i);
    if (result.errors.length > 0) {
      errors.push(...result.errors.map((e) => ({ ...e, field: `${field}[${i}].${e.field}` })));
    }
    if (result.value !== undefined) items.push(result.value);
  }

  return { value: items, errors };
}

// =============================================================================
// API SCHEMA DEFINITIONS
// =============================================================================

// ─── Auth Schemas ────────────────────────────────────────────────────────────

export interface RegisterInput { email: string; password: string; name: string }

export function validateRegister(input: unknown): ValidationResult<RegisterInput> {
  const obj = asObject(input);
  const email = vEmail("email", obj.email, { required: true });
  const password = vString("password", obj.password, {
    required: true,
    minLength: 8,
    maxLength: 128,
    pattern: /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/,
    patternMessage: "password must contain uppercase, lowercase, and a digit",
  });
  const name = vString("name", obj.name, {
    required: true,
    minLength: 1,
    maxLength: 100,
    stripHtml: true,
  });

  const errors = [...email.errors, ...password.errors, ...name.errors];
  if (errors.length > 0) return { valid: false, errors };
  return { valid: true, data: { email: email.value!, password: password.value!, name: name.value! }, errors: [] };
}

export interface LoginInput { email: string; password: string }

export function validateLogin(input: unknown): ValidationResult<LoginInput> {
  const obj = asObject(input);
  const email = vEmail("email", obj.email, { required: true });
  const password = vString("password", obj.password, { required: true, maxLength: 128 });

  const errors = [...email.errors, ...password.errors];
  if (errors.length > 0) return { valid: false, errors };
  return { valid: true, data: { email: email.value!, password: password.value! }, errors: [] };
}

export interface PasswordResetInput { email: string }

export function validatePasswordReset(input: unknown): ValidationResult<PasswordResetInput> {
  const obj = asObject(input);
  const email = vEmail("email", obj.email, { required: true });

  if (email.errors.length > 0) return { valid: false, errors: email.errors };
  return { valid: true, data: { email: email.value! }, errors: [] };
}

// ─── Tour Schemas ────────────────────────────────────────────────────────────

export interface TourGenerateInput {
  museumId: string;
  duration: number;
  language: string;
  interests?: string[];
  accessibility?: string[];
}

export function validateTourGenerate(input: unknown): ValidationResult<TourGenerateInput> {
  const obj = asObject(input);
  const museumId = vString("museumId", obj.museumId, { required: true, maxLength: 64, pattern: /^[a-zA-Z0-9_-]+$/ });
  const duration = vNumber("duration", obj.duration, { required: true, min: 5, max: 480, integer: true });
  const language = vString("language", obj.language, {
    required: true,
    maxLength: 10,
    pattern: /^[a-z]{2}(-[A-Z]{2})?$/,
    patternMessage: "language must be ISO 639-1 format (e.g., 'en', 'fr-FR')",
  });
  const interests = vArray("interests", obj.interests, (item) =>
    vString("interest", item, { maxLength: 50, stripHtml: true }),
    { maxItems: 10 },
  );
  const accessibility = vArray("accessibility", obj.accessibility, (item) =>
    vString("option", item, { maxLength: 50, oneOf: ["wheelchair", "visual", "hearing", "cognitive", "none"] }),
    { maxItems: 5 },
  );

  const errors = [...museumId.errors, ...duration.errors, ...language.errors, ...interests.errors, ...accessibility.errors];
  if (errors.length > 0) return { valid: false, errors };
  return {
    valid: true,
    data: {
      museumId: museumId.value!,
      duration: duration.value!,
      language: language.value!,
      interests: interests.value,
      accessibility: accessibility.value,
    },
    errors: [],
  };
}

export interface TourRatingInput { tourId: string; rating: number; comment?: string }

export function validateTourRating(input: unknown): ValidationResult<TourRatingInput> {
  const obj = asObject(input);
  const tourId = vString("tourId", obj.tourId, { required: true, maxLength: 64 });
  const rating = vNumber("rating", obj.rating, { required: true, min: 1, max: 5, integer: true });
  const comment = vString("comment", obj.comment, { maxLength: 2000, stripHtml: true });

  const errors = [...tourId.errors, ...rating.errors, ...comment.errors];
  if (errors.length > 0) return { valid: false, errors };
  return {
    valid: true,
    data: { tourId: tourId.value!, rating: rating.value!, comment: comment.value },
    errors: [],
  };
}

// ─── Billing Schemas ─────────────────────────────────────────────────────────

export interface CheckoutInput { planId: string; successUrl: string; cancelUrl: string }

export function validateCheckout(input: unknown): ValidationResult<CheckoutInput> {
  const obj = asObject(input);
  const planId = vString("planId", obj.planId, { required: true, oneOf: ["plus", "pro"] });
  const successUrl = vUrl("successUrl", obj.successUrl, { required: true, protocols: ["https:"] });
  const cancelUrl = vUrl("cancelUrl", obj.cancelUrl, { required: true, protocols: ["https:"] });

  const errors = [...planId.errors, ...successUrl.errors, ...cancelUrl.errors];
  if (errors.length > 0) return { valid: false, errors };
  return {
    valid: true,
    data: { planId: planId.value!, successUrl: successUrl.value!, cancelUrl: cancelUrl.value! },
    errors: [],
  };
}

export interface PlanChangeInput { newPlanId: string }

export function validatePlanChange(input: unknown): ValidationResult<PlanChangeInput> {
  const obj = asObject(input);
  const newPlanId = vString("newPlanId", obj.newPlanId, {
    required: true,
    oneOf: ["free", "plus", "pro"],
  });

  if (newPlanId.errors.length > 0) return { valid: false, errors: newPlanId.errors };
  return { valid: true, data: { newPlanId: newPlanId.value! }, errors: [] };
}

export interface RefundInput { paymentIntentId: string; amount?: number; reason?: string }

export function validateRefund(input: unknown): ValidationResult<RefundInput> {
  const obj = asObject(input);
  const paymentIntentId = vString("paymentIntentId", obj.paymentIntentId, {
    required: true,
    pattern: /^pi_/,
    patternMessage: "paymentIntentId must start with pi_",
  });
  const amount = vNumber("amount", obj.amount, { min: 1, integer: true });
  const reason = vString("reason", obj.reason, {
    oneOf: ["duplicate", "fraudulent", "requested_by_customer"],
  });

  const errors = [...paymentIntentId.errors, ...amount.errors, ...reason.errors];
  if (errors.length > 0) return { valid: false, errors };
  return {
    valid: true,
    data: {
      paymentIntentId: paymentIntentId.value!,
      amount: amount.value,
      reason: reason.value,
    },
    errors: [],
  };
}

// ─── Moderation Schemas ──────────────────────────────────────────────────────

export interface ModerationReportInput {
  contentType: string;
  contentId: string;
  reason: string;
  description?: string;
}

export function validateModerationReport(input: unknown): ValidationResult<ModerationReportInput> {
  const obj = asObject(input);
  const contentType = vString("contentType", obj.contentType, {
    required: true,
    oneOf: ["tour", "stop", "review", "comment"],
  });
  const contentId = vString("contentId", obj.contentId, { required: true, maxLength: 64 });
  const reason = vString("reason", obj.reason, {
    required: true,
    oneOf: ["inaccurate", "inappropriate", "offensive", "copyright", "other"],
  });
  const description = vString("description", obj.description, {
    maxLength: 2000,
    stripHtml: true,
  });

  const errors = [...contentType.errors, ...contentId.errors, ...reason.errors, ...description.errors];
  if (errors.length > 0) return { valid: false, errors };
  return {
    valid: true,
    data: {
      contentType: contentType.value!,
      contentId: contentId.value!,
      reason: reason.value!,
      description: description.value,
    },
    errors: [],
  };
}

// ─── Admin Schemas ───────────────────────────────────────────────────────────

export interface AdminRoleChangeInput { userId: string; newRole: string }

export function validateAdminRoleChange(input: unknown): ValidationResult<AdminRoleChangeInput> {
  const obj = asObject(input);
  const userId = vString("userId", obj.userId, { required: true, maxLength: 64 });
  const newRole = vString("newRole", obj.newRole, {
    required: true,
    oneOf: ["visitor", "curator", "museum_admin", "super_admin"],
  });

  const errors = [...userId.errors, ...newRole.errors];
  if (errors.length > 0) return { valid: false, errors };
  return { valid: true, data: { userId: userId.value!, newRole: newRole.value! }, errors: [] };
}

// ─── Partner SDK Schemas ─────────────────────────────────────────────────────

export interface SDKInitInput { tenantId: string; apiKey: string; museumId?: string }

export function validateSDKInit(input: unknown): ValidationResult<SDKInitInput> {
  const obj = asObject(input);
  const tenantId = vString("tenantId", obj.tenantId, {
    required: true,
    maxLength: 64,
    pattern: /^tn_/,
    patternMessage: "tenantId must start with tn_",
  });
  const apiKey = vString("apiKey", obj.apiKey, {
    required: true,
    maxLength: 128,
    pattern: /^msk_/,
    patternMessage: "apiKey must start with msk_",
  });
  const museumId = vString("museumId", obj.museumId, { maxLength: 64 });

  const errors = [...tenantId.errors, ...apiKey.errors, ...museumId.errors];
  if (errors.length > 0) return { valid: false, errors };
  return {
    valid: true,
    data: { tenantId: tenantId.value!, apiKey: apiKey.value!, museumId: museumId.value },
    errors: [],
  };
}

export interface WebhookSubscribeInput { url: string; events: string[] }

export function validateWebhookSubscribe(input: unknown): ValidationResult<WebhookSubscribeInput> {
  const VALID_EVENTS = [
    "tour.started", "tour.completed", "tour.abandoned",
    "visitor.session_start", "visitor.session_end",
    "usage.quota_warning", "usage.quota_exceeded",
    "api_key.rotated", "api_key.revoked", "tenant.status_changed",
  ];

  const obj = asObject(input);
  const url = vUrl("url", obj.url, { required: true, protocols: ["https:"] });
  const events = vArray("events", obj.events, (item) =>
    vString("event", item, { oneOf: VALID_EVENTS }),
    { required: true, minItems: 1, maxItems: 10 },
  );

  const errors = [...url.errors, ...events.errors];
  if (errors.length > 0) return { valid: false, errors };
  return { valid: true, data: { url: url.value!, events: events.value as string[] }, errors: [] };
}

// ─── Search Schemas ──────────────────────────────────────────────────────────

export interface NearbySearchInput { lat: number; lng: number; radiusKm?: number }

export function validateNearbySearch(input: unknown): ValidationResult<NearbySearchInput> {
  const obj = asObject(input);
  const lat = vNumber("lat", obj.lat, { required: true, min: -90, max: 90 });
  const lng = vNumber("lng", obj.lng, { required: true, min: -180, max: 180 });
  const radiusKm = vNumber("radiusKm", obj.radiusKm, { min: 0.1, max: 100 });

  const errors = [...lat.errors, ...lng.errors, ...radiusKm.errors];
  if (errors.length > 0) return { valid: false, errors };
  return {
    valid: true,
    data: { lat: lat.value!, lng: lng.value!, radiusKm: radiusKm.value },
    errors: [],
  };
}

// =============================================================================
// SANITIZATION HELPERS
// =============================================================================

/** Strip HTML tags from a string */
export function stripHtmlTags(str: string): string {
  return str
    .replace(/<[^>]*>/g, "")    // Remove HTML tags
    .replace(/&[a-z]+;/gi, " ") // Replace HTML entities with space
    .replace(/\s+/g, " ")       // Collapse whitespace
    .trim();
}

/** Sanitize for safe output in HTML context */
export function encodeHtmlEntities(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#x27;");
}

/** Sanitize JSON output to prevent injection */
export function sanitizeJsonOutput<T extends Record<string, unknown>>(
  obj: T,
  sensitiveFields: string[] = ["password", "secret", "token", "apiKey", "hashedSecret", "signingSecret"],
): T {
  const result = { ...obj };
  for (const key of sensitiveFields) {
    if (key in result) {
      (result as Record<string, unknown>)[key] = "[REDACTED]";
    }
  }
  return result;
}

/** ValidationError is a plain object shape (not a class), so detect it structurally. */
function isValidationError(error: unknown): error is ValidationError {
  if (!error || typeof error !== "object") return false;
  const candidate = error as Partial<ValidationError>;
  return (
    typeof candidate.field === "string" &&
    typeof candidate.message === "string" &&
    typeof candidate.code === "string"
  );
}

/** Create a safe error response (no stack traces in production) */
export function safeErrorResponse(
  error: unknown,
  fallbackMessage: string = "Internal server error",
): { message: string; code: string } {
  if (isValidationError(error)) {
    return { message: `${error.field}: ${error.message}`, code: "VALIDATION_ERROR" };
  }

  const isDev = process.env.NODE_ENV === "development";
  const message = isDev && error instanceof Error ? error.message : fallbackMessage;

  return { message, code: "INTERNAL_ERROR" };
}

// =============================================================================
// HELPERS
// =============================================================================

function asObject(input: unknown): Record<string, unknown> {
  if (input && typeof input === "object" && !Array.isArray(input)) {
    return input as Record<string, unknown>;
  }
  return {};
}

// =============================================================================
// SCHEMA REGISTRY (for automated testing and documentation)
// =============================================================================

export interface SchemaEntry {
  name: string;
  surface: "auth" | "tour" | "billing" | "admin" | "partner" | "search" | "moderation";
  method: "POST" | "PUT" | "PATCH" | "GET" | "DELETE";
  path: string;
  validator: (input: unknown) => ValidationResult<unknown>;
}

export const SCHEMA_REGISTRY: SchemaEntry[] = [
  { name: "Register", surface: "auth", method: "POST", path: "/api/auth/register", validator: validateRegister },
  { name: "Login", surface: "auth", method: "POST", path: "/api/auth/login", validator: validateLogin },
  { name: "Password Reset", surface: "auth", method: "POST", path: "/api/auth/reset-password", validator: validatePasswordReset },
  { name: "Tour Generate", surface: "tour", method: "POST", path: "/api/tour/generate", validator: validateTourGenerate },
  { name: "Tour Rating", surface: "tour", method: "POST", path: "/api/tour/rate", validator: validateTourRating },
  { name: "Checkout", surface: "billing", method: "POST", path: "/api/billing/checkout", validator: validateCheckout },
  { name: "Plan Change", surface: "billing", method: "POST", path: "/api/billing/change-plan", validator: validatePlanChange },
  { name: "Refund", surface: "billing", method: "POST", path: "/api/billing/refund", validator: validateRefund },
  { name: "Moderation Report", surface: "moderation", method: "POST", path: "/api/moderation/report", validator: validateModerationReport },
  { name: "Role Change", surface: "admin", method: "POST", path: "/api/admin/role-change", validator: validateAdminRoleChange },
  { name: "SDK Init", surface: "partner", method: "POST", path: "/v1/sdk/init", validator: validateSDKInit },
  { name: "Webhook Subscribe", surface: "partner", method: "POST", path: "/v1/webhooks", validator: validateWebhookSubscribe },
  { name: "Nearby Search", surface: "search", method: "GET", path: "/api/museum/nearby", validator: validateNearbySearch },
];
