/**
 * =============================================================================
 * SECURITY HARDENING — Full security program for MuseStream
 * =============================================================================
 *
 *   THREAT MODEL          STRIDE analysis for all major assets
 *   INPUT VALIDATION      Typed schemas for all API surfaces
 *   DEFENSE IN DEPTH      6-layer security controls
 *   VULNERABILITY REGISTRY Prioritized vuln list with remediation
 *   INCIDENT PLAYBOOKS    Response procedures for 3 incident types
 *   SECURITY GATE         CI-integrated checklist with regression detection
 *
 * =============================================================================
 */

// ─── Threat Model ────────────────────────────────────────────────────────────
export {
  THREAT_CATALOG,
  STRIDE_LABELS,
  buildThreatModelSummary,
  getThreatsAboveSeverity,
  getUnmitigatedThreats,
  getThreatsByAsset,
  computeResidualRisk,
  formatThreatModelReport,
} from "./threat-model";
export type {
  STRIDECategory,
  ThreatSeverity,
  AssetCategory,
  Threat,
  ThreatModelSummary,
} from "./threat-model";

// ─── Input Validation ────────────────────────────────────────────────────────
export {
  vString, vNumber, vBoolean, vEmail, vUrl, vArray,
  validateRegister, validateLogin, validatePasswordReset,
  validateTourGenerate, validateTourRating,
  validateCheckout, validatePlanChange, validateRefund,
  validateModerationReport, validateAdminRoleChange,
  validateSDKInit, validateWebhookSubscribe,
  validateNearbySearch,
  stripHtmlTags, encodeHtmlEntities, sanitizeJsonOutput, safeErrorResponse,
  SCHEMA_REGISTRY,
} from "./input-validation";
export type {
  ValidationError, ValidationResult, Validator,
  RegisterInput, LoginInput, PasswordResetInput,
  TourGenerateInput, TourRatingInput,
  CheckoutInput, PlanChangeInput, RefundInput,
  ModerationReportInput, AdminRoleChangeInput,
  SDKInitInput, WebhookSubscribeInput, NearbySearchInput,
  SchemaEntry,
} from "./input-validation";

// ─── Defense in Depth ────────────────────────────────────────────────────────
export {
  ROUTE_SECURITY_REQUIREMENTS,
  checkSecurityLayers,
  generateCSRFToken, validateCSRFToken, requiresCSRF,
  CSRF_PROTECTED_METHODS, CSRF_EXEMPT_ROUTES,
  createSessionFingerprint, validateSessionFingerprint,
  SESSION_CONFIG,
  AUTH_RATE_LIMIT_CONFIG, computeProgressiveDelay, recordAttempt,
  COST_ABUSE_CONFIG, checkTourGenerationBudget, checkTTSBudget,
  emitSecurityEvent, getSecurityEvents, clearSecurityEvents,
  recordAuditEvent, getAuditLog, clearAuditLog,
} from "./defense-in-depth";
export type {
  SecurityLayer, SecurityEventSeverity, SecurityEvent,
  AuditLogEntry, CSRFTokenPair, SessionFingerprint,
  ProgressiveRateLimit, CostUsageTracker,
} from "./defense-in-depth";

// ─── Vulnerability Registry ──────────────────────────────────────────────────
export {
  VULNERABILITY_CATALOG,
  getVulnsByPriority, getOpenVulns, getVulnsByCategory,
  buildVulnSummary, formatVulnReport,
} from "./vulnerability-registry";
export type {
  VulnSeverity, VulnStatus, Vulnerability,
} from "./vulnerability-registry";

// ─── Incident Playbooks ─────────────────────────────────────────────────────
export {
  SEVERITY_MATRIX,
  ACCOUNT_COMPROMISE_PLAYBOOK,
  API_ABUSE_PLAYBOOK,
  PAYMENT_FRAUD_PLAYBOOK,
  ALL_PLAYBOOKS,
  getPlaybook,
  getAutomatedContainmentSteps,
  estimateContainmentTime,
  formatPlaybookReport,
} from "./incident-playbook";
export type {
  IncidentSeverity, IncidentStatus, PlaybookCategory,
  DetectionSignal, PlaybookStep, CommunicationTemplate,
  EscalationRule, IncidentPlaybook,
} from "./incident-playbook";

// ─── Security Gate ──────────────────────────────────────────────────────────
export {
  runSecurityGate,
  createSecurityBaseline,
  compareToBaseline,
  formatSecurityGateReport,
} from "./security-gate";
export type {
  CheckStatus, SecurityCheckResult, SecurityGateReport, SecurityBaseline,
} from "./security-gate";
