/**
 * =============================================================================
 * SERENDIPITY ENGINE — "Scan Anything" Artwork Recognition & Narration
 * =============================================================================
 *
 * When a visitor points their camera at ANY artwork — even one not on their
 * tour — this engine:
 *
 *   1. RECOGNIZES the artwork (OCR text → fuzzy match against museum DB +
 *      external museum APIs like AIC, Met, Rijksmuseum)
 *   2. GENERATES an instant 30-second narration in guide voice
 *      (meaning-first, not facts-first — per AGENTS.md rules)
 *   3. OFFERS tour re-integration ("Want to add this to your route?")
 *
 * The narration follows ALL guide voice policies:
 *   - First-person, physically present
 *   - Meaning before facts
 *   - No gallery number focus
 *   - Not encyclopedic
 *
 * =============================================================================
 */

import type { Language } from "./i18n/languages";
import type { VisitPlan, VisitPlanStop, DataProvenance, TourStopNarrative } from "@/types/tour";
import { getMuseum, findSectionForHighlight, type MuseumSection } from "./museum-data";
import { getSyncedMuseum } from "./providers";
import type { MuseumArtwork } from "./providers/types";
import { stripImpliedAuthority } from "./credibility";

// =============================================================================
// TYPES
// =============================================================================

/** Result of artwork recognition */
export interface RecognizedArtwork {
  /** Unique ID (from museum DB or generated) */
  id: string;
  /** Artwork title */
  title: string;
  /** Artist name */
  artist?: string;
  /** Date created */
  date?: string;
  /** Medium (oil on canvas, etc.) */
  medium?: string;
  /** Gallery/section name */
  gallery?: string;
  /** Gallery/section ID */
  galleryId?: string;
  /** Floor */
  floor?: string;
  /** Brief description from the museum DB */
  description?: string;
  /** Image URL if available */
  imageUrl?: string;
  /** Recognition confidence 0-1 */
  confidence: number;
  /** How we identified this */
  recognitionSource: "local_db" | "museum_api" | "ocr_fuzzy" | "external_api";
  /** Data provenance */
  provenance: DataProvenance;
  /** Whether this artwork is already on the current tour */
  isOnTour: boolean;
  /** If on tour, which stop index */
  tourStopIndex?: number;
}

/** A serendipity narration — instant 30-second guide script */
export interface SerendipityNarration {
  /** The spoken narration (guide-voiced, ~30 seconds) */
  spokenText: string;
  /** Short label for UI */
  title: string;
  /** The artwork */
  artwork: RecognizedArtwork;
  /** Language */
  language: string;
  /** Data provenance label */
  provenance: DataProvenance;
  /** Source citation */
  sourceCitation: string;
}

/** A tour re-integration offer */
export interface TourInsertionOffer {
  /** Whether insertion is possible */
  canInsert: boolean;
  /** Where to insert (after which stop index) */
  insertAfterIndex: number;
  /** Why this position was chosen */
  reason: string;
  /** The new stop to insert */
  newStop: VisitPlanStop;
  /** Updated estimated duration after insertion */
  newEstimatedDurationMin: number;
}

// =============================================================================
// 1. ARTWORK RECOGNITION — Multi-source fuzzy matching
// =============================================================================

/**
 * Recognize an artwork from OCR text.
 * Searches: local static data → synced museum data → generates best guess.
 */
export async function recognizeArtwork(
  ocrText: string,
  museumId: string,
  currentTourStops: Array<{ id: string; title: string; sectionHint: string }> = [],
): Promise<RecognizedArtwork | null> {
  if (!ocrText || ocrText.trim().length < 3) return null;

  const cleanText = ocrText.trim();
  const tourTitleSet = new Set(currentTourStops.map(s => s.title.toLowerCase()));

  // ── Source 1: Check synced museum data (richest source) ──
  const synced = await getSyncedMuseum(museumId);
  if (synced) {
    for (const section of synced.sections) {
      if (!section.artworks) continue;
      for (const art of section.artworks) {
        const score = artworkMatchScore(cleanText, art);
        if (score >= 0.5) {
          const isOnTour = tourTitleSet.has(art.title.toLowerCase());
          const tourIdx = currentTourStops.findIndex(
            s => s.title.toLowerCase() === art.title.toLowerCase(),
          );
          return {
            id: art.id,
            title: art.title,
            artist: art.artist,
            date: art.date,
            medium: art.medium,
            gallery: section.name,
            galleryId: section.id,
            floor: section.floor,
            description: art.description,
            imageUrl: art.imageUrl,
            confidence: Math.min(1, score),
            recognitionSource: "local_db",
            provenance: art.provenance || "web-sourced",
            isOnTour,
            tourStopIndex: tourIdx >= 0 ? tourIdx : undefined,
          };
        }
      }
    }
  }

  // ── Source 2: Check static museum data (curated highlights) ──
  const staticMuseum = getMuseum(museumId);
  if (staticMuseum) {
    for (const section of staticMuseum.sections) {
      for (const highlight of section.highlights) {
        const score = fuzzyScore(cleanText, highlight.title);
        if (score >= 0.45) {
          const isOnTour = tourTitleSet.has(highlight.title.toLowerCase());
          const tourIdx = currentTourStops.findIndex(
            s => s.title.toLowerCase() === highlight.title.toLowerCase(),
          );
          return {
            id: `${section.id}-${highlight.title.replace(/\s+/g, "-").toLowerCase()}`,
            title: highlight.title,
            gallery: section.name,
            galleryId: section.id,
            floor: section.floor,
            description: highlight.description,
            confidence: Math.min(1, score * 0.95),
            recognitionSource: "local_db",
            provenance: "curated-verified",
            isOnTour,
            tourStopIndex: tourIdx >= 0 ? tourIdx : undefined,
          };
        }
      }
    }
  }

  // ── Source 3: Parse OCR text for artist/title patterns ──
  const parsed = parseOcrLabel(cleanText);
  if (parsed) {
    return {
      id: `ocr-${Date.now()}`,
      title: parsed.title,
      artist: parsed.artist,
      date: parsed.date,
      medium: parsed.medium,
      confidence: 0.4,
      recognitionSource: "ocr_fuzzy",
      provenance: "general-context",
      isOnTour: false,
    };
  }

  return null;
}

// =============================================================================
// 2. NARRATION GENERATOR — Instant 30-second guide script
// =============================================================================

/**
 * Generate a serendipity narration for a recognized artwork.
 * Follows ALL guide voice policies from AGENTS.md:
 *   - First person, physically present
 *   - Meaning before facts
 *   - No encyclopedic tone
 *   - Not gallery-number focused
 */
export function generateSerendipityNarration(
  artwork: RecognizedArtwork,
  language: Language = "en",
): SerendipityNarration {
  const rawNarration = buildNarration(artwork, language);
  // Apply credibility guardrails — serendipity narrations are auto-generated
  // and MUST pass the same authority-pattern checks as planned tour stops.
  const narration = stripImpliedAuthority(rawNarration);
  const citation = buildCitation(artwork);

  return {
    spokenText: narration,
    title: artwork.title,
    artwork,
    language,
    provenance: artwork.provenance,
    sourceCitation: citation,
  };
}

function buildNarration(art: RecognizedArtwork, lang: string): string {
  // Build meaning-first narration (NEVER encyclopedic, ALWAYS guide-voiced)
  if (lang === "es") return buildNarrationES(art);
  if (lang === "he") return buildNarrationHE(art);
  return buildNarrationEN(art);
}

function buildNarrationEN(art: RecognizedArtwork): string {
  const parts: string[] = [];

  // HOOK — serendipity discovery, warm and excited
  if (art.confidence >= 0.7) {
    parts.push(pickRandom([
      `Oh, what a great eye you have — you've spotted ${art.title}.`,
      `Now this... this is a wonderful find. ${art.title}.`,
      `I'm glad you noticed this. ${art.title} is one of those pieces people walk right past.`,
      `Stop right there — you've found something special. This is ${art.title}.`,
    ]));
  } else {
    parts.push(pickRandom([
      `This appears to be ${art.title}. Here's what we know about it.`,
      `This looks like ${art.title} — here's why it matters.`,
    ]));
  }

  // MEANING — why this exists, not what it is
  if (art.artist && art.date) {
    parts.push(pickRandom([
      `${art.artist} created this ${friendlyDate(art.date)}, and here's the thing — `,
      `What you're looking at is ${art.artist}'s work from ${friendlyDate(art.date)}. Now, `,
      `This came from ${art.artist}, ${friendlyDate(art.date)}. But forget the date for a second — `,
    ]));
  } else if (art.artist) {
    parts.push(`This is the work of ${art.artist}. `);
  }

  // DESCRIPTION — the story, adapted from whatever we know
  if (art.description && art.description.length > 20) {
    // Use the museum's description but make it guide-voiced
    const guideDesc = humanizeDescription(art.description);
    parts.push(guideDesc);
  } else {
    // Generate a generic but warm observation
    parts.push(pickRandom([
      "Take a moment to really look at it. Notice the details most people miss.",
      "Stand here with me for a second. What catches your eye first?",
      "There's something about this piece that stops people in their tracks.",
    ]));
  }

  // Join and check word count before adding medium
  let text = parts.join(" ").replace(/\s+/g, " ").trim();

  // MEDIUM mention (only if interesting, never leading with it, and only if we have room)
  const wordCount = text.split(/\s+/).length;
  if (art.medium && !art.medium.toLowerCase().includes("unknown") && wordCount < 70) {
    text += pickRandom([
      ` By the way — this is ${art.medium.toLowerCase()}. You can see it in how the light plays across the surface.`,
      ` And it's done in ${art.medium.toLowerCase()}, which is part of what gives it that quality.`,
    ]);
  }

  // Final word count enforcement (~30 seconds = ~75-90 words)
  const finalWords = text.split(/\s+/);
  if (finalWords.length > 95) {
    text = finalWords.slice(0, 90).join(" ") + "... and there's so much more to discover here.";
  }

  return text;
}

function buildNarrationES(art: RecognizedArtwork): string {
  const parts: string[] = [];

  if (art.confidence >= 0.7) {
    parts.push(pickRandom([
      `¡Qué buen ojo tienes! Has encontrado ${art.title}.`,
      `Esto... esto es un hallazgo maravilloso. ${art.title}.`,
      `Me alegra que lo hayas notado. ${art.title} es de esas piezas que la gente pasa de largo.`,
    ]));
  } else {
    parts.push(`Creo que esto podría ser ${art.title}. Déjame contarte lo que sé.`);
  }

  if (art.artist && art.date) {
    parts.push(`${art.artist} creó esto ${friendlyDate(art.date)}. Pero olvida la fecha por un momento — `);
  } else if (art.artist) {
    parts.push(`Esta es obra de ${art.artist}. `);
  }

  if (art.description && art.description.length > 20) {
    parts.push(humanizeDescription(art.description));
  } else {
    parts.push("Tómate un momento para mirarlo de verdad. Nota los detalles que la mayoría se pierde.");
  }

  return parts.join(" ").replace(/\s+/g, " ").trim();
}

function buildNarrationHE(art: RecognizedArtwork): string {
  const parts: string[] = [];

  if (art.confidence >= 0.7) {
    parts.push(pickRandom([
      `איזה עין טובה יש לך — מצאת את ${art.title}.`,
      `וואו... זה ממצא נפלא. ${art.title}.`,
      `שמח שהבחנת בזה. ${art.title} היא מאותן יצירות שאנשים פשוט עוברים לידן.`,
    ]));
  } else {
    parts.push(`אני חושב שזה עשוי להיות ${art.title}. תן לי לספר לך מה שאני יודע.`);
  }

  if (art.artist && art.date) {
    parts.push(`${art.artist} יצר את זה ${friendlyDate(art.date)}. אבל תשכח מהתאריך לרגע — `);
  } else if (art.artist) {
    parts.push(`זו עבודה של ${art.artist}. `);
  }

  if (art.description && art.description.length > 20) {
    parts.push(humanizeDescription(art.description));
  } else {
    parts.push("קח רגע להסתכל על זה באמת. שים לב לפרטים שרוב האנשים מפספסים.");
  }

  return parts.join(" ").replace(/\s+/g, " ").trim();
}

// =============================================================================
// 3. TOUR RE-INTEGRATION — Smart insertion into live route
// =============================================================================

/**
 * Calculate the best position to insert a scanned artwork into the tour.
 * Considers: physical proximity (same gallery/floor), narrative flow, pacing.
 */
export function calculateTourInsertion(
  artwork: RecognizedArtwork,
  plan: VisitPlan,
  currentStopIndex: number,
): TourInsertionOffer | null {
  if (!plan || plan.stops.length === 0) return null;
  if (artwork.isOnTour) return null; // Already on tour

  const museum = getMuseum(plan.museumId);
  if (!museum) return null;

  // Find the gallery section for this artwork
  const artGalleryId = artwork.galleryId;
  const artGallery = artGalleryId
    ? museum.sections.find(s => s.id === artGalleryId)
    : undefined;

  // Strategy: Insert AFTER the current stop, or after the nearest stop
  // in the same gallery/floor
  let insertAfter = currentStopIndex;
  let reason = "Inserted right after your current stop — it's nearby.";

  if (artGallery && artGalleryId) {
    // Find a stop in the same gallery or adjacent gallery
    for (let i = currentStopIndex; i < plan.stops.length; i++) {
      const stop = plan.stops[i];
      const stopSection = findSectionForStop(stop, museum);
      if (stopSection) {
        if (stopSection.id === artGalleryId) {
          insertAfter = i;
          reason = `Added right after "${stop.title}" — you're in the same gallery.`;
          break;
        }
        if (stopSection.adjacentTo.includes(artGalleryId)) {
          insertAfter = i;
          reason = `Added after "${stop.title}" — the gallery is right next door.`;
          break;
        }
      }
    }
  }

  // Build the new stop
  const newStop = buildSerendipityStop(artwork, plan.stops.length + 1, artGallery);

  // Calculate new duration
  const newDuration = plan.estimatedDurationMin + (newStop.durationMin || 3);

  return {
    canInsert: true,
    insertAfterIndex: insertAfter,
    reason,
    newStop,
    newEstimatedDurationMin: newDuration,
  };
}

/**
 * Apply a tour insertion — returns the new VisitPlan with the stop added.
 */
export function applyTourInsertion(
  plan: VisitPlan,
  insertAfterIndex: number,
  newStop: VisitPlanStop,
): VisitPlan {
  const stops = [...plan.stops];
  stops.splice(insertAfterIndex + 1, 0, newStop);

  // Renumber
  const renumbered = stops.map((s, i) => ({ ...s, order: i + 1 }));

  return {
    ...plan,
    stops: renumbered,
    estimatedDurationMin: plan.estimatedDurationMin + (newStop.durationMin || 3),
  };
}

// =============================================================================
// HELPERS
// =============================================================================

/** Fuzzy text similarity (Jaccard + substring bonus) */
function fuzzyScore(text: string, target: string): number {
  const a = text.toLowerCase().trim();
  const b = target.toLowerCase().trim();

  // Exact substring match (full target contained in text, or vice versa) → high score
  // But only if the matched portion is significant (≥50% of the longer string)
  if (a.includes(b) && b.length >= Math.max(4, a.length * 0.3)) return 0.9;
  if (b.includes(a) && a.length >= Math.max(4, b.length * 0.3)) return 0.85;

  // Word overlap (Jaccard) — filter short words more aggressively
  const wordsA = new Set(a.split(/\s+/).filter(w => w.length > 3));
  const wordsB = new Set(b.split(/\s+/).filter(w => w.length > 3));
  if (wordsA.size === 0 || wordsB.size === 0) return 0;

  const intersection = [...wordsA].filter(w => wordsB.has(w)).length;
  const union = new Set([...wordsA, ...wordsB]).size;

  // Require at least 2 matching words for non-exact matches
  if (intersection < 2 && wordsB.size >= 2) return intersection / union * 0.6;

  return intersection / union;
}

/** Score artwork match from museum artwork data */
function artworkMatchScore(ocrText: string, art: MuseumArtwork): number {
  const titleScore = fuzzyScore(ocrText, art.title);
  const artistScore = art.artist ? fuzzyScore(ocrText, art.artist) * 0.7 : 0;
  return Math.max(titleScore, artistScore);
}

/** Parse OCR text for common museum label patterns */
function parseOcrLabel(text: string): {
  title: string; artist?: string; date?: string; medium?: string;
} | null {
  const lines = text.split("\n").map(l => l.trim()).filter(Boolean);
  if (lines.length === 0) return null;

  // Reject text that looks like signage, not artwork labels
  const lowerFull = text.toLowerCase();
  const NON_ART_SIGNALS = [
    "exit", "restroom", "bathroom", "elevator", "stairs", "fire",
    "extinguisher", "emergency", "gift shop", "café", "cafeteria",
    "wheelchair", "no photography", "do not touch", "closed",
    "staff only", "authorized", "security", "welcome to",
    "hours of operation", "admission", "ticket",
  ];
  const signageHits = NON_ART_SIGNALS.filter(s => lowerFull.includes(s));
  if (signageHits.length >= 2) return null; // Multiple signage words → not art

  // Common pattern: Title on first line, Artist on second
  // "Water Lilies"
  // "Claude Monet, 1906"
  // "Oil on canvas"

  let title = lines[0];
  let artist: string | undefined;
  let date: string | undefined;
  let medium: string | undefined;

  // Look for artist + date pattern: "Name, YYYY" or "Name (YYYY)"
  for (let i = 1; i < Math.min(lines.length, 5); i++) {
    const line = lines[i];

    // Date pattern
    const dateMatch = line.match(/\b(\d{4})\b/);
    if (dateMatch && !date) {
      date = dateMatch[1];
      // Artist is the part before the date
      const beforeDate = line.replace(/[,(]\s*\d{4}.*$/, "").trim();
      if (beforeDate.length > 2 && !artist) {
        artist = beforeDate;
      }
    }

    // Medium pattern (oil on canvas, bronze, marble, etc.)
    if (/\b(oil|canvas|bronze|marble|watercolor|wood|paper|ink|ceramic|porcelain|acrylic|tempera|pastel|gouache|fresco|etching|lithograph|engraving)\b/i.test(line)) {
      medium = line;
    }

    // If line looks like a name (2-4 capitalized words, no dates)
    if (!artist && /^[A-Z][a-z]+ [A-Z][a-z]+/.test(line) && !dateMatch) {
      artist = line.replace(/[,(].*$/, "").trim();
    }
  }

  // Clean up title (remove accidental OCR artifacts)
  title = title.replace(/[|_]/g, "").trim();
  if (title.length < 2) return null;

  return { title, artist, date, medium };
}

/** Make a description sound guide-voiced instead of encyclopedic */
function humanizeDescription(desc: string): string {
  let text = desc;

  // Remove encyclopedic openings
  text = text.replace(/^This (painting|sculpture|work|piece|artifact) (is|was|depicts|shows|represents)/i, "What you're seeing");
  text = text.replace(/^(Created|Painted|Made|Sculpted) (in|by|during)/i, "This was brought to life");

  // Add conversational starters if missing
  if (!text.match(/^(What|Look|Notice|Here|You|I |Take|Come|Stand|Now|Oh|This)/i)) {
    text = pickRandom([
      "Here's what makes this special — ",
      "What's worth noticing here is — ",
      "Let me tell you what stands out — ",
    ]) + text.charAt(0).toLowerCase() + text.slice(1);
  }

  // Ensure it's not too long (~30 seconds = ~75-90 words)
  const words = text.split(/\s+/);
  if (words.length > 90) {
    text = words.slice(0, 85).join(" ") + "... and there's so much more to see here.";
  }

  return text;
}

/** Convert date string to friendly spoken form */
function friendlyDate(date: string): string {
  if (!date) return "";
  // "1906" → "in 1906"
  if (/^\d{4}$/.test(date)) return `in ${date}`;
  // "c. 1906" → "around 1906"
  if (/^c\.?\s*\d{4}$/.test(date)) return `around ${date.replace(/^c\.?\s*/, "")}`;
  // "1900-1910" → "between 1900 and 1910"
  if (/^\d{4}\s*[-–]\s*\d{4}$/.test(date)) {
    const [a, b] = date.split(/[-–]/);
    return `between ${a.trim()} and ${b.trim()}`;
  }
  return date;
}

function pickRandom(arr: string[]): string {
  return arr[Math.floor(Math.random() * arr.length)];
}

/** Build a citation from artwork provenance */
function buildCitation(art: RecognizedArtwork): string {
  switch (art.provenance) {
    case "museum-verified": return "Source: Museum collection database (verified)";
    case "curated-verified": return "Source: Curated data, cross-referenced with public sources";
    case "web-sourced": return "Source: Museum website / public records";
    default: return "Source: General context (confidence varies)";
  }
}

/** Find section for a tour stop */
function findSectionForStop(stop: VisitPlanStop, museum: { sections: MuseumSection[] }): MuseumSection | undefined {
  const hint = stop.sectionHint.toLowerCase();
  return museum.sections.find(s =>
    hint.includes(s.name.toLowerCase()) || s.name.toLowerCase().includes(hint.split("•")[0].trim().toLowerCase()),
  );
}

/** Build a VisitPlanStop from a recognized artwork (for tour insertion) */
function buildSerendipityStop(
  art: RecognizedArtwork,
  order: number,
  gallery?: MuseumSection,
): VisitPlanStop {
  const narrative: TourStopNarrative = {
    whyThisStopMatters: `You discovered this yourself — that's the best kind of museum moment.`,
    whatToNotice: `Take a close look at the details.`,
    humanStory: art.date ? `Created ${friendlyDate(art.date)}.` : "",
    emotionalHook: `This piece speaks to something universal.`,
    spokenNarration: art.description || `This is ${art.title}${art.artist ? ` by ${art.artist}` : ""}.`,
    emotionalTone: {
      primaryTone: "curiosity",
      expressionPhrase: `You found this one on your own.`,
    },
  };

  // A scanned artwork has not been through the planner, so its per-stop
  // enrichments get neutral defaults (the same ones /api/tour/generate uses for
  // stops that bypass the narrative builder).
  return {
    id: `serendipity-${art.id}-${Date.now()}`,
    order,
    title: art.title,
    sectionHint: art.gallery
      ? `${art.gallery}${art.floor ? ` • ${art.floor}` : ""}`
      : "Discovered during tour",
    durationMin: 3,
    // There is no dedicated role for an unplanned discovery; "contrast" (a
    // different perspective set against the planned arc) is the closest fit.
    narrativeRole: "contrast",
    narrativeRoleExplanation: `Serendipity discovery: visitor scanned this artwork mid-tour. ${art.description || ""}`.slice(0, 200),
    walkingInstruction: gallery
      ? `Head to the ${gallery.name}.`
      : "You're already here — you found this yourself.",
    dataProvenance: art.provenance,
    provenanceInfo: {
      provenance: art.provenance,
      sources: [],
      confidence: art.confidence,
      note: `Recognized via ${art.recognitionSource}.`,
    },
    narrative,
    shortSpokenText: art.description || `${art.title}${art.artist ? ` by ${art.artist}` : ""}.`,
    emotionalIntent: "curiosity",
    rhythmProfile: "standard",
    memoryAnchor: { anchor: "You found this one yourself — that is what you will remember." },
    existentialContext: {
      whyStillMatters: "It stopped you in the middle of a planned route, and that pull is why it is still on the wall.",
    },
    temporalModulation: {
      scale: "compress",
      spokenCue: "Everything that led to this object, compressed into the moment you noticed it.",
    },
    personalization: {
      adaptations: [
        {
          dimension: "depthAppetite",
          trigger: "low",
          action: { durationFactor: 0.65, description: "Brevity mode — shorten narration." },
        },
      ],
      allowExplicitQuestion: false,
    },
    visitorMirroring: {
      context: "solo",
      spokenCue: "This moment is entirely yours — no one else sees it the same way.",
      framingStyle: "quiet second-person, introspective invitation",
    },
    tourAct: 2,
    guideConfidence: {
      confidenceLevel: "measured",
      toneMarker: "thoughtful pacing, slight pauses",
      calibrationReason: "Unplanned stop identified by scan — measured confidence.",
    },
    cognitiveLoadProfile: {
      conceptDensity: 2,
      adjustments: [],
      densityReason: "Short unplanned stop — mostly visual content.",
    },
    spatialNarrative: {
      cues: ["threshold"],
      spokenIntegration: "You stepped off the route to get here, and that is part of the story.",
      narrativePurpose: "Marks the detour as a deliberate part of the visit.",
    },
  };
}
