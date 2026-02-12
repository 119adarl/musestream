/**
 * =============================================================================
 * ADMIN WORKFLOWS — Museum team content & publishing management
 * =============================================================================
 *
 * Workflows for museum admin teams:
 *
 *   CONTENT INGESTION    Collection data, images, floor plans → approval pipeline
 *   QUALITY CHECKS       Automated + manual quality gates on generated content
 *   PUBLISHING WINDOWS   Scheduled content releases aligned with exhibitions
 *   OWNERSHIP ROLES      RBAC for museum team members (curator, editor, viewer)
 *   APPROVAL CHAINS      Multi-step approval for content changes
 *
 * =============================================================================
 */

// =============================================================================
// TYPES — ROLES & PERMISSIONS
// =============================================================================

export type MuseumRole =
  | "owner"           // Museum director / decision maker — full access
  | "admin"           // Museum ops — manage team, view billing, approve content
  | "curator"         // Curate tours, approve narrations, edit content
  | "editor"          // Edit content, submit for review (cannot publish)
  | "viewer"          // Read-only dashboard access
  | "api_consumer";   // Technical integration only (no dashboard)

export interface Permission {
  resource: string;
  actions: ("create" | "read" | "update" | "delete" | "approve" | "publish")[];
}

export const ROLE_PERMISSIONS: Record<MuseumRole, Permission[]> = {
  owner: [
    { resource: "team", actions: ["create", "read", "update", "delete"] },
    { resource: "content", actions: ["create", "read", "update", "delete", "approve", "publish"] },
    { resource: "tours", actions: ["create", "read", "update", "delete", "approve", "publish"] },
    { resource: "analytics", actions: ["read"] },
    { resource: "billing", actions: ["read", "update"] },
    { resource: "settings", actions: ["read", "update"] },
    { resource: "integrations", actions: ["create", "read", "update", "delete"] },
    { resource: "data_export", actions: ["create", "read"] },
  ],
  admin: [
    { resource: "team", actions: ["create", "read", "update"] },
    { resource: "content", actions: ["create", "read", "update", "approve", "publish"] },
    { resource: "tours", actions: ["create", "read", "update", "approve", "publish"] },
    { resource: "analytics", actions: ["read"] },
    { resource: "billing", actions: ["read"] },
    { resource: "settings", actions: ["read", "update"] },
    { resource: "integrations", actions: ["create", "read", "update"] },
    { resource: "data_export", actions: ["create", "read"] },
  ],
  curator: [
    { resource: "content", actions: ["create", "read", "update", "approve"] },
    { resource: "tours", actions: ["create", "read", "update", "approve"] },
    { resource: "analytics", actions: ["read"] },
  ],
  editor: [
    { resource: "content", actions: ["create", "read", "update"] },
    { resource: "tours", actions: ["create", "read", "update"] },
    { resource: "analytics", actions: ["read"] },
  ],
  viewer: [
    { resource: "content", actions: ["read"] },
    { resource: "tours", actions: ["read"] },
    { resource: "analytics", actions: ["read"] },
  ],
  api_consumer: [
    { resource: "tours", actions: ["read"] },
    { resource: "content", actions: ["read"] },
  ],
};

/** Check if a role has a specific permission */
export function hasPermission(
  role: MuseumRole,
  resource: string,
  action: Permission["actions"][number],
): boolean {
  const perms = ROLE_PERMISSIONS[role];
  return perms.some((p) => p.resource === resource && p.actions.includes(action));
}

// =============================================================================
// TYPES — CONTENT INGESTION
// =============================================================================

export type IngestionStatus =
  | "draft"           // Museum uploaded raw data, not yet submitted
  | "submitted"       // Submitted for processing
  | "processing"      // MuseStream AI is processing content
  | "review"          // Generated content ready for museum review
  | "revision"        // Museum requested changes
  | "approved"        // Content approved by curator
  | "scheduled"       // Approved and scheduled for publishing
  | "published"       // Live and visible to visitors
  | "archived";       // Taken offline

export type ContentType =
  | "collection_data"   // Artwork metadata (title, artist, period, medium, etc.)
  | "floor_plan"        // Museum floor plans and maps
  | "images"            // High-res artwork images for visual tours
  | "audio_raw"         // Raw audio recordings from curators
  | "exhibition_info"   // Temporary exhibition details
  | "historical_docs"   // Provenance documents, research papers
  | "wayfinding"        // Navigation waypoints and paths
  | "accessibility";    // Accessibility info (ramps, tactile, etc.)

export interface IngestionBatch {
  id: string;
  tenantId: string;
  museumId: string;
  /** Who uploaded this batch */
  submittedBy: string;
  submittedByRole: MuseumRole;
  /** What type of content */
  contentType: ContentType;
  /** Current status */
  status: IngestionStatus;
  /** Number of items in this batch */
  itemCount: number;
  /** Validation results */
  validation: ValidationResult;
  /** Processing results (if processed) */
  processingResults: ProcessingResult | null;
  /** Review chain — who needs to approve */
  approvalChain: ApprovalStep[];
  /** Publishing window (if scheduled) */
  publishingWindow: PublishingWindow | null;
  /** Audit trail */
  auditLog: AuditEntry[];
  createdAt: string;
  updatedAt: string;
}

export interface ValidationResult {
  valid: boolean;
  errors: ValidationError[];
  warnings: string[];
  /** Schema compliance score 0-100 */
  complianceScore: number;
}

export interface ValidationError {
  field: string;
  message: string;
  severity: "error" | "warning";
  itemIndex?: number;
}

export interface ProcessingResult {
  /** Tours generated from this content */
  toursGenerated: number;
  /** Narrations generated */
  narrationsGenerated: number;
  /** Quality eval score (0-100) from narration quality system */
  qualityScore: number;
  /** Issues found during processing */
  issues: string[];
  /** Processing duration in seconds */
  durationSec: number;
  completedAt: string;
}

// =============================================================================
// TYPES — APPROVAL CHAIN
// =============================================================================

export type ApprovalDecision = "pending" | "approved" | "rejected" | "skipped";

export interface ApprovalStep {
  stepId: string;
  /** Sequential order (1-based) */
  order: number;
  /** Role required to approve this step */
  requiredRole: MuseumRole;
  /** Specific user assigned (optional — any user with role can approve) */
  assignedUserId?: string;
  /** Decision */
  decision: ApprovalDecision;
  /** Who made the decision */
  decidedBy?: string;
  /** Decision timestamp */
  decidedAt?: string;
  /** Comments / feedback */
  comments?: string;
  /** Required quality score to auto-approve */
  autoApproveThreshold?: number;
}

export interface AuditEntry {
  timestamp: string;
  actor: string;
  actorRole: MuseumRole;
  action: string;
  details?: string;
}

// =============================================================================
// TYPES — PUBLISHING WINDOWS
// =============================================================================

export interface PublishingWindow {
  id: string;
  /** Human-readable name (e.g., "Spring Exhibition Launch") */
  name: string;
  /** Earliest time content can go live */
  opensAt: string;
  /** Content must be live by this time */
  closesAt: string;
  /** Whether content auto-publishes when window opens */
  autoPublish: boolean;
  /** Linked exhibition or event */
  linkedExhibitionId?: string;
  /** Content batches in this window */
  batchIds: string[];
  /** Status */
  status: "upcoming" | "open" | "closed";
}

// =============================================================================
// DEFAULT APPROVAL CHAINS
// =============================================================================

/** Default approval chain per content type */
export const DEFAULT_APPROVAL_CHAINS: Record<ContentType, ApprovalStep[]> = {
  collection_data: [
    { stepId: "validate", order: 1, requiredRole: "editor", decision: "pending", autoApproveThreshold: 95 },
    { stepId: "curator_review", order: 2, requiredRole: "curator", decision: "pending" },
  ],
  floor_plan: [
    { stepId: "validate", order: 1, requiredRole: "editor", decision: "pending" },
    { stepId: "admin_review", order: 2, requiredRole: "admin", decision: "pending" },
  ],
  images: [
    { stepId: "validate", order: 1, requiredRole: "editor", decision: "pending", autoApproveThreshold: 90 },
    { stepId: "curator_review", order: 2, requiredRole: "curator", decision: "pending" },
  ],
  audio_raw: [
    { stepId: "curator_review", order: 1, requiredRole: "curator", decision: "pending" },
    { stepId: "admin_approve", order: 2, requiredRole: "admin", decision: "pending" },
  ],
  exhibition_info: [
    { stepId: "curator_review", order: 1, requiredRole: "curator", decision: "pending" },
  ],
  historical_docs: [
    { stepId: "curator_review", order: 1, requiredRole: "curator", decision: "pending" },
    { stepId: "admin_approve", order: 2, requiredRole: "admin", decision: "pending" },
  ],
  wayfinding: [
    { stepId: "validate", order: 1, requiredRole: "editor", decision: "pending", autoApproveThreshold: 95 },
  ],
  accessibility: [
    { stepId: "validate", order: 1, requiredRole: "editor", decision: "pending" },
    { stepId: "admin_approve", order: 2, requiredRole: "admin", decision: "pending" },
  ],
};

// =============================================================================
// WORKFLOW ENGINE
// =============================================================================

/** Create a new ingestion batch */
export function createIngestionBatch(
  tenantId: string,
  museumId: string,
  submittedBy: string,
  submittedByRole: MuseumRole,
  contentType: ContentType,
  itemCount: number,
): IngestionBatch {
  const now = new Date().toISOString();
  return {
    id: `batch-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    tenantId,
    museumId,
    submittedBy,
    submittedByRole,
    contentType,
    status: "draft",
    itemCount,
    validation: { valid: false, errors: [], warnings: [], complianceScore: 0 },
    processingResults: null,
    approvalChain: DEFAULT_APPROVAL_CHAINS[contentType].map((step) => ({ ...step })),
    publishingWindow: null,
    auditLog: [
      { timestamp: now, actor: submittedBy, actorRole: submittedByRole, action: "created", details: `Batch created with ${itemCount} ${contentType} items` },
    ],
    createdAt: now,
    updatedAt: now,
  };
}

/** Submit batch for processing */
export function submitBatch(batch: IngestionBatch, actor: string, role: MuseumRole): IngestionBatch {
  if (batch.status !== "draft" && batch.status !== "revision") {
    throw new Error(`Cannot submit batch in status: ${batch.status}`);
  }
  if (!hasPermission(role, "content", "create")) {
    throw new Error(`Role ${role} cannot submit content`);
  }

  return {
    ...batch,
    status: "submitted",
    auditLog: [
      ...batch.auditLog,
      { timestamp: new Date().toISOString(), actor, actorRole: role, action: "submitted" },
    ],
    updatedAt: new Date().toISOString(),
  };
}

/** Record processing results and advance to review */
export function recordProcessingResults(
  batch: IngestionBatch,
  results: ProcessingResult,
): IngestionBatch {
  if (batch.status !== "processing") {
    throw new Error(`Cannot record results for batch in status: ${batch.status}`);
  }

  // Auto-approve first step if quality score meets threshold
  const updatedChain = batch.approvalChain.map((step) => {
    if (step.order === 1 && step.autoApproveThreshold && results.qualityScore >= step.autoApproveThreshold) {
      return { ...step, decision: "approved" as const, decidedBy: "system", decidedAt: new Date().toISOString(), comments: `Auto-approved: quality score ${results.qualityScore} ≥ threshold ${step.autoApproveThreshold}` };
    }
    return step;
  });

  return {
    ...batch,
    status: "review",
    processingResults: results,
    approvalChain: updatedChain,
    auditLog: [
      ...batch.auditLog,
      { timestamp: new Date().toISOString(), actor: "system", actorRole: "admin", action: "processed", details: `Quality: ${results.qualityScore}, Tours: ${results.toursGenerated}` },
    ],
    updatedAt: new Date().toISOString(),
  };
}

/** Approve or reject a step in the approval chain */
export function processApproval(
  batch: IngestionBatch,
  stepId: string,
  decision: "approved" | "rejected",
  actor: string,
  role: MuseumRole,
  comments?: string,
): IngestionBatch {
  if (batch.status !== "review") {
    throw new Error(`Cannot process approval for batch in status: ${batch.status}`);
  }

  const stepIndex = batch.approvalChain.findIndex((s) => s.stepId === stepId);
  if (stepIndex === -1) throw new Error(`Step ${stepId} not found`);

  const step = batch.approvalChain[stepIndex];

  // Check role permission
  if (!hasPermission(role, "content", "approve")) {
    throw new Error(`Role ${role} cannot approve content`);
  }
  // Check required role for this step
  const roleHierarchy: MuseumRole[] = ["owner", "admin", "curator", "editor", "viewer", "api_consumer"];
  if (roleHierarchy.indexOf(role) > roleHierarchy.indexOf(step.requiredRole)) {
    throw new Error(`Step ${stepId} requires role ${step.requiredRole} or higher`);
  }

  // Check that previous steps are approved
  for (let i = 0; i < stepIndex; i++) {
    if (batch.approvalChain[i].decision !== "approved" && batch.approvalChain[i].decision !== "skipped") {
      throw new Error(`Previous step ${batch.approvalChain[i].stepId} must be completed first`);
    }
  }

  const updatedChain = batch.approvalChain.map((s) =>
    s.stepId === stepId
      ? { ...s, decision, decidedBy: actor, decidedAt: new Date().toISOString(), comments }
      : s,
  );

  // Determine new status
  let newStatus: IngestionStatus = "review";
  if (decision === "rejected") {
    newStatus = "revision";
  } else {
    const allApproved = updatedChain.every((s) => s.decision === "approved" || s.decision === "skipped");
    if (allApproved) {
      newStatus = batch.publishingWindow ? "scheduled" : "approved";
    }
  }

  return {
    ...batch,
    status: newStatus,
    approvalChain: updatedChain,
    auditLog: [
      ...batch.auditLog,
      { timestamp: new Date().toISOString(), actor, actorRole: role, action: `${decision}: ${stepId}`, details: comments },
    ],
    updatedAt: new Date().toISOString(),
  };
}

/** Schedule content for a publishing window */
export function scheduleForPublishing(
  batch: IngestionBatch,
  window: PublishingWindow,
  actor: string,
  role: MuseumRole,
): IngestionBatch {
  if (!hasPermission(role, "content", "publish")) {
    throw new Error(`Role ${role} cannot publish content`);
  }

  return {
    ...batch,
    publishingWindow: window,
    status: batch.status === "approved" ? "scheduled" : batch.status,
    auditLog: [
      ...batch.auditLog,
      { timestamp: new Date().toISOString(), actor, actorRole: role, action: "scheduled", details: `Scheduled for ${window.name}` },
    ],
    updatedAt: new Date().toISOString(),
  };
}

/** Publish content (make it live) */
export function publishBatch(
  batch: IngestionBatch,
  actor: string,
  role: MuseumRole,
): IngestionBatch {
  if (batch.status !== "approved" && batch.status !== "scheduled") {
    throw new Error(`Cannot publish batch in status: ${batch.status}`);
  }
  if (!hasPermission(role, "content", "publish")) {
    throw new Error(`Role ${role} cannot publish content`);
  }

  return {
    ...batch,
    status: "published",
    auditLog: [
      ...batch.auditLog,
      { timestamp: new Date().toISOString(), actor, actorRole: role, action: "published" },
    ],
    updatedAt: new Date().toISOString(),
  };
}

/** Get pending approvals for a given role */
export function getPendingApprovals(
  batches: IngestionBatch[],
  role: MuseumRole,
): { batch: IngestionBatch; step: ApprovalStep }[] {
  const results: { batch: IngestionBatch; step: ApprovalStep }[] = [];

  for (const batch of batches) {
    if (batch.status !== "review") continue;

    for (const step of batch.approvalChain) {
      if (step.decision !== "pending") continue;

      // Check if previous steps are done
      const prevSteps = batch.approvalChain.filter((s) => s.order < step.order);
      const prevDone = prevSteps.every((s) => s.decision === "approved" || s.decision === "skipped");
      if (!prevDone) continue;

      // Check role hierarchy
      const roleHierarchy: MuseumRole[] = ["owner", "admin", "curator", "editor", "viewer", "api_consumer"];
      if (roleHierarchy.indexOf(role) <= roleHierarchy.indexOf(step.requiredRole)) {
        results.push({ batch, step });
      }
    }
  }

  return results;
}
