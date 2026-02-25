// =============================================================================
// D15 Narration Optimization Suggestions
// Displays D8 + D13 AI-generated improvement suggestions
// Suggestions CANNOT auto-overwrite approved content (hard constraint)
// =============================================================================

import React, { useState } from 'react';
import { useAuth } from '../auth/AuthContext';
import { canAutoOverwrite } from '../auth/rbac';
import type { NarrationSuggestion } from '../types';

// ─── Simulated Data ─────────────────────────────────────────────────────────

function generateSuggestions(): NarrationSuggestion[] {
  const types: NarrationSuggestion['improvementType'][] = ['clarity', 'engagement', 'emotional', 'factual', 'pacing'];
  const exhibits = ['Starry Night', 'Mona Lisa', 'The Great Wave', 'Water Lilies', 'Guernica', 'The Scream'];

  return exhibits.map((title, i) => ({
    id: `sug-${i + 1}`,
    exhibitId: `e${i + 1}`,
    exhibitTitle: title,
    currentNarration: `Current narration for ${title}. This is the existing approved text that describes the artwork in the museum's voice.`,
    suggestedNarration: `Improved narration for ${title}. Enhanced clarity and emotional resonance based on visitor engagement data analysis.`,
    improvementType: types[i % types.length],
    expectedLift: 5 + Math.random() * 25,
    confidence: 0.6 + Math.random() * 0.35,
    reasoning: `Analysis of ${Math.floor(100 + Math.random() * 500)} visitor sessions shows this exhibit's narration could benefit from improved ${types[i % types.length]} based on D8 scoring.`,
    status: i < 2 ? 'approved' : i < 4 ? 'pending' : 'rejected',
    createdAt: Date.now() - Math.random() * 14 * 86400000,
    reviewedBy: i < 2 ? 'curator@museum.com' : undefined,
    reviewedAt: i < 2 ? Date.now() - Math.random() * 3 * 86400000 : undefined,
  }));
}

const TYPE_COLOR: Record<string, string> = {
  clarity: '#38bdf8', engagement: '#a78bfa', emotional: '#f472b6', factual: '#22c55e', pacing: '#f97316',
};

const STATUS_STYLE: Record<string, { bg: string; color: string }> = {
  pending: { bg: '#facc1520', color: '#facc15' },
  approved: { bg: '#22c55e20', color: '#22c55e' },
  rejected: { bg: '#ef444420', color: '#ef4444' },
  applied: { bg: '#38bdf820', color: '#38bdf8' },
};

// ─── Component ──────────────────────────────────────────────────────────────

export function NarrationOptimization() {
  const { user, checkPermission } = useAuth();
  const [suggestions, setSuggestions] = useState<NarrationSuggestion[]>(generateSuggestions);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [filterStatus, setFilterStatus] = useState<string>('all');

  const canApprove = checkPermission('approve:content');

  const filtered = filterStatus === 'all'
    ? suggestions
    : suggestions.filter((s) => s.status === filterStatus);

  const handleReview = (id: string, action: 'approved' | 'rejected') => {
    setSuggestions((prev) =>
      prev.map((s) =>
        s.id === id
          ? { ...s, status: action, reviewedBy: user?.email, reviewedAt: Date.now() }
          : s
      )
    );
  };

  return (
    <div>
      {/* Filter */}
      <div style={styles.controls}>
        <select value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)} style={styles.select} aria-label="Filter by status">
          <option value="all">All Suggestions</option>
          <option value="pending">Pending Review</option>
          <option value="approved">Approved</option>
          <option value="rejected">Rejected</option>
        </select>
        <div style={styles.hardConstraintBadge} role="alert">
          <span style={styles.lockIcon}>🔒</span>
          Approved narrations cannot be auto-overwritten
        </div>
      </div>

      {/* Suggestion List */}
      <div style={styles.list}>
        {filtered.map((sug) => {
          const expanded = expandedId === sug.id;
          const isApprovedContent = sug.status === 'approved';
          const autoOverwriteAllowed = canAutoOverwrite(sug.status, isApprovedContent);

          return (
            <div key={sug.id} style={styles.card}>
              <button onClick={() => setExpandedId(expanded ? null : sug.id)} style={styles.cardHeader} aria-expanded={expanded}>
                <div>
                  <span style={styles.exhibitTitle}>{sug.exhibitTitle}</span>
                  <div style={styles.metaRow}>
                    <span style={{ ...styles.typeBadge, color: TYPE_COLOR[sug.improvementType], borderColor: TYPE_COLOR[sug.improvementType] }}>
                      {sug.improvementType}
                    </span>
                    <span style={{ ...styles.statusBadge, ...STATUS_STYLE[sug.status] }}>{sug.status}</span>
                    <span style={styles.lift}>+{sug.expectedLift.toFixed(1)}% expected lift</span>
                  </div>
                </div>
                <span style={styles.expandIcon}>{expanded ? '▲' : '▼'}</span>
              </button>

              {expanded && (
                <div style={styles.cardBody}>
                  {/* Auto-overwrite guard */}
                  {!autoOverwriteAllowed && (
                    <div style={styles.lockBanner} role="alert">
                      🔒 LOCKED — This narration is approved and cannot be auto-overwritten. A curator or admin must create a new version.
                    </div>
                  )}

                  {/* Diff view */}
                  <div style={styles.diffContainer}>
                    <div style={styles.diffPanel}>
                      <span style={styles.diffLabel}>Current</span>
                      <div style={styles.diffText}>{sug.currentNarration}</div>
                    </div>
                    <div style={styles.diffPanel}>
                      <span style={{ ...styles.diffLabel, color: '#22c55e' }}>Suggested</span>
                      <div style={styles.diffText}>{sug.suggestedNarration}</div>
                    </div>
                  </div>

                  {/* Reasoning */}
                  <div style={styles.reasoning}>
                    <span style={styles.reasonLabel}>AI Reasoning</span>
                    <p style={styles.reasonText}>{sug.reasoning}</p>
                    <span style={styles.confidence}>Confidence: {(sug.confidence * 100).toFixed(0)}%</span>
                  </div>

                  {/* Actions */}
                  {canApprove && sug.status === 'pending' && (
                    <div style={styles.actions}>
                      <button onClick={() => handleReview(sug.id, 'approved')} style={styles.approveBtn} aria-label="Approve suggestion">
                        Approve
                      </button>
                      <button onClick={() => handleReview(sug.id, 'rejected')} style={styles.rejectBtn} aria-label="Reject suggestion">
                        Reject
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  controls: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 },
  select: { padding: '8px 12px', borderRadius: 6, border: '1px solid #2a2b35', background: '#16171f', color: '#e4e4e7', fontSize: 13 },
  hardConstraintBadge: { display: 'flex', alignItems: 'center', gap: 6, padding: '6px 12px', background: '#f97316' + '15', border: '1px solid #f97316', borderRadius: 6, fontSize: 12, color: '#f97316', fontWeight: 600 },
  lockIcon: { fontSize: 14 },
  list: { display: 'flex', flexDirection: 'column', gap: 12 },
  card: { background: '#16171f', borderRadius: 10, border: '1px solid #2a2b35', overflow: 'hidden' },
  cardHeader: { width: '100%', display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '16px 20px', border: 'none', background: 'transparent', cursor: 'pointer', textAlign: 'left' as const },
  exhibitTitle: { display: 'block', fontSize: 15, fontWeight: 600, color: '#e4e4e7', marginBottom: 6 },
  metaRow: { display: 'flex', gap: 8, alignItems: 'center' },
  typeBadge: { fontSize: 11, fontWeight: 600, padding: '2px 8px', borderRadius: 4, border: '1px solid', textTransform: 'capitalize' as const },
  statusBadge: { fontSize: 11, fontWeight: 600, padding: '2px 8px', borderRadius: 4, textTransform: 'capitalize' as const },
  lift: { fontSize: 12, color: '#22c55e', fontWeight: 600 },
  expandIcon: { color: '#71717a', fontSize: 12 },
  cardBody: { padding: '0 20px 20px', borderTop: '1px solid #2a2b35' },
  lockBanner: { marginTop: 16, padding: 12, background: '#ef444415', border: '1px solid #ef4444', borderRadius: 8, fontSize: 13, color: '#ef4444', fontWeight: 600 },
  diffContainer: { display: 'flex', gap: 16, marginTop: 16 },
  diffPanel: { flex: 1, background: '#1a1b25', borderRadius: 8, padding: 12 },
  diffLabel: { fontSize: 11, color: '#71717a', textTransform: 'uppercase' as const, letterSpacing: 0.5, fontWeight: 600, display: 'block', marginBottom: 8 },
  diffText: { fontSize: 13, color: '#d4d4d8', lineHeight: '1.6' },
  reasoning: { marginTop: 16, padding: 12, background: '#1a1b25', borderRadius: 8 },
  reasonLabel: { fontSize: 11, color: '#71717a', textTransform: 'uppercase' as const, letterSpacing: 0.5, fontWeight: 600, display: 'block', marginBottom: 4 },
  reasonText: { fontSize: 13, color: '#a1a1aa', lineHeight: '1.5', margin: '4px 0 8px' },
  confidence: { fontSize: 12, color: '#a78bfa', fontWeight: 600 },
  actions: { display: 'flex', gap: 12, marginTop: 16 },
  approveBtn: { padding: '10px 24px', borderRadius: 8, border: 'none', background: '#22c55e', color: '#fff', fontSize: 14, fontWeight: 600, cursor: 'pointer' },
  rejectBtn: { padding: '10px 24px', borderRadius: 8, border: '1px solid #ef4444', background: 'transparent', color: '#ef4444', fontSize: 14, fontWeight: 600, cursor: 'pointer' },
};
