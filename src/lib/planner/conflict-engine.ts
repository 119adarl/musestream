/**
 * =============================================================================
 * CONFLICT ENGINE — Art-Historical Debates for Tour Narration
 * =============================================================================
 *
 * Maps artworks to known art-historical controversies, ethical debates,
 * and scholarly disagreements. Per AGENTS.md rule #8, every tour MUST
 * include at least one genuine conflict or tension.
 *
 * CONFLICT TYPES (from AGENTS.md):
 *   - cultural:      clashing values, traditions, or worldviews
 *   - moral:         ethical dilemmas, right vs. wrong debates
 *   - technological: old vs. new methods, innovation struggles
 *   - historical:    disputed facts, competing narratives
 *
 * REQUIRED GUIDE PHRASES (from AGENTS.md):
 *   - "Scholars still disagree about..."
 *   - "This raises an uncomfortable question..."
 *   - "Not everyone sees it this way..."
 *   - "The debate continues to this day..."
 *
 * FORBIDDEN: Sanitized narratives that avoid all controversy.
 *
 * This engine:
 *   1) Maintains a database of 20+ known art-historical debates
 *   2) Matches exhibits to known conflicts by title, artist, and keywords
 *   3) Generates generic conflicts for unmatched exhibits based on medium,
 *      period, and cultural context
 *   4) Returns ConflictSeed objects ready for injection into PlannedStop
 * =============================================================================
 */

import type { ConflictType, TourConflict } from "@/types/tour";
import type { ExhibitData } from "./planner-types";

// =============================================================================
// TYPES
// =============================================================================

/**
 * A conflict seed — injected into a PlannedStop by the planner.
 * The scriptwriter uses this to generate genuine conflict narration.
 */
export interface ConflictSeed {
  /** Conflict type per AGENTS.md taxonomy */
  type: ConflictType;
  /** Short label (e.g., "The Elgin Marbles Debate") */
  label: string;
  /** Full controversy summary for the scriptwriter to draw from */
  summary: string;
  /** The guide's uncertainty acknowledgment */
  uncertaintyPhrase: string;
  /** Which museum(s) this conflict is relevant to */
  museums: string[];
  /** Keywords that trigger this conflict when found in exhibit data */
  matchKeywords: string[];
  /** Specific artwork titles that trigger this conflict */
  matchTitles: string[];
  /** Specific artists that trigger this conflict */
  matchArtists: string[];
}

// =============================================================================
// KNOWN ART-HISTORICAL DEBATES (20+ entries)
// =============================================================================

export const KNOWN_CONFLICTS: ConflictSeed[] = [
  // ─── CULTURAL CONFLICTS ────────────────────────────────────────────────

  {
    type: "cultural",
    label: "The Elgin Marbles Debate",
    summary:
      "These sculptures were removed from the Parthenon in Athens by Lord Elgin in the early 1800s. Greece has demanded their return for over a century, arguing they were taken without proper consent during Ottoman rule. The British Museum insists they were legally acquired and are better preserved in London. This isn't just about marble — it's about who gets to own the past.",
    uncertaintyPhrase: "Scholars still disagree about whether these belong in London or Athens — and governments have been fighting about it for generations.",
    museums: ["british-museum"],
    matchKeywords: ["parthenon", "elgin", "acropolis", "metope"],
    matchTitles: ["parthenon"],
    matchArtists: [],
  },
  {
    type: "cultural",
    label: "Looted Antiquities and Colonial Acquisition",
    summary:
      "Many objects in Western museums were acquired during colonial periods, sometimes through purchase, sometimes through outright seizure. Today, nations across Africa, Asia, and the Americas are demanding their cultural heritage back. Museums face an uncomfortable question: can you truly appreciate art while ignoring how it got here?",
    uncertaintyPhrase: "The debate about repatriation continues to reshape how museums think about their collections.",
    museums: ["aic", "met", "louvre", "british-museum"],
    matchKeywords: ["antiquity", "ancient", "tomb", "excavat", "dynasty", "colonial", "expedition", "looted", "repatriat"],
    matchTitles: [],
    matchArtists: [],
  },
  {
    type: "cultural",
    label: "Orientalism and Western Gaze",
    summary:
      "Many 19th-century European artists painted scenes of North Africa and the Middle East not from observation but from fantasy — projecting Western ideas of exoticism onto other cultures. Edward Said called this 'Orientalism,' and it raises the question: when we admire these paintings, are we admiring art or admiring a colonial fiction?",
    uncertaintyPhrase: "Not everyone sees it this way — some argue these paintings document genuine cross-cultural fascination, while others see them as cultural appropriation.",
    museums: ["met", "louvre", "aic"],
    matchKeywords: ["orient", "harem", "odalisque", "turkish", "moorish", "casbah", "bazaar", "snake charmer"],
    matchTitles: ["odalisque", "turkish bath", "snake charmer", "algerian women"],
    matchArtists: ["delacroix", "ingres", "gérôme", "gerome", "orientalist"],
  },
  {
    type: "cultural",
    label: "African Art in European Museums",
    summary:
      "Many of these objects were never meant to be displayed behind glass. They were sacred, functional, or ceremonial — ripped from their context and placed in an art museum that strips away their meaning. Is calling them 'art' a compliment or an erasure?",
    uncertaintyPhrase: "This raises an uncomfortable question about whether Western museum display honors or diminishes these objects.",
    museums: ["met", "aic", "louvre", "british-museum"],
    matchKeywords: ["african", "tribal", "mask", "yoruba", "benin", "congo", "ceremonial", "ancestor", "fetish"],
    matchTitles: ["benin bronze", "nkisi", "queen mother"],
    matchArtists: [],
  },

  // ─── MORAL CONFLICTS ──────────────────────────────────────────────────

  {
    type: "moral",
    label: "Gauguin's Ethics in Tahiti",
    summary:
      "Paul Gauguin left his family in Europe and moved to Tahiti, where he took adolescent local girls as 'wives.' His paintings of Polynesian women are celebrated as masterpieces, but they're also documents of exploitation. Can we separate the beauty of the art from the behavior of the artist?",
    uncertaintyPhrase: "The debate about separating art from the artist's conduct is one of the most uncomfortable in art history.",
    museums: ["aic", "met", "louvre"],
    matchKeywords: ["tahiti", "polynesian", "south seas"],
    matchTitles: ["spirit of the dead", "arearea", "two tahitian women", "nave nave moe", "ia orana"],
    matchArtists: ["gauguin"],
  },
  {
    type: "moral",
    label: "Caravaggio: Genius and Murderer",
    summary:
      "Caravaggio killed a man in 1606 — stabbed him in a street brawl over a tennis match. He spent his final years fleeing justice, painting desperately for powerful patrons who could protect him. His art got darker, more urgent, more astonishing. Does knowing he was a killer change how you see the painting?",
    uncertaintyPhrase: "Scholars still debate whether Caravaggio's violence fueled his art or simply coexisted with it.",
    museums: ["met", "louvre", "aic"],
    matchKeywords: ["chiaroscuro", "tenebrism"],
    matchTitles: ["judith", "medusa", "supper at emmaus", "calling of saint matthew", "narcissus"],
    matchArtists: ["caravaggio", "merisi"],
  },
  {
    type: "moral",
    label: "Nazi-Looted Art and Restitution",
    summary:
      "Thousands of artworks were stolen by the Nazis from Jewish collectors during the Holocaust. Many ended up in museum collections worldwide. Some have been returned, but many remain — their provenance deliberately obscured. When you admire a painting in a museum, do you ever wonder who owned it before?",
    uncertaintyPhrase: "The question of what constitutes adequate restitution remains deeply contested.",
    museums: ["met", "aic", "louvre"],
    matchKeywords: ["nazi", "restitut", "provenance gap", "world war", "holocaust", "degenerate art"],
    matchTitles: [],
    matchArtists: ["klimt", "schiele", "matisse"],
  },
  {
    type: "moral",
    label: "Picasso and His Treatment of Women",
    summary:
      "Picasso is often celebrated as the greatest artist of the 20th century. He was also, by many accounts, emotionally and physically abusive to the women in his life — several of whom suffered breakdowns or took their own lives. His portraits of women are among the most expensive paintings ever sold. What do we do with that?",
    uncertaintyPhrase: "Not everyone sees it this way — some argue we must judge art and artist separately, while others say the abuse is visible in the work itself.",
    museums: ["met", "aic", "louvre"],
    matchKeywords: [],
    matchTitles: ["guernica", "les demoiselles", "weeping woman", "dora maar", "marie-thérèse"],
    matchArtists: ["picasso"],
  },

  // ─── HISTORICAL CONFLICTS ─────────────────────────────────────────────

  {
    type: "historical",
    label: "The Attribution Debate",
    summary:
      "Is this really by the artist whose name is on the label? Attribution — deciding who actually painted something — is one of art history's fiercest battlegrounds. Experts have reversed their opinions on major works, sometimes costing or adding millions to a painting's value overnight. The label you're reading might be wrong.",
    uncertaintyPhrase: "Scholars still disagree about the attribution of many famous works — including some in this museum.",
    museums: ["met", "aic", "louvre"],
    matchKeywords: ["attributed to", "workshop of", "circle of", "follower of", "manner of", "school of"],
    matchTitles: [],
    matchArtists: [],
  },
  {
    type: "historical",
    label: "The Mona Lisa — Who Is She Really?",
    summary:
      "Everyone knows the Mona Lisa, but nobody agrees on who she actually is. The conventional theory says Lisa Gherardini, wife of a Florentine merchant. Others have argued she's a hidden self-portrait, a noblewoman, or even a male model. And why is she smiling? We've been arguing about that for 500 years.",
    uncertaintyPhrase: "Scholars still disagree about who she really is — the debate continues to this day, despite centuries of scholarship.",
    museums: ["louvre"],
    matchKeywords: ["mona lisa", "gioconda", "la joconde"],
    matchTitles: ["mona lisa", "la gioconda", "la joconde"],
    matchArtists: ["leonardo", "da vinci"],
  },
  {
    type: "historical",
    label: "Vermeer Forgeries — Van Meegeren's Deception",
    summary:
      "In the 1930s and 40s, Han van Meegeren forged Vermeer paintings so convincing that the world's top experts authenticated them. When he was finally caught, it was because he'd sold one to a Nazi official. His trial raised a devastating question: if the experts couldn't tell the difference, what makes an 'original' valuable?",
    uncertaintyPhrase: "This raises an uncomfortable question about the nature of authenticity and expertise in art.",
    museums: ["met"],
    matchKeywords: ["forgery", "authentic", "connoisseur"],
    matchTitles: [],
    matchArtists: ["vermeer", "van meegeren"],
  },
  {
    type: "historical",
    label: "Impressionism Was Rejected",
    summary:
      "The Impressionists were rejected by the Paris Salon — the art establishment called their work sloppy, unfinished, and amateurish. Monet's 'Impression, Sunrise' was used as an insult. Today these 'failed' paintings sell for hundreds of millions. It's a reminder that today's gatekeepers might be tomorrow's laughingstocks.",
    uncertaintyPhrase: "The debate about what counts as 'good art' is never settled — every generation rejects something the next one celebrates.",
    museums: ["aic", "met", "louvre"],
    matchKeywords: ["impressioni", "salon des refusés", "plein air"],
    matchTitles: ["impression, sunrise", "luncheon on the grass", "déjeuner sur l'herbe"],
    matchArtists: ["monet", "renoir", "degas", "pissarro", "sisley", "cézanne", "cezanne", "manet"],
  },
  {
    type: "historical",
    label: "The Unfinished Question",
    summary:
      "Is this work unfinished — or did the artist deliberately leave it this way? This debate rages about many famous pieces. What looks 'incomplete' to one scholar looks 'intentionally raw' to another. The artist can't settle it — they're long dead. So we're left guessing at their intentions forever.",
    uncertaintyPhrase: "Scholars still disagree about whether this was intentionally left in this state or simply never completed.",
    museums: ["met", "aic", "louvre"],
    matchKeywords: ["unfinished", "incomplete", "sketch", "study", "abandoned"],
    matchTitles: [],
    matchArtists: ["michelangelo", "cézanne", "cezanne", "turner"],
  },

  // ─── TECHNOLOGICAL CONFLICTS ──────────────────────────────────────────

  {
    type: "technological",
    label: "Restoration Controversies",
    summary:
      "Every time a painting is 'restored,' a debate erupts. Did the restorer reveal the original — or impose their own taste? The Sistine Chapel restoration in the 1980s divided the art world: some praised the revealed colors, others mourned the loss of Michelangelo's intentional darkening. Every restoration is a gamble with history.",
    uncertaintyPhrase: "The debate about how far restoration should go continues to divide conservators worldwide.",
    museums: ["met", "aic", "louvre"],
    matchKeywords: ["restor", "conserv", "clean", "varnish", "overpainting", "inpainting", "retouched"],
    matchTitles: ["sistine", "last supper", "night watch"],
    matchArtists: ["michelangelo"],
  },
  {
    type: "technological",
    label: "Photography Killed Painting — Or Did It?",
    summary:
      "When photography arrived in the 1840s, many declared painting dead. Why spend weeks painting a portrait when a camera could capture a likeness in seconds? Instead of dying, painting reinvented itself — Impressionism, Expressionism, Abstraction all emerged partly because artists no longer needed to document reality. Crisis became liberation.",
    uncertaintyPhrase: "Not everyone sees it this way — some argue photography pushed painting forward, while others believe it caused a crisis that painting never fully recovered from.",
    museums: ["aic", "met", "louvre"],
    matchKeywords: ["photograph", "daguerreotype", "camera", "realism"],
    matchTitles: [],
    matchArtists: ["daguerre", "nadar"],
  },
  {
    type: "technological",
    label: "Did Old Masters Use Optical Devices?",
    summary:
      "David Hockney's controversial theory suggests that artists like Vermeer, Caravaggio, and Ingres secretly used lenses and mirrors to achieve their hyperrealistic effects. If true, it doesn't diminish the art — but it shatters the myth of pure genius. Some scholars are convinced; others are furious at the suggestion.",
    uncertaintyPhrase: "Scholars are deeply divided — the evidence is compelling but not conclusive, and the debate has become surprisingly heated.",
    museums: ["met", "aic", "louvre"],
    matchKeywords: ["camera obscura", "lens", "optical", "projection", "hockney"],
    matchTitles: [],
    matchArtists: ["vermeer", "caravaggio", "ingres", "van eyck"],
  },
  {
    type: "technological",
    label: "Is AI Art Really Art?",
    summary:
      "Standing in a museum surrounded by handmade objects, it's worth asking: what happens when machines can create images indistinguishable from human art? In 2022, an AI-generated image won a state fair art competition. Artists were furious. But every new tool — from the printing press to photography to Photoshop — has provoked the same rage. Are we watching history repeat?",
    uncertaintyPhrase: "This debate is happening right now, and nobody knows where it will land.",
    museums: ["aic", "met", "louvre"],
    matchKeywords: ["digital", "computer", "generative", "algorithm", "contemporary"],
    matchTitles: [],
    matchArtists: [],
  },

  // ─── AIC-SPECIFIC ─────────────────────────────────────────────────────

  {
    type: "cultural",
    label: "Seurat's Radical Technique",
    summary:
      "When Seurat exhibited 'A Sunday on La Grande Jatte,' critics were baffled. He'd reduced painting to a scientific formula — tiny dots of pure color that blended in the eye. His Impressionist friends felt betrayed. Was he advancing art or destroying it? The debate was never settled — Seurat died at 31, and we'll never know where he would have taken it.",
    uncertaintyPhrase: "Scholars still disagree about whether pointillism was a breakthrough or a dead end.",
    museums: ["aic"],
    matchKeywords: ["pointillism", "divisionism", "neo-impressionist"],
    matchTitles: ["grande jatte", "sunday on la grande jatte", "sunday afternoon"],
    matchArtists: ["seurat"],
  },
  {
    type: "moral",
    label: "American Gothic — Celebration or Satire?",
    summary:
      "When Grant Wood unveiled 'American Gothic' in 1930, Iowa residents were furious — they thought he was mocking rural Americans. Wood insisted it was a tribute. The ambiguity is the point: the painting works as both love letter and critique, and Wood never fully clarified which he intended. Maybe it's both.",
    uncertaintyPhrase: "The debate about whether this painting celebrates or satirizes rural America has never been resolved.",
    museums: ["aic"],
    matchKeywords: ["american gothic", "iowa", "rural"],
    matchTitles: ["american gothic"],
    matchArtists: ["grant wood"],
  },
  {
    type: "historical",
    label: "Nighthawks — Loneliness or Comfort?",
    summary:
      "Edward Hopper's 'Nighthawks' is America's most famous painting of loneliness — except Hopper himself denied it was about loneliness at all. He said he was painting light. His wife Jo said it was about the feeling of being awake when everyone else is asleep. Who's right? The painter or the viewer?",
    uncertaintyPhrase: "The debate continues to this day — Hopper's silence on meaning has only deepened the mystery.",
    museums: ["aic"],
    matchKeywords: ["nighthawk", "diner", "urban isolation"],
    matchTitles: ["nighthawks"],
    matchArtists: ["hopper"],
  },

  // ─── MET-SPECIFIC ─────────────────────────────────────────────────────

  {
    type: "cultural",
    label: "The Temple of Dendur — Rescue or Theft?",
    summary:
      "This Egyptian temple was 'gifted' to the United States in 1965 after the Aswan Dam threatened to submerge it. Egypt gave it away to thank America for help saving other monuments. But should a 2,000-year-old Egyptian temple really live in Manhattan? The temple is stunning here. It would also be stunning in Egypt.",
    uncertaintyPhrase: "Not everyone sees it this way — some call it a rescue, others a cultural displacement that continues colonial patterns.",
    museums: ["met"],
    matchKeywords: ["dendur", "nubian", "temple", "egyptian temple"],
    matchTitles: ["temple of dendur", "dendur"],
    matchArtists: [],
  },

  // ─── LOUVRE-SPECIFIC ──────────────────────────────────────────────────

  {
    type: "historical",
    label: "The Venus de Milo's Missing Arms",
    summary:
      "What was she holding? A shield? An apple? A mirror? The Venus de Milo lost her arms before she was discovered in 1820, and art historians have been arguing ever since about what the original pose looked like. Every reconstruction attempt is just a guess — and each guess reveals more about the guesser than the statue.",
    uncertaintyPhrase: "Scholars have debated the original pose for over 200 years, and no consensus exists.",
    museums: ["louvre"],
    matchKeywords: ["venus de milo", "aphrodite", "hellenistic"],
    matchTitles: ["venus de milo", "aphrodite of melos"],
    matchArtists: [],
  },
  {
    type: "moral",
    label: "Napoleon's Art Looting",
    summary:
      "A significant portion of the Louvre's collection was acquired by Napoleon's armies as war spoils. He systematically looted masterpieces from Italy, Egypt, and across Europe. After his defeat, some were returned — but many stayed. The Louvre you see today is partly a monument to military conquest disguised as cultural appreciation.",
    uncertaintyPhrase: "The debate about whether wartime acquisition legitimizes museum ownership is far from settled.",
    museums: ["louvre"],
    matchKeywords: ["napoleon", "campaign", "war spoil", "conquest", "italian campaign"],
    matchTitles: ["wedding at cana", "coronation of napoleon"],
    matchArtists: ["veronese", "david"],
  },
];

// =============================================================================
// MATCHING ENGINE
// =============================================================================

/**
 * Score how well a conflict matches an exhibit.
 * Returns 0 (no match) to 1 (strong match).
 */
function scoreConflictMatch(conflict: ConflictSeed, exhibit: ExhibitData): number {
  let score = 0;
  const titleLower = (exhibit.title || "").toLowerCase();
  const artistLower = (exhibit.artist || "").toLowerCase();
  const descLower = [
    exhibit.description || "",
    exhibit.significance || "",
    exhibit.shortDescription || "",
    exhibit.medium || "",
    exhibit.culture || "",
    exhibit.period || "",
  ].join(" ").toLowerCase();

  // Title match (strongest signal)
  for (const matchTitle of conflict.matchTitles) {
    if (titleLower.includes(matchTitle.toLowerCase())) {
      score += 0.6;
      break;
    }
  }

  // Artist match (strong signal)
  for (const matchArtist of conflict.matchArtists) {
    if (artistLower.includes(matchArtist.toLowerCase())) {
      score += 0.4;
      break;
    }
  }

  // Keyword match (moderate signal)
  let keywordHits = 0;
  for (const kw of conflict.matchKeywords) {
    if (
      titleLower.includes(kw.toLowerCase()) ||
      descLower.includes(kw.toLowerCase())
    ) {
      keywordHits++;
    }
  }
  score += Math.min(keywordHits * 0.15, 0.4);

  return Math.min(score, 1);
}

/**
 * Find the best conflict match for a single exhibit.
 * Returns the highest-scoring ConflictSeed, or undefined if no match (score < 0.2).
 */
export function findConflictForExhibit(
  exhibit: ExhibitData,
  museumId?: string,
): ConflictSeed | undefined {
  let bestConflict: ConflictSeed | undefined;
  let bestScore = 0;

  for (const conflict of KNOWN_CONFLICTS) {
    // If museum filter is provided, skip conflicts not relevant to this museum
    if (museumId && conflict.museums.length > 0 && !conflict.museums.includes(museumId)) {
      continue;
    }

    const score = scoreConflictMatch(conflict, exhibit);
    if (score > bestScore) {
      bestScore = score;
      bestConflict = conflict;
    }
  }

  return bestScore >= 0.2 ? bestConflict : undefined;
}

/**
 * Generate a generic conflict for an exhibit that doesn't match any known debate.
 * Uses the exhibit's medium, period, and cultural context to construct a plausible tension.
 */
export function generateGenericConflict(exhibit: ExhibitData): ConflictSeed {
  const medium = (exhibit.medium || "").toLowerCase();
  const culture = (exhibit.culture || "").toLowerCase();
  const period = (exhibit.period || exhibit.date || "").toLowerCase();

  // Try medium-based conflict
  if (medium.includes("oil") || medium.includes("canvas") || medium.includes("paint")) {
    return {
      type: "technological",
      label: "The Permanence Question",
      summary:
        `This painting exists in a state its maker never intended. Centuries of aging, varnish, restoration, and environmental damage have changed every color you see. The blue you're looking at may have been violet. The sky may have been greener. We're not seeing what the artist saw — we're seeing what time has done to their work.`,
      uncertaintyPhrase: "Scholars still disagree about how much restoration should attempt to recover 'original' colors — or whether 'original' even has meaning after centuries.",
      museums: [],
      matchKeywords: [],
      matchTitles: [],
      matchArtists: [],
    };
  }

  if (medium.includes("bronze") || medium.includes("marble") || medium.includes("stone")) {
    return {
      type: "historical",
      label: "The Context Problem",
      summary:
        `This object was never meant to be seen like this — isolated in a white room under spotlights. It was made for a temple, a palace, a tomb, or a public square. Removing it from that context changes what it means. Is this the same object that was made centuries ago, or has displacement turned it into something else entirely?`,
      uncertaintyPhrase: "The debate about whether museum display preserves or distorts meaning is one that every museum must grapple with.",
      museums: [],
      matchKeywords: [],
      matchTitles: [],
      matchArtists: [],
    };
  }

  if (culture.includes("african") || culture.includes("oceanic") || culture.includes("native") || culture.includes("indigenous")) {
    return {
      type: "cultural",
      label: "The Naming Problem",
      summary:
        `When Western museums label objects from other cultures as 'art,' they impose a category that the makers never used. This object may have been a tool, a prayer, a political statement, or a living entity. Calling it 'art' might be the most colonial thing a museum can do — even with the best intentions.`,
      uncertaintyPhrase: "Not everyone sees it this way — some argue that calling these objects 'art' elevates them, while others say it strips them of their original purpose.",
      museums: [],
      matchKeywords: [],
      matchTitles: [],
      matchArtists: [],
    };
  }

  if (period.includes("ancient") || period.includes("bc") || period.includes("bce") || period.includes("roman") || period.includes("greek") || period.includes("egyptian")) {
    return {
      type: "historical",
      label: "Whose History?",
      summary:
        `Ancient objects always raise the question: whose story are we telling? The people who made this left no written explanation. Everything we say about it is interpretation — filtered through modern assumptions, academic fashions, and cultural biases. What we call 'fact' about the ancient world is often just the most popular theory.`,
      uncertaintyPhrase: "Scholars still disagree about the meaning and purpose of many ancient objects — our interpretations reveal as much about us as about the past.",
      museums: [],
      matchKeywords: [],
      matchTitles: [],
      matchArtists: [],
    };
  }

  // Universal fallback
  return {
    type: "cultural",
    label: "Who Gets to Decide What's Great?",
    summary:
      `Every object in this museum was chosen by someone — a curator, a donor, a committee. For every piece that made it onto these walls, thousands were rejected. The question is: whose taste are we celebrating? Museum collections reflect the values and blind spots of the people who built them. What's missing might be just as important as what's here.`,
    uncertaintyPhrase: "The debate about canon formation — who decides what's 'important' art — is one of the most active in contemporary art history.",
    museums: [],
    matchKeywords: [],
    matchTitles: [],
    matchArtists: [],
  };
}

// =============================================================================
// TOUR-LEVEL CONFLICT ASSIGNMENT
// =============================================================================

/**
 * Scan all selected exhibits and assign conflict seeds to at least one stop.
 *
 * Strategy:
 *   1. Try to match exhibits against the known conflict database
 *   2. Pick the strongest match (or best 2 if the tour is 8+ stops)
 *   3. If no known conflicts match, generate a generic one for the
 *      exhibit with the richest metadata
 *   4. Return a map of stopIndex → ConflictSeed
 *
 * The planner injects these into the PlannedStop.conflict field.
 */
export function assignConflictsToStops(
  exhibits: ExhibitData[],
  museumId?: string,
): Map<number, ConflictSeed> {
  const assignments = new Map<number, ConflictSeed>();

  // Score all exhibits against all known conflicts
  const scored: { index: number; conflict: ConflictSeed; score: number }[] = [];

  for (let i = 0; i < exhibits.length; i++) {
    for (const conflict of KNOWN_CONFLICTS) {
      if (museumId && conflict.museums.length > 0 && !conflict.museums.includes(museumId)) {
        continue;
      }
      const score = scoreConflictMatch(conflict, exhibits[i]);
      if (score >= 0.2) {
        scored.push({ index: i, conflict, score });
      }
    }
  }

  // Sort by score descending
  scored.sort((a, b) => b.score - a.score);

  // Assign top match(es)
  const usedConflictLabels = new Set<string>();
  const maxConflicts = exhibits.length >= 8 ? 2 : 1;

  for (const { index, conflict } of scored) {
    if (assignments.size >= maxConflicts) break;
    if (assignments.has(index)) continue;
    if (usedConflictLabels.has(conflict.label)) continue;

    assignments.set(index, conflict);
    usedConflictLabels.add(conflict.label);
  }

  // If no known conflicts matched, generate a generic one
  if (assignments.size === 0 && exhibits.length > 0) {
    // Pick the exhibit with the richest metadata for the generic conflict
    let bestIdx = 0;
    let bestRichness = 0;
    for (let i = 0; i < exhibits.length; i++) {
      const richness =
        (exhibits[i].description?.length || 0) +
        (exhibits[i].significance?.length || 0) +
        (exhibits[i].medium ? 20 : 0) +
        (exhibits[i].culture ? 15 : 0);
      if (richness > bestRichness) {
        bestRichness = richness;
        bestIdx = i;
      }
    }
    assignments.set(bestIdx, generateGenericConflict(exhibits[bestIdx]));
  }

  return assignments;
}

/**
 * Convert a ConflictSeed into a TourConflict ready for the VisitPlan.
 */
export function conflictSeedToTourConflict(
  seed: ConflictSeed,
  stopId?: string,
): TourConflict {
  return {
    type: seed.type,
    label: seed.label,
    narration: seed.summary,
    uncertaintyAcknowledgment: seed.uncertaintyPhrase,
    stopId,
  };
}

// =============================================================================
// CONFLICT MARKER DETECTION (for quality gate)
// =============================================================================

/** Phrases that indicate genuine conflict narration (from AGENTS.md) */
export const CONFLICT_MARKER_PHRASES = [
  "scholars still disagree",
  "scholars disagree",
  "this raises an uncomfortable question",
  "not everyone sees it this way",
  "the debate continues",
  "debate continues to this day",
  "deeply divided",
  "deeply contested",
  "controversial",
  "controversy",
  "disputed",
  "competing narratives",
  "historians argue",
  "historians disagree",
  "ethical dilemma",
  "uncomfortable truth",
  "uncomfortable question",
  "nobody knows",
  "never settled",
  "never resolved",
  "fiercely debated",
  "raises questions about",
  "calls into question",
  "far from settled",
  "tension between",
  "clashing",
  "conflicting accounts",
  "moral question",
  "who gets to decide",
  "who has the right",
  "repatriation",
  "looted",
  "stolen",
  "colonialism",
  "colonial",
  "exploitation",
  "scholars still debate",
  "scholars have debated",
  "no consensus",
  "never been resolved",
  "never fully resolved",
  "continues to divide",
  "continues to reshape",
  "deeply debated",
];

/**
 * Check if a narration script contains genuine conflict markers.
 * Returns the number of distinct conflict phrases found.
 */
export function countConflictMarkers(script: string): number {
  if (!script) return 0;
  const lower = script.toLowerCase();
  let count = 0;
  for (const phrase of CONFLICT_MARKER_PHRASES) {
    if (lower.includes(phrase)) count++;
  }
  return count;
}
