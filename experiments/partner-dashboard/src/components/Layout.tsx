// =============================================================================
// D15 Layout Shell — Dashboard frame with sidebar + content area
// =============================================================================

import React, { ReactNode } from 'react';
import { Sidebar } from './Sidebar';

interface LayoutProps {
  children: ReactNode;
  currentPath: string;
  onNavigate: (path: string) => void;
  pageTitle: string;
}

export function Layout({ children, currentPath, onNavigate, pageTitle }: LayoutProps) {
  return (
    <div style={styles.container}>
      <Sidebar currentPath={currentPath} onNavigate={onNavigate} />
      <main style={styles.main} role="main">
        <header style={styles.header}>
          <h2 style={styles.pageTitle}>{pageTitle}</h2>
        </header>
        <div style={styles.content}>{children}</div>
      </main>
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  container: {
    display: 'flex',
    minHeight: '100vh',
    background: '#0f1117',
  },
  main: {
    flex: 1,
    display: 'flex',
    flexDirection: 'column',
    overflow: 'auto',
  },
  header: {
    padding: '20px 32px 0',
    borderBottom: '1px solid #1e1f2e',
    paddingBottom: 16,
  },
  pageTitle: {
    fontSize: 22,
    fontWeight: 700,
    color: '#e4e4e7',
    margin: 0,
  },
  content: {
    flex: 1,
    padding: '24px 32px',
  },
};
