// =============================================================================
// D15 Question Frequency Dashboard
// Visualizes D4 question clusters, trends, and per-exhibit heatmap
// =============================================================================

import React, { useState, useMemo } from 'react';
import type { QuestionCluster, QuestionHeatmapCell } from '../types';

// ─── Simulated Data ─────────────────────────────────────────────────────────

const THEMES = ['Technique', 'History', 'Symbolism', 'Restoration', 'Artist Life', 'Context', 'Materials', 'Influence'];
const EXHIBITS = ['Starry Night', 'Mona Lisa', 'Persistence of Memory', 'Girl with a Pearl Earring', 'The Great Wave', 'Water Lilies', 'Birth of Venus', 'American Gothic'];

function generateClusters(): QuestionCluster[] {
  const clusters: QuestionCluster[] = [];
  EXHIBITS.forEach((title, i) => {
    const n = 2 + Math.floor(Math.random() * 3);
    for (let j = 0; j < n; j++) {
      clusters.push({
        id: `cluster-${i}-${j}`,
        exhibitId: `e${i + 1}`,
        exhibitTitle: title,
        theme: THEMES[Math.floor(Math.random() * THEMES.length)],
        frequency: Math.floor(5 + Math.random() * 200),
        topQuestions: [
          'What technique did the artist use here?',
          'How old is this piece?',
          'What is the story behind this work?',
        ].slice(0, 1 + Math.floor(Math.random() * 3)),
        trend: (['rising', 'stable', 'declining'] as const)[Math.floor(Math.random() * 3)],
        lastUpdated: Date.now() - Math.random() * 7 * 86400000,
      });
    }
  });
  return clusters;
}

function generateHeatmapCells(): QuestionHeatmapCell[] {
  return EXHIBITS.map((title, i) => ({
    exhibitId: `e${i + 1}`,
    exhibitTitle: title,
    totalQuestions: Math.floor(20 + Math.random() * 300),
    uniqueClusters: Math.floor(2 + Math.random() * 6),
    novelQuestionRate: Math.random() * 0.3,
    topTheme: THEMES[Math.floor(Math.random() * THEMES.length)],
  }));
}

const TREND_ICON: Record<string, string> = { rising: '📈', stable: '➡️', declining: '📉' };
const TREND_COLOR: Record<string, string> = { rising: '#22c55e', stable: '#a1a1aa', declining: '#ef4444' };

// ─── Component ──────────────────────────────────────────────────────────────

export function QuestionFrequency() {
  const [clusters] = useState<QuestionCluster[]>(generateClusters);
  const [heatmap] = useState<QuestionHeatmapCell[]>(generateHeatmapCells);
  const [view, setView] = useState<'clusters' | 'heatmap'>('clusters');
  const [filterTheme, setFilterTheme] = useState<string>('all');

  const themes = useMemo(() => ['all', ...new Set(clusters.map((c) => c.theme))], [clusters]);

  const filteredClusters = useMemo(() => {
    const filtered = filterTheme === 'all' ? clusters : clusters.filter((c) => c.theme === filterTheme);
    return [...filtered].sort((a, b) => b.frequency - a.frequency);
  }, [clusters, filterTheme]);

  const totalQuestions = heatmap.reduce((a, h) => a + h.totalQuestions, 0);
  const risingClusters = clusters.filter((c) => c.trend === 'rising').length;

  return (
    <div>
      {/* Summary */}
      <div style={styles.summaryRow}>
        <div style={{ ...styles.card, borderTop: '3px solid #a78bfa' }}>
          <span style={styles.cardLabel}>Total Questions</span>
          <span style={{ ...styles.cardValue, color: '#a78bfa' }}>{totalQuestions.toLocaleString()}</span>
        </div>
        <div style={{ ...styles.card, borderTop: '3px solid #22c55e' }}>
          <span style={styles.cardLabel}>Rising Clusters</span>
          <span style={{ ...styles.cardValue, color: '#22c55e' }}>{risingClusters}</span>
        </div>
        <div style={{ ...styles.card, borderTop: '3px solid #38bdf8' }}>
          <span style={styles.cardLabel}>Unique Themes</span>
          <span style={{ ...styles.cardValue, color: '#38bdf8' }}>{themes.length - 1}</span>
        </div>
      </div>

      {/* View toggle + filter */}
      <div style={styles.controls}>
        <div style={styles.tabGroup}>
          <button onClick={() => setView('clusters')} style={{ ...styles.tab, ...(view === 'clusters' ? styles.tabActive : {}) }}>Clusters</button>
          <button onClick={() => setView('heatmap')} style={{ ...styles.tab, ...(view === 'heatmap' ? styles.tabActive : {}) }}>Exhibit Heatmap</button>
        </div>
        {view === 'clusters' && (
          <select value={filterTheme} onChange={(e) => setFilterTheme(e.target.value)} style={styles.select} aria-label="Filter by theme">
            {themes.map((t) => <option key={t} value={t}>{t === 'all' ? 'All Themes' : t}</option>)}
          </select>
        )}
      </div>

      {/* Clusters view */}
      {view === 'clusters' && (
        <div style={styles.clusterGrid}>
          {filteredClusters.map((c) => (
            <div key={c.id} style={styles.clusterCard}>
              <div style={styles.clusterHeader}>
                <div>
                  <span style={styles.clusterTheme}>{c.theme}</span>
                  <span style={styles.clusterExhibit}>{c.exhibitTitle}</span>
                </div>
                <span style={{ color: TREND_COLOR[c.trend], fontSize: 20 }}>{TREND_ICON[c.trend]}</span>
              </div>
              <div style={styles.clusterFreq}>{c.frequency} questions</div>
              <div style={styles.topQuestions}>
                {c.topQuestions.map((q, i) => (
                  <div key={i} style={styles.question}>"{q}"</div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Heatmap view */}
      {view === 'heatmap' && (
        <div style={styles.tableContainer}>
          <div style={styles.tableHeader}>
            <span style={{ ...styles.headerCell, flex: 2 }}>Exhibit</span>
            <span style={styles.headerCell}>Questions</span>
            <span style={styles.headerCell}>Clusters</span>
            <span style={styles.headerCell}>Novel Rate</span>
            <span style={styles.headerCell}>Top Theme</span>
          </div>
          {heatmap.sort((a, b) => b.totalQuestions - a.totalQuestions).map((h) => (
            <div key={h.exhibitId} style={styles.tableRow}>
              <span style={{ ...styles.cell, flex: 2, fontWeight: 600 }}>{h.exhibitTitle}</span>
              <span style={styles.cell}>{h.totalQuestions}</span>
              <span style={styles.cell}>{h.uniqueClusters}</span>
              <span style={{ ...styles.cell, color: h.novelQuestionRate > 0.15 ? '#22c55e' : '#a1a1aa' }}>
                {(h.novelQuestionRate * 100).toFixed(1)}%
              </span>
              <span style={{ ...styles.cell, color: '#a78bfa' }}>{h.topTheme}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  summaryRow: { display: 'flex', gap: 16, marginBottom: 24 },
  card: { flex: 1, background: '#16171f', borderRadius: 10, padding: '16px 20px', border: '1px solid #2a2b35' },
  cardLabel: { fontSize: 12, color: '#71717a', display: 'block', marginBottom: 4 },
  cardValue: { fontSize: 28, fontWeight: 700 },
  controls: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 },
  tabGroup: { display: 'flex', gap: 4, background: '#16171f', borderRadius: 8, padding: 4, border: '1px solid #2a2b35' },
  tab: { padding: '8px 16px', border: 'none', borderRadius: 6, background: 'transparent', color: '#71717a', fontSize: 13, cursor: 'pointer', fontWeight: 500 },
  tabActive: { background: '#2a2b35', color: '#e4e4e7' },
  select: { padding: '8px 12px', borderRadius: 6, border: '1px solid #2a2b35', background: '#16171f', color: '#e4e4e7', fontSize: 13 },
  clusterGrid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: 16 },
  clusterCard: { background: '#16171f', borderRadius: 10, padding: 16, border: '1px solid #2a2b35' },
  clusterHeader: { display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 8 },
  clusterTheme: { display: 'block', fontSize: 16, fontWeight: 700, color: '#e4e4e7' },
  clusterExhibit: { display: 'block', fontSize: 12, color: '#71717a' },
  clusterFreq: { fontSize: 13, color: '#a78bfa', fontWeight: 600, marginBottom: 10 },
  topQuestions: { display: 'flex', flexDirection: 'column', gap: 6 },
  question: { fontSize: 12, color: '#a1a1aa', fontStyle: 'italic', padding: '6px 10px', background: '#1a1b25', borderRadius: 6 },
  tableContainer: { background: '#16171f', borderRadius: 10, border: '1px solid #2a2b35', overflow: 'hidden' },
  tableHeader: { display: 'flex', padding: '12px 16px', borderBottom: '1px solid #2a2b35', background: '#1a1b25' },
  headerCell: { flex: 1, fontSize: 11, color: '#71717a', textTransform: 'uppercase', letterSpacing: 0.5, fontWeight: 600 },
  tableRow: { display: 'flex', padding: '12px 16px', borderBottom: '1px solid #1e1f2e', alignItems: 'center' },
  cell: { flex: 1, fontSize: 13, color: '#d4d4d8' },
};
