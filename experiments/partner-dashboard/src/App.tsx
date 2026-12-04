// =============================================================================
// D15 Curator Dashboard — App Root
// Routing, auth simulation, RBAC-protected pages
// =============================================================================

import React, { useEffect, useState } from 'react';
import { AuthProvider, useAuth } from './auth/AuthContext';
import { Layout } from './components/Layout';
import { ProtectedRoute } from './components/ProtectedRoute';
import { EngagementHeatmap } from './pages/EngagementHeatmap';
import { RevenueAttribution } from './pages/RevenueAttribution';
import { QuestionFrequency } from './pages/QuestionFrequency';
import { ABTestResults } from './pages/ABTestResults';
import { NarrationOptimization } from './pages/NarrationOptimization';
import { VoiceProfileEditor } from './pages/VoiceProfileEditor';
import { ContentApproval } from './pages/ContentApproval';
import { MuseumConfig } from './pages/MuseumConfig';
import { PartnershipContract } from './pages/PartnershipContract';
import type { User, Role } from './types';

// ─── Route Definitions ──────────────────────────────────────────────────────

const ROUTES: Record<string, { component: React.FC; title: string; permission: string }> = {
  '/engagement': { component: EngagementHeatmap, title: 'Engagement Heatmap', permission: 'view:engagement' },
  '/revenue': { component: RevenueAttribution, title: 'Revenue Attribution', permission: 'view:revenue' },
  '/questions': { component: QuestionFrequency, title: 'Question Frequency', permission: 'view:questions' },
  '/ab-tests': { component: ABTestResults, title: 'A/B Test Results', permission: 'view:ab_tests' },
  '/narration': { component: NarrationOptimization, title: 'Narration Optimization', permission: 'view:narration' },
  '/voice-profile': { component: VoiceProfileEditor, title: 'Voice Profile Editor', permission: 'edit:voice_profile' },
  '/content': { component: ContentApproval, title: 'Content Approval', permission: 'approve:content' },
  '/config': { component: MuseumConfig, title: 'Museum Configuration', permission: 'edit:museum_config' },
  '/contract': { component: PartnershipContract, title: 'Partnership Contract', permission: 'manage:contract' },
};

// ─── Demo Users ─────────────────────────────────────────────────────────────

const DEMO_USERS: Record<Role, User> = {
  admin: {
    id: 'user-1',
    email: 'admin@museum.com',
    name: 'Alex Admin',
    role: 'admin',
    museumIds: ['museum-001', 'museum-002', 'museum-003'],
    lastLogin: Date.now(),
  },
  curator: {
    id: 'user-2',
    email: 'curator@museum.com',
    name: 'Casey Curator',
    role: 'curator',
    museumIds: ['museum-001', 'museum-002'],
    lastLogin: Date.now(),
  },
  analyst: {
    id: 'user-3',
    email: 'analyst@museum.com',
    name: 'Ana Analyst',
    role: 'analyst',
    museumIds: ['museum-001'],
    lastLogin: Date.now(),
  },
};

// ─── Dashboard Shell ────────────────────────────────────────────────────────

function DashboardShell() {
  const { user, login, isAuthenticated } = useAuth();
  const [currentPath, setCurrentPath] = useState('/engagement');

  // Auto-login as admin for demo
  useEffect(() => {
    if (!isAuthenticated) {
      login(DEMO_USERS.admin);
    }
  }, [isAuthenticated, login]);

  if (!isAuthenticated) {
    return <LoginScreen onLogin={login} />;
  }

  const route = ROUTES[currentPath];
  if (!route) {
    setCurrentPath('/engagement');
    return null;
  }

  const PageComponent = route.component;

  return (
    <Layout currentPath={currentPath} onNavigate={setCurrentPath} pageTitle={route.title}>
      <ProtectedRoute permission={route.permission as any}>
        <PageComponent />
      </ProtectedRoute>
    </Layout>
  );
}

// ─── Login Screen ───────────────────────────────────────────────────────────

function LoginScreen({ onLogin }: { onLogin: (user: User) => void }) {
  return (
    <div style={loginStyles.container}>
      <div style={loginStyles.card}>
        <h1 style={loginStyles.title}>Curator Dashboard</h1>
        <p style={loginStyles.subtitle}>Select a role to sign in</p>
        <div style={loginStyles.buttonGroup}>
          {(Object.keys(DEMO_USERS) as Role[]).map((role) => (
            <button
              key={role}
              onClick={() => onLogin(DEMO_USERS[role])}
              style={loginStyles.button}
              aria-label={`Sign in as ${role}`}
            >
              <span style={loginStyles.roleName}>{DEMO_USERS[role].name}</span>
              <span style={loginStyles.roleLabel}>{role}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

const loginStyles: Record<string, React.CSSProperties> = {
  container: { display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh', background: '#0f1117' },
  card: { background: '#16171f', borderRadius: 16, padding: '48px 40px', border: '1px solid #2a2b35', textAlign: 'center', minWidth: 360 },
  title: { fontSize: 24, fontWeight: 700, color: '#e4e4e7', marginBottom: 8 },
  subtitle: { fontSize: 14, color: '#71717a', marginBottom: 32 },
  buttonGroup: { display: 'flex', flexDirection: 'column', gap: 12 },
  button: { padding: '14px 20px', borderRadius: 10, border: '1px solid #2a2b35', background: '#1a1b25', cursor: 'pointer', textAlign: 'left' as const, display: 'flex', justifyContent: 'space-between', alignItems: 'center' },
  roleName: { fontSize: 15, fontWeight: 600, color: '#e4e4e7' },
  roleLabel: { fontSize: 12, color: '#a78bfa', textTransform: 'capitalize' as const, fontWeight: 600, padding: '2px 8px', background: '#a78bfa20', borderRadius: 4 },
};

// ─── App Export ──────────────────────────────────────────────────────────────

export default function App() {
  return (
    <AuthProvider>
      <DashboardShell />
    </AuthProvider>
  );
}
