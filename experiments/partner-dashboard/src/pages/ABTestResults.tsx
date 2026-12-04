// =============================================================================
// D15 A/B Test Results Page
// Displays D8 narration A/B tests with statistical significance
// =============================================================================

import React, { useState } from 'react';
import type { ABTest, ABTestStatus } from '../types';

// ─── Simulated Data ─────────────────────────────────────────────────────────

function generateTests(): ABTest[] {
  const configs = [
    { name: 'Scholarly vs Casual Tone', exhibit: 'Starry Night' },
    { name: 'Short vs Extended Narration', exhibit: 'Mona Lisa' },
    { name: 'Emotional vs Factual Opening', exhibit: 'The Great Wave' },
    { name: 'Interactive Pause Test', exhibit: 'Water Lilies' },
    { name: 'Complexity Level Comparison', exhibit: 'Guernica' },
  ];

  return configs.map((c, i) => {
    const status: ABTestStatus = i < 2 ? 'completed' : i < 4 ? 'running' : 'draft';
    const sig = status === 'completed' ? 0.85 + Math.random() * 0.14 : Math.random() * 0.8;
    return {
      id: `ab-${i + 1}`,
      museumId: 'museum-001',
      exhibitId: `e${i + 1}`,
      exhibitTitle: c.exhibit,
      name: c.name,
      description: `Testing ${c.name.toLowerCase()} on ${c.exhibit}`,
      status,
      variantA: {
        id: `v-${i}-a`,
        label: 'Variant A (Control)',
        narrationText: 'Original narration text for this exhibit...',
        tone: 'scholarly',
        complexity: 0.6 + Math.random() * 0.3,
        engagementScore: 0.5 + Math.random() * 0.3,
        completionRate: 0.6 + Math.random() * 0.3,
        avgDwellTimeS: 60 + Math.random() * 80,
        sampleCount: Math.floor(100 + Math.random() * 400),
      },
      variantB: {
        id: `v-${i}-b`,
        label: 'Variant B (Challenger)',
        narrationText: 'Alternative narration approach for this exhibit...',
        tone: i % 2 === 0 ? 'casual' : 'enthusiastic',
        complexity: 0.4 + Math.random() * 0.4,
        engagementScore: 0.5 + Math.random() * 0.4,
        completionRate: 0.5 + Math.random() * 0.4,
        avgDwellTimeS: 50 + Math.random() * 100,
        sampleCount: Math.floor(100 + Math.random() * 400),
      },
      startDate: Date.now() - (30 - i * 5) * 86400000,
      endDate: status === 'completed' ? Date.now() - i * 86400000 : undefined,
      sampleSize: Math.floor(200 + Math.random() * 800),
      winner: status === 'completed' ? (Math.random() > 0.3 ? 'B' : 'A') : undefined,
      statisticalSignificance: sig,
      createdBy: 'curator@museum.com',
    };
  });
}

const STATUS_COLOR: Record<ABTestStatus, string> = {
  draft: '#71717a',
  running: '#38bdf8',
  paused: '#f97316',
  completed: '#22c55e',
  archived: '#52525b',
};

// ─── Component ──────────────────────────────────────────────────────────────

export function ABTestResults() {
  const [tests] = useState<ABTest[]>(generateTests);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  return (
    <div>
      {/* Summary */}
      <div style={styles.summaryRow}>
        <div style={{ ...styles.card, borderTop: '3px solid #38bdf8' }}>
          <span style={styles.cardLabel}>Active Tests</span>
          <span style={{ ...styles.cardValue, color: '#38bdf8' }}>{tests.filter((t) => t.status === 'running').length}</span>
        </div>
        <div style={{ ...styles.card, borderTop: '3px solid #22c55e' }}>
          <span style={styles.cardLabel}>Completed</span>
          <span style={{ ...styles.cardValue, color: '#22c55e' }}>{tests.filter((t) => t.status === 'completed').length}</span>
        </div>
        <div style={{ ...styles.card, borderTop: '3px solid #a78bfa' }}>
          <span style={styles.cardLabel}>Total Sample Size</span>
          <span style={{ ...styles.cardValue, color: '#a78bfa' }}>{tests.reduce((a, t) => a + t.sampleSize, 0).toLocaleString()}</span>
        </div>
      </div>

      {/* Test list */}
      <div style={styles.testList}>
        {tests.map((test) => {
          const expanded = expandedId === test.id;
          const aWins = test.winner === 'A';
          const bWins = test.winner === 'B';
          return (
            <div key={test.id} style={styles.testCard}>
              <button
                onClick={() => setExpandedId(expanded ? null : test.id)}
                style={styles.testHeader}
                aria-expanded={expanded}
                aria-label={`${test.name} — ${test.status}`}
              >
                <div style={styles.testInfo}>
                  <span style={styles.testName}>{test.name}</span>
                  <span style={styles.testExhibit}>{test.exhibitTitle}</span>
                </div>
                <div style={styles.testMeta}>
                  <span style={{ ...styles.statusBadge, color: STATUS_COLOR[test.status], borderColor: STATUS_COLOR[test.status] }}>
                    {test.status}
                  </span>
                  {test.winner && (
                    <span style={{ ...styles.winnerBadge, background: '#22c55e20', color: '#22c55e' }}>
                      Winner: {test.winner}
                    </span>
                  )}
                  <span style={styles.expandIcon}>{expanded ? '▲' : '▼'}</span>
                </div>
              </button>

              {expanded && (
                <div style={styles.testBody}>
                  <div style={styles.variantComparison}>
                    {/* Variant A */}
                    <div style={{ ...styles.variantCard, borderColor: aWins ? '#22c55e' : '#2a2b35' }}>
                      <div style={styles.variantHeader}>
                        <span style={styles.variantLabel}>A — Control</span>
                        {aWins && <span style={styles.winChip}>Winner</span>}
                      </div>
                      <MetricRow label="Engagement" value={`${(test.variantA.engagementScore * 100).toFixed(1)}%`} />
                      <MetricRow label="Completion" value={`${(test.variantA.completionRate * 100).toFixed(1)}%`} />
                      <MetricRow label="Avg Dwell" value={`${test.variantA.avgDwellTimeS.toFixed(0)}s`} />
                      <MetricRow label="Tone" value={test.variantA.tone} />
                      <MetricRow label="Samples" value={test.variantA.sampleCount.toString()} />
                    </div>
                    {/* Variant B */}
                    <div style={{ ...styles.variantCard, borderColor: bWins ? '#22c55e' : '#2a2b35' }}>
                      <div style={styles.variantHeader}>
                        <span style={styles.variantLabel}>B — Challenger</span>
                        {bWins && <span style={styles.winChip}>Winner</span>}
                      </div>
                      <MetricRow label="Engagement" value={`${(test.variantB.engagementScore * 100).toFixed(1)}%`} />
                      <MetricRow label="Completion" value={`${(test.variantB.completionRate * 100).toFixed(1)}%`} />
                      <MetricRow label="Avg Dwell" value={`${test.variantB.avgDwellTimeS.toFixed(0)}s`} />
                      <MetricRow label="Tone" value={test.variantB.tone} />
                      <MetricRow label="Samples" value={test.variantB.sampleCount.toString()} />
                    </div>
                  </div>
                  <div style={styles.sigBar}>
                    <span style={styles.sigLabel}>Statistical Significance</span>
                    <div style={styles.sigTrack}>
                      <div style={{ ...styles.sigFill, width: `${test.statisticalSignificance * 100}%`, background: test.statisticalSignificance >= 0.95 ? '#22c55e' : test.statisticalSignificance >= 0.8 ? '#facc15' : '#ef4444' }} />
                    </div>
                    <span style={styles.sigValue}>{(test.statisticalSignificance * 100).toFixed(1)}%</span>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function MetricRow({ label, value }: { label: string; value: string }) {
  return (
    <div style={styles.metricRow}>
      <span style={styles.metricLabel}>{label}</span>
      <span style={styles.metricValue}>{value}</span>
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  summaryRow: { display: 'flex', gap: 16, marginBottom: 24 },
  card: { flex: 1, background: '#16171f', borderRadius: 10, padding: '16px 20px', border: '1px solid #2a2b35' },
  cardLabel: { fontSize: 12, color: '#71717a', display: 'block', marginBottom: 4 },
  cardValue: { fontSize: 28, fontWeight: 700 },
  testList: { display: 'flex', flexDirection: 'column', gap: 12 },
  testCard: { background: '#16171f', borderRadius: 10, border: '1px solid #2a2b35', overflow: 'hidden' },
  testHeader: { width: '100%', display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '16px 20px', border: 'none', background: 'transparent', cursor: 'pointer', textAlign: 'left' as const },
  testInfo: {},
  testName: { display: 'block', fontSize: 15, fontWeight: 600, color: '#e4e4e7' },
  testExhibit: { display: 'block', fontSize: 12, color: '#71717a' },
  testMeta: { display: 'flex', alignItems: 'center', gap: 10 },
  statusBadge: { fontSize: 11, fontWeight: 700, textTransform: 'uppercase' as const, padding: '3px 8px', borderRadius: 4, border: '1px solid', letterSpacing: 0.5 },
  winnerBadge: { fontSize: 11, fontWeight: 700, padding: '3px 8px', borderRadius: 4 },
  expandIcon: { color: '#71717a', fontSize: 12 },
  testBody: { padding: '0 20px 20px', borderTop: '1px solid #2a2b35' },
  variantComparison: { display: 'flex', gap: 16, marginTop: 16 },
  variantCard: { flex: 1, padding: 16, borderRadius: 8, border: '1px solid', background: '#1a1b25' },
  variantHeader: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  variantLabel: { fontSize: 14, fontWeight: 700, color: '#e4e4e7' },
  winChip: { fontSize: 10, fontWeight: 700, color: '#22c55e', background: '#22c55e15', padding: '2px 8px', borderRadius: 4, textTransform: 'uppercase' as const },
  metricRow: { display: 'flex', justifyContent: 'space-between', padding: '6px 0', borderBottom: '1px solid #2a2b35' },
  metricLabel: { fontSize: 12, color: '#71717a' },
  metricValue: { fontSize: 13, color: '#d4d4d8', fontWeight: 600 },
  sigBar: { marginTop: 16, display: 'flex', alignItems: 'center', gap: 12 },
  sigLabel: { fontSize: 12, color: '#71717a', whiteSpace: 'nowrap' as const },
  sigTrack: { flex: 1, height: 8, borderRadius: 4, background: '#2a2b35', overflow: 'hidden' },
  sigFill: { height: '100%', borderRadius: 4, transition: 'width 0.3s' },
  sigValue: { fontSize: 13, fontWeight: 700, color: '#d4d4d8', minWidth: 48, textAlign: 'right' as const },
};
