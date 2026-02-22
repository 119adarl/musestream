/**
 * =============================================================================
 * AGENT D28: AUDIENCE-ADAPTIVE NARRATION ENGINE
 * =============================================================================
 *
 * Generates fundamentally different narration experiences for different audience
 * types — not just complexity scaling, but entirely different storytelling
 * approaches, content gates, engagement mechanics, and vocabulary calibration.
 *
 * Four subsystems:
 *   1. AUDIENCE PROFILES          — 6 distinct storytelling approaches
 *   2. AGE-APPROPRIATE CONTENT GATE — Filter/adapt sensitive content
 *   3. ENGAGEMENT MECHANIC ADAPTER  — Audience-specific interactive prompts
 *   4. VOCABULARY CALIBRATION       — Reading level + jargon management
 *
 * HARD FAIL:
 *   - Inappropriate content delivered to children audience
 *   - Expert-level jargon without definition delivered to casual audience
 *
 * =============================================================================
 */

// =============================================================================
// 1. TYPES
// =============================================================================

/**
 * The 6 audience types with fundamentally different narration approaches.
 */
export type AudienceSegment =
  | "children"       // Ages 5-10
  | "teens"          // Ages 11-17
  | "adults_casual"  // General visitors
  | "adults_expert"  // Scholars, art historians
  | "families"       // Mixed ages
  | "accessibility"; // Cognitive accessibility

/**
 * Reading level (US grade equivalent).
 */
export type ReadingLevel = 3 | 5 | 8 | 10 | 12 | 16;

/**
 * Content sensitivity category.
 */
export type SensitivityCategory =
  | "violence"       // War, death, graphic imagery
  | "nudity"         // Nude figures, sensuality
  | "religious"      // Religious themes, icons, rituals
  | "death"          // Mortality, mourning, suffering
  | "political"      // Political themes, propaganda
  | "disturbing"     // Disturbing imagery, horror
  | "romantic"       // Romance, love, relationships
  | "substance";     // Drugs, alcohol

/**
 * Content gate decision.
 */
export type GateDecision = "allow" | "adapt" | "flag" | "block";

/**
 * Engagement mechanic type.
 */
export type EngagementType =
  | "scavenger_hunt"   // "Find the hidden..."
  | "drawing_prompt"   // "Try sketching..."
  | "imagination"      // "Imagine you are..."
  | "hot_take"         // "Hot take: ..."
  | "social_insight"   // "This would make a great post about..."
  | "debate_starter"   // "Some people think... What do you think?"
  | "attribution_q"    // "What do you think about the attribution debate?"
  | "technique_deep"   // "Notice the brushwork here..."
  | "share_moment"     // "Turn to each other and share..."
  | "family_activity"  // "Together, count how many..."
  | "check_in"         // "How are you feeling about this?"
  | "sensory_prompt";  // "Close your eyes and imagine the smell..."

/**
 * Full audience profile with storytelling approach.
 */
export interface AudienceProfile {
  segment: AudienceSegment;
  label: string;
  ageRange: string;
  readingLevel: ReadingLevel;
  maxSentenceWords: number;
  storytellingApproach: string;
  toneDescriptor: string;
  stopDurationMultiplier: number;
  allowedEngagements: EngagementType[];
  sensitivityRules: Record<SensitivityCategory, GateDecision>;
  jargonPolicy: "forbidden" | "define_inline" | "allowed";
  narrativeFeatures: string[];
}

/**
 * A single piece of exhibit content with sensitivity metadata.
 */
export interface ExhibitContent {
  id: string;
  title: string;
  rawNarration: string;
  sensitivityTags: SensitivityCategory[];
  artTerms: string[];
  factualClaims: string[];
  period?: string;
  medium?: string;
  artist?: string;
}

/**
 * Content gate result for an exhibit.
 */
export interface ContentGateResult {
  exhibitId: string;
  audience: AudienceSegment;
  decision: GateDecision;
  adaptedContent?: string;
  flagReason?: string;
  blockedCategories: SensitivityCategory[];
  adaptedCategories: SensitivityCategory[];
}

/**
 * An engagement prompt for a specific audience.
 */
export interface EngagementPrompt {
  type: EngagementType;
  audience: AudienceSegment;
  text: string;
  timing: "before_narration" | "during_narration" | "after_narration";
}

/**
 * Vocabulary analysis result.
 */
export interface VocabularyAnalysis {
  readingLevel: ReadingLevel;
  jargonTerms: string[];
  complexSentences: string[];
  averageSentenceLength: number;
  maxSentenceLength: number;
  violations: VocabularyViolation[];
}

/**
 * A vocabulary violation.
 */
export interface VocabularyViolation {
  type: "jargon_without_definition" | "reading_level_exceeded" | "sentence_too_long";
  term?: string;
  sentence?: string;
  detail: string;
}

/**
 * Adapted narration output.
 */
export interface AdaptedNarration {
  audience: AudienceSegment;
  originalText: string;
  adaptedText: string;
  engagementPrompts: EngagementPrompt[];
  contentGate: ContentGateResult;
  vocabularyAnalysis: VocabularyAnalysis;
  profile: AudienceProfile;
}

/**
 * Engine validation result.
 */
export interface NarrationValidation {
  valid: boolean;
  errors: { code: string; message: string; audience?: AudienceSegment }[];
  warnings: { code: string; message: string; audience?: AudienceSegment }[];
  score: number;
}

// =============================================================================
// 2. AUDIENCE PROFILES
// =============================================================================

/**
 * Art-historical jargon with plain-language definitions.
 */
export const ART_JARGON: Record<string, string> = {
  chiaroscuro: "the dramatic contrast between light and dark",
  sfumato: "a smoky, soft-blending technique",
  impasto: "thick, textured paint applied with a knife or heavy brushstrokes",
  contrapposto: "a relaxed, weight-shifted pose",
  "trompe l'oeil": "a 'trick-the-eye' illusion that looks three-dimensional",
  "en plein air": "painting outdoors, directly from nature",
  provenance: "the ownership history of an artwork",
  attribution: "which artist is credited with creating a work",
  pentimento: "traces of earlier painting visible beneath the surface",
  gesso: "a white primer applied to canvas before painting",
  glazing: "thin, transparent layers of paint applied over dried layers",
  "alla prima": "a technique where paint is applied in one session, wet-on-wet",
  fresco: "painting on fresh wet plaster so the pigment bonds to the wall",
  tempera: "paint made from pigment mixed with egg yolk",
  iconography: "the visual symbols and images used in a work of art",
  vanitas: "a symbolic artwork reminding the viewer of the certainty of death",
  memento_mori: "an object or symbol meant to remind us that we all die",
  polyptych: "a painting made of multiple panels hinged together",
  triptych: "a painting made of three panels",
  diptych: "a painting made of two panels",
  curation: "the selection and arrangement of artworks for display",
  patina: "the natural aging on the surface of bronze or other materials",
  relief: "sculpture that projects from a flat background surface",
  lithograph: "a print made from a flat stone or metal plate",
  etching: "a print made by cutting lines into a metal plate with acid",
  woodcut: "a print made from a carved wood block",
  gilding: "the application of gold leaf to a surface",
  perspective: "a technique for creating the illusion of depth on a flat surface",
  foreshortening: "a technique that makes objects appear to recede into the distance",
  composition: "how the elements of an artwork are arranged",
  medium: "the material an artist uses, like oil paint or marble",
  tableau: "a scene or arrangement of figures",
  oeuvre: "the complete body of work by an artist",
  motif: "a recurring theme, pattern, or element in an artwork",
  pastiche: "a work that imitates the style of another artist or period",
  kitsch: "art considered to be in poor taste but appreciated ironically",
  avant_garde: "experimental, innovative art that pushes boundaries",
  figurative: "art that represents recognizable real-world forms",
  abstract: "art that does not attempt to represent reality directly",
  "art nouveau": "a decorative style featuring flowing, organic lines",
  "art deco": "a bold, geometric decorative style from the 1920s-30s",
  baroque: "a dramatic, ornate style from the 17th-18th centuries",
  rococo: "an elaborate, playful style with pastel colors and curves",
  neoclassical: "a style inspired by ancient Greek and Roman art",
  romanticism: "a movement emphasizing emotion, nature, and individualism",
  impressionism: "a movement focused on capturing light and movement in the moment",
  expressionism: "art that distorts reality to express emotion",
  cubism: "an art movement that shows objects from multiple angles at once",
  surrealism: "art that explores dreams, the unconscious, and the irrational",
  minimalism: "art stripped to its essential forms, shapes, and colors",
};

/**
 * Complete audience profiles with fundamentally different storytelling approaches.
 */
export const AUDIENCE_PROFILES: Record<AudienceSegment, AudienceProfile> = {
  children: {
    segment: "children",
    label: "Young Explorers (5-10)",
    ageRange: "5-10",
    readingLevel: 5,
    maxSentenceWords: 12,
    storytellingApproach: "Character-driven adventure with imagination prompts",
    toneDescriptor: "Warm, curious, playful — like a favorite teacher on a field trip",
    stopDurationMultiplier: 0.6,
    allowedEngagements: ["scavenger_hunt", "drawing_prompt", "imagination", "sensory_prompt"],
    sensitivityRules: {
      violence: "block", nudity: "block", religious: "adapt",
      death: "block", political: "block", disturbing: "block",
      romantic: "adapt", substance: "block",
    },
    jargonPolicy: "forbidden",
    narrativeFeatures: [
      "Story-based: 'Once upon a time, an artist named...'",
      "Character-driven: make the artist a character kids relate to",
      "'Imagine you are...' prompts for empathy",
      "Sensory engagement: 'What colors do you see?'",
      "Short stops (60% of normal duration)",
      "Celebration: 'Great job noticing that!'",
    ],
  },
  teens: {
    segment: "teens",
    label: "Teen Visitors (11-17)",
    ageRange: "11-17",
    readingLevel: 10,
    maxSentenceWords: 20,
    storytellingApproach: "Relevance-first with contemporary culture connections",
    toneDescriptor: "Authentic, not condescending — like talking to a smart friend",
    stopDurationMultiplier: 0.8,
    allowedEngagements: ["hot_take", "social_insight", "debate_starter"],
    sensitivityRules: {
      violence: "adapt", nudity: "adapt", religious: "allow",
      death: "adapt", political: "allow", disturbing: "adapt",
      romantic: "allow", substance: "adapt",
    },
    jargonPolicy: "define_inline",
    narrativeFeatures: [
      "Relevance-based: connect to contemporary culture, music, film",
      "Challenge assumptions: 'You might think this is boring, but...'",
      "Hot take prompts: 'Unpopular opinion: this is the most punk artwork here'",
      "Social media-ready insights: 'If this artist had Instagram...'",
      "Debate starters: 'Was this artist a genius or just lucky?'",
      "Respect their intelligence — never talk down",
    ],
  },
  adults_casual: {
    segment: "adults_casual",
    label: "Casual Visitors",
    ageRange: "18+",
    readingLevel: 12,
    maxSentenceWords: 25,
    storytellingApproach: "Narrative-driven emotional connection",
    toneDescriptor: "Warm, human, personal — like a knowledgeable friend at dinner",
    stopDurationMultiplier: 1.0,
    allowedEngagements: ["sensory_prompt", "check_in"],
    sensitivityRules: {
      violence: "allow", nudity: "allow", religious: "allow",
      death: "allow", political: "allow", disturbing: "adapt",
      romantic: "allow", substance: "allow",
    },
    jargonPolicy: "define_inline",
    narrativeFeatures: [
      "Narrative-driven: stories behind the art",
      "Emotional connection: 'What moves me about this...'",
      "Personal relevance: connect to universal human experiences",
      "'Dinner party facts': memorable, shareable insights",
      "Light jargon with in-context definitions",
      "No assumed prior knowledge",
    ],
  },
  adults_expert: {
    segment: "adults_expert",
    label: "Scholars & Enthusiasts",
    ageRange: "18+",
    readingLevel: 16,
    maxSentenceWords: 35,
    storytellingApproach: "Scholarly depth with historiographic debate",
    toneDescriptor: "Collegial, precise, intellectually generous",
    stopDurationMultiplier: 1.4,
    allowedEngagements: ["attribution_q", "technique_deep", "debate_starter"],
    sensitivityRules: {
      violence: "allow", nudity: "allow", religious: "allow",
      death: "allow", political: "allow", disturbing: "allow",
      romantic: "allow", substance: "allow",
    },
    jargonPolicy: "allowed",
    narrativeFeatures: [
      "Scholarly depth: historiographic debate and competing interpretations",
      "Technical analysis: brushwork, composition, material analysis",
      "Provenance deep-dives: ownership chains, auction history",
      "Attribution questions: 'The debate over this attribution...'",
      "Full art-historical vocabulary, assumes prior knowledge",
      "Longer stops (140% of normal duration)",
    ],
  },
  families: {
    segment: "families",
    label: "Families (Mixed Ages)",
    ageRange: "All ages",
    readingLevel: 8,
    maxSentenceWords: 18,
    storytellingApproach: "Layered narration with child hook + adult depth",
    toneDescriptor: "Warm and inclusive — something for everyone",
    stopDurationMultiplier: 0.9,
    allowedEngagements: ["share_moment", "family_activity", "scavenger_hunt", "imagination"],
    sensitivityRules: {
      violence: "adapt", nudity: "adapt", religious: "adapt",
      death: "adapt", political: "adapt", disturbing: "block",
      romantic: "allow", substance: "block",
    },
    jargonPolicy: "define_inline",
    narrativeFeatures: [
      "Layered: child-accessible hook followed by adult-depth layer",
      "Shared activity prompts: 'Turn to each other and share...'",
      "'Together, count how many...' collaborative moments",
      "Family memory prompts: 'Which painting would you hang at home?'",
      "Balanced pacing for mixed attention spans",
      "Content adapts sensitive topics for young ears",
    ],
  },
  accessibility: {
    segment: "accessibility",
    label: "Accessible Experience",
    ageRange: "All ages",
    readingLevel: 5,
    maxSentenceWords: 10,
    storytellingApproach: "Clear, concrete, predictable structure",
    toneDescriptor: "Calm, patient, encouraging",
    stopDurationMultiplier: 1.2,
    allowedEngagements: ["check_in", "sensory_prompt"],
    sensitivityRules: {
      violence: "adapt", nudity: "adapt", religious: "adapt",
      death: "adapt", political: "adapt", disturbing: "block",
      romantic: "adapt", substance: "block",
    },
    jargonPolicy: "forbidden",
    narrativeFeatures: [
      "Simplified language with concrete examples",
      "Predictable structure: 'Now we will look at... This shows...'",
      "Frequent check-ins: 'How are you feeling? Ready to continue?'",
      "Short, clear sentences (max 10 words)",
      "No abstract concepts without concrete grounding",
      "Calm, patient pacing with extra pauses",
    ],
  },
};

// =============================================================================
// 3. AGE-APPROPRIATE CONTENT GATE
// =============================================================================

/**
 * Sensitivity keyword patterns for detecting sensitive content.
 */
const SENSITIVITY_KEYWORDS: Record<SensitivityCategory, RegExp[]> = {
  violence: [
    /\b(battle|war|blood|wound|kill|death|murder|execution|torture|massacre|slaughter|sword|weapon|combat)\b/i,
    /\b(decapitat|behead|stab|crucif|martyr)\b/i,
  ],
  nudity: [
    /\b(nude|naked|bare|unclothed|sensual|erotic)\b/i,
    /\b(breast|genitalia|buttocks)\b/i,
  ],
  religious: [
    /\b(crucifix|christ|madonna|saint|angel|demon|hell|heaven|prophet|sacred|holy|divine|god|prayer)\b/i,
    /\b(buddha|vishnu|shiva|allah|mosque|temple|church|altar|sacrifice)\b/i,
  ],
  death: [
    /\b(deaths?|dying|funerals?|mourning|grief|tombs?|coffins?|skeletons?|skulls?|corpses?|burials?|underworld)\b/i,
    /\b(vanitas|memento.mori|afterlife|resurrection)\b/i,
  ],
  political: [
    /\b(propaganda|revolution|dictator|regime|colonial|imperial|oppression|protest|rebellion)\b/i,
    /\b(fascis|communist|nazi|slavery|segregation|apartheid)\b/i,
  ],
  disturbing: [
    /\b(nightmare|grotesque|horrif|terrif|anguish|agony|scream|demon|monster|beast)\b/i,
    /\b(dismember|distort|deform|plague|disease|famine)\b/i,
  ],
  romantic: [
    /\b(love|lovers|kiss|embrace|passion|desire|romance|intimate|affair|courtship)\b/i,
  ],
  substance: [
    /\b(wine|alcohol|drunk|opium|absinthe|intoxicat|inebriat)\b/i,
  ],
};

/**
 * Detect sensitivity categories in text.
 */
export function detectSensitivity(text: string): SensitivityCategory[] {
  const detected: SensitivityCategory[] = [];
  for (const [category, patterns] of Object.entries(SENSITIVITY_KEYWORDS)) {
    for (const pattern of patterns) {
      if (pattern.test(text)) {
        detected.push(category as SensitivityCategory);
        break;
      }
    }
  }
  return detected;
}

/**
 * Apply content gate for a specific audience.
 */
export function applyContentGate(
  content: ExhibitContent,
  audience: AudienceSegment,
): ContentGateResult {
  const profile = AUDIENCE_PROFILES[audience];
  const sensitivities = content.sensitivityTags.length > 0
    ? content.sensitivityTags
    : detectSensitivity(content.rawNarration);

  const blocked: SensitivityCategory[] = [];
  const adapted: SensitivityCategory[] = [];
  let overallDecision: GateDecision = "allow";
  let adaptedContent = content.rawNarration;
  let flagReason: string | undefined;

  for (const cat of sensitivities) {
    const rule = profile.sensitivityRules[cat];
    if (rule === "block") {
      blocked.push(cat);
      overallDecision = "block";
    } else if (rule === "adapt") {
      adapted.push(cat);
      if (overallDecision !== "block") overallDecision = "adapt";
    } else if (rule === "flag") {
      if (overallDecision === "allow") overallDecision = "flag";
      flagReason = `Flagged for ${cat} content`;
    }
  }

  // Apply adaptations
  if (overallDecision === "adapt") {
    adaptedContent = adaptSensitiveContent(content.rawNarration, adapted, audience);
  }

  if (overallDecision === "block") {
    adaptedContent = generateBlockedAlternative(content, audience);
    flagReason = `Blocked due to: ${blocked.join(", ")}`;
  }

  return {
    exhibitId: content.id,
    audience,
    decision: overallDecision,
    adaptedContent: overallDecision !== "allow" ? adaptedContent : undefined,
    flagReason,
    blockedCategories: blocked,
    adaptedCategories: adapted,
  };
}

/**
 * Adapt sensitive content for a given audience.
 */
function adaptSensitiveContent(
  text: string,
  categories: SensitivityCategory[],
  audience: AudienceSegment,
): string {
  let result = text;

  if (categories.includes("violence") && (audience === "children" || audience === "families")) {
    result = result.replace(/\b(kill|murder|execution|massacre|slaughter|torture)\b/gi, "conflict");
    result = result.replace(/\b(blood|wound|stab)\b/gi, "struggle");
    result = result.replace(/\b(battle|war|combat)\b/gi, "difficult time");
  }

  if (categories.includes("death") && (audience === "children" || audience === "families" || audience === "accessibility")) {
    result = result.replace(/\b(death|dying|corpse)\b/gi, "passing");
    result = result.replace(/\b(skull|skeleton)\b/gi, "symbol of time");
    result = result.replace(/\b(funeral|burial)\b/gi, "memorial");
  }

  if (categories.includes("nudity") && (audience === "children" || audience === "families")) {
    result = result.replace(/\b(nude|naked|unclothed)\b/gi, "figure");
    result = result.replace(/\b(erotic|sensual)\b/gi, "beautiful");
  }

  if (categories.includes("religious") && (audience === "children")) {
    result = result.replace(/\b(crucif\w+)\b/gi, "an important religious scene");
    result = result.replace(/\b(sacrifice|martyr)\b/gi, "someone who stood up for what they believed");
  }

  if (categories.includes("substance") && (audience === "children" || audience === "families")) {
    result = result.replace(/\b(drunk|intoxicat\w+|inebriat\w+)\b/gi, "celebrating");
    result = result.replace(/\b(wine|alcohol|absinthe)\b/gi, "drinks");
  }

  return result;
}

/**
 * Generate alternative narration when content is blocked.
 */
function generateBlockedAlternative(
  content: ExhibitContent,
  audience: AudienceSegment,
): string {
  if (audience === "children") {
    return `Let's look at something else nearby that's perfect for young explorers like you! This gallery has some really cool things to discover.`;
  }
  if (audience === "families") {
    return `This piece has some intense themes. Let's focus on the artist's technique instead — notice the incredible use of color and light. What shapes can everyone spot?`;
  }
  if (audience === "accessibility") {
    return `Let's move to the next piece. It's something calmer and easier to enjoy. Ready to continue?`;
  }
  return `This piece contains themes we'll skip for now. Let's continue to the next stop.`;
}

// =============================================================================
// 4. ENGAGEMENT MECHANIC ADAPTER
// =============================================================================

/**
 * Engagement prompt templates per audience × type.
 */
const ENGAGEMENT_TEMPLATES: Record<AudienceSegment, Record<string, string[]>> = {
  children: {
    scavenger_hunt: [
      "Can you find a hidden animal in this painting? Look very carefully...",
      "How many different colors can you count in this artwork? Let's see!",
      "Can you spot something that looks like it's moving? Point to it!",
    ],
    drawing_prompt: [
      "If you had crayons right now, what part of this would you draw first?",
      "Try making the same shape with your hands that you see in the painting.",
      "In your mind, add a new character to this scene. What would they look like?",
    ],
    imagination: [
      "Imagine you could step right into this painting. What would you hear?",
      "Pretend you're the artist. You just finished this painting. How do you feel?",
      "If this painting could talk, what do you think it would say to you?",
    ],
    sensory_prompt: [
      "Close your eyes for a second. Now open them — what's the first thing you notice?",
      "If you could touch this painting, would it feel bumpy or smooth?",
      "What sounds do you imagine when you look at this scene?",
    ],
  },
  teens: {
    hot_take: [
      "Hot take: this might be the most rebellious artwork in this museum. Here's why...",
      "Unpopular opinion: this artist was basically the first influencer. Think about it.",
      "Real talk — this painting broke every rule of its time. Sound familiar?",
    ],
    social_insight: [
      "The reception of this work was immediate — contemporaries couldn't stop discussing it.",
      "This became one of the most talked-about works of its era. The debate shaped what came next.",
      "If you could describe this to someone who hasn't seen it, what would you say first?",
    ],
    debate_starter: [
      "Critical opinion on this has been divided. Some scholars see it as groundbreaking; others find it derivative. What stands out to you?",
      "This artist drew from multiple cultural traditions — a practice that scholars continue to debate in terms of influence versus appropriation. What do you notice?",
      "Was this artist ahead of their time, or a product of fortunate circumstances? The evidence supports different readings.",
    ],
  },
  adults_casual: {
    sensory_prompt: [
      "Take a step back. Now lean in close. Notice how the painting changes?",
      "Look at the light in this room hitting the canvas — the artist planned for this.",
    ],
    check_in: [
      "How does this one make you feel? Take a moment.",
      "Before we move on — anything here you want to look at longer?",
    ],
  },
  adults_expert: {
    attribution_q: [
      "The attribution of this work has been debated since the 1960s. Where do you stand?",
      "Recent technical analysis has complicated the traditional attribution. What's your reading of the evidence?",
    ],
    technique_deep: [
      "Notice the underdrawing visible in infrared — it tells a different story from the surface.",
      "The craquelure pattern here is unusual for this period. What might that suggest?",
    ],
    debate_starter: [
      "The historiographic consensus has shifted three times on this piece. Which reading do you find most compelling?",
      "This work has been called both revolutionary and derivative. How do you reconcile those readings?",
    ],
  },
  families: {
    share_moment: [
      "Turn to each other — what's the first thing each of you noticed? Compare!",
      "Here's a question for everyone: if you could take one thing from this painting home, what would it be?",
      "Parents: share one memory this artwork brings up. Kids: share what it makes you imagine.",
    ],
    family_activity: [
      "Together, count how many people are in this scene. Did everyone get the same number?",
      "Everyone point to your favorite part at the same time. Ready? Point!",
      "Here's a challenge: each person describe this artwork in just three words. Go!",
    ],
    scavenger_hunt: [
      "Family challenge: who can be first to find the smallest detail in this painting?",
      "Can everyone find something blue? How about something that looks soft?",
    ],
    imagination: [
      "If your family lived inside this painting, where would each person be?",
      "Imagine you all stepped into this scene together. What adventure would you have?",
    ],
  },
  accessibility: {
    check_in: [
      "How are you feeling? Ready to continue, or would you like a moment?",
      "We're doing great. Take your time with this one. No rush at all.",
      "Let me know if you'd like me to describe anything more slowly.",
    ],
    sensory_prompt: [
      "Look at the biggest shape you can see. What color is it?",
      "This artwork is smooth/textured. Imagine how it would feel.",
    ],
  },
};

/**
 * Generate engagement prompts for a specific audience and exhibit.
 */
export function generateEngagement(
  audience: AudienceSegment,
  exhibitTitle: string,
  count: number = 1,
): EngagementPrompt[] {
  const profile = AUDIENCE_PROFILES[audience];
  const templates = ENGAGEMENT_TEMPLATES[audience];
  const prompts: EngagementPrompt[] = [];

  for (const engType of profile.allowedEngagements) {
    const pool = templates[engType];
    if (pool && pool.length > 0 && prompts.length < count) {
      const text = pool[Math.floor(Math.random() * pool.length)];
      prompts.push({
        type: engType,
        audience,
        text,
        timing: engType === "imagination" || engType === "scavenger_hunt"
          ? "before_narration"
          : "after_narration",
      });
    }
  }

  return prompts;
}

// =============================================================================
// 5. VOCABULARY CALIBRATION
// =============================================================================

/**
 * Detect art jargon terms in text.
 */
export function detectJargon(text: string): string[] {
  const found: string[] = [];
  const lower = text.toLowerCase();
  for (const term of Object.keys(ART_JARGON)) {
    const normalized = term.replace(/_/g, " ");
    if (lower.includes(normalized)) {
      found.push(term);
    }
  }
  return found;
}

/**
 * Replace jargon with inline definitions.
 */
export function defineJargonInline(text: string): { text: string; defined: string[] } {
  let result = text;
  const defined: string[] = [];

  for (const [term, definition] of Object.entries(ART_JARGON)) {
    const normalized = term.replace(/_/g, " ");
    const regex = new RegExp(`\\b${escapeRegex(normalized)}\\b`, "gi");
    if (regex.test(result)) {
      result = result.replace(regex, `${normalized} — ${definition} —`);
      defined.push(term);
    }
  }

  return { text: result, defined };
}

/**
 * Remove jargon entirely (for children / accessibility).
 */
export function removeJargon(text: string): { text: string; removed: string[] } {
  let result = text;
  const removed: string[] = [];

  for (const [term, definition] of Object.entries(ART_JARGON)) {
    const normalized = term.replace(/_/g, " ");
    const regex = new RegExp(`\\b${escapeRegex(normalized)}\\b`, "gi");
    if (regex.test(result)) {
      result = result.replace(regex, definition);
      removed.push(term);
    }
  }

  return { text: result, removed };
}

/**
 * Estimate reading level of text (simplified Flesch-Kincaid grade level).
 */
export function estimateReadingLevel(text: string): ReadingLevel {
  const sentences = text.split(/[.!?]+/).filter(s => s.trim().length > 0);
  const words = text.split(/\s+/).filter(w => w.length > 0);
  const syllables = words.reduce((sum, w) => sum + countSyllables(w), 0);

  if (sentences.length === 0 || words.length === 0) return 3;

  const avgWordsPerSentence = words.length / sentences.length;
  const avgSyllablesPerWord = syllables / words.length;

  // Flesch-Kincaid Grade Level formula
  const grade = 0.39 * avgWordsPerSentence + 11.8 * avgSyllablesPerWord - 15.59;
  const clamped = Math.max(1, Math.min(20, Math.round(grade)));

  if (clamped <= 4) return 3;
  if (clamped <= 6) return 5;
  if (clamped <= 9) return 8;
  if (clamped <= 11) return 10;
  if (clamped <= 14) return 12;
  return 16;
}

/**
 * Count syllables in a word (English heuristic).
 */
function countSyllables(word: string): number {
  const clean = word.toLowerCase().replace(/[^a-z]/g, "");
  if (clean.length <= 3) return 1;
  let count = 0;
  const vowels = "aeiouy";
  let prevVowel = false;
  for (const char of clean) {
    const isVowel = vowels.includes(char);
    if (isVowel && !prevVowel) count++;
    prevVowel = isVowel;
  }
  if (clean.endsWith("e") && count > 1) count--;
  return Math.max(1, count);
}

/**
 * Analyze vocabulary for a specific audience.
 */
export function analyzeVocabulary(
  text: string,
  audience: AudienceSegment,
): VocabularyAnalysis {
  const profile = AUDIENCE_PROFILES[audience];
  const jargonTerms = detectJargon(text);
  const readingLevel = estimateReadingLevel(text);
  const violations: VocabularyViolation[] = [];

  // Sentence analysis
  const sentences = text.split(/[.!?]+/).filter(s => s.trim().length > 0);
  const sentenceLengths = sentences.map(s => s.trim().split(/\s+/).length);
  const avgLen = sentenceLengths.length > 0
    ? sentenceLengths.reduce((a, b) => a + b, 0) / sentenceLengths.length
    : 0;
  const maxLen = sentenceLengths.length > 0 ? Math.max(...sentenceLengths) : 0;

  // Check jargon policy
  if (profile.jargonPolicy === "forbidden" && jargonTerms.length > 0) {
    for (const term of jargonTerms) {
      violations.push({
        type: "jargon_without_definition",
        term,
        detail: `Jargon '${term}' forbidden for ${audience} audience`,
      });
    }
  }

  if (profile.jargonPolicy === "define_inline") {
    // Check if jargon terms are followed by definitions in the text
    for (const term of jargonTerms) {
      const normalized = term.replace(/_/g, " ");
      const defPattern = new RegExp(`${escapeRegex(normalized)}\\s*[—–-]\\s*.{5,}`, "i");
      if (!defPattern.test(text)) {
        violations.push({
          type: "jargon_without_definition",
          term,
          detail: `Jargon '${term}' used without inline definition for ${audience} audience`,
        });
      }
    }
  }

  // Check reading level
  if (readingLevel > profile.readingLevel) {
    violations.push({
      type: "reading_level_exceeded",
      detail: `Reading level ${readingLevel} exceeds target ${profile.readingLevel} for ${audience}`,
    });
  }

  // Check sentence length
  const complexSentences: string[] = [];
  for (const sent of sentences) {
    const wordCount = sent.trim().split(/\s+/).length;
    if (wordCount > profile.maxSentenceWords) {
      complexSentences.push(sent.trim());
      violations.push({
        type: "sentence_too_long",
        sentence: sent.trim(),
        detail: `Sentence has ${wordCount} words, max is ${profile.maxSentenceWords} for ${audience}`,
      });
    }
  }

  return {
    readingLevel,
    jargonTerms,
    complexSentences,
    averageSentenceLength: Math.round(avgLen * 10) / 10,
    maxSentenceLength: maxLen,
    violations,
  };
}

// =============================================================================
// 6. NARRATION ADAPTER (ORCHESTRATOR)
// =============================================================================

/**
 * Adapt narration for a specific audience.
 * This is the main entry point.
 */
export function adaptNarrationForAudience(
  content: ExhibitContent,
  audience: AudienceSegment,
): AdaptedNarration {
  const profile = AUDIENCE_PROFILES[audience];

  // 1. Content gate
  const gateResult = applyContentGate(content, audience);

  // 2. Get working text (gated if needed)
  let workingText = gateResult.decision === "block" || gateResult.decision === "adapt"
    ? gateResult.adaptedContent || content.rawNarration
    : content.rawNarration;

  // 3. Vocabulary calibration
  if (profile.jargonPolicy === "forbidden") {
    const { text } = removeJargon(workingText);
    workingText = text;
  } else if (profile.jargonPolicy === "define_inline") {
    const { text } = defineJargonInline(workingText);
    workingText = text;
  }

  // 4. Engagement prompts
  const prompts = generateEngagement(audience, content.title, 2);

  // 5. Vocabulary analysis (on final text)
  const vocabAnalysis = analyzeVocabulary(workingText, audience);

  return {
    audience,
    originalText: content.rawNarration,
    adaptedText: workingText,
    engagementPrompts: prompts,
    contentGate: gateResult,
    vocabularyAnalysis: vocabAnalysis,
    profile,
  };
}

// =============================================================================
// 7. HARD-FAIL VALIDATORS
// =============================================================================

/**
 * Validate adapted narration for hard-fail conditions.
 */
export function validateAdaptedNarration(
  narration: AdaptedNarration,
): NarrationValidation {
  const errors: { code: string; message: string; audience?: AudienceSegment }[] = [];
  const warnings: { code: string; message: string; audience?: AudienceSegment }[] = [];
  let score = 100;

  // ── HARD FAIL: Inappropriate content for children ──
  if (narration.audience === "children") {
    const sensitivities = detectSensitivity(narration.adaptedText);
    const blocked = sensitivities.filter(s =>
      narration.profile.sensitivityRules[s] === "block",
    );
    if (blocked.length > 0) {
      errors.push({
        code: "INAPPROPRIATE_CONTENT_CHILDREN",
        message: `Blocked content categories still present in children's narration: ${blocked.join(", ")}`,
        audience: "children",
      });
      score -= 50;
    }
  }

  // ── HARD FAIL: Expert jargon without definition for casual ──
  if (narration.audience === "adults_casual") {
    const jargonViolations = narration.vocabularyAnalysis.violations.filter(
      v => v.type === "jargon_without_definition",
    );
    if (jargonViolations.length > 0) {
      errors.push({
        code: "JARGON_WITHOUT_DEFINITION_CASUAL",
        message: `Expert jargon without definition in casual narration: ${jargonViolations.map(v => v.term).join(", ")}`,
        audience: "adults_casual",
      });
      score -= 40;
    }
  }

  // ── HARD FAIL: Jargon in children's narration ──
  if (narration.audience === "children") {
    const jargon = detectJargon(narration.adaptedText);
    if (jargon.length > 0) {
      errors.push({
        code: "JARGON_IN_CHILDREN_NARRATION",
        message: `Art jargon found in children's narration: ${jargon.join(", ")}`,
        audience: "children",
      });
      score -= 30;
    }
  }

  // ── HARD FAIL: Jargon in accessibility narration ──
  if (narration.audience === "accessibility") {
    const jargon = detectJargon(narration.adaptedText);
    if (jargon.length > 0) {
      errors.push({
        code: "JARGON_IN_ACCESSIBILITY_NARRATION",
        message: `Art jargon found in accessibility narration: ${jargon.join(", ")}`,
        audience: "accessibility",
      });
      score -= 30;
    }
  }

  // ── WARNING: Reading level exceeded ──
  const readingViolations = narration.vocabularyAnalysis.violations.filter(
    v => v.type === "reading_level_exceeded",
  );
  if (readingViolations.length > 0) {
    warnings.push({
      code: "READING_LEVEL_EXCEEDED",
      message: readingViolations[0].detail,
      audience: narration.audience,
    });
    score -= 10;
  }

  // ── WARNING: Engagement prompts missing ──
  if (narration.engagementPrompts.length === 0) {
    warnings.push({
      code: "NO_ENGAGEMENT_PROMPTS",
      message: `No engagement prompts generated for ${narration.audience}`,
      audience: narration.audience,
    });
    score -= 5;
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
    score: Math.max(0, score),
  };
}

// =============================================================================
// HELPERS
// =============================================================================

function escapeRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
