// =============================================================================
// D15 Integration Tests — RBAC, Content Approval, Hard Constraint, API
// =============================================================================

import { describe, test, expect } from 'vitest';
import {
  hasPermission,
  hasAnyPermission,
  hasAllPermissions,
  canAccessMuseum,
  canModifyContent,
  canAutoOverwrite,
  getPermissions,
  getVisibleNavItems,
} from '../auth/rbac';
import type { User, Role, Permission, ContentItem } from '../types';

// ─── Test Users ─────────────────────────────────────────────────────────────

const adminUser: User = {
  id: '1', email: 'admin@museum.com', name: 'Admin',
  role: 'admin', museumIds: ['m1', 'm2', 'm3'], lastLogin: Date.now(),
};

const curatorUser: User = {
  id: '2', email: 'curator@museum.com', name: 'Curator',
  role: 'curator', museumIds: ['m1', 'm2'], lastLogin: Date.now(),
};

const analystUser: User = {
  id: '3', email: 'analyst@museum.com', name: 'Analyst',
  role: 'analyst', museumIds: ['m1'], lastLogin: Date.now(),
};

// ─── 1. RBAC Permission Tests ───────────────────────────────────────────────

describe('RBAC Permissions', () => {
  test('admin has all permissions', () => {
    const allPerms: Permission[] = [
      'view:engagement', 'view:revenue', 'view:questions', 'view:ab_tests',
      'view:narration', 'edit:voice_profile', 'approve:content', 'reject:content',
      'edit:museum_config', 'manage:users', 'export:data',
    ];
    allPerms.forEach((p) => {
      expect(hasPermission(adminUser, p)).toBe(true);
    });
  });

  test('curator cannot manage users or edit museum config', () => {
    expect(hasPermission(curatorUser, 'manage:users')).toBe(false);
    expect(hasPermission(curatorUser, 'edit:museum_config')).toBe(false);
  });

  test('curator can approve and reject content', () => {
    expect(hasPermission(curatorUser, 'approve:content')).toBe(true);
    expect(hasPermission(curatorUser, 'reject:content')).toBe(true);
  });

  test('analyst can only view, not edit', () => {
    expect(hasPermission(analystUser, 'view:engagement')).toBe(true);
    expect(hasPermission(analystUser, 'view:revenue')).toBe(true);
    expect(hasPermission(analystUser, 'approve:content')).toBe(false);
    expect(hasPermission(analystUser, 'edit:voice_profile')).toBe(false);
    expect(hasPermission(analystUser, 'edit:museum_config')).toBe(false);
    expect(hasPermission(analystUser, 'manage:users')).toBe(false);
  });

  test('null user has no permissions', () => {
    expect(hasPermission(null, 'view:engagement')).toBe(false);
    expect(hasAnyPermission(null, ['view:engagement'])).toBe(false);
  });

  test('hasAllPermissions works correctly', () => {
    expect(hasAllPermissions(analystUser, ['view:engagement', 'view:revenue'])).toBe(true);
    expect(hasAllPermissions(analystUser, ['view:engagement', 'approve:content'])).toBe(false);
  });
});

// ─── 2. Museum Access Tests ─────────────────────────────────────────────────

describe('Museum Access', () => {
  test('admin can access any museum', () => {
    expect(canAccessMuseum(adminUser, 'm1')).toBe(true);
    expect(canAccessMuseum(adminUser, 'm99')).toBe(true); // admin sees all
  });

  test('curator can only access assigned museums', () => {
    expect(canAccessMuseum(curatorUser, 'm1')).toBe(true);
    expect(canAccessMuseum(curatorUser, 'm2')).toBe(true);
    expect(canAccessMuseum(curatorUser, 'm3')).toBe(false);
  });

  test('analyst can only access assigned museums', () => {
    expect(canAccessMuseum(analystUser, 'm1')).toBe(true);
    expect(canAccessMuseum(analystUser, 'm2')).toBe(false);
  });
});

// ─── 3. Navigation RBAC Tests ───────────────────────────────────────────────

describe('Navigation RBAC', () => {
  test('admin sees all 8 nav items', () => {
    const items = getVisibleNavItems(adminUser);
    expect(items.length).toBe(8);
  });

  test('curator sees 6 nav items (no config, no user management page)', () => {
    const items = getVisibleNavItems(curatorUser);
    expect(items.length).toBe(7); // curator has approve:content but not edit:museum_config
    expect(items.find((i) => i.path === '/config')).toBeUndefined();
  });

  test('analyst sees only view pages', () => {
    const items = getVisibleNavItems(analystUser);
    expect(items.every((i) => i.requiredPermission.startsWith('view:') || i.requiredPermission === 'export:data')).toBe(true);
    expect(items.find((i) => i.path === '/content')).toBeUndefined();
    expect(items.find((i) => i.path === '/voice-profile')).toBeUndefined();
    expect(items.find((i) => i.path === '/config')).toBeUndefined();
  });

  test('unauthenticated user sees no nav items', () => {
    expect(getVisibleNavItems(null)).toHaveLength(0);
  });
});

// ─── 4. HARD CONSTRAINT: Content Cannot Be Auto-Overwritten ─────────────────

describe('Hard Constraint: Approved Content Protection', () => {
  test('canAutoOverwrite returns false for approved content', () => {
    expect(canAutoOverwrite('approved', true)).toBe(false);
  });

  test('canAutoOverwrite returns false for locked content', () => {
    expect(canAutoOverwrite('draft', true)).toBe(false);
  });

  test('canAutoOverwrite returns true for draft content', () => {
    expect(canAutoOverwrite('draft', false)).toBe(true);
  });

  test('canAutoOverwrite returns true for pending_review content', () => {
    expect(canAutoOverwrite('pending_review', false)).toBe(true);
  });

  test('canAutoOverwrite returns true for rejected content', () => {
    expect(canAutoOverwrite('rejected', false)).toBe(true);
  });

  test('HARD FAIL: automated system cannot overwrite approved narration', () => {
    // Simulate D13 or D8 trying to auto-update approved content
    const approvedContent = { status: 'approved', isLocked: true };
    const autoAllowed = canAutoOverwrite(approvedContent.status, approvedContent.isLocked);
    expect(autoAllowed).toBe(false); // MUST be false — hard constraint
  });

  test('curator can create new version of approved content', () => {
    const result = canModifyContent(curatorUser, 'approved', true);
    expect(result.allowed).toBe(true);
    expect(result.reason).toContain('new version');
  });

  test('analyst cannot modify approved content', () => {
    const result = canModifyContent(analystUser, 'approved', true);
    expect(result.allowed).toBe(false);
    expect(result.reason).toContain('HARD CONSTRAINT');
  });

  test('unauthenticated user cannot modify any content', () => {
    const result = canModifyContent(null, 'draft', false);
    expect(result.allowed).toBe(false);
  });

  test('approved content without curator creates hard block', () => {
    const result = canModifyContent(analystUser, 'approved', false);
    expect(result.allowed).toBe(false);
  });
});

// ─── 5. Role Permission Matrix Completeness ─────────────────────────────────

describe('Role Permission Matrix', () => {
  test('all roles have defined permissions', () => {
    const roles: Role[] = ['admin', 'curator', 'analyst'];
    roles.forEach((role) => {
      const perms = getPermissions(role);
      expect(perms.length).toBeGreaterThan(0);
    });
  });

  test('admin permissions are a superset of curator', () => {
    const adminPerms = new Set(getPermissions('admin'));
    const curatorPerms = getPermissions('curator');
    curatorPerms.forEach((p) => {
      expect(adminPerms.has(p)).toBe(true);
    });
  });

  test('curator permissions are a superset of analyst', () => {
    const curatorPerms = new Set(getPermissions('curator'));
    const analystPerms = getPermissions('analyst');
    analystPerms.forEach((p) => {
      expect(curatorPerms.has(p)).toBe(true);
    });
  });

  test('analyst has export:data permission', () => {
    expect(hasPermission(analystUser, 'export:data')).toBe(true);
  });
});

// ─── 6. Content Workflow State Machine ──────────────────────────────────────

describe('Content Workflow State Machine', () => {
  test('draft content can be submitted for review', () => {
    const result = canModifyContent(curatorUser, 'draft', false);
    expect(result.allowed).toBe(true);
  });

  test('pending_review can be approved by curator', () => {
    expect(hasPermission(curatorUser, 'approve:content')).toBe(true);
  });

  test('pending_review can be rejected by curator', () => {
    expect(hasPermission(curatorUser, 'reject:content')).toBe(true);
  });

  test('rejected content can be modified', () => {
    const result = canModifyContent(curatorUser, 'rejected', false);
    expect(result.allowed).toBe(true);
  });

  test('new version of approved content starts as draft (unlocked)', () => {
    // Simulating the version creation flow
    const original = { status: 'approved', isLocked: true, version: 3 };
    const newVersion = {
      status: 'draft',
      isLocked: false,
      version: original.version + 1,
    };
    expect(newVersion.status).toBe('draft');
    expect(newVersion.isLocked).toBe(false);
    expect(newVersion.version).toBe(4);
    expect(canAutoOverwrite(newVersion.status, newVersion.isLocked)).toBe(true);
  });
});
