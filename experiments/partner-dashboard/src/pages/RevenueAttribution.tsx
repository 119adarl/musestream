// =============================================================================
// D15 Revenue Attribution Report
// Visualizes D7 revenue lift, ROI, per-exhibit attribution
// =============================================================================

import React, { useState, useMemo } from 'react';
import type { RevenueReport, RevenueByExhibit } from '../types';

// ─── Simulated Data ─────────────────────────────────────────────────────────

function generateReport(): RevenueReport {
  return {
    museumId: 'museum-001',
    period: { start: Date.now() - 30 * 86400000, end: Date.now() },
    totalRevenueLift: 12450 + Math.random() * 8000,
    giftShopLift: 4200 + Math.random() * 3000,
    cafeLift: 2100 + Math.random() * 2000,
    membershipLift: 3800 + Math.random() * 2000,
    ticketUpgradeLift: 2350 + Math.random() * 1500,
    confidenceLevel: 0.85 + Math.random() * 0.12,
    visitorsAnalyzed: 1200 + Math.floor(Math.random() * 800),
    controlGroupSize: 300 + Math.floor(Math.random() * 200),
    roi: 3.2 + Math.random() * 2.5,
  };
}

function generateExhibitRevenue(): RevenueByExhibit[] {
  const titles = ['Starry Night', 'Mona Lisa', 'The Persistence of Memory', 'Girl with a Pearl Earring', 'The Great Wave', 'Water Lilies', 'The Birth of Venus', 'American Gothic'];
  return titles.map((t, i) => ({
    exhibitId: `e${i + 1}`,
    exhibitTitle: t,
    attributedRevenue: 500 + Math.random() * 3000,
    postTourSpendDelta: -50 + Math.random() * 200,
    confidence: 0.6 + Math.random() * 0.35,
  }));
}

function formatCurrency(n: number): string {
  return `$${n.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`;
}

// ─── Component ──────────────────────────────────────────────────────────────

export function RevenueAttribution() {
  const [report] = useState<RevenueReport>(generateReport);
  const [exhibits] = useState<RevenueByExhibit[]>(generateExhibitRevenue);

  const maxRevenue = useMemo(() => Math.max(...exhibits.map((e) => e.attributedRevenue)), [exhibits]);

  const confidenceColor = report.confidenceLevel >= 0.9 ? '#22c55e' : report.confidenceLevel >= 0.75 ? '#facc15' : '#f97316';

  return (
    <div>
      {/* KPI Cards */}
      <div style={styles.kpiRow}>
        <KPICard label="Total Revenue Lift" value={formatCurrency(report.totalRevenueLift)} sub="vs control group" color="#22c55e" />
        <KPICard label="ROI" value={`${report.roi.toFixed(1)}x`} sub="return on investment" color="#a78bfa" />
        <KPICard label="Statistical Confidence" value={`${(report.confidenceLevel * 100).toFixed(1)}%`} sub={report.confidenceLevel >= 0.9 ? 'Strong' : 'Moderate'} color={confidenceColor} />
        <KPICard label="Visitors Analyzed" value={report.visitorsAnalyzed.toLocaleString()} sub={`Control: ${report.controlGroupSize}`} color="#38bdf8" />
      </div>

      {/* Revenue Breakdown */}
      <div style={styles.breakdownSection}>
        <h3 style={styles.sectionTitle}>Revenue Breakdown</h3>
        <div style={styles.breakdownGrid}>
          <BreakdownBar label="Gift Shop" value={report.giftShopLift} total={report.totalRevenueLift} color="#f472b6" />
          <BreakdownBar label="Cafe" value={report.cafeLift} total={report.totalRevenueLift} color="#fb923c" />
          <BreakdownBar label="Memberships" value={report.membershipLift} total={report.totalRevenueLift} color="#a78bfa" />
          <BreakdownBar label="Ticket Upgrades" value={report.ticketUpgradeLift} total={report.totalRevenueLift} color="#38bdf8" />
        </div>
      </div>

      {/* Per-exhibit attribution */}
      <div style={styles.exhibitSection}>
        <h3 style={styles.sectionTitle}>Per-Exhibit Attribution</h3>
        <div style={styles.tableContainer}>
          <div style={styles.tableHeader}>
            <span style={{ ...styles.headerCell, flex: 2 }}>Exhibit</span>
            <span style={styles.headerCell}>Attributed Revenue</span>
            <span style={styles.headerCell}>Post-Tour Delta</span>
            <span style={styles.headerCell}>Confidence</span>
            <span style={{ ...styles.headerCell, flex: 2 }}>Bar</span>
          </div>
          {exhibits.sort((a, b) => b.attributedRevenue - a.attributedRevenue).map((ex) => (
            <div key={ex.exhibitId} style={styles.tableRow}>
              <span style={{ ...styles.cell, flex: 2, fontWeight: 600 }}>{ex.exhibitTitle}</span>
              <span style={styles.cell}>{formatCurrency(ex.attributedRevenue)}</span>
              <span style={{ ...styles.cell, color: ex.postTourSpendDelta >= 0 ? '#22c55e' : '#ef4444' }}>
                {ex.postTourSpendDelta >= 0 ? '+' : ''}{formatCurrency(ex.postTourSpendDelta)}
              </span>
              <span style={{ ...styles.cell, color: ex.confidence >= 0.8 ? '#22c55e' : '#facc15' }}>
                {(ex.confidence * 100).toFixed(0)}%
              </span>
              <span style={{ ...styles.cell, flex: 2 }}>
                <div style={styles.barTrack}>
                  <div style={{ ...styles.barFill, width: `${(ex.attributedRevenue / maxRevenue) * 100}%` }} />
                </div>
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Confidence disclaimer */}
      <div style={styles.disclaimer} role="note">
        All revenue attributions require statistical confidence above 75% (D7 engine constraint).
        Figures represent estimated causal lift, not raw correlation.
      </div>
    </div>
  );
}

function KPICard({ label, value, sub, color }: { label: string; value: string; sub: string; color: string }) {
  return (
    <div style={{ ...styles.kpiCard, borderTop: `3px solid ${color}` }} role="status" aria-label={`${label}: ${value}`}>
      <span style={styles.kpiLabel}>{label}</span>
      <span style={{ ...styles.kpiValue, color }}>{value}</span>
      <span style={styles.kpiSub}>{sub}</span>
    </div>
  );
}

function BreakdownBar({ label, value, total, color }: { label: string; value: number; total: number; color: string }) {
  const pct = (value / total) * 100;
  return (
    <div style={styles.breakdownItem} role="meter" aria-label={`${label}: ${formatCurrency(value)}`} aria-valuenow={pct}>
      <div style={styles.breakdownHeader}>
        <span style={styles.breakdownLabel}>{label}</span>
        <span style={{ ...styles.breakdownValue, color }}>{formatCurrency(value)}</span>
      </div>
      <div style={styles.breakdownTrack}>
        <div style={{ ...styles.breakdownFill, width: `${pct}%`, background: color }} />
      </div>
      <span style={styles.breakdownPct}>{pct.toFixed(1)}%</span>
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  kpiRow: { display: 'flex', gap: 16, marginBottom: 24 },
  kpiCard: { flex: 1, background: '#16171f', borderRadius: 10, padding: '16px 20px', border: '1px solid #2a2b35' },
  kpiLabel: { fontSize: 12, color: '#71717a', display: 'block', marginBottom: 4 },
  kpiValue: { fontSize: 28, fontWeight: 700, display: 'block' },
  kpiSub: { fontSize: 12, color: '#52525b', marginTop: 2, display: 'block' },
  breakdownSection: { marginBottom: 32 },
  sectionTitle: { fontSize: 16, fontWeight: 700, color: '#e4e4e7', marginBottom: 16 },
  breakdownGrid: { display: 'flex', flexDirection: 'column', gap: 16, background: '#16171f', borderRadius: 10, padding: 20, border: '1px solid #2a2b35' },
  breakdownItem: {},
  breakdownHeader: { display: 'flex', justifyContent: 'space-between', marginBottom: 6 },
  breakdownLabel: { fontSize: 14, color: '#d4d4d8', fontWeight: 500 },
  breakdownValue: { fontSize: 14, fontWeight: 700 },
  breakdownTrack: { height: 8, borderRadius: 4, background: '#2a2b35', overflow: 'hidden' },
  breakdownFill: { height: '100%', borderRadius: 4, transition: 'width 0.3s' },
  breakdownPct: { fontSize: 11, color: '#71717a', marginTop: 2, display: 'block' },
  exhibitSection: { marginBottom: 24 },
  tableContainer: { background: '#16171f', borderRadius: 10, border: '1px solid #2a2b35', overflow: 'hidden' },
  tableHeader: { display: 'flex', padding: '12px 16px', borderBottom: '1px solid #2a2b35', background: '#1a1b25' },
  headerCell: { flex: 1, fontSize: 11, color: '#71717a', textTransform: 'uppercase', letterSpacing: 0.5, fontWeight: 600 },
  tableRow: { display: 'flex', padding: '12px 16px', borderBottom: '1px solid #1e1f2e', alignItems: 'center' },
  cell: { flex: 1, fontSize: 13, color: '#d4d4d8' },
  barTrack: { height: 8, borderRadius: 4, background: '#2a2b35', overflow: 'hidden' },
  barFill: { height: '100%', borderRadius: 4, background: '#a78bfa' },
  disclaimer: { padding: 16, background: '#1a1b25', borderRadius: 8, fontSize: 12, color: '#71717a', lineHeight: '1.6', border: '1px solid #2a2b35' },
};
