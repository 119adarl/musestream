// =============================================================================
// D15 Content Approval Workflow
// HARD CONSTRAINT: Approved narration content cannot be auto-overwritten.
// Only curator/admin can create a new version which resets to draft status.
// =============================================================================

import React, { useState, useCallback } from 'react';
import { useAuth } from '../auth/AuthContext';
import { canModifyContent, canAutoOverwrite } from '../auth/rbac';
import type { ContentItem, ContentStatus } from '../types';

// ─── Simulated Data ─────────────────────────────────────────────────────────

function generateContent(): ContentItem[] {
  const statuses: ContentStatus[] = ['approved', 'pending_review', 'draft', 'rejected', 'approved', 'pending_review', 'approved', 'draft'];
  const exhibits = ['Starry Night', 'Mona Lisa', 'Persistence of Memory', 'Girl with a Pearl Earring', 'The Great Wave', 'Water Lilies', 'Birth of Venus', 'American Gothic'];

  return exhibits.map((title, i) => ({
    id: `content-${i + 1}`,
    museumId: 'museum-001',
    exhibitId: `e${i + 1}`,
    exhibitTitle: title,
    type: 'narration',
    content: `This is the narration content for ${title}. It describes the artwork's history, technique, and cultural significance in the museum's approved voice.`,
    version: 1 + Math.floor(Math.random() * 4),
    status: statuses[i],
    isLocked: statuses[i] === 'approved', // Approved = locked
    createdBy: 'ai-d13@system',
    createdAt: Date.now() - Math.random() * 30 * 86400000,
    reviewedBy: statuses[i] !== 'draft' ? 'curator@museum.com' : undefined,
    reviewedAt: statuses[i] !== 'draft' ? Date.now() - Math.random() * 7 * 86400000 : undefined,
    rejectionReason: statuses[i] === 'rejected' ? 'Tone does not match approved voice profile' : undefined,
  }));
}

const STATUS_CONFIG: Record<ContentStatus, { bg: string; color: string; label: string }> = {
  draft: { bg: '#71717a20', color: '#71717a', label: 'Draft' },
  pending_review: { bg: '#facc1520', color: '#facc15', label: 'Pending Review' },
  approved: { bg: '#22c55e20', color: '#22c55e', label: 'Approved' },
  rejected: { bg: '#ef444420', color: '#ef4444', label: 'Rejected' },
  archived: { bg: '#52525b20', color: '#52525b', label: 'Archived' },
};

// ─── Component ──────────────────────────────────────────────────────────────

export function ContentApproval() {
  const { user, checkPermission } = useAuth();
  const [items, setItems] = useState<ContentItem[]>(generateContent);
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [autoOverwriteAttempt, setAutoOverwriteAttempt] = useState<string | null>(null);

  const canApprove = checkPermission('approve:content');
  const canReject = checkPermission('reject:content');

  const filtered = filterStatus === 'all'
    ? items
    : items.filter((i) => i.status === filterStatus);

  const handleApprove = useCallback((id: string) => {
    setItems((prev) =>
      prev.map((item) =>
        item.id === id
          ? { ...item, status: 'approved' as ContentStatus, isLocked: true, reviewedBy: user?.email, reviewedAt: Date.now() }
          : item
      )
    );
  }, [user]);

  const handleReject = useCallback((id: string, reason: string) => {
    setItems((prev) =>
      prev.map((item) =>
        item.id === id
          ? { ...item, status: 'rejected' as ContentStatus, isLocked: false, reviewedBy: user?.email, reviewedAt: Date.now(), rejectionReason: reason }
          : item
      )
    );
  }, [user]);

  const handleCreateNewVersion = useCallback((id: string) => {
    setItems((prev) =>
      prev.map((item) =>
        item.id === id
          ? {
              ...item,
              version: item.version + 1,
              status: 'draft' as ContentStatus,
              isLocked: false,
              reviewedBy: undefined,
              reviewedAt: undefined,
              createdBy: user?.email || '',
              createdAt: Date.now(),
              previousVersionId: item.id,
            }
          : item
      )
    );
  }, [user]);

  /**
   * Simulate an automated system attempting to overwrite content.
   * HARD CONSTRAINT: Must fail for approved/locked content.
   */
  const simulateAutoOverwrite = useCallback((id: string) => {
    const item = items.find((i) => i.id === id);
    if (!item) return;

    const allowed = canAutoOverwrite(item.status, item.isLocked);
    setAutoOverwriteAttempt(id);

    if (!allowed) {
      // Hard constraint enforced — auto-overwrite blocked
      setTimeout(() => setAutoOverwriteAttempt(null), 3000);
    }
  }, [items]);

  return (
    <div>
      {/* Hard constraint banner */}
      <div style={styles.constraintBanner} role="alert">
        <span style={styles.lockIcon}>🔒</span>
        <div>
          <strong>Hard Constraint Active:</strong> Approved narration content cannot be auto-overwritten.
          Only curators/admins can create a new version, which resets to draft status for re-review.
        </div>
      </div>

      {/* Summary */}
      <div style={styles.summaryRow}>
        <SummaryCard label="Approved" count={items.filter((i) => i.status === 'approved').length} color="#22c55e" />
        <SummaryCard label="Pending" count={items.filter((i) => i.status === 'pending_review').length} color="#facc15" />
        <SummaryCard label="Draft" count={items.filter((i) => i.status === 'draft').length} color="#71717a" />
        <SummaryCard label="Rejected" count={items.filter((i) => i.status === 'rejected').length} color="#ef4444" />
      </div>

      {/* Filter */}
      <div style={styles.controls}>
        <select value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)} style={styles.select} aria-label="Filter by status">
          <option value="all">All Content</option>
          <option value="pending_review">Pending Review</option>
          <option value="approved">Approved</option>
          <option value="draft">Draft</option>
          <option value="rejected">Rejected</option>
        </select>
      </div>

      {/* Content List */}
      <div style={styles.list}>
        {filtered.map((item) => {
          const expanded = expandedId === item.id;
          const config = STATUS_CONFIG[item.status];
          const modCheck = canModifyContent(user, item.status, item.isLocked);
          const isAutoOverwriteBlocked = autoOverwriteAttempt === item.id && !canAutoOverwrite(item.status, item.isLocked);

          return (
            <div key={item.id} style={{ ...styles.card, borderLeftColor: config.color, borderLeftWidth: 3 }}>
              <button onClick={() => setExpandedId(expanded ? null : item.id)} style={styles.cardHeader} aria-expanded={expanded}>
                <div>
                  <div style={styles.headerTop}>
                    <span style={styles.exhibitTitle}>{item.exhibitTitle}</span>
                    {item.isLocked && <span style={styles.lockedIcon} title="Locked — approved content">🔒</span>}
                  </div>
                  <div style={styles.metaRow}>
                    <span style={{ ...styles.statusBadge, background: config.bg, color: config.color }}>{config.label}</span>
                    <span style={styles.version}>v{item.version}</span>
                    <span style={styles.type}>{item.type}</span>
                  </div>
                </div>
                <span style={styles.expandIcon}>{expanded ? '▲' : '▼'}</span>
              </button>

              {expanded && (
                <div style={styles.cardBody}>
                  {/* Auto-overwrite attempt feedback */}
                  {isAutoOverwriteBlocked && (
                    <div style={styles.blockBanner} role="alert">
                      ⛔ AUTO-OVERWRITE BLOCKED — Hard constraint enforced. Approved content cannot be automatically modified.
                    </div>
                  )}

                  {/* Content */}
                  <div style={styles.contentBox}>
                    <span style={styles.contentLabel}>Narration Content</span>
                    <p style={styles.contentText}>{item.content}</p>
                  </div>

                  {/* Meta */}
                  <div style={styles.metaGrid}>
                    <div style={styles.metaItem}><span style={styles.metaKey}>Created by</span><span style={styles.metaVal}>{item.createdBy}</span></div>
                    <div style={styles.metaItem}><span style={styles.metaKey}>Created</span><span style={styles.metaVal}>{new Date(item.createdAt).toLocaleDateString()}</span></div>
                    {item.reviewedBy && <div style={styles.metaItem}><span style={styles.metaKey}>Reviewed by</span><span style={styles.metaVal}>{item.reviewedBy}</span></div>}
                    {item.rejectionReason && <div style={styles.metaItem}><span style={styles.metaKey}>Rejection reason</span><span style={{ ...styles.metaVal, color: '#ef4444' }}>{item.rejectionReason}</span></div>}
                    <div style={styles.metaItem}><span style={styles.metaKey}>Locked</span><span style={styles.metaVal}>{item.isLocked ? 'Yes' : 'No'}</span></div>
                    <div style={styles.metaItem}><span style={styles.metaKey}>Can modify</span><span style={{ ...styles.metaVal, color: modCheck.allowed ? '#22c55e' : '#ef4444' }}>{modCheck.reason}</span></div>
                  </div>

                  {/* Actions */}
                  <div style={styles.actions}>
                    {canApprove && item.status === 'pending_review' && (
                      <button onClick={() => handleApprove(item.id)} style={styles.approveBtn}>Approve & Lock</button>
                    )}
                    {canReject && item.status === 'pending_review' && (
                      <button onClick={() => handleReject(item.id, 'Does not match voice profile')} style={styles.rejectBtn}>Reject</button>
                    )}
                    {item.isLocked && modCheck.allowed && (
                      <button onClick={() => handleCreateNewVersion(item.id)} style={styles.versionBtn}>Create New Version (Unlocks)</button>
                    )}
                    <button onClick={() => simulateAutoOverwrite(item.id)} style={styles.testBtn} title="Simulate an automated system trying to overwrite this content">
                      Test Auto-Overwrite
                    </button>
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

function SummaryCard({ label, count, color }: { label: string; count: number; color: string }) {
  return (
    <div style={{ ...summaryStyles.card, borderTop: `3px solid ${color}` }}>
      <span style={summaryStyles.label}>{label}</span>
      <span style={{ ...summaryStyles.value, color }}>{count}</span>
    </div>
  );
}

const summaryStyles: Record<string, React.CSSProperties> = {
  card: { flex: 1, background: '#16171f', borderRadius: 10, padding: '16px 20px', border: '1px solid #2a2b35' },
  label: { fontSize: 12, color: '#71717a', display: 'block', marginBottom: 4 },
  value: { fontSize: 28, fontWeight: 700 },
};

const styles: Record<string, React.CSSProperties> = {
  constraintBanner: { display: 'flex', alignItems: 'flex-start', gap: 10, padding: 16, background: '#f9731615', border: '1px solid #f97316', borderRadius: 10, marginBottom: 24, fontSize: 14, color: '#f97316', lineHeight: '1.5' },
  lockIcon: { fontSize: 20 },
  summaryRow: { display: 'flex', gap: 16, marginBottom: 24 },
  controls: { marginBottom: 20 },
  select: { padding: '8px 12px', borderRadius: 6, border: '1px solid #2a2b35', background: '#16171f', color: '#e4e4e7', fontSize: 13 },
  list: { display: 'flex', flexDirection: 'column', gap: 12 },
  card: { background: '#16171f', borderRadius: 10, border: '1px solid #2a2b35', overflow: 'hidden', borderLeftStyle: 'solid' },
  cardHeader: { width: '100%', display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '16px 20px', border: 'none', background: 'transparent', cursor: 'pointer', textAlign: 'left' as const },
  headerTop: { display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 },
  exhibitTitle: { fontSize: 15, fontWeight: 600, color: '#e4e4e7' },
  lockedIcon: { fontSize: 14 },
  metaRow: { display: 'flex', gap: 8, alignItems: 'center' },
  statusBadge: { fontSize: 11, fontWeight: 600, padding: '2px 8px', borderRadius: 4, textTransform: 'capitalize' as const },
  version: { fontSize: 11, color: '#71717a', fontFamily: 'monospace' },
  type: { fontSize: 11, color: '#52525b', textTransform: 'capitalize' as const },
  expandIcon: { color: '#71717a', fontSize: 12 },
  cardBody: { padding: '0 20px 20px', borderTop: '1px solid #2a2b35' },
  blockBanner: { marginTop: 16, padding: 12, background: '#ef444420', border: '1px solid #ef4444', borderRadius: 8, fontSize: 13, color: '#ef4444', fontWeight: 700 },
  contentBox: { marginTop: 16, padding: 16, background: '#1a1b25', borderRadius: 8 },
  contentLabel: { fontSize: 11, color: '#71717a', textTransform: 'uppercase' as const, letterSpacing: 0.5, fontWeight: 600, display: 'block', marginBottom: 8 },
  contentText: { fontSize: 14, color: '#d4d4d8', lineHeight: '1.7', margin: 0 },
  metaGrid: { display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '8px 24px', marginTop: 16 },
  metaItem: { display: 'flex', flexDirection: 'column', gap: 2 },
  metaKey: { fontSize: 11, color: '#52525b', textTransform: 'uppercase' as const },
  metaVal: { fontSize: 13, color: '#a1a1aa' },
  actions: { display: 'flex', gap: 12, marginTop: 20, flexWrap: 'wrap' as const },
  approveBtn: { padding: '10px 24px', borderRadius: 8, border: 'none', background: '#22c55e', color: '#fff', fontSize: 14, fontWeight: 600, cursor: 'pointer' },
  rejectBtn: { padding: '10px 24px', borderRadius: 8, border: '1px solid #ef4444', background: 'transparent', color: '#ef4444', fontSize: 14, fontWeight: 600, cursor: 'pointer' },
  versionBtn: { padding: '10px 24px', borderRadius: 8, border: '1px solid #a78bfa', background: 'transparent', color: '#a78bfa', fontSize: 14, fontWeight: 600, cursor: 'pointer' },
  testBtn: { padding: '10px 24px', borderRadius: 8, border: '1px solid #52525b', background: 'transparent', color: '#71717a', fontSize: 13, cursor: 'pointer' },
};
