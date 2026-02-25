// =============================================================================
// D15 Sidebar — Navigation with RBAC-filtered items
// =============================================================================

import React from 'react';
import { useAuth } from '../auth/AuthContext';
import { getVisibleNavItems } from '../auth/rbac';

interface SidebarProps {
  currentPath: string;
  onNavigate: (path: string) => void;
}

const ICON_MAP: Record<string, string> = {
  'flame': '🔥',
  'trending-up': '📈',
  'message-circle': '💬',
  'split': '🔀',
  'sparkles': '✨',
  'mic': '🎤',
  'check-circle': '✅',
  'settings': '⚙️',
  'file-text': '📄',
};

export function Sidebar({ currentPath, onNavigate }: SidebarProps) {
  const { user, selectedMuseumId, logout } = useAuth();
  const navItems = getVisibleNavItems(user);

  return (
    <nav style={styles.sidebar} role="navigation" aria-label="Dashboard navigation">
      {/* Brand */}
      <div style={styles.brand}>
        <h1 style={styles.brandTitle}>Curator Dashboard</h1>
        <p style={styles.brandSub}>Museum Intelligence</p>
      </div>

      {/* Museum selector badge */}
      {selectedMuseumId && (
        <div style={styles.museumBadge}>
          <span style={styles.museumLabel}>Museum</span>
          <span style={styles.museumId}>{selectedMuseumId}</span>
        </div>
      )}

      {/* Nav items */}
      <ul style={styles.navList} role="list">
        {navItems.map((item) => {
          const isActive = currentPath === item.path;
          return (
            <li key={item.path} role="listitem">
              <button
                onClick={() => onNavigate(item.path)}
                style={{
                  ...styles.navItem,
                  ...(isActive ? styles.navItemActive : {}),
                }}
                aria-current={isActive ? 'page' : undefined}
                aria-label={item.label}
              >
                <span style={styles.navIcon}>{ICON_MAP[item.icon] || '📊'}</span>
                <span style={styles.navLabel}>{item.label}</span>
              </button>
            </li>
          );
        })}
      </ul>

      {/* User info */}
      {user && (
        <div style={styles.userSection}>
          <div style={styles.userInfo}>
            <span style={styles.userName}>{user.name}</span>
            <span style={styles.userRole}>{user.role}</span>
          </div>
          <button onClick={logout} style={styles.logoutButton} aria-label="Sign out">
            Sign Out
          </button>
        </div>
      )}
    </nav>
  );
}

const styles: Record<string, React.CSSProperties> = {
  sidebar: {
    width: 260,
    minHeight: '100vh',
    background: '#16171f',
    borderRight: '1px solid #2a2b35',
    display: 'flex',
    flexDirection: 'column',
    padding: '24px 0',
  },
  brand: {
    padding: '0 20px 24px',
    borderBottom: '1px solid #2a2b35',
  },
  brandTitle: {
    fontSize: 18,
    fontWeight: 700,
    color: '#e4e4e7',
    margin: 0,
  },
  brandSub: {
    fontSize: 12,
    color: '#71717a',
    marginTop: 2,
  },
  museumBadge: {
    margin: '16px 20px 0',
    padding: '8px 12px',
    background: '#1e1f2e',
    borderRadius: 8,
    border: '1px solid #2a2b35',
  },
  museumLabel: {
    fontSize: 10,
    color: '#71717a',
    textTransform: 'uppercase' as const,
    letterSpacing: 1,
    display: 'block',
  },
  museumId: {
    fontSize: 13,
    color: '#a78bfa',
    fontWeight: 600,
  },
  navList: {
    listStyle: 'none',
    padding: '16px 0',
    margin: 0,
    flex: 1,
  },
  navItem: {
    width: '100%',
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    padding: '10px 20px',
    border: 'none',
    background: 'transparent',
    color: '#a1a1aa',
    fontSize: 14,
    cursor: 'pointer',
    textAlign: 'left' as const,
    transition: 'all 0.15s',
    minHeight: 40,
  },
  navItemActive: {
    color: '#e4e4e7',
    background: '#1e1f2e',
    borderLeft: '3px solid #a78bfa',
    paddingLeft: 17,
  },
  navIcon: { fontSize: 16, width: 24, textAlign: 'center' as const },
  navLabel: { fontWeight: 500 },
  userSection: {
    padding: '16px 20px',
    borderTop: '1px solid #2a2b35',
  },
  userInfo: {
    display: 'flex',
    flexDirection: 'column' as const,
    marginBottom: 12,
  },
  userName: {
    fontSize: 14,
    fontWeight: 600,
    color: '#e4e4e7',
  },
  userRole: {
    fontSize: 12,
    color: '#a78bfa',
    textTransform: 'capitalize' as const,
  },
  logoutButton: {
    width: '100%',
    padding: '8px 0',
    border: '1px solid #3f3f46',
    borderRadius: 6,
    background: 'transparent',
    color: '#a1a1aa',
    fontSize: 13,
    cursor: 'pointer',
  },
};
