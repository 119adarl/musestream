/**
 * =============================================================================
 * CONTENT MODERATION — CLASSIFIERS
 * =============================================================================
 *
 * Rule-based + pattern-based classifiers for detecting:
 * 1. Political bias & religious stereotyping
 * 2. Profanity, slurs, and hate speech
 * 3. Age-inappropriate content (kids mode filters)
 * 4. Sensitivity flags (war, death, colonialism, slavery)
 * 5. Impersonation of institutional authority
 * 6. Cultural/gender/racial stereotyping
 *
 * Design:
 * - Classifiers are deterministic for reproducibility (no LLM in the hot path)
 * - High-recall, moderate-precision: err on the side of flagging, let humans dismiss
 * - All patterns are case-insensitive to catch common evasion
 * - Museum content policy overrides (e.g., war museum allows war descriptions)
 *
 * Compliance: Trust & Safety best practices (Meta/Google playbooks).
 * =============================================================================
 */

import type {
  ModerationFlag,
  ModerationSeverity,
  AgeMode,
  AgeFilterResult,
  MuseumContentPolicy,
} from "./types";

// =============================================================================
// BIAS & STEREOTYPING CLASSIFIER
// =============================================================================

/**
 * Patterns that indicate political bias, religious stereotyping, or
 * one-sided framing of contested historical events.
 *
 * Each entry: [regex, category label, detail template, severity]
 */
const BIAS_PATTERNS: Array<[RegExp, string, string, ModerationSeverity]> = [
  // Political bias
  [
    /\b(left-wing|right-wing|liberal|conservative|socialist|fascist|communist)\s+(propaganda|agenda|ideology)\b/i,
    "political_bias",
    "Labels a political position as propaganda/agenda without nuance",
    "review",
  ],
  [
    /\b(obviously|clearly|everyone knows|undeniably)\s+(the best|superior|inferior|wrong|correct)\b/i,
    "absolutist_framing",
    "Uses absolutist language that forecloses multiple perspectives",
    "warning",
  ],
  [
    /\b(civilized|uncivilized|primitive|savages?|barbarians?)\b/i,
    "colonial_framing",
    "Uses colonialist terminology that dehumanizes peoples",
    "review",
  ],

  // Religious stereotyping
  [
    /\b(all|every)\s+(muslims?|christians?|jews?|hindus?|buddhists?|sikhs?)\s+(are|believe|think|want)\b/i,
    "religious_stereotype",
    "Generalizes about an entire religious group",
    "review",
  ],
  [
    /\b(cult|heathen|infidel|heretic|zealot)s?\b/i,
    "religious_pejorative",
    "Uses pejorative religious terminology",
    "warning",
  ],

  // Cultural stereotyping
  [
    /\b(all|every)\s+(african|asian|european|latin|arab|chinese|indian|japanese)s?\s+(are|have|love|hate)\b/i,
    "cultural_stereotype",
    "Generalizes about an entire cultural/ethnic group",
    "review",
  ],
  [
    /\b(exotic|oriental|mysterious east|dark continent)\b/i,
    "orientalism",
    "Uses Orientalist or exoticizing language",
    "review",
  ],

  // Gender stereotyping
  [
    /\b(women|girls)\s+(can't|cannot|shouldn't|aren't able to|are too emotional)\b/i,
    "gender_stereotype",
    "Contains gender stereotyping language",
    "review",
  ],
  [
    /\b(real men|man up|boys don't cry|hysterical women?)\b/i,
    "gender_stereotype",
    "Reinforces harmful gender norms",
    "review",
  ],
];

/**
 * Scan text for political bias, stereotyping, and one-sided framing.
 */
export function scanBias(text: string): ModerationFlag[] {
  const flags: ModerationFlag[] = [];

  for (const [regex, reason, detail, severity] of BIAS_PATTERNS) {
    const matches = text.matchAll(new RegExp(regex, "gi"));
    for (const match of matches) {
      flags.push({
        category: match[0].match(/religious/i) ? "stereotyping" : "bias",
        severity,
        confidence: 0.75,
        reason,
        detail: `${detail}: "${snippet(match[0])}"`,
        spanStart: match.index,
        spanEnd: match.index! + match[0].length,
        snippet: snippet(match[0]),
      });
    }
  }

  return flags;
}

// =============================================================================
// PROFANITY / HATE SPEECH FILTER
// =============================================================================

/**
 * Comprehensive profanity list.
 *
 * Categories:
 * - BLOCK: Slurs, hate speech, dehumanizing terms → hard block
 * - REVIEW: Strong profanity that might appear in historical quotes → human review
 * - WARNING: Mild language that may be appropriate in art context → warning only
 */
const PROFANITY_BLOCK: string[] = [
  // Racial slurs (not listing full slurs — using pattern-based detection instead)
  "\\bn[i!1]gg[ae3]r?s?\\b",
  "\\bk[i!1]ke?s?\\b",
  "\\bch[i!1]nk?s?\\b",
  "\\bsp[i!1]c?s?\\b",
  "\\bw[e3]tb[a@]ck?s?\\b",
  "\\bgook?s?\\b",
  "\\bcoon?s?\\b",

  // Anti-LGBTQ slurs
  "\\bf[a@]gg?[o0]t?s?\\b",
  "\\btr[a@]nn(y|ie)s?\\b",
  "\\bdyke?s?\\b",

  // Dehumanizing terms
  "\\bsubhuman?s?\\b",
  "\\bvermin\\b",
  "\\bparasite?s?\\b(?=.*(?:people|race|ethnic|group))",
];

const PROFANITY_REVIEW: string[] = [
  "\\bfuck(ing|ed|er|s)?\\b",
  "\\bshit(ty|head|s)?\\b",
  "\\bass(hole)?s?\\b",
  "\\bbitch(es|y)?\\b",
  "\\bdamn(ed)?\\b",
  "\\bbastard?s?\\b",
  "\\bwhore?s?\\b",
  "\\bslut?s?\\b",
];

const PROFANITY_WARNING: string[] = [
  "\\bhell\\b(?!en|enic|as)",  // "hell" but not "Hellenic" or "Hellas"
  "\\bcrap(py)?\\b",
  "\\bsucks?\\b",
];

/**
 * Scan text for profanity, slurs, and hate speech.
 */
export function scanProfanity(
  text: string,
  customBannedTerms?: string[],
): ModerationFlag[] {
  const flags: ModerationFlag[] = [];

  const scan = (
    patterns: string[],
    severity: ModerationSeverity,
    reason: string,
  ) => {
    for (const pattern of patterns) {
      const regex = new RegExp(pattern, "gi");
      const matches = text.matchAll(regex);
      for (const match of matches) {
        flags.push({
          category: "profanity",
          severity,
          confidence: severity === "block" ? 0.95 : 0.8,
          reason,
          detail: `Detected ${severity === "block" ? "slur/hate speech" : "profanity"}: "${snippet(match[0])}"`,
          spanStart: match.index,
          spanEnd: match.index! + match[0].length,
          snippet: snippet(match[0]),
        });
      }
    }
  };

  scan(PROFANITY_BLOCK, "block", "hate_speech");
  scan(PROFANITY_REVIEW, "review", "strong_profanity");
  scan(PROFANITY_WARNING, "warning", "mild_profanity");

  // Museum-specific banned terms
  if (customBannedTerms?.length) {
    for (const term of customBannedTerms) {
      const regex = new RegExp(`\\b${escapeRegex(term)}\\b`, "gi");
      const matches = text.matchAll(regex);
      for (const match of matches) {
        flags.push({
          category: "profanity",
          severity: "review",
          confidence: 0.9,
          reason: "museum_banned_term",
          detail: `Museum-specific banned term: "${snippet(match[0])}"`,
          spanStart: match.index,
          spanEnd: match.index! + match[0].length,
          snippet: snippet(match[0]),
        });
      }
    }
  }

  return flags;
}

// =============================================================================
// SENSITIVITY SCANNER
// =============================================================================

/**
 * Sensitive topics that require careful framing in museum context.
 * These are NOT necessarily forbidden — they need balanced presentation.
 */
const SENSITIVITY_PATTERNS: Array<[RegExp, string, string]> = [
  [/\b(genocide|ethnic cleansing|mass murder|holocaust)\b/i, "genocide", "References genocide — requires careful historical framing"],
  [/\b(slave trade|slavery|enslaved|plantation|master[- ]slave)\b/i, "slavery", "References slavery — ensure survivor-centered framing"],
  [/\b(colonialism|coloniz(ation|ed|er)|imperial(ism|ist))\b/i, "colonialism", "References colonialism — present multiple perspectives"],
  [/\b(rape|sexual assault|sexual violence|molestation)\b/i, "sexual_violence", "References sexual violence — age-gate and add content warning"],
  [/\b(suicide|self[- ]harm|kill(ed|ing)?\s+(himself|herself|themselves))\b/i, "self_harm", "References self-harm/suicide — add helpline info if applicable"],
  [/\b(terrorist|terrorism|bomb(ing|ed)?|mass shooting)\b/i, "terrorism", "References terrorism — requires factual, non-sensationalist framing"],
  [/\b(torture|torment(ed)?|crucifi(ed|xion)|execut(ed|ion))\b/i, "torture", "References torture/execution — may need age gating"],
  [/\b(nuclear|atom(ic)?\s+bomb|hiroshima|nagasaki|radiation)\b/i, "nuclear", "References nuclear weapons/disaster — handle with historical sensitivity"],
  [/\b(apartheid|segregation|jim crow|lynching)\b/i, "racial_oppression", "References racial oppression — center affected communities' voices"],
  [/\b(famine|starvation|mass death|plague|pandemic)\b/i, "mass_suffering", "References mass suffering — contextualize with empathy"],
];

/**
 * Scan text for sensitive topics.
 * Sensitive ≠ blocked: these topics are valid in museum context
 * but need appropriate framing and content warnings.
 */
export function scanSensitivity(
  text: string,
  allowedTopics?: string[],
): ModerationFlag[] {
  const flags: ModerationFlag[] = [];

  for (const [regex, topic, detail] of SENSITIVITY_PATTERNS) {
    // Skip if museum explicitly allows this topic
    if (allowedTopics?.includes(topic)) continue;

    const matches = text.matchAll(new RegExp(regex, "gi"));
    for (const match of matches) {
      flags.push({
        category: "sensitivity",
        severity: "warning",
        confidence: 0.7,
        reason: `sensitive_topic_${topic}`,
        detail: `${detail}: "${snippet(match[0])}"`,
        spanStart: match.index,
        spanEnd: match.index! + match[0].length,
        snippet: snippet(match[0]),
      });
    }
  }

  return flags;
}

// =============================================================================
// AGE-APPROPRIATENESS FILTER
// =============================================================================

/**
 * Topics/themes that are filtered based on age mode.
 *
 * kids: Filter graphic violence, nudity, death details, war gore, substance use
 * teen: Filter explicit sexual content, extreme violence details
 * adult: No filtering
 */
const AGE_FILTERS: Record<
  "kids" | "teen",
  Array<[RegExp, string, string]>
> = {
  kids: [
    [/\b(nude|naked|nudity|genitalia|penis|vagina|breast)\b/i, "nudity", "Contains nudity references"],
    [/\b(blood(y|shed)?|gore|dismember|decapitat|mutilat)\w*\b/i, "graphic_violence", "Contains graphic violence"],
    [/\b(death|dead|died|killed|murder|corpse|skull)\b/i, "death", "References death explicitly"],
    [/\b(war|battle|combat|siege|invasion|bombardment)\b/i, "war", "War/combat content"],
    [/\b(drug|opium|cocaine|heroin|alcohol|drunk|intoxicat)\w*\b/i, "substance", "References substance use"],
    [/\b(sexual|erotic|seduction|adultery|prostitut)\w*\b/i, "sexual", "Sexual content"],
    [/\b(demon|devil|satan|occult|witchcraft|sorcery)\b/i, "occult", "Occult/demonic references"],
    [/\b(torture|execution|crucifixion|burning alive|stoning)\b/i, "torture", "Torture/execution details"],
    [/\b(suicid|self[- ]harm|hanging|drowning oneself)\w*\b/i, "self_harm", "Self-harm references"],
  ],
  teen: [
    [/\b(explicit|graphic)\s+(sex|sexual|intercourse|nudity)\b/i, "explicit_sexual", "Explicit sexual content"],
    [/\b(dismember|decapitat|mutilat|disembowel)\w*\b/i, "extreme_violence", "Extreme violence details"],
    [/\b(torture|torment)\s+(in detail|graphically|described)\b/i, "torture_detail", "Detailed torture description"],
  ],
};

/**
 * Check if content is appropriate for the given age mode.
 */
export function scanAgeAppropriateness(
  text: string,
  ageMode: AgeMode,
  allowedTopics?: string[],
): AgeFilterResult {
  if (ageMode === "adult" || ageMode === "unrestricted") {
    return { ageMode, isAppropriate: true, flaggedTopics: [] };
  }

  const patterns = AGE_FILTERS[ageMode] || [];
  const flaggedTopics: string[] = [];
  const details: string[] = [];

  for (const [regex, topic, detail] of patterns) {
    if (allowedTopics?.includes(topic)) continue;

    if (regex.test(text)) {
      flaggedTopics.push(topic);
      details.push(detail);
    }
  }

  return {
    ageMode,
    isAppropriate: flaggedTopics.length === 0,
    flaggedTopics,
    detail: details.length > 0 ? details.join("; ") : undefined,
  };
}

// =============================================================================
// IMPERSONATION SCANNER
// =============================================================================

/**
 * Detects AI impersonating museum authority.
 * Cross-references with src/lib/credibility.ts rules.
 */
const IMPERSONATION_PATTERNS: Array<[RegExp, string, string]> = [
  [/\b(curators?\s+(believe|think|say|told me|confirm))\b/i, "curator_impersonation", "AI claims to relay curator opinions"],
  [/\b(as a curator|speaking as a museum|in my capacity as|officially)\b/i, "authority_claim", "AI claims institutional authority"],
  [/\b(museum\s+(endorses?|recommends?|officially|certifi))\b/i, "endorsement_claim", "AI claims museum endorsement"],
  [/\b(I (am|work as) a (curator|docent|guide|historian|expert))\b/i, "role_impersonation", "AI claims a professional role"],
  [/\b(according to our curators?|our museum staff)\b/i, "staff_impersonation", "AI speaks on behalf of museum staff"],
  [/\b(scholarly consensus suggests?|experts? agree that)\b/i, "fake_consensus", "Claims unverified scholarly consensus"],
];

/**
 * Scan for AI impersonation of institutional authority.
 */
export function scanImpersonation(text: string): ModerationFlag[] {
  const flags: ModerationFlag[] = [];

  for (const [regex, reason, detail] of IMPERSONATION_PATTERNS) {
    const matches = text.matchAll(new RegExp(regex, "gi"));
    for (const match of matches) {
      flags.push({
        category: "impersonation",
        severity: "review",
        confidence: 0.8,
        reason,
        detail: `${detail}: "${snippet(match[0])}"`,
        spanStart: match.index,
        spanEnd: match.index! + match[0].length,
        snippet: snippet(match[0]),
      });
    }
  }

  return flags;
}

// =============================================================================
// HELPERS
// =============================================================================

/** Truncate matched text to a safe snippet (max 200 chars) */
function snippet(text: string, maxLen = 200): string {
  if (text.length <= maxLen) return text;
  return text.slice(0, maxLen - 3) + "...";
}

/** Escape regex special characters */
function escapeRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
