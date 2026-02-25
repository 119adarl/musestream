/**
 * =============================================================================
 * SHAREABLE VISIT CARDS — Data Layer for Social Sharing
 * =============================================================================
 *
 * Generates structured card data for Instagram-story-sized visit summaries,
 * single-artwork highlight cards, and shareable deep-link pages.
 *
 * Card types:
 *   1. VisitCard   — museum + date + artwork thumbnails + personality badge
 *   2. ArtworkCard — single artwork with compelling narration quote
 *   3. SharedPage  — landing page data for /shared/[id]
 *
 * =============================================================================
 */

import type { VisitSummaryData, SummarizedStop } from "../visit-summary";
import type { ArtJourneyProfile, ArtPersonalityProfile } from "../journey/art-journey";

// =============================================================================
// TYPES
// =============================================================================

export interface VisitCardData {
  id: string;
  museumName: string;
  visitDate: string;
  /** Top 3-4 artwork thumbnails (titles for now, URLs if available) */
  artworkHighlights: ArtworkHighlight[];
  /** "I explored N masterpieces at Museum with MuseStream" */
  tagline: string;
  /** Art personality badge */
  personalityBadge: {
    type: string;
    icon: string;
  };
  /** QR code target URL */
  deepLinkUrl: string;
  /** Visit stats */
  stats: {
    artworksExplored: number;
    minutesSpent: number;
    questionsAsked: number;
  };
}

export interface ArtworkHighlight {
  title: string;
  artist?: string;
  section: string;
  /** The most compelling narration line (if available) */
  narrationQuote?: string;
}

export interface ArtworkCardData {
  id: string;
  title: string;
  artist?: string;
  museumName: string;
  visitDate: string;
  narrationQuote: string;
  section: string;
  /** "Discovered with MuseStream" */
  watermark: string;
  deepLinkUrl: string;
}

export interface SharedPageData {
  id: string;
  type: "visit" | "artwork";
  museumName: string;
  visitDate: string;
  artworks: ArtworkHighlight[];
  stats: {
    artworksExplored: number;
    minutesSpent: number;
  };
  personality?: {
    type: string;
    icon: string;
    description: string;
  };
  ctaText: string;
  ctaUrl: string;
}

export type ShareTarget = "instagram" | "twitter" | "whatsapp" | "copy_link";

export interface ShareContent {
  text: string;
  url: string;
  /** Platform-specific share URL or intent */
  shareUrl: string;
}

// =============================================================================
// CARD GENERATION
// =============================================================================

export function generateVisitCard(
  visit: VisitSummaryData,
  profile: ArtJourneyProfile,
  baseUrl: string = "https://musestream.app",
): VisitCardData {
  const shareId = generateShareId(visit.visitId);
  const highlights = visit.highlights
    .slice(0, 4)
    .map(stopToHighlight);

  return {
    id: shareId,
    museumName: visit.museum.name,
    visitDate: formatDate(visit.date),
    artworkHighlights: highlights,
    tagline: `I explored ${visit.stopsVisited} masterpieces at ${visit.museum.name} with MuseStream`,
    personalityBadge: {
      type: profile.personality.type,
      icon: profile.personality.icon,
    },
    deepLinkUrl: `${baseUrl}/shared/${shareId}`,
    stats: {
      artworksExplored: visit.stopsVisited,
      minutesSpent: visit.totalDurationMin,
      questionsAsked: visit.questionsAsked,
    },
  };
}

export function generateArtworkCard(
  stop: SummarizedStop,
  museumName: string,
  visitDate: Date | string,
  narrationQuote?: string,
  baseUrl: string = "https://musestream.app",
): ArtworkCardData {
  const shareId = generateShareId(stop.id);

  return {
    id: shareId,
    title: stop.title,
    artist: stop.artist,
    museumName,
    visitDate: formatDate(visitDate),
    narrationQuote: narrationQuote || `A remarkable discovery at ${museumName}`,
    section: stop.section,
    watermark: "Discovered with MuseStream",
    deepLinkUrl: `${baseUrl}/shared/${shareId}`,
  };
}

export function generateSharedPageData(
  visit: VisitSummaryData,
  profile: ArtJourneyProfile,
  baseUrl: string = "https://musestream.app",
): SharedPageData {
  const shareId = generateShareId(visit.visitId);
  return {
    id: shareId,
    type: "visit",
    museumName: visit.museum.name,
    visitDate: formatDate(visit.date),
    artworks: visit.highlights.slice(0, 4).map(stopToHighlight),
    stats: {
      artworksExplored: visit.stopsVisited,
      minutesSpent: visit.totalDurationMin,
    },
    personality: {
      type: profile.personality.type,
      icon: profile.personality.icon,
      description: profile.personality.description,
    },
    ctaText: "Start your own art journey",
    ctaUrl: `${baseUrl}/start`,
  };
}

// =============================================================================
// SHARE TARGETS
// =============================================================================

export function buildShareContent(
  card: VisitCardData | ArtworkCardData,
  target: ShareTarget,
): ShareContent {
  const isArtwork = "narrationQuote" in card && "watermark" in card;
  const text = isArtwork
    ? `"${(card as ArtworkCardData).title}" at ${(card as ArtworkCardData).museumName} — ${(card as ArtworkCardData).narrationQuote}`
    : (card as VisitCardData).tagline;
  const url = card.deepLinkUrl;

  let shareUrl: string;

  switch (target) {
    case "twitter":
      shareUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}&url=${encodeURIComponent(url)}`;
      break;
    case "whatsapp":
      shareUrl = `https://wa.me/?text=${encodeURIComponent(`${text}\n${url}`)}`;
      break;
    case "instagram":
      shareUrl = url;
      break;
    case "copy_link":
    default:
      shareUrl = url;
      break;
  }

  return { text, url, shareUrl };
}

export function getAvailableShareTargets(): ShareTarget[] {
  const targets: ShareTarget[] = ["copy_link"];

  if (typeof navigator !== "undefined" && "share" in navigator) {
    targets.unshift("whatsapp");
    targets.unshift("twitter");
    targets.unshift("instagram");
  } else {
    targets.unshift("whatsapp");
    targets.unshift("twitter");
  }

  return targets;
}

// =============================================================================
// HELPERS
// =============================================================================

function generateShareId(seed: string): string {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    const chr = seed.charCodeAt(i);
    hash = ((hash << 5) - hash) + chr;
    hash |= 0;
  }
  const ts = Date.now().toString(36);
  return `${Math.abs(hash).toString(36)}-${ts}`;
}

function formatDate(date: Date | string): string {
  const d = date instanceof Date ? date : new Date(date);
  return d.toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}

function stopToHighlight(stop: SummarizedStop): ArtworkHighlight {
  return {
    title: stop.title,
    artist: stop.artist,
    section: stop.section,
    narrationQuote: stop.funFact,
  };
}
