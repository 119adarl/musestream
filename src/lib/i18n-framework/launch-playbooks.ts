/**
 * =============================================================================
 * LAUNCH PLAYBOOKS — Rollout plan for top 5 new locales/regions
 * =============================================================================
 *
 * Each locale launch follows a phased rollout with risk controls:
 *
 *   Phase 0: PREPARATION (2-4 weeks)
 *     - Market research, museum partner outreach, translator sourcing
 *
 *   Phase 1: SOFT LAUNCH (2 weeks, 5% traffic)
 *     - UI only, English narration fallback, quality monitoring
 *
 *   Phase 2: BETA (4 weeks, 25% traffic)
 *     - Add localized narration for top 3 museums, TTS validation
 *
 *   Phase 3: GENERAL AVAILABILITY (100% traffic)
 *     - Full rollout with ongoing quality monitoring
 *
 * Risk controls at each phase:
 *   - Auto-rollback if quality drops below threshold
 *   - Manual approval gate between phases
 *   - Canary metrics monitored in real-time
 *
 * =============================================================================
 */

// =============================================================================
// TYPES
// =============================================================================

export type LaunchPhase = "preparation" | "soft_launch" | "beta" | "general_availability";

export interface LocalePlaybook {
  locale: string;
  localeName: string;
  /** Target launch quarter */
  targetLaunchQuarter: string;
  /** Priority rank (1 = first to launch) */
  priority: number;
  /** Strategic rationale for this market */
  rationale: string;
  /** Estimated total effort (person-weeks) */
  totalEffortWeeks: number;
  /** Key risks */
  risks: PlaybookRisk[];
  /** Phases */
  phases: PlaybookPhase[];
  /** Launch criteria (must be met for GA) */
  gaCriteria: string[];
  /** Rollback criteria (any of these triggers rollback) */
  rollbackCriteria: string[];
}

export interface PlaybookPhase {
  phase: LaunchPhase;
  name: string;
  durationWeeks: number;
  /** Traffic percentage exposed */
  trafficPct: number;
  /** What's included in this phase */
  scope: string[];
  /** Quality gates to pass before next phase */
  qualityGates: string[];
  /** Who approves phase transition */
  approver: string;
  /** Monitoring focus areas */
  monitoring: string[];
}

export interface PlaybookRisk {
  id: string;
  risk: string;
  likelihood: "low" | "medium" | "high";
  impact: "low" | "medium" | "high";
  mitigation: string;
}

// =============================================================================
// LAUNCH PLAYBOOKS — TOP 5 NEW LOCALES
// =============================================================================

export const LAUNCH_PLAYBOOKS: LocalePlaybook[] = [
  // ── 1. French (fr) — Promote T2 → T1 ──────────────────────
  {
    locale: "fr",
    localeName: "French",
    targetLaunchQuarter: "Q2 2026",
    priority: 1,
    rationale: "France has the world's most-visited museums (Louvre: 8.9M/year). French UI already exists (T2). Promoting to T1 with full narration is the highest-ROI locale expansion. Museum partner pipeline includes Louvre, Orsay, Pompidou.",
    totalEffortWeeks: 6,
    risks: [
      {
        id: "fr_quality_bar",
        risk: "French visitors have very high expectations for cultural narration quality",
        likelihood: "medium",
        impact: "high",
        mitigation: "Partner with French art history PhDs for cultural review. Extend linguistic QA phase. Use native French TTS voice (not dubbed).",
      },
      {
        id: "fr_louvre_volume",
        risk: "Louvre traffic spike could overwhelm infrastructure on launch day",
        likelihood: "medium",
        impact: "medium",
        mitigation: "Soft launch with 5% traffic. Pre-cache all Louvre tour audio on CDN. Load test at 10x expected traffic.",
      },
    ],
    phases: [
      {
        phase: "preparation",
        name: "Preparation",
        durationWeeks: 2,
        trafficPct: 0,
        scope: ["Contract native French linguist", "Finalize Louvre partnership", "Generate draft narrations for top 3 museums", "Source premium French TTS voice"],
        qualityGates: ["Draft narrations generated for Louvre, Orsay, Pompidou", "French TTS voice selected and tested", "Linguist contract signed"],
        approver: "i18n Lead",
        monitoring: [],
      },
      {
        phase: "soft_launch",
        name: "Soft Launch",
        durationWeeks: 2,
        trafficPct: 5,
        scope: ["Full French UI live", "English narration with French safe phrases", "French onboarding flow", "Feedback collection mechanism"],
        qualityGates: ["UI completion > 98%", "No blocker QA issues", "User satisfaction >= 3.5/5"],
        approver: "Product Manager",
        monitoring: ["Tour completion rate", "User satisfaction", "Error rate", "Support tickets in French"],
      },
      {
        phase: "beta",
        name: "Beta",
        durationWeeks: 4,
        trafficPct: 25,
        scope: ["Localized narration for Louvre, Orsay, Pompidou", "French TTS voice active", "Help articles in French", "Cultural review complete"],
        qualityGates: ["Narration quality score >= 7.5/10", "Tour completion rate >= 60%", "Audio quality score >= 7/10", "Zero critical cultural issues"],
        approver: "i18n Lead + Product Manager",
        monitoring: ["Narration quality scores", "Audio quality", "Cultural issue reports", "Parity metrics vs English"],
      },
      {
        phase: "general_availability",
        name: "General Availability",
        durationWeeks: 0,
        trafficPct: 100,
        scope: ["Full French experience for all users", "Marketing launch in France", "App Store listing in French"],
        qualityGates: ["All beta quality gates maintained at 100% traffic", "Parity score >= 80"],
        approver: "VP Product",
        monitoring: ["Full parity dashboard", "Weekly quality review"],
      },
    ],
    gaCriteria: [
      "UI translation coverage >= 98%",
      "Narration available for >= 3 partner museums",
      "Tour completion rate >= 60%",
      "User satisfaction >= 4.0/5",
      "Zero critical QA issues open",
      "Parity score >= 80",
    ],
    rollbackCriteria: [
      "Tour completion rate drops below 40%",
      "User satisfaction drops below 3.0/5",
      "Critical cultural sensitivity issue reported",
      "Error rate > 5x English baseline",
    ],
  },

  // ── 2. German (de) ─────────────────────────────────────────
  {
    locale: "de",
    localeName: "German",
    targetLaunchQuarter: "Q3 2026",
    priority: 2,
    rationale: "Germany and Austria have world-class museums (Pergamon, Museum Island, KHM Vienna). German-speaking tourists are among the highest-spending museum visitors globally. Strong demand from Berlin, Munich, and Vienna museum partners.",
    totalEffortWeeks: 7,
    risks: [
      {
        id: "de_accuracy",
        risk: "German audiences demand factual precision; errors in art history will be noticed",
        likelihood: "medium",
        impact: "high",
        mitigation: "Extended fact-checking phase. Partner with German art history academics for review.",
      },
      {
        id: "de_text_expansion",
        risk: "German text expands 25% vs English, breaking UI layouts",
        likelihood: "high",
        impact: "medium",
        mitigation: "Run visual regression tests on all screens with German text. Implement text shrink/wrap strategies.",
      },
    ],
    phases: [
      {
        phase: "preparation",
        name: "Preparation",
        durationWeeks: 3,
        trafficPct: 0,
        scope: ["Contract German linguist", "Partner with Pergamon, Alte Pinakothek", "Generate draft narrations", "Visual regression test for text expansion"],
        qualityGates: ["Draft narrations for 3 museums", "UI passes visual regression with German text", "Linguist contracted"],
        approver: "i18n Lead",
        monitoring: [],
      },
      {
        phase: "soft_launch",
        name: "Soft Launch",
        durationWeeks: 2,
        trafficPct: 5,
        scope: ["Full German UI", "English narration fallback", "German onboarding"],
        qualityGates: ["UI coverage > 97%", "No text overflow issues", "User satisfaction >= 3.5/5"],
        approver: "Product Manager",
        monitoring: ["Tour completion rate", "UI bug reports", "Text overflow incidents"],
      },
      {
        phase: "beta",
        name: "Beta",
        durationWeeks: 4,
        trafficPct: 25,
        scope: ["Localized narration for 3 museums", "German TTS voice", "Help content", "Fact-check review complete"],
        qualityGates: ["Narration quality >= 7.5/10", "Tour completion >= 58%", "Zero factual errors reported"],
        approver: "i18n Lead + Product Manager",
        monitoring: ["Narration quality", "Factual accuracy reports", "Parity dashboard"],
      },
      {
        phase: "general_availability",
        name: "General Availability",
        durationWeeks: 0,
        trafficPct: 100,
        scope: ["Full German experience", "Marketing launch in DACH region"],
        qualityGates: ["All beta gates maintained", "Parity score >= 78"],
        approver: "VP Product",
        monitoring: ["Full parity dashboard"],
      },
    ],
    gaCriteria: [
      "UI translation coverage >= 97%",
      "Narration available for >= 3 partner museums",
      "Tour completion rate >= 58%",
      "User satisfaction >= 3.8/5",
      "Zero critical QA issues open",
      "Parity score >= 78",
    ],
    rollbackCriteria: [
      "Tour completion rate drops below 35%",
      "User satisfaction drops below 3.0/5",
      "Multiple factual errors reported in narration",
      "Error rate > 5x English baseline",
    ],
  },

  // ── 3. Japanese (ja) ───────────────────────────────────────
  {
    locale: "ja",
    localeName: "Japanese",
    targetLaunchQuarter: "Q3 2026",
    priority: 3,
    rationale: "Japan has a sophisticated museum-going culture with high audio guide adoption. Japanese tourists are the #1 international visitor segment at many Western museums. High willingness to pay for quality experiences.",
    totalEffortWeeks: 10,
    risks: [
      {
        id: "ja_formality",
        risk: "Incorrect keigo (honorific) levels will be immediately noticed and perceived as disrespectful",
        likelihood: "high",
        impact: "high",
        mitigation: "Hire native Japanese linguist with museum/cultural institution experience. Extended QA for formality consistency. Do NOT rely on machine translation for content.",
      },
      {
        id: "ja_cjk_fonts",
        risk: "CJK font loading adds significant page weight (2-5 MB)",
        likelihood: "high",
        impact: "medium",
        mitigation: "Use font subsetting. Load only characters needed per tour. Use system fonts as fallback with size-adjust.",
      },
      {
        id: "ja_tts_quality",
        risk: "Japanese TTS for art terminology may mispronounce Western proper nouns",
        likelihood: "high",
        impact: "medium",
        mitigation: "Build comprehensive SSML pronunciation dictionary for Western art terms in Japanese. Manual TTS validation for every tour.",
      },
    ],
    phases: [
      {
        phase: "preparation",
        name: "Preparation",
        durationWeeks: 4,
        trafficPct: 0,
        scope: ["Contract Japanese linguist with museum expertise", "Build Japanese SSML pronunciation dictionary", "Partner with Tokyo National Museum", "CJK font optimization"],
        qualityGates: ["Pronunciation dictionary covers 200+ Western art terms", "Font subsetting reduces load to < 500KB", "Linguist with museum experience contracted"],
        approver: "i18n Lead",
        monitoring: [],
      },
      {
        phase: "soft_launch",
        name: "Soft Launch",
        durationWeeks: 2,
        trafficPct: 5,
        scope: ["Full Japanese UI", "English narration fallback", "Japanese 4-screen onboarding"],
        qualityGates: ["UI coverage > 95%", "CJK fonts load in < 2s", "No layout issues with Japanese text"],
        approver: "Product Manager",
        monitoring: ["Font load times", "UI bug reports", "CLS with CJK fonts"],
      },
      {
        phase: "beta",
        name: "Beta",
        durationWeeks: 6,
        trafficPct: 25,
        scope: ["Localized narration for 2 Japanese museums + 1 Western museum (Met/Louvre)", "Japanese TTS voice", "Keigo consistency review", "Help articles"],
        qualityGates: ["Narration quality >= 7.5/10", "Keigo consistency 100%", "TTS pronunciation accuracy >= 90% on art terms", "Tour completion >= 55%"],
        approver: "i18n Lead + Cultural Reviewer",
        monitoring: ["Keigo consistency", "TTS pronunciation reports", "User satisfaction"],
      },
      {
        phase: "general_availability",
        name: "General Availability",
        durationWeeks: 0,
        trafficPct: 100,
        scope: ["Full Japanese experience", "Marketing via Japanese museum partners"],
        qualityGates: ["All beta gates maintained", "Parity score >= 75"],
        approver: "VP Product",
        monitoring: ["Full parity dashboard"],
      },
    ],
    gaCriteria: [
      "UI translation coverage >= 95%",
      "Narration available for >= 3 museums",
      "Keigo consistency 100%",
      "Tour completion rate >= 55%",
      "User satisfaction >= 4.0/5",
      "Parity score >= 75",
    ],
    rollbackCriteria: [
      "Keigo inconsistency reported in production",
      "Tour completion rate drops below 35%",
      "User satisfaction drops below 3.0/5",
      "CJK font load time > 5s",
    ],
  },

  // ── 4. Italian (it) ────────────────────────────────────────
  {
    locale: "it",
    localeName: "Italian",
    targetLaunchQuarter: "Q4 2026",
    priority: 4,
    rationale: "Italy has the most UNESCO World Heritage Sites and some of the world's most important museums (Uffizi, Vatican Museums, Borghese). Italian tourists are heavy museum visitors. Relatively straightforward Latin-script locale with high cultural affinity for art.",
    totalEffortWeeks: 6,
    risks: [
      {
        id: "it_religious_art",
        risk: "Italy's museums are heavily weighted toward Catholic religious art — sensitivity needed",
        likelihood: "medium",
        impact: "medium",
        mitigation: "Cultural review focused on religious art. Partner with Italian art historians.",
      },
    ],
    phases: [
      {
        phase: "preparation",
        name: "Preparation",
        durationWeeks: 2,
        trafficPct: 0,
        scope: ["Contract Italian linguist", "Partner with Uffizi, Vatican Museums", "Generate draft narrations"],
        qualityGates: ["Draft narrations for 3 museums", "Linguist contracted"],
        approver: "i18n Lead",
        monitoring: [],
      },
      {
        phase: "soft_launch",
        name: "Soft Launch",
        durationWeeks: 2,
        trafficPct: 5,
        scope: ["Full Italian UI", "English narration fallback", "Italian onboarding"],
        qualityGates: ["UI coverage > 97%", "User satisfaction >= 3.5/5"],
        approver: "Product Manager",
        monitoring: ["Tour completion", "User satisfaction"],
      },
      {
        phase: "beta",
        name: "Beta",
        durationWeeks: 4,
        trafficPct: 25,
        scope: ["Localized narration for Uffizi, Vatican, Borghese", "Italian TTS voice", "Cultural review for religious art"],
        qualityGates: ["Narration quality >= 7.5/10", "Religious art handling approved", "Tour completion >= 58%"],
        approver: "i18n Lead + Cultural Reviewer",
        monitoring: ["Narration quality", "Cultural issue reports"],
      },
      {
        phase: "general_availability",
        name: "General Availability",
        durationWeeks: 0,
        trafficPct: 100,
        scope: ["Full Italian experience", "Marketing via Italian museum partners"],
        qualityGates: ["All beta gates maintained", "Parity score >= 78"],
        approver: "VP Product",
        monitoring: ["Full parity dashboard"],
      },
    ],
    gaCriteria: [
      "UI translation coverage >= 97%",
      "Narration available for >= 3 partner museums",
      "Tour completion rate >= 58%",
      "User satisfaction >= 3.8/5",
      "Parity score >= 78",
    ],
    rollbackCriteria: [
      "Tour completion rate drops below 35%",
      "User satisfaction drops below 3.0/5",
      "Religious content sensitivity issue reported",
    ],
  },

  // ── 5. Arabic (ar) ─────────────────────────────────────────
  {
    locale: "ar",
    localeName: "Arabic (MSA)",
    targetLaunchQuarter: "Q1 2027",
    priority: 5,
    rationale: "Rapidly growing museum scene in the Gulf (Louvre Abu Dhabi, Museum of the Future Dubai, National Museum Qatar). Arabic-speaking tourists visit European museums in large numbers. RTL expertise from Hebrew helps accelerate.",
    totalEffortWeeks: 12,
    risks: [
      {
        id: "ar_rtl_complexity",
        risk: "Arabic RTL is more complex than Hebrew (connected script, diacritics, letter forms change by position)",
        likelihood: "high",
        impact: "high",
        mitigation: "Build on Hebrew RTL foundation. Extended visual QA for Arabic typography. Test on real Arabic-primary devices.",
      },
      {
        id: "ar_cultural_sensitivity",
        risk: "Islamic art requires specific cultural sensitivity (no depiction of Prophet, sacred calligraphy)",
        likelihood: "medium",
        impact: "high",
        mitigation: "Hire cultural reviewer with Islamic art expertise. Build specific cultural policy for Islamic art context.",
      },
      {
        id: "ar_dialect_variation",
        risk: "Arabic has significant dialect variation. MSA may feel too formal for some visitors.",
        likelihood: "medium",
        impact: "medium",
        mitigation: "Use MSA (Modern Standard Arabic) for narration — universally understood. Monitor feedback on formality level.",
      },
    ],
    phases: [
      {
        phase: "preparation",
        name: "Preparation",
        durationWeeks: 4,
        trafficPct: 0,
        scope: ["Contract Arabic linguist + Islamic art cultural reviewer", "Arabic RTL typography testing", "Partner with Louvre Abu Dhabi", "Build Islamic art cultural policy", "Arabic font optimization"],
        qualityGates: ["Arabic RTL passes all BiDi test cases", "Islamic art policy reviewed and approved", "Arabic font chain validated", "Linguist and cultural reviewer contracted"],
        approver: "i18n Lead",
        monitoring: [],
      },
      {
        phase: "soft_launch",
        name: "Soft Launch",
        durationWeeks: 3,
        trafficPct: 5,
        scope: ["Full Arabic UI (RTL)", "English narration fallback", "Arabic safe phrases", "Arabic onboarding"],
        qualityGates: ["UI coverage > 90%", "RTL layout passes on iOS + Android", "No BiDi rendering bugs", "User satisfaction >= 3.0/5"],
        approver: "Product Manager",
        monitoring: ["RTL layout bugs", "BiDi rendering issues", "User satisfaction"],
      },
      {
        phase: "beta",
        name: "Beta",
        durationWeeks: 6,
        trafficPct: 25,
        scope: ["Localized narration for Louvre Abu Dhabi + 2 European museums", "Arabic TTS voice", "Islamic art cultural review", "Help articles in Arabic"],
        qualityGates: ["Narration quality >= 7/10", "Islamic art handling approved", "TTS pronunciation >= 85%", "Tour completion >= 50%"],
        approver: "i18n Lead + Cultural Reviewer",
        monitoring: ["Cultural sensitivity reports", "RTL rendering", "TTS quality", "Narration scores"],
      },
      {
        phase: "general_availability",
        name: "General Availability",
        durationWeeks: 0,
        trafficPct: 100,
        scope: ["Full Arabic experience", "Marketing in Gulf region"],
        qualityGates: ["All beta gates maintained", "Parity score >= 70"],
        approver: "VP Product",
        monitoring: ["Full parity dashboard"],
      },
    ],
    gaCriteria: [
      "UI translation coverage >= 90%",
      "Narration available for >= 3 museums",
      "Tour completion rate >= 50%",
      "User satisfaction >= 3.5/5",
      "Zero Islamic art sensitivity issues",
      "RTL rendering passes on all test devices",
      "Parity score >= 70",
    ],
    rollbackCriteria: [
      "Islamic art cultural sensitivity issue reported",
      "RTL rendering broken on major device",
      "Tour completion rate drops below 30%",
      "User satisfaction drops below 2.5/5",
    ],
  },
];

// =============================================================================
// FUNCTIONS
// =============================================================================

/** Get playbook for a locale */
export function getPlaybook(locale: string): LocalePlaybook | undefined {
  return LAUNCH_PLAYBOOKS.find((p) => p.locale === locale);
}

/** Get playbooks sorted by priority */
export function getPlaybooksByPriority(): LocalePlaybook[] {
  return [...LAUNCH_PLAYBOOKS].sort((a, b) => a.priority - b.priority);
}

/** Get the current phase for a locale based on traffic percentage */
export function getCurrentPhase(locale: string, currentTrafficPct: number): PlaybookPhase | undefined {
  const playbook = LAUNCH_PLAYBOOKS.find((p) => p.locale === locale);
  if (!playbook) return undefined;
  // Find the phase with the highest traffic <= current
  return [...playbook.phases]
    .filter((p) => p.trafficPct <= currentTrafficPct)
    .sort((a, b) => b.trafficPct - a.trafficPct)[0];
}

/** Get all risks rated high likelihood or high impact */
export function getHighRisks(): Array<{ locale: string; risk: PlaybookRisk }> {
  const results: Array<{ locale: string; risk: PlaybookRisk }> = [];
  for (const pb of LAUNCH_PLAYBOOKS) {
    for (const risk of pb.risks) {
      if (risk.likelihood === "high" || risk.impact === "high") {
        results.push({ locale: pb.locale, risk });
      }
    }
  }
  return results;
}

/** Calculate total effort across all playbooks */
export function getTotalExpansionEffort(): { totalWeeks: number; byLocale: Record<string, number> } {
  const byLocale: Record<string, number> = {};
  let totalWeeks = 0;
  for (const pb of LAUNCH_PLAYBOOKS) {
    byLocale[pb.locale] = pb.totalEffortWeeks;
    totalWeeks += pb.totalEffortWeeks;
  }
  return { totalWeeks, byLocale };
}

/** Check if a locale is ready for the next phase */
export function checkPhaseReadiness(
  locale: string,
  currentPhase: LaunchPhase,
  qualityGateResults: Record<string, boolean>,
): { ready: boolean; failedGates: string[] } {
  const playbook = LAUNCH_PLAYBOOKS.find((p) => p.locale === locale);
  if (!playbook) return { ready: false, failedGates: ["Playbook not found"] };

  const phase = playbook.phases.find((p) => p.phase === currentPhase);
  if (!phase) return { ready: false, failedGates: ["Phase not found"] };

  const failedGates = phase.qualityGates.filter((gate) => !qualityGateResults[gate]);
  return { ready: failedGates.length === 0, failedGates };
}
