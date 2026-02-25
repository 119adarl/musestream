// =============================================================================
// Partnership Contract — Generate, preview, and download museum agreements
// =============================================================================

import React, { useState, useMemo } from 'react';

// =============================================================================
// TYPES (mirrored from src/lib/b2b-os/partnership-contract.ts)
// =============================================================================

type PartnerTierId = 'explore' | 'growth' | 'enterprise';

interface ContractParty {
  legalName: string;
  address: string;
  city: string;
  state?: string;
  country: string;
  postalCode: string;
  contactName: string;
  contactEmail: string;
  contactTitle: string;
  taxId?: string;
}

interface ContractTerms {
  tier: PartnerTierId;
  startDate: string;
  endDate: string;
  autoRenew: boolean;
  governingLaw: string;
  arbitrationVenue: string;
  dataResidencyRegion?: string;
  customClauses?: string[];
}

interface TierInfo {
  tier: PartnerTierId;
  name: string;
  price: string;
  term: string;
  features: string[];
  sla: { uptime: string; responseTime: string; tourGeneration: string; supportHours: string; incidentResponse: string };
}

// =============================================================================
// TIER DEFINITIONS (self-contained for the dashboard)
// =============================================================================

const TIERS: TierInfo[] = [
  {
    tier: 'explore',
    name: 'Explore',
    price: 'Free',
    term: 'No commitment',
    features: ['QR Code Integration', 'Multi-Language Support', 'On-Demand Data Deletion'],
    sla: { uptime: '99.0%', responseTime: '< 5s (p95)', tourGeneration: '< 30s', supportHours: 'Community forum', incidentResponse: 'Best effort' },
  },
  {
    tier: 'growth',
    name: 'Growth',
    price: '$499/mo',
    term: '12 months',
    features: [
      'Co-Branding', 'Custom Domain', 'Custom Voice', 'Analytics Dashboard',
      'Visitor NPS', 'QR Integration', 'Offline Bundles', 'Group Tours',
      'Multi-Language', 'Priority Generation', 'Exhibit Rotation',
      'Gift Shop Integration', 'Membership Drive', 'Content Modification Rights',
      'Data Portability', 'GDPR DPA', 'Audit Log Access',
    ],
    sla: { uptime: '99.5%', responseTime: '< 3s (p95)', tourGeneration: '< 20s', supportHours: 'Email Mon–Fri', incidentResponse: '4h P1 / 8h P2' },
  },
  {
    tier: 'enterprise',
    name: 'Enterprise',
    price: 'Custom',
    term: '24 months',
    features: [
      'Everything in Growth', 'White Label', 'Custom Domain', 'API Access',
      'Ticketing Integration', 'Content Experiments', 'SSO Integration',
      'Custom Encryption Keys', 'Exclusive Narration License', 'Data Residency Control',
      'Dedicated CSM', '24/7 Support',
    ],
    sla: { uptime: '99.9%', responseTime: '< 2s (p95)', tourGeneration: '< 15s', supportHours: 'Dedicated CSM 24/7', incidentResponse: '1h P1 / 4h P2' },
  },
];

const REGIONS = [
  { value: 'us-east-1', label: 'US East (Virginia)' },
  { value: 'eu-west-1', label: 'EU West (Ireland)' },
  { value: 'eu-central-1', label: 'EU Central (Frankfurt)' },
  { value: 'ap-northeast-1', label: 'Asia Pacific (Tokyo)' },
];

const JURISDICTIONS = [
  'the State of California, United States',
  'the State of New York, United States',
  'England and Wales, United Kingdom',
  'the Federal Republic of Germany',
  'the Republic of France',
  'the United Mexican States',
  'the Federative Republic of Brazil',
  'the State of Israel',
  'Japan',
];

// =============================================================================
// COMPONENT
// =============================================================================

export function PartnershipContract() {
  const [step, setStep] = useState<'select' | 'details' | 'preview'>('select');
  const [selectedTier, setSelectedTier] = useState<PartnerTierId>('growth');
  const [contractText, setContractText] = useState('');
  const [generating, setGenerating] = useState(false);

  const [museum, setMuseum] = useState<ContractParty>({
    legalName: '',
    address: '',
    city: '',
    state: '',
    country: '',
    postalCode: '',
    contactName: '',
    contactEmail: '',
    contactTitle: '',
    taxId: '',
  });

  const [terms, setTerms] = useState<ContractTerms>({
    tier: 'growth',
    startDate: new Date().toISOString().slice(0, 10),
    endDate: '',
    autoRenew: true,
    governingLaw: 'the State of California, United States',
    arbitrationVenue: 'San Francisco, California',
    dataResidencyRegion: '',
    customClauses: [],
  });

  const [customClauseInput, setCustomClauseInput] = useState('');

  const currentTier = useMemo(() => TIERS.find(t => t.tier === selectedTier)!, [selectedTier]);

  const isFormValid = museum.legalName.trim() && museum.address.trim() &&
    museum.city.trim() && museum.country.trim() && museum.contactName.trim() &&
    museum.contactEmail.trim() && museum.contactTitle.trim();

  const handleSelectTier = (tier: PartnerTierId) => {
    setSelectedTier(tier);
    setTerms(prev => ({ ...prev, tier }));
    setStep('details');
  };

  const handleGenerate = async () => {
    setGenerating(true);
    try {
      const res = await fetch('/api/partner/contract', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ museum, terms: { ...terms, tier: selectedTier }, format: 'json' }),
      });
      const data = await res.json();
      if (data.success) {
        setContractText(data.contract.fullText);
        setStep('preview');
      } else {
        alert(`Error: ${data.details?.join(', ') || data.error}`);
      }
    } catch {
      alert('Failed to generate contract. Check the API connection.');
    } finally {
      setGenerating(false);
    }
  };

  const handleDownload = () => {
    const blob = new Blob([contractText], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `MuseStream-Partnership-${selectedTier}-${museum.legalName.replace(/\s+/g, '-')}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const addCustomClause = () => {
    if (customClauseInput.trim()) {
      setTerms(prev => ({
        ...prev,
        customClauses: [...(prev.customClauses || []), customClauseInput.trim()],
      }));
      setCustomClauseInput('');
    }
  };

  const removeCustomClause = (index: number) => {
    setTerms(prev => ({
      ...prev,
      customClauses: prev.customClauses?.filter((_, i) => i !== index),
    }));
  };

  // ─── STEP 1: Tier Selection ──────────────────────────────────────────────

  if (step === 'select') {
    return (
      <div>
        <div style={s.header}>
          <h2 style={s.title}>Partnership Contract</h2>
          <p style={s.subtitle}>Select a partnership tier to generate a contract template</p>
        </div>
        <div style={s.tierGrid}>
          {TIERS.map(tier => (
            <div key={tier.tier} style={{ ...s.tierCard, ...(tier.tier === 'growth' ? s.tierCardHighlight : {}) }}>
              {tier.tier === 'growth' && <div style={s.popularBadge}>Most Popular</div>}
              <h3 style={s.tierName}>{tier.name}</h3>
              <div style={s.tierPrice}>{tier.price}</div>
              <div style={s.tierTerm}>{tier.term}</div>
              <div style={s.tierSla}>
                <div style={s.slaItem}><span style={s.slaLabel}>Uptime</span> {tier.sla.uptime}</div>
                <div style={s.slaItem}><span style={s.slaLabel}>Support</span> {tier.sla.supportHours}</div>
              </div>
              <ul style={s.featureList}>
                {tier.features.slice(0, 6).map(f => (
                  <li key={f} style={s.featureItem}>✓ {f}</li>
                ))}
                {tier.features.length > 6 && (
                  <li style={s.featureMore}>+{tier.features.length - 6} more features</li>
                )}
              </ul>
              <button onClick={() => handleSelectTier(tier.tier)} style={s.selectButton}>
                Generate Contract
              </button>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // ─── STEP 2: Museum Details ──────────────────────────────────────────────

  if (step === 'details') {
    return (
      <div>
        <div style={s.header}>
          <button onClick={() => setStep('select')} style={s.backButton}>← Back to tiers</button>
          <h2 style={s.title}>Museum Details — {currentTier.name} Tier</h2>
          <p style={s.subtitle}>Fill in your museum's information to generate the partnership agreement</p>
        </div>

        <div style={s.formGrid}>
          <div style={s.formSection}>
            <h3 style={s.formSectionTitle}>Museum Information</h3>
            <div style={s.fieldGroup}>
              <label style={s.label}>Legal Name *
                <input style={s.input} value={museum.legalName} onChange={e => setMuseum(m => ({ ...m, legalName: e.target.value }))} placeholder="e.g. Metropolitan Museum of Art, Inc." />
              </label>
              <label style={s.label}>Street Address *
                <input style={s.input} value={museum.address} onChange={e => setMuseum(m => ({ ...m, address: e.target.value }))} placeholder="e.g. 1000 5th Avenue" />
              </label>
              <div style={s.row}>
                <label style={{ ...s.label, flex: 2 }}>City *
                  <input style={s.input} value={museum.city} onChange={e => setMuseum(m => ({ ...m, city: e.target.value }))} placeholder="e.g. New York" />
                </label>
                <label style={{ ...s.label, flex: 1 }}>State/Province
                  <input style={s.input} value={museum.state} onChange={e => setMuseum(m => ({ ...m, state: e.target.value }))} placeholder="e.g. NY" />
                </label>
              </div>
              <div style={s.row}>
                <label style={{ ...s.label, flex: 2 }}>Country *
                  <input style={s.input} value={museum.country} onChange={e => setMuseum(m => ({ ...m, country: e.target.value }))} placeholder="e.g. United States" />
                </label>
                <label style={{ ...s.label, flex: 1 }}>Postal Code *
                  <input style={s.input} value={museum.postalCode} onChange={e => setMuseum(m => ({ ...m, postalCode: e.target.value }))} placeholder="e.g. 10028" />
                </label>
              </div>
              <label style={s.label}>Tax ID (optional)
                <input style={s.input} value={museum.taxId} onChange={e => setMuseum(m => ({ ...m, taxId: e.target.value }))} placeholder="e.g. EIN 13-1624100" />
              </label>
            </div>
          </div>

          <div style={s.formSection}>
            <h3 style={s.formSectionTitle}>Primary Contact</h3>
            <div style={s.fieldGroup}>
              <label style={s.label}>Name *
                <input style={s.input} value={museum.contactName} onChange={e => setMuseum(m => ({ ...m, contactName: e.target.value }))} placeholder="e.g. Jane Smith" />
              </label>
              <label style={s.label}>Title *
                <input style={s.input} value={museum.contactTitle} onChange={e => setMuseum(m => ({ ...m, contactTitle: e.target.value }))} placeholder="e.g. Director of Digital Experience" />
              </label>
              <label style={s.label}>Email *
                <input style={s.input} type="email" value={museum.contactEmail} onChange={e => setMuseum(m => ({ ...m, contactEmail: e.target.value }))} placeholder="e.g. jsmith@museum.org" />
              </label>
            </div>
          </div>

          <div style={s.formSection}>
            <h3 style={s.formSectionTitle}>Contract Terms</h3>
            <div style={s.fieldGroup}>
              <label style={s.label}>Start Date
                <input style={s.input} type="date" value={terms.startDate} onChange={e => setTerms(t => ({ ...t, startDate: e.target.value }))} />
              </label>
              <label style={s.checkLabel}>
                <input type="checkbox" checked={terms.autoRenew} onChange={e => setTerms(t => ({ ...t, autoRenew: e.target.checked }))} />
                Auto-renew at end of term
              </label>
              <label style={s.label}>Governing Law
                <select style={s.select} value={terms.governingLaw} onChange={e => setTerms(t => ({ ...t, governingLaw: e.target.value }))}>
                  {JURISDICTIONS.map(j => <option key={j} value={j}>{j}</option>)}
                </select>
              </label>
              <label style={s.label}>Arbitration Venue
                <input style={s.input} value={terms.arbitrationVenue} onChange={e => setTerms(t => ({ ...t, arbitrationVenue: e.target.value }))} placeholder="e.g. San Francisco, California" />
              </label>
              {selectedTier === 'enterprise' && (
                <label style={s.label}>Data Residency Region
                  <select style={s.select} value={terms.dataResidencyRegion} onChange={e => setTerms(t => ({ ...t, dataResidencyRegion: e.target.value }))}>
                    <option value="">Default (US East)</option>
                    {REGIONS.map(r => <option key={r.value} value={r.value}>{r.label}</option>)}
                  </select>
                </label>
              )}
            </div>
          </div>

          <div style={s.formSection}>
            <h3 style={s.formSectionTitle}>Custom Clauses (Optional)</h3>
            <p style={s.formHint}>Add any museum-specific terms to be included as an addendum.</p>
            <div style={s.row}>
              <input style={{ ...s.input, flex: 1 }} value={customClauseInput} onChange={e => setCustomClauseInput(e.target.value)}
                placeholder="e.g. Museum retains right to approve all narration content before publishing" onKeyDown={e => e.key === 'Enter' && addCustomClause()} />
              <button onClick={addCustomClause} style={s.addButton}>Add</button>
            </div>
            {(terms.customClauses || []).length > 0 && (
              <ul style={s.clauseList}>
                {terms.customClauses!.map((clause, i) => (
                  <li key={i} style={s.clauseItem}>
                    <span>{i + 1}. {clause}</span>
                    <button onClick={() => removeCustomClause(i)} style={s.removeButton}>×</button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        <div style={s.actionBar}>
          <button onClick={() => setStep('select')} style={s.secondaryButton}>Back</button>
          <button onClick={handleGenerate} disabled={!isFormValid || generating} style={{ ...s.primaryButton, opacity: !isFormValid || generating ? 0.5 : 1 }}>
            {generating ? 'Generating...' : 'Generate Contract'}
          </button>
        </div>
      </div>
    );
  }

  // ─── STEP 3: Preview & Download ──────────────────────────────────────────

  return (
    <div>
      <div style={s.header}>
        <button onClick={() => setStep('details')} style={s.backButton}>← Edit details</button>
        <h2 style={s.title}>Contract Preview — {currentTier.name} Tier</h2>
        <p style={s.subtitle}>Review the generated partnership agreement below</p>
      </div>

      <div style={s.actionBar}>
        <button onClick={() => setStep('details')} style={s.secondaryButton}>Edit</button>
        <button onClick={handleDownload} style={s.primaryButton}>Download Contract (.txt)</button>
        <button onClick={() => { navigator.clipboard.writeText(contractText); }} style={s.secondaryButton}>Copy to Clipboard</button>
      </div>

      <pre style={s.contractPreview}>{contractText}</pre>

      <div style={s.actionBar}>
        <button onClick={handleDownload} style={s.primaryButton}>Download Contract (.txt)</button>
      </div>
    </div>
  );
}

// =============================================================================
// STYLES
// =============================================================================

const s: Record<string, React.CSSProperties> = {
  header: { marginBottom: 32 },
  title: { fontSize: 22, fontWeight: 700, color: '#e4e4e7', margin: '0 0 4px' },
  subtitle: { fontSize: 14, color: '#71717a', margin: 0 },
  backButton: { background: 'none', border: 'none', color: '#a78bfa', cursor: 'pointer', fontSize: 13, padding: 0, marginBottom: 12, display: 'block' },

  tierGrid: { display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 20 },
  tierCard: { background: '#16171f', border: '1px solid #2a2b35', borderRadius: 12, padding: '28px 24px', position: 'relative' as const },
  tierCardHighlight: { border: '2px solid #a78bfa', boxShadow: '0 0 20px rgba(167,139,250,0.1)' },
  popularBadge: { position: 'absolute' as const, top: -10, right: 16, background: '#a78bfa', color: '#0f1117', fontSize: 11, fontWeight: 700, padding: '3px 10px', borderRadius: 10 },
  tierName: { fontSize: 18, fontWeight: 700, color: '#e4e4e7', margin: '0 0 8px' },
  tierPrice: { fontSize: 28, fontWeight: 700, color: '#a78bfa', marginBottom: 4 },
  tierTerm: { fontSize: 13, color: '#71717a', marginBottom: 16 },
  tierSla: { marginBottom: 16, padding: '12px 0', borderTop: '1px solid #2a2b35', borderBottom: '1px solid #2a2b35' },
  slaItem: { fontSize: 12, color: '#a1a1aa', marginBottom: 4 },
  slaLabel: { fontWeight: 600, color: '#71717a', marginRight: 6, display: 'inline-block', width: 60 },
  featureList: { listStyle: 'none', padding: 0, margin: '0 0 20px' },
  featureItem: { fontSize: 13, color: '#a1a1aa', padding: '3px 0' },
  featureMore: { fontSize: 12, color: '#a78bfa', fontStyle: 'italic', padding: '3px 0' },
  selectButton: { width: '100%', padding: '10px 0', borderRadius: 8, border: 'none', background: '#a78bfa', color: '#0f1117', fontWeight: 600, fontSize: 14, cursor: 'pointer' },

  formGrid: { display: 'flex', flexDirection: 'column' as const, gap: 24 },
  formSection: { background: '#16171f', border: '1px solid #2a2b35', borderRadius: 12, padding: 24 },
  formSectionTitle: { fontSize: 16, fontWeight: 600, color: '#e4e4e7', margin: '0 0 16px' },
  formHint: { fontSize: 12, color: '#71717a', margin: '0 0 12px' },
  fieldGroup: { display: 'flex', flexDirection: 'column' as const, gap: 12 },
  label: { display: 'flex', flexDirection: 'column' as const, fontSize: 13, fontWeight: 500, color: '#a1a1aa', gap: 4 },
  checkLabel: { display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: '#a1a1aa', cursor: 'pointer' },
  input: { padding: '8px 12px', borderRadius: 6, border: '1px solid #2a2b35', background: '#1a1b25', color: '#e4e4e7', fontSize: 14, outline: 'none' },
  select: { padding: '8px 12px', borderRadius: 6, border: '1px solid #2a2b35', background: '#1a1b25', color: '#e4e4e7', fontSize: 14, outline: 'none' },
  row: { display: 'flex', gap: 12 },

  clauseList: { listStyle: 'none', padding: 0, marginTop: 12 },
  clauseItem: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '8px 12px', background: '#1a1b25', border: '1px solid #2a2b35', borderRadius: 6, marginBottom: 6, fontSize: 13, color: '#a1a1aa' },
  addButton: { padding: '8px 16px', borderRadius: 6, border: 'none', background: '#2a2b35', color: '#a78bfa', fontWeight: 600, fontSize: 13, cursor: 'pointer', whiteSpace: 'nowrap' as const },
  removeButton: { background: 'none', border: 'none', color: '#ef4444', fontSize: 18, cursor: 'pointer', padding: '0 4px' },

  actionBar: { display: 'flex', gap: 12, marginTop: 24, marginBottom: 24 },
  primaryButton: { padding: '10px 24px', borderRadius: 8, border: 'none', background: '#a78bfa', color: '#0f1117', fontWeight: 600, fontSize: 14, cursor: 'pointer' },
  secondaryButton: { padding: '10px 24px', borderRadius: 8, border: '1px solid #2a2b35', background: 'transparent', color: '#a1a1aa', fontWeight: 500, fontSize: 14, cursor: 'pointer' },

  contractPreview: { background: '#0c0d12', border: '1px solid #2a2b35', borderRadius: 12, padding: 24, color: '#c4c4cc', fontSize: 12, lineHeight: 1.6, whiteSpace: 'pre-wrap' as const, fontFamily: '"JetBrains Mono", "Fira Code", monospace', maxHeight: '70vh', overflow: 'auto' },
};
