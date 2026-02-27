/**
 * =============================================================================
 * WEEKLY DIGEST — Email Content Generator for Visitor Re-engagement
 * =============================================================================
 *
 * Generates personalized email content based on the visitor's art journey.
 *
 * Two modes:
 *   1. Active user    — "This week in art" with exhibitions, history, cliffhangers
 *   2. Dormant user   — "We found something for you" personalized to their personality
 *
 * This module generates DATA structures for the email — actual sending is
 * handled by the email delivery service (Resend, SendGrid, etc).
 *
 * =============================================================================
 */

import type { ArtJourneyProfile, SavedCliffhanger } from "../journey/art-journey";
import type { ExhibitionInfo } from "../journey/post-tour-cliffhangers";

// =============================================================================
// TYPES
// =============================================================================

export type DigestType = "active" | "dormant";

export interface WeeklyDigestContent {
  type: DigestType;
  subject: string;
  preheader: string;
  recipientName?: string;
  sections: DigestSection[];
  unsubscribeUrl: string;
  /** For dormant users — single click action */
  primaryCta: {
    label: string;
    url: string;
  };
}

export interface DigestSection {
  id: string;
  title: string;
  content: string;
  /** Optional image URL */
  imageUrl?: string;
  /** Optional call-to-action */
  cta?: {
    label: string;
    url: string;
  };
}

export interface ArtHistoryFact {
  date: string;
  fact: string;
  relevantArtist?: string;
}

// =============================================================================
// ART HISTORY FACTS
// =============================================================================

const ART_HISTORY_FACTS: ArtHistoryFact[] = [
  { date: "01-01", fact: "On this day in 1863, Édouard Manet's 'Le Déjeuner sur l'herbe' scandalized the art world at the Salon des Refusés.", relevantArtist: "Manet" },
  { date: "02-14", fact: "Gustav Klimt's 'The Kiss' was first exhibited in 1908 — perhaps the most romantic painting ever made.", relevantArtist: "Klimt" },
  { date: "03-06", fact: "Michelangelo was born on this day in 1475. By age 29, he had already completed the Pietà and David.", relevantArtist: "Michelangelo" },
  { date: "03-30", fact: "Vincent van Gogh was born on this day in 1853. He only sold one painting in his lifetime.", relevantArtist: "Van Gogh" },
  { date: "04-15", fact: "Leonardo da Vinci was born on this day in 1452 — painter, inventor, anatomist, and eternal curiosity.", relevantArtist: "Da Vinci" },
  { date: "05-05", fact: "On this day in 1912, the first issue of the Futurist magazine was published, demanding art destroy the past.", relevantArtist: "Boccioni" },
  { date: "06-25", fact: "Antoni Gaudí was born on this day in 1852. His Sagrada Família cathedral is still being built.", relevantArtist: "Gaudí" },
  { date: "07-06", fact: "Frida Kahlo was born on this day in 1907. Her unflinching self-portraits changed what art could say about pain and identity.", relevantArtist: "Kahlo" },
  { date: "07-28", fact: "Marcel Duchamp submitted a urinal as art on this day in 1917. Art was never the same.", relevantArtist: "Duchamp" },
  { date: "08-15", fact: "The Mona Lisa was stolen from the Louvre on this day in 1911. It wasn't found for over two years.", relevantArtist: "Da Vinci" },
  { date: "10-25", fact: "Pablo Picasso was born on this day in 1881. He produced an estimated 147,800 works in his lifetime.", relevantArtist: "Picasso" },
  { date: "11-14", fact: "Claude Monet was born on this day in 1840. His 'Impression, Sunrise' accidentally named an entire movement.", relevantArtist: "Monet" },
  { date: "12-05", fact: "Walt Disney was born on this day in 1901 — animation as fine art began with him.", relevantArtist: "Disney" },
];

// =============================================================================
// DIGEST GENERATION
// =============================================================================

export function generateWeeklyDigest(
  profile: ArtJourneyProfile,
  opts?: {
    exhibitions?: ExhibitionInfo[];
    currentDate?: Date;
    unsubscribeToken?: string;
    baseUrl?: string;
  },
): WeeklyDigestContent {
  const now = opts?.currentDate ?? new Date();
  const baseUrl = opts?.baseUrl ?? "https://musestream.app";
  const unsubToken = opts?.unsubscribeToken ?? "token";
  const digestType = classifyUser(profile, now);

  if (digestType === "dormant") {
    return generateDormantDigest(profile, baseUrl, unsubToken);
  }

  return generateActiveDigest(profile, now, baseUrl, unsubToken, opts?.exhibitions);
}

export function classifyUser(
  profile: ArtJourneyProfile,
  now: Date = new Date(),
): DigestType {
  if (profile.museumsVisited.length === 0) return "dormant";
  const last = new Date(
    profile.museumsVisited[profile.museumsVisited.length - 1].visitDate,
  );
  const daysSince = (now.getTime() - last.getTime()) / (1000 * 60 * 60 * 24);
  return daysSince >= 30 ? "dormant" : "active";
}

// =============================================================================
// ACTIVE USER DIGEST
// =============================================================================

function generateActiveDigest(
  profile: ArtJourneyProfile,
  now: Date,
  baseUrl: string,
  unsubToken: string,
  exhibitions?: ExhibitionInfo[],
): WeeklyDigestContent {
  const sections: DigestSection[] = [];

  if (exhibitions && exhibitions.length > 0) {
    const ex = exhibitions[0];
    sections.push({
      id: "exhibitions",
      title: "New at the museum",
      content: `"${ex.name}" is now showing${ex.closeDate ? ` through ${ex.closeDate}` : ""}. Based on your art personality, this one's worth the trip.`,
      cta: {
        label: "Plan your visit",
        url: `${baseUrl}/start`,
      },
    });
  }

  const todayFact = getArtHistoryFact(now);
  if (todayFact) {
    sections.push({
      id: "art-history",
      title: "On this day in art history",
      content: todayFact.fact,
    });
  }

  const unreferencedCliff = profile.savedCliffhangers.find((c) => !c.referenced);
  if (unreferencedCliff) {
    sections.push({
      id: "cliffhanger",
      title: "Continue your journey",
      content: unreferencedCliff.hook,
      cta: {
        label: "Start your next tour",
        url: `${baseUrl}/start?museum=${encodeURIComponent(unreferencedCliff.museumId)}`,
      },
    });
  }

  if (profile.favoriteArtworks.length > 0) {
    const fav = profile.favoriteArtworks[
      Math.floor(now.getDate() % profile.favoriteArtworks.length)
    ];
    sections.push({
      id: "artwork-spotlight",
      title: "From your collection",
      content: `"${fav.title}" at ${fav.museumName} — one of the pieces that caught your eye. Every artwork you've saved is building your personal gallery.`,
    });
  }

  if (sections.length === 0) {
    sections.push({
      id: "fallback",
      title: "Your art journey continues",
      content: `You've explored ${profile.totalArtworksSeen} artworks across ${profile.toursCompleted} tours. There's always more to discover.`,
      cta: { label: "Explore", url: `${baseUrl}/start` },
    });
  }

  return {
    type: "active",
    subject: "This week in art",
    preheader: sections[0]?.content.slice(0, 90) + "...",
    sections,
    primaryCta: {
      label: "Plan your next visit",
      url: `${baseUrl}/start`,
    },
    unsubscribeUrl: `${baseUrl}/unsubscribe?token=${unsubToken}`,
  };
}

// =============================================================================
// DORMANT USER DIGEST
// =============================================================================

function generateDormantDigest(
  profile: ArtJourneyProfile,
  baseUrl: string,
  unsubToken: string,
): WeeklyDigestContent {
  const sections: DigestSection[] = [];
  const personality = profile.personality;

  const personalityHook = getPersonalityHook(personality.type);
  sections.push({
    id: "personal-hook",
    title: "We found something for you",
    content: personalityHook,
  });

  if (profile.favoriteArtworks.length > 0) {
    const fav = profile.favoriteArtworks[0];
    sections.push({
      id: "favorite-callback",
      title: "Remember this?",
      content: `Last time you visited ${fav.museumName}, "${fav.title}" caught your eye. There's more where that came from.`,
    });
  }

  const lastMuseum = profile.museumsVisited.length > 0
    ? profile.museumsVisited[profile.museumsVisited.length - 1].museumName
    : undefined;

  return {
    type: "dormant",
    subject: "We found something for you",
    preheader: personalityHook.slice(0, 90) + "...",
    sections,
    primaryCta: {
      label: lastMuseum ? `Visit ${lastMuseum}` : "Start exploring",
      url: lastMuseum
        ? `${baseUrl}/start?museum=${encodeURIComponent(lastMuseum)}`
        : `${baseUrl}/start`,
    },
    unsubscribeUrl: `${baseUrl}/unsubscribe?token=${unsubToken}`,
  };
}

function getPersonalityHook(type: string): string {
  const hooks: Record<string, string> = {
    "The Curator": "A new collection of rarely displayed works just rotated in. As someone who appreciates the finer details, you'll want to see them up close.",
    "The Storyteller": "There are stories waiting in the galleries that connect to the ones you loved last time. Ready for the next chapter?",
    "The Explorer": "New galleries, new art, new paths to wander. Your explorer instincts are being summoned.",
    "The Contemplator": "Sometimes the best thing for a busy week is 30 quiet minutes with a painting that stops time. We know just the one.",
    "The Scholar": "Recent scholarship has changed how we understand several works you've seen. Come back and see them with new eyes.",
  };
  return hooks[type] || hooks["The Explorer"];
}

// =============================================================================
// HELPERS
// =============================================================================

export function getArtHistoryFact(date: Date): ArtHistoryFact | undefined {
  const key = `${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
  return ART_HISTORY_FACTS.find((f) => f.date === key);
}

export function shouldSendDigest(
  profile: ArtJourneyProfile,
): boolean {
  return profile.toursCompleted >= 1;
}
