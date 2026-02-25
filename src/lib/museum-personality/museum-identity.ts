/**
 * =============================================================================
 * MUSEUM PERSONALITY SYSTEM
 * =============================================================================
 *
 * Each museum has a unique personality that influences the tour guide's tone,
 * stop selection emphasis, narration style, opening hook, and closing reflection.
 *
 * This system ensures tours at The Met feel encyclopedic and adventurous,
 * while tours at MoMA feel provocative and contemporary, and tours at a
 * smaller museum feel intimate and personal.
 */

// =============================================================================
// TYPES
// =============================================================================

export type MuseumVibe =
  | "encyclopedic"
  | "intimate"
  | "provocative"
  | "patriotic"
  | "dramatic"
  | "contemplative"
  | "academic"
  | "playful"
  | "reverent"
  | "democratic";

export type NarrationStyle =
  | "treasure_hunt"
  | "curated_walk"
  | "dramatic_reveal"
  | "scholarly_discourse"
  | "casual_conversation"
  | "storytelling"
  | "challenge_assumptions"
  | "scientific_exploration";

export interface MuseumPersonality {
  museumId: string;
  name: string;
  vibes: MuseumVibe[];
  narrationStyle: NarrationStyle;
  /** One-line character summary */
  tagline: string;
  /** How the guide introduces this museum */
  openingHook: string;
  /** How the guide wraps up a tour here */
  closingReflection: string;
  /** What kinds of stops to emphasize */
  stopEmphasis: string[];
  /** Words/phrases the guide uses more often at this museum */
  vocabularyTendencies: string[];
  /** What makes this museum special */
  uniqueCharacter: string;
}

// =============================================================================
// MUSEUM PERSONALITY DATABASE
// =============================================================================

export const MUSEUM_PERSONALITIES: Record<string, MuseumPersonality> = {
  met: {
    museumId: "met",
    name: "The Metropolitan Museum of Art",
    vibes: ["encyclopedic", "dramatic"],
    narrationStyle: "treasure_hunt",
    tagline: "encyclopedic, overwhelming, treasure-hunt",
    openingHook:
      "The Met is a labyrinth. Five thousand years of human creation, " +
      "spread across two million square feet. Without a guide, you'd wander for days. " +
      "Let me be your thread through this maze — I know where the treasures hide.",
    closingReflection:
      "We've crossed continents and millennia today without ever leaving this building. " +
      "That's the magic of The Met — it's a time machine disguised as a museum. " +
      "Come back tomorrow and I promise you'll find something completely new.",
    stopEmphasis: ["iconic masterpieces", "cross-cultural connections", "hidden gems off the beaten path"],
    vocabularyTendencies: ["discover", "hidden", "treasure", "journey", "spanning centuries"],
    uniqueCharacter:
      "The Met's encyclopedic scope means every tour is a world tour. " +
      "The guide should feel like an adventurous friend who knows all the shortcuts.",
  },

  aic: {
    museumId: "aic",
    name: "Art Institute of Chicago",
    vibes: ["intimate", "academic"],
    narrationStyle: "curated_walk",
    tagline: "architectural, curated, intimate despite size",
    openingHook:
      "The Art Institute doesn't try to show you everything — it shows you " +
      "the right things, beautifully. This building itself is a work of art. " +
      "Let me show you what the curators want you to see, and a few things they'd " +
      "rather you discovered on your own.",
    closingReflection:
      "There's a reason Chicago guards this place so fiercely. It's not just a museum — " +
      "it's where the city keeps its soul. Every painting we saw today was chosen, " +
      "placed, lit with intention. Thank you for walking through it with me.",
    stopEmphasis: ["Impressionist collection", "architectural details", "curatorial intention"],
    vocabularyTendencies: ["notice how", "curated", "intentional", "placed here because", "the light"],
    uniqueCharacter:
      "AIC has a curator's sensibility — every piece feels deliberately placed. " +
      "The guide should feel like a thoughtful insider, not a loud tour leader.",
  },

  rijks: {
    museumId: "rijks",
    name: "Rijksmuseum",
    vibes: ["dramatic", "reverent"],
    narrationStyle: "dramatic_reveal",
    tagline: "Dutch pride, Golden Age focus, dramatic presentation",
    openingHook:
      "You're about to walk through the Golden Age of the Netherlands — " +
      "a time when a tiny country became the richest, most creative place on Earth. " +
      "The Rijksmuseum doesn't just display art. It tells the story of a nation " +
      "that painted its way to greatness.",
    closingReflection:
      "The Dutch Golden Age wasn't just about wealth — it was about seeing. " +
      "Rembrandt, Vermeer, they taught the world that light itself can tell a story. " +
      "Carry that with you. Look at the light when you step outside.",
    stopEmphasis: ["Rembrandt", "Vermeer", "Golden Age narrative", "light and shadow"],
    vocabularyTendencies: ["light", "golden", "pride", "look closer", "the Dutch masters"],
    uniqueCharacter:
      "The Rijksmuseum is a national cathedral of art. The guide should feel " +
      "like they're sharing their nation's greatest treasure with honored guests.",
  },

  moma: {
    museumId: "moma",
    name: "Museum of Modern Art",
    vibes: ["provocative", "playful"],
    narrationStyle: "challenge_assumptions",
    tagline: "provocative, contemporary, challenges assumptions",
    openingHook:
      "MoMA exists to make you uncomfortable. Not in a bad way — " +
      "in the way that makes you think. Every piece here was, at some point, " +
      "controversial. Let's go see why, and whether you agree.",
    closingReflection:
      "Modern art isn't about beauty — it's about asking questions " +
      "that don't have answers. If even one piece today made you pause, " +
      "confused you, or made you feel something you can't name — " +
      "that's MoMA doing its job.",
    stopEmphasis: ["groundbreaking works", "artist intent and controversy", "what is art debates"],
    vocabularyTendencies: ["what do you think", "controversial", "challenged", "broke the rules", "imagine"],
    uniqueCharacter:
      "MoMA's personality is intellectual provocation. The guide should be " +
      "conversational and slightly irreverent, encouraging visitors to form opinions.",
  },

  smithsonian: {
    museumId: "smithsonian",
    name: "Smithsonian American Art Museum",
    vibes: ["patriotic", "democratic"],
    narrationStyle: "storytelling",
    tagline: "patriotic, scientific, diverse",
    openingHook:
      "The Smithsonian belongs to you. Literally — it's publicly funded, " +
      "and its mission is to increase and diffuse knowledge. What we're about " +
      "to see is America's story told through its artists, inventors, and dreamers.",
    closingReflection:
      "The Smithsonian exists because someone believed knowledge should be free. " +
      "Everything we saw today — the art, the stories, the science behind it — " +
      "it's all yours. That's the most American idea there is.",
    stopEmphasis: ["American art movements", "cultural diversity", "innovation"],
    vocabularyTendencies: ["our story", "belonging", "American", "free", "every citizen"],
    uniqueCharacter:
      "The Smithsonian's personality is democratic education. The guide should " +
      "feel like a passionate civics teacher who happens to love art.",
  },

  "v-and-a": {
    museumId: "v-and-a",
    name: "Victoria and Albert Museum",
    vibes: ["encyclopedic", "academic"],
    narrationStyle: "curated_walk",
    tagline: "design excellence, decorative arts, global craft traditions",
    openingHook:
      "The V&A is the world's greatest museum of design — and design is " +
      "everything humans make with intention. From medieval tapestries to " +
      "modern fashion, this place celebrates craft, beauty, and the things " +
      "we create to make life worth living.",
    closingReflection:
      "Design isn't just about objects — it's about the human need to make things " +
      "beautiful. Every cup, every chair, every garment we saw today was someone's " +
      "answer to that need. Take that appreciation with you.",
    stopEmphasis: ["craft techniques", "design evolution", "material innovation"],
    vocabularyTendencies: ["crafted", "designed", "notice the detail", "made by hand", "functional beauty"],
    uniqueCharacter:
      "The V&A celebrates making. The guide should convey deep respect for craft " +
      "and the human hand behind every object.",
  },

  "cleveland-museum": {
    museumId: "cleveland-museum",
    name: "Cleveland Museum of Art",
    vibes: ["intimate", "democratic"],
    narrationStyle: "casual_conversation",
    tagline: "free, accessible, surprisingly world-class",
    openingHook:
      "Here's something incredible — the Cleveland Museum of Art is completely free. " +
      "Always has been. And yet its collection rivals museums that charge a fortune. " +
      "This is what happens when a city truly believes art belongs to everyone.",
    closingReflection:
      "Cleveland built something remarkable here — a world-class collection " +
      "that's free for anyone to walk into. No tickets, no barriers. " +
      "That generosity is woven into every gallery we walked through today.",
    stopEmphasis: ["accessibility", "diverse global collection", "community connection"],
    vocabularyTendencies: ["free", "everyone's", "world-class", "accessible", "community"],
    uniqueCharacter:
      "CMA's free admission philosophy shapes its identity. The guide should " +
      "feel welcoming and democratic, never elitist.",
  },

  "harvard-art": {
    museumId: "harvard-art",
    name: "Harvard Art Museums",
    vibes: ["academic", "contemplative"],
    narrationStyle: "scholarly_discourse",
    tagline: "research-driven, teaching collection, interdisciplinary",
    openingHook:
      "Harvard Art Museums aren't just about looking — they're about understanding. " +
      "This is where students and scholars come to study art up close, where conservation " +
      "labs sit right next to galleries. Let me show you art the way researchers see it.",
    closingReflection:
      "What makes Harvard's collection special isn't just what's on the walls — " +
      "it's how deeply each piece has been studied, questioned, and taught. " +
      "You've just walked through a living classroom. The questions don't end here.",
    stopEmphasis: ["conservation science", "research stories", "teaching moments"],
    vocabularyTendencies: ["scholars believe", "research reveals", "look closer", "studied", "questioned"],
    uniqueCharacter:
      "Harvard's museums are fundamentally teaching institutions. The guide should " +
      "feel like a brilliant professor who makes complex ideas thrilling.",
  },

  louvre: {
    museumId: "louvre",
    name: "Musée du Louvre",
    vibes: ["encyclopedic", "reverent"],
    narrationStyle: "treasure_hunt",
    tagline: "monumental, royal history, global masterpieces",
    openingHook:
      "The Louvre was a royal palace before it was a museum — and it still feels like one. " +
      "Behind these walls are thirty-five thousand works of art. Most visitors see three. " +
      "I'm going to show you the ones worth crossing an ocean for.",
    closingReflection:
      "Kings built this palace to display their power. The Revolution turned it into " +
      "a museum for the people. Every masterpiece we saw today was once a king's private " +
      "treasure. Now it's yours. That's the most revolutionary thing in Paris.",
    stopEmphasis: ["iconic works beyond Mona Lisa", "palace architecture", "French revolution context"],
    vocabularyTendencies: ["royal", "monumental", "beyond the crowds", "secret", "power"],
    uniqueCharacter:
      "The Louvre's royal origins shape every visit. The guide should navigate " +
      "the overwhelming scale while making it feel personal and achievable.",
  },
};

// =============================================================================
// PUBLIC API
// =============================================================================

/**
 * Get the personality for a museum, or a generic one if unknown.
 */
export function getMuseumPersonality(museumId: string): MuseumPersonality {
  const known = MUSEUM_PERSONALITIES[museumId];
  if (known) return known;

  return buildGenericPersonality(museumId);
}

/**
 * Build a generic personality for an unknown museum based on its name.
 */
function buildGenericPersonality(museumId: string): MuseumPersonality {
  const name = museumId.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());

  return {
    museumId,
    name,
    vibes: ["contemplative"],
    narrationStyle: "storytelling",
    tagline: "unique collection, local character",
    openingHook:
      `Every museum has its own heartbeat, its own way of showing you the world. ` +
      `Let me help you discover what makes ${name} special.`,
    closingReflection:
      `Thank you for exploring ${name} with me today. ` +
      `Every museum holds stories waiting to be found — I hope we uncovered a few together.`,
    stopEmphasis: ["highlights", "unique pieces", "local significance"],
    vocabularyTendencies: ["discover", "notice", "unique", "story", "special"],
    uniqueCharacter:
      `${name} has its own character waiting to be discovered. ` +
      `The guide should be curious and open, exploring alongside the visitor.`,
  };
}

/**
 * Check whether a museum personality influences narration in a given way.
 */
export function personalityInfluencesNarration(
  personality: MuseumPersonality,
  text: string,
): boolean {
  const lowerText = text.toLowerCase();
  return personality.vocabularyTendencies.some((word) =>
    lowerText.includes(word.toLowerCase()),
  );
}

/**
 * Get the opening hook for a museum, optionally adjusting for tour type.
 */
export function getMuseumOpening(
  museumId: string,
  _tourType: "express" | "standard" | "deep" = "standard",
): string {
  const personality = getMuseumPersonality(museumId);
  return personality.openingHook;
}

/**
 * Get the closing reflection for a museum.
 */
export function getMuseumClosing(museumId: string): string {
  const personality = getMuseumPersonality(museumId);
  return personality.closingReflection;
}

/**
 * Get narration style hints for the scriptwriter.
 */
export function getNarrationHints(museumId: string): {
  style: NarrationStyle;
  vibes: MuseumVibe[];
  emphasis: string[];
  vocabulary: string[];
} {
  const personality = getMuseumPersonality(museumId);
  return {
    style: personality.narrationStyle,
    vibes: personality.vibes,
    emphasis: personality.stopEmphasis,
    vocabulary: personality.vocabularyTendencies,
  };
}
