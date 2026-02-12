/**
 * =============================================================================
 * SECURITY AUDIT — Public API
 * =============================================================================
 *
 * Automated endpoint security audit suite:
 *   - Route discovery and classification
 *   - Auth guard, rate limit, and role boundary checks
 *   - Snapshot reports for CI blocking
 *
 * Usage:
 *   import { buildRouteInventory, auditAll, generateSnapshot } from "@/lib/security";
 *
 *   const inventory = buildRouteInventory(projectRoot);
 *   const findings = auditAll(inventory);
 *   const snapshot = generateSnapshot(inventory, findings);
 */

// Route inventory
export {
  buildRouteInventory,
  summarizeInventory,
} from "./route-inventory";
export type {
  HttpMethod,
  RouteEntry,
  RouteAnalysis,
} from "./route-inventory";

// Audit checks
export {
  auditAll,
  auditRoute,
  hasBlockingFindings,
  ALL_CHECKS,
} from "./audit-checks";
export type {
  FindingSeverity,
  FindingCategory,
  AuditFinding,
  AuditCheck,
} from "./audit-checks";

// Audit report
export {
  generateSnapshot,
  diffSnapshots,
  formatReport,
  formatDiffReport,
} from "./audit-report";
export type {
  AuditSnapshot,
  SnapshotDiff,
} from "./audit-report";
