/**
 * =============================================================================
 * ROLE-BASED ACCESS CONTROL (RBAC)
 * =============================================================================
 *
 * Hierarchical role system:
 *
 *   super_admin  →  Full system access, user management, config
 *        │
 *   museum_admin →  Manage their museum's content, tours, analytics
 *        │
 *   curator      →  Create/edit tours, moderate Q&A, view analytics
 *        │
 *   visitor      →  Take tours, ask questions, manage own profile
 *
 * Permissions are additive: each role includes all permissions of lower roles.
 *
 * Usage:
 *   if (!can(user.role, "tours:create")) return 403;
 *   requireRole(session, "curator"); // throws if insufficient
 */

// =============================================================================
// TYPES
// =============================================================================

export type UserRole = "visitor" | "curator" | "museum_admin" | "super_admin";

export type Permission =
  // Tour permissions
  | "tours:view"
  | "tours:create"
  | "tours:edit"
  | "tours:delete"
  | "tours:publish"
  // Museum content
  | "museum:view"
  | "museum:edit"
  | "museum:manage"         // Onboarding, ingestion
  // Analytics
  | "analytics:view_own"    // Own tour stats
  | "analytics:view_museum" // Museum-wide analytics
  | "analytics:view_all"    // System-wide analytics
  // User management
  | "users:view"
  | "users:edit"
  | "users:delete"
  | "users:manage_roles"
  // Q&A moderation
  | "qa:ask"
  | "qa:moderate"
  // TTS
  | "tts:use_premium"
  | "tts:manage_voices"
  // System administration
  | "system:config"
  | "system:audit_logs"
  | "system:maintenance";

// =============================================================================
// ROLE HIERARCHY
// =============================================================================

/** Numeric rank for hierarchy comparison */
const ROLE_RANK: Record<UserRole, number> = {
  visitor: 0,
  curator: 1,
  museum_admin: 2,
  super_admin: 3,
};

/** Role labels for UI display */
export const ROLE_LABELS: Record<UserRole, string> = {
  visitor: "Visitor",
  curator: "Curator",
  museum_admin: "Museum Admin",
  super_admin: "Super Admin",
};

// =============================================================================
// PERMISSION MATRIX
// =============================================================================

const ROLE_PERMISSIONS: Record<UserRole, Permission[]> = {
  visitor: [
    "tours:view",
    "museum:view",
    "analytics:view_own",
    "qa:ask",
  ],

  curator: [
    // Inherits visitor permissions +
    "tours:view",
    "tours:create",
    "tours:edit",
    "tours:publish",
    "museum:view",
    "museum:edit",
    "analytics:view_own",
    "analytics:view_museum",
    "qa:ask",
    "qa:moderate",
    "tts:use_premium",
  ],

  museum_admin: [
    // Inherits curator permissions +
    "tours:view",
    "tours:create",
    "tours:edit",
    "tours:delete",
    "tours:publish",
    "museum:view",
    "museum:edit",
    "museum:manage",
    "analytics:view_own",
    "analytics:view_museum",
    "qa:ask",
    "qa:moderate",
    "users:view",
    "users:edit",
    "tts:use_premium",
    "tts:manage_voices",
  ],

  super_admin: [
    // All permissions
    "tours:view",
    "tours:create",
    "tours:edit",
    "tours:delete",
    "tours:publish",
    "museum:view",
    "museum:edit",
    "museum:manage",
    "analytics:view_own",
    "analytics:view_museum",
    "analytics:view_all",
    "qa:ask",
    "qa:moderate",
    "users:view",
    "users:edit",
    "users:delete",
    "users:manage_roles",
    "tts:use_premium",
    "tts:manage_voices",
    "system:config",
    "system:audit_logs",
    "system:maintenance",
  ],
};

// Pre-compute permission sets for O(1) lookup
const ROLE_PERMISSION_SETS = new Map<UserRole, Set<Permission>>();
for (const [role, perms] of Object.entries(ROLE_PERMISSIONS)) {
  ROLE_PERMISSION_SETS.set(role as UserRole, new Set(perms));
}

// =============================================================================
// PERMISSION CHECKS
// =============================================================================

/**
 * Check if a role has a specific permission.
 */
export function can(role: UserRole | string, permission: Permission): boolean {
  const permSet = ROLE_PERMISSION_SETS.get(role as UserRole);
  if (!permSet) return false;
  return permSet.has(permission);
}

/**
 * Check if a role has ALL of the specified permissions.
 */
export function canAll(role: UserRole | string, permissions: Permission[]): boolean {
  return permissions.every((p) => can(role, p));
}

/**
 * Check if a role has ANY of the specified permissions.
 */
export function canAny(role: UserRole | string, permissions: Permission[]): boolean {
  return permissions.some((p) => can(role, p));
}

/**
 * Check if roleA is equal to or higher than roleB in the hierarchy.
 */
export function isRoleAtLeast(roleA: UserRole | string, roleB: UserRole): boolean {
  const rankA = ROLE_RANK[roleA as UserRole];
  const rankB = ROLE_RANK[roleB];
  if (rankA === undefined || rankB === undefined) return false;
  return rankA >= rankB;
}

/**
 * Get all permissions for a role.
 */
export function getPermissions(role: UserRole | string): Permission[] {
  return ROLE_PERMISSIONS[role as UserRole] || [];
}

// =============================================================================
// ROLE VALIDATION
// =============================================================================

const VALID_ROLES = new Set<string>(Object.keys(ROLE_RANK));

/**
 * Check if a string is a valid user role.
 */
export function isValidRole(role: string): role is UserRole {
  return VALID_ROLES.has(role);
}

/**
 * Assert that a string is a valid user role. Throws if not.
 */
export function assertValidRole(role: string): asserts role is UserRole {
  if (!isValidRole(role)) {
    throw new Error(`Invalid role: "${role}". Valid roles: ${Array.from(VALID_ROLES).join(", ")}`);
  }
}

// =============================================================================
// ROUTE PROTECTION HELPERS
// =============================================================================

export class AuthorizationError extends Error {
  public readonly statusCode: number;

  constructor(message: string, statusCode: number = 403) {
    super(message);
    this.name = "AuthorizationError";
    this.statusCode = statusCode;
  }
}

/**
 * Require a minimum role. Throws AuthorizationError if insufficient.
 *
 * Usage in API routes:
 *   requireRole(session.user.role, "curator");
 */
export function requireRole(
  userRole: string | undefined,
  requiredRole: UserRole
): void {
  if (!userRole) {
    throw new AuthorizationError("Authentication required", 401);
  }
  if (!isRoleAtLeast(userRole, requiredRole)) {
    throw new AuthorizationError(
      `Insufficient permissions. Required: ${requiredRole}, current: ${userRole}`,
      403
    );
  }
}

/**
 * Require a specific permission. Throws AuthorizationError if not granted.
 */
export function requirePermission(
  userRole: string | undefined,
  permission: Permission
): void {
  if (!userRole) {
    throw new AuthorizationError("Authentication required", 401);
  }
  if (!can(userRole, permission)) {
    throw new AuthorizationError(
      `Missing permission: ${permission}. Role: ${userRole}`,
      403
    );
  }
}

// =============================================================================
// ROLE ASSIGNMENT
// =============================================================================

/**
 * Get the set of roles that a given role can assign to others.
 * A user can only assign roles lower than their own.
 */
export function assignableRoles(assignerRole: UserRole): UserRole[] {
  const rank = ROLE_RANK[assignerRole];
  return (Object.entries(ROLE_RANK) as [UserRole, number][])
    .filter(([, r]) => r < rank)
    .map(([role]) => role);
}
