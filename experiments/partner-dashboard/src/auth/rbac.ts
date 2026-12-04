// =============================================================================
// D15 RBAC Engine — Role-Based Access Control
// Three roles: admin, curator, analyst
// =============================================================================

import { Role, Permission, User } from '../types';

// ─── Permission Matrix ──────────────────────────────────────────────────────

const ROLE_PERMISSIONS: Record<Role, Permission[]> = {
  admin: [
    'view:engagement',
    'view:revenue',
    'view:questions',
    'view:ab_tests',
    'view:narration',
    'edit:voice_profile',
    'approve:content',
    'reject:content',
    'edit:museum_config',
    'manage:users',
    'manage:contract',
    'export:data',
  ],
  curator: [
    'view:engagement',
    'view:revenue',
    'view:questions',
    'view:ab_tests',
    'view:narration',
    'edit:voice_profile',
    'approve:content',
    'reject:content',
    'export:data',
  ],
  analyst: [
    'view:engagement',
    'view:revenue',
    'view:questions',
    'view:ab_tests',
    'view:narration',
    'export:data',
  ],
};

// ─── Permission Checks ──────────────────────────────────────────────────────

export function hasPermission(user: User | null, permission: Permission): boolean {
  if (!user) return false;
  const rolePerms = ROLE_PERMISSIONS[user.role];
  return rolePerms.includes(permission);
}

export function hasAnyPermission(user: User | null, permissions: Permission[]): boolean {
  if (!user) return false;
  return permissions.some((p) => hasPermission(user, p));
}

export function hasAllPermissions(user: User | null, permissions: Permission[]): boolean {
  if (!user) return false;
  return permissions.every((p) => hasPermission(user, p));
}

export function getPermissions(role: Role): Permission[] {
  return [...ROLE_PERMISSIONS[role]];
}

// ─── Museum Access ──────────────────────────────────────────────────────────

export function canAccessMuseum(user: User | null, museumId: string): boolean {
  if (!user) return false;
  if (user.role === 'admin') return true; // admins see all
  return user.museumIds.includes(museumId);
}

// ─── Content Workflow Guards ────────────────────────────────────────────────

/**
 * HARD CONSTRAINT: Approved narration content cannot be auto-overwritten.
 * Only curators/admins can create a new version (which resets to draft).
 */
export function canModifyContent(
  user: User | null,
  contentStatus: string,
  isLocked: boolean
): { allowed: boolean; reason: string } {
  if (!user) return { allowed: false, reason: 'Not authenticated' };

  if (isLocked && contentStatus === 'approved') {
    if (user.role === 'admin' || user.role === 'curator') {
      return {
        allowed: true,
        reason: 'Curator/admin may create a new version (original remains locked)',
      };
    }
    return {
      allowed: false,
      reason: 'HARD CONSTRAINT: Approved content is locked. Only curator/admin can create new version.',
    };
  }

  if (contentStatus === 'approved') {
    return {
      allowed: false,
      reason: 'HARD CONSTRAINT: Approved content cannot be auto-overwritten.',
    };
  }

  if (hasPermission(user, 'approve:content') || hasPermission(user, 'reject:content')) {
    return { allowed: true, reason: 'User has content editing permissions' };
  }

  return { allowed: false, reason: 'Insufficient permissions' };
}

/**
 * Auto-overwrite guard. Called before any automated system attempts to
 * update narration content. Always rejects if content is approved.
 */
export function canAutoOverwrite(contentStatus: string, isLocked: boolean): boolean {
  // HARD CONSTRAINT: Never allow auto-overwrite of approved content
  if (contentStatus === 'approved' || isLocked) {
    return false;
  }
  return true;
}

// ─── Navigation Guards ──────────────────────────────────────────────────────

export interface NavItem {
  path: string;
  label: string;
  icon: string;
  requiredPermission: Permission;
}

export const NAV_ITEMS: NavItem[] = [
  { path: '/engagement', label: 'Engagement Heatmap', icon: 'flame', requiredPermission: 'view:engagement' },
  { path: '/revenue', label: 'Revenue Attribution', icon: 'trending-up', requiredPermission: 'view:revenue' },
  { path: '/questions', label: 'Question Frequency', icon: 'message-circle', requiredPermission: 'view:questions' },
  { path: '/ab-tests', label: 'A/B Test Results', icon: 'split', requiredPermission: 'view:ab_tests' },
  { path: '/narration', label: 'Narration Optimization', icon: 'sparkles', requiredPermission: 'view:narration' },
  { path: '/voice-profile', label: 'Voice Profile', icon: 'mic', requiredPermission: 'edit:voice_profile' },
  { path: '/content', label: 'Content Approval', icon: 'check-circle', requiredPermission: 'approve:content' },
  { path: '/config', label: 'Museum Config', icon: 'settings', requiredPermission: 'edit:museum_config' },
  { path: '/contract', label: 'Partnership Contract', icon: 'file-text', requiredPermission: 'manage:contract' },
];

export function getVisibleNavItems(user: User | null): NavItem[] {
  if (!user) return [];
  return NAV_ITEMS.filter((item) => hasPermission(user, item.requiredPermission));
}
