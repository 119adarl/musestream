// =============================================================================
// D15 Institutional Voice Profile Editor
// Manages D8 museum voice settings: tone, emotion, vocabulary, forbidden terms
// =============================================================================

import React, { useState } from 'react';
import { useAuth } from '../auth/AuthContext';
import type { VoiceProfile, ToneRegister } from '../types';

// ─── Constants ──────────────────────────────────────────────────────────────

const TONE_OPTIONS: { value: ToneRegister; label: string; desc: string }[] = [
  { value: 'contemplative', label: 'Contemplative', desc: 'Thoughtful, meditative, inviting reflection' },
  { value: 'enthusiastic', label: 'Enthusiastic', desc: 'Energetic, passionate, celebratory' },
  { value: 'scholarly', label: 'Scholarly', desc: 'Academic, precise, authoritative' },
  { value: 'casual', label: 'Casual', desc: 'Friendly, approachable, conversational' },
  { value: 'reverential', label: 'Reverential', desc: 'Respectful, solemn, dignified' },
  { value: 'playful', label: 'Playful', desc: 'Light-hearted, whimsical, engaging' },
];

const VOCAB_LEVELS = ['elementary', 'intermediate', 'advanced', 'expert'] as const;

// ─── Simulated Data ─────────────────────────────────────────────────────────

function defaultProfile(): VoiceProfile {
  return {
    museumId: 'museum-001',
    approvedTone: 'scholarly',
    maxEmotionalIntensity: 0.7,
    forbiddenTerms: ['awesome', 'cool', 'stuff', 'things', 'basically'],
    vocabularyLevel: 'advanced',
    personalityTraits: ['Authoritative', 'Warm', 'Inclusive'],
    sampleNarrations: [
      'This masterpiece invites us to explore the interplay between light and shadow...',
      'The artist\'s bold brushwork reveals an emotional landscape that transcends...',
    ],
    lastUpdated: Date.now() - 3 * 86400000,
    updatedBy: 'curator@museum.com',
  };
}

// ─── Component ──────────────────────────────────────────────────────────────

export function VoiceProfileEditor() {
  const { user } = useAuth();
  const [profile, setProfile] = useState<VoiceProfile>(defaultProfile);
  const [newTerm, setNewTerm] = useState('');
  const [newTrait, setNewTrait] = useState('');
  const [saved, setSaved] = useState(false);

  const updateProfile = (updates: Partial<VoiceProfile>) => {
    setProfile((p) => ({ ...p, ...updates, lastUpdated: Date.now(), updatedBy: user?.email || '' }));
    setSaved(false);
  };

  const handleSave = () => {
    setSaved(true);
    // In production: VoiceProfileApi.update(profile.museumId, profile)
  };

  const addForbiddenTerm = () => {
    if (newTerm.trim() && !profile.forbiddenTerms.includes(newTerm.trim().toLowerCase())) {
      updateProfile({ forbiddenTerms: [...profile.forbiddenTerms, newTerm.trim().toLowerCase()] });
      setNewTerm('');
    }
  };

  const removeForbiddenTerm = (term: string) => {
    updateProfile({ forbiddenTerms: profile.forbiddenTerms.filter((t) => t !== term) });
  };

  const addTrait = () => {
    if (newTrait.trim() && !profile.personalityTraits.includes(newTrait.trim())) {
      updateProfile({ personalityTraits: [...profile.personalityTraits, newTrait.trim()] });
      setNewTrait('');
    }
  };

  const removeTrait = (trait: string) => {
    updateProfile({ personalityTraits: profile.personalityTraits.filter((t) => t !== trait) });
  };

  return (
    <div>
      {saved && (
        <div style={styles.savedBanner} role="status">Voice profile saved successfully.</div>
      )}

      {/* Tone Register */}
      <section style={styles.section}>
        <h3 style={styles.sectionTitle}>Approved Tone Register</h3>
        <p style={styles.sectionDesc}>The primary emotional register for all AI-generated narrations.</p>
        <div style={styles.toneGrid}>
          {TONE_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              onClick={() => updateProfile({ approvedTone: opt.value })}
              style={{
                ...styles.toneCard,
                borderColor: profile.approvedTone === opt.value ? '#a78bfa' : '#2a2b35',
                background: profile.approvedTone === opt.value ? '#a78bfa15' : '#1a1b25',
              }}
              aria-pressed={profile.approvedTone === opt.value}
              aria-label={`${opt.label}: ${opt.desc}`}
            >
              <span style={styles.toneName}>{opt.label}</span>
              <span style={styles.toneDesc}>{opt.desc}</span>
            </button>
          ))}
        </div>
      </section>

      {/* Emotional Intensity */}
      <section style={styles.section}>
        <h3 style={styles.sectionTitle}>Max Emotional Intensity</h3>
        <div style={styles.sliderRow}>
          <input
            type="range"
            min={0}
            max={100}
            value={profile.maxEmotionalIntensity * 100}
            onChange={(e) => updateProfile({ maxEmotionalIntensity: Number(e.target.value) / 100 })}
            style={styles.slider}
            aria-label="Maximum emotional intensity"
          />
          <span style={styles.sliderValue}>{(profile.maxEmotionalIntensity * 100).toFixed(0)}%</span>
        </div>
      </section>

      {/* Vocabulary Level */}
      <section style={styles.section}>
        <h3 style={styles.sectionTitle}>Vocabulary Level</h3>
        <div style={styles.vocabRow}>
          {VOCAB_LEVELS.map((level) => (
            <button
              key={level}
              onClick={() => updateProfile({ vocabularyLevel: level })}
              style={{
                ...styles.vocabBtn,
                borderColor: profile.vocabularyLevel === level ? '#38bdf8' : '#2a2b35',
                color: profile.vocabularyLevel === level ? '#38bdf8' : '#71717a',
                background: profile.vocabularyLevel === level ? '#38bdf815' : 'transparent',
              }}
              aria-pressed={profile.vocabularyLevel === level}
            >
              {level}
            </button>
          ))}
        </div>
      </section>

      {/* Forbidden Terms */}
      <section style={styles.section}>
        <h3 style={styles.sectionTitle}>Forbidden Terms</h3>
        <p style={styles.sectionDesc}>Words that must never appear in AI-generated narrations.</p>
        <div style={styles.tagRow}>
          {profile.forbiddenTerms.map((term) => (
            <span key={term} style={styles.tag}>
              {term}
              <button onClick={() => removeForbiddenTerm(term)} style={styles.tagRemove} aria-label={`Remove ${term}`}>×</button>
            </span>
          ))}
        </div>
        <div style={styles.addRow}>
          <input
            value={newTerm}
            onChange={(e) => setNewTerm(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && addForbiddenTerm()}
            placeholder="Add term..."
            style={styles.addInput}
            aria-label="Add forbidden term"
          />
          <button onClick={addForbiddenTerm} style={styles.addBtn}>Add</button>
        </div>
      </section>

      {/* Personality Traits */}
      <section style={styles.section}>
        <h3 style={styles.sectionTitle}>Personality Traits</h3>
        <div style={styles.tagRow}>
          {profile.personalityTraits.map((trait) => (
            <span key={trait} style={{ ...styles.tag, borderColor: '#a78bfa', color: '#a78bfa' }}>
              {trait}
              <button onClick={() => removeTrait(trait)} style={{ ...styles.tagRemove, color: '#a78bfa' }} aria-label={`Remove ${trait}`}>×</button>
            </span>
          ))}
        </div>
        <div style={styles.addRow}>
          <input
            value={newTrait}
            onChange={(e) => setNewTrait(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && addTrait()}
            placeholder="Add trait..."
            style={styles.addInput}
            aria-label="Add personality trait"
          />
          <button onClick={addTrait} style={{ ...styles.addBtn, borderColor: '#a78bfa', color: '#a78bfa' }}>Add</button>
        </div>
      </section>

      {/* Save */}
      <div style={styles.saveRow}>
        <button onClick={handleSave} style={styles.saveBtn} aria-label="Save voice profile">
          Save Voice Profile
        </button>
        <span style={styles.lastUpdated}>
          Last updated: {new Date(profile.lastUpdated).toLocaleDateString()} by {profile.updatedBy}
        </span>
      </div>
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  savedBanner: { padding: 12, background: '#22c55e20', border: '1px solid #22c55e', borderRadius: 8, color: '#22c55e', fontSize: 14, fontWeight: 600, marginBottom: 20 },
  section: { marginBottom: 32 },
  sectionTitle: { fontSize: 16, fontWeight: 700, color: '#e4e4e7', marginBottom: 4 },
  sectionDesc: { fontSize: 13, color: '#71717a', marginBottom: 12 },
  toneGrid: { display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 12 },
  toneCard: { padding: 16, borderRadius: 10, border: '2px solid', cursor: 'pointer', textAlign: 'left' as const },
  toneName: { display: 'block', fontSize: 14, fontWeight: 700, color: '#e4e4e7', marginBottom: 4 },
  toneDesc: { display: 'block', fontSize: 12, color: '#71717a' },
  sliderRow: { display: 'flex', alignItems: 'center', gap: 16 },
  slider: { flex: 1, accentColor: '#a78bfa' },
  sliderValue: { fontSize: 18, fontWeight: 700, color: '#a78bfa', minWidth: 48 },
  vocabRow: { display: 'flex', gap: 8 },
  vocabBtn: { padding: '8px 20px', borderRadius: 8, border: '1px solid', fontSize: 13, fontWeight: 600, cursor: 'pointer', textTransform: 'capitalize' as const, background: 'transparent' },
  tagRow: { display: 'flex', flexWrap: 'wrap' as const, gap: 8, marginBottom: 12 },
  tag: { display: 'flex', alignItems: 'center', gap: 6, padding: '4px 10px', borderRadius: 6, border: '1px solid #ef4444', color: '#ef4444', fontSize: 13, fontWeight: 500 },
  tagRemove: { background: 'none', border: 'none', cursor: 'pointer', fontSize: 16, lineHeight: 1, padding: 0 },
  addRow: { display: 'flex', gap: 8 },
  addInput: { flex: 1, padding: '8px 12px', borderRadius: 6, border: '1px solid #2a2b35', background: '#1a1b25', color: '#e4e4e7', fontSize: 13 },
  addBtn: { padding: '8px 16px', borderRadius: 6, border: '1px solid #ef4444', background: 'transparent', color: '#ef4444', fontSize: 13, fontWeight: 600, cursor: 'pointer' },
  saveRow: { display: 'flex', alignItems: 'center', gap: 16 },
  saveBtn: { padding: '12px 32px', borderRadius: 8, border: 'none', background: '#a78bfa', color: '#fff', fontSize: 15, fontWeight: 700, cursor: 'pointer' },
  lastUpdated: { fontSize: 12, color: '#52525b' },
};
