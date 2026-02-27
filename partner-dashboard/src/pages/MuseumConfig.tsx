// =============================================================================
// D15 Museum Configuration Panel
// Tour defaults, privacy settings, integrations — admin-only
// =============================================================================

import React, { useState } from 'react';
import { useAuth } from '../auth/AuthContext';
import type { MuseumConfig } from '../types';

// ─── Simulated Data ─────────────────────────────────────────────────────────

function defaultConfig(): MuseumConfig {
  return {
    museumId: 'museum-001',
    name: 'The Metropolitan Museum',
    timezone: 'America/New_York',
    defaultLanguage: 'en',
    supportedLanguages: ['en', 'es', 'fr', 'de', 'zh', 'ja'],
    tourDefaults: {
      maxDurationMinutes: 90,
      maxExhibits: 15,
      defaultComplexity: 0.6,
      defaultEmotionalIntensity: 0.5,
    },
    privacySettings: {
      retentionDays: 90,
      anonymizeAfterDays: 30,
      allowCrossMuseumInsights: true,
    },
    integrations: {
      ticketingSystem: 'Tessitura',
      posSystem: 'Square',
      crmSystem: undefined,
    },
    lastUpdated: Date.now() - 5 * 86400000,
    updatedBy: 'admin@museum.com',
  };
}

const TIMEZONES = ['America/New_York', 'America/Chicago', 'America/Los_Angeles', 'Europe/London', 'Europe/Paris', 'Europe/Berlin', 'Asia/Tokyo', 'Asia/Shanghai'];
const LANGUAGES = [
  { code: 'en', label: 'English' }, { code: 'es', label: 'Spanish' }, { code: 'fr', label: 'French' },
  { code: 'de', label: 'German' }, { code: 'zh', label: 'Chinese' }, { code: 'ja', label: 'Japanese' },
  { code: 'ko', label: 'Korean' }, { code: 'it', label: 'Italian' }, { code: 'pt', label: 'Portuguese' },
  { code: 'ar', label: 'Arabic' },
];

// ─── Component ──────────────────────────────────────────────────────────────

export function MuseumConfig() {
  const { user } = useAuth();
  const [config, setConfig] = useState<MuseumConfig>(defaultConfig);
  const [saved, setSaved] = useState(false);

  const update = (updates: Partial<MuseumConfig>) => {
    setConfig((c) => ({ ...c, ...updates, lastUpdated: Date.now(), updatedBy: user?.email || '' }));
    setSaved(false);
  };

  const updateTour = (updates: Partial<MuseumConfig['tourDefaults']>) => {
    setConfig((c) => ({ ...c, tourDefaults: { ...c.tourDefaults, ...updates }, lastUpdated: Date.now(), updatedBy: user?.email || '' }));
    setSaved(false);
  };

  const updatePrivacy = (updates: Partial<MuseumConfig['privacySettings']>) => {
    setConfig((c) => ({ ...c, privacySettings: { ...c.privacySettings, ...updates }, lastUpdated: Date.now(), updatedBy: user?.email || '' }));
    setSaved(false);
  };

  const toggleLanguage = (code: string) => {
    const langs = config.supportedLanguages.includes(code)
      ? config.supportedLanguages.filter((l) => l !== code)
      : [...config.supportedLanguages, code];
    update({ supportedLanguages: langs });
  };

  const handleSave = () => {
    setSaved(true);
  };

  return (
    <div>
      {saved && <div style={styles.savedBanner} role="status">Configuration saved successfully.</div>}

      {/* General */}
      <section style={styles.section}>
        <h3 style={styles.sectionTitle}>General Settings</h3>
        <div style={styles.formGrid}>
          <div style={styles.field}>
            <label style={styles.label}>Museum Name</label>
            <input value={config.name} onChange={(e) => update({ name: e.target.value })} style={styles.input} aria-label="Museum name" />
          </div>
          <div style={styles.field}>
            <label style={styles.label}>Timezone</label>
            <select value={config.timezone} onChange={(e) => update({ timezone: e.target.value })} style={styles.select} aria-label="Timezone">
              {TIMEZONES.map((tz) => <option key={tz} value={tz}>{tz}</option>)}
            </select>
          </div>
          <div style={styles.field}>
            <label style={styles.label}>Default Language</label>
            <select value={config.defaultLanguage} onChange={(e) => update({ defaultLanguage: e.target.value })} style={styles.select} aria-label="Default language">
              {LANGUAGES.map((l) => <option key={l.code} value={l.code}>{l.label}</option>)}
            </select>
          </div>
        </div>
      </section>

      {/* Languages */}
      <section style={styles.section}>
        <h3 style={styles.sectionTitle}>Supported Languages</h3>
        <div style={styles.langGrid}>
          {LANGUAGES.map((lang) => {
            const active = config.supportedLanguages.includes(lang.code);
            return (
              <button
                key={lang.code}
                onClick={() => toggleLanguage(lang.code)}
                style={{ ...styles.langBtn, borderColor: active ? '#a78bfa' : '#2a2b35', color: active ? '#a78bfa' : '#71717a', background: active ? '#a78bfa15' : 'transparent' }}
                aria-pressed={active}
              >
                {lang.label}
              </button>
            );
          })}
        </div>
      </section>

      {/* Tour Defaults */}
      <section style={styles.section}>
        <h3 style={styles.sectionTitle}>Tour Defaults</h3>
        <div style={styles.formGrid}>
          <div style={styles.field}>
            <label style={styles.label}>Max Duration (minutes)</label>
            <input type="number" value={config.tourDefaults.maxDurationMinutes} onChange={(e) => updateTour({ maxDurationMinutes: Number(e.target.value) })} style={styles.input} min={15} max={240} />
          </div>
          <div style={styles.field}>
            <label style={styles.label}>Max Exhibits per Tour</label>
            <input type="number" value={config.tourDefaults.maxExhibits} onChange={(e) => updateTour({ maxExhibits: Number(e.target.value) })} style={styles.input} min={3} max={50} />
          </div>
          <div style={styles.field}>
            <label style={styles.label}>Default Complexity ({(config.tourDefaults.defaultComplexity * 100).toFixed(0)}%)</label>
            <input type="range" min={0} max={100} value={config.tourDefaults.defaultComplexity * 100} onChange={(e) => updateTour({ defaultComplexity: Number(e.target.value) / 100 })} style={styles.slider} />
          </div>
          <div style={styles.field}>
            <label style={styles.label}>Default Emotion ({(config.tourDefaults.defaultEmotionalIntensity * 100).toFixed(0)}%)</label>
            <input type="range" min={0} max={100} value={config.tourDefaults.defaultEmotionalIntensity * 100} onChange={(e) => updateTour({ defaultEmotionalIntensity: Number(e.target.value) / 100 })} style={styles.slider} />
          </div>
        </div>
      </section>

      {/* Privacy */}
      <section style={styles.section}>
        <h3 style={styles.sectionTitle}>Privacy Settings</h3>
        <div style={styles.formGrid}>
          <div style={styles.field}>
            <label style={styles.label}>Data Retention (days)</label>
            <input type="number" value={config.privacySettings.retentionDays} onChange={(e) => updatePrivacy({ retentionDays: Number(e.target.value) })} style={styles.input} min={7} max={365} />
          </div>
          <div style={styles.field}>
            <label style={styles.label}>Auto-Anonymize After (days)</label>
            <input type="number" value={config.privacySettings.anonymizeAfterDays} onChange={(e) => updatePrivacy({ anonymizeAfterDays: Number(e.target.value) })} style={styles.input} min={1} max={365} />
          </div>
          <div style={styles.field}>
            <label style={styles.label}>Cross-Museum Insights</label>
            <div style={styles.toggleRow}>
              <button
                onClick={() => updatePrivacy({ allowCrossMuseumInsights: !config.privacySettings.allowCrossMuseumInsights })}
                style={{ ...styles.toggleBtn, background: config.privacySettings.allowCrossMuseumInsights ? '#22c55e' : '#3f3f46' }}
                role="switch"
                aria-checked={config.privacySettings.allowCrossMuseumInsights}
              >
                <span style={{ ...styles.toggleThumb, left: config.privacySettings.allowCrossMuseumInsights ? 22 : 2 }} />
              </button>
              <span style={styles.toggleLabel}>{config.privacySettings.allowCrossMuseumInsights ? 'Enabled' : 'Disabled'}</span>
            </div>
          </div>
        </div>
      </section>

      {/* Integrations */}
      <section style={styles.section}>
        <h3 style={styles.sectionTitle}>Integrations</h3>
        <div style={styles.formGrid}>
          <div style={styles.field}>
            <label style={styles.label}>Ticketing System</label>
            <input value={config.integrations.ticketingSystem || ''} onChange={(e) => update({ integrations: { ...config.integrations, ticketingSystem: e.target.value || undefined } })} placeholder="e.g., Tessitura" style={styles.input} />
          </div>
          <div style={styles.field}>
            <label style={styles.label}>POS System</label>
            <input value={config.integrations.posSystem || ''} onChange={(e) => update({ integrations: { ...config.integrations, posSystem: e.target.value || undefined } })} placeholder="e.g., Square" style={styles.input} />
          </div>
          <div style={styles.field}>
            <label style={styles.label}>CRM System</label>
            <input value={config.integrations.crmSystem || ''} onChange={(e) => update({ integrations: { ...config.integrations, crmSystem: e.target.value || undefined } })} placeholder="e.g., Salesforce" style={styles.input} />
          </div>
        </div>
      </section>

      {/* Save */}
      <div style={styles.saveRow}>
        <button onClick={handleSave} style={styles.saveBtn}>Save Configuration</button>
        <span style={styles.lastUpdated}>Last updated: {new Date(config.lastUpdated).toLocaleDateString()} by {config.updatedBy}</span>
      </div>
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  savedBanner: { padding: 12, background: '#22c55e20', border: '1px solid #22c55e', borderRadius: 8, color: '#22c55e', fontSize: 14, fontWeight: 600, marginBottom: 20 },
  section: { marginBottom: 32 },
  sectionTitle: { fontSize: 16, fontWeight: 700, color: '#e4e4e7', marginBottom: 16 },
  formGrid: { display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '16px 24px' },
  field: { display: 'flex', flexDirection: 'column', gap: 6 },
  label: { fontSize: 12, color: '#71717a', fontWeight: 600, textTransform: 'uppercase' as const, letterSpacing: 0.5 },
  input: { padding: '10px 14px', borderRadius: 8, border: '1px solid #2a2b35', background: '#1a1b25', color: '#e4e4e7', fontSize: 14 },
  select: { padding: '10px 14px', borderRadius: 8, border: '1px solid #2a2b35', background: '#1a1b25', color: '#e4e4e7', fontSize: 14 },
  slider: { width: '100%', accentColor: '#a78bfa' },
  langGrid: { display: 'flex', flexWrap: 'wrap' as const, gap: 8 },
  langBtn: { padding: '8px 16px', borderRadius: 8, border: '1px solid', fontSize: 13, fontWeight: 500, cursor: 'pointer', background: 'transparent' },
  toggleRow: { display: 'flex', alignItems: 'center', gap: 10 },
  toggleBtn: { width: 44, height: 24, borderRadius: 12, border: 'none', position: 'relative' as const, cursor: 'pointer', transition: 'background 0.2s' },
  toggleThumb: { width: 20, height: 20, borderRadius: 10, background: '#fff', position: 'absolute' as const, top: 2, transition: 'left 0.2s' },
  toggleLabel: { fontSize: 13, color: '#a1a1aa' },
  saveRow: { display: 'flex', alignItems: 'center', gap: 16, marginTop: 8 },
  saveBtn: { padding: '12px 32px', borderRadius: 8, border: 'none', background: '#a78bfa', color: '#fff', fontSize: 15, fontWeight: 700, cursor: 'pointer' },
  lastUpdated: { fontSize: 12, color: '#52525b' },
};
