/**
 * =============================================================================
 * CREATOR MODE ENGINE — TikTok/Instagram/Reels content tools
 * =============================================================================
 *
 * Four systems:
 *
 *   1. PHOTO GUIDANCE       — Best angles, lighting tips, composition notes
 *   2. CAPTION FACTORY      — Bite-sized surprising facts optimized for socials
 *   3. AUDIO CLIP BUILDER   — 15-second voiceover-ready narration per artwork
 *   4. SOCIAL EXPORT        — One-tap formatted post with image + fact + attribution
 *
 * All outputs include MuseStream + museum attribution per AGENTS.md rules.
 *
 * Builds on existing:
 *   - VisitPlanStop (narrative, hiddenDetailMoment, guideAside, sensoryCue)
 *   - SavedMoment / MomentContent from sharing/types.ts
 *   - TourStopNarrative (humanStory, emotionalHook, whatToNotice)
 *
 * =============================================================================
 */

import type { VisitPlanStop } from "@/types/tour";

// =============================================================================
// 1. PHOTO GUIDANCE
// =============================================================================

export type LightingDirection = "north" | "south" | "east" | "west" | "overhead" | "ambient" | "spotlight";
export type PhotoAngle = "straight_on" | "low_angle" | "high_angle" | "45_left" | "45_right" | "profile" | "detail_macro" | "wide_context";
export type BestTimeOfDay = "morning" | "midday" | "afternoon" | "golden_hour" | "evening";

export interface PhotoGuidance {
  stopId: string;
  stopTitle: string;
  /** Best angle to photograph from (clock position) */
  bestAngle: PhotoAngle;
  /** Clock position description (e.g., "from 2 o'clock") */
  clockPosition: string;
  /** Human-readable angle tip */
  angleTip: string;
  /** Lighting conditions at this spot */
  lighting: {
    direction: LightingDirection;
    quality: "natural" | "mixed" | "artificial" | "dramatic";
    tip: string;
  };
  /** Composition suggestion */
  composition: {
    style: "rule_of_thirds" | "centered" | "leading_lines" | "frame_within_frame" | "symmetry" | "negative_space";
    tip: string;
  };
  /** Selfie-friendly? */
  selfieSpot: boolean;
  selfieTip: string | null;
  /** Crowd avoidance tip */
  crowdTip: string;
  /** Best time of day for this shot */
  bestTime: BestTimeOfDay;
  /** Video-specific tip (for Reels/TikTok) */
  videoTip: string;
  /** Specific detail worth a close-up */
  detailShot: string | null;
}

/**
 * Artwork type categories for photo guidance heuristics.
 */
type ArtworkType = "painting" | "sculpture" | "installation" | "photograph" | "textile" | "artifact" | "mixed_media";

/**
 * Infer artwork type from stop data.
 */
function inferArtworkType(stop: VisitPlanStop): ArtworkType {
  const title = (stop.title || "").toLowerCase();
  const section = (stop.sectionHint || "").toLowerCase();
  if (section.includes("sculpture") || title.includes("statue") || title.includes("bust")) return "sculpture";
  if (section.includes("photo") || title.includes("photograph")) return "photograph";
  if (section.includes("textile") || title.includes("tapestry") || title.includes("quilt")) return "textile";
  if (section.includes("install") || title.includes("installation")) return "installation";
  if (section.includes("artifact") || section.includes("egyptian") || section.includes("ancient")) return "artifact";
  return "painting";
}

/**
 * Generate photo guidance for a tour stop.
 */
export function generatePhotoGuidance(stop: VisitPlanStop): PhotoGuidance {
  const type = inferArtworkType(stop);
  const sensoryCue = stop.sensoryCue;

  // Type-specific angle recommendations
  const angles: Record<ArtworkType, { angle: PhotoAngle; clock: string; tip: string }> = {
    painting: {
      angle: "straight_on",
      clock: "from directly in front, slightly to the right",
      tip: "Stand back 6-8 feet for the full frame. Step to the right to avoid reflections from overhead lights.",
    },
    sculpture: {
      angle: "45_left",
      clock: "from 10 o'clock, slightly below eye level",
      tip: "Circle the piece — the artist intended multiple viewing angles. The 10 o'clock position often catches dramatic shadow on the face.",
    },
    installation: {
      angle: "wide_context",
      clock: "from the entrance, capturing the full room",
      tip: "Step back to get the full installation in context. Your body in the frame shows scale — have someone shoot you walking through it.",
    },
    photograph: {
      angle: "straight_on",
      clock: "from dead center, eye level",
      tip: "Match the photographer's perspective. Shoot your photo at the exact height of the center of the print.",
    },
    textile: {
      angle: "detail_macro",
      clock: "from 2 o'clock, angled to catch the weave texture",
      tip: "Get close — the texture tells the story. Afternoon light from the side will reveal the individual thread patterns.",
    },
    artifact: {
      angle: "low_angle",
      clock: "from below, looking up at a 30-degree angle",
      tip: "Shoot from below to give ancient objects the drama they deserve. The low angle adds weight and presence.",
    },
    mixed_media: {
      angle: "45_right",
      clock: "from 2 o'clock",
      tip: "Multiple materials catch light differently. Move around to find where the textures contrast most.",
    },
  };

  // Lighting by artwork type
  const lightingMap: Record<ArtworkType, PhotoGuidance["lighting"]> = {
    painting: {
      direction: "overhead",
      quality: "mixed",
      tip: "Turn off your flash — always. Wait for other visitors' phone screens to go dark, then shoot. Museum lighting is designed for this piece.",
    },
    sculpture: {
      direction: "spotlight",
      quality: "dramatic",
      tip: "The spotlight creates natural chiaroscuro. Position yourself so the shadow falls behind the piece, not across it.",
    },
    installation: {
      direction: "ambient",
      quality: "mixed",
      tip: "Let the installation's own lighting do the work. Your phone camera will adjust — give it 2 seconds to settle.",
    },
    photograph: {
      direction: "overhead",
      quality: "artificial",
      tip: "Avoid shooting at an angle — you'll get glass glare. Stand square and use your phone's anti-reflective mode if available.",
    },
    textile: {
      direction: "east",
      quality: "natural",
      tip: "Sidelight reveals texture. If there's a window, position yourself so the light rakes across the surface.",
    },
    artifact: {
      direction: "spotlight",
      quality: "dramatic",
      tip: "Artifacts in cases have specific lighting angles. Move your phone slowly to find the spot with no reflection.",
    },
    mixed_media: {
      direction: "ambient",
      quality: "mixed",
      tip: "Mixed media pieces often have their own display lighting. Shoot from slightly off-center to avoid your own reflection.",
    },
  };

  // Composition by type
  const compositionMap: Record<ArtworkType, PhotoGuidance["composition"]> = {
    painting: { style: "centered", tip: "Frame the painting with a thin border of wall visible — it anchors the image on social." },
    sculpture: { style: "rule_of_thirds", tip: "Place the sculpture's face on a third-line intersection. Leave negative space in the direction it's 'looking'." },
    installation: { style: "leading_lines", tip: "Use the room's geometry (floor tiles, ceiling beams) as leading lines into the installation." },
    photograph: { style: "centered", tip: "A photo of a photo: meta. Include the frame and a sliver of wall for context." },
    textile: { style: "frame_within_frame", tip: "Shoot through a doorway or between columns if possible — it adds depth to flat work." },
    artifact: { style: "negative_space", tip: "Isolate the artifact against a clean background. A tight crop with dark surroundings is timeless." },
    mixed_media: { style: "rule_of_thirds", tip: "Find the most visually striking element and place it off-center." },
  };

  const a = angles[type];
  const l = lightingMap[type];
  const c = compositionMap[type];

  // Selfie determination
  const selfieSpot = type === "sculpture" || type === "installation";
  const selfieTip = selfieSpot
    ? type === "sculpture"
      ? "Stand beside the sculpture mirroring its pose — this always goes viral."
      : "Walk slowly through the installation while someone records from the entrance. 5 seconds, no talking."
    : null;

  // Detail shot from hidden detail moment
  const detailShot = stop.hiddenDetailMoment
    ? `Close-up: ${stop.hiddenDetailMoment.detail}. ${stop.hiddenDetailMoment.whyOverlooked}`
    : null;

  // Video tip
  const videoTips: Record<ArtworkType, string> = {
    painting: "Slow zoom from the full painting to one striking detail. 3 seconds out, 3 seconds in. Let the music do the rest.",
    sculpture: "Walk a slow half-circle around the piece (5 seconds). The changing perspective is hypnotic on camera.",
    installation: "Film yourself entering the space for the first time. That genuine reaction is the content.",
    photograph: "Pan slowly across the photograph, pausing on the most striking detail. Let your audience 'discover' it.",
    textile: "Macro zoom into the weave pattern, then pull back to reveal the full piece. The scale shift is the hook.",
    artifact: "Start tight on a single detail (an eye, a hand, an inscription) — then reveal the whole object. Ancient meets modern.",
    mixed_media: "Film the piece from multiple angles in a single continuous shot — a 360 walk creates engagement.",
  };

  return {
    stopId: stop.id,
    stopTitle: stop.title,
    bestAngle: a.angle,
    clockPosition: a.clock,
    angleTip: a.tip,
    lighting: l,
    composition: c,
    selfieSpot,
    selfieTip,
    crowdTip: "Visit this spot in the first or last 30 minutes of museum hours for the fewest people in your shot.",
    bestTime: type === "painting" || type === "photograph" ? "morning" : "golden_hour",
    videoTip: videoTips[type],
    detailShot,
  };
}

// =============================================================================
// 2. CAPTION FACTORY — Bite-sized surprising facts
// =============================================================================

export interface CaptionFact {
  /** The headline fact — punchy, surprising, max ~20 words */
  headline: string;
  /** Slightly longer version with context (~40 words) */
  extended: string;
  /** Hashtag suggestions */
  hashtags: string[];
  /** Emoji that fits */
  emoji: string;
  /** Source for the claim */
  source: string;
  /** Confidence level */
  confidence: "high" | "medium" | "low";
}

export interface CaptionPack {
  stopId: string;
  stopTitle: string;
  /** Primary caption fact */
  primary: CaptionFact;
  /** Alternative facts (2-3 options) */
  alternatives: CaptionFact[];
  /** Ready-to-paste Instagram caption */
  instagramCaption: string;
  /** Ready-to-paste TikTok caption (shorter) */
  tiktokCaption: string;
  /** Twitter/X ready (under 280 chars) */
  twitterCaption: string;
}

/**
 * Generate a caption pack for a tour stop.
 * Extracts the most surprising, shareable facts from the stop's narrative data.
 */
export function generateCaptionPack(
  stop: VisitPlanStop,
  museumName: string,
): CaptionPack {
  const facts: CaptionFact[] = [];

  // Extract from hidden detail moment
  if (stop.hiddenDetailMoment) {
    facts.push({
      headline: `Most people walk right past this: ${stop.hiddenDetailMoment.detail}`,
      extended: `${stop.hiddenDetailMoment.detail}. ${stop.hiddenDetailMoment.whyItMatters}`,
      hashtags: ["#HiddenDetail", "#MuseumSecrets", "#LookCloser"],
      emoji: "\u{1F50D}",
      source: museumName,
      confidence: "high",
    });
  }

  // Extract from guide aside (surprising fact)
  if (stop.guideAside) {
    facts.push({
      headline: stop.guideAside.spokenText.split(".")[0] + ".",
      extended: stop.guideAside.spokenText,
      hashtags: ["#ArtFact", "#DidYouKnow", "#MuseumTour"],
      emoji: "\u{1F4A1}",
      source: museumName,
      confidence: "high",
    });
  }

  // Extract from curiosity setup
  if (stop.curiositySetup) {
    facts.push({
      headline: stop.curiositySetup.hook,
      extended: `${stop.curiositySetup.hook} ${stop.curiositySetup.payoffText || "The answer might surprise you..."}`,
      hashtags: ["#ArtMystery", "#Museum", "#WhatDoYouThink"],
      emoji: "\u2753",
      source: museumName,
      confidence: "medium",
    });
  }

  // Extract from narrative emotional hook
  if (stop.narrative?.emotionalHook) {
    facts.push({
      headline: truncateToWords(stop.narrative.emotionalHook, 18),
      extended: stop.narrative.emotionalHook,
      hashtags: ["#ArtIsEmotion", "#Museum", "#FeelSomething"],
      emoji: "\u2764\uFE0F",
      source: museumName,
      confidence: "high",
    });
  }

  // Extract from narrative human story
  if (stop.narrative?.humanStory) {
    facts.push({
      headline: truncateToWords(stop.narrative.humanStory, 18),
      extended: stop.narrative.humanStory,
      hashtags: ["#ArtHistory", "#BehindTheArt", "#TrueStory"],
      emoji: "\u{1F4D6}",
      source: museumName,
      confidence: "high",
    });
  }

  // Ensure at least one fact
  if (facts.length === 0) {
    facts.push({
      headline: `"${stop.title}" — one of those pieces that stops you mid-step.`,
      extended: `Standing in front of "${stop.title}" at ${museumName}. Some art doesn't need an explanation — it just hits different.`,
      hashtags: ["#Museum", "#ArtLovers", "#CultureTrip"],
      emoji: "\u2728",
      source: museumName,
      confidence: "medium",
    });
  }

  const primary = facts[0];
  const alternatives = facts.slice(1);

  // Build platform-specific captions
  const instagramCaption = [
    `${primary.emoji} ${primary.extended}`,
    "",
    `\u{1F3DB}\uFE0F ${museumName}`,
    `\u{1F3A8} "${stop.title}"`,
    "",
    `${primary.hashtags.join(" ")} #MuseStream`,
    "",
    `\u{1F50A} Audio guide by @MuseStream`,
  ].join("\n");

  const tiktokCaption = [
    `${primary.emoji} ${primary.headline}`,
    `#${museumName.replace(/\s+/g, "")} ${primary.hashtags.slice(0, 3).join(" ")} #MuseStream`,
  ].join(" ");

  const twitterCaption = truncateToChars(
    `${primary.emoji} ${primary.headline} — "${stop.title}" at ${museumName} (via @MuseStream)`,
    280,
  );

  return {
    stopId: stop.id,
    stopTitle: stop.title,
    primary,
    alternatives,
    instagramCaption,
    tiktokCaption,
    twitterCaption,
  };
}

function truncateToWords(text: string, maxWords: number): string {
  const words = text.split(/\s+/);
  if (words.length <= maxWords) return text;
  return words.slice(0, maxWords).join(" ") + "...";
}

function truncateToChars(text: string, maxChars: number): string {
  if (text.length <= maxChars) return text;
  return text.slice(0, maxChars - 3) + "...";
}

// =============================================================================
// 3. AUDIO CLIP BUILDER — 15-second voiceover narration
// =============================================================================

export interface AudioClipScript {
  stopId: string;
  stopTitle: string;
  /** The 15-second script (40-55 words, spoken at natural pace) */
  script: string;
  /** Word count */
  wordCount: number;
  /** Estimated duration in seconds */
  estimatedSeconds: number;
  /** Whether this script ends with a hook (question or cliffhanger) */
  endsWithHook: boolean;
  /** MuseStream watermark text (spoken at the end) */
  watermark: string;
  /** Source attribution */
  attribution: string;
}

/**
 * Generate a 15-second voiceover script for a tour stop.
 * Optimized for TikTok/Reels — punchy, surprising, ends with a hook.
 */
export function generateAudioClipScript(
  stop: VisitPlanStop,
  museumName: string,
): AudioClipScript {
  // Strategy: open with the most surprising element, end with a hook

  const parts: string[] = [];
  let endsWithHook = false;

  // Opening hook — use the most surprising element
  if (stop.hiddenDetailMoment) {
    parts.push(`Most people walk right past this... but look closer.`);
    parts.push(truncateToWords(stop.hiddenDetailMoment.detail, 12) + ".");
  } else if (stop.guideAside) {
    parts.push(truncateToWords(stop.guideAside.spokenText, 15) + ".");
  } else if (stop.narrative?.emotionalHook) {
    parts.push(truncateToWords(stop.narrative.emotionalHook, 15) + ".");
  } else {
    parts.push(`This is "${stop.title}."  And it's not what you think.`);
  }

  // Middle — one compelling detail
  if (stop.narrative?.humanStory && parts.join(" ").split(/\s+/).length < 30) {
    parts.push(truncateToWords(stop.narrative.humanStory, 15) + ".");
  }

  // Ending hook — question or cliffhanger
  if (stop.curiositySetup && parts.join(" ").split(/\s+/).length < 40) {
    parts.push(stop.curiositySetup.hook);
    endsWithHook = true;
  } else {
    parts.push("But here's the part nobody talks about...");
    endsWithHook = true;
  }

  // Trim to ~45 words
  let script = parts.join(" ");
  const words = script.split(/\s+/);
  if (words.length > 50) {
    script = words.slice(0, 48).join(" ") + "...";
  }

  const wordCount = script.split(/\s+/).length;
  // Spoken pace for Reels: ~3 words/second
  const estimatedSeconds = Math.round(wordCount / 3);

  return {
    stopId: stop.id,
    stopTitle: stop.title,
    script,
    wordCount,
    estimatedSeconds: Math.min(estimatedSeconds, 15),
    endsWithHook,
    watermark: "Audio by MuseStream",
    attribution: `${museumName} \u00B7 "${stop.title}" \u00B7 MuseStream`,
  };
}

// =============================================================================
// 4. SOCIAL EXPORT — One-tap formatted post
// =============================================================================

export type SocialPlatform = "instagram" | "tiktok" | "twitter" | "threads" | "generic";

export interface SocialExportCard {
  stopId: string;
  stopTitle: string;
  platform: SocialPlatform;
  /** Formatted caption text ready to paste */
  caption: string;
  /** Alt text for accessibility */
  altText: string;
  /** Attribution line */
  attribution: string;
  /** Hashtag string */
  hashtags: string;
  /** Suggested image description for the post */
  imageDescription: string;
  /** Whether the museum allows photography (affects guidance) */
  photographyAllowed: boolean;
  /** Legal note */
  legalNote: string;
}

/**
 * Museum photography policies.
 */
const MUSEUM_PHOTO_POLICIES: Record<string, { allowed: boolean; flash: boolean; tripod: boolean; commercial: boolean; note: string }> = {
  met: { allowed: true, flash: false, tripod: false, commercial: false, note: "Personal photography allowed. No flash, no tripods. Commercial use requires permit." },
  aic: { allowed: true, flash: false, tripod: false, commercial: false, note: "Photography allowed in permanent collection. No flash. Check temporary exhibition policies." },
  rijksmuseum: { allowed: true, flash: false, tripod: false, commercial: false, note: "Photography encouraged. No flash. Selfie sticks prohibited." },
  louvre: { allowed: true, flash: false, tripod: false, commercial: false, note: "Photography allowed in permanent galleries. No flash. Some temporary exhibitions prohibit photography." },
  smithsonian: { allowed: true, flash: false, tripod: false, commercial: false, note: "Photography allowed. No flash in galleries. Images for personal use only." },
};

/**
 * Generate a social export card for a specific platform.
 */
export function generateSocialExport(
  stop: VisitPlanStop,
  museumId: string,
  museumName: string,
  platform: SocialPlatform,
  captionPack?: CaptionPack,
): SocialExportCard {
  const pack = captionPack || generateCaptionPack(stop, museumName);
  const policy = MUSEUM_PHOTO_POLICIES[museumId] || { allowed: true, flash: false, tripod: false, commercial: false, note: "Check museum photography policy." };

  let caption: string;
  switch (platform) {
    case "instagram":
      caption = pack.instagramCaption;
      break;
    case "tiktok":
      caption = pack.tiktokCaption;
      break;
    case "twitter":
    case "threads":
      caption = pack.twitterCaption;
      break;
    default:
      caption = `${pack.primary.emoji} ${pack.primary.extended}\n\n\u{1F3DB}\uFE0F ${museumName} \u00B7 "${stop.title}"\n\u{1F50A} MuseStream`;
  }

  const hashtags = [...pack.primary.hashtags, "#MuseStream", `#${museumName.replace(/\s+/g, "")}`].join(" ");

  return {
    stopId: stop.id,
    stopTitle: stop.title,
    platform,
    caption,
    altText: `"${stop.title}" at ${museumName}. ${pack.primary.headline}`,
    attribution: `${museumName} \u00B7 Audio by MuseStream`,
    hashtags,
    imageDescription: `Photo of "${stop.title}" at ${museumName}.`,
    photographyAllowed: policy.allowed,
    legalNote: policy.note,
  };
}

// =============================================================================
// 5. CREATOR SESSION — Full per-stop content package
// =============================================================================

export interface CreatorStopPackage {
  stopId: string;
  stopTitle: string;
  photo: PhotoGuidance;
  captions: CaptionPack;
  audioClip: AudioClipScript;
  exports: Record<SocialPlatform, SocialExportCard>;
}

/**
 * Generate a complete creator content package for a tour stop.
 */
export function generateCreatorPackage(
  stop: VisitPlanStop,
  museumId: string,
  museumName: string,
): CreatorStopPackage {
  const photo = generatePhotoGuidance(stop);
  const captions = generateCaptionPack(stop, museumName);
  const audioClip = generateAudioClipScript(stop, museumName);

  const platforms: SocialPlatform[] = ["instagram", "tiktok", "twitter", "threads", "generic"];
  const exports: Record<SocialPlatform, SocialExportCard> = {} as Record<SocialPlatform, SocialExportCard>;
  for (const p of platforms) {
    exports[p] = generateSocialExport(stop, museumId, museumName, p, captions);
  }

  return {
    stopId: stop.id,
    stopTitle: stop.title,
    photo,
    captions,
    audioClip,
    exports,
  };
}
