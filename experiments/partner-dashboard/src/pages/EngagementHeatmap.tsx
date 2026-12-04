// =============================================================================
// D15 Engagement Heatmap View
// Visualizes per-exhibit engagement data from D5 Engagement Intelligence
// =============================================================================

import React, { useState, useMemo } from 'react';
import type { EngagementCell } from '../types';

// ─── Simulated Data ─────────────────────────────────────────────────────────

function generateHeatmapData(): EngagementCell[] {
  const exhibits = [
    { id: 'e1', title: 'Starry Night', room: 'Gallery A' },
    { id: 'e2', title: 'Mona Lisa', room: 'Gallery A' },
    { id: 'e3', title: 'The Persistence of Memory', room: 'Gallery B' },
    { id: 'e4', title: 'Girl with a Pearl Earring', room: 'Gallery B' },
    { id: 'e5', title: 'The Great Wave', room: 'Gallery C' },
    { id: 'e6', title: 'Water Lilies', room: 'Gallery C' },
    { id: 'e7', title: 'The Birth of Venus', room: 'Gallery D' },
    { id: 'e8', title: 'American Gothic', room: 'Gallery D' },
    { id: 'e9', title: 'The Scream', room: 'Gallery E' },
    { id: 'e10', title: 'Guernica', room: 'Gallery E' },
  ];

  return exhibits.map((ex) => ({
    exhibitId: ex.id,
    exhibitTitle: ex.title,
    room: ex.room,
    dwellTimeAvgS: 30 + Math.random() * 150,
    skipRate: Math.random() * 0.4,
    emotionalPeak: 0.3 + Math.random() * 0.7,
    qaTriggersPerVisit: Math.random() * 3,
    engagementScore: 0.2 + Math.random() * 0.8,
    visitorCount: Math.floor(50 + Math.random() * 500),
    trend: (['rising', 'stable', 'declining'] as const)[Math.floor(Math.random() * 3)],
  }));
}

// ─── Helpers ────────────────────────────────────────────────────────────────

function scoreColor(score: number): string {
  if (score >= 0.8) return '#22c55e';
  if (score >= 0.6) return '#a3e635';
  if (score >= 0.4) return '#facc15';
  if (score >= 0.2) return '#f97316';
  return '#ef4444';
}

const TREND_ICON: Record<string, string> = { rising: '↑', stable: '→', declining: '↓' };
const TREND_COLOR: Record<string, string> = { rising: '#22c55e', stable: '#a1a1aa', declining: '#ef4444' };

type SortKey = 'engagementScore' | 'dwellTimeAvgS' | 'skipRate' | 'visitorCount';

// ─── Component ──────────────────────────────────────────────────────────────

export function EngagementHeatmap() {
  const [data] = useState<EngagementCell[]>(generateHeatmapData);
  const [sortBy, setSortBy] = useState<SortKey>('engagementScore');
  const [filterRoom, setFilterRoom] = useState<string>('all');

  const rooms = useMemo(() => ['all', ...new Set(data.map((d) => d.room))], [data]);

  const sorted = useMemo(() => {
    let filtered = filterRoom === 'all' ? data : data.filter((d) => d.room === filterRoom);
    return [...filtered].sort((a, b) => {
      if (sortBy === 'skipRate') return a[sortBy] - b[sortBy];
      return b[sortBy] - a[sortBy];
    });
  }, [data, sortBy, filterRoom]);

  return (
    <div>
      {/* Controls */}
      <div style={styles.controls}>
        <div style={styles.controlGroup}>
          <label style={styles.label}>Room</label>
          <select
            value={filterRoom}
            onChange={(e) => setFilterRoom(e.target.value)}
            style={styles.select}
            aria-label="Filter by room"
          >
            {rooms.map((r) => (
              <option key={r} value={r}>{r === 'all' ? 'All Rooms' : r}</option>
            ))}
          </select>
        </div>
        <div style={styles.controlGroup}>
          <label style={styles.label}>Sort by</label>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortKey)}
            style={styles.select}
            aria-label="Sort exhibits"
          >
            <option value="engagementScore">Engagement Score</option>
            <option value="dwellTimeAvgS">Dwell Time</option>
            <option value="skipRate">Skip Rate</option>
            <option value="visitorCount">Visitor Count</option>
          </select>
        </div>
      </div>

      {/* Summary cards */}
      <div style={styles.summaryRow}>
        <SummaryCard label="Avg Engagement" value={`${(data.reduce((a, d) => a + d.engagementScore, 0) / data.length * 100).toFixed(0)}%`} color="#a78bfa" />
        <SummaryCard label="Avg Dwell" value={`${(data.reduce((a, d) => a + d.dwellTimeAvgS, 0) / data.length).toFixed(0)}s`} color="#38bdf8" />
        <SummaryCard label="Avg Skip Rate" value={`${(data.reduce((a, d) => a + d.skipRate, 0) / data.length * 100).toFixed(1)}%`} color="#f97316" />
        <SummaryCard label="Total Visitors" value={`${data.reduce((a, d) => a + d.visitorCount, 0).toLocaleString()}`} color="#22c55e" />
      </div>

      {/* Heatmap table */}
      <div style={styles.tableContainer} role="table" aria-label="Engagement heatmap">
        <div style={styles.tableHeader} role="row">
          <span style={{ ...styles.headerCell, flex: 2 }}>Exhibit</span>
          <span style={styles.headerCell}>Room</span>
          <span style={styles.headerCell}>Score</span>
          <span style={styles.headerCell}>Dwell</span>
          <span style={styles.headerCell}>Skip</span>
          <span style={styles.headerCell}>Emotion</span>
          <span style={styles.headerCell}>Q&A</span>
          <span style={styles.headerCell}>Visitors</span>
          <span style={styles.headerCell}>Trend</span>
        </div>
        {sorted.map((cell) => (
          <div key={cell.exhibitId} style={styles.tableRow} role="row">
            <span style={{ ...styles.cell, flex: 2, fontWeight: 600 }}>{cell.exhibitTitle}</span>
            <span style={styles.cell}>{cell.room}</span>
            <span style={styles.cell}>
              <span style={{ ...styles.scoreBadge, background: scoreColor(cell.engagementScore) + '20', color: scoreColor(cell.engagementScore) }}>
                {(cell.engagementScore * 100).toFixed(0)}%
              </span>
            </span>
            <span style={styles.cell}>{cell.dwellTimeAvgS.toFixed(0)}s</span>
            <span style={{ ...styles.cell, color: cell.skipRate > 0.3 ? '#ef4444' : '#a1a1aa' }}>
              {(cell.skipRate * 100).toFixed(1)}%
            </span>
            <span style={styles.cell}>
              <span style={styles.emotionBar}>
                <span style={{ ...styles.emotionFill, width: `${cell.emotionalPeak * 100}%` }} />
              </span>
            </span>
            <span style={styles.cell}>{cell.qaTriggersPerVisit.toFixed(1)}</span>
            <span style={styles.cell}>{cell.visitorCount}</span>
            <span style={{ ...styles.cell, color: TREND_COLOR[cell.trend], fontWeight: 700 }}>
              {TREND_ICON[cell.trend]} {cell.trend}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

function SummaryCard({ label, value, color }: { label: string; value: string; color: string }) {
  return (
    <div style={{ ...styles.summaryCard, borderTop: `3px solid ${color}` }} role="status" aria-label={`${label}: ${value}`}>
      <span style={styles.summaryLabel}>{label}</span>
      <span style={{ ...styles.summaryValue, color }}>{value}</span>
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  controls: { display: 'flex', gap: 16, marginBottom: 20 },
  controlGroup: { display: 'flex', flexDirection: 'column', gap: 4 },
  label: { fontSize: 11, color: '#71717a', textTransform: 'uppercase', letterSpacing: 1 },
  select: { padding: '8px 12px', borderRadius: 6, border: '1px solid #2a2b35', background: '#16171f', color: '#e4e4e7', fontSize: 13 },
  summaryRow: { display: 'flex', gap: 16, marginBottom: 24 },
  summaryCard: { flex: 1, background: '#16171f', borderRadius: 10, padding: '16px 20px', border: '1px solid #2a2b35' },
  summaryLabel: { fontSize: 12, color: '#71717a', display: 'block', marginBottom: 4 },
  summaryValue: { fontSize: 24, fontWeight: 700 },
  tableContainer: { background: '#16171f', borderRadius: 10, border: '1px solid #2a2b35', overflow: 'hidden' },
  tableHeader: { display: 'flex', padding: '12px 16px', borderBottom: '1px solid #2a2b35', background: '#1a1b25' },
  headerCell: { flex: 1, fontSize: 11, color: '#71717a', textTransform: 'uppercase', letterSpacing: 0.5, fontWeight: 600 },
  tableRow: { display: 'flex', padding: '12px 16px', borderBottom: '1px solid #1e1f2e', alignItems: 'center', transition: 'background 0.1s' },
  cell: { flex: 1, fontSize: 13, color: '#d4d4d8' },
  scoreBadge: { padding: '2px 8px', borderRadius: 4, fontSize: 12, fontWeight: 700 },
  emotionBar: { width: 60, height: 6, borderRadius: 3, background: '#2a2b35', overflow: 'hidden', display: 'inline-block' },
  emotionFill: { height: '100%', borderRadius: 3, background: '#f59e0b' },
};
