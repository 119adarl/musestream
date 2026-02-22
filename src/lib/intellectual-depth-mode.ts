/**
 * =============================================================================
 * INTELLECTUAL DEPTH MODE — Concept-First Tour Experience
 * =============================================================================
 *
 * Design philosophy:
 *   The guide speaks like a brilliant museum curator giving a private tour
 *   to a fellow scholar. Every observation opens a conceptual door. Ideas
 *   stack across stops. Citations appear in speech, not just metadata.
 *   Cross-museum references ground claims in the wider art-historical field.
 *   Weak comparisons and shallow observations are actively detected and
 *   upgraded to multi-layered insight.
 *
 * THIS IS NOT ANALYTICAL MODE.
 *   Analytical mode strips emotion and demands evidence structure.
 *   Intellectual depth mode WELCOMES emotion — it demands that emotion
 *   be EARNED through conceptual grounding, not asserted gratuitously.
 *
 * PRINCIPLES:
 *   1. Every stop must introduce or develop at least one CONCEPT.
 *   2. Concepts stack: later stops must reference earlier conceptual groundwork.
 *   3. Citations are spoken aloud — "as Berger argues in Ways of Seeing..."
 *   4. Cross-museum references used when grounded (from verified registry).
 *   5. Weak comparisons detected and upgraded to multi-axis analysis.
 *   6. Historiographic awareness: how understanding has CHANGED over time.
 *   7. Intellectual generosity: the guide opens doors, doesn't lecture.
 *
 * FORBIDDEN:
 *   - Shallow observations: "This is a painting of a woman."
 *   - Weak comparisons: "This is similar to other Impressionist works."
 *   - Assertion without grounding: "This changed art forever."
 *   - Dead-end facts: dates/dimensions without conceptual framing
 *   - Monologic delivery: the guide must invite intellectual participation
 *
 * REQUIRED:
 *   - Concept introduction at each stop
 *   - Concept stacking (back-references to earlier conceptual threads)
 *   - At least 3 spoken citations per tour
 *   - At least 2 cross-museum references per tour
 *   - At least 1 historiographic shift noted per tour
 *   - Intellectual engagement prompts (not rhetorical questions)
 * =============================================================================
 */

import type { Language } from "./i18n/languages";

// =============================================================================
// TYPES
// =============================================================================

/** A concept thread that runs through the tour */
export interface ConceptThread {
  /** Unique concept ID */
  id: string;
  /** Short label (e.g., "gaze", "materiality", "absence") */
  label: string;
  /** Longer description for the guide */
  description: string;
  /** Domain: which field of thought this concept belongs to */
  domain: ConceptDomain;
  /** Which stop indices have engaged this concept */
  stopIndices: number[];
  /** How many times this concept has been referenced so far */
  referenceCount: number;
}

export type ConceptDomain =
  | "art-theory"         // formal / visual analysis
  | "philosophy"         // epistemology, phenomenology, aesthetics
  | "social-history"     // class, power, patronage
  | "material-culture"   // craft, process, medium as meaning
  | "iconography"        // symbol, narrative, allegory
  | "reception-history"  // how the work has been read across time
  | "comparative"        // connections across traditions/regions
  | "cognitive-science"  // perception, attention, neuro-aesthetics
  | "conservation"       // condition, restoration, materiality over time
  | "museum-studies";    // display, curation, institutional framing

/** A spoken citation to be woven into narration */
export interface SpokenCitation {
  /** The scholar/author */
  author: string;
  /** The work (book, article, lecture) */
  work: string;
  /** Year of publication */
  year: number;
  /** The claim or framework being cited */
  claim: string;
  /** How to speak it naturally */
  spokenForm: string;
  /** Grounding: is this a widely known reference? */
  grounding: "canonical" | "specialist" | "recent";
  /** Domain it belongs to */
  domain: ConceptDomain;
}

/** A cross-museum reference suitable for spoken narration */
export interface SpokenCrossRef {
  /** Current work's likely theme/medium/artist */
  matchContext: string[];
  /** The reference to another museum/work */
  spokenForm: string;
  /** Grounding source */
  grounding: "encyclopedia" | "art-history-textbook" | "museum-catalog" | "universally-known";
  /** Confidence in accuracy */
  confidence: number;
}

/** A shallow insight pattern to detect and upgrade */
export interface ShallowPattern {
  /** Detection regex */
  pattern: RegExp;
  /** Why it's shallow */
  diagnosis: string;
  /** Upgrade template (uses {title}, {artist}, {concept} placeholders) */
  upgrade: string;
  /** Label for logging */
  label: string;
}

/** Concept stack entry — tracks what concepts have been laid down */
export interface ConceptStackEntry {
  stopIndex: number;
  conceptId: string;
  conceptLabel: string;
  /** The key phrase that introduced this concept */
  anchorPhrase: string;
}

/** Result of intellectual depth processing */
export interface IntellectualDepthResult {
  text: string;
  conceptsIntroduced: string[];
  conceptsReferenced: string[];
  citationsAdded: number;
  crossRefsAdded: number;
  shallowPatternsUpgraded: number;
}

// =============================================================================
// CANONICAL CITATION LIBRARY — Grounded scholarly references
// =============================================================================
// RULES:
//   1. Every citation must be a real, published work
//   2. Authors, titles, and years must be accurate
//   3. Claims attributed must actually appear in the cited work
//   4. "canonical" = any educated museum-goer would recognize it
//   5. "specialist" = art history students would know it
//   6. "recent" = published in last 20 years, may need context
// =============================================================================

export const CITATION_LIBRARY: readonly SpokenCitation[] = Object.freeze([
  // ── ART THEORY & VISUAL ANALYSIS ──────────────────────────────────────
  {
    author: "John Berger",
    work: "Ways of Seeing",
    year: 1972,
    claim: "the way we see things is affected by what we know or what we believe",
    spokenForm: "As John Berger argued in Ways of Seeing, what you know changes what you see. Look at this piece with that in mind.",
    grounding: "canonical",
    domain: "art-theory",
  },
  {
    author: "Ernst Gombrich",
    work: "Art and Illusion",
    year: 1960,
    claim: "artists do not paint what they see but see what they paint — perception is shaped by schema",
    spokenForm: "Gombrich made a powerful case in Art and Illusion that artists don't simply copy reality — they work within inherited visual schemas, seeing through the lens of what they've already learned to paint. Look at this piece and ask: what schema is at work here?",
    grounding: "canonical",
    domain: "art-theory",
  },
  {
    author: "Heinrich Wölfflin",
    work: "Principles of Art History",
    year: 1915,
    claim: "not everything is possible at every time — style evolves through formal polarities",
    spokenForm: "Wölfflin's Principles of Art History showed that style isn't arbitrary — it moves between poles like linear and painterly, closed and open form. You can see that tension right here.",
    grounding: "specialist",
    domain: "art-theory",
  },
  {
    author: "Clement Greenberg",
    work: "Modernist Painting",
    year: 1960,
    claim: "each art form should explore what is unique and irreducible to itself — for painting, that is flatness",
    spokenForm: "Greenberg's essay on Modernist Painting argued that painting should embrace its own flatness rather than pretend to be a window. That debate is alive in what you're seeing.",
    grounding: "canonical",
    domain: "art-theory",
  },
  {
    author: "Michael Baxandall",
    work: "Painting and Experience in Fifteenth-Century Italy",
    year: 1972,
    claim: "the period eye — viewers brought culturally specific visual skills to paintings",
    spokenForm: "Baxandall called it the 'period eye' — the idea that a fifteenth-century merchant read paintings with entirely different visual skills than we bring today.",
    grounding: "specialist",
    domain: "social-history",
  },

  // ── PHILOSOPHY & AESTHETICS ───────────────────────────────────────────
  {
    author: "Walter Benjamin",
    work: "The Work of Art in the Age of Mechanical Reproduction",
    year: 1935,
    claim: "the aura of an artwork — its unique presence in time and space — is diminished by reproduction",
    spokenForm: "Walter Benjamin wrote about the 'aura' of an original artwork — its unique presence in time and space, something no reproduction can carry. Standing in front of the original is the test of whether that idea holds up for you.",
    grounding: "canonical",
    domain: "philosophy",
  },
  {
    author: "Susan Sontag",
    work: "On Photography",
    year: 1977,
    claim: "to photograph is to appropriate the thing photographed — it puts you in a certain relation to the world",
    spokenForm: "Susan Sontag argued that photography isn't passive seeing — it's an act of possession. Think about that the next time you raise your phone here.",
    grounding: "canonical",
    domain: "philosophy",
  },
  {
    author: "Maurice Merleau-Ponty",
    work: "Eye and Mind",
    year: 1961,
    claim: "the painter gives visible existence to what profane vision believes to be invisible",
    spokenForm: "The philosopher Merleau-Ponty believed that painting makes visible what ordinary seeing misses — not by copying the world, but by showing how we actually experience it. Ask yourself: does this piece show you something your eyes normally skip?",
    grounding: "specialist",
    domain: "philosophy",
  },
  {
    author: "Roland Barthes",
    work: "The Death of the Author",
    year: 1967,
    claim: "the birth of the reader must be at the cost of the death of the author",
    spokenForm: "Roland Barthes famously argued that once a work is made, the artist's intention doesn't own its meaning — you, the viewer, complete it. Your reading of this is as valid as any scholar's.",
    grounding: "canonical",
    domain: "philosophy",
  },
  {
    author: "Arthur Danto",
    work: "The Transfiguration of the Commonplace",
    year: 1981,
    claim: "what makes something art isn't how it looks but what it means — the 'artworld' creates art",
    spokenForm: "Arthur Danto asked: what makes something art? His answer: not how it looks, but the theory and history that surround it. This piece wouldn't be 'art' without the conversation around it.",
    grounding: "specialist",
    domain: "philosophy",
  },

  // ── SOCIAL HISTORY & POWER ────────────────────────────────────────────
  {
    author: "Linda Nochlin",
    work: "Why Have There Been No Great Women Artists?",
    year: 1971,
    claim: "the question is not about talent but about institutional structures that excluded women from training",
    spokenForm: "Linda Nochlin's landmark essay asked why there were 'no great women artists' — then showed the question itself was rigged. The real barrier was institutional, not talent.",
    grounding: "canonical",
    domain: "social-history",
  },
  {
    author: "Edward Said",
    work: "Orientalism",
    year: 1978,
    claim: "the West constructed the 'Orient' as an imagined other to define itself against",
    spokenForm: "Edward Said demonstrated that what Europeans called 'the Orient' was largely a projection — a mirror for European self-definition. Keep that in mind when you look at how this work frames its subject.",
    grounding: "canonical",
    domain: "social-history",
  },
  {
    author: "Carol Duncan",
    work: "Civilizing Rituals: Inside Public Art Museums",
    year: 1995,
    claim: "museums are ritual spaces that script how visitors move, look, and feel",
    spokenForm: "Carol Duncan argued that museums are designed rituals — the lighting, the path, the silence are all telling you how to feel. You're inside that ritual right now.",
    grounding: "specialist",
    domain: "museum-studies",
  },

  // ── CONTEMPORARY & CRITICAL THEORY ─────────────────────────────────────
  {
    author: "Griselda Pollock",
    work: "Vision and Difference",
    year: 1988,
    claim: "art history is not a neutral discipline — it was built to exclude the perspectives of women and non-European makers",
    spokenForm: "Griselda Pollock's Vision and Difference argued that the very structure of art history — its categories, its canon — was designed to make certain voices invisible. When you look at who's on these walls, and who isn't, that argument becomes hard to dismiss.",
    grounding: "specialist",
    domain: "social-history",
  },
  {
    author: "T.J. Clark",
    work: "The Painting of Modern Life",
    year: 1985,
    claim: "Impressionism wasn't just about light — it was about the social experience of modernity, class, and spectacle",
    spokenForm: "T.J. Clark showed that Impressionism wasn't just an optical experiment — it was a way of painting the anxieties of modern city life: class mixing, consumption, spectacle. What looks beautiful was also uncomfortable.",
    grounding: "specialist",
    domain: "social-history",
  },
  {
    author: "Hal Foster",
    work: "The Return of the Real",
    year: 1996,
    claim: "the avant-garde didn't simply break with tradition — it keeps returning, each time revealing what the previous version repressed",
    spokenForm: "Hal Foster's The Return of the Real argues that radical art movements don't just happen once — they return, each time forcing us to confront what the earlier version avoided.",
    grounding: "specialist",
    domain: "reception-history",
  },
  {
    author: "Homi Bhabha",
    work: "The Location of Culture",
    year: 1994,
    claim: "cultural meaning is produced in the in-between spaces — hybridity, not purity, is where meaning lives",
    spokenForm: "Homi Bhabha's The Location of Culture tells us that the most interesting meaning happens not in fixed traditions but in the hybrid spaces between them. This piece sits in exactly that kind of in-between.",
    grounding: "specialist",
    domain: "comparative",
  },
  {
    author: "Fred Wilson",
    work: "Mining the Museum (Maryland Historical Society, Baltimore)",
    year: 1992,
    claim: "by rearranging museum objects, you can make visible the stories that institutions suppress",
    spokenForm: "In 1992 the artist Fred Wilson rearranged the Maryland Historical Society's own collection — placing slave shackles alongside ornate silver — to surface histories the display had left out. It's a powerful reminder that how objects are arranged shapes what stories get told.",
    grounding: "specialist",
    domain: "museum-studies",
  },
  {
    author: "Rosalind Krauss",
    work: "The Originality of the Avant-Garde",
    year: 1985,
    claim: "the myth of originality in art conceals the reality that all art is built on repetition and convention",
    spokenForm: "Rosalind Krauss dismantled the myth that avant-garde art is purely original. Every 'new' gesture, she showed, relies on conventions it claims to reject. Look at this piece with that lens — what conventions is it borrowing even as it breaks rules?",
    grounding: "specialist",
    domain: "art-theory",
  },
  {
    author: "Gayatri Spivak",
    work: "Can the Subaltern Speak?",
    year: 1988,
    claim: "the voices of the marginalized are not simply unheard — they are structurally silenced by the systems that claim to represent them",
    spokenForm: "Gayatri Spivak's essential question — 'Can the subaltern speak?' — haunts every museum label. Whose voice is this narration in? Whose is missing? That question applies directly to what you're looking at.",
    grounding: "canonical",
    domain: "social-history",
  },
  {
    author: "Svetlana Alpers",
    work: "The Art of Describing",
    year: 1983,
    claim: "Dutch art wasn't about Italian-style narrative — it was about the act of describing the visible world",
    spokenForm: "Svetlana Alpers argued that Dutch Golden Age art operated on completely different rules than Italian art. It wasn't about telling stories — it was about the pleasure and precision of describing what the eye sees.",
    grounding: "specialist",
    domain: "art-theory",
  },

  // ── MATERIAL CULTURE & PROCESS ────────────────────────────────────────
  {
    author: "Tim Ingold",
    work: "Making: Anthropology, Archaeology, Art and Architecture",
    year: 2013,
    claim: "making is not imposing form on matter — it is a process of correspondence with materials",
    spokenForm: "Tim Ingold argues that making art isn't imposing an idea onto material — it's a conversation with the material. The maker responds to what the medium does. Look at how that happened here.",
    grounding: "specialist",
    domain: "material-culture",
  },
  {
    author: "George Kubler",
    work: "The Shape of Time",
    year: 1962,
    claim: "every artwork is both a solution to a problem and the origin of new problems",
    spokenForm: "George Kubler's Shape of Time proposed that every object is a solution to a problem — and simultaneously creates new problems for future makers. This piece sits at exactly such a junction.",
    grounding: "specialist",
    domain: "art-theory",
  },

  // ── RECEPTION HISTORY ─────────────────────────────────────────────────
  {
    author: "Hans Robert Jauss",
    work: "Toward an Aesthetic of Reception",
    year: 1967,
    claim: "a work's meaning changes as the 'horizon of expectations' of its audience shifts",
    spokenForm: "Jauss introduced the idea of a 'horizon of expectations' — meaning that this work meant something entirely different to its first audience than it does to you today.",
    grounding: "specialist",
    domain: "reception-history",
  },
  {
    author: "Aby Warburg",
    work: "Mnemosyne Atlas (unfinished, 1924–1929)",
    year: 1929,
    claim: "images carry emotional formulas across centuries — pathos survives in visual form",
    spokenForm: "Aby Warburg spent his life tracing what he called 'pathos formulas' — recurring gestures of grief, ecstasy, triumph that appear across centuries of art. His Mnemosyne Atlas, unfinished at his death in 1929, mapped those recurrences. Look for one here.",
    grounding: "specialist",
    domain: "iconography",
  },

  // ── COGNITIVE / PERCEPTION ────────────────────────────────────────────
  {
    author: "James Elkins",
    work: "The Object Stares Back",
    year: 1996,
    claim: "we don't just look at objects — objects look back at us, changing what we are",
    spokenForm: "James Elkins wrote that looking is never one-directional — the object stares back at you, and the act of seeing changes both you and it.",
    grounding: "specialist",
    domain: "cognitive-science",
  },

  // ── CONSERVATION ──────────────────────────────────────────────────────
  {
    author: "Cesare Brandi",
    work: "Theory of Restoration",
    year: 1963,
    claim: "restoration must respect the work's historical journey — removing all marks of time is falsification",
    spokenForm: "The restorer Cesare Brandi argued that an artwork's cracks and discoloration are part of its story. To erase them completely would be to falsify the object.",
    grounding: "specialist",
    domain: "conservation",
  },
]);

// =============================================================================
// CONCEPT VOCABULARY — Reusable conceptual frameworks for stacking
// =============================================================================

export const CONCEPT_VOCABULARY: readonly ConceptThread[] = Object.freeze([
  {
    id: "gaze",
    label: "the gaze",
    description: "Who is looking at whom, and what power dynamics that implies",
    domain: "philosophy",
    stopIndices: [],
    referenceCount: 0,
  },
  {
    id: "materiality",
    label: "materiality",
    description: "The physical substance of the work as carrier of meaning",
    domain: "material-culture",
    stopIndices: [],
    referenceCount: 0,
  },
  {
    id: "absence",
    label: "absence and presence",
    description: "What is NOT shown, and what that silence communicates",
    domain: "philosophy",
    stopIndices: [],
    referenceCount: 0,
  },
  {
    id: "time-layers",
    label: "temporal layering",
    description: "How the object carries multiple time periods simultaneously",
    domain: "reception-history",
    stopIndices: [],
    referenceCount: 0,
  },
  {
    id: "institutional-frame",
    label: "the institutional frame",
    description: "How the museum context changes what the object means",
    domain: "museum-studies",
    stopIndices: [],
    referenceCount: 0,
  },
  {
    id: "maker-intention",
    label: "maker's intention vs. viewer's reading",
    description: "The gap between what was meant and what is received",
    domain: "art-theory",
    stopIndices: [],
    referenceCount: 0,
  },
  {
    id: "scale-intimacy",
    label: "scale and intimacy",
    description: "How physical size creates or destroys intimate encounter",
    domain: "cognitive-science",
    stopIndices: [],
    referenceCount: 0,
  },
  {
    id: "patronage-power",
    label: "patronage and power",
    description: "Who paid for this and what that demanded of the maker",
    domain: "social-history",
    stopIndices: [],
    referenceCount: 0,
  },
  {
    id: "copy-original",
    label: "copy and original",
    description: "The tension between reproduction, authenticity, and aura",
    domain: "philosophy",
    stopIndices: [],
    referenceCount: 0,
  },
  {
    id: "visual-rhetoric",
    label: "visual rhetoric",
    description: "How the image argues, persuades, or manipulates the viewer",
    domain: "iconography",
    stopIndices: [],
    referenceCount: 0,
  },
  {
    id: "restoration-ethics",
    label: "restoration ethics",
    description: "What we preserve, what we alter, and who decides",
    domain: "conservation",
    stopIndices: [],
    referenceCount: 0,
  },
  {
    id: "comparative-tradition",
    label: "cross-tradition dialogue",
    description: "How different cultures solved the same visual problem differently",
    domain: "comparative",
    stopIndices: [],
    referenceCount: 0,
  },
]);

/**
 * Quick lookup: concept ID → domain.
 */
export const CONCEPT_DOMAIN_MAP: Record<string, ConceptDomain> = Object.fromEntries(
  CONCEPT_VOCABULARY.map(c => [c.id, c.domain]),
) as Record<string, ConceptDomain>;

// =============================================================================
// SHALLOW INSIGHT PATTERNS — Detect and flag weak narration
// =============================================================================

export const SHALLOW_PATTERNS: readonly ShallowPattern[] = Object.freeze([
  // Dead descriptions
  {
    pattern: /\bThis is a (?:painting|sculpture|work|piece) (?:of|depicting|showing) (?:a |an )?[\w\s]{2,20}\./gi,
    diagnosis: "Dead description: tells the visitor what they can already see",
    upgrade: "Instead of describing the obvious, consider what CONCEPT this composition embodies.",
    label: "dead-description",
  },
  // Weak comparisons
  {
    pattern: /\b(?:This is )?similar to (?:other )?(?:\w+ )?works?\b/gi,
    diagnosis: "Weak comparison: no axis specified, no specific referent",
    upgrade: "Specify WHAT is similar, on WHAT axis, and WHY that matters.",
    label: "weak-comparison-generic",
  },
  {
    pattern: /\blike (?:many|most|other) (?:\w+ )?(?:artists?|works?|paintings?|sculptures?) (?:of|from|in) (?:this|that|the) (?:period|era|time|movement)\b/gi,
    diagnosis: "Vague period comparison: treats a complex movement as monolith",
    upgrade: "Name a specific work or artist. Identify the precise shared concern.",
    label: "weak-comparison-period",
  },
  // Ungrounded superlatives
  {
    pattern: /\b(?:This|It) (?:is|was|remains) (?:one of )?(?:the )?(?:greatest|most important|most famous|most significant|most influential) (?:\w+ )?(?:works?|paintings?|sculptures?|pieces?) (?:of all time|ever (?:made|created|produced)|in (?:history|art history|the world))\b/gi,
    diagnosis: "Ungrounded superlative: asserting significance without explaining why",
    upgrade: "Replace with: what SPECIFICALLY this work changed, challenged, or initiated.",
    label: "ungrounded-superlative",
  },
  // Empty emotional assertion
  {
    pattern: /\b(?:You can (?:really )?(?:feel|sense) the (?:emotion|passion|energy|power|tension|beauty))\b/gi,
    diagnosis: "Empty emotion: asserts feeling without identifying its visual source",
    upgrade: "Identify the specific formal element that produces this effect.",
    label: "empty-emotion",
  },
  // Date-leading (meaning-free fact dump)
  {
    pattern: /^(?:In |Created in |Made in |Painted in |Completed in )\d{3,4}/gm,
    diagnosis: "Date-leading: starts with a date without meaning context",
    upgrade: "Lead with WHY this moment matters, then introduce the date as evidence.",
    label: "date-leading",
  },
  // Dimension dump
  {
    pattern: /\b\d+(?:\.\d+)?\s*(?:×|x)\s*\d+(?:\.\d+)?\s*(?:cm|in|m|ft)\b/gi,
    diagnosis: "Dimension dump: raw measurements without experiential framing",
    upgrade: "Translate dimensions into embodied experience: 'It's roughly the size of...'",
    label: "dimension-dump",
  },
  // "Changed art forever" without mechanism
  {
    pattern: /\b(?:changed|revolutionized|transformed) (?:art|painting|sculpture|the art world) (?:forever|for good|permanently|completely)\b/gi,
    diagnosis: "Assertion without mechanism: claims transformation without explaining how",
    upgrade: "Name the specific before/after: what was the practice before, and what changed?",
    label: "changed-art-forever",
  },
]);

// =============================================================================
// CONCEPT STACKING — Back-references AND Forward-seeding
// =============================================================================

/**
 * Generate a forward-seed: plant an idea that will be resolved at a later stop.
 * This creates anticipation and intellectual tension.
 */
export function generateConceptForwardSeed(
  currentStopIndex: number,
  upcomingConceptLabel: string,
  _language: Language,
): string {
  const forwardSeedTemplates = [
    `There's an idea I'm going to introduce properly in a couple of stops — ${upcomingConceptLabel}. For now, just notice: something here is setting it up.`,
    `Hold this thought: ${upcomingConceptLabel}. I'm not going to explain it yet. But when we get to the next major piece, you'll see why I flagged it.`,
    `I want to plant a seed. The concept of ${upcomingConceptLabel} is going to become important. For now, just register that this piece activates it.`,
    `We'll come back to this. The idea of ${upcomingConceptLabel} is building underneath the surface of what we're seeing. Two more stops, and it'll break through.`,
    `File this away: ${upcomingConceptLabel}. The payoff is coming. For now, notice how this piece already carries the tension of it.`,
  ];

  return forwardSeedTemplates[currentStopIndex % forwardSeedTemplates.length];
}

/**
 * Generate a spoken back-reference to an earlier concept.
 * This is the mechanism for concept stacking.
 */
export function generateConceptBackReference(
  currentStopIndex: number,
  conceptStack: ConceptStackEntry[],
  _language: Language,
): string | undefined {
  if (conceptStack.length === 0) return undefined;

  // Find concepts from earlier stops that we can reference
  const earlierConcepts = conceptStack.filter(
    entry => entry.stopIndex < currentStopIndex,
  );
  if (earlierConcepts.length === 0) return undefined;

  // Prefer the most recently introduced concept (freshest in memory)
  const recent = earlierConcepts[earlierConcepts.length - 1];

  const backRefTemplates = [
    `Remember when we talked about ${recent.conceptLabel} a few stops back? That idea is at work here too, but in a completely different way.`,
    `This connects to something we discussed earlier — ${recent.conceptLabel}. Here, though, the stakes are different.`,
    `We've been building toward this. The ${recent.conceptLabel} idea we explored at ${recent.anchorPhrase} — it surfaces again here, inverted.`,
    `Here's where our thread on ${recent.conceptLabel} pays off. What we saw earlier was the setup; this is the development.`,
    `If you're tracking the ${recent.conceptLabel} thread, this is where it gets interesting. Same principle, opposite application.`,
    `Think back to ${recent.anchorPhrase}. That question about ${recent.conceptLabel}? This piece answers it — or at least complicates it further.`,
  ];

  return backRefTemplates[currentStopIndex % backRefTemplates.length];
}

/**
 * Select a concept thread appropriate for the current exhibit context.
 */
export function selectConceptForStop(
  exhibitDescription: string,
  exhibitMedium: string,
  exhibitCulture: string,
  usedConcepts: string[],
): ConceptThread | undefined {
  const desc = (exhibitDescription + " " + exhibitMedium + " " + exhibitCulture).toLowerCase();

  // Score each concept by relevance to the exhibit
  const scored = CONCEPT_VOCABULARY
    .filter(c => !usedConcepts.includes(c.id) || c.referenceCount < 3) // Allow reuse up to 3x
    .map(concept => {
      let score = 0;
      // Domain-keyword matching
      if (concept.domain === "material-culture" && /\b(bronze|marble|oil|canvas|wood|ceramic|clay|stone|glass|textile|paper)\b/i.test(desc)) score += 3;
      if (concept.domain === "social-history" && /\b(commission|patron|court|royal|wealthy|merchant|church|state)\b/i.test(desc)) score += 3;
      if (concept.domain === "iconography" && /\b(symbol|allegory|narrative|myth|religious|biblical|story)\b/i.test(desc)) score += 3;
      if (concept.domain === "reception-history" && /\b(controversy|reinterpret|rediscov|reassess|original|reception|forgotten)\b/i.test(desc)) score += 3;
      if (concept.domain === "conservation" && /\b(restor|conserv|damage|crack|faded|repaint|clean|condition)\b/i.test(desc)) score += 3;
      if (concept.domain === "philosophy" && /\b(gaze|look|viewer|see|watch|eye|absence|empty|void|space)\b/i.test(desc)) score += 2;
      if (concept.domain === "comparative" && /\b(tradition|culture|similar|contrast|different|parallel|influence)\b/i.test(desc)) score += 2;
      if (concept.domain === "museum-studies" && /\b(display|gallery|museum|exhibited|collection|acquired)\b/i.test(desc)) score += 2;
      if (concept.domain === "cognitive-science" && /\b(scale|large|small|intimate|monumental|miniature|detail)\b/i.test(desc)) score += 2;

      // Prefer unused concepts
      if (!usedConcepts.includes(concept.id)) score += 2;

      return { concept, score };
    })
    .filter(s => s.score > 0)
    .sort((a, b) => b.score - a.score);

  return scored.length > 0 ? scored[0].concept : undefined;
}

/**
 * Generate a concept introduction phrase for a stop.
 * Templates are designed to feel like a living conversation,
 * not a glossary definition.
 */
export function generateConceptIntroduction(
  concept: ConceptThread,
  _language: Language,
): string {
  const introTemplates: Record<string, string[]> = {
    "gaze": [
      "Here's a question to hold: who is looking at whom in this piece? And what does that power dynamic reveal?",
      "Pay attention to the gaze here. Where is the subject looking? And where does that put you?",
      "There's an entire field of theory about who gets to look and who is looked at. Right here, in front of you, that theory becomes physical.",
    ],
    "materiality": [
      "Before we talk about what this depicts, let's talk about what it's MADE of. The material isn't neutral — it carries meaning.",
      "The medium matters here. The choice of material wasn't arbitrary — it was a statement.",
      "Here's what most people miss: the material is part of the argument. Bronze, marble, oil — these aren't just substrates. They're loaded with cultural weight.",
    ],
    "absence": [
      "Notice what's NOT here. What's been left out, and why? Sometimes the absence says more than what's present.",
      "The most powerful thing about this piece might be what's missing from it.",
    ],
    "time-layers": [
      "This object is a time capsule — but not a single moment. It carries layers: the time it was made, the time it was discovered, the time it was reinterpreted, and this moment, right now, with you.",
      "Think of this as a palimpsest. Each generation has written its own meaning onto it.",
    ],
    "institutional-frame": [
      "Before we look at this object, consider: the museum itself is shaping what you see. The lighting, the label, the room — they're all arguments.",
      "A question to carry: would this mean the same thing if you saw it outside this museum, in a different context entirely?",
    ],
    "maker-intention": [
      "Here's a tension to sit with: what the maker intended and what we see may be entirely different things. Neither is wrong.",
      "We'll never fully know what the maker meant. But we can track the gap between their world and ours — and that gap is where meaning lives.",
    ],
    "scale-intimacy": [
      "Scale changes everything. Stand at the distance the room wants you to — then step closer. Something shifts.",
      "The size of this piece isn't accidental. It's designed to create a specific relationship between you and it.",
    ],
    "patronage-power": [
      "Who paid for this? It sounds like a boring question, but it's actually the most revealing one. The patron's agenda is embedded in every choice here.",
      "Follow the money. The person who commissioned this had reasons — political, spiritual, personal — and those reasons shaped what you see.",
    ],
    "copy-original": [
      "You've probably seen this image reproduced a thousand times. But standing here, in front of the original — does it feel different? Walter Benjamin thought it would.",
      "In an age of perfect reproduction, why does it matter that this is the 'real' one? That question is older than photography.",
    ],
    "visual-rhetoric": [
      "This image is making an argument. It's trying to persuade you of something. The question is: what, and how?",
      "Every compositional choice here — placement, color, scale — is a rhetorical move. This piece is trying to convince you.",
    ],
    "restoration-ethics": [
      "What you're seeing isn't entirely what was made. Restoration has changed it. The question is: how much change is too much?",
      "This object has been repaired, cleaned, perhaps repainted. Each restoration was a choice about which version of the past to preserve.",
    ],
    "comparative-tradition": [
      "Different cultures have faced this exact visual problem — and solved it in fascinatingly different ways. This solution is one of many.",
      "Here's where it gets interesting: this approach to the same challenge looks completely different in another tradition. Let me show you why.",
    ],
  };

  const templates = introTemplates[concept.id] || [
    `Let me introduce a concept that will run through the rest of this tour: ${concept.label}. ${concept.description}.`,
  ];

  return templates[Math.floor(Math.random() * templates.length)];
}

// =============================================================================
// SPOKEN CITATION SELECTION — Context-aware citation matching
// =============================================================================

/**
 * Select a citation relevant to the current exhibit context.
 */
export function selectCitationForContext(
  exhibitDescription: string,
  exhibitMedium: string,
  exhibitPeriod: string,
  exhibitCulture: string,
  usedCitations: string[],
  _language: Language,
): SpokenCitation | undefined {
  const context = (exhibitDescription + " " + exhibitMedium + " " + exhibitPeriod + " " + exhibitCulture).toLowerCase();

  // Score each citation by context relevance
  const scored = CITATION_LIBRARY
    .filter(c => !usedCitations.includes(c.author + ":" + c.work))
    .map(citation => {
      let score = 0;
      const claimLower = citation.claim.toLowerCase();
      const spokenLower = citation.spokenForm.toLowerCase();

      // High-confidence domain matching: specific art-historical contexts
      if (citation.domain === "art-theory" && /\b(dutch|golden age|describe|optical|realism)\b/i.test(context)) score += 3;
      if (citation.domain === "art-theory" && /\b(modern|flat|medium|paint|form|style|composition)\b/i.test(context)) score += 2;
      if (citation.domain === "material-culture" && /\b(bronze|marble|wood|ceramic|clay|process|making|craft)\b/i.test(context)) score += 2;
      if (citation.domain === "social-history" && /\b(commission|patron|court|royal|power|class|women|gender|orient)\b/i.test(context)) score += 3;
      if (citation.domain === "reception-history" && /\b(rediscov|reinterpret|controversy|reassess|forgotten|revival)\b/i.test(context)) score += 3;
      if (citation.domain === "philosophy" && /\b(gaze|look|eye|see|perception|view|photograph|photo|aura|original|reproduction)\b/i.test(context)) score += 2;
      if (citation.domain === "iconography" && /\b(symbol|allegory|narrative|story|myth|biblical|religious|gesture)\b/i.test(context)) score += 2;
      if (citation.domain === "conservation" && /\b(restor|conserv|damage|crack|faded|condition|clean)\b/i.test(context)) score += 2;
      if (citation.domain === "museum-studies" && /\b(museum|gallery|display|exhibit|collection|ritual|curation)\b/i.test(context)) score += 2;
      if (citation.domain === "comparative" && /\b(hybrid|between|tradition|culture|cross|parallel|influence)\b/i.test(context)) score += 2;

      // Bonus: citation's spoken form or claim directly mentions context keywords
      const contextWords = context.split(/\W+/).filter(w => w.length > 4);
      const spokenWords = (claimLower + " " + spokenLower).split(/\W+/).filter(w => w.length > 4);
      const overlap = contextWords.filter(w => spokenWords.includes(w)).length;
      score += overlap * 1.5; // Higher weight for direct keyword matches

      // Prefer canonical citations (more recognizable, higher impact in speech)
      if (citation.grounding === "canonical") score += 1;

      return { citation, score };
    })
    .filter(s => s.score > 0)
    .sort((a, b) => b.score - a.score);

  return scored.length > 0 ? scored[0].citation : undefined;
}

// =============================================================================
// CROSS-MUSEUM REFERENCE SELECTION
// =============================================================================

/**
 * Verified cross-museum spoken references.
 * RULES: Same as cross-museum-comparative.ts — only grounded, verified facts.
 */
export const SPOKEN_CROSS_REFS: readonly SpokenCrossRef[] = Object.freeze([
  {
    matchContext: ["van gogh", "starry night", "post-impressionist"],
    spokenForm: "If you've seen Van Gogh's Sunflowers in London's National Gallery, you know his color obsession. Here, that same obsession turns to the night sky.",
    grounding: "universally-known",
    confidence: 0.98,
  },
  {
    matchContext: ["monet", "water lilies", "impressionist", "light"],
    spokenForm: "Monet's Water Lilies exist in multiple versions across the world — the Orangerie in Paris has them as an immersive room. Each version was a different experiment in how to dissolve form into light.",
    grounding: "universally-known",
    confidence: 0.98,
  },
  {
    matchContext: ["rembrandt", "portrait", "dutch golden age", "light"],
    spokenForm: "If you've stood before Rembrandt's Night Watch in the Rijksmuseum, you know how he weaponizes darkness. That same technique is at work here, on a more intimate scale.",
    grounding: "universally-known",
    confidence: 0.97,
  },
  {
    matchContext: ["picasso", "cubism", "cubist", "abstract"],
    spokenForm: "Picasso's Guernica in Madrid's Reina Sofía takes this same fragmentation and turns it into a scream of political horror. Same visual vocabulary, completely different purpose.",
    grounding: "universally-known",
    confidence: 0.98,
  },
  {
    matchContext: ["renaissance", "florence", "leonardo", "michelangelo", "raphael"],
    spokenForm: "The visual ideas at work here trace back to Florence, where the Uffizi holds major works from the period that shaped this tradition. The connection is stylistic and historical, not just geographical.",
    grounding: "art-history-textbook",
    confidence: 0.90,
  },
  {
    matchContext: ["vermeer", "dutch", "interior", "light", "domestic"],
    spokenForm: "Vermeer's Girl with a Pearl Earring in The Hague's Mauritshuis uses this exact quality of light. Scholars attribute roughly 34 to 37 paintings to him — every one a meditation on the same problem of light and stillness.",
    grounding: "universally-known",
    confidence: 0.97,
  },
  {
    matchContext: ["japanese", "ukiyo-e", "woodblock", "wave", "hokusai"],
    spokenForm: "Hokusai's Great Wave exists in impressions across the world — the British Museum, the Met, the Art Institute of Chicago. Each impression is slightly different, because woodblocks wear down. That's part of the art form.",
    grounding: "universally-known",
    confidence: 0.96,
  },
  {
    matchContext: ["egyptian", "ancient", "pharaoh", "sarcophagus", "mummy"],
    spokenForm: "The British Museum and the Cairo Museum are in an ongoing conversation about who should hold these objects. That debate isn't just politics — it's about whether context is part of the art.",
    grounding: "encyclopedia",
    confidence: 0.93,
  },
  {
    matchContext: ["rodin", "sculpture", "bronze", "thinker"],
    spokenForm: "Rodin cast multiple versions of many sculptures — there are Thinkers in Paris, Philadelphia, and Tokyo. He challenged the idea that a sculpture has to be unique to be authentic.",
    grounding: "universally-known",
    confidence: 0.97,
  },
  {
    matchContext: ["abstract expressionism", "pollock", "rothko", "de kooning"],
    spokenForm: "MoMA in New York is essentially the temple of this movement. If you ever go, you'll see how these artists were in direct conversation — competing, borrowing, diverging.",
    grounding: "encyclopedia",
    confidence: 0.94,
  },
  {
    matchContext: ["medieval", "gothic", "cathedral", "religious"],
    spokenForm: "The Cloisters in New York — a branch of the Met — reconstructed entire medieval rooms. Walking through them changes how you read objects like this one, because you experience the space they were designed for.",
    grounding: "encyclopedia",
    confidence: 0.93,
  },
  {
    matchContext: ["chinese", "porcelain", "ceramic", "dynasty", "jade"],
    spokenForm: "The Palace Museum in Beijing and the National Palace Museum in Taipei hold split halves of the same imperial collection — separated by civil war. This object sits within that fractured history.",
    grounding: "encyclopedia",
    confidence: 0.92,
  },
  {
    matchContext: ["islamic", "calligraphy", "mosque", "geometric", "arabesque"],
    spokenForm: "The Aga Khan Museum in Toronto and the Museum of Islamic Art in Doha are both trying to reframe how the world encounters Islamic art — not as decorative craft, but as one of the great intellectual traditions in visual culture.",
    grounding: "encyclopedia",
    confidence: 0.91,
  },
  {
    matchContext: ["african", "mask", "sculpture", "ritual", "yoruba", "igbo", "akan"],
    spokenForm: "When Picasso visited the Trocadéro ethnographic museum in 1907, the African masks and figures made a powerful impression on him — he later described them as 'intercessors' against threatening forces. But his interest was visual, not contextual. He never asked what they meant to the people who made them. That gap between aesthetic admiration and cultural understanding is still being debated in museums today.",
    grounding: "art-history-textbook",
    confidence: 0.93,
  },
  {
    matchContext: ["pre-columbian", "maya", "aztec", "inca", "mesoamerican"],
    spokenForm: "The Museo Nacional de Antropología in Mexico City holds one of the great collections of Mesoamerican art — and its very existence is a statement about national identity. These objects carry the weight of that claim.",
    grounding: "encyclopedia",
    confidence: 0.91,
  },
  {
    matchContext: ["byzantine", "icon", "orthodox", "mosaic", "gold"],
    spokenForm: "The Hagia Sophia in Istanbul was built as a church in 537, converted to a mosque in 1453, designated a museum in 1934, and reconverted to a mosque in 2020. That layered history — nearly 1,500 years of changing use — is exactly the kind of context that shapes how we read objects from these traditions.",
    grounding: "universally-known",
    confidence: 0.96,
  },
  {
    matchContext: ["photography", "daguerreotype", "lens", "documentary"],
    spokenForm: "The George Eastman Museum in Rochester holds one of the world's great photography collections. The question it raises is the same Susan Sontag asked: does the camera reveal truth, or construct it?",
    grounding: "encyclopedia",
    confidence: 0.92,
  },
  {
    matchContext: ["indian", "mughal", "miniature", "rajput", "hindu"],
    spokenForm: "The Victoria and Albert Museum in London holds Mughal miniatures whose provenance traces back to Indian royal collections and the colonial period. The beauty of the art and the contested history of how it traveled here are part of the same conversation.",
    grounding: "encyclopedia",
    confidence: 0.92,
  },
]);

/**
 * Select a cross-museum reference relevant to the exhibit context.
 */
export function selectCrossMuseumRef(
  exhibitDescription: string,
  exhibitArtist: string,
  exhibitCulture: string,
  exhibitPeriod: string,
  usedRefs: string[],
): SpokenCrossRef | undefined {
  const context = (exhibitDescription + " " + exhibitArtist + " " + exhibitCulture + " " + exhibitPeriod).toLowerCase();

  const scored = SPOKEN_CROSS_REFS
    .filter((_, idx) => !usedRefs.includes(String(idx)))
    .map((ref, originalIdx) => {
      const matchCount = ref.matchContext.filter(kw => context.includes(kw.toLowerCase())).length;
      return { ref, score: matchCount * ref.confidence, originalIdx };
    })
    .filter(s => s.score > 0)
    .sort((a, b) => b.score - a.score);

  return scored.length > 0 ? scored[0].ref : undefined;
}

// =============================================================================
// SHALLOW INSIGHT DETECTION — Flag and log weak narration
// =============================================================================

export interface ShallowInsightAudit {
  shallowCount: number;
  flags: Array<{ pattern: string; diagnosis: string; matchedText: string }>;
}

/**
 * Audit text for shallow insights.
 */
export function auditForShallowInsight(text: string): ShallowInsightAudit {
  const flags: ShallowInsightAudit["flags"] = [];

  for (const sp of SHALLOW_PATTERNS) {
    const matches = text.match(sp.pattern);
    if (matches) {
      for (const match of matches) {
        flags.push({
          pattern: sp.label,
          diagnosis: sp.diagnosis,
          matchedText: match,
        });
      }
    }
  }

  return { shallowCount: flags.length, flags };
}

/**
 * Strip shallow patterns from text and replace with upgrade prompts.
 * Returns the cleaned text plus count of modifications.
 */
export function upgradeShallowInsights(
  text: string,
  _language: Language,
): { text: string; modifications: number } {
  let result = text;
  let modifications = 0;

  // Upgrade dead descriptions → conceptual framing
  result = result.replace(
    /\bThis is a (?:painting|sculpture|work|piece) (?:of|depicting|showing) ([^.!?]{2,60})\./gi,
    (_match, subject) => {
      modifications++;
      return `What we're engaging with here uses ${subject.trim()} as its apparent subject — but the real question is deeper.`;
    },
  );

  // Upgrade ungrounded superlatives
  result = result.replace(
    /\b(?:This is |It is )?(?:one of )?(?:the )?(?:greatest|most important|most famous|most significant|most influential) (?:\w+ )?(?:works?|paintings?|sculptures?|pieces?) (?:of all time|ever (?:made|created|produced)|in (?:history|art history|the world))/gi,
    () => {
      modifications++;
      return "a work whose specific contribution to the field can be traced";
    },
  );

  // Upgrade date-leading sentences — capture the full clause to avoid orphaned text
  result = result.replace(
    /^(?:In |Created in |Made in |Painted in |Completed in )(\d{3,4})(?:[,.]?\s*(?:by\s+[\w\s]+[,.]?\s*)?)?/gm,
    (_match, year) => {
      modifications++;
      return `In ${year} — at a moment when the field was shifting —`;
    },
  );

  // Upgrade dimension dumps → experiential framing
  result = result.replace(
    /\b(?:(?:measures|measuring|is)\s+)?(\d+(?:\.\d+)?)\s*(?:×|x)\s*(\d+(?:\.\d+)?)\s*(cm|in|m|ft)\b/gi,
    (_fullMatch, w, h, unit) => {
      modifications++;
      const wN = parseFloat(w);
      const hN = parseFloat(h);
      const dim = `${w} × ${h} ${unit}`;
      if (unit === "cm" || unit === "m") {
        const wM = unit === "m" ? wN : wN / 100;
        const hM = unit === "m" ? hN : hN / 100;
        if (wM > 2 || hM > 2) return `monumental (${dim}) — it fills your field of vision`;
        if (wM < 0.3 && hM < 0.3) return `tiny (just ${dim}) — an intimate encounter`;
        return `personal scale (${dim})`;
      }
      return `(${dim})`;
    },
  );

  // Upgrade "changed art forever" → mechanism required
  result = result.replace(
    /\b(changed|revolutionized|transformed) (art|painting|sculpture|the art world) (forever|for good|permanently|completely)\b/gi,
    (_match, verb, domain) => {
      modifications++;
      return `shifted how ${domain} was practiced — specifically,`;
    },
  );

  // Upgrade empty emotional assertions → identify the formal source
  result = result.replace(
    /\bYou can (?:really )?(?:feel|sense) the (emotion|passion|energy|power|tension|beauty)\b/gi,
    (_match, quality) => {
      modifications++;
      return `The ${quality} here comes from specific formal choices —`;
    },
  );

  return { text: result, modifications };
}

// =============================================================================
// HISTORIOGRAPHIC AWARENESS — How understanding changed over time
// =============================================================================

export const HISTORIOGRAPHIC_TEMPLATES: readonly string[] = Object.freeze([
  "When this was first exhibited, critics saw {initial_reading}. Today, scholars read it as {current_reading}. The object hasn't changed — we have.",
  "For a century, this was understood as {initial_reading}. Then in the {decade}s, {scholar} argued it was actually about {current_reading}. That reinterpretation stuck.",
  "The label calls this {label_description}. But that classification was invented in the {decade}s, and it wouldn't have meant anything to the person who made it.",
  "This piece was nearly forgotten until {scholar} drew attention to it in {year}. What they saw in it says as much about their moment as about the object itself.",
  "Here's an honest admission: we don't fully understand this piece. Interpretations have shifted at least three times since it entered the collection. That uncertainty is part of its richness.",
]);

/**
 * Concrete historiographic shifts — ready-to-speak observations about
 * how the understanding of specific styles/periods has changed.
 */
export interface HistoriographicShift {
  /** Keywords that trigger this shift */
  matchKeywords: string[];
  /** Spoken narration about the shift */
  spokenForm: string;
}

export const HISTORIOGRAPHIC_SHIFTS: readonly HistoriographicShift[] = Object.freeze([
  {
    matchKeywords: ["impressionist", "impressionism", "monet", "renoir", "degas", "manet"],
    spokenForm: "When the Impressionists first exhibited in 1874, critics mocked them as unfinished. Today they're the most popular art in the world. That reversal tells you as much about what we value as about what they painted.",
  },
  {
    matchKeywords: ["abstract", "abstract expressionism", "pollock", "rothko", "de kooning"],
    spokenForm: "Abstract Expressionism was championed during the Cold War as proof of American freedom — and there's well-documented evidence the CIA covertly funded some exhibitions abroad. The art hasn't changed, but knowing that history changes how you read it.",
  },
  {
    matchKeywords: ["medieval", "gothic", "romanesque", "icon"],
    spokenForm: "For centuries, medieval art was dismissed as primitive — a narrative that traces back to Giorgio Vasari in the 1550s, who framed the Renaissance as a rebirth after a 'dark age.' That framing was always self-serving, and modern scholars have largely dismantled it.",
  },
  {
    matchKeywords: ["african", "oceanic", "pre-columbian", "indigenous"],
    spokenForm: "For most of the twentieth century, works like this were classified as 'ethnographic objects,' not art. That boundary — which determines whether something ends up in an art museum or a natural history museum — was always political, never aesthetic.",
  },
  {
    matchKeywords: ["baroque", "caravaggio", "bernini", "rubens"],
    spokenForm: "The Baroque was long treated as excessive — the word itself was originally a term of criticism, likely derived from the Portuguese for an irregularly shaped pearl. It was Wölfflin, beginning in the 1880s, who reframed it as a coherent visual system with its own logic, distinct from the Renaissance rather than inferior to it.",
  },
  {
    matchKeywords: ["photograph", "photography", "daguerreotype", "camera"],
    spokenForm: "When photography arrived, some painters feared obsolescence. What actually happened was more complicated: photography was one of several forces — alongside new pigments, Japanese prints, and changing urban life — that pushed painting away from strict representation. The relationship between the camera and the canvas has been productive and tense ever since.",
  },
  {
    matchKeywords: ["women artist", "female artist", "self-portrait", "artemisia", "mary cassatt", "frida kahlo"],
    spokenForm: "For most of art history, women artists were written out. Not because they didn't exist — they did, prolifically — but because the historians who wrote the canon didn't consider them worth mentioning. Linda Nochlin changed that in 1971, and the recovery is still ongoing.",
  },
  {
    matchKeywords: ["craft", "textile", "ceramic", "pottery", "weaving", "quilt"],
    spokenForm: "The hierarchy separating 'fine art' from 'craft' has roots in the Renaissance and was formalized by European academies in the seventeenth and eighteenth centuries. Painting and sculpture were elevated; textiles, ceramics, and metalwork were demoted. That hierarchy tracks closely with gender and class lines — which is one reason scholars have been questioning it.",
  },
]);

/**
 * Select a historiographic shift relevant to the exhibit context.
 */
export function selectHistoriographicShift(
  exhibitDescription: string,
  exhibitMedium: string,
  exhibitCulture: string,
  exhibitPeriod: string,
  usedShifts: string[],
): HistoriographicShift | undefined {
  const context = (exhibitDescription + " " + exhibitMedium + " " + exhibitCulture + " " + exhibitPeriod).toLowerCase();

  for (let i = 0; i < HISTORIOGRAPHIC_SHIFTS.length; i++) {
    if (usedShifts.includes(String(i))) continue;
    const shift = HISTORIOGRAPHIC_SHIFTS[i];
    const matches = shift.matchKeywords.filter(kw => context.includes(kw.toLowerCase()));
    if (matches.length > 0) {
      return shift;
    }
  }

  return undefined;
}

// =============================================================================
// INTELLECTUAL ENGAGEMENT PROMPTS — Not rhetorical, genuinely open
// =============================================================================

export const INTELLECTUAL_ENGAGEMENT_PROMPTS: readonly string[] = Object.freeze([
  "Here's a question I genuinely don't have a settled answer to: {question}",
  "I want to offer you a real question, not a rhetorical one: {question} I'm curious what you think.",
  "Scholars have debated this for decades: {question} Take a moment with it.",
  "If you had to argue the opposite position — that this is actually about {contrary_reading} — what evidence would you use? Look closely.",
  "Here's what may be the most interesting unsolved question about this piece: {question}",
  "Two equally valid readings exist: {reading_a} and {reading_b}. The evidence supports both. Where do you land?",
]);

/**
 * Concrete, debate-specific engagement prompts keyed to concept domains.
 * These are NOT generic — each one names a real intellectual tension.
 */
export const DOMAIN_SPECIFIC_PROMPTS: Record<ConceptDomain, string[]> = {
  "art-theory": [
    "Is this work more about what it depicts, or about how it's made? Formalists and iconographers have argued this for a century. Look at the evidence.",
    "Here's Greenberg's question: does this work respect the integrity of its medium, or does it pretend to be something else? What do you think?",
  ],
  "philosophy": [
    "Does this work create meaning, or does it reveal meaning that was already there? That's the fundamental divide in aesthetics.",
    "Barthes said the artist's intention doesn't determine meaning — you do. Does that feel true standing here?",
  ],
  "social-history": [
    "Who benefited from this object being made? Follow the money and the power — the answer changes how you see it.",
    "This was made in a specific class context. Does knowing that change what you see, or is the visual experience separate?",
  ],
  "material-culture": [
    "If this were made in a different material, would it mean the same thing? Tim Ingold would say no — the material is part of the message.",
    "The maker's hands shaped this. Can you see their decisions — the places where they chose this over that?",
  ],
  "iconography": [
    "Every symbol in this work had a specific meaning to its original audience. How many can you decode, and how many have shifted?",
    "Is this a narrative or a meditation? The distinction matters for how you read every element in it.",
  ],
  "reception-history": [
    "The first audience for this work read it completely differently than you are reading it now. Which reading is more 'correct'?",
    "This piece was controversial when it was made, boring when it was rediscovered, and celebrated now. What does that tell you about 'quality'?",
  ],
  "comparative": [
    "A completely different culture solved this exact visual problem in a completely different way. Why do the differences matter more than the similarities?",
    "Comparison can illuminate or it can flatten. What's the most productive axis of comparison for what you're seeing?",
  ],
  "cognitive-science": [
    "Your brain is doing something specific right now — resolving ambiguity, tracking edges, building depth from flat surface. Can you feel the mechanism?",
    "This work exploits a perceptual quirk. Once you see it, you can't unsee it. Ready?",
  ],
  "conservation": [
    "What you see is not what was originally made. Time, restoration, and environmental damage have changed it. Is the current version 'the work,' or is the original intention 'the work'?",
    "Should this be restored to its original state, or preserved as it is now, including its damage? That's not a technical question — it's a philosophical one.",
  ],
  "museum-studies": [
    "Would this piece mean the same thing if you encountered it outside this museum — in a living room, a warehouse, a ruin? Carol Duncan would say no.",
    "The label, the frame, the lighting, the room — these aren't neutral. They're arguments about how to see this object. What argument are they making?",
  ],
};

// =============================================================================
// WELCOME & CLOSING — Intellectual mode bookends
// =============================================================================

/**
 * Generate an intellectual depth mode welcome.
 */
export function buildIntellectualWelcome(
  museumName: string,
  stopCount: number,
  _language: Language,
): string {
  return `Welcome to ${museumName}. Over the next ${stopCount} stops, we'll look at these works through a conceptual lens — each stop introduces an idea, and those ideas will build on each other. I'll cite sources as we go and flag where scholars disagree. Ready? Let's begin.`;
}

/**
 * Generate an intellectual depth mode closing.
 * Synthesizes the concept stack into a THESIS, not just a list.
 */
export function buildIntellectualClosing(
  conceptStack: ConceptStackEntry[],
  _language: Language,
): string {
  const uniqueConcepts = [...new Set(conceptStack.map(c => c.conceptLabel))];

  if (uniqueConcepts.length >= 3) {
    // Build a synthesis — an actual argument
    const primary = uniqueConcepts[0];
    const secondary = uniqueConcepts[1];
    const tertiary = uniqueConcepts.slice(2).join(" and ");

    return `Here's the argument this tour has been making — and I want to be explicit about it. We started with ${primary}, and it seemed like a single idea. But as we moved through the collection, ${secondary} complicated it. And then ${tertiary} forced us to see that what looked like separate questions were actually the same question asked in different visual languages. That's not coincidence — that's what a museum collection reveals when you stop looking at individual objects and start seeing the conversation between them. The scholars I've cited — follow them. Berger, Benjamin, Baxandall, any of them — they'll take you further than I can in an hour. Thank you for thinking with me. The mark of a good museum visit isn't remembering facts — it's the way you'll see differently for the next few weeks. Carry that.`;
  }

  if (uniqueConcepts.length > 0) {
    const conceptList = uniqueConcepts.join(" and ");
    return `We've been tracking ${conceptList} across these stops, and what the evidence suggests is this: these aren't just ideas about art — they're ideas about how we see, what we value, and what we choose to preserve. The objects serve as evidence for broader questions about human attention and human power. Follow the citations if they interested you. Thank you for the quality of your engagement today.`;
  }

  return `What we've done today is more than a tour — it's been an exercise in connected thinking. Each stop contributed to a larger argument about seeing, meaning, and the institutions that frame both. The scholars I've cited are real starting points — follow them. Thank you for thinking with me. The best museum visits change how you see for weeks afterward.`;
}

// =============================================================================
// Q&A SUPPORT — Intellectual mode acknowledgments and returns
// =============================================================================

export const INTELLECTUAL_QA_ACKS: Record<string, string[]> = {
  en: [
    "That's exactly the kind of question that makes this interesting. Let me address it properly.",
    "Good — that's a scholarly question. Here's what the evidence suggests.",
    "I appreciate the depth of that question. Let me give you a nuanced answer.",
    "That's been debated. Here's where the scholarship currently stands.",
    "Excellent question. Let me give you the short answer and then the longer one.",
  ],
  es: [
    "Esa es exactamente la pregunta interesante. Permíteme responder con rigor.",
    "Buena pregunta académica. Esto es lo que sugiere la evidencia.",
    "Eso se ha debatido. Aquí está el estado actual del estudio.",
  ],
  he: [
    "זו בדיוק השאלה שהופכת את זה למעניין. תן/י לי לענות כראוי.",
    "שאלה טובה. הנה מה שהמחקר מראה כרגע.",
    "זה נידון. הנה איפה העמדה האקדמית נמצאת.",
  ],
};

export const INTELLECTUAL_NARRATIVE_RETURNS: Record<string, string[]> = {
  en: [
    "Good. Now, that question actually connects to what I was about to show you next.",
    "Let's fold that insight back into the tour. Coming back to this piece —",
    "That's going to come up again. For now, let me return to the thread we were building.",
    "Hold that thought — it's going to pay off in two stops. Now, back to where we were.",
    "That deepens what we were discussing. Let me continue with that added layer.",
  ],
  es: [
    "Bien. Esa pregunta conecta con lo que iba a mostrarles a continuación.",
    "Integremos esa idea al recorrido. Volviendo a esta pieza —",
    "Mantengamos esa idea — va a reaparecer. Ahora, volvamos.",
  ],
  he: [
    "טוב. השאלה הזו מתחברת למה שעמדתי להראות.",
    "בואו נשלב את התובנה הזו בחזרה לסיור.",
    "תחזיקו את המחשבה — היא תחזור. עכשיו, חזרה לאן שהיינו.",
  ],
};

// =============================================================================
// WEAK COMPARISON DETECTION — Specific to intellectual depth mode
// =============================================================================

export interface WeakComparisonFlag {
  matchedText: string;
  issue: string;
  suggestion: string;
}

/**
 * Detect weak comparisons in narration text.
 */
export function detectWeakComparisons(text: string): WeakComparisonFlag[] {
  const flags: WeakComparisonFlag[] = [];

  // "Similar to other works"
  const genericSimilar = text.match(/\b(?:similar to|reminiscent of|like) (?:other |many )?(?:\w+ )?works?\b/gi);
  if (genericSimilar) {
    for (const match of genericSimilar) {
      flags.push({
        matchedText: match,
        issue: "Generic similarity claim — no axis, no specific referent",
        suggestion: "Name the specific work. Identify the axis of comparison (technique? theme? composition?). Explain why the difference matters.",
      });
    }
  }

  // "Typical of the period"
  const typicalPeriod = text.match(/\b(?:typical|characteristic|representative) of (?:the |this |that )?\w+ (?:period|era|movement|style)\b/gi);
  if (typicalPeriod) {
    for (const match of typicalPeriod) {
      flags.push({
        matchedText: match,
        issue: "Treats a period as monolithic — masks internal diversity and debate",
        suggestion: "Identify what's UNUSUAL about this work within its period, or specify which sub-school it belongs to.",
      });
    }
  }

  // "One of the greatest"
  const superlative = text.match(/\bone of the (?:greatest|finest|most important|most famous)\b/gi);
  if (superlative) {
    for (const match of superlative) {
      flags.push({
        matchedText: match,
        issue: "Unearned superlative — significance asserted without argument",
        suggestion: "Replace with specific impact: what did this work change, whom did it influence, what debate did it spark?",
      });
    }
  }

  return flags;
}

// =============================================================================
// INTELLECTUAL DEPTH SILENCE — Directed contemplation, not empty pause
// =============================================================================

export const INTELLECTUAL_SILENCE_PROMPTS: readonly string[] = Object.freeze([
  "I'm going to be quiet for a moment. Use this time to test the ideas we've been building. Look at this piece and ask yourself: does it confirm the theory, or break it?",
  "Silence now. Not empty silence — directed silence. You have the concepts; now see if the object cooperates with them.",
  "Let's pause. Everything I've said is a framework. The object itself is the real argument. Spend a moment listening to it instead of me.",
  "I'll stop talking for ten seconds. In that silence, try to see something I haven't pointed out. That's where your own scholarship begins.",
  "Quiet, for a moment. The best insight in any museum visit is the one you find yourself, not the one the guide hands you.",
]);

/**
 * Select a domain-specific engagement prompt for a concept.
 */
export function selectDomainPrompt(domain: ConceptDomain, stopIndex: number): string {
  const prompts = DOMAIN_SPECIFIC_PROMPTS[domain] || DOMAIN_SPECIFIC_PROMPTS["art-theory"];
  return prompts[stopIndex % prompts.length];
}

/**
 * Select an intellectual silence prompt.
 */
export function selectIntellectualSilence(stopIndex: number): string {
  return INTELLECTUAL_SILENCE_PROMPTS[stopIndex % INTELLECTUAL_SILENCE_PROMPTS.length];
}

// =============================================================================
// TRANSITION TEMPLATES — Conceptual bridges between stops
// =============================================================================

export const INTELLECTUAL_TRANSITIONS: readonly string[] = Object.freeze([
  "Now, follow me. What we're about to see takes the concept we just discussed and turns it on its head.",
  "This way. The next piece is going to complicate what we just established — in the best possible way.",
  "Walk with me. We've laid the groundwork; now comes the counter-example.",
  "Let's move. I want to show you something that seems to contradict what we just said — but actually deepens it.",
  "Come this way. The next stop builds directly on what we've been discussing. You'll see the connection immediately.",
  "Next piece. Same conceptual thread, completely different visual language. That's what makes it worth seeing.",
  "Right through here. What we've been circling around is about to become explicit in the next piece.",
  "Follow me — and keep the thread we've been building in mind. It's about to pay off.",
]);

/**
 * Select a conceptual transition between stops.
 */
export function selectIntellectualTransition(stopIndex: number): string {
  return INTELLECTUAL_TRANSITIONS[stopIndex % INTELLECTUAL_TRANSITIONS.length];
}
