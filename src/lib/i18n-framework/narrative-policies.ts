/**
 * =============================================================================
 * NARRATIVE POLICIES — Locale-aware tone, formality, cultural sensitivity
 * =============================================================================
 *
 * Tour narration must feel native, not translated. Each locale has:
 *   - TONE: How warm/formal/playful the narration sounds
 *   - FORMALITY: Pronoun choice, register, politeness level
 *   - CULTURAL SENSITIVITY: What topics require special handling
 *   - PACING: How fast narration flows (CJK vs Latin vs Arabic)
 *   - HUMOR: Whether/how humor works in museum context
 *   - NARRATIVE STYLE: Storytelling conventions per culture
 *
 * These policies are consumed by the AI narration generator as system
 * instructions, ensuring culturally appropriate output.
 *
 * =============================================================================
 */

// =============================================================================
// TYPES
// =============================================================================

export type FormalityLevel = "informal" | "neutral" | "formal" | "very_formal";
export type ToneStyle = "warm" | "scholarly" | "conversational" | "reverent" | "playful" | "authoritative";
export type HumorPolicy = "none" | "subtle_only" | "light" | "cultural_match";
export type PacingStyle = "slow" | "moderate" | "brisk";

export interface NarrativePolicy {
  /** Locale code */
  locale: string;
  /** Display name */
  localeName: string;

  // ── Tone & Register ──────────────────────────────────────────
  /** Default formality level */
  formality: FormalityLevel;
  /** Pronoun/address form (e.g., "vous", "Sie", "usted") */
  addressForm: string;
  /** Address form explanation */
  addressFormNote: string;
  /** Default narration tone */
  tone: ToneStyle;
  /** Allowed tone variations by audience mode */
  toneByAudience: {
    adult: ToneStyle;
    family: ToneStyle;
    expert: ToneStyle;
    accessibility: ToneStyle;
  };

  // ── Pacing & Length ──────────────────────────────────────────
  /** Base narration pacing */
  pacing: PacingStyle;
  /** Words per minute (target for TTS) */
  wordsPerMinute: number;
  /** Average narration length multiplier vs English (1.0 = same) */
  lengthMultiplier: number;
  /** Whether language tends to expand or contract vs English */
  expansionNote: string;

  // ── Narrative Style ──────────────────────────────────────────
  /** Preferred narrative structure */
  narrativeStructure: string;
  /** How to open a stop narration */
  openingStyle: string;
  /** How to transition between ideas */
  transitionStyle: string;
  /** Whether to use rhetorical questions */
  rhetoricalQuestions: boolean;

  // ── Humor ────────────────────────────────────────────────────
  humor: HumorPolicy;
  /** Humor guidelines specific to this locale */
  humorNote: string;

  // ── Cultural Sensitivity ─────────────────────────────────────
  culturalPolicies: CulturalPolicy[];

  // ── Linguistic Rules ─────────────────────────────────────────
  linguisticRules: LinguisticRule[];
}

export interface CulturalPolicy {
  id: string;
  topic: string;
  description: string;
  /** How to handle this topic */
  handling: "avoid" | "handle_carefully" | "acknowledge" | "celebrate";
  /** Specific guidance */
  guidance: string;
}

export interface LinguisticRule {
  id: string;
  rule: string;
  description: string;
  /** Example of correct usage */
  example: string;
  /** Common mistake to avoid */
  antiPattern: string;
}

// =============================================================================
// NARRATIVE POLICIES BY LOCALE
// =============================================================================

export const NARRATIVE_POLICIES: NarrativePolicy[] = [
  // ── English ─────────────────────────────────────────────────
  {
    locale: "en",
    localeName: "English",
    formality: "neutral",
    addressForm: "you",
    addressFormNote: "Universal 'you'. Neither too formal nor too casual.",
    tone: "warm",
    toneByAudience: {
      adult: "warm",
      family: "playful",
      expert: "scholarly",
      accessibility: "warm",
    },
    pacing: "moderate",
    wordsPerMinute: 150,
    lengthMultiplier: 1.0,
    expansionNote: "Baseline language. All other lengths measured relative to English.",
    narrativeStructure: "Hook → Context → Detail → Insight. Start with something surprising or beautiful, then build understanding.",
    openingStyle: "Lead with a question or vivid observation: 'Notice the way light falls across the canvas...'",
    transitionStyle: "Conversational bridges: 'What makes this even more fascinating is...'",
    rhetoricalQuestions: true,
    humor: "light",
    humorNote: "Light humor welcome in adult mode. Avoid puns about death/religion. Self-deprecating museum humor works well.",
    culturalPolicies: [
      {
        id: "en_colonial",
        topic: "Colonial acquisition context",
        description: "Many major English-language museums (British Museum, Met) hold contested objects",
        handling: "acknowledge",
        guidance: "Acknowledge provenance questions factually. 'This piece came to the museum in [year] from [source]. Its origins and journey here remain a topic of scholarly discussion.'",
      },
      {
        id: "en_indigenous",
        topic: "Indigenous art",
        description: "First Nations, Native American, Aboriginal art requires community acknowledgment",
        handling: "handle_carefully",
        guidance: "Use community-preferred names. Acknowledge living cultural traditions. Avoid past-tense for living cultures.",
      },
    ],
    linguisticRules: [
      {
        id: "en_active_voice",
        rule: "Prefer active voice",
        description: "Active voice is more engaging for spoken narration",
        example: "Monet painted this during his stay in Giverny",
        antiPattern: "This was painted by Monet during his stay in Giverny",
      },
      {
        id: "en_concrete_sensory",
        rule: "Use concrete, sensory language",
        description: "Help visitors see what's in front of them",
        example: "Notice the thick, swirling brushstrokes in the sky",
        antiPattern: "The artist employed an impasto technique",
      },
    ],
  },

  // ── Spanish ─────────────────────────────────────────────────
  {
    locale: "es",
    localeName: "Spanish",
    formality: "formal",
    addressForm: "usted",
    addressFormNote: "Use 'usted' (formal you) by default. Never 'tú' in narration — too casual for a museum context. 'Ustedes' for plural.",
    tone: "warm",
    toneByAudience: {
      adult: "warm",
      family: "conversational",
      expert: "scholarly",
      accessibility: "warm",
    },
    pacing: "moderate",
    wordsPerMinute: 160,
    lengthMultiplier: 1.15,
    expansionNote: "Spanish text expands ~15% vs English. Plan for longer narration and wider UI elements.",
    narrativeStructure: "Contexto → Historia → Detalle → Reflexión. Spanish audiences expect a story arc with emotional resolution.",
    openingStyle: "Invitational: 'Observe cómo la luz...' or contextual: 'En el siglo XVIII, cuando...'",
    transitionStyle: "Narrative bridges: 'Lo que hace esto aún más fascinante es...', 'Pero hay más detrás de esta obra...'",
    rhetoricalQuestions: true,
    humor: "subtle_only",
    humorNote: "Subtle wit works. Avoid slapstick or irreverence. Spanish museum culture values dignidad.",
    culturalPolicies: [
      {
        id: "es_religious_art",
        topic: "Religious art (Catholic heritage)",
        description: "Spain has deep Catholic art tradition. Many visitors feel personal connection.",
        handling: "handle_carefully",
        guidance: "Treat religious themes with respect. Describe artistic merit without reducing devotional works to 'just art'. Acknowledge the faith tradition.",
      },
      {
        id: "es_pre_columbian",
        topic: "Pre-Columbian and indigenous art",
        description: "Complex colonial history around indigenous artifacts",
        handling: "acknowledge",
        guidance: "Acknowledge indigenous civilizations by their proper names (Maya, Aztec, Inca). Note cultural continuity with modern communities.",
      },
    ],
    linguisticRules: [
      {
        id: "es_usted_consistency",
        rule: "Consistent 'usted' throughout",
        description: "Never mix tú/usted forms within a tour",
        example: "Observe usted la textura de la pintura",
        antiPattern: "Observa la textura (tú form — too informal)",
      },
      {
        id: "es_gendered_nouns",
        rule: "Use gender-inclusive language where natural",
        description: "Use 'visitantes' instead of gendered alternatives when addressing the audience",
        example: "Los visitantes pueden apreciar...",
        antiPattern: "El visitante puede apreciar... (unnecessarily gendered singular)",
      },
    ],
  },

  // ── Hebrew ──────────────────────────────────────────────────
  {
    locale: "he",
    localeName: "Hebrew",
    formality: "neutral",
    addressForm: "אתה/את (gender-context)",
    addressFormNote: "Hebrew requires gendered 'you'. Use masculine as grammatical default in narration, with plural אתם for group address. Consider gender-neutral alternatives where natural.",
    tone: "warm",
    toneByAudience: {
      adult: "warm",
      family: "conversational",
      expert: "authoritative",
      accessibility: "warm",
    },
    pacing: "moderate",
    wordsPerMinute: 140,
    lengthMultiplier: 0.85,
    expansionNote: "Hebrew text contracts ~15% vs English. Narration tends to be more concise.",
    narrativeStructure: "Direct observation → Historical context → Cultural significance. Hebrew audiences appreciate directness.",
    openingStyle: "Direct and observational: 'שימו לב לדרך שבה...' (Notice the way...)",
    transitionStyle: "Connective: 'מה שמעניין במיוחד הוא...' (What's particularly interesting is...)",
    rhetoricalQuestions: true,
    humor: "cultural_match",
    humorNote: "Israeli humor is direct and self-aware. Light irony works. Avoid heavy-handed humor about historical suffering.",
    culturalPolicies: [
      {
        id: "he_jewish_art",
        topic: "Jewish religious and ritual art",
        description: "Judaica, Torah scrolls, synagogue art",
        handling: "handle_carefully",
        guidance: "Respect religious significance. Use Hebrew terms (menorah, not candelabrum) when discussing Jewish ritual objects.",
      },
      {
        id: "he_holocaust_art",
        topic: "Holocaust-related art and memorial works",
        description: "Art created during or about the Shoah",
        handling: "handle_carefully",
        guidance: "Use 'Shoah' (שואה) rather than 'Holocaust'. Treat with utmost gravity. No humor. Acknowledge survivor testimony when available.",
      },
      {
        id: "he_arab_art",
        topic: "Islamic and Arab art in Israeli museums",
        description: "Many Israeli museums hold significant Islamic art collections",
        handling: "acknowledge",
        guidance: "Present Islamic art with full scholarly respect. Acknowledge the cultural traditions without political framing.",
      },
    ],
    linguisticRules: [
      {
        id: "he_gender_consistency",
        rule: "Gendered verb consistency",
        description: "Hebrew verbs must agree with the implied subject's gender throughout",
        example: "אתם מוזמנים להתבונן (plural, inclusive)",
        antiPattern: "Mixing masculine and feminine forms within the same narration",
      },
      {
        id: "he_rtl_numbers",
        rule: "Numbers and dates in RTL context",
        description: "Dates and numbers display LTR even in RTL text. Ensure proper BiDi markers.",
        example: "נוצר בשנת 1889 (year reads LTR within RTL text)",
        antiPattern: "Missing Unicode BiDi markers causing scrambled date display",
      },
    ],
  },

  // ── French ──────────────────────────────────────────────────
  {
    locale: "fr",
    localeName: "French",
    formality: "formal",
    addressForm: "vous",
    addressFormNote: "Always 'vous' (formal). Never 'tu'. French museum culture is formal and literary.",
    tone: "scholarly",
    toneByAudience: {
      adult: "scholarly",
      family: "warm",
      expert: "authoritative",
      accessibility: "warm",
    },
    pacing: "moderate",
    wordsPerMinute: 155,
    lengthMultiplier: 1.20,
    expansionNote: "French expands ~20% vs English. Articles, prepositions, and elegant constructions add length.",
    narrativeStructure: "Contexte → Analyse → Synthèse. French audiences value intellectual depth and structured argumentation.",
    openingStyle: "Elegant observation or historical context: 'Devant vous se trouve...' (Before you stands...)",
    transitionStyle: "Intellectual bridges: 'Ce qui rend cette œuvre particulièrement remarquable...', 'Il convient de noter que...'",
    rhetoricalQuestions: false,
    humor: "none",
    humorNote: "French museum narration is traditionally serious and literary. Wit is acceptable but humor is rarely expected.",
    culturalPolicies: [
      {
        id: "fr_looted_art",
        topic: "Art looted during WWII / Napoleonic campaigns",
        description: "France's complex history with art acquisition",
        handling: "acknowledge",
        guidance: "Acknowledge provenance history factually when relevant. France has active restitution discussions.",
      },
      {
        id: "fr_african_art",
        topic: "African art in French museums",
        description: "Major repatriation debate around Musée du quai Branly and others",
        handling: "handle_carefully",
        guidance: "Acknowledge the cultural origins and the ongoing international dialogue about stewardship and return.",
      },
    ],
    linguisticRules: [
      {
        id: "fr_vous_consistency",
        rule: "Consistent 'vous' throughout",
        description: "Never switch to 'tu' in any narration mode",
        example: "Vous remarquerez la délicatesse du trait",
        antiPattern: "Tu remarques... (informal 'tu' — inappropriate)",
      },
      {
        id: "fr_art_terms",
        rule: "Use French art terminology",
        description: "Use the French term when it originated in French (en plein air, trompe-l'œil, chiaroscuro)",
        example: "La technique du clair-obscur",
        antiPattern: "The technique of chiaroscuro (mixing English in French narration)",
      },
    ],
  },

  // ── Japanese ────────────────────────────────────────────────
  {
    locale: "ja",
    localeName: "Japanese",
    formality: "very_formal",
    addressForm: "です/ます (desu/masu)",
    addressFormNote: "Use polite desu/masu form consistently. Never casual (だ/da). Keigo (honorific) for artwork creators.",
    tone: "reverent",
    toneByAudience: {
      adult: "reverent",
      family: "warm",
      expert: "authoritative",
      accessibility: "warm",
    },
    pacing: "slow",
    wordsPerMinute: 120,
    lengthMultiplier: 0.80,
    expansionNote: "Japanese contracts ~20% vs English due to compact script. But spoken narration takes longer due to polite forms.",
    narrativeStructure: "Ki-Shō-Ten-Ketsu (起承転結): Introduction → Development → Twist/Insight → Conclusion. Classic Japanese four-part structure.",
    openingStyle: "Observational and invitational: 'こちらの作品をご覧ください...' (Please observe this work...)",
    transitionStyle: "Gentle connections: 'ここで注目していただきたいのは...' (What I'd like you to notice here...)",
    rhetoricalQuestions: false,
    humor: "none",
    humorNote: "Japanese museum culture emphasizes contemplation and respect. Humor is extremely rare in this context.",
    culturalPolicies: [
      {
        id: "ja_shinto_buddhist",
        topic: "Shinto and Buddhist art",
        description: "Religious objects may still hold sacred significance",
        handling: "handle_carefully",
        guidance: "Acknowledge religious significance before artistic analysis. Some objects are still venerated. Use respectful honorific language (お寺, 神社).",
      },
      {
        id: "ja_wartime",
        topic: "WWII-era art and propaganda",
        description: "Sensitive period requiring careful framing",
        handling: "handle_carefully",
        guidance: "Present factually. Avoid judgment or glorification. Acknowledge the complexity of the era.",
      },
    ],
    linguisticRules: [
      {
        id: "ja_desu_masu",
        rule: "Consistent desu/masu form",
        description: "Polite form throughout. Never drop to casual da/dearu unless quoting",
        example: "この作品は1889年に制作されました",
        antiPattern: "この作品は1889年に制作された (casual form — too informal)",
      },
      {
        id: "ja_keigo_artists",
        rule: "Honorific language for artists",
        description: "Use respectful suffix for historical artists",
        example: "モネ先生の作品 or simply モネの作品 (acceptable without 先生 for well-known Western artists)",
        antiPattern: "Using overly casual reference to revered Japanese artists",
      },
    ],
  },
];

// =============================================================================
// FUNCTIONS
// =============================================================================

/** Get narrative policy for a locale */
export function getNarrativePolicy(locale: string): NarrativePolicy | undefined {
  return NARRATIVE_POLICIES.find((p) => p.locale === locale);
}

/** Get cultural policies for a locale */
export function getCulturalPolicies(locale: string): CulturalPolicy[] {
  return NARRATIVE_POLICIES.find((p) => p.locale === locale)?.culturalPolicies ?? [];
}

/** Get linguistic rules for a locale */
export function getLinguisticRules(locale: string): LinguisticRule[] {
  return NARRATIVE_POLICIES.find((p) => p.locale === locale)?.linguisticRules ?? [];
}

/** Get the appropriate tone for a locale + audience combination */
export function getToneForAudience(locale: string, audience: keyof NarrativePolicy["toneByAudience"]): ToneStyle {
  const policy = NARRATIVE_POLICIES.find((p) => p.locale === locale);
  return policy?.toneByAudience[audience] ?? "warm";
}

/** Estimate narration length for a locale given English word count */
export function estimateLocalizedLength(englishWords: number, locale: string): {
  estimatedWords: number;
  estimatedDurationSec: number;
} {
  const policy = NARRATIVE_POLICIES.find((p) => p.locale === locale);
  const multiplier = policy?.lengthMultiplier ?? 1.0;
  const wpm = policy?.wordsPerMinute ?? 150;
  const estimatedWords = Math.round(englishWords * multiplier);
  return {
    estimatedWords,
    estimatedDurationSec: Math.round((estimatedWords / wpm) * 60),
  };
}

/** Get all locales that require extra-careful handling of a topic */
export function getLocalesWithSensitivity(topicKeyword: string): Array<{ locale: string; policy: CulturalPolicy }> {
  const results: Array<{ locale: string; policy: CulturalPolicy }> = [];
  for (const np of NARRATIVE_POLICIES) {
    for (const cp of np.culturalPolicies) {
      if (cp.topic.toLowerCase().includes(topicKeyword.toLowerCase()) ||
          cp.description.toLowerCase().includes(topicKeyword.toLowerCase())) {
        results.push({ locale: np.locale, policy: cp });
      }
    }
  }
  return results;
}

/** Check if a locale uses rhetorical questions in narration */
export function usesRhetoricalQuestions(locale: string): boolean {
  return NARRATIVE_POLICIES.find((p) => p.locale === locale)?.rhetoricalQuestions ?? true;
}
