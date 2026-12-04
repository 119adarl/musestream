// =============================================================================
// D15 Protected Route — RBAC guard for dashboard pages
// =============================================================================

import React, { ReactNode } from 'react';
import { useAuth } from '../auth/AuthContext';
import type { Permission } from '../types';

interface ProtectedRouteProps {
  permission: Permission;
  children: ReactNode;
}

export function ProtectedRoute({ permission, children }: ProtectedRouteProps) {
  const { user, isAuthenticated, checkPermission } = useAuth();

  if (!isAuthenticated) {
    return (
      <div style={styles.denied} role="alert">
        <h2 style={styles.deniedTitle}>Authentication Required</h2>
        <p style={styles.deniedText}>Please sign in to access this dashboard.</p>
      </div>
    );
  }

  if (!checkPermission(permission)) {
    return (
      <div style={styles.denied} role="alert">
        <h2 style={styles.deniedTitle}>Access Denied</h2>
        <p style={styles.deniedText}>
          Your role ({user?.role}) does not have permission to view this page.
        </p>
        <p style={styles.deniedHint}>Required permission: {permission}</p>
      </div>
    );
  }

  return <>{children}</>;
}

const styles: Record<string, React.CSSProperties> = {
  denied: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 400,
    textAlign: 'center',
    padding: 32,
  },
  deniedTitle: {
    fontSize: 24,
    fontWeight: 700,
    color: '#ef4444',
    marginBottom: 8,
  },
  deniedText: {
    fontSize: 16,
    color: '#a1a1aa',
    marginBottom: 4,
  },
  deniedHint: {
    fontSize: 13,
    color: '#52525b',
    fontFamily: 'monospace',
  },
};
